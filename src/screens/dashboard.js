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
      ['stores', '결제 실패 매장', st.filter((s) => s.payStatus === '결제 실패').length, '#/stores?chip=' + encodeURIComponent('결제 실패')],
      ['stores', '설치 미완료 매장', st.filter((s) => !s.installDate && s.serviceStatus !== '해지').length, '#/stores?chip=' + encodeURIComponent('설치 미완료')],
      ['stores', '설치 뒤 미주문 매장', st.filter((s) => !!s.installDate && s.stages[7] === 'wait').length, '#/stores?chip=' + encodeURIComponent('미주문')],
      ['stores', '계약 만료 매장', st.filter((s) => App.contractExpired(s)).length, '#/stores?chip=' + encodeURIComponent('계약 만료')],
    ].filter(([k]) => App.can(k));
  }

  /* 오늘 및 이번 달 숫자 */
  function numbers() {
    const st = D.stores;
    const today = (D.orders || []).filter((o) => o.at.slice(0, 10) === App.TODAY && o.status !== '취소');
    const bills = st.flatMap((s) => s.bills.filter((b) => (b.date || '').slice(0, 7) === month()));
    const paid = bills.filter((b) => b.status !== '결제 실패').reduce((t, b) => t + b.amount, 0);
    const failed = bills.filter((b) => b.status === '결제 실패').reduce((t, b) => t + b.amount, 0);
    return [
      ['stores', '이용 중 매장', fmt.num(st.filter((s) => s.serviceStatus === '이용 중' || s.serviceStatus === '해지 예약').length) + '곳'],
      ['orders', '오늘 주문', fmt.num(today.length) + '건'],
      ['orders', '오늘 주문 금액', fmt.won(today.reduce((t, o) => t + (o.amount || 0), 0))],
      ['billing', '이번 달 청구', fmt.won(paid)],
      ['billing', '이번 달 결제 실패', fmt.won(failed)],
    ].filter(([k]) => App.can(k));
  }

  App.screens.dashboard = {
    title: '대시보드',
    menu: 'dashboard',
    render() {
      const t = todos();
      const n = numbers();
      const todo = t.length ? ui.panel({
        title: '확인할 일', tip: '숫자를 누르면 그 조건으로 거른 목록으로 가요',
        body: html`<div class="dash-todo">${t.map(([, label, count, href]) => html`<a class="dash-todo-item${count ? '' : ' is-zero'}" href="${href}"><span class="dash-todo-label">${label}</span><b class="tnum">${fmt.num(count)}</b></a>`)}</div>`,
      }) : '';
      const nums = n.length ? ui.panel({
        title: '오늘 및 이번 달',
        body: html`<div class="summary" style="--cols:${n.length}">${n.map(([, k, v]) => html`<div class="summary-item"><span class="summary-label">${k}</span><span class="summary-value">${v}</span></div>`)}</div>`,
      }) : '';
      const recent = App.can('applications') ? ui.panel({
        title: '최근 가입 신청', actions: ui.button({ label: '가입 신청 전체', size: 'sm', href: '#/applications' }), flush: true,
        body: html`<div class="table-scroll">${ui.table({
          label: '최근 가입 신청',
          columns: [
            { key: 'name', label: '매장명', width: 200, grow: true, render: (a) => html`<a href="#/applications/${a.id}">${a.storeName || '-'}</a>` },
            { key: 'route', label: '경로', width: 140, render: (a) => a.route || '-' },
            { key: 'at', label: '신청일', width: 120, tnum: true, render: (a) => fmt.date(a.appliedAt) },
            { key: 'status', label: '상태', width: 120, render: (a) => ui.badge(a.status) },
          ],
          rows: (D.applications || []).filter((a) => a.status !== '반려').slice().sort((a, b) => ((a.appliedAt || '') < (b.appliedAt || '') ? 1 : -1)).slice(0, 5),
          empty: ui.empty({ text: '새 가입 신청이 들어오면 여기에 보여요' }),
        })}</div>`,
      }) : '';
      return html`<div class="page">${ui.pageHead({ title: '대시보드' })}<div class="stack">${todo}${nums}${recent}</div></div>`;
    },
  };
})();
