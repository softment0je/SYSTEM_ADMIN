/* 레이아웃 껍데기: 상단 바, 좌측 메뉴, 본문, 검토용 화면 상태 전환 */
(function () {
  const { html, ui, attrs } = App;
  const D = App.data;

  App.MENU = [
    { group: '', icon: 'chart', items: [['dashboard', '대시보드', '#/dashboard']] },
    /* 2026-12-10 매장 묶음은 소속 순서(기업, 브랜드, 그룹관, 매장)로 위에서 아래로. 메뉴 하나짜리 묶음은 두지 않음 */
    { group: '매장', icon: 'store', items: [['stores', '매장 목록', '#/stores'], ['noOrders', '미주문 매장', '#/no-orders'], ['groups', '그룹관 관리', '#/groups'], ['brands', '브랜드 목록', '#/brands'], ['companies', '기업 목록', '#/companies'], ['applications', '가입 신청', '#/applications'], ['agencies', '대리점 관리', '#/agencies']] },
    { group: 'QR카드', icon: 'qr', items: [['qr', 'QR 관리', '#/qr'], ['deliveries', '배송 관리', '#/deliveries']] },
    { group: '주문 및 매출', icon: 'chart', items: [['orders', '주문 내역', '#/orders'], ['sales', '매출 관리', '#/sales'], ['orderErrors', '주문 에러 로그', '#/order-errors']] },
    { group: '정산 및 이용료', icon: 'card', items: [['settleCal', '정산 달력', '#/settlements/calendar'], ['settlements', '정산 내역', '#/settlements'], ['usage', '이용 현황', '#/usage'], ['billing', '청구 이력', '#/billing'], ['fees', '수수료 설정', '#/fees']] },
    { group: '손님 및 공지', icon: 'megaphone', items: [['members', '회원 정보', '#/members'], ['notices', '공지사항', '#/notices'], ['benefits', '혜택 및 콘텐츠', '#/benefits']] },
    { group: '설정', icon: 'sliders', items: [['accounts', '계정 및 권한', '#/accounts'], ['alimtalk', '알림톡 세트', '#/alimtalk'], ['dev', '개발 전용 메뉴', '#/dev']] },
  ];
  /* QR오더 로고: 받은 PNG(assets/qrorder_logo.png, 332x122)를 그대로 쓴다. 높이만 정하고 비율은 원본 그대로 둔다 */
  App.logo = (h = 24) => App.raw(`<img class="brand-logo" src="assets/qrorder_logo.png" alt="" height="${h}" width="${Math.round((h * 332) / 122)}">`);
  App.menuLabel = (key) => { for (const g of App.MENU) for (const [k, l] of g.items) if (k === key) return l; return ''; };

  function topbar() {
    const me = App.me();
    return html`<header class="topbar">
      <a class="brand" href="#/stores" aria-label="QR오더 관리자사이트">${App.logo(24)}<span class="brand-name">관리자사이트</span></a>
      <div class="svc" role="group" aria-label="서비스 전환">${['QR오더', 'QR페이', '셀리'].map((s) => html`<button ${attrs({ type: 'button', class: 'svc-item' + (s === 'QR오더' ? ' is-active' : ''), 'data-action': 'app.service', 'data-value': s, 'aria-pressed': s === 'QR오더' ? 'true' : 'false' })}>${s}</button>`)}</div>
      ${gsearch()}
      <div class="topbar-right">
        <div class="user-btn" aria-label="로그인한 사람"><span class="avatar">${me.name.slice(0, 1)}</span><span><span class="user-name">${me.name}</span><br><span class="user-org">${me.org}</span></span></div>
      </div>
    </header>`;
  }

  /* 통합 검색: 매장명, 매장식별코드, 사업자등록번호 */
  App.searchStores = (q, limit = 8) => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    const digits = t.replace(/\D/g, '');
    return D.stores.filter((s) => s.name.toLowerCase().includes(t) || s.code.toLowerCase().includes(t) || (digits.length >= 3 && s.bizNo.replace(/-/g, '').includes(digits))).slice(0, limit);
  };
  function gsearch() {
    const q = App.state.gq;
    const res = App.searchStores(q);
    const list = App.state.gopen && q.trim()
      ? html`<div class="gsearch-list" role="listbox">${res.length
        ? res.map((s, i) => html`<a class="gsearch-item${i === 0 ? ' is-first' : ''}" href="#/stores/${s.code}" data-action="app.gpick" data-value="${s.code}" role="option"><b>${s.name}</b><span>${s.code}</span><span>${App.brand(s.brandId).name}</span><span>${s.bizNo}</span></a>`)
        : html`<p class="gsearch-empty">찾는 매장이 없어요. 매장명 일부나 사업자등록번호 10자리로 찾아 주세요</p>`}</div>`
      : '';
    return html`<div class="gsearch">${ui.icon('search', 16)}<input ${attrs({ id: 'gsearch', class: 'input', type: 'search', value: q, placeholder: '매장명, 매장식별코드, 사업자등록번호로 찾기', 'aria-label': '통합 검색', 'data-input': 'app.gsearch', 'data-enter': 'app.genter', autocomplete: 'off' })}>${ui.button({ label: '검색', size: 'sm', variant: 'primary', action: 'app.genter' })}${list}</div>`;
  }
  /* 글자를 칠 때마다 찾지 않는다. 엔터를 치면 그때 찾아 목록을 연다 (2026-12-10) */
  App.actions['app.gsearch'] = (el, v) => { App.state.gq = v; if (App.state.gopen) { App.state.gopen = false; App.render(); } };
  App.actions['app.genter'] = () => { if (!App.state.gq.trim()) return; App.state.gopen = true; App.render(); };
  App.actions['app.gpick'] = (el, code) => { App.state.gq = ''; App.go('#/stores/' + code); };
  App.actions['app.service'] = (el, v) => { if (v !== 'QR오더') App.toast(`${v} 관리자사이트는 이 프로토타입에 들어 있지 않아요`, 'info'); };

  function sidebar(active) {
    return html`<nav class="sidebar" aria-label="메뉴">${App.MENU.map((g) => {
      const items = g.items.filter(([k]) => App.can(k));
      if (!items.length) return '';
      /* 제목 없는 묶음(대시보드)은 아이콘을 붙인 메뉴 한 줄로 맨 위에 둔다 */
      if (!g.group) return html`<div class="nav-group">${items.map(([k, label, href]) => html`<a ${attrs({ class: 'nav-item nav-top' + (k === active ? ' is-active' : ''), href, 'aria-current': k === active ? 'page' : null })}>${ui.icon(g.icon, 16)}<span>${label}</span></a>`)}</div>`;
      /* 묶음 제목을 누르면 접고 편다. 지금 보고 있는 화면이 든 묶음은 늘 펼쳐 두고, 접은 상태는 이 브라우저에 기억한다 */
      const here = items.some(([k]) => k === active);
      const open = here || !navFolded().includes(g.group);
      return html`<div class="nav-group${open ? '' : ' is-folded'}"><button ${attrs({ type: 'button', class: 'nav-group-title', 'data-action': 'app.navFold', 'data-value': g.group, 'aria-expanded': String(open), disabled: here })}>${ui.icon(g.icon, 16)}<span>${g.group}</span>${here ? '' : html`<i class="nav-fold">${ui.icon(open ? 'chevronUp' : 'chevronDown', 14)}</i>`}</button>${
        open ? items.map(([k, label, href, sub]) => html`<a ${attrs({ class: 'nav-item' + (sub ? ' is-sub' : '') + (k === active ? ' is-active' : ''), href, 'aria-current': k === active ? 'page' : null })}><span>${label}</span>${k === 'noOrders' && App.noOrderNew && App.noOrderNew() ? html`<span class="badge tone-bad" style="margin-left:auto">NEW</span>` : ''}</a>`) : ''
      }</div>`;
    })}<div class="sidebar-foot"><a ${attrs({ class: 'nav-item' + (active === 'ui' ? ' is-active' : ''), href: '#/ui', style: 'padding-left:12px' })}><span>컴포넌트 모음</span></a></div></nav>`;
  }

  const navFolded = () => { try { return JSON.parse(localStorage.getItem('qro.navFold') || '[]'); } catch (e) { return []; } };
  App.actions['app.navFold'] = (el, g) => {
    const f = navFolded();
    localStorage.setItem('qro.navFold', JSON.stringify(f.includes(g) ? f.filter((x) => x !== g) : f.concat(g)));
    App.render();
  };

  function reviewBar(ctx) {
    return html`<div class="review"><span class="review-label">화면 상태</span>${ui.segmented({
      label: '검토용 화면 상태', value: ctx.view, action: 'app.view',
      items: [{ value: 'normal', label: '실제' }, { value: 'loading', label: '로딩' }, { value: 'empty', label: '빈 상태' }, { value: 'denied', label: '권한 없음' }],
    })}<span class="review-label">로그인</span>${ui.select({ id: 'review-account', value: App.state.accountId, w: 's', on: 'app.account', label: '검토용 로그인 계정', options: App.data.accounts.map((a) => ({ value: a.id, label: `${a.name} (${App.roleOf(a).name})` })) })}</div>`;
  }
  App.actions['app.skip'] = () => { const m = document.getElementById('main'); m.setAttribute('tabindex', '-1'); m.focus(); };
  App.actions['app.account'] = (el, v) => { App.state.accountId = v; App.toast(`${App.me().name}(${App.roleOf(App.me()).name})로 보고 있어요`, 'info'); App.render(); };
  App.actions['app.view'] = (el, v) => { location.hash = App.withQuery({ view: v === 'normal' ? null : v }); };

  const titleOf = (scr, ctx) => (typeof scr.title === 'function' ? scr.title(ctx) : scr.title);

  App.shell = () => {
    const ctx = App.ctx;
    const scr = App.screens[ctx.screen] || App.screens.notFound;
    let content;
    if (ctx.view === 'denied' || (scr.menu && !App.can(scr.menu))) {
      content = html`<div class="page">${ui.pageHead({ title: titleOf(scr, ctx) })}<div class="panel state-panel">${ui.denied()}</div></div>`;
    } else if (ctx.loading) {
      content = scr.loading ? scr.loading(ctx) : html`<div class="page page-fill">${ui.pageHead({ title: titleOf(scr, ctx) })}<div class="table-card">${ui.loading()}</div></div>`;
    } else {
      content = scr.render(ctx);
    }
    return html`<a class="skip-link" href="#main" data-action="app.skip">본문으로 건너뛰기</a><div class="app">${topbar()}${sidebar(scr.menu || ctx.screen)}<main class="main" data-keep-scroll="main" id="main">${content}</main></div>${reviewBar(ctx)}`;
  };
})();
