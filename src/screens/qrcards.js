/* 8. QR 관리 / 9. 배송 관리
   QR카드는 미리 만들어 재고로 두고, 승인된 매장에 배정한 뒤 테이블이나 매장에 연결한다.
   해지 매장은 배송 등록을 막고, 해지 예약 매장은 끝나는 날까지 배송을 받는다 (2026-12-08 결정) */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;
  const storeName = (code) => (code ? (App.storeBy(code) || {}).name || code : '-');
  const assignable = () => D.stores.filter((s) => s.serviceStatus === '이용 중' || s.serviceStatus === '해지 예약');
  /* 해지 매장은 배송을 등록할 수 없다 */
  /* 사업자등록증을 올리지 않은 매장은 확인되지 않은 사업자라 QR카드를 보내지 않는다 (2026-12-10 결정) */
  const blockMsg = (s) => (s.serviceStatus === '해지' ? '해지한 매장은 배송을 등록할 수 없어요' : !App.hasBizDoc(s) ? '사업자등록증을 받은 뒤 배송을 등록할 수 있어요. 사장님사이트 보기에서 대신 올릴 수 있어요' : null);

  /* ---------- 8. QR 관리 ---------- */
  const Q = { sel: new Set(), mk: null, asg: null, errors: {} };
  const qrScreen = App.listScreen({
    id: 'qr', menu: 'qr', title: 'QR 관리', rowKey: 'code',
    tip: ['QR카드는 미리 만들어 재고로 둬요', '승인한 매장에 배정한 뒤 테이블이나 매장에 연결해요', '테이블을 만들어도 QR이 저절로 생기지 않아요'],
    rows: () => D.qrs,
    emptyText: '만든 QR카드가 없어요. QR 묶음 생성으로 재고를 만들어 주세요',
    emptyAction: ui.button({ label: 'QR 묶음 생성', variant: 'primary', icon: 'plus', action: 'mkOpen' }),
    headActions: () => ui.button({ label: 'QR 묶음 생성', variant: 'primary', icon: 'plus', action: 'mkOpen', disabled: !!Q.mk }),
    chips: { items: ['전체', '재고', '배정만 됨', '연결됨'], test: (q, c) => c === '전체' || q.status === c },
    above: () => html`${Q.mk ? ui.panel({
      title: 'QR 묶음 생성',
      actions: html`${ui.button({ label: '취소', action: 'mkCancel' })}${ui.button({ label: '생성', variant: 'primary', action: 'mkSave' })}`,
      body: html`<div class="inline-fields">${ui.field({ label: '만들 개수', forId: 'qm-count', control: ui.input({ id: 'qm-count', value: Q.mk.count, w: 'xs', max: 3, num: true, suffix: '장', on: 'mkCount', bad: !!Q.errors.count }), error: Q.errors.count })}</div>`,
    }) : ''}${Q.asg ? ui.panel({
      title: '매장에 배정',
      actions: html`${ui.button({ label: '취소', action: 'asgCancel' })}${ui.button({ label: `${Q.sel.size}장 배정`, variant: 'primary', action: 'asgSave', disabled: !Q.asg.store, why: '배정할 매장을 골라 주세요' })}`,
      body: html`<div class="inline-fields">${ui.field({ label: '배정할 매장', tip: ['이용 중인 매장만 골라요'], forId: 'qa-store', control: ui.select({ id: 'qa-store', value: Q.asg.store, w: 'l', on: 'asgStore', placeholder: '매장 선택', options: assignable().map((s) => ({ value: s.code, label: `${s.name} (${s.code})` })) }) })}</div>`,
    }) : ''}`,
    listBarRight: () => html`<div class="btn-group">${Q.sel.size ? html`<span class="sub">${Q.sel.size}장 골랐어요</span>` : ''}${ui.button({ label: '출력 파일', icon: 'download', size: 'sm', action: 'print', disabled: !Q.sel.size })}${ui.button({ label: '매장에 배정', size: 'sm', action: 'asgOpen', disabled: !Q.sel.size || [...Q.sel].some((c) => D.qrs.find((q) => q.code === c).status !== '재고'), title: '재고 상태인 QR만 배정할 수 있어요' })}</div>`,
    select: () => ({ selected: Q.sel, action: 'sel', allAction: 'selAll' }),
    filters: [
      { key: 'code', label: 'QR 코드', type: 'text', get: (q) => q.code, w: 's' },
      { key: 'status', label: '상태', type: 'select', options: ['재고', '배정만 됨', '연결됨'], get: (q) => q.status, w: 's' },
      { key: 'store', label: '배정 매장', type: 'text', get: (q) => (q.store ? storeName(q.store) + q.store : '') },
      { key: 'target', label: '연결 대상', type: 'text', get: (q) => q.target },
      { key: 'kind', label: '종류', type: 'select', options: ['테이블 QR', '포장 QR', '픽업 QR', '비주문형 QR'], get: (q) => q.kind, w: 's' },
      { key: 'assigned', label: '배정일', type: 'date', get: (q) => q.assignedAt },
    ],
    sticky: 2,
    columns: () => [
      ui.seqCol(),
      { key: 'code', label: 'QR 코드', width: 120, tnum: true },
      { key: 'status', label: '상태', width: 104, render: (q) => ui.badge(q.status) },
      ...ui.storeCols((q) => q.store, (q) => `#/stores/${q.store}`),
      { key: 'target', label: '연결 대상', width: 120 },
      { key: 'kind', label: '종류', width: 120 },
      { key: 'assignedAt', label: '배정일', width: 112, tnum: true, render: (q) => fmt.date(q.assignedAt) },
    ],
    actions: {
      sel: (el, on) => { const c = el.dataset.value; if (on) Q.sel.add(c); else Q.sel.delete(c); App.render(); },
      selAll: (el, on) => {
        const pageRows = App.paginate(qrScreen.filtered().filter((q) => qrScreen.state.chip === '전체' || q.status === qrScreen.state.chip), qrScreen.state.page, App.pageSize('qr', 50)).rows;
        pageRows.forEach((q) => (on ? Q.sel.add(q.code) : Q.sel.delete(q.code)));
        App.render();
      },
      mkOpen: () => { Q.mk = { count: '50' }; Q.errors = {}; App.render(); },
      mkCancel: () => { Q.mk = null; App.render(); },
      mkCount: (el, v) => { Q.mk.count = v; delete Q.errors.count; },
      mkSave: () => {
        const n = Number(Q.mk.count);
        if (!Number.isInteger(n) || n < 1 || n > 500) { Q.errors.count = '1에서 500 사이로 넣어 주세요'; return App.render(); }
        const made = Array.from({ length: n }, () => ({ code: App.newQrCode(), status: '재고', store: null, target: null, kind: null, assignedAt: null }));
        D.qrs.unshift(...made.reverse());
        Q.mk = null;
        App.toast(`QR카드 ${n}장을 재고로 만들었어요`);
        App.render();
      },
      print: () => App.toast(`QR카드 ${Q.sel.size}장 출력 파일을 내려받았어요`),
      asgOpen: () => { Q.asg = { store: '' }; App.render(); },
      asgCancel: () => { Q.asg = null; App.render(); },
      asgStore: (el, v) => { Q.asg.store = v; App.render(); },
      asgSave: () => {
        const s = App.storeBy(Q.asg.store);
        D.qrs.filter((q) => Q.sel.has(q.code)).forEach((q) => { q.status = '배정만 됨'; q.store = s.code; q.assignedAt = App.TODAY; });
        App.addLog(s, '상태 변경', `QR카드 ${Q.sel.size}장을 배정했어요`);
        App.toast(`${s.name}에 QR카드 ${Q.sel.size}장을 배정했어요`);
        Q.sel.clear(); Q.asg = null;
        App.render();
      },
    },
  });
  App.screens.qr = qrScreen;

  /* ---------- 9. 배송 관리 ---------- */
  const N = { on: false, d: null, errors: {}, warn: null };
  /* QR카드 추가 제작 신청: 사장님이 신청하면 배송 관리에서 승인하거나 반려한다. 승인하면 등록한 카드로 결제하고 배송 건을 만든다 (2026-12-15 결정 83) */
  if (!D.qrReqDemo) {
    const ds = D.stores.find((s) => s.installDate && s.serviceStatus === '이용 중' && s.billingType === '구독형' && s.payStatus === '정상' && s.payMethod && s.payMethod !== '결제수단 등록 전' && !App.corpBill(s));
    D.qrReqDemo = ds ? [{ code: ds.code, at: App.addDays(App.TODAY, -1), qty: 9, amount: 18000, status: '승인 대기' }] : [];
  }
  const OKEY = 'qro.owner.';
  const R = { rows: [] };
  const reqRows = () => {
    const rows = D.qrReqDemo.filter((x) => x.status === '승인 대기').map((x) => ({ ...x, ref: x }));
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || k.indexOf(OKEY) !== 0 || !App.storeBy(k.slice(OKEY.length))) continue;
      let st = null;
      try { st = JSON.parse(localStorage.getItem(k)); } catch (e) { st = null; }
      ((st && st.qrReq) || []).forEach((x, idx) => { if (x.status === '승인 대기') rows.push({ ...x, code: k.slice(OKEY.length), key: k, idx }); });
    }
    return rows.sort((a, b) => (a.at < b.at ? -1 : 1));
  };
  const reqSet = (r, status) => {
    if (r.ref) { r.ref.status = status; return; }
    const st = JSON.parse(localStorage.getItem(r.key));
    st.qrReq[r.idx].status = status;
    localStorage.setItem(r.key, JSON.stringify(st));
  };
  function reqPanel() {
    R.rows = reqRows();
    if (!R.rows.length) return '';
    const can = App.canEdit('deliveries');
    return ui.panel({
      title: `추가 제작 신청 ${R.rows.length}건`,
      tip: ['사장님이 사장님사이트에서 신청한 QR카드 추가 제작이에요', '승인하면 등록한 카드로 결제하고 배송준비 건을 만들어요', '반려하면 결제하지 않아요'],
      body: html`<div class="table-scroll">${ui.table({
        label: '추가 제작 신청', rows: R.rows,
        columns: [
          { key: 'at', label: '신청일', width: 104, tnum: true, render: (x) => fmt.date(x.at) },
          { key: 'code', label: '매장식별코드', width: 112, tnum: true },
          { key: 'name', label: '매장명', width: 160, render: (x) => html`<a class="cell-link" href="#/stores/${x.code}/stages">${storeName(x.code)}</a>` },
          { key: 'qty', label: '장수', width: 64, num: true, render: (x) => x.qty + '장' },
          { key: 'amount', label: '금액 (VAT 별도)', width: 128, num: true, render: (x) => fmt.won(x.amount) },
          { key: 'method', label: '결제수단', width: 184, render: (x) => App.storeBy(x.code).payMethod || '결제수단 등록 전' },
          { key: 'act', label: '', width: 128, render: (x) => html`<div class="btn-group">${ui.button({ label: '승인', size: 'sm', variant: 'primary', action: 'reqOk', value: R.rows.indexOf(x), disabled: !can })}${ui.button({ label: '반려', size: 'sm', variant: 'danger-line', action: 'reqNo', value: R.rows.indexOf(x), disabled: !can })}</div>` },
        ],
      })}</div>`,
    });
  }
  const inProgress = (code) => D.deliveries.find((x) => x.store === code && x.status !== '배송완료');
  App.screens.deliveries = App.listScreen({
    id: 'dl', menu: 'deliveries', title: '배송 관리', rowKey: 'id',
    rows: () => D.deliveries,
    onEnter(ctx, L) { if (ctx.query.q) { L.f.store = ctx.query.q; L.open = true; } },
    emptyText: '등록한 배송이 없어요. QR카드를 배정한 매장에 배송을 등록해 주세요',
    headActions: () => ui.button({ label: '배송 등록', variant: 'primary', icon: 'plus', action: 'newOpen', disabled: N.on }),
    chips: { items: ['전체', '배송준비', '배송중', '배송완료'], test: (x, c) => c === '전체' || x.status === c },
    above: () => {
      if (!N.on) return reqPanel();
      const d = N.d;
      const e = N.errors;
      return ui.panel({
        title: '배송 등록',
        tip: ['배정한 QR카드가 있고 사업자등록증을 받은 매장만 등록할 수 있어요', '해지한 매장은 등록할 수 없어요'],
        actions: html`${ui.button({ label: '취소', action: 'newCancel' })}${ui.button({ label: '등록', variant: 'primary', action: 'newSave' })}`,
        body: html`<div class="form-grid">
          ${ui.formRow({ label: '매장', forId: 'dn-store', control: ui.select({ id: 'dn-store', value: d.store, w: 'l', on: 'newF', placeholder: '매장 선택', bad: !!e.store, options: D.stores.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` })) }), error: e.store, warn: N.warn })}
          ${ui.formRow({ label: '택배사', forId: 'dn-courier', control: ui.select({ id: 'dn-courier', value: d.courier, w: 's', on: 'newF', options: D.couriers }) })}
          ${ui.formRow({ label: '송장번호', tip: ['발송 전이면 비워 두고 나중에 넣어요'], forId: 'dn-invoice', control: ui.input({ id: 'dn-invoice', value: d.invoice, w: 'm', max: 14, on: 'newF', num: true, bad: !!e.invoice }), error: e.invoice })}
          ${ui.formRow({ label: '발송 예정일', forId: 'dn-shipDate', control: ui.input({ id: 'dn-shipDate', type: 'date', value: d.shipDate, w: 's', on: 'newF', bad: !!e.shipDate }), error: e.shipDate })}
          ${ui.formRow({ label: '배송지', tip: ['매장 주소가 먼저 들어가요'], forId: 'dn-address', control: ui.input({ id: 'dn-address', value: d.address, w: 'xl', max: 80, on: 'newF', bad: !!e.address }), error: e.address })}
          ${ui.formRow({ label: '상태', control: ui.segmented({ items: ['배송준비', '배송중'].map((x) => ({ value: x, label: x })), value: d.status, action: 'newStatus', label: '배송 상태' }) })}
        </div>`,
      });
    },
    filters: [
      ...ui.storeFilters((x) => x.store),
      { key: 'courier', label: '택배사', type: 'select', options: () => D.couriers, get: (x) => x.courier, w: 's' },
      { key: 'invoice', label: '송장번호', type: 'text', get: (x) => x.invoice },
      { key: 'status', label: '상태', type: 'select', options: ['배송준비', '배송중', '배송완료'], get: (x) => x.status, w: 's' },
      { key: 'ship', label: '발송 예정일', type: 'date', get: (x) => x.shipDate },
      { key: 'address', label: '배송지', type: 'text', get: (x) => x.address },
    ],
    sticky: 5,
    columns: () => [
      ui.seqCol(), ...ui.storeCols((x) => x.store, (x) => `#/stores/${x.store}/stages`),
      { key: 'courier', label: '택배사', width: 112 },
      { key: 'invoice', label: '송장번호', width: 136, tnum: true },
      { key: 'shipDate', label: '발송 예정일', width: 112, tnum: true, render: (x) => fmt.date(x.shipDate) },
      { key: 'address', label: '배송지', width: 240, title: (x) => x.address },
      { key: 'status', label: '상태', width: 128, render: (x) => (x.status === '배송완료' ? ui.badge(x.status) : ui.select({ id: 'ds-' + x.id, value: x.status, w: 'xs', on: 'status', options: ['배송준비', '배송중', '배송완료'], label: '배송 상태' })) },
    ],
    rowActions: () => [{ label: '삭제', action: 'del', disabled: (x) => x.status !== '배송준비', why: (x) => (x.status !== '배송준비' ? '배송준비 상태만 지울 수 있어요' : null) }],
    actions: {
      reqOk: async (el, v) => {
        const r = R.rows[Number(v)];
        const s = r && App.storeBy(r.code);
        if (!s) return;
        if (!s.payMethod || s.payMethod === '결제수단 등록 전') { App.toast('결제수단을 등록한 매장만 승인할 수 있어요', 'bad'); return; }
        if (s.serviceStatus === '해지') { App.toast('해지한 매장은 승인할 수 없어요', 'bad'); return; }
        const total = r.amount + Math.floor(r.amount * 0.1);
        const ok = await App.modal({ title: `${s.name} QR카드 ${r.qty}장 신청을 승인할까요?`, body: `${App.ro(s.payMethod)} ${fmt.won(total)}(VAT 포함)을 결제하고 배송준비 건을 만들어요`, ok: '승인' });
        if (!ok) return;
        reqSet(r, '승인');
        const b = { id: App.nextBillId(), date: App.TODAY, service: 'QR오더', item: `QR카드 추가 제작 ${r.qty}장`, amount: r.amount, method: s.payMethod, status: '결제완료' };
        s.bills.unshift(b);
        App.syncPatch(s.code, (p) => { p.bills.push(b); });
        D.deliveries.unshift({ id: App.nextDeliveryId(), store: s.code, courier: D.couriers[0], invoice: '', shipDate: App.addDays(App.TODAY, 3), address: s.address, status: '배송준비', createdAt: App.TODAY });
        App.addLog(s, '상태 변경', `QR카드 ${r.qty}장 추가 제작 신청을 승인하고 ${fmt.won(total)}을 결제했어요. 배송준비 건을 만들었어요`);
        App.toast('승인하고 배송준비 건을 만들었어요'); App.render();
      },
      reqNo: async (el, v) => {
        const r = R.rows[Number(v)];
        const s = r && App.storeBy(r.code);
        if (!s) return;
        const reason = await App.modal({ title: `${s.name} QR카드 ${r.qty}장 신청을 반려할까요?`, body: '결제하지 않고 신청을 닫아요', content: (() => { const f = ui.field({ label: '사유', forId: 'rq-reason', control: ui.input({ id: 'rq-reason', w: 'xl', max: 40 }) }); return f.s || f; })(), ok: '반려', danger: true, onOk: (root) => { const i = root.querySelector('#rq-reason'); const val = i.value.trim(); if (!val) { i.classList.add('is-bad'); return false; } return val; } });
        if (!reason) return;
        reqSet(r, '반려');
        App.addLog(s, '상태 변경', `QR카드 ${r.qty}장 추가 제작 신청을 반려했어요. 사유: ${reason}`);
        App.toast('신청을 반려했어요'); App.render();
      },
      newOpen: () => { Object.assign(N, { on: true, errors: {}, warn: null, d: { store: '', courier: D.couriers[0], invoice: '', shipDate: App.addDays(App.TODAY, 1), address: '', status: '배송준비' } }); App.render(); },
      newCancel: () => { N.on = false; App.dirty = false; App.render(); },
      newF: (el, v) => {
        const k = el.id.slice(3);
        N.d[k] = v;
        delete N.errors[k];
        if (k === 'store') {
          const s = App.storeBy(v);
          N.d.address = s ? s.address : '';
          N.warn = s && inProgress(v) ? `이 매장에 진행 중인 배송(${inProgress(v).status})이 있어요. 중복 발송인지 확인해 주세요` : null;
          if (s && blockMsg(s)) N.errors.store = blockMsg(s);
          else if (s && !D.qrs.some((q) => q.store === v)) N.errors.store = '배정한 QR카드가 없어요. QR 관리에서 먼저 배정해 주세요';
        }
        App.dirty = true;
        if (el.tagName === 'SELECT' || el.type === 'date') App.render();
      },
      newStatus: (el, v) => { N.d.status = v; App.render(); },
      newSave: () => {
        const d = N.d;
        const e = {};
        const s = App.storeBy(d.store);
        if (!s) e.store = '매장을 골라 주세요';
        else if (blockMsg(s)) e.store = blockMsg(s);
        else if (!D.qrs.some((q) => q.store === d.store)) e.store = '배정한 QR카드가 없어요. QR 관리에서 먼저 배정해 주세요';
        if (d.invoice && !/^\d{10,14}$/.test(d.invoice)) e.invoice = '숫자 10~14자리로 넣어 주세요';
        if (d.status === '배송중' && !d.invoice) e.invoice = '배송중으로 두려면 송장번호를 넣어 주세요';
        if (!d.shipDate) e.shipDate = '발송 예정일을 넣어 주세요';
        if (!d.address.trim()) e.address = '배송지를 넣어 주세요';
        N.errors = e;
        if (Object.keys(e).length) return App.render();
        D.deliveries.unshift({ id: App.nextDeliveryId(), store: d.store, courier: d.courier, invoice: d.invoice, shipDate: d.shipDate, address: d.address.trim(), status: d.status, createdAt: App.TODAY });
        s.qrShip = d.status;
        App.addLog(s, '상태 변경', `QR카드 배송을 등록했어요 (${d.courier})`);
        N.on = false; App.dirty = false;
        App.toast('배송을 등록했어요');
        App.render();
      },
      status: (el, v) => {
        const x = D.deliveries.find((y) => 'ds-' + y.id === el.id);
        if (v === '배송중' && !x.invoice) { App.toast('송장번호가 없어 배송중으로 바꿀 수 없어요', 'bad'); return App.render(); }
        x.status = v;
        const s = App.storeBy(x.store);
        if (s) s.qrShip = v;
        App.toast(`${App.ro(v)} 바꿨어요${v === '배송완료' ? '. 설치 완료는 매장 상세에서 따로 처리해 주세요' : ''}`);
        App.render();
      },
      del: async (el, id) => {
        const ok = await App.modal({ title: '이 배송을 삭제할까요?', body: '삭제한 배송은 되돌릴 수 없어요', ok: '삭제', danger: true });
        if (!ok) return;
        const i = D.deliveries.findIndex((x) => x.id === id);
        const gone = D.deliveries.splice(i, 1)[0];
        const st = gone && App.storeBy(gone.store);
        if (st && !D.deliveries.some((x) => x.store === st.code)) st.qrShip = null;
        App.toast('배송을 삭제했어요');
        App.render();
      },
    },
  });
})();
