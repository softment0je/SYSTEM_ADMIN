/* 메뉴판 관리, 판매량 관리, 언어 번역
   메뉴판 사진을 올리면 메뉴를 읽어 만들어 준다 (기준서 사장님이 보는 흐름 4). 조리시간은 1개 기준과 10개 기준을 넣는다 */
(function () {
  const { html, ui, fmt, attrs } = App;
  const O = App.owner;

  const M = { tab: 'menu', cat: '전체', edit: null, err: {}, ocr: null, catName: '', catErr: '', opt: null, optErr: '' };
  const blank = () => ({ id: null, cat: (O.st.cats[0] || {}).id || '', name: '', price: '', desc: '', cook: '', ten: '', opts: [], sold: false, hidden: false });
  const catName = (id) => (O.st.cats.find((c) => c.id === id) || {}).name || '-';
  const nextId = (p, list) => p + (Math.max(0, ...list.map((x) => Number(String(x.id).replace(/\D/g, '')) || 0)) + 1);

  /* 메뉴판 사진 자동 인식: 프로토타입에서는 정해 둔 결과를 돌려준다 */
  const OCR = [
    { cat: '식사', name: '김치찌개', price: 9000 }, { cat: '식사', name: '된장찌개', price: 9000 }, { cat: '식사', name: '제육볶음', price: 11000 },
    { cat: '식사', name: '돈까스', price: 10500 }, { cat: '사이드', name: '계란말이', price: 6000 }, { cat: '음료', name: '콜라', price: 2000 }, { cat: '음료', name: '사이다', price: 2000 },
  ];

  function editor() {
    const d = M.edit;
    const st = O.st;
    return ui.panel({
      title: d.id ? '메뉴 수정' : '메뉴 추가',
      actions: html`${d.id ? ui.button({ label: '삭제', size: 'sm', variant: 'danger-line', action: 'mn.del' }) : ''}${ui.button({ label: '닫기', size: 'sm', action: 'mn.close' })}${ui.button({ label: '저장', size: 'sm', variant: 'primary', action: 'mn.save' })}`,
      body: html`<div class="o-form">
        ${ui.field({ label: '카테고리', forId: 'mn-cat', control: st.cats.length ? ui.select({ id: 'mn-cat', value: d.cat, options: st.cats.map((c) => ({ value: c.id, label: c.name })), w: 'l', on: 'mn.f' }) : html`<p class="o-help">카테고리 탭에서 먼저 카테고리를 만들어 주세요</p>`, error: M.err.cat })}
        ${ui.field({ label: '메뉴 이름', forId: 'mn-name', control: ui.input({ id: 'mn-name', value: d.name, w: 'l', max: 30, on: 'mn.f', bad: !!M.err.name }), error: M.err.name })}
        ${ui.field({ label: '가격', forId: 'mn-price', control: ui.input({ id: 'mn-price', value: d.price === '' ? '' : fmt.num(d.price), w: 's', num: true, suffix: '원', max: 9, on: 'mn.f', bad: !!M.err.price }), error: M.err.price })}
        ${ui.field({ label: '설명', forId: 'mn-desc', control: ui.textarea({ id: 'mn-desc', value: d.desc, rows: 3, max: 100, on: 'mn.f', label: '설명' }) })}
        <div class="inline-fields">
          ${ui.field({ label: '조리시간 1개', forId: 'mn-cook', tip: '주문접수앱에서 준비 시간을 안내할 때 써요', control: ui.input({ id: 'mn-cook', value: d.cook, w: 'xs', num: true, suffix: '분', max: 3, on: 'mn.f', bad: !!M.err.cook }) })}
          ${ui.field({ label: '조리시간 10개', forId: 'mn-ten', control: ui.input({ id: 'mn-ten', value: d.ten, w: 'xs', num: true, suffix: '분', max: 3, on: 'mn.f', bad: !!M.err.cook }) })}
        </div>${M.err.cook ? ui.msg(M.err.cook) : ''}
        <div class="field"><div class="field-label"><label>옵션</label></div><div class="check-row">${st.optGroups.length ? st.optGroups.map((g) => ui.checkbox({ id: 'mn-opt-' + g.id, checked: d.opts.includes(g.id), label: g.name, on: 'mn.opt', value: g.id })) : html`<span class="o-help">옵션 탭에서 옵션을 만들면 고를 수 있어요</span>`}</div></div>
      </div>`,
    });
  }

  function menuTab() {
    const st = O.st;
    const list = st.menus.filter((m) => M.cat === '전체' || m.cat === M.cat);
    const counts = Object.fromEntries([['전체', st.menus.length]].concat(st.cats.map((c) => [c.id, st.menus.filter((m) => m.cat === c.id).length])));
    const table = ui.table({
      label: '메뉴',
      columns: [
        { key: 'name', label: '메뉴 이름', width: 200, grow: true, render: (m) => html`<span class="cell-link">${m.name}</span>` },
        { key: 'cat', label: '카테고리', width: 112, render: (m) => catName(m.cat) },
        { key: 'price', label: '가격', width: 104, num: true, render: (m) => fmt.won(m.price) },
        { key: 'cook', label: '조리시간 1개/10개', width: 144, num: true, render: (m) => (m.cook ? `${m.cook}분 / ${m.ten}분` : '-') },
        { key: 'opts', label: '옵션', width: 120, render: (m) => m.opts.map((g) => (st.optGroups.find((x) => x.id === g) || {}).name).filter(Boolean).join(', ') || '-' },
        { key: 'sold', label: '품절', width: 72, align: 'center', render: (m) => ui.toggle({ checked: m.sold, action: 'mn.sold', value: m.id, label: `${m.name} 품절` }) },
        { key: 'hidden', label: '숨기기', width: 80, align: 'center', render: (m) => ui.toggle({ checked: m.hidden, action: 'mn.hide', value: m.id, label: `${m.name} 숨기기` }) },
      ],
      rows: list,
      /* 줄 어디를 눌러도 메뉴 수정이 열린다. 품절/숨기기 토글은 줄 클릭과 따로 동작한다 */
      rowHref: (m) => `#/menu?m=${m.id}`,
      rowClass: (m) => (M.edit && M.edit.id === m.id ? 'is-selected' : ''),
      empty: ui.empty({ text: st.menus.length ? '이 카테고리에 메뉴가 없어요' : '메뉴판 사진을 올리면 메뉴를 한 번에 등록할 수 있어요', action: st.menus.length ? '' : html`<div class="btn-group">${ocrBtn('primary')}${ui.button({ label: '메뉴 추가', icon: 'plus', action: 'mn.new' })}</div>` }),
    });
    const chips = html`<div class="chips" role="group" aria-label="카테고리로 거르기">${ui.chip({ label: '전체', count: counts['전체'], active: M.cat === '전체', action: 'mn.cat', value: '전체' })}${st.cats.map((c) => ui.chip({ label: c.name, count: counts[c.id], active: M.cat === c.id, action: 'mn.cat', value: c.id }))}</div>`;
    const card = ui.tableCard({ toolbar: html`${chips}<div class="btn-group">${ocrBtn()}${ui.button({ label: '메뉴 추가', icon: 'plus', variant: 'primary', action: 'mn.new' })}</div>`, table, total: list.length, key: 'menu' });
    return M.edit ? html`<div class="o-split">${card}${editor()}</div>` : card;
  }
  const ocrBtn = (variant = 'secondary') => html`<label class="btn btn-${variant} o-file">${ui.icon('upload', 16)}<span>메뉴판 사진으로 만들기</span><input type="file" accept="image/*" data-change="mn.ocr"></label>`;

  function ocrView() {
    const rows = M.ocr;
    return ui.panel({
      title: `메뉴판 사진에서 메뉴 ${rows.length}개를 읽었어요`,
      tip: ['읽은 내용을 확인하고 수정한 뒤 추가해 주세요', '없는 카테고리는 새로 만들어요'],
      actions: html`${ui.button({ label: '닫기', size: 'sm', action: 'ocr.close' })}${ui.button({ label: `고른 ${rows.filter((r) => r.on).length}개 추가`, size: 'sm', variant: 'primary', action: 'ocr.add', disabled: !rows.some((r) => r.on) })}`,
      flush: true,
      body: html`<div class="table-scroll">${ui.table({
        label: '읽은 메뉴',
        columns: [
          { key: 'on', label: '', width: 48, render: (r) => ui.checkbox({ checked: r.on, on: 'ocr.on', value: r.i, ariaLabel: `${r.name} 고르기` }) },
          { key: 'cat', label: '카테고리', width: 160, render: (r) => ui.input({ id: 'ocr-cat-' + r.i, value: r.cat, w: 's', max: 10, on: 'ocr.f', label: '카테고리' }) },
          { key: 'name', label: '메뉴 이름', width: 240, render: (r) => ui.input({ id: 'ocr-name-' + r.i, value: r.name, w: 'l', max: 30, on: 'ocr.f', label: '메뉴 이름' }) },
          { key: 'price', label: '가격', width: 160, num: true, render: (r) => ui.input({ id: 'ocr-price-' + r.i, value: fmt.num(r.price), w: 's', num: true, suffix: '원', on: 'ocr.f', label: '가격' }) },
        ],
        rows,
      })}</div>`,
    });
  }

  function catTab() {
    const st = O.st;
    return html`<div class="two-col o-even">${ui.panel({
      title: '카테고리', flush: true,
      body: html`<div class="o-list">${st.cats.length ? st.cats.map((c, i) => html`<div class="o-list-row"><span class="o-list-title">${c.name}</span><span class="o-list-date tnum">메뉴 ${st.menus.filter((m) => m.cat === c.id).length}개</span><div class="btn-group">${ui.button({ title: '위로', icon: 'chevronUp', size: 'sm', variant: 'ghost', action: 'ct.up', value: c.id, disabled: i === 0 })}${ui.button({ label: '삭제', size: 'sm', variant: 'ghost', action: 'ct.del', value: c.id })}</div></div>`) : html`<div class="o-list-row"><span class="o-list-title muted">아직 카테고리가 없어요</span></div>`}</div>`,
    })}${ui.panel({
      title: '카테고리 추가',
      body: html`<div class="o-inline">${ui.input({ id: 'ct-name', value: M.catName, w: 'm', max: 12, on: 'ct.name', enter: 'ct.add', label: '카테고리 이름', bad: !!M.catErr })}${ui.button({ label: '추가', icon: 'plus', action: 'ct.add', disabled: !M.catName.trim() })}</div>${M.catErr ? ui.msg(M.catErr) : html`<p class="o-help">손님 화면에 이 순서대로 보여요</p>`}`,
    })}</div>`;
  }

  function optTab() {
    const st = O.st;
    const o = M.opt;
    const list = ui.panel({
      title: '옵션', flush: true, actions: o ? '' : ui.button({ label: '옵션 추가', icon: 'plus', size: 'sm', action: 'op.new' }),
      body: html`<div class="o-list">${st.optGroups.length ? st.optGroups.map((g) => html`<div class="o-list-row"><span class="o-list-title"><b>${g.name}</b> ${g.required ? ui.badge('필수', 'brand') : ui.badge('선택', 'neutral')}<span class="o-step-sub">${g.items.map((it) => `${it.name}${it.price ? ` +${fmt.num(it.price)}` : ''}`).join(', ')}</span></span><span class="o-list-date tnum">메뉴 ${st.menus.filter((m) => m.opts.includes(g.id)).length}개</span><div class="btn-group">${ui.button({ label: '수정', size: 'sm', action: 'op.edit', value: g.id })}${ui.button({ label: '삭제', size: 'sm', variant: 'ghost', action: 'op.del', value: g.id })}</div></div>`) : html`<div class="o-list-row"><span class="o-list-title muted">아직 옵션이 없어요</span></div>`}</div>`,
    });
    const form = !o ? '' : ui.panel({
      title: o.id ? '옵션 수정' : '옵션 추가',
      actions: html`${ui.button({ label: '닫기', size: 'sm', action: 'op.close' })}${ui.button({ label: '저장', size: 'sm', variant: 'primary', action: 'op.save' })}`,
      body: html`<div class="o-form">
        ${ui.field({ label: '옵션 이름', forId: 'op-name', control: ui.input({ id: 'op-name', value: o.name, w: 'm', max: 12, on: 'op.f', bad: !!o.err }) })}
        <div class="check-row">${ui.checkbox({ id: 'op-req', checked: o.required, label: '꼭 고르게 하기', on: 'op.chk' })}${ui.checkbox({ id: 'op-multi', checked: o.multi, label: '여러 개 고르게 하기', on: 'op.chk' })}</div>
        <div class="o-opt-items">${o.items.map((it, i) => html`<div class="o-inline">${ui.input({ id: `op-it-${i}`, value: it.name, w: 'm', max: 15, on: 'op.it', label: '항목 이름' })}${ui.input({ id: `op-pr-${i}`, value: it.price === '' ? '' : fmt.num(it.price), w: 's', num: true, suffix: '원', on: 'op.it', label: '추가 금액' })}${ui.button({ title: '항목 삭제', icon: 'close', size: 'sm', variant: 'ghost', action: 'op.rm', value: i, disabled: o.items.length <= 1 })}</div>`)}</div>
        ${ui.button({ label: '항목 추가', icon: 'plus', size: 'sm', action: 'op.addIt' })}
        ${o.err ? ui.msg(o.err) : ''}
      </div>`,
    });
    return html`<div class="two-col o-even">${list}${form}</div>`;
  }

  /* 맨 위 한 문장: 손님이 지금 주문할 수 있는 메뉴가 몇 개인지 */
  function menuHero(st) {
    const shown = st.menus.filter((m) => !m.hidden);
    const sold = shown.filter((m) => m.sold).length;
    const hid = st.menus.length - shown.length;
    const parts = [sold ? `품절 ${sold}개` : '', hid ? `숨긴 메뉴 ${hid}개` : ''].filter(Boolean);
    if (!st.menus.length) return O.hero({ lead: '손님이 주문할 수 있는 메뉴', big: '메뉴를 등록해 주세요', sub: '메뉴판 사진을 올리면 한 번에 만들 수 있어요' });
    return O.hero({ lead: '손님이 주문할 수 있는 메뉴', big: `${shown.length - sold}개`, sub: parts.length ? `${App.josa(parts.join(', '), '은', '는')} 지금 손님이 주문할 수 없어요` : '모든 메뉴를 주문할 수 있어요' });
  }

  M.closeTo = () => { if (App.ctx && App.ctx.query) delete App.ctx.query.m; if (M.q) { M.q = null; history.replaceState(null, '', '#/menu'); } };
  App.screens.menu = {
    title: '메뉴판 관리',
    onEnter() { M.edit = null; M.err = {}; M.ocr = null; M.opt = null; M.q = null; },
    render(ctx) {
      const st = O.st;
      /* 주소의 ?m= 로 고른 메뉴의 수정 칸을 연다 */
      const qm = ctx && ctx.query && ctx.query.m;
      if (qm && M.q !== qm) { const m = st.menus.find((x) => x.id === qm); if (m) { M.edit = JSON.parse(JSON.stringify(m)); M.err = {}; M.tab = 'menu'; } }
      M.q = qm || null;
      const TABS = [['menu', `메뉴 ${st.menus.length}`], ['cat', `카테고리 ${st.cats.length}`], ['opt', `옵션 ${st.optGroups.length}`]];
      const sold = st.menus.filter((m) => m.sold).length;
      return O.page({
        title: '메뉴판 관리',
        tip: ['고친 메뉴는 저장하면 바로 손님 화면에 보여요', '품절은 오늘만 쓰고, 숨기기는 다시 켤 때까지 손님 화면에 보이지 않아요'],
        body: html`${M.ocr ? '' : menuHero(st)}${ui.tabs(TABS.map(([k, l]) => ({ key: k, label: l, action: 'mn.tab' })), M.tab)}${M.ocr ? ocrView() : { menu: menuTab, cat: catTab, opt: optTab }[M.tab]()}`,
      });
    },
    actions: {
      'mn.tab': (el, v) => { M.tab = v; App.render(); },
      'mn.cat': (el, v) => { M.cat = v; App.render(); },
      'mn.new': () => { M.closeTo(); M.edit = blank(); M.err = {}; App.dirty = true; App.render(); },
      'mn.edit': (el, id) => { M.edit = JSON.parse(JSON.stringify(O.st.menus.find((m) => m.id === id))); M.err = {}; App.dirty = true; App.render(); },
      'mn.close': () => { M.edit = null; M.closeTo(); App.dirty = false; App.render(); },
      'mn.del': async () => {
        const d = M.edit;
        const ok = await App.modal({ title: `${App.josa(d.name, '을', '를')} 삭제할까요?`, body: '메뉴판과 손님 화면에서 사라져요. 지난 주문 내역은 그대로 남아요', ok: '삭제', irreversible: true });
        if (!ok) return;
        const st = O.st;
        st.menus = st.menus.filter((m) => m.id !== d.id);
        if (st.prep) delete st.prep[d.id];
        O.save(); O.log('수정', `사장님이 메뉴 ${App.josa(d.name, '을', '를')} 삭제했어요`);
        M.edit = null; M.closeTo(); App.dirty = false;
        App.toast(`${App.josa(d.name, '을', '를')} 삭제했어요`); App.render();
      },
      'mn.f': (el, v) => {
        const k = el.id.slice(3);
        M.edit[k] = ['price', 'cook', 'ten'].includes(k) ? (v.replace(/\D/g, '') === '' ? '' : Number(v.replace(/\D/g, ''))) : v;
        delete M.err[k === 'ten' ? 'cook' : k];
        if (k !== 'desc' && k !== 'name') App.render();
      },
      'mn.opt': (el, id, ) => { const o = M.edit.opts; const i = o.indexOf(el.dataset.value); if (i >= 0) o.splice(i, 1); else o.push(el.dataset.value); App.render(); },
      'mn.save': () => {
        const d = M.edit;
        M.err = {};
        if (!d.cat) M.err.cat = '카테고리를 골라 주세요';
        if (!d.name.trim()) M.err.name = '메뉴 이름을 넣어 주세요';
        else if (O.st.menus.some((m) => m.id !== d.id && m.name === d.name.trim())) M.err.name = '이미 있는 메뉴 이름이에요';
        if (d.price === '') M.err.price = '가격을 넣어 주세요';
        if ((d.cook === '') !== (d.ten === '')) M.err.cook = '1개/10개 조리시간을 함께 넣어 주세요';
        else if (d.cook !== '' && d.ten < d.cook) M.err.cook = '10개 조리시간을 1개 조리시간보다 길게 넣어 주세요';
        if (Object.keys(M.err).length) return App.render();
        d.name = d.name.trim();
        d.at = App.nowStamp();
        const st = O.st;
        if (d.id) { const i = st.menus.findIndex((m) => m.id === d.id); st.menus[i] = d; } else { d.id = nextId('M', st.menus); st.menus.push(d); }
        O.save(); O.remakeOrders(); M.edit = null; M.closeTo(); App.dirty = false;
        App.toast('저장했어요. 손님 화면에 바로 보여요'); App.render();
      },
      'mn.sold': (el, id) => { const m = O.st.menus.find((x) => x.id === id); m.sold = !m.sold; O.save(); App.toast(m.sold ? `${App.josa(m.name, '을', '를')} 품절로 바꿨어요` : `${App.josa(m.name, '을', '를')} 다시 팔아요`); App.render(); },
      'mn.hide': (el, id) => { const m = O.st.menus.find((x) => x.id === id); m.hidden = !m.hidden; O.save(); App.render(); },
      'mn.ocr': (el) => {
        if (!el.files || !el.files.length) return;
        M.ocr = OCR.map((x, i) => ({ ...x, i, on: !O.st.menus.some((m) => m.name === x.name) }));
        App.render();
      },
      'ocr.close': () => { M.ocr = null; App.render(); },
      'ocr.on': (el) => { const r = M.ocr[Number(el.dataset.value)]; r.on = !r.on; App.render(); },
      'ocr.f': (el, v) => { const [, k, i] = el.id.split('-'); M.ocr[Number(i)][k] = k === 'price' ? Number(v.replace(/\D/g, '') || 0) : v; },
      'ocr.add': () => {
        const st = O.st;
        const picked = M.ocr.filter((r) => r.on && r.name.trim());
        picked.forEach((r) => {
          let c = st.cats.find((x) => x.name === r.cat.trim());
          if (!c) { c = { id: nextId('C', st.cats), name: r.cat.trim() || '메뉴' }; st.cats.push(c); }
          st.menus.push({ id: nextId('M', st.menus), cat: c.id, name: r.name.trim(), price: r.price, desc: '', cook: '', ten: '', opts: [], sold: false, hidden: false, at: App.nowStamp() });
        });
        O.save(); O.remakeOrders(); M.ocr = null; M.tab = 'menu';
        O.log('상태 변경', `사장님이 메뉴판 사진으로 메뉴 ${picked.length}개를 등록했어요`);
        App.toast(`메뉴 ${picked.length}개를 추가했어요`); App.render();
      },
      'ct.name': (el, v) => { M.catName = v; M.catErr = ''; App.render(); },
      'ct.add': () => {
        const n = M.catName.trim();
        if (!n) return;
        if (O.st.cats.some((c) => c.name === n)) { M.catErr = '이미 있는 카테고리 이름이에요'; return App.render(); }
        O.st.cats.push({ id: nextId('C', O.st.cats), name: n }); O.save(); M.catName = ''; App.render();
      },
      'ct.up': (el, id) => { const a = O.st.cats; const i = a.findIndex((c) => c.id === id); [a[i - 1], a[i]] = [a[i], a[i - 1]]; O.save(); App.render(); },
      'ct.del': async (el, id) => {
        const n = O.st.menus.filter((m) => m.cat === id).length;
        if (n) { App.toast(`메뉴 ${n}개를 다른 카테고리로 옮기면 삭제할 수 있어요`, 'info'); return; }
        const ok = await App.modal({ title: `${catName(id)} 카테고리를 삭제할까요?`, body: '손님 화면에서 이 카테고리가 사라져요', ok: '삭제', cancel: '닫기' });
        if (!ok) return;
        O.st.cats = O.st.cats.filter((c) => c.id !== id); O.save(); App.render();
      },
      'op.new': () => { M.opt = { id: null, name: '', required: false, multi: false, items: [{ name: '', price: '' }], err: '' }; App.render(); },
      'op.edit': (el, id) => { M.opt = { ...JSON.parse(JSON.stringify(O.st.optGroups.find((g) => g.id === id))), err: '' }; App.render(); },
      'op.close': () => { M.opt = null; App.render(); },
      'op.f': (el, v) => { M.opt.name = v; M.opt.err = ''; },
      'op.chk': (el, v) => { M.opt[el.id === 'op-req' ? 'required' : 'multi'] = v; App.render(); },
      'op.it': (el, v) => { const [, k, i] = el.id.split('-'); const it = M.opt.items[Number(i)]; if (k === 'it') it.name = v; else { it.price = v.replace(/\D/g, '') === '' ? '' : Number(v.replace(/\D/g, '')); App.render(); } },
      'op.addIt': () => { M.opt.items.push({ name: '', price: '' }); App.render(); },
      'op.rm': (el, i) => { M.opt.items.splice(Number(i), 1); App.render(); },
      'op.save': () => {
        const o = M.opt;
        const items = o.items.filter((it) => it.name.trim()).map((it) => ({ name: it.name.trim(), price: it.price === '' ? 0 : it.price }));
        if (!o.name.trim()) o.err = '옵션 이름을 넣어 주세요';
        else if (!items.length) o.err = '항목을 하나 이상 넣어 주세요';
        if (o.err) return App.render();
        const g = { id: o.id || nextId('G', O.st.optGroups), name: o.name.trim(), required: o.required, multi: o.multi, items };
        if (o.id) O.st.optGroups[O.st.optGroups.findIndex((x) => x.id === o.id)] = g; else O.st.optGroups.push(g);
        O.save(); M.opt = null; App.toast('옵션을 저장했어요'); App.render();
      },
      'op.del': async (el, id) => {
        const g = O.st.optGroups.find((x) => x.id === id);
        const n = O.st.menus.filter((m) => m.opts.includes(id)).length;
        const ok = await App.modal({ title: `${g.name} 옵션을 삭제할까요?`, body: n ? `메뉴 ${n}개에서도 이 옵션을 삭제해요` : '손님 화면에서 이 옵션이 사라져요', ok: '삭제', cancel: '닫기' });
        if (!ok) return;
        O.st.optGroups = O.st.optGroups.filter((x) => x.id !== id);
        O.st.menus.forEach((m) => { m.opts = m.opts.filter((x) => x !== id); });
        O.save(); App.render();
      },
    },
  };

  /* ---------- 판매량 관리: 정한 수량이 다 팔리면 저절로 품절 ---------- */
  const soldToday = (name) => O.orders.filter((o) => o.date === App.TODAY && o.status !== '취소').reduce((t, o) => t + o.items.filter((x) => x.name === name).reduce((a, x) => a + x.qty, 0), 0);
  App.screens.prep = {
    title: '판매량 관리',
    render() {
      const st = O.st;
      const rows = st.menus.filter((m) => !m.hidden);
      const table = ui.table({
        label: '판매량 관리',
        columns: [
          { key: 'name', label: '메뉴', width: 200, grow: true },
          { key: 'cat', label: '카테고리', width: 112, render: (m) => catName(m.cat) },
          { key: 'on', label: '준비량 정하기', width: 128, align: 'center', render: (m) => ui.toggle({ checked: st.prep[m.id] != null, action: 'pp.on', value: m.id, label: `${m.name} 준비량 정하기` }) },
          { key: 'qty', label: '준비량', width: 136, num: true, render: (m) => (st.prep[m.id] != null ? ui.input({ id: 'pp-' + m.id, value: st.prep[m.id], w: 'xs', num: true, suffix: '개', max: 4, on: 'pp.qty', label: `${m.name} 준비량` }) : html`<span class="muted">정하지 않음</span>`) },
          { key: 'sold', label: '오늘 판매', width: 104, num: true, render: (m) => fmt.num(soldToday(m.name)) + '개' },
          { key: 'left', label: '남은 수량', width: 104, num: true, render: (m) => (st.prep[m.id] != null ? html`<b>${fmt.num(Math.max(0, st.prep[m.id] - soldToday(m.name)))}개</b>` : '-') },
          { key: 'st', label: '상태', width: 112, render: (m) => (m.sold || (st.prep[m.id] != null && st.prep[m.id] - soldToday(m.name) <= 0) ? ui.badge('품절', 'bad') : ui.badge('판매 중', 'ok')) },
        ],
        rows,
        empty: ui.empty({ text: '메뉴를 등록하면 메뉴별로 오늘 준비할 수량을 정할 수 있어요', action: ui.button({ label: '메뉴판 관리', href: '#/menu' }) }),
      });
      return O.page({
        title: '판매량 관리',
        tip: ['정한 수량이 다 팔리면 자동으로 품절이 돼요', '준비량은 매일 영업을 시작할 때 다시 채워요'],
        body: ui.tableCard({ table, total: rows.length, key: 'prep' }),
      });
    },
    actions: {
      'pp.on': (el, id) => { const p = O.st.prep; if (p[id] != null) delete p[id]; else p[id] = 20; O.save(); App.render(); },
      'pp.qty': (el, v) => { O.st.prep[el.id.slice(3)] = Number(v.replace(/\D/g, '') || 0); O.save(); },
    },
  };

  /* ---------- 언어 번역: 원문을 저장한 뒤에 고치면 재번역 필요 ---------- */
  const LANGS = ['영어', '중국어(간체)', '중국어(번체)', '일본어', '베트남어', '태국어'];
  const tstate = (m, lang) => { const s = (O.st.trans.saved[m.id] || {})[lang]; if (!s) return '번역 전'; return m.at && m.at > s ? '재번역 필요' : '번역됨'; };
  const TT = { 번역됨: 'ok', '재번역 필요': 'warn', '번역 전': 'neutral' };
  /* 번역 결과 미리보기용 사전: 견본 메뉴만 실제 번역을 넣고, 나머지는 원문을 그대로 보여 준다 (프로토타입) */
  const DICT = {
    아메리카노: ['Americano', '美式咖啡', '美式咖啡', 'アメリカーノ', 'Cà phê Americano', 'อเมริกาโน่'],
    카페라떼: ['Caffe Latte', '拿铁咖啡', '拿鐵咖啡', 'カフェラテ', 'Cà phê latte', 'คาเฟ่ลาเต้'],
    바닐라라떼: ['Vanilla Latte', '香草拿铁', '香草拿鐵', 'バニララテ', 'Latte vani', 'วานิลลาลาเต้'],
    콜드브루: ['Cold Brew', '冷萃咖啡', '冷萃咖啡', 'コールドブリュー', 'Cà phê ủ lạnh', 'โคลด์บรูว์'],
    자몽에이드: ['Grapefruit Ade', '西柚气泡饮', '葡萄柚氣泡飲', 'グレープフルーツエイド', 'Nước bưởi có ga', 'เกรปฟรุตเอด'],
    유자차: ['Yuja Tea', '柚子茶', '柚子茶', 'ゆず茶', 'Trà thanh yên', 'ชายูจา'],
    딸기우유: ['Strawberry Milk', '草莓牛奶', '草莓牛奶', 'いちごミルク', 'Sữa dâu', 'นมสตรอว์เบอร์รี'],
    치즈케이크: ['Cheesecake', '芝士蛋糕', '起司蛋糕', 'チーズケーキ', 'Bánh phô mai', 'ชีสเค้ก'],
    크로플: ['Croffle', '可颂华夫饼', '可頌鬆餅', 'クロッフル', 'Bánh croffle', 'ครอฟเฟิล'],
    마들렌: ['Madeleine', '玛德琳蛋糕', '瑪德蓮蛋糕', 'マドレーヌ', 'Bánh madeleine', 'มาเดอลีน'],
  };
  const edits = () => (O.st.trans.edit = O.st.trans.edit || {});
  const tname = (m, l) => { const e = (edits()[m.id] || {})[l]; if (e) return e; const d = DICT[m.name]; return d ? d[LANGS.indexOf(l)] : m.name; };
  /* 고른 메뉴만 번역하기 (2026-12-14). 고르지 않으면 번역이 필요한 메뉴를 모두 번역한다 */
  const TS = new Set();
  App.screens.trans = {
    title: '언어 번역',
    render(ctx) {
      const st = O.st;
      const langs = st.trans.langs;
      const need = st.menus.filter((m) => langs.some((l) => tstate(m, l) !== '번역됨')).length;
      const sel = st.menus.find((m) => m.id === ctx.query.m) || st.menus[0];
      const table = ui.table({
        label: '메뉴 번역 상태',
        columns: [{ key: 'name', label: '메뉴', width: 160, grow: true }].concat(langs.map((l) => ({ key: l, label: l, width: 124, render: (m) => ui.badge(tstate(m, l), TT[tstate(m, l)]) }))),
        rows: st.menus,
        select: { selected: TS, action: 'tr.sel', allAction: 'tr.selAll' },
        rowHref: (m) => `#/menu/translate?m=${m.id}`,
        rowClass: (m) => (sel && m.id === sel.id ? 'is-selected' : ''),
        empty: ui.empty({ text: '메뉴를 등록하면 번역할 수 있어요', action: ui.button({ label: '메뉴판 관리', href: '#/menu' }) }),
      });
      /* 번역 결과: 고른 메뉴가 손님 화면에 언어별로 어떻게 보이는지. 사장님이 직접 고칠 수 있다 */
      const result = sel ? ui.panel({
        title: `${sel.name} 번역 결과`,
        tip: ['손님 휴대폰 언어가 이 언어면 이 이름으로 보여요', '직접 고친 이름은 다시 번역해도 바뀌지 않아요'],
        flush: true,
        body: ui.table({
          label: '언어별 메뉴 이름',
          columns: [
            { key: 'lang', label: '언어', width: 112 },
            { key: 'name', label: '손님 화면 메뉴 이름', width: 240, grow: true, render: (r) => (r.lang === '한국어' ? html`<b>${sel.name}</b>` : r.state === '번역 전' ? html`<span class="sub">번역하면 여기에 보여요</span>` : ui.input({ id: 'tn-' + r.lang, value: tname(sel, r.lang), w: 'full', on: 'tr.edit', label: `${r.lang} 메뉴 이름` })) },
            { key: 'state', label: '상태', width: 124, render: (r) => (r.lang === '한국어' ? '원문' : ui.badge((edits()[sel.id] || {})[r.lang] ? '직접 고침' : r.state, (edits()[sel.id] || {})[r.lang] ? 'brand' : TT[r.state])) },
          ],
          rows: [{ id: 'ko', lang: '한국어' }].concat(langs.map((l) => ({ id: l, lang: l, state: tstate(sel, l) }))),
        }),
      }) : '';
      return O.page({
        title: '언어 번역',
        tip: ['손님 휴대폰 언어에 맞춰 메뉴 이름과 설명을 보여 줘요', '메뉴를 고치면 그 메뉴는 다시 번역해야 해요', '메뉴를 누르면 언어별 번역 결과를 볼 수 있어요'],
        actions: TS.size ? html`${ui.button({ label: '선택 해제', action: 'tr.clear' })}${ui.button({ label: `고른 메뉴 ${TS.size}개 번역하기`, variant: 'primary', action: 'tr.run' })}` : ui.button({ label: need ? `메뉴 ${need}개 번역하기` : '모두 번역했어요', variant: 'primary', action: 'tr.run', disabled: !need }),
        body: html`${ui.panel({ title: '보여 줄 언어', body: html`<div class="check-row">${LANGS.map((l) => ui.checkbox({ id: 'tr-' + l, checked: langs.includes(l), label: l, on: 'tr.lang', value: l }))}</div>` })}<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(400px,40%);gap:var(--sp-16);align-items:start">${ui.tableCard({ table, total: st.menus.length, key: 'trans' })}${result}</div>`,
      });
    },
    actions: {
      'tr.lang': (el) => { const l = el.dataset.value; const a = O.st.trans.langs; const i = a.indexOf(l); if (i >= 0) a.splice(i, 1); else a.splice(LANGS.filter((x) => a.includes(x) || x === l).indexOf(l), 0, l); O.save(); App.render(); },
      'tr.edit': (el, v) => { const id = (App.ctx && App.ctx.query && App.ctx.query.m) || O.st.menus[0].id; const l = el.id.slice(3); const e = (edits()[id] = edits()[id] || {}); if (v.trim()) e[l] = v.trim(); else delete e[l]; O.save(); },
      'tr.run': () => {
        const st = O.st;
        const at = App.nowStamp();
        let n = 0;
        /* 고른 메뉴는 이미 번역됐어도 다시 번역한다. 직접 고친 이름은 그대로 둔다 */
        const picked = TS.size > 0;
        st.menus.forEach((m) => { if (picked && !TS.has(m.id)) return; const s = (st.trans.saved[m.id] = st.trans.saved[m.id] || {}); let hit = false; st.trans.langs.forEach((l) => { if (picked || tstate(m, l) !== '번역됨') { s[l] = at; hit = true; } }); if (hit) n += 1; });
        TS.clear(); O.save(); App.toast(`메뉴 ${n}개를 번역했어요`); App.render();
      },
      'tr.sel': (el, on) => { const id = el.dataset.value; if (on) TS.add(id); else TS.delete(id); App.render(); },
      'tr.selAll': (el, on) => { O.st.menus.forEach((m) => (on ? TS.add(m.id) : TS.delete(m.id))); App.render(); },
      'tr.clear': () => { TS.clear(); App.render(); },
    },
  };
})();
