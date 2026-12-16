/* 0. 대시보드: 관리자사이트에 들어오면 처음 보는 화면
   운영팀이 오늘 손이 가야 하는 일을 숫자로 먼저 보여 주고, 숫자를 누르면 그 조건으로 거른 목록으로 간다
   역할에 없는 메뉴의 숫자는 보이지 않는다 */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;

  const month = () => App.TODAY.slice(0, 7);

  /* 확인할 일: 급한 정도로 세 묶음으로 나눈다 (2026-12-14)
     오늘 처리할 일: 돈이 걸렸거나 기한이 가까운 일. 진행 단계별 할 일: 가입부터 첫 주문까지 순서대로. 참고 현황: 지금 손댈 일은 아니고 지켜보는 숫자
     항목: [메뉴 키, 이름, 건수, 갈 주소, 할 일] */
  const chip = (base, c) => `${base}?chip=${encodeURIComponent(c)}`;
  function todoGroups() {
    const st = D.stores;
    const apps = D.applications || [];
    const gov = st.filter((s) => s.gov && App.govState(s).soon && !App.govState(s).ready).length;
    const groups = [
      { title: '오늘 처리할 일', urgent: true, items: [
        ['stores', '오늘 결제 실패 매장', st.filter(App.payTodo['오늘 결제 실패']).length, chip('#/stores', '오늘 결제 실패'), '사장님께 카드 확인 연락'],
        ['stores', '결제 링크를 보냈는데 미결제인 매장', st.filter(App.payTodo['결제 링크 미결제']).length, chip('#/stores', '결제 링크 미결제'), '다시 연락'],
        ['stores', '결제일 전인데 카드 미등록 매장', st.filter(App.payTodo['결제일 전 카드 미등록']).length, chip('#/stores', '결제일 전 카드 미등록'), '카드 등록 안내'],
        ['usage', '1월 첫 결제 이용 계약 전 매장', st.filter((s) => s.conv && !s.conv.signedAt).length, chip('#/usage', '계약 전'), '1월 1일 전에 계약 마치기'],
        ['usage', '1월 첫 결제 카드 등록 전 매장', st.filter((s) => s.conv && s.payMethod === '결제수단 등록 전').length, chip('#/usage', '카드 등록 전'), '1월 1일 전에 카드 등록 안내'],
        ...(gov ? [['usage', '지자체 무료 기간 종료 30일 전 미준비 매장', gov, chip('#/usage', '지자체 종료 30일 전 미준비'), '계약서 및 카드 등록 안내']] : []),
      ] },
      { title: '진행 단계별 할 일', items: [
        ['applications', '승인 대기 가입 신청', apps.filter((a) => a.status === '승인 대기').length, chip('#/applications', '승인 대기'), '1단계: 서류 확인 후 승인'],
        ['stores', '이용 계약 전인 직접 등록 매장', st.filter(App.payTodo['이용 계약 전']).length, chip('#/stores', '이용 계약 전'), '1단계: 계약서 보내고 완료 표시'],
        ['stores', '수수료형인데 후불인 매장', st.filter(App.payTodo['수수료형 후불']).length, chip('#/stores', '수수료형 후불'), '과금 유형 또는 결제 시점 바로잡기'],
        ['stores', '설치 미완료 매장', st.filter((s) => !s.installDate && s.serviceStatus !== '해지').length, chip('#/stores', '설치 미완료'), '2단계: 설치 일정 잡기'],
        ['noOrders', '설치 뒤 7일 미주문 매장', st.filter((s) => App.noOrder.d7(s)).length, '#/no-orders', '3단계: 아웃콜'],
      ] },
      { title: '참고 현황', items: [
        ['applications', '서류 보완 기다리는 가입 신청', apps.filter((a) => a.status === '서류 보완').length, chip('#/applications', '서류 보완'), '사장님이 다시 내면 승인 대기로 와요'],
        ['stores', '결제 실패 상태 매장 전체', st.filter((s) => s.payStatus === '결제 실패').length, chip('#/stores', '결제 실패'), '오늘 실패한 매장도 포함해요'],
        ['stores', '계약 만료 매장', st.filter((s) => App.contractExpired(s)).length, chip('#/stores', '계약 만료'), '재계약 때 확인'],
      ] },
    ];
    return groups.map((g) => ({ ...g, items: g.items.filter(([k]) => App.can(k)) })).filter((g) => g.items.length);
  }

  /* 오늘 및 이번 달 숫자 */
  function numbers() {
    const st = D.stores;
    const bills = st.flatMap((s) => s.bills.filter((b) => (b.date || '').slice(0, 7) === month()));
    const paid = bills.filter((b) => b.status !== '결제 실패').reduce((t, b) => t + b.amount, 0);
    const failed = bills.filter((b) => b.status === '결제 실패').reduce((t, b) => t + b.amount, 0);
    return [
      ['stores', '이용 중 매장', fmt.num(st.filter((s) => s.serviceStatus === '이용 중' || s.serviceStatus === '해지 예약').length) + '곳'],
      ['billing', '이번 달 청구', fmt.won(paid)],
      ['billing', '이번 달 결제 실패', fmt.won(failed)],
    ].filter(([k]) => App.can(k));
  }

  /* 오늘 주문 및 매출: 내부관리자 대시보드처럼 30초마다 새로 고친다
     프로토타입은 서버가 없어 새로 고칠 때마다 영업 중인 매장에 지금 시각 주문을 0~2건 더해 흉내 낸다 */
  const LIVE = { timer: null, n: 0 };
  const pad = (n) => String(n).padStart(2, '0');
  function addMockOrders() {
    const pool = D.stores.filter((s) => App.takesOrders(s));
    const k = Math.floor(Math.random() * 3);
    /* 목 데이터의 오늘은 정해 둔 날짜라 실제 시계 대신 오늘 마지막 주문 바로 뒤 시각을 쓴다 */
    const last = D.orders.find((o) => o.at.slice(0, 10) === App.TODAY);
    let m = last ? Number(last.at.slice(11, 13)) * 60 + Number(last.at.slice(14, 16)) : 600;
    for (let i = 0; i < k && pool.length; i++) {
      const s = pool[Math.floor(Math.random() * pool.length)];
      m = Math.min(m + 1, 23 * 60 + 59);
      LIVE.n += 1;
      D.orders.unshift({
        no: `${App.TODAY.slice(2).replace(/-/g, '')}-L${String(LIVE.n).padStart(4, '0')}`,
        store: s.code, method: s.opForm === '먹고가기' ? '먹고가기' : s.opForm, timing: s.payTiming,
        amount: (8 + Math.floor(Math.random() * 50)) * 1000, status: '주문접수', at: `${App.TODAY} ${pad(Math.floor(m / 60))}:${pad(m % 60)}`,
      });
    }
  }
  function refresh() {
    if (!(App.ctx && App.ctx.screen === 'dashboard')) { clearInterval(LIVE.timer); LIVE.timer = null; return; }
    addMockOrders();
    App.render();
  }
  function todayPanel() {
    if (!App.can('orders')) return '';
    const all = D.orders.filter((o) => o.at.slice(0, 10) === App.TODAY);
    const ok = all.filter((o) => o.status !== '취소');
    const cancel = all.filter((o) => o.status === '취소');
    const sum = ok.reduce((t, o) => t + o.amount, 0);
    const doing = all.filter((o) => o.status === '주문접수' || o.status === '준비완료').length;
    const stores = new Set(ok.map((o) => o.store)).size;
    const strip = html`<div class="summary" style="--cols:6">${[
      ['주문', fmt.num(ok.length) + '건'], ['매출', fmt.won(sum)], ['평균 주문 금액', ok.length ? fmt.won(Math.floor(sum / ok.length)) : '-'],
      ['처리 중 주문', fmt.num(doing) + '건'], ['취소 금액', fmt.won(cancel.reduce((t, o) => t + o.amount, 0))], ['주문 받은 매장', fmt.num(stores) + '곳'],
    ].map(([k, v]) => html`<div class="summary-item"><span class="summary-label">${k}</span><span class="summary-value">${v}</span></div>`)}</div>`;
    const table = html`<div class="table-scroll">${ui.table({
      label: '오늘 주문',
      columns: [
        ui.seqCol(), ...ui.storeCols((o) => o.store, (o) => `#/stores/${o.store}`),
        { key: 'no', label: '주문번호', width: 136, tnum: true, render: (o) => html`<a href="#/orders/${o.no}">${o.no}</a>` },
        { key: 'method', label: '주문 방식', width: 104 },
        { key: 'amount', label: '금액', width: 112, num: true, render: (o) => fmt.won(o.amount) },
        { key: 'status', label: '상태', width: 104, render: (o) => ui.badge(o.status) },
        { key: 'at', label: '주문 시각', width: 96, tnum: true, render: (o) => o.at.slice(11) },
      ],
      rows: all.slice(0, 10),
      empty: ui.empty({ text: '오늘 주문이 들어오면 여기에 보여요' }),
    })}</div>`;
    return ui.panel({
      title: `오늘 주문 및 매출 (${fmt.date(App.TODAY)})`,
      actions: ui.button({ label: '주문 내역 전체', size: 'sm', href: '#/orders' }),
      flush: true,
      body: html`<div class="dash-today">${strip}</div>${table}`,
    });
  }

  App.screens.dashboard = {
    title: '대시보드',
    menu: 'dashboard',
    onEnter() {
      clearInterval(LIVE.timer);
      LIVE.timer = setInterval(refresh, 30000);
    },
    render() {
      const g = todoGroups();
      const n = numbers();
      const todo = g.length ? ui.panel({
        title: '확인할 일', tip: '숫자를 누르면 그 조건으로 거른 목록으로 가요',
        body: html`<div class="dash-todo">${g.map((grp) => {
          const left = grp.items.filter(([, , c]) => c).length;
          return html`<section class="dash-todo-group${grp.urgent ? ' is-urgent' : ''}"><h3 class="dash-todo-head">${grp.title}${grp.urgent ? (left ? ui.badge(`${left}가지 남음`, 'bad') : ui.badge('모두 처리함', 'ok')) : ''}</h3>
            ${grp.items.map(([, label, count, href, act]) => html`<a class="dash-todo-item${count ? '' : ' is-zero'}" href="${href}"><span class="dash-todo-text"><span class="dash-todo-label">${label}</span><span class="dash-todo-act">${act}</span></span><b class="tnum">${fmt.num(count)}</b></a>`)}</section>`;
        })}</div>`,
      }) : '';
      const nums = n.length ? ui.panel({
        title: '매장 및 이용료',
        body: html`<div class="summary" style="--cols:${n.length}">${n.map(([, k, v]) => html`<div class="summary-item"><span class="summary-label">${k}</span><span class="summary-value">${v}</span></div>`)}</div>`,
      }) : '';
      const recent = App.can('applications') ? ui.panel({
        title: '최근 가입 신청', actions: ui.button({ label: '가입 신청 전체', size: 'sm', href: '#/applications' }), flush: true,
        body: html`<div class="table-scroll">${ui.table({
          label: '최근 가입 신청',
          columns: [
            { key: 'name', label: '매장명', width: 200, grow: true, render: (a) => html`<a href="#/applications/${a.id}">${a.storeName || '-'}</a>` },
            { key: 'route', label: '경로', width: 140, render: (a) => a.route || '-' },
            { key: 'at', label: '신청일', width: 120, tnum: true, sortVal: (a) => a.appliedAt, render: (a) => fmt.date(a.appliedAt) },
            { key: 'status', label: '상태', width: 120, render: (a) => ui.badge(a.status) },
          ],
          rows: (D.applications || []).filter((a) => a.status !== '반려').slice().sort((a, b) => ((a.appliedAt || '') < (b.appliedAt || '') ? 1 : -1)).slice(0, 5),
          empty: ui.empty({ text: '새 가입 신청이 들어오면 여기에 보여요' }),
        })}</div>`,
      }) : '';
      return html`<div class="page">${ui.pageHead({ title: '대시보드' })}<div class="stack">${todo}${todayPanel()}${nums}${recent}</div></div>`;
    },
  };
})();
