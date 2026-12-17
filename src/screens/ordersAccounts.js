/* 13. 주문 내역 / 매출 관리 / 14. 계정 및 권한
   역할별 메뉴 범위는 기준서에 없어 역할 편집은 자리만 잡아 둔다 */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;
  const nameOf = (code) => (App.storeBy(code) || {}).name || code;

  /* ---------- 13. 주문 내역 ---------- */
  App.screens.orders = App.listScreen({
    id: 'or', menu: 'orders', title: '주문 내역', rowKey: 'no', rowHref: (o) => `#/orders/${o.no}`,
    tip: ['최근 14일 주문을 보여 줘요'],
    rows: () => D.orders,
    onEnter(ctx, L) { if (ctx.query.store) { L.f.storeCode = ctx.query.store; L.open = true; } },
    emptyText: '아직 들어온 주문이 없어요',
    chips: { items: ['전체', '주문접수', '준비완료', '완료', '취소'], test: (o, c) => c === '전체' || o.status === c },
    filters: [
      { key: 'no', label: '주문번호', type: 'text', get: (o) => o.no, w: 's' },
      ...ui.storeFilters((o) => o.store),
      { key: 'method', label: '주문 방식', type: 'select', options: ['먹고가기', '포장하기', '픽업'], get: (o) => o.method, w: 's' },
      { key: 'timing', label: '결제 시점', type: 'select', options: [{ value: '주문할 때 결제', label: '선불 결제' }, { value: '나중에 결제', label: '후불 결제' }], get: (o) => o.timing, w: 's' },
      { key: 'at', label: '주문일시', type: 'date', get: (o) => o.at },
      { key: 'amount', label: '금액', type: 'num', suffix: '원', get: (o) => o.amount, w: 's' },
    ],
    sticky: 5,
    columns: () => [
      ui.seqCol(), ...ui.storeCols((o) => o.store, (o) => `#/stores/${o.store}`),
      { key: 'no', label: '주문번호', width: 136, tnum: true },
      { key: 'method', label: '주문 방식', width: 104 },
      { key: 'timing', label: '결제 시점', width: 112 },
      { key: 'amount', label: '금액', width: 112, num: true, render: (o) => fmt.won(o.amount) },
      { key: 'status', label: '상태', width: 104, render: (o) => ui.badge(o.status) },
      { key: 'at', label: '주문일시', width: 184, tnum: true, render: (o) => fmt.dt(o.at) },
    ],
    footLeft: (rows) => html`총 <b class="tnum">${fmt.num(rows.length)}</b>건, 금액 <b class="tnum">${fmt.won(rows.filter((o) => o.status !== '취소').reduce((t, o) => t + o.amount, 0))}</b> <span class="sub">취소 제외</span>`,
  });

  /* ---------- 12-1. 주문 상세 및 결제 취소: 승인번호로 정산 대사, 주문할 때 결제 주문은 여기서 취소한다 ---------- */
  const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 1000000007, 7);
  const payOf = (o) => {
    if (o.timing !== '주문할 때 결제') return null;
    const h = hash(o.no);
    const method = ['국내카드', '카카오페이(카드)', '네이버페이(카드)', '토스페이(카드)'][h % 4];
    const key = (D.payMethods.find((m) => m.name === method) || {}).key;
    const s = D.stores.find((x) => x.code === o.store);
    return { method, approval: String(10000000 + (h % 89999999)), approvedAt: o.at, pg: (s && App.storePg(s, key)) || '-' };
  };
  const itemsOf = (o) => {
    const names = ['대표 메뉴', '세트 메뉴', '사이드', '음료'];
    const n = 1 + (hash(o.no) % 3);
    const each = Math.floor(o.amount / n / 100) * 100;
    return Array.from({ length: n }, (_, i) => ({ name: names[i], qty: 1, price: i === n - 1 ? o.amount - each * (n - 1) : each }));
  };
  App.screens.orderDetail = {
    menu: 'orders',
    title: '주문 상세',
    render(ctx) {
      const o = D.orders.find((x) => x.no === ctx.params.no);
      if (!o) return html`<div class="page">${ui.pageHead({ title: '주문 상세', back: '#/orders' })}<div class="panel state-panel">${ui.empty({ icon: 'search', text: '주문을 찾을 수 없어요', action: ui.button({ label: '주문 내역으로', href: '#/orders' }) })}</div></div>`;
      const pay = payOf(o);
      const canCancel = pay && o.status !== '취소';
      return html`<div class="page">${ui.pageHead({ title: `주문 ${o.no}`, back: '#/orders', badges: ui.badge(o.status),
        actions: pay ? ui.button({ label: '결제 취소', variant: 'danger-line', action: 'odCancel', value: o.no, disabled: !canCancel, title: canCancel ? null : '이미 취소한 주문이에요' }) : null })}
        ${ui.panel({ title: '주문', body: ui.kv([
          { label: '매장', value: html`<a class="cell-link" href="#/stores/${o.store}">${nameOf(o.store)}</a> <span class="sub">${o.store}</span>` },
          { label: '주문 방식', value: o.method }, { label: '결제 시점', value: App.payLabel(o.timing) || '-' }, { label: '주문일시', value: fmt.dt(o.at), num: true },
          { label: '금액', value: fmt.won(o.amount), num: true }, { label: '상태', value: ui.badge(o.status) },
        ], 3) })}
        ${pay ? ui.panel({ title: '결제', body: ui.kv([
          { label: '결제수단', value: pay.method }, { label: 'PG사', value: pay.pg }, { label: '승인번호', value: pay.approval, num: true },
          { label: '승인일시', value: fmt.dt(pay.approvedAt), num: true }, { label: '취소일시', value: o.canceledAt ? fmt.dt(o.canceledAt) : '-', num: true }, { label: '취소 사유', value: o.cancelReason || '-' },
        ], 3) }) : ui.panel({ title: '결제', body: ui.msg('후불 결제 주문이라 매장에서 직접 결제를 받아요', 'ok') })}
        ${ui.panel({ title: '주문 메뉴', body: ui.table({ rowKey: 'name', rows: itemsOf(o), columns: [{ key: 'name', label: '메뉴', width: 240 }, { key: 'qty', label: '수량', width: 80, num: true }, { key: 'price', label: '금액', width: 120, num: true, render: (x) => fmt.won(x.price) }] }) })}
      </div>`;
    },
    actions: {
      odCancel: async (el, no) => {
        const o = D.orders.find((x) => x.no === no);
        const content = ui.field({ label: '취소 사유', forId: 'od-reason', control: ui.input({ id: 'od-reason', w: 'xl', max: 60 }) });
        const reason = await App.modal({ title: `${fmt.won(o.amount)} 결제를 취소할까요?`, body: '손님 결제수단으로 전액 돌려줘요. 취소하면 되돌릴 수 없어요', content: content.s || content, ok: '결제 취소', cancel: '닫기', danger: true, onOk: (root) => root.querySelector('#od-reason').value.trim() || '운영팀 취소' });
        if (!reason) return;
        const at = App.nowStamp();
        App.adminPatch((a) => { a.orders[o.no] = { status: '취소', canceledAt: at, cancelReason: reason }; });
        App.syncPatch(o.store, (p) => { p.logs.push({ id: `AL-${o.no}`, kind: '상태 변경', at, text: `주문 ${o.no} 결제 ${fmt.won(o.amount)}를 취소했어요 (사유: ${reason})`, by: App.me().name }); });
        App.toast('결제를 취소했어요');
        App.render();
      },
    },
  };

  /* ---------- 13. 매출 관리 ---------- */
  App.screens.sales = App.listScreen({
    id: 'sa', menu: 'sales', title: '매출 관리', rowKey: 'key',
    tip: ['취소 주문을 빼고 일자 및 매장별로 합산해요', '정산 예정일은 결제일에서 영업일 3일 뒤예요'],
    rows: () => D.sales.map((x) => ({ ...x, key: x.date + x.store })),
    emptyText: '아직 매출이 없어요',
    filters: [
      { key: 'date', label: '결제일자', type: 'date', get: (x) => x.date },
      ...ui.storeFilters((x) => x.store),
      { key: 'count', label: '주문 건수', type: 'num', suffix: '건', get: (x) => x.count },
      { key: 'amount', label: '매출액', type: 'num', suffix: '원', get: (x) => x.amount, w: 's' },
      { key: 'settleDate', label: '정산 예정일', type: 'date', get: (x) => App.settleDate(x.date) },
    ],
    sticky: 5,
    columns: () => [
      ui.seqCol(), ...ui.storeCols((x) => x.store, (x) => `#/stores/${x.store}/fee`),
      { key: 'date', label: '결제일자', width: 112, tnum: true, render: (x) => fmt.date(x.date) },
      { key: 'count', label: '주문 건수', width: 104, num: true, render: (x) => `${x.count}건` },
      { key: 'amount', label: '매출액', width: 128, num: true, render: (x) => fmt.won(x.amount) },
      { key: 'prepaid', label: '정산 대상 매출', width: 136, num: true, tip: ['선불 결제 매출이에요', '후불 결제 매출은 매장이 직접 받아 정산하지 않아요'], render: (x) => (x.settle == null ? html`<span class="muted">-</span>` : fmt.won(x.prepaid)) },
      { key: 'fee', label: '수수료', width: 112, num: true, tip: ['VAT를 더한 금액이에요'], render: (x) => (x.settle == null ? html`<span class="muted">-</span>` : fmt.won(x.fee)) },
      { key: 'settle', label: '정산 예정액', width: 136, num: true, render: (x) => (x.settle == null ? html`<span class="muted">-</span>` : fmt.won(x.settle)) },
      { key: 'settleDate', label: '정산 예정일', width: 128, tnum: true, sortVal: (x) => App.settleDate(x.date), render: (x) => { if (x.settle == null) return html`<span class="muted">-</span>`; const st = D.settlements.find((y) => y.store === x.store && y.paidOn === x.date); const d = App.settleDate(x.date); return st && st.status === '정산 완료' ? html`${fmt.date(d)} <span class="sub">정산됨</span>` : fmt.date(d); } },
    ],
    footLeft: (rows) => html`총 <b class="tnum">${fmt.num(rows.length)}</b>건, 매출액 <b class="tnum">${fmt.won(rows.reduce((t, x) => t + x.amount, 0))}</b>, 정산 예정액 <b class="tnum">${fmt.won(rows.reduce((t, x) => t + (x.settle || 0), 0))}</b>`,
  });

  /* ---------- 14. 계정 및 권한 ---------- */
  const PENDING_TIP = '정해야 할 업무 규칙이라 아직 열지 않았어요';
  const NA = { on: false, d: null, errors: {} };
  const ORGS = ['서비스운영팀', '정산팀', '영업팀'];
  /* 계정 목록과 역할별 메뉴를 탭으로 나눈다 (2026-12-08) */
  /* 1차는 관리자사이트 권한을 하나로 둔다. 역할 구분과 역할별 메뉴는 2차 이후 (2026-12-15 결정) */
  const accTabs = () => '';
  /* 역할별 메뉴: 메뉴를 행으로, 역할 셋을 열로 둔다. 메뉴가 많아 좌우 스크롤 없이 읽히게 */
  const permCell = (v) => (v === 'edit' ? '고치기' : v === 'view' ? html`<span class="sub">보기만</span>` : html`<span class="muted">-</span>`);
  const rolePanel = () => {
    const rows = [
      ...App.MENU.flatMap((g) => g.items.map(([k, label], i) => ({ id: k, group: i === 0 ? g.group : '', label, get: (r) => permCell(r.menus[k]) }))),
      { id: 'fee', group: '그 밖의 권한', label: '수수료 정책 고치기', get: (r) => (r.feeAdmin ? '고치기' : html`<span class="muted">-</span>`) },
      { id: 'pg', group: '그 밖의 권한', label: 'PG Key 넣고 고치기', get: (r) => (['admin', 'ops'].includes(r.id) ? '고치기' : html`<span class="muted">-</span>`) },
      { id: 'docs', group: '', label: '서류 열람', get: (r) => (r.docs ? '가능' : html`<span class="muted">-</span>`) },
    ];
    return ui.panel({
      title: '역할별 메뉴',
      tip: ['역할은 관리자, 서비스운영, 정산 셋이에요', '메뉴마다 고치기, 보기만, 안 보임 중 하나예요'],
      flush: true,
      body: ui.table({
        rows, rowKey: 'id', label: '역할별 메뉴',
        columns: [
          { key: 'group', label: '메뉴 그룹', width: 160, render: (x) => (x.group ? html`<b>${x.group}</b>` : html`<span></span>`) },
          { key: 'label', label: '메뉴', width: 200 },
          ...D.roles.map((r) => ({ key: 'role-' + r.id, label: r.name, width: 140, align: 'center', render: (x) => x.get(r) })),
        ],
      }),
    });
  };
  const accScreen = App.listScreen({
    id: 'ac', menu: 'accounts', title: '계정 및 권한', rowKey: 'id',
    tip: ['돈이나 계약에 닿는 동작은 사유와 함께 이력에 남아요'],
    rows: () => D.accounts,
    emptyText: '등록한 계정이 없어요',
    headActions: () => ui.button({ label: '계정 추가', variant: 'primary', icon: 'plus', action: 'newOpen', disabled: NA.on }),
    above: () => html`${accTabs('list')}${NA.on ? ui.panel({
      title: '계정 추가',
      actions: html`${ui.button({ label: '취소', action: 'newCancel' })}${ui.button({ label: '추가', variant: 'primary', action: 'newSave' })}`,
      body: html`<div class="inline-fields">
        ${ui.field({ label: '계정', forId: 'na-email', control: ui.input({ id: 'na-email', value: NA.d.email, w: 's', max: 20, on: 'newF', bad: !!NA.errors.email }), error: NA.errors.email })}
        ${ui.field({ label: '이름', forId: 'na-name', control: ui.input({ id: 'na-name', value: NA.d.name, w: 's', max: 20, on: 'newF', bad: !!NA.errors.name }), error: NA.errors.name })}
        ${ui.field({ label: '소속', forId: 'na-org', control: ui.select({ id: 'na-org', value: NA.d.org, w: 's', on: 'newF', options: ORGS }) })}
      </div>`,
    }) : ''}`,
    filters: [
      { key: 'email', label: '계정', type: 'text', get: (a) => a.email, w: 's' },
      { key: 'name', label: '이름', type: 'text', get: (a) => a.name, w: 's' },
      { key: 'org', label: '소속', type: 'select', options: ORGS, get: (a) => a.org, w: 's' },
      { key: 'last', label: '최근 접속', type: 'date', get: (a) => a.last },
    ],
    viewport: false,
    columns: () => [
      { key: 'email', label: '계정', width: 120 },
      { key: 'name', label: '이름', width: 104 },
      { key: 'org', label: '소속', width: 136 },
      { key: 'admin', label: '관리자 표시', width: 120, align: 'center', tip: ['켜면 무료 기간 추가, PG Key, 재결제처럼 관리자만 하는 일을 할 수 있어요'], render: (a) => ui.toggle({ checked: !!a.admin, action: 'adminSet', value: a.id, label: `${a.name} 관리자 표시`, disabled: !App.isAdmin() || a.id === App.state.accountId }) },
      { key: 'last', label: '최근 접속', width: 184, tnum: true, render: (a) => (a.stopped ? '사용 중지' : a.last ? fmt.dt(a.last) : '접속 전') },
    ],
    rowActions: () => [{ label: '비밀번호 초기화', action: 'resetPw' }, { label: '사용 중지', action: 'accStop', disabled: (a) => a.id === App.state.accountId || !!a.stopped, why: (a) => (a.id === App.state.accountId ? '내 계정은 사용 중지할 수 없어요' : '이미 사용 중지한 계정이에요') }],
    actions: {
      newOpen: () => { NA.on = true; NA.d = { email: '', name: '', org: ORGS[0], role: 'admin' }; NA.errors = {}; App.render(); },
      newCancel: () => { NA.on = false; App.dirty = false; App.render(); },
      newF: (el, v) => { NA.d[el.id.slice(3)] = v; delete NA.errors[el.id.slice(3)]; App.dirty = true; },
      newSave: () => {
        const d = NA.d;
        NA.errors = {};
        if (!/^[a-z0-9]{4,20}$/.test(d.email)) NA.errors.email = '영문 소문자 및 숫자 4~20자로 넣어 주세요';
        else if (D.accounts.some((a) => a.email === d.email)) NA.errors.email = '이미 쓰는 계정이에요';
        if (!d.name.trim()) NA.errors.name = '이름을 넣어 주세요';
        if (Object.keys(NA.errors).length) return App.render();
        D.accounts.push({ id: 'u' + (D.accounts.length + 1), email: d.email, name: d.name.trim(), org: d.org, role: d.role, last: null });
        NA.on = false; App.dirty = false;
        App.toast('계정을 추가하고 첫 로그인 안내를 보냈어요');
        App.render();
      },
      roleSet: async (el, v) => {
        const a = D.accounts.find((x) => x.id === el.id.slice(3));
        const to = D.roles.find((r) => r.id === v);
        const ok = await App.modal({ title: `${a.name}의 역할을 ${to.name}${to.id === 'admin' ? '로' : '으로'} 바꿀까요?`, body: '다음 화면 이동부터 바뀐 메뉴만 보여요', ok: '역할 바꾸기' });
        if (ok) { a.role = v; App.toast('역할을 바꿨어요'); }
        App.render();
      },
      /* 관리자 표시: 관리자 표시 계정만 켜고 끈다. 내 계정은 바꿀 수 없다 (2026-12-17 결정) */
      adminSet: async (el, id) => {
        const a = D.accounts.find((x) => x.id === id);
        const on = !a.admin;
        const ok = await App.modal({ title: on ? `${a.name} 계정을 관리자로 표시할까요?` : `${a.name} 계정의 관리자 표시를 끌까요?`, body: on ? '무료 기간 추가, PG Key, 재결제를 할 수 있게 돼요' : '관리자만 하는 일은 할 수 없게 돼요', ok: on ? '관리자로 표시' : '표시 끄기' });
        if (ok) { a.admin = on; App.toast(on ? '관리자로 표시했어요' : '관리자 표시를 껐어요'); }
        App.render();
      },
      accStop: async (el, id) => {
        const a = D.accounts.find((x) => x.id === id);
        const ok = await App.modal({ title: `${a.name}의 계정을 사용 중지할까요?`, body: '이 계정으로는 로그인할 수 없게 돼요', ok: '사용 중지', danger: true });
        if (ok) { a.stopped = true; App.toast('계정을 사용 중지했어요'); App.render(); }
      },
      resetPw: async (el, id) => {
        const a = D.accounts.find((x) => x.id === id);
        const ok = await App.modal({ title: `${a.name}의 비밀번호를 초기화할까요?`, body: '지금 비밀번호로는 로그인할 수 없게 돼요', ok: '초기화', danger: true });
        if (ok) App.toast('비밀번호를 초기화했어요');
      },
    },
  });
  App.screens.accounts = accScreen;
  App.screens.accountRoles = {
    menu: 'accounts',
    title: '계정 및 권한',
    render: () => html`<div class="page">${ui.pageHead({ title: '계정 및 권한' })}${accTabs('roles')}${rolePanel()}</div>`,
  };
})();
