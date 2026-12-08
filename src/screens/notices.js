/* 공지사항 (2026-12-08 결정)
   관리자/서비스운영이 쓰고 고친다. 정산은 보기만 한다
   받는 곳은 대리점, 사장님, 모두 중에서 고르고, 대리점은 전체 또는 등급(총판/대리점/딜러)으로 보낸다
   분류는 서비스 장애, 공지사항, 배송 안내, 업데이트. 받는 화면에서는 분류 탭으로 걸러 본다
   상단 배너는 한 번에 하나만 띄운다. 새로 켜면 이전 배너는 내려간다 */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;
  const GRADES = ['총판', '대리점', '딜러'];
  const TO = [{ value: '대리점', label: '대리점' }, { value: '사장님', label: '사장님' }, { value: '모두', label: '대리점/사장님' }];

  const toText = (n) => {
    const ag = n.grades.length && n.grades.length < GRADES.length ? `대리점 ${n.grades.join(', ')}` : '대리점 전체';
    return n.to === '대리점' ? ag : n.to === '사장님' ? '사장님' : `${ag}, 사장님`;
  };
  const reachOf = (n) => {
    const ags = D.agencies.filter((a) => a.status === '활성' && (!n.grades.length || n.grades.includes(a.grade))).length;
    const owners = D.stores.filter((s) => s.serviceStatus !== '해지').length;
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
    headActions: () => ui.button({ label: '공지 쓰기', icon: 'plus', variant: 'primary', href: '#/notices/new', disabled: !canWrite() }),
    above: () => {
      const b = D.notices.find((n) => n.banner && n.status === '게시');
      return b ? html`<div class="alert-line" style="margin-bottom:var(--sp-16)"><p>지금 띄운 상단 배너 <b>${b.title}</b> <span class="sub">${toText(b)}</span></p>${ui.button({ label: '배너 공지 보기', size: 'sm', href: `#/notices/${b.id}` })}</div>` : '';
    },
    chips: { items: ['전체', ...D.noticeCats], test: (n, c) => c === '전체' || n.cat === c },
    filters: [
      { key: 'title', label: '제목', type: 'text', get: (n) => n.title, placeholder: '제목 일부' },
      { key: 'to', label: '받는 곳', type: 'select', options: ['대리점', '사장님', '모두'].map((v) => ({ value: v, label: v === '모두' ? '대리점/사장님' : v })), get: (n) => n.to, w: 's' },
      { key: 'status', label: '상태', type: 'select', options: ['게시', '임시 저장', '내림'], get: (n) => n.status, w: 's' },
      { key: 'postedAt', label: '게시일', type: 'date', get: (n) => n.postedAt },
    ],
    columns: () => [
      { key: 'cat', label: '분류', width: 104, render: (n) => ui.badge(n.cat, n.cat === '서비스 장애' ? 'bad' : 'neutral') },
      { key: 'title', label: '제목', width: 360, render: (n) => html`<a class="cell-link" href="#/notices/${n.id}">${n.title}</a>${n.banner && n.status === '게시' ? html` ${ui.badge('상단 배너', 'brand')}` : ''}` },
      { key: 'to', label: '받는 곳', width: 200, render: toText },
      { key: 'status', label: '상태', width: 96, render: (n) => ui.badge(n.status, n.status === '게시' ? 'ok' : 'neutral') },
      { key: 'postedAt', label: '게시일', width: 112, tnum: true, render: (n) => (n.postedAt ? fmt.date(n.postedAt) : '-') },
      { key: 'author', label: '작성자', width: 96 },
    ],
  });

  /* ---------- 쓰기, 고치기, 미리 보기 ---------- */
  const S = { id: null, d: null, errors: {}, mode: 'write', range: null };
  const blank = () => ({ cat: '공지사항', to: '대리점', grades: [...GRADES], banner: false, bannerText: '', title: '', body: '' });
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
        ${row('받는 곳', ui.segmented({ items: TO, value: d.to, action: 'ntTo', label: '받는 곳' }))}
        ${agency ? row('대리점 등급', html`<div class="check-row">${GRADES.map((g) => ui.checkbox({ id: 'nt-g-' + g, checked: d.grades.includes(g), label: g, on: 'ntGrade', value: g }))}</div>`, e.grades, ['세 등급을 모두 고르면 대리점 전체에 보내요']) : ''}
        ${row('받는 수', html`<span>${reachOf(d)}</span>`, null, ['활성 대리점 및 해지하지 않은 매장 기준이에요'])}
        ${row('상단 배너', html`<div class="inline-fields">${ui.toggle({ id: 'nt-banner', checked: d.banner, action: 'ntBanner', label: '상단 배너' })}${d.banner ? ui.input({ id: 'nt-bannerText', value: d.bannerText, w: 'l', max: 60, on: 'ntF', placeholder: '배너에 띄울 한 줄', bad: !!e.bannerText, label: '배너 문구' }) : ''}</div>`, e.bannerText, ['받는 화면 맨 위에 한 줄로 띄워요', '배너는 하나만 떠요. 새로 켜면 이전 배너는 내려가요'])}
      </div>`,
    })}
    ${ui.panel({
      title: '제목 및 본문',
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
      S.d = n ? { ...n, grades: n.grades.length ? [...n.grades] : [...GRADES] } : blank();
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
        if (!textOf(d.body)) e.body = '본문을 넣어 주세요';
        if (d.to !== '사장님' && !d.grades.length) e.grades = '받을 등급을 하나 이상 골라 주세요';
        if (d.banner && !d.bannerText.trim()) e.bannerText = '배너 문구를 넣어 주세요';
        S.errors = e;
        if (Object.keys(e).length) { if (e.body || e.title) S.mode = 'write'; App.toast('빠진 칸을 채워 주세요', 'bad'); return App.render(); }
        const n = S.id ? D.notices.find((x) => x.id === S.id) : null;
        const posted = n && n.status === '게시';
        const other = d.banner ? D.notices.find((x) => x.banner && x.status === '게시' && x.id !== S.id) : null;
        const ok = await App.modal({
          title: posted ? '고친 공지를 저장할까요?' : '이 공지를 게시할까요?',
          body: `${reachOf(d)}에서 바로 볼 수 있어요${other ? `. 지금 띄운 배너(${other.title})는 내려가요` : ''}`,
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
        const ok = await App.modal({ title: '이 공지를 내릴까요?', body: '대리점 사이트 및 사장님사이트에서 빠져요', ok: '내리기', danger: true });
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
    Object.assign(n, { cat: d.cat, to: d.to, grades, banner: d.banner, bannerText: d.banner ? d.bannerText.trim() : '', title: d.title.trim(), body: d.body, status: n.status === '게시' ? '게시' : status });
    if (status === '게시' && !n.postedAt) n.postedAt = App.TODAY;
    App.dirty = false;
    return n.id;
  }
})();
