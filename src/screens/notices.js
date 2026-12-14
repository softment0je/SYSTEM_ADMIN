/* 공지사항 (2026-12-08 결정)
   관리자/서비스운영이 쓰고 고친다. 정산은 보기만 한다
   받는 곳은 대리점, 사장님, 모두 중에서 고르고, 대리점은 전체 또는 등급(총판/대리점/딜러)으로 보낸다
   분류는 서비스 장애, 공지사항, 배송 안내, 업데이트. 받는 화면에서는 분류 탭으로 걸러 본다
   상단 배너는 한 번에 하나만 띄운다. 새로 켜면 이전 배너는 내려간다
   QR-108 (2026-12-14 결정)
   노출 기간: 기본은 계속 보이고, 기간을 정하면 그 기간에만 보인다. 시작일이 오늘보다 뒤면 예약, 끝난 날이 지나면 종료
   사장님 대상: 전체 매장, 조건(결제 시점, POS 연동), 매장 직접 고르기. 보일 곳은 사장님사이트와 주문접수앱
   서비스 장애 공지만 점검 일시, 점검 대상, 점검 내용, 이용 제한 네 칸으로 쓰고, 매장 대표자 휴대폰으로 알림톡을 보낼 수 있다(실패하면 문자로 다시 보냄) */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;
  const GRADES = ['총판', '대리점', '딜러'];
  const TO = [{ value: '대리점', label: '대리점' }, { value: '사장님', label: '사장님' }, { value: '모두', label: '대리점/사장님' }];

  const toText = (n) => {
    const ag = n.grades.length && n.grades.length < GRADES.length ? `대리점 ${n.grades.join(', ')}` : '대리점 전체';
    return n.to === '대리점' ? ag : n.to === '사장님' ? '사장님' : `${ag}, 사장님`;
  };
  const PAYS = ['주문할 때 결제', '나중에 결제'];
  const codesOf = (v) => String(v || '').split(/[\s,]+/).map((x) => x.trim().toUpperCase()).filter(Boolean);
  const targets = (n) => D.stores.filter((s) => s.serviceStatus !== '해지' && (
    !n.scope || n.scope === 'all' ? true
      : n.scope === 'cond' ? (!n.condPay || s.payTiming === n.condPay) && (!n.condPos || s.pos === n.condPos)
        : codesOf(n.pickCodes).includes(s.code)));
  const isOutage = (n) => n.cat === '서비스 장애';
  App.noticeState = (n) => (n.status !== '게시' ? n.status : n.showFrom && n.showFrom > App.TODAY ? '예약' : n.showTo && n.showTo < App.TODAY ? '종료' : '게시 중');
  const TALK = (n) => `[소프트먼트]\n안녕하세요.\n소프트먼트에서 ${n.title || '#{제목}'} 안내해 드립니다.\n■ 점검 일시: ${n.ins && n.ins.from ? `${n.ins.from.replace('T', ' ')} ~ ${(n.ins.to || '').replace('T', ' ')}` : '#{점검 일시}'}\n■ 점검 대상: ${(n.ins && n.ins.target) || '#{점검 대상}'}\n■ 점검 내용: ${(n.ins && n.ins.what) || '#{점검 내용}'}\n■ 이용 제한: ${(n.ins && n.ins.limit) || '#{이용 제한}'}\n\n* 문의: 1833-8540`;
  const reachOf = (n) => {
    const ags = D.agencies.filter((a) => a.status === '활성' && (!n.grades.length || n.grades.includes(a.grade))).length;
    const owners = targets(n).length;
    return [n.to !== '사장님' && `대리점 ${ags}곳`, n.to !== '대리점' && `사장님 ${owners}곳`].filter(Boolean).join(', ');
  };
  const sorted = () => [...D.notices].sort((a, b) => (b.postedAt || '9999').localeCompare(a.postedAt || '9999'));
  const canWrite = () => App.canEdit('notices');

  /* ---------- 목록 ---------- */
  App.screens.notices = App.listScreen({
    id: 'nt', menu: 'notices', title: '공지사항', rowKey: 'id',
    tip: ['여기서 쓴 공지는 대리점 사이트 및 사장님사이트에서 읽기만 할 수 있어요'],
    rows: sorted,
    rowHref: (n) => `#/notices/${n.id}`,
    emptyText: '아직 쓴 공지가 없어요',
    headActions: () => ui.button({ label: '공지 쓰기', icon: 'plus', variant: 'primary', href: '#/notices/new', disabled: !canWrite(), why: '편집 권한이 있는 계정만 쓸 수 있어요' }),
    above: () => {
      const b = D.notices.find((n) => n.banner && n.status === '게시');
      return b ? html`<div class="alert-line" style="margin-bottom:var(--sp-16)"><p>지금 띄운 상단 배너 <b>${b.title}</b> <span class="sub">${toText(b)}</span></p>${ui.button({ label: '배너 공지 보기', size: 'sm', href: `#/notices/${b.id}` })}</div>` : '';
    },
    chips: { items: ['전체', ...D.noticeCats], test: (n, c) => c === '전체' || n.cat === c },
    filters: [
      { key: 'title', label: '제목', type: 'text', get: (n) => n.title },
      { key: 'to', label: '공지 대상', type: 'select', options: ['대리점', '사장님', '모두'].map((v) => ({ value: v, label: v === '모두' ? '대리점/사장님' : v })), get: (n) => n.to, w: 's' },
      { key: 'status', label: '상태', type: 'select', options: ['게시 중', '예약', '종료', '임시 저장', '내림'], get: (n) => App.noticeState(n), w: 's' },
      { key: 'postedAt', label: '게시일', type: 'date', get: (n) => n.postedAt },
    ],
    columns: () => [
      { key: 'cat', label: '분류', width: 104, render: (n) => ui.badge(n.cat, n.cat === '서비스 장애' ? 'bad' : 'neutral') },
      { key: 'title', label: '제목', width: 360, render: (n) => html`<a class="cell-link" href="#/notices/${n.id}">${n.title}</a>${n.banner && n.status === '게시' ? html` ${ui.badge('상단 배너', 'brand')}` : ''}` },
      { key: 'to', label: '공지 대상', width: 200, render: toText },
      { key: 'status', label: '상태', width: 96, render: (n) => { const v = App.noticeState(n); return ui.badge(v, v === '게시 중' ? 'ok' : v === '예약' ? 'brand' : 'neutral'); } },
      { key: 'period', label: '노출 기간', width: 200, tnum: true, render: (n) => (n.showFrom || n.showTo ? `${n.showFrom ? fmt.date(n.showFrom) : ''} ~ ${n.showTo ? fmt.date(n.showTo) : ''}` : '계속') },
      { key: 'sent', label: '알림톡 발송', width: 152, render: (n) => (n.sent ? html`성공 ${n.sent.ok} <span class="sub">실패 ${n.sent.fail}${n.sent.sms ? `, 문자 ${n.sent.sms}` : ''}</span>` : n.sendAt ? html`<span class="sub tnum">${n.sendAt.replace('T', ' ')} 예약</span>` : '-') },
      { key: 'postedAt', label: '게시일', width: 112, tnum: true, render: (n) => (n.postedAt ? fmt.date(n.postedAt) : '-') },
      { key: 'author', label: '작성자', width: 96 },
    ],
  });

  /* ---------- 쓰기, 고치기, 미리 보기 ---------- */
  const S = { id: null, d: null, errors: {}, mode: 'write', range: null };
  const blank = () => ({ cat: '공지사항', to: '대리점', grades: [...GRADES], banner: false, bannerText: '', title: '', body: '', period: 'always', showFrom: '', showTo: '', scope: 'all', condPay: '', condPos: '', pickCodes: '', channels: ['사장님사이트', '주문접수앱'], ins: { from: '', to: '', target: '', what: '', limit: '' }, send: false, sendWhen: 'now', sendAt: '' });
  const textOf = (h) => { const t = document.createElement('div'); t.innerHTML = h; return t.textContent.trim() || (/<img/.test(h) ? '이미지' : ''); };
  const saveBody = () => { const ed = document.getElementById('nt-editor'); if (ed) S.d.body = ed.innerHTML; };

  /* 받는 화면에서 보이는 모습: 가운데 큰 제목, 날짜, 본문 */
  const doc = (d, date) => html`<article class="notice-doc">
    <h1 class="notice-doc-title">${d.title || '제목을 넣어 주세요'}</h1>
    <p class="notice-doc-date">${date ? fmt.date(date) : '게시하면 날짜가 들어가요'}</p>
    <div class="notice-doc-body">${App.raw(d.body || '<p class="muted">본문을 넣어 주세요</p>')}</div>
  </article>`;

  const TOOLS = [
    ['h2', '소제목'], ['h3', '작은 제목'], ['p', '본문'], ['ol', '번호 목록'], ['ul', '글머리 목록'], ['b', '굵게'], ['img', '이미지'],
  ];
  const toolbar = () => App.raw(`<div class="editor-bar" role="toolbar" aria-label="본문 꾸미기">${TOOLS.map(([k, l]) => `<button type="button" class="btn btn-ghost btn-sm" data-action="ntTool" data-value="${k}" onmousedown="event.preventDefault()">${l}</button>`).join('')}<input type="file" id="nt-file" accept="image/*" hidden data-change="ntImg"></div>`);

  function form(n) {
    const d = S.d;
    const e = S.errors;
    const row = (label, control, error, tip, forId) => ui.formRow({ label, control, error, tip, forId });
    const agency = d.to !== '사장님';
    return html`${ui.panel({
      title: '받는 곳 및 분류',
      body: html`<div class="form-grid">
        ${row('분류', ui.segmented({ items: D.noticeCats.map((c) => ({ value: c, label: c })), value: d.cat, action: 'ntCat', label: '분류' }))}
        ${row('공지 대상', ui.segmented({ items: TO, value: d.to, action: 'ntTo', label: '공지 대상' }))}
        ${agency ? row('대리점 등급', html`<div class="check-row">${GRADES.map((g) => ui.checkbox({ id: 'nt-g-' + g, checked: d.grades.includes(g), label: g, on: 'ntGrade', value: g }))}</div>`, e.grades, ['세 등급을 모두 고르면 대리점 전체에 보내요']) : ''}
        ${d.to !== '대리점' ? row('사장님 범위', html`<div class="stack" style="gap:var(--sp-8)">${ui.segmented({ items: [{ value: 'all', label: '전체 매장' }, { value: 'cond', label: '조건으로 고르기' }, { value: 'pick', label: '매장 직접 고르기' }], value: d.scope, action: 'ntScope', label: '사장님 범위' })}
          ${d.scope === 'cond' ? html`<div class="inline-fields">${ui.select({ id: 'nt-condPay', value: d.condPay, w: 's', on: 'ntSel', options: [{ value: '', label: '결제 시점 모두' }, ...PAYS.map((v) => ({ value: v, label: v }))] })}${ui.select({ id: 'nt-condPos', value: d.condPos, w: 's', on: 'ntSel', options: [{ value: '', label: 'POS 연동 모두' }, { value: '사용', label: 'POS 연동 매장' }, { value: '사용 안 함', label: 'POS 연동 안 한 매장' }] })}</div>` : ''}
          ${d.scope === 'pick' ? html`${ui.textarea({ id: 'nt-pickCodes', value: d.pickCodes, rows: 2, w: 'xl', on: 'ntPick', label: '매장식별코드' })}` : ''}</div>`, e.scope, ['매장 직접 고르기는 매장식별코드를 쉼표나 줄바꿈으로 구분해 넣어요']) : ''}
        ${d.to !== '대리점' ? row('보일 곳', html`<div class="check-row">${['사장님사이트', '주문접수앱'].map((c) => ui.checkbox({ id: 'nt-ch-' + c, checked: d.channels.includes(c), label: c, on: 'ntCh', value: c }))}</div>`, e.channels) : ''}
        ${row('받는 수', html`<span>${reachOf(d)}</span>`, null, ['활성 대리점 및 해지하지 않은 매장 기준이에요'])}
        ${row('노출 기간', html`<div class="inline-fields">${ui.segmented({ items: [{ value: 'always', label: '계속 보이기' }, { value: 'range', label: '기간 정하기' }], value: d.period, action: 'ntPeriod', label: '노출 기간' })}${d.period === 'range' ? html`${ui.input({ id: 'nt-showFrom', type: 'date', value: d.showFrom, w: 's', on: 'ntF', label: '시작일', bad: !!e.period })}<span>~</span>${ui.input({ id: 'nt-showTo', type: 'date', value: d.showTo, w: 's', on: 'ntF', label: '끝나는 날', bad: !!e.period })}` : ''}</div>`, e.period, ['시작일이 오늘보다 뒤면 그날부터 보여요'])}
        ${row('상단 배너', html`<div class="inline-fields">${ui.toggle({ id: 'nt-banner', checked: d.banner, action: 'ntBanner', label: '상단 배너' })}${d.banner ? ui.input({ id: 'nt-bannerText', value: d.bannerText, w: 'l', max: 60, on: 'ntF', bad: !!e.bannerText, label: '배너 문구' }) : ''}</div>`, e.bannerText, ['받는 화면 맨 위에 한 줄로 띄워요', '배너는 하나만 떠요. 새로 켜면 이전 배너는 내려가요'])}
      </div>`,
    })}
    ${isOutage(d) ? ui.panel({
      title: '점검 및 장애 내용',
      tip: ['네 칸 모두 알림톡 문구에 그대로 들어가요'],
      body: html`<div class="form-grid">
        ${row('점검 일시', html`<div class="inline-fields">${ui.input({ id: 'nt-ins-from', type: 'datetime-local', value: d.ins.from, w: 'm', on: 'ntIns', label: '시작', bad: !!e.ins })}<span>~</span>${ui.input({ id: 'nt-ins-to', type: 'datetime-local', value: d.ins.to, w: 'm', on: 'ntIns', label: '끝', bad: !!e.ins })}</div>`, e.ins)}
        ${row('점검 대상', ui.input({ id: 'nt-ins-target', value: d.ins.target, w: 'xl', max: 60, on: 'ntIns', bad: !!e.insTarget }), e.insTarget, null, 'nt-ins-target')}
        ${row('점검 내용', ui.input({ id: 'nt-ins-what', value: d.ins.what, w: 'xl', max: 100, on: 'ntIns', bad: !!e.insWhat }), e.insWhat, null, 'nt-ins-what')}
        ${row('이용 제한', ui.input({ id: 'nt-ins-limit', value: d.ins.limit, w: 'xl', max: 100, on: 'ntIns', bad: !!e.insLimit }), e.insLimit, null, 'nt-ins-limit')}
        ${d.to !== '대리점' ? row('알림톡 보내기', html`<div class="stack" style="gap:var(--sp-8)">${ui.toggle({ id: 'nt-send', checked: d.send, action: 'ntSend', label: '알림톡 보내기' })}${d.send ? html`<div class="inline-fields">${ui.segmented({ items: [{ value: 'now', label: '게시할 때 바로' }, { value: 'later', label: '예약' }], value: d.sendWhen, action: 'ntWhen', label: '보내는 때' })}${d.sendWhen === 'later' ? ui.input({ id: 'nt-sendAt', type: 'datetime-local', value: d.sendAt, w: 'm', on: 'ntF', label: '보낼 일시', bad: !!e.sendAt }) : ''}</div>${ui.fieldMsg(e.sendAt)}<pre class="talk-preview" style="white-space:pre-wrap;margin:0;padding:var(--sp-12) var(--sp-16);background:var(--canvas);border-radius:var(--r-input, 8px);font:inherit;max-width:520px">${TALK(d)}</pre>` : ''}</div>`, null, ['매장 대표자 휴대폰으로 보내요', '알림톡이 실패하면 같은 문구를 문자로 다시 보내요', '광고성 내용은 보낼 수 없어요']) : ''}
      </div>`,
    }) : ''}
    ${ui.panel({
      title: isOutage(d) ? '제목 및 덧붙일 본문' : '제목 및 본문',
      actions: ui.segmented({ items: [{ value: 'write', label: '쓰기' }, { value: 'view', label: '미리 보기' }], value: S.mode, action: 'ntMode', label: '보기 방식' }),
      body: S.mode === 'view' ? doc(d, n && n.postedAt) : html`
        ${ui.field({ label: '제목', forId: 'nt-title', control: ui.input({ id: 'nt-title', value: d.title, w: 'xl', max: 60, on: 'ntF', bad: !!e.title }), error: e.title })}
        <div class="field" style="margin-top:var(--sp-16)"><div class="field-label"><label for="nt-editor">본문</label></div>
          <div class="editor${e.body ? ' is-bad' : ''}">${toolbar()}${App.raw(`<div id="nt-editor" class="editor-area notice-doc-body" contenteditable="true" role="textbox" aria-multiline="true" aria-label="본문" data-input="ntBody">${d.body}</div>`)}</div>
          ${ui.fieldMsg(e.body)}
        </div>`,
    })}`;
  }

  App.screens.noticeEdit = {
    menu: 'notices',
    title: '공지사항',
    onEnter(ctx) {
      S.id = ctx.params.id || null;
      const n = S.id ? D.notices.find((x) => x.id === S.id) : null;
      S.d = n ? { ...blank(), ...n, period: n.showFrom || n.showTo ? 'range' : 'always', sendWhen: n.sendAt ? 'later' : 'now', ins: { ...blank().ins, ...(n.ins || {}) }, channels: [...(n.channels || ['사장님사이트', '주문접수앱'])], grades: n.grades.length ? [...n.grades] : [...GRADES] } : blank();
      S.errors = {};
      S.mode = n && (n.status !== '임시 저장' || !canWrite()) ? 'view' : 'write';
      if (!canWrite()) S.mode = 'view';
    },
    render() {
      const n = S.id ? D.notices.find((x) => x.id === S.id) : null;
      if (S.id && !n) return html`<div class="page">${ui.pageHead({ back: { href: '#/notices', label: '공지사항' }, title: '공지사항' })}<div class="panel">${ui.empty({ text: '이 공지를 찾지 못했어요', action: ui.button({ label: '공지 목록 보기', href: '#/notices' }) })}</div></div>`;
      const can = canWrite();
      const posted = n && n.status === '게시';
      const actions = !can ? '' : html`
        ${posted ? ui.button({ label: '내리기', variant: 'danger-line', action: 'ntDown' }) : ''}
        ${posted ? '' : ui.button({ label: '임시 저장', action: 'ntDraft' })}
        ${ui.button({ label: posted ? '저장' : '게시', variant: 'primary', action: 'ntPost' })}`;
      return html`<div class="page">
        ${ui.pageHead({
          back: { href: '#/notices', label: '공지사항' },
          title: n ? n.title : '공지 쓰기',
          badges: n ? html`${ui.badge(n.status, n.status === '게시' ? 'ok' : 'neutral')}` : null,
          tip: can ? ['미리 보기에서 받는 화면에 보이는 모습을 볼 수 있어요'] : ['보기만 할 수 있는 메뉴예요'],
          actions,
        })}
        ${can ? html`<div class="stack">${form(n)}</div>` : html`<div class="panel"><div class="panel-body">${doc(S.d, n && n.postedAt)}</div></div>`}
      </div>`;
    },
    actions: {
      ntCat: (el, v) => { saveBody(); S.d.cat = v; App.dirty = true; App.render(); },
      ntTo: (el, v) => { saveBody(); S.d.to = v; App.dirty = true; App.render(); },
      ntGrade: (el, on) => { saveBody(); const g = el.dataset.value; S.d.grades = on ? [...new Set([...S.d.grades, g])] : S.d.grades.filter((x) => x !== g); delete S.errors.grades; App.dirty = true; App.render(); },
      ntScope: (el, v) => { saveBody(); S.d.scope = v; delete S.errors.scope; App.dirty = true; App.render(); },
      ntSel: (el, v) => { saveBody(); S.d[el.id.slice(3)] = v; App.dirty = true; App.render(); },
      ntPick: (el, v) => { S.d.pickCodes = v; delete S.errors.scope; App.dirty = true; },
      ntCh: (el, on) => { saveBody(); const c = el.dataset.value; S.d.channels = on ? [...new Set([...S.d.channels, c])] : S.d.channels.filter((x) => x !== c); delete S.errors.channels; App.dirty = true; App.render(); },
      ntPeriod: (el, v) => { saveBody(); S.d.period = v; delete S.errors.period; App.dirty = true; App.render(); },
      ntIns: (el, v) => { S.d.ins[el.id.slice(7)] = v; ['ins', 'insTarget', 'insWhat', 'insLimit'].forEach((k) => delete S.errors[k]); App.dirty = true; },
      ntSend: () => { saveBody(); S.d.send = !S.d.send; App.dirty = true; App.render(); },
      ntWhen: (el, v) => { saveBody(); S.d.sendWhen = v; App.dirty = true; App.render(); },
      ntBanner: () => { saveBody(); S.d.banner = !S.d.banner; App.dirty = true; App.render(); },
      ntF: (el, v) => { const k = el.id.slice(3); S.d[k] = v; delete S.errors[k]; App.dirty = true; },
      ntMode: (el, v) => { saveBody(); S.mode = v; App.render(); },
      ntBody: (el) => { S.d.body = el.innerHTML; delete S.errors.body; App.dirty = true; },
      ntTool: (el, k) => {
        const ed = document.getElementById('nt-editor');
        if (!ed) return;
        if (k === 'img') { const sel = window.getSelection(); S.range = sel.rangeCount && ed.contains(sel.anchorNode) ? sel.getRangeAt(0) : null; document.getElementById('nt-file').click(); return; }
        if (!ed.contains(document.activeElement) && document.activeElement !== ed) ed.focus();
        if (k === 'ol') document.execCommand('insertOrderedList');
        else if (k === 'ul') document.execCommand('insertUnorderedList');
        else if (k === 'b') document.execCommand('bold');
        else document.execCommand('formatBlock', false, k);
        S.d.body = ed.innerHTML; App.dirty = true;
      },
      ntImg: (el) => {
        const f = el.files && el.files[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          const ed = document.getElementById('nt-editor');
          ed.focus();
          const sel = window.getSelection();
          if (S.range) { sel.removeAllRanges(); sel.addRange(S.range); } else { sel.selectAllChildren(ed); sel.collapseToEnd(); }
          document.execCommand('insertImage', false, rd.result);
          S.d.body = ed.innerHTML; App.dirty = true;
        };
        rd.readAsDataURL(f);
      },
      ntDraft: () => {
        saveBody();
        if (!S.d.title.trim()) { S.errors = { title: '제목을 넣어 주세요' }; return App.render(); }
        const id = save('임시 저장');
        App.toast('임시 저장했어요');
        location.hash = `#/notices/${id}`;
      },
      ntPost: async () => {
        saveBody();
        const d = S.d;
        const e = {};
        if (!d.title.trim()) e.title = '제목을 넣어 주세요';
        if (!isOutage(d) && !textOf(d.body)) e.body = '본문을 넣어 주세요';
        if (isOutage(d)) {
          if (!d.ins.from || !d.ins.to) e.ins = '점검 시작 및 끝 일시를 넣어 주세요';
          else if (d.ins.to <= d.ins.from) e.ins = '끝 일시를 시작보다 뒤로 넣어 주세요';
          if (!d.ins.target.trim()) e.insTarget = '점검 대상을 넣어 주세요';
          if (!d.ins.what.trim()) e.insWhat = '점검 내용을 넣어 주세요';
          if (!d.ins.limit.trim()) e.insLimit = '이용 제한을 넣어 주세요';
          if (d.send && d.sendWhen === 'later' && !d.sendAt) e.sendAt = '보낼 일시를 넣어 주세요';
        }
        if (d.period === 'range' && (!d.showFrom || !d.showTo)) e.period = '시작일 및 끝나는 날을 넣어 주세요';
        else if (d.period === 'range' && d.showTo < d.showFrom) e.period = '끝나는 날을 시작일보다 뒤로 넣어 주세요';
        if (d.to !== '대리점' && d.scope === 'pick' && !targets(d).length) e.scope = '찾은 매장이 없어요. 매장식별코드를 확인해 주세요';
        if (d.to !== '대리점' && !d.channels.length) e.channels = '보일 곳을 하나 이상 골라 주세요';
        if (d.to !== '사장님' && !d.grades.length) e.grades = '받을 등급을 하나 이상 골라 주세요';
        if (d.banner && !d.bannerText.trim()) e.bannerText = '배너 문구를 넣어 주세요';
        S.errors = e;
        if (Object.keys(e).length) { if (e.body || e.title) S.mode = 'write'; App.toast('빠진 칸을 채워 주세요', 'bad'); return App.render(); }
        const n = S.id ? D.notices.find((x) => x.id === S.id) : null;
        const posted = n && n.status === '게시';
        const other = d.banner ? D.notices.find((x) => x.banner && x.status === '게시' && x.id !== S.id) : null;
        const ok = await App.modal({
          title: posted ? '고친 공지를 저장할까요?' : '이 공지를 게시할까요?',
          body: `${reachOf(d)}에서 ${d.period === 'range' && d.showFrom > App.TODAY ? `${fmt.date(d.showFrom)}부터` : '바로'} 볼 수 있어요${isOutage(d) && d.send && d.to !== '대리점' ? `. 매장 ${targets(d).length}곳 대표자에게 알림톡을 ${d.sendWhen === 'later' && d.sendAt ? `${d.sendAt.replace('T', ' ')}에` : '바로'} 보내요` : ''}${other ? `. 지금 띄운 배너(${other.title})는 내려가요` : ''}`,
          ok: posted ? '저장' : '게시', irreversible: !posted,
        });
        if (!ok) return;
        if (other) other.banner = false;
        const id = save('게시');
        App.toast(posted ? '공지를 고쳤어요' : '공지를 게시했어요');
        location.hash = `#/notices/${id}`;
        S.mode = 'view';
      },
      ntDown: async () => {
        const n = D.notices.find((x) => x.id === S.id);
        const ok = await App.modal({ title: '이 공지를 내릴까요?', body: '대리점 사이트 및 사장님사이트에 보이지 않아요', ok: '내리기', danger: true });
        if (!ok) return;
        n.status = '내림'; n.banner = false;
        App.dirty = false;
        App.toast('공지를 내렸어요');
        App.render();
      },
    },
  };

  function save(status) {
    const d = S.d;
    const grades = d.grades.length === GRADES.length ? [] : [...d.grades];
    let n = S.id ? D.notices.find((x) => x.id === S.id) : null;
    if (!n) {
      const next = Math.max(...D.notices.map((x) => Number(x.id.slice(1)))) + 1;
      n = { id: 'N' + String(next).padStart(3, '0'), author: App.me().name, postedAt: null };
      D.notices.push(n);
    }
    Object.assign(n, { cat: d.cat, to: d.to, grades, banner: d.banner, bannerText: d.banner ? d.bannerText.trim() : '', title: d.title.trim(), body: d.body, status: n.status === '게시' ? '게시' : status,
      showFrom: d.period === 'range' ? d.showFrom : '', showTo: d.period === 'range' ? d.showTo : '', scope: d.scope, condPay: d.condPay, condPos: d.condPos, pickCodes: d.pickCodes, channels: [...d.channels], ins: { ...d.ins },
      send: isOutage(d) && d.send, sendAt: isOutage(d) && d.send && d.sendWhen === 'later' ? d.sendAt : '' });
    /* 바로 보내는 알림톡: 목 데이터라 성공/실패 수를 계산해 남긴다. 실패한 건은 문자로 다시 보낸다 */
    if (status === '게시' && n.send && !n.sendAt && !n.sent && n.to !== '대리점') { const all = targets(n).length; const fail = Math.min(all, Math.round(all * 0.04)); n.sent = { ok: all - fail, fail, sms: fail }; }
    if (status === '게시' && !n.postedAt) n.postedAt = App.TODAY;
    App.dirty = false;
    return n.id;
  }
})();
