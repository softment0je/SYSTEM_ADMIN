/* 비즈사이트: 브랜드가 운영하는 정보(브랜드 소개, 기본 설정, 그룹관 이름 및 이미지, 그룹관 매장 및 노출 순서)를 고치는 곳 (기준서 0. 정보별 수정 위치)
   결제 연동, 통합결제, 수수료, 계약, 소속은 관리자사이트에서만 고치고 여기서는 보기만 한다
   ?brand=브랜드ID 로 열면 그 브랜드 권한으로 연다. 바꾼 값은 qro.bizSync 로 관리자사이트와 주고받는다 (2026-12-11) */
(function () {
  const { html, ui, attrs, fmt } = App;
  const D = App.data;
  const SESSION = 'qro.bizSession';
  const B = {};
  App.biz = B;

  /* ---------- 로그인한 브랜드 ---------- */
  const q = new URLSearchParams(location.search);
  const fromUrl = q.get('brand');
  if (fromUrl && App.brand(fromUrl)) localStorage.setItem(SESSION, fromUrl);
  B.id = () => { const id = localStorage.getItem(SESSION); return id && App.brand(id) && id !== 'b0' ? id : null; };
  B.brand = () => App.brand(B.id());
  const storesOfBrand = () => D.stores.filter((s) => s.brandId === B.id());
  const groupsOfBrand = () => D.groups.filter((g) => g.brandId === B.id());
  const membersOf = (g) => D.stores.filter((s) => s.groupIds.includes(g.id));
  const payStoreOf = (g) => (g.unified && g.payStore ? App.storeBy(g.payStore) : g.unified ? membersOf(g)[0] : null);
  const inUnified = (s, except) => D.groups.some((g) => g.id !== except && g.unified && s.groupIds.includes(g.id));

  /* ---------- 껍데기 ---------- */
  App.HOME = '/groups';
  const MENU = [
    ['groups', '그룹관 관리', '#/groups', 'grid'],
    ['brand', '브랜드 정보', '#/brand', 'store'],
    ['stores', '소속 매장', '#/stores', 'building'],
  ];
  const logo = (h = 24) => App.raw(`<img class="brand-logo" src="assets/qrorder_logo.png" alt="" height="${h}" width="${Math.round((h * 332) / 122)}">`);
  function topbar() {
    const b = B.brand();
    const co = App.company(b.companyId);
    return html`<header class="topbar">
      <a class="brand" href="#/groups" aria-label="QR오더 비즈사이트">${logo(24)}<span class="brand-name">비즈사이트</span></a>
      <div class="biz-who"><b>${b.name}</b><span>${co ? co.name : ''}</span></div>
      <div class="topbar-right">
        ${ui.button({ label: '관리자사이트에서 이 브랜드 보기', icon: 'external', variant: 'ghost', href: `index.html#/brands?q=${encodeURIComponent(b.name)}`, target: '_blank' })}
        ${ui.button({ label: '다른 브랜드로 보기', variant: 'ghost', action: 'bz.out' })}
      </div>
    </header>`;
  }
  function sidebar(active) {
    return html`<nav class="sidebar" aria-label="메뉴"><div class="nav-group">${MENU.map(([k, label, href, icon]) => html`<a ${attrs({ class: 'nav-item nav-top' + (k === active ? ' is-active' : ''), href, 'aria-current': k === active ? 'page' : null })}>${ui.icon(icon, 16)}<span>${label}</span></a>`)}</div></nav>`;
  }
  App.actions['bz.out'] = () => { localStorage.removeItem(SESSION); App.go('#/pick'); App.render(); };
  App.canEnter = (ctx) => ctx.screen === 'pick' || !!B.id();
  App.shell = () => {
    const ctx = App.ctx;
    if (ctx.screen === 'pick' || !B.id()) return App.screens.pick.render();
    const scr = App.screens[ctx.screen] || App.screens.notFound;
    const title = typeof scr.title === 'function' ? scr.title(ctx) : scr.title;
    document.title = `${title} | QR오더 비즈사이트`;
    const content = ctx.loading ? html`<div class="page">${ui.pageHead({ title })}<div class="panel state-panel">${ui.loading({ rows: 6 })}</div></div>` : scr.render(ctx);
    return html`<div class="app">${topbar()}${sidebar(scr.menu || ctx.screen)}<main class="main" data-keep-scroll="main" id="main">${content}</main></div>`;
  };

  /* 검토용: 브랜드 고르기. 실제로는 브랜드 계정으로 로그인한다 */
  App.screens.pick = {
    title: '브랜드 고르기',
    render() {
      document.title = '브랜드 고르기 | QR오더 비즈사이트';
      const list = D.brands.filter((b) => b.id !== 'b0');
      return html`<div class="o-login biz-pick"><div class="o-login-card">
        <div class="o-login-brand">${logo(28)}<span>비즈사이트</span></div>
        <h1>어느 브랜드로 볼까요?</h1>
        <div class="biz-pick-list">${list.map((b) => html`<button type="button" class="menu-item" data-action="bz.pick" data-value="${b.id}"><b>${b.name}</b><span class="muted">${(App.company(b.companyId) || {}).name || ''}</span></button>`)}</div>
      </div></div>`;
    },
  };
  App.actions['bz.pick'] = (el, id) => { localStorage.setItem(SESSION, id); App.go('#/groups'); App.render(); };

  /* ---------- 그룹관 관리: 목록 ---------- */
  const NG = { on: false, name: '', period: '상시', err: '' };
  App.screens.groups = {
    title: '그룹관 관리',
    onEnter() { Object.assign(NG, { on: false, name: '', period: '상시', err: '' }); },
    render(ctx) {
      const rows = ctx.view === 'empty' ? [] : groupsOfBrand();
      const form = NG.on ? ui.panel({
        title: '새 그룹관',
        actions: html`${ui.button({ label: '취소', action: 'ng.cancel' })}${ui.button({ label: '만들기', variant: 'primary', action: 'ng.save' })}`,
        body: html`<div class="form-grid">
          ${ui.formRow({ label: '그룹관명', forId: 'ng-name', control: ui.input({ id: 'ng-name', value: NG.name, w: 'l', max: 30, on: 'ng.f', bad: !!NG.err }), error: NG.err })}
          ${ui.formRow({ label: '운영 기간', forId: 'ng-period', control: ui.input({ id: 'ng-period', value: NG.period, w: 'l', max: 30, on: 'ng.f' }) })}
        </div>`,
      }) : '';
      return html`<div class="page">
        ${ui.pageHead({ title: '그룹관 관리', actions: ui.button({ label: '그룹관 만들기', icon: 'plus', variant: 'primary', action: 'ng.open', disabled: NG.on }) })}
        ${form}
        ${ui.tableCard({
          key: 'bz-groups',
          table: ui.table({
            rows, rowKey: 'id', label: '그룹관', rowHref: (g) => `#/groups/${g.id}`,
            empty: ui.empty({ text: '아직 만든 그룹관이 없어요. 푸드코트나 행사처럼 여러 매장을 한 화면에 묶을 때 만들어 주세요', action: ui.button({ label: '그룹관 만들기', action: 'ng.open' }) }),
            columns: [
              { key: 'name', label: '그룹관명', width: 240, render: (g) => html`<a class="cell-link" href="#/groups/${g.id}">${g.name}</a>` },
              { key: 'period', label: '운영 기간', width: 216, tnum: true },
              { key: 'n', label: '그룹관 매장', width: 112, num: true, render: (g) => `${membersOf(g).length}곳` },
              { key: 'unified', label: '통합결제', width: 104, render: (g) => ui.badge(g.unified ? '사용' : '사용 안 함') },
              { key: 'desc', label: '설명', width: 280, grow: true },
            ],
          }),
          total: rows.length,
        })}
      </div>`;
    },
  };
  App.actions['ng.open'] = () => { NG.on = true; App.render(); };
  App.actions['ng.cancel'] = () => { NG.on = false; NG.err = ''; App.dirty = false; App.render(); };
  App.actions['ng.f'] = (el, v) => { NG[el.id.slice(3)] = v; NG.err = ''; App.dirty = true; };
  App.actions['ng.save'] = () => {
    const name = NG.name.trim();
    if (!name) { NG.err = '그룹관명을 넣어 주세요'; return App.render(); }
    if (groupsOfBrand().some((g) => g.name === name)) { NG.err = '같은 이름의 그룹관이 있어요'; return App.render(); }
    const b = B.brand();
    const g = { id: 'g' + Date.now().toString(36), name, brandId: b.id, period: NG.period.trim() || '상시', alimtalk: b.defaultClass === '행사용' ? '행사 세트' : '기본 세트', unified: false, desc: '', display: '', banner: null };
    App.bizPatch((x) => { x.newGroups.push(g); });
    NG.on = false; App.dirty = false;
    App.toast(`${name} 그룹관을 만들었어요. 그룹관 매장을 넣어 주세요`);
    App.go(`#/groups/${g.id}`);
  };

  /* ---------- 그룹관 상세 ---------- */
  const IMGS = [
    { key: 'top', name: '그룹관 상단 배너', where: '그룹관 첫 화면 맨 위', spec: '가로 1080px 이상' },
    { key: 'popup', name: '접속 팝업 이미지', where: '그룹관에 들어올 때 한 번', spec: '규격을 정하는 중이에요' },
    { key: 'strip', name: '공통 띠배너', where: '그룹관 매장 메뉴판 위', spec: '1005 × 168px (가로 6 : 세로 1)' },
  ];
  const G = { id: null, edit: false, d: null, err: '', pick: '' };
  const group = () => { const g = App.group(G.id); return g && g.brandId === B.id() ? g : null; };
  const patchGroup = (fn) => App.bizPatch((x) => { const g = group(); x.groups[g.id] = x.groups[g.id] || {}; fn(x.groups[g.id], g); });
  App.screens.groupDetail = {
    menu: 'groups',
    title: (ctx) => (App.group(ctx.params.id) || {}).name || '그룹관 상세',
    key: (ctx) => ctx.params.id,
    onEnter(ctx) { Object.assign(G, { id: ctx.params.id, edit: false, d: null, err: '', pick: '' }); },
    render() {
      const g = group();
      const back = { href: '#/groups', label: '그룹관 관리' };
      if (!g) return html`<div class="page">${ui.pageHead({ back, title: '그룹관 상세' })}<div class="panel state-panel">${ui.empty({ text: '이 브랜드의 그룹관이 아니에요', action: ui.button({ label: '그룹관 관리 보기', href: '#/groups' }) })}</div></div>`;
      const members = membersOf(g);
      const ps = payStoreOf(g);
      const info = G.edit
        ? html`<div class="form-grid">
            ${ui.formRow({ label: '그룹관명', forId: 'gd-name', control: ui.input({ id: 'gd-name', value: G.d.name, w: 'l', max: 30, on: 'gd.f', bad: !!G.err }), error: G.err })}
            ${ui.formRow({ label: '운영 기간', forId: 'gd-period', control: ui.input({ id: 'gd-period', value: G.d.period, w: 'l', max: 30, on: 'gd.f' }) })}
            ${ui.formRow({ label: '설명', forId: 'gd-desc', control: ui.input({ id: 'gd-desc', value: G.d.desc, w: 'xl', max: 60, on: 'gd.f' }) })}
            ${ui.formRow({ label: '그룹관 안내 문구', forId: 'gd-display', control: ui.input({ id: 'gd-display', value: G.d.display, w: 'xl', max: 40, on: 'gd.f' }) })}
          </div>`
        : ui.kv([
          { label: '그룹관명', value: g.name }, { label: '운영 기간', value: g.period, num: true },
          { label: '설명', value: g.desc || html`<span class="muted">없음</span>`, span: 2 }, { label: '그룹관 안내 문구', value: g.display || html`<span class="muted">없음</span>`, span: 2 },
        ], 2);
      const imgs = g.images || {};
      const pool = storesOfBrand().filter((s) => !s.groupIds.includes(g.id) && s.serviceStatus !== '해지' && !inUnified(s, g.id));
      const lock = g.unified;
      const addBar = lock
        ? ui.msg('통합결제 중에는 그룹관 매장을 넣거나 뺄 수 없어요. 노출 순서는 바꿀 수 있어요', 'info')
        : html`<div class="biz-add">${pool.length
          ? html`${ui.select({ id: 'gd-pick', value: G.pick, w: 'l', on: 'gd.pick', placeholder: '매장 선택', label: '넣을 매장', options: pool.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` })) })}${ui.button({ label: '그룹관에 넣기', variant: 'primary', action: 'gd.add', disabled: !G.pick })}`
          : html`<span class="muted">더 넣을 수 있는 ${B.brand().name} 매장이 없어요</span>`}</div>`;
      return html`<div class="page">
        ${ui.pageHead({ back, title: g.name })}
        <div class="stack">
          ${ui.panel({
            title: '기본 정보',
            actions: G.edit ? html`${ui.button({ label: '취소', action: 'gd.cancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'gd.save' })}` : ui.button({ label: '수정', action: 'gd.edit' }),
            body: info,
          })}
          ${ui.panel({
            title: '그룹관 이미지',
            body: html`<div class="biz-imgs">${IMGS.map((m) => html`<div class="biz-img">
              <div class="biz-img-head"><b>${m.name}</b><span class="muted">${m.where}, ${m.spec}</span></div>
              <div class="biz-img-row">${imgs[m.key] ? html`<span class="tnum">${imgs[m.key]}</span>` : html`<span class="muted">올린 이미지가 없어요</span>`}
                ${ui.button({ label: imgs[m.key] ? '바꾸기' : '올리기', size: 'sm', icon: 'upload', action: 'gd.img', value: m.key })}
                ${imgs[m.key] ? ui.button({ label: '지우기', size: 'sm', variant: 'ghost', action: 'gd.imgDel', value: m.key }) : ''}</div>
            </div>`)}</div>`,
          })}
          ${ui.panel({
            title: '그룹관 매장 및 노출 순서',
            actions: ui.pickBar({ id: 'gd-members', rows: members, rowKey: 'code', actions: [{ label: '빼기', action: 'gd.out', disabled: () => lock, why: () => (lock ? '통합결제 중에는 뺄 수 없어요' : null) }] }),
            flush: true,
            body: html`<div class="flush-msg">${addBar}</div>${ui.table({
              rows: members, rowKey: 'code', label: '그룹관 매장', pick: 'gd-members',
              empty: ui.empty({ text: '넣은 매장이 없어요. 위에서 매장을 골라 넣어 주세요' }),
              columns: [
                { key: 'order', label: '순서', width: 64, num: true, seq: true },
                { key: 'code', label: '매장식별코드', width: 120, tnum: true },
                { key: 'name', label: '매장명', width: 220, grow: true },
                { key: 'bizStatus', label: '영업 상태', width: 104, render: (s) => ui.badge(s.bizStatus) },
                { key: 'move', label: '순서 바꾸기', width: 128, render: (s) => { const i = members.indexOf(s); return html`<div class="btn-group">${ui.button({ title: '위로', icon: 'chevronUp', size: 'sm', variant: 'ghost', action: 'gd.up', value: s.code, disabled: i === 0 })}${ui.button({ title: '아래로', icon: 'chevronDown', size: 'sm', variant: 'ghost', action: 'gd.down', value: s.code, disabled: i === members.length - 1 })}</div>`; } },
              ],
            })}`,
          })}
          ${ui.panel({
            title: '통합결제',
            body: html`<p class="up-now${g.unified ? ' is-on' : ''}">${g.unified && ps ? html`지금은 그룹관 매장 ${members.length}곳의 주문 돈을 모두 <b>${ps.name}</b>에서 받아요` : '지금은 손님이 주문한 매장이 각자 돈을 받아요'}</p>
              <p class="up-what">통합결제를 켜고 끄는 일은 QR오더 운영팀이 해요. 필요하면 고객센터로 알려 주세요</p>`,
          })}
        </div>
      </div>`;
    },
  };
  App.actions['gd.edit'] = () => { const g = group(); G.edit = true; G.d = { name: g.name, period: g.period, desc: g.desc || '', display: g.display || '' }; App.render(); };
  App.actions['gd.cancel'] = () => { G.edit = false; G.err = ''; App.dirty = false; App.render(); };
  App.actions['gd.f'] = (el, v) => { G.d[el.id.slice(3)] = v; G.err = ''; App.dirty = true; };
  App.actions['gd.save'] = () => {
    const name = G.d.name.trim();
    if (!name) { G.err = '그룹관명을 넣어 주세요'; return App.render(); }
    patchGroup((p) => Object.assign(p, { name, period: G.d.period.trim() || '상시', desc: G.d.desc.trim(), display: G.d.display.trim() }));
    G.edit = false; App.dirty = false;
    App.toast('저장했어요');
    App.render();
  };
  App.actions['gd.img'] = (el, k) => { const name = `${k}_${App.TODAY.replace(/-/g, '')}.png`; patchGroup((p, g) => { p.images = { ...(g.images || {}), [k]: name }; }); App.toast('이미지를 올렸어요'); App.render(); };
  App.actions['gd.imgDel'] = (el, k) => { patchGroup((p, g) => { const m = { ...(g.images || {}) }; delete m[k]; p.images = m; }); App.toast('이미지를 지웠어요'); App.render(); };
  App.actions['gd.pick'] = (el, v) => { G.pick = v; App.render(); };
  const setMembers = (codes) => patchGroup((p) => { p.members = codes; });
  App.actions['gd.add'] = () => {
    const g = group();
    const s = App.storeBy(G.pick);
    if (!s || g.unified) return;
    setMembers([...membersOf(g).map((x) => x.code), s.code]);
    G.pick = '';
    App.toast(`${App.josa(s.name, '을', '를')} 그룹관에 넣었어요`);
    App.render();
  };
  App.actions['gd.out'] = async (el, code) => {
    const g = group();
    const s = App.storeBy(code);
    if (g.unified) return;
    const ok = await App.modal({ title: `${App.josa(s.name, '을', '를')} 그룹관에서 뺄까요?`, body: '손님 화면의 그룹관에서 이 매장이 사라져요. 매장 주문은 그대로 받아요', ok: '빼기' });
    if (!ok) return;
    setMembers(membersOf(g).map((x) => x.code).filter((c) => c !== code));
    App.toast(`${App.josa(s.name, '을', '를')} 그룹관에서 뺐어요`);
    App.render();
  };
  const move = (code, d) => {
    const codes = membersOf(group()).map((x) => x.code);
    const i = codes.indexOf(code);
    const j = i + d;
    if (j < 0 || j >= codes.length) return;
    [codes[i], codes[j]] = [codes[j], codes[i]];
    setMembers(codes);
    App.render();
  };
  App.actions['gd.up'] = (el, code) => move(code, -1);
  App.actions['gd.down'] = (el, code) => move(code, 1);

  /* ---------- 브랜드 정보 ---------- */
  const BI = { edit: null, d: null };
  App.screens.brand = {
    title: '브랜드 정보',
    onEnter() { BI.edit = null; BI.d = null; },
    render() {
      const b = B.brand();
      const co = App.company(b.companyId);
      const set = b.settings || {};
      const cfg = (k, def) => (set[k] ?? def);
      const introPanel = ui.panel({
        title: '브랜드 소개',
        actions: BI.edit === 'intro' ? html`${ui.button({ label: '취소', action: 'bi.cancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'bi.save' })}` : ui.button({ label: '수정', action: 'bi.edit', value: 'intro', disabled: !!BI.edit }),
        body: BI.edit === 'intro'
          ? ui.textarea({ id: 'bi-intro', value: BI.d.intro, w: 'xl', rows: 4, max: 300, on: 'bi.f', label: '브랜드 소개' })
          : html`<p class="${b.intro ? '' : 'muted'}" style="white-space:pre-wrap">${b.intro || '아직 소개를 넣지 않았어요'}</p>`,
      });
      const setPanel = ui.panel({
        title: '매장 기본 설정',
        tip: ['새로 들어오는 소속 매장의 기본값이에요. 매장에서 따로 바꾼 값은 그대로 둬요'],
        actions: BI.edit === 'set' ? html`${ui.button({ label: '취소', action: 'bi.cancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'bi.save' })}` : ui.button({ label: '수정', action: 'bi.edit', value: 'set', disabled: !!BI.edit }),
        body: html`<div class="inline-fields">
          ${App.BRAND_CFG.map(([k, l, def]) => ui.field({ label: l, control: ui.toggle({ checked: BI.edit === 'set' ? BI.d[k] : cfg(k, def), action: 'bi.t', value: k, label: l, disabled: BI.edit !== 'set' }) }))}
          ${ui.field({ label: '알림톡 유형', forId: 'bi-talkType', control: ui.select({ id: 'bi-talkType', value: BI.edit === 'set' ? BI.d.talkType : cfg('talkType', '일반'), w: 's', on: 'bi.f', options: ['일반', '야외형', '체험형'], disabled: BI.edit !== 'set' }) })}
        </div>`,
      });
      return html`<div class="page">
        ${ui.pageHead({ title: '브랜드 정보' })}
        <div class="stack">
          ${ui.panel({
            title: '소속',
            body: html`${ui.kv([
              { label: '브랜드명', value: b.name }, { label: '기업', value: co ? co.name : '-' },
              { label: '기본 매장 분류', value: b.defaultClass || '매장용' }, { label: '소속 매장', value: `${storesOfBrand().length}곳`, num: true },
            ], 4)}<p class="up-what" style="margin:var(--sp-12) 0 0">브랜드명, 기업, 수수료, 결제 연동은 QR오더 운영팀이 관리해요</p>`,
          })}
          ${introPanel}
          ${setPanel}
        </div>
      </div>`;
    },
  };
  App.actions['bi.edit'] = (el, k) => { const b = B.brand(); const set = b.settings || {}; BI.edit = k; BI.d = { intro: b.intro || '', talkType: set.talkType || '일반', ...Object.fromEntries(App.BRAND_CFG.map(([x, , def]) => [x, set[x] ?? def])) }; App.render(); };
  App.actions['bi.cancel'] = () => { BI.edit = null; App.dirty = false; App.render(); };
  App.actions['bi.f'] = (el, v) => { BI.d[el.id.slice(3)] = v; App.dirty = true; };
  App.actions['bi.t'] = (el, k) => { BI.d[k] = !BI.d[k]; App.dirty = true; App.render(); };
  App.actions['bi.save'] = () => {
    const b = B.brand();
    App.bizPatch((x) => {
      const p = (x.brands[b.id] = x.brands[b.id] || {});
      if (BI.edit === 'intro') p.intro = BI.d.intro.trim();
      else p.settings = { ...(b.settings || {}), talkType: BI.d.talkType, ...Object.fromEntries(App.BRAND_CFG.map(([k]) => [k, !!BI.d[k]])) };
    });
    BI.edit = null; App.dirty = false;
    App.toast('저장했어요');
    App.render();
  };

  /* ---------- 소속 매장 (보기만) ---------- */
  const SL = { q: '', page: 1 };
  App.screens.stores = {
    title: '소속 매장',
    onEnter() { SL.page = 1; },
    render(ctx) {
      const all = ctx.view === 'empty' ? [] : storesOfBrand();
      const rows = SL.q.trim() ? all.filter((s) => s.name.includes(SL.q.trim()) || s.code.includes(SL.q.trim().toUpperCase())) : all;
      const size = App.pageSize('bz-stores', 50);
      const pg = App.paginate(App.presort('소속 매장', rows), SL.page, size);
      SL.page = pg.page;
      const groupsOf = (s) => D.groups.filter((g) => s.groupIds.includes(g.id)).map((g) => g.name).join(', ');
      return html`<div class="page">
        ${ui.pageHead({ title: '소속 매장' })}
        <div class="list-bar">${ui.search({ id: 'sl-q', value: SL.q, w: 'l', on: 'sl.q', label: '매장명이나 매장식별코드로 찾기' })}<span></span></div>
        ${ui.tableCard({
          key: 'bz-stores', viewport: true,
          table: ui.table({
            rows: pg.rows, rowKey: 'code', label: '소속 매장',
            empty: ui.empty({ icon: 'search', text: all.length ? '찾는 매장이 없어요. 매장명 일부만 넣어 보세요' : '아직 소속 매장이 없어요' }),
            columns: [
              { key: 'code', label: '매장식별코드', width: 120, tnum: true },
              { key: 'name', label: '매장명', width: 220 },
              { key: 'cls', label: '매장 분류', width: 96 },
              { key: 'bizStatus', label: '영업 상태', width: 104, render: (s) => ui.badge(s.bizStatus) },
              { key: 'serviceStatus', label: '이용 상태', width: 104, render: (s) => ui.badge(s.serviceStatus) },
              { key: 'installDate', label: '설치일', width: 112, tnum: true, render: (s) => (s.installDate ? fmt.date(s.installDate) : html`<span class="muted">-</span>`) },
              { key: 'groups', label: '그룹관', width: 220, grow: true, render: (s) => groupsOf(s) || html`<span class="muted">-</span>` },
            ],
          }),
          total: rows.length, page: pg.page, pages: pg.pages, pageAction: 'sl.page', size, sizeAction: 'sl.size',
        })}
      </div>`;
    },
  };
  App.actions['sl.q'] = (el, v) => { SL.q = v; SL.page = 1; App.render(); };
  App.actions['sl.page'] = (el, v) => { SL.page = Number(v); App.render(); };
  App.actions['sl.size'] = (el) => { App.setPageSize('bz-stores', el.value); SL.page = 1; App.render(); };

  App.screens.notFound = {
    title: '없는 주소',
    render() { return html`<div class="page">${ui.pageHead({ title: '없는 주소' })}<div class="panel state-panel">${ui.empty({ icon: 'search', text: '왼쪽 메뉴에서 보려는 화면을 골라 주세요', action: ui.button({ label: '그룹관 관리로', href: '#/groups' }) })}</div></div>`; },
  };

  const R = App.route;
  R('/pick', 'pick');
  R('/groups', 'groups');
  R('/groups/:id', 'groupDetail');
  R('/brand', 'brand');
  R('/stores', 'stores');
  if (location.search) history.replaceState(null, '', location.pathname + (location.hash || '#/groups'));
  App.start();
})();
