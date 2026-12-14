/* 0. 대시보드: 관리자사이트에 들어오면 처음 보는 화면
   운영팀이 오늘 손이 가야 하는 일을 숫자로 먼저 보여 주고, 숫자를 누르면 그 조건으로 거른 목록으로 간다
   역할에 없는 메뉴의 숫자는 보이지 않는다 */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;

  const month = () => App.TODAY.slice(0, 7);

  /* 확인할 일: [메뉴 키, 이름, 건수, 갈 주소] */
  function todos() {
    const st = D.stores;
    const apps = D.applications || [];
    return [
      ['applications', '승인 대기 가입 신청', apps.filter((a) => a.status === '승인 대기').length, '#/applications?chip=' + encodeURIComponent('승인 대기')],
      ['applications', '서류 보완 중', apps.filter((a) => a.status === '서류 보완').length, '#/applications?chip=' + encodeURIComponent('서류 보완')],
      ['usage', '1월 첫 결제 카드 등록 전 매장', st.filter((s) => s.conv && s.payMethod === '결제수단 등록 전').length, '#/usage?chip=' + encodeURIComponent('1월 첫 결제 카드 등록 전')],
      ['usage', '1월 첫 결제 이용 계약 전 매장', st.filter((s) => s.conv && !s.conv.signedAt).length, '#/usage?chip=' + encodeURIComponent('1월 첫 결제 계약 전')],
      ['usage', '지자체 무료 기간 종료 30일 전 계약서 및 카드 미준비 매장', st.filter((s) => s.gov && App.govState(s).soon && !App.govState(s).ready).length, '#/usage?chip=' + encodeURIComponent('지자체 종료 30일 전 미준비')],
      ['stores', '오늘 결제 실패 매장', st.filter(App.payTodo['오늘 결제 실패']).length, '#/stores?chip=' + encodeURIComponent('오늘 결제 실패')],
      ['stores', '카드 미등록이고 7일 안에 결제일인 매장', st.filter(App.payTodo['카드 미등록 결제 7일 안']).length, '#/stores?chip=' + encodeURIComponent('카드 미등록 결제 7일 안')],
      ['stores', '결제 링크 보낸 뒤 3일 지나도 미결제 매장', st.filter(App.payTodo['결제 링크 3일 미결제']).length, '#/stores?chip=' + encodeURIComponent('결제 링크 3일 미결제')],
      ['stores', '결제 실패 매장', st.filter((s) => s.payStatus === '결제 실패').length, '#/stores?chip=' + encodeURIComponent('결제 실패')],
      ['stores', '설치 미완료 매장', st.filter((s) => !s.installDate && s.serviceStatus !== '해지').length, '#/stores?chip=' + encodeURIComponent('설치 미완료')],
      ['stores', '설치 뒤 미주문 매장', st.filter((s) => !!s.installDate && s.stages[7] === 'wait').length, '#/stores?chip=' + encodeURIComponent('미주문')],
      ['stores', '계약 만료 매장', st.filter((s) => App.contractExpired(s)).length, '#/stores?chip=' + encodeURIComponent('계약 만료')],
    /* 지자체 무료 기간 종료 안내는 해당 매장이 있을 때만 보인다 */
    ].filter(([k, label, n]) => App.can(k) && (n || !label.startsWith('지자체')));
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
    const pool = D.stores.filter((s) => s.stages[7] === 'done' && !s.churned && s.payTiming && s.payStatus !== '결제 실패');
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
      const t = todos();
      const n = numbers();
      const todo = t.length ? ui.panel({
        title: '확인할 일', tip: '숫자를 누르면 그 조건으로 거른 목록으로 가요',
        body: html`<div class="dash-todo">${t.map(([, label, count, href]) => html`<a class="dash-todo-item${count ? '' : ' is-zero'}" href="${href}"><span class="dash-todo-label">${label}</span><b class="tnum">${fmt.num(count)}</b></a>`)}</div>`,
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
