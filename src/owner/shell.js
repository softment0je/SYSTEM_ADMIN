/* 사장님사이트 껍데기: 상단 바(매장, 영업 상태, 고객센터 문의), 좌측 메뉴, 상태 안내 줄, 검토용 운영팀 처리 */
(function () {
  const { html, ui, attrs, fmt } = App;
  const O = App.owner;
  const D = App.data;

  App.HOME = '/home';
  App.OWNER_MENU = [
    { group: '', items: [['home', '홈', '#/home', 'store'], ['notices', '공지사항', '#/notices', 'megaphone']] },
    { group: '매장 운영', icon: 'sliders', items: [['storeInfo', '매장 정보', '#/store'], ['orderSetup', '주문 설정', '#/store/order'], ['staffCall', '직원 호출', '#/store/call'], ['storeSettings', '매장 설정', '#/store/settings'], ['naver', '네이버 플레이스', '#/store/naver'], ['qr', '테이블 및 QR', '#/store/qr'], ['staff', '직원 계정', '#/store/staff']] },
    { group: '메뉴', icon: 'grid', items: [['menu', '메뉴판 관리', '#/menu'], ['prep', '판매량 관리', '#/menu/prep'], ['trans', '언어 번역', '#/menu/translate']] },
    { group: '주문 및 매출', icon: 'chart', items: [['orders', '주문 내역', '#/orders'], ['salesDetail', '매출 상세', '#/sales/detail']] },
    { group: '정산', icon: 'calendar', items: [['settleCal', '정산 달력', '#/settle/calendar'], ['settleList', '정산 내역', '#/settle']] },
    { group: '이용료', icon: 'card', items: [['billing', '이용료 및 결제', '#/billing'], ['bills', '결제 내역', '#/billing/history']] },
    { group: '혜택 및 리뷰', icon: 'megaphone', items: [['coupon', '쿠폰', '#/benefit/coupon'], ['stamp', '스탬프 및 포인트', '#/benefit/stamp'], ['membership', '멤버십', '#/benefit/membership'], ['review', '리뷰', '#/benefit/review']] },
  ];
  /* 기능마다 켜고 끈다. 세부 기획 전인 기능은 '준비 중'으로 보이지 않고 메뉴에서 빠진다 (기준서 개발 순서) */
  App.OWNER_FEATURES = { coupon: false, stamp: false, membership: false, review: false, nvReward: false };
  App.ownerOn = (k) => App.OWNER_FEATURES[k] !== false;
  /* 마스터: 관리자사이트에서 '사장님사이트 보기'로 들어온 관리자. 사장님에게 보이지 않는 설정까지 모두 열린다 (2026-12-18 매장 설정 한 곳 결정)
     사장님사이트 계정을 만들 때 마스터 권한이 함께 생긴다. 관리자만 쓰는 메뉴는 MASTER_ITEMS에 두고 마스터일 때만 보인다 */
  O.master = () => O.via === 'admin';
  O.adminTag = () => html`<span class="badge tone-neutral o-admin-tag">관리자만</span>`;
  const MASTER_ITEMS = { '매장 운영': [['payMethods', '손님 결제수단', '#/store/pay']] };
  const MENU = () => App.OWNER_MENU.map((g) => ({ ...g, items: [...g.items, ...(O.master() ? MASTER_ITEMS[g.group] || [] : [])].filter(([k]) => App.ownerOn(k)) })).filter((g) => g.items.length);
  App.menuLabel = (key) => { for (const g of App.OWNER_MENU) for (const [k, l] of g.items) if (k === key) return l; return key === 'me' ? '내 정보' : ''; };
  App.logo = (h = 24) => App.raw(`<img class="brand-logo" src="assets/qrorder_logo.png" alt="" height="${h}" width="${Math.round((h * 332) / 122)}">`);

  /* 영업 상태: 영업중(개점), 일시중지(영업 시간 중 잠시 주문을 받지 않음), 영업종료(그날 마감). 사장님이 바꾼다 (결정 35) */
  /* 새 주문이 막힌 매장은 영업 상태를 바꿀 수 없다. 이유와 해결 방법을 도움말로 보여 준다 (2026-12-15 결정 81) */
  const bizOffWhy = (s) => {
    if (s.serviceStatus === '해지') return '다시 이용하려면 고객센터로 문의해 주세요';
    if (!s.installDate) return '설치를 마치면 영업을 시작할 수 있어요';
    const st = App.stopOf(s);
    if (st) return st.corp ? '본사 이용료가 결제되지 않아 주문을 받을 수 없으니 본사에 문의해 주세요' : '사용이 중지되어 주문을 받을 수 없으니 고객센터로 문의해 주세요';
    if (App.contractExpired(s)) return '계약 기간이 끝나 주문을 받을 수 없고, 다시 쓰려면 고객센터로 문의해 주세요';
    if (s.payStatus === '결제 실패' && !App.failOpen(s)) return '이용료를 결제하시면 다시 주문을 받을 수 있어요';
    return null;
  };
  function bizSwitch(s) {
    const why = bizOffWhy(s);
    return html`<div class="biz">${ui.segmented({ label: '영업 상태', value: s.bizStatus, action: 'o.biz', disabled: !!why, items: ['영업중', '일시중지', '영업종료'].map((v) => ({ value: v, label: v })) })}${why ? ui.tip(why, 'right') : ''}</div>`;
  }
  App.actions['o.biz'] = async (el, v) => {
    const s = O.store();
    if (v === s.bizStatus) return;
    /* 설치 전이거나 해지한 매장은 영업 상태를 바꾸지 않는다. 상단 스위치가 꺼지는 조건과 같다 */
    if (bizOffWhy(s)) return;
    if (v !== '영업중') {
      const ok = await App.modal({ title: v === '일시중지' ? '주문을 잠시 멈출까요?' : '오늘 영업을 마칠까요?', body: v === '일시중지' ? '손님 화면에 잠시 주문을 받지 않는다고 보여요. 진행 중 주문은 그대로 처리해요' : '손님 화면에 오늘 영업을 마쳤다고 보여요. 다음 개점 때까지 새 주문을 받지 않아요', ok: v === '일시중지' ? '잠시 멈추기' : '영업 마치기', cancel: '닫기' });
      if (!ok) return;
    }
    O.set({ bizStatus: v });
    O.log('상태 변경', `영업 상태를 ${v}${App.jong(v) ? '으로' : '로'} 바꿨어요`);
    App.toast(v === '영업중' ? '주문을 받기 시작했어요' : v === '일시중지' ? '주문을 잠시 멈췄어요' : '오늘 영업을 마쳤어요');
    App.render();
  };

  /* 고객센터: 모든 화면에 카카오톡 채널 문의를 두고, 보고 있던 화면을 함께 전달한다. 전화번호는 받으면 함께 보인다 (T1) */
  App.actions['o.cs'] = async () => {
    const where = App.ctx ? (App.screens[App.ctx.screen] || {}).titleText || '' : '';
    const ok = await App.modal({ title: '고객센터 카카오톡 채팅을 열까요?', body: `보고 있던 화면(${where || '홈'})을 함께 전달해요${App.CS.phone ? `. 전화는 ${App.CS.phone}` : ''}`, ok: '카카오톡 채팅 열기', cancel: '닫기' });
    if (ok) window.open(App.CS.kakao, '_blank', 'noopener');
  };

  function topbar(s) {
    return html`<header class="topbar">
      <a class="brand" href="#/home" aria-label="QR오더 사장님사이트">${App.logo(24)}<span class="brand-name">사장님사이트</span></a>
      <div class="o-store"><b>${O.st.profile.displayName || s.name}</b><span class="tnum">${s.code}</span></div>
      ${bizSwitch(s)}
      <div class="topbar-right">
        ${ui.button({ label: '고객센터 문의', icon: 'help', variant: 'ghost', action: 'o.cs' })}
        ${ui.popover({ key: 'me', align: 'right', trigger: html`<button ${attrs({ type: 'button', class: 'user-btn', 'data-action': 'app.popover', 'data-value': 'me', 'aria-label': '내 계정' })}><span class="avatar">${(s.owner || '사').slice(0, 1)}</span><span><span class="user-name">${s.owner} 사장님</span><br><span class="user-org">${s.loginId || '아이디 없음'}</span></span></button>`,
          body: html`<a class="menu-item" href="#/me">내 정보</a><button type="button" class="menu-item" data-action="o.logout">로그아웃</button>` })}
      </div>
    </header>`;
  }
  App.adminHref = () => { const s = O.store(); const app = (JSON.parse(localStorage.getItem('qro.signupStores') || '[]').find((x) => x.store.code === s.code) || {}).appId; return app ? `index.html#/applications/${app}` : `index.html#/stores/${s.code}`; };
  App.actions['o.logout'] = async () => {
    const ok = await App.modal({ title: '로그아웃할까요?', body: '로그인 화면으로 돌아가요', ok: '로그아웃', cancel: '닫기' });
    if (!ok) return;
    O.logout();
    App.go('#/login');
  };

  function sidebar(active) {
    return html`<nav class="sidebar" aria-label="메뉴">${MENU().map((g) => html`<div class="nav-group">${g.group ? html`<div class="nav-group-title">${ui.icon(g.icon, 16)}<span>${g.group}</span></div>` : ''}${
      g.items.map(([k, label, href, icon]) => html`<a ${attrs({ class: 'nav-item' + (icon ? ' is-top' : '') + (k === active ? ' is-active' : ''), href, 'aria-current': k === active ? 'page' : null })}>${icon ? html`<span class="nav-top">${ui.icon(icon, 16)}<span>${label}</span></span>` : html`<span>${label}</span>${k === 'payMethods' ? O.adminTag() : ''}`}</a>`)
    }</div>`)}</nav>`;
  }

  /* 화면 위 상태 안내: 배경 상자 없이 줄 하나 */
  O.blockLines = (onlyAll) => O.blocks().filter((b) => !onlyAll || b.all).map((b) => html`<div class="o-line tone-${b.tone}">${ui.icon(b.tone === 'brand' ? 'help' : 'alert', 16)}<span>${b.text}</span>${b.action ? ui.button({ label: b.action.label, size: 'sm', variant: b.tone === 'bad' ? 'primary' : 'secondary', href: b.action.href }) : ''}</div>`);

  /* 검토용: 운영팀이 관리자사이트에서 하는 처리를 여기서 바로 흉내 낸다. 관리자사이트에도 같은 값이 보인다 */
  function reviewBar() {
    const s = O.store();
    const items = [
      ['o.rvShip', 'QR카드 배정 및 배송 완료', !!D.qrs.find((q) => q.store === s.code)],
      ['o.rvInstall', '설치 완료 처리', !!s.installDate],
      ['o.rvContract', '주문할 때 결제 신청 완료', s.payTiming === '주문할 때 결제' || !O.st.prepay],
      ['o.rvFail', '이용료 결제 실패', !s.installDate || s.payStatus === '결제 실패' || (!!s.conv && !s.conv.signedAt) || !!O.corp(s)],
      ['o.rvDone', '진행 중 주문 마치기', !O.inProgress().length],
      ['o.rvNaver', '네이버 로그인 만료', !s.naver || s.naver.status !== '연결 완료'],
      ['o.rvDocFix', '서류 보완 요청', !O.st.bizDoc || !!(s.docFix && s.docFix.docs && s.docFix.docs.length)],
      ['o.rvVisit', '설치 및 교육 일정 잡기', !!s.installDate],
      ['o.rvBrand', '브랜드 소속 요청', !!s.brandInvite],
      ['o.rvLock', '브랜드 설정 제한', !!(s.locks && Object.keys(s.locks).length)],
    ];
    if (localStorage.getItem('qro.reviewFold') === '1') return html`<div class="review is-folded">${ui.button({ title: '검토용 관리자 처리 펼치기', icon: 'sliders', size: 'sm', variant: 'ghost', action: 'o.rvFold', value: '0' })}</div>`;
    return html`<div class="review"><span class="review-label">검토용</span>${ui.popover({ key: 'rv', align: 'right', trigger: ui.button({ label: '관리자 처리 적용', size: 'sm', icon: 'chevronUp', action: 'app.popover', value: 'rv' }),
      body: html`<p class="popover-title">관리자사이트에서 운영팀이 하는 처리</p>${items.map(([a, l, dis]) => html`<button ${attrs({ type: 'button', class: 'menu-item', 'data-action': a, disabled: dis })}>${l}</button>`)}<a class="menu-item" href="${App.adminHref()}" target="_blank" rel="noopener">관리자사이트에서 이 매장 보기</a><button type="button" class="menu-item" data-action="o.rvReset">처음 가입한 상태로 되돌리기</button>` })}${ui.button({ title: '접기', icon: 'chevronDown', size: 'sm', variant: 'ghost', action: 'o.rvFold', value: '1' })}</div>`;
  }
  /* 검토용 막대는 접어 둘 수 있고, 접은 상태는 이 브라우저에 기억한다 */
  App.actions['o.rvFold'] = (el, v) => { localStorage.setItem('qro.reviewFold', v); App.state.popover = null; App.render(); };
  App.actions['o.rvShip'] = () => {
    const s = O.store();
    const stock = D.qrs.filter((q) => q.status === '재고').slice(0, 18);
    stock.forEach((q) => O.qr(q.code, { status: '배정만 됨', store: s.code, assignedAt: App.TODAY }));
    App.syncPatch(O.code, (p) => { p.deliveries.push({ id: 'OD-' + s.code, store: s.code, courier: 'CJ대한통운', invoice: '6' + String(Date.now()).slice(-11), shipDate: App.addDays(App.TODAY, -1), address: O.st.profile.address || s.address, status: '배송완료', createdAt: App.addDays(App.TODAY, -2) }); });
    O.set({ qrShip: '배송완료' });
    O.log('상태 변경', `QR카드 ${stock.length}장을 배정하고 배송을 마쳤어요`);
    App.state.popover = null; App.toast(`QR카드 ${stock.length}장을 배정하고 배송 완료로 바꿨어요`); App.render();
  };
  App.actions['o.rvInstall'] = () => {
    const s = O.store();
    const stages = s.stages.slice(); stages[6] = 'done';
    const free = App.freeDaysOf(s).label; const end = App.freeEndOf(s, App.TODAY);
    O.set({ installDate: App.TODAY, stages, payStatus: s.billingType === '구독형' ? (App.freeDaysOf(s).days === 0 ? '정상' : '무료 기간') : s.payStatus, freeEnd: end, nextPay: s.billingType === '구독형' ? end : s.nextPay, bizStatus: '영업종료', training: App.TODAY });
    if (O.st.setup.mode === 'table' && !O.st.tables.length) O.st.tables = Array.from({ length: 6 }, (_, i) => ({ id: 'T' + (i + 1), name: `테이블 ${i + 1}`, area: i < 4 ? '1층' : '2층', seats: 4 }));
    O.save(); O.remakeOrders();
    O.log('상태 변경', '설치 완료로 처리했어요');
    App.state.popover = null; App.toast(`설치 완료로 바꿨고 오늘부터 ${free} 무료 기간이 시작돼요`); App.render();
  };
  App.actions['o.rvContract'] = () => {
    const s = O.store();
    const stages = s.stages.slice(); stages[5] = 'done';
    O.set({ payTiming: '주문할 때 결제', stages, pgKeys: { nice: 'NIC' + String(Date.now()).slice(-10), kicc: '', use: 'NICE', at: App.TODAY, by: '서비스운영팀' } });
    O.st.prepay = { ...O.st.prepay, status: '계약 완료', doneAt: App.TODAY }; O.save();
    O.log('상태 변경', '주문할 때 결제 신청을 마쳐 손님이 주문할 때 결제할 수 있어요');
    App.state.popover = null; App.toast('주문할 때 결제 신청 완료로 바꿨어요'); App.render();
  };
  App.actions['o.rvFail'] = () => {
    const s = O.store();
    const id = 'OB-' + s.code + '-' + Date.now();
    O.bill({ id, code: s.code, service: 'QR오더', date: App.TODAY, item: `월 이용료 (${s.plan.name})`, amount: s.plan.price, method: s.payMethod, status: '결제 실패' });
    O.set({ payStatus: '결제 실패', failedOn: App.TODAY, nextPay: App.TODAY });
    O.log('상태 변경', App.convGrace(O.store()) ? `첫 이용료가 결제되지 않았지만 ${O.store().conv.graceEnd}까지 서비스는 계속 이용할 수 있어요` : '이용료가 결제되지 않아 서비스를 이용할 수 없어요');
    App.state.popover = null; App.toast('이용료 결제 실패로 바꿨어요'); App.render();
  };
  App.actions['o.rvDocFix'] = () => {
    O.set({ docFix: { docs: ['사업자등록증'], text: '글자가 흐려 사업자등록번호가 보이지 않아요', at: App.TODAY, by: '서비스운영팀' } });
    O.log('보완 요청', '사업자등록증 보완을 요청했어요 (글자가 흐려 사업자등록번호가 보이지 않아요)');
    App.state.popover = null; App.toast('사업자등록증 보완을 요청했어요'); App.render();
  };
  App.actions['o.rvVisit'] = () => {
    const date = App.addDays(App.TODAY, 3);
    O.set({ visit: { date, time: '14:00', by: '서비스운영팀', at: App.TODAY } });
    O.log('상태 변경', `설치 및 사용 교육 일정을 ${date} 14:00으로 잡았어요`);
    App.state.popover = null; App.toast('설치 및 교육 일정을 잡았어요'); App.render();
  };
  /* 브랜드 소속 요청: 관리자가 연결을 요청하고 사장님이 동의해야 소속이 바뀐다 */
  App.actions['o.rvBrand'] = () => {
    const s = O.store();
    const b = D.brands.find((x) => x.id !== s.brandId && x.companyId && (App.company(x.companyId) || {}).billing === '매장별 청구');
    O.set({ brandInvite: { brandId: b.id, brandName: b.name, companyName: App.company(b.companyId).name, at: App.TODAY, by: '서비스운영팀' } });
    O.log('상태 변경', `${b.name} 브랜드 소속 동의를 요청했어요`);
    App.state.popover = null; App.toast(`${b.name} 브랜드 소속 동의를 요청했어요`); App.render();
  };
  /* 브랜드 설정 제한: 브랜드가 매장 설정 일부를 못 바꾸게 막는다 */
  App.actions['o.rvLock'] = () => {
    const s = O.store();
    const by = (App.brand(s.brandId) || {}).name || '브랜드';
    const l = { by, at: App.TODAY };
    O.set({ locks: { soundRepeat: l, receipt: l, multiLang: l } });
    O.log('상태 변경', `${by}에서 매장 설정 3개를 바꿀 수 없게 정했어요`);
    App.state.popover = null; App.toast('브랜드 설정 제한을 걸었어요'); App.render();
  };
  App.actions['o.rvDone'] = () => { O.inProgress().forEach((o) => { o.status = '전달완료'; }); App.state.popover = null; App.toast('진행 중 주문을 모두 마쳤어요'); App.render(); };
  App.actions['o.rvReset'] = async () => {
    const ok = await App.modal({ title: '처음 가입한 상태로 되돌릴까요?', body: '이 매장에서 바꾼 값과 검토용으로 적용한 관리자 처리를 모두 지워요', ok: '되돌리기', irreversible: true });
    if (ok) O.reset();
  };

  /* 로그인 전에는 화면 진입 준비를 하지 않는다: 매장 데이터가 없어서 */
  App.canEnter = (ctx) => ctx.screen === 'login' || !!O.store();
  const titleOf = (scr, ctx) => (typeof scr.title === 'function' ? scr.title(ctx) : scr.title);
  App.shell = () => {
    const ctx = App.ctx;
    if (ctx.screen === 'login' || !O.store()) return App.screens.login.render(ctx);
    if (O.store().pwTemp && O.via === 'login') return App.screens.pwFirst.render();
    const scr = App.screens[ctx.screen] || App.screens.notFound;
    scr.titleText = titleOf(scr, ctx);
    document.title = `${scr.titleText} | QR오더 사장님사이트`;
    const content = ctx.loading
      ? html`<div class="page">${ui.pageHead({ title: scr.titleText })}<div class="panel state-panel">${ui.loading({ rows: 6 })}</div></div>`
      : scr.render(ctx);
    const band = O.master() ? html`<div class="o-master">${ui.icon('lock', 14)}<span>관리자로 보는 중이라 '관리자만' 표시가 붙은 항목은 사장님에게 보이지 않아요</span><a href="${App.adminHref()}">관리자사이트로 돌아가기</a></div>` : '';
    return html`<a class="skip-link" href="#main" data-action="app.skip">본문으로 건너뛰기</a>${band}<div class="app">${topbar(O.store())}${sidebar(scr.menu || ctx.screen)}<main class="main" data-keep-scroll="main" id="main">${content}</main></div>${reviewBar()}`;
  };
  App.actions['app.skip'] = () => { const m = document.getElementById('main'); m.setAttribute('tabindex', '-1'); m.focus(); };

  /* 화면 제목 아래 상태 안내 줄까지 함께 그리는 페이지 틀 */
  /* 화면 맨 위 한 문장 요약: 작은 머리말, 큰 숫자 문장, 비교나 다음 일을 알려 주는 한 줄 */
  /* 크게 보이는 줄은 숫자일 때만 강조한다. 문장이면 본문 크기로 둔다 (2026-12-14) */
  O.hero = ({ lead, big, sub, tone, side }) => html`<div class="o-hero${tone ? ' is-' + tone : ''}${/^\d/.test(String(big).trim()) ? '' : ' is-text'}"><div class="o-hero-main"><p class="o-hero-lead">${lead}</p><p class="o-hero-big tnum">${big}</p>${sub ? html`<p class="o-hero-sub">${sub}</p>` : ''}</div>${side ? html`<div class="o-hero-side">${side}</div>` : ''}</div>`;
  /* 주문 설정: 주문 방식, 주문 시작 화면, 주문 처리 단계를 메뉴 하나에 순서대로 둔다 (2026-12-14) */
  O.ORDER_TABS = [['orderSetup', '주문 방식', '#/store/order'], ['entry', '주문 시작 화면', '#/store/entry'], ['flow', '주문 처리 단계', '#/store/flow'], ['waitGuide', '손님 대기 안내', '#/store/wait']];
  O.orderTabs = (active) => ui.tabs(O.ORDER_TABS.map(([key, label, href], i) => ({ key, label: `${i + 1}. ${label}`, href })), active);
  /* 결제 실패, 해지 같은 매장 상태 안내는 홈, 이용료, 주문 내역에만 둔다. 매출, 메뉴, 설정처럼 관계없는 화면에는 띄우지 않는다 (2026-12-15) */
  const LINE_SCREENS = new Set(['home', 'billing', 'bills', 'orders']);
  O.page = ({ title, tip, actions, back, badges, body, lines = LINE_SCREENS.has(App.ctx && App.ctx.screen) }) => html`<div class="page">${ui.pageHead({ title, tip, actions, back, badges })}${O.blockLines(!lines)}${body}</div>`;

  /* 로그인: 가입 때 정한 아이디로 들어온다. 비밀번호는 저장하지 않아 프로토타입에서는 아이디만 맞으면 통과한다 */
  const L = { id: '', pw: '', err: '' };
  App.screens.login = {
    title: '로그인',
    render() {
      document.title = '로그인 | QR오더 사장님사이트';
      return html`<div class="o-login"><div class="o-login-card">
        <div class="o-login-brand">${App.logo(28)}<span>사장님사이트</span></div>
        <h1>로그인</h1>
        ${ui.field({ label: '아이디', forId: 'lg-id', control: ui.input({ id: 'lg-id', value: L.id, w: 'xl', on: 'lg.id', enter: 'lg.go', bad: !!L.err }) })}
        ${ui.field({ label: '비밀번호', forId: 'lg-pw', control: ui.input({ id: 'lg-pw', value: L.pw, w: 'xl', type: 'password', on: 'lg.pw', enter: 'lg.go' }), error: L.err })}
        ${ui.button({ label: '로그인', variant: 'primary', action: 'lg.go' })}
        <p class="o-login-foot"><span>처음이신가요?</span><a href="signup.html">사장님 가입하기</a></p>
      </div></div>`;
    },
  };
  App.actions['lg.id'] = (el, v) => { L.id = v; L.err = ''; };
  App.actions['lg.pw'] = (el, v) => { L.pw = v; };
  App.actions['lg.go'] = () => {
    if (!L.id.trim()) { L.err = '아이디를 넣어 주세요'; return App.render(); }
    const hit = O.loginIds().find((x) => x.id === L.id.trim());
    if (hit && App.storeBy(hit.code).pwTemp && L.pw !== L.id.trim()) { L.err = '비밀번호를 다시 확인해 주세요'; return App.render(); }
    if (hit && App.agreePending(App.storeBy(hit.code))) { L.err = '이용 계약을 마치시면 로그인할 수 있어요'; return App.render(); }
    if (!hit && App.pendingSignupLogin(L.id)) { L.err = '가입 신청을 확인하고 있어 승인되면 로그인할 수 있어요'; return App.render(); }
    if (!O.login(L.id)) { L.err = '아이디를 다시 확인해 주세요'; return App.render(); }
    L.id = ''; L.pw = ''; L.err = '';
    App.go('#/home');
    App.render();
  };

  /* 운영팀이 만들어 준 계정과 관리자사이트에서 비밀번호를 초기화한 계정: 비밀번호가 아이디와 같고, 로그인하면 새 비밀번호를 정해야 들어간다
     셀프 가입 매장은 가입 때 정한 비밀번호로 바로 들어간다 (2026-12-11 결정) */
  const F = { a: '', b: '', err: {} };
  App.screens.pwFirst = {
    title: '비밀번호 바꾸기',
    render() {
      document.title = '비밀번호 바꾸기 | QR오더 사장님사이트';
      return html`<div class="o-login"><div class="o-login-card">
        <div class="o-login-brand">${App.logo(28)}<span>사장님사이트</span></div>
        <h1>새 비밀번호를 정해 주세요</h1>
        <p class="o-help">앞으로 로그인할 때 쓸 비밀번호로, 영문과 숫자를 섞어 8~20자로 정해요</p>
        ${ui.field({ label: '새 비밀번호', forId: 'pf-a', control: ui.input({ id: 'pf-a', value: F.a, w: 'xl', type: 'password', max: 20, on: 'pf.a', bad: !!F.err.a }), error: F.err.a })}
        ${ui.field({ label: '새 비밀번호 한 번 더', forId: 'pf-b', control: ui.input({ id: 'pf-b', value: F.b, w: 'xl', type: 'password', max: 20, on: 'pf.b', enter: 'pf.go', bad: !!F.err.b }), error: F.err.b })}
        ${ui.button({ label: '바꾸고 들어가기', variant: 'primary', action: 'pf.go' })}
      </div></div>`;
    },
  };
  App.actions['pf.a'] = (el, v) => { F.a = v; F.err = {}; };
  App.actions['pf.b'] = (el, v) => { F.b = v; F.err = {}; };
  App.actions['pf.go'] = () => {
    const s = O.store();
    F.err = {};
    if (!App.pwOk(F.a)) F.err.a = '영문과 숫자를 섞어 8~20자로 넣어 주세요';
    else if (F.a === s.loginId) F.err.a = '아이디와 다른 비밀번호를 넣어 주세요';
    else if (F.a !== F.b) F.err.b = '위 비밀번호와 똑같이 넣어 주세요';
    if (Object.keys(F.err).length) return App.render();
    O.set({ pwTemp: false });
    F.a = ''; F.b = '';
    App.toast('비밀번호를 바꿨어요');
    App.go('#/home');
    App.render();
  };

  App.screens.notFound = {
    title: '없는 주소',
    render() { return O.page({ title: '없는 주소', lines: false, body: html`<div class="panel state-panel">${ui.empty({ icon: 'search', text: '왼쪽 메뉴에서 보려는 화면을 골라 주세요', action: ui.button({ label: '홈으로', href: '#/home' }) })}</div>` }); },
  };
})();

/* 해지한 매장은 전 화면을 조회만 한다. 바꾸거나 신청하는 동작은 끄고 이유를 보여 준다. 비밀번호 바꾸기와 고객센터 문의는 둔다 (2026-12-15 결정 82) */
(function () {
  const O = App.owner;
  const VIEW = /^(app\.|lg\.|pw\.|pf\.[ab]$|o\.|tbl\.sort)|\.(period|page|tab|xls|cat|q|st|type|rcpt|go|move|today)$/;
  O.VIEW_ACTIONS = VIEW;
  O.closedNow = () => { const s = O.code && O.store(); return !!s && s.serviceStatus === '해지'; };
  const render0 = App.render;
  App.render = (opts) => {
    render0(opts);
    if (!O.closedNow()) return;
    document.querySelectorAll('#main [data-action], #main [data-input], #main [data-change]').forEach((el) => {
      const name = el.dataset.action || el.dataset.input || el.dataset.change;
      if (!VIEW.test(name)) { el.disabled = true; el.setAttribute('aria-disabled', 'true'); el.title = '해지한 매장이라 볼 수만 있어요'; }
    });
  };
})();
