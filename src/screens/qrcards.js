/* 8. QR 관리 / 9. 배송 관리
   QR카드는 미리 만들어 재고로 두고, 승인된 매장에 배정한 뒤 테이블이나 매장에 연결한다.
   해지 매장은 배송 등록을 막고, 해지 예약 매장은 끝나는 날까지 배송을 받는다 (2026-12-08 결정) */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;
  const storeName = (code) => (code ? (App.storeBy(code) || {}).name || code : '-');
  const assignable = () => D.stores.filter((s) => s.serviceStatus === '이용 중' || s.serviceStatus === '해지 예약');
  /* 해지 매장은 배송을 등록할 수 없다 */
  const blockMsg = (s) => (s.serviceStatus === '해지' ? '해지한 매장은 배송을 등록할 수 없어요' : null);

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
      actions: html`${ui.button({ label: '취소', action: 'asgCancel' })}${ui.button({ label: `${Q.sel.size}장 배정`, variant: 'primary', action: 'asgSave', disabled: !Q.asg.store })}`,
      body: html`<div class="inline-fields">${ui.field({ label: '배정할 매장', tip: ['이용 중인 매장만 골라요'], forId: 'qa-store', control: ui.select({ id: 'qa-store', value: Q.asg.store, w: 'l', on: 'asgStore', placeholder: '매장 고르기', options: assignable().map((s) => ({ value: s.code, label: `${s.name} (${s.code})` })) }) })}</div>`,
    }) : ''}`,
    listBarRight: () => html`<div class="btn-group">${Q.sel.size ? html`<span class="sub">${Q.sel.size}장 골랐어요</span>` : ''}${ui.button({ label: '출력 파일', icon: 'download', size: 'sm', action: 'print', disabled: !Q.sel.size })}${ui.button({ label: '매장에 배정', size: 'sm', action: 'asgOpen', disabled: !Q.sel.size || [...Q.sel].some((c) => D.qrs.find((q) => q.code === c).status !== '재고'), title: '재고 상태인 QR만 배정할 수 있어요' })}</div>`,
    select: () => ({ selected: Q.sel, action: 'sel', allAction: 'selAll' }),
    filters: [
      { key: 'code', label: 'QR 코드', type: 'text', get: (q) => q.code, w: 's', placeholder: 'QC000001' },
      { key: 'status', label: '상태', type: 'select', options: ['재고', '배정만 됨', '연결됨'], get: (q) => q.status, w: 's' },
      { key: 'store', label: '배정 매장', type: 'text', get: (q) => (q.store ? storeName(q.store) + q.store : ''), placeholder: '매장명 또는 코드' },
      { key: 'target', label: '연결 대상', type: 'text', get: (q) => q.target, placeholder: '테이블 3, 매장' },
      { key: 'kind', label: '종류', type: 'select', options: ['테이블 QR', '포장 QR', '픽업 QR', '비주문형 QR'], get: (q) => q.kind, w: 's' },
      { key: 'assigned', label: '배정일', type: 'date', get: (q) => q.assignedAt },
    ],
    columns: () => [
      { key: 'code', label: 'QR 코드', width: 120, tnum: true },
      { key: 'status', label: '상태', width: 104, render: (q) => ui.badge(q.status) },
      { key: 'store', label: '배정 매장', width: 200, render: (q) => (q.store ? html`<a class="cell-link" href="#/stores/${q.store}">${storeName(q.store)}</a>` : '-') },
      { key: 'target', label: '연결 대상', width: 120 },
      { key: 'kind', label: '종류', width: 120 },
      { key: 'assignedAt', label: '배정일', width: 112, tnum: true, render: (q) => fmt.date(q.assignedAt) },
    ],
    actions: {
      sel: (el, on) => { const c = el.dataset.value; if (on) Q.sel.add(c); else Q.sel.delete(c); App.render(); },
      selAll: (el, on) => {
        const pageRows = App.paginate(qrScreen.filtered().filter((q) => qrScreen.state.chip === '전체' || q.status === qrScreen.state.chip), qrScreen.state.page, 50).rows;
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
  const inProgress = (code) => D.deliveries.find((x) => x.store === code && x.status !== '배송완료');
  App.screens.deliveries = App.listScreen({
    id: 'dl', menu: 'deliveries', title: '배송 관리', rowKey: 'id',
    rows: () => D.deliveries,
    onEnter(ctx, L) { if (ctx.query.q) { L.f.store = ctx.query.q; L.open = true; } },
    emptyText: '등록한 배송이 없어요. QR카드를 배정한 매장에 배송을 등록해 주세요',
    headActions: () => ui.button({ label: '배송 등록', variant: 'primary', icon: 'plus', action: 'newOpen', disabled: N.on }),
    chips: { items: ['전체', '배송준비', '배송중', '배송완료'], test: (x, c) => c === '전체' || x.status === c },
    above: () => {
      if (!N.on) return '';
      const d = N.d;
      const e = N.errors;
      return ui.panel({
        title: '배송 등록',
        tip: ['배정한 QR카드가 있어야 등록할 수 있어요', '해지한 매장은 등록할 수 없어요'],
        actions: html`${ui.button({ label: '취소', action: 'newCancel' })}${ui.button({ label: '등록', variant: 'primary', action: 'newSave' })}`,
        body: html`<div class="form-grid">
          ${ui.formRow({ label: '매장', forId: 'dn-store', control: ui.select({ id: 'dn-store', value: d.store, w: 'l', on: 'newF', placeholder: '매장 고르기', bad: !!e.store, options: D.stores.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` })) }), error: e.store, warn: N.warn })}
          ${ui.formRow({ label: '택배사', forId: 'dn-courier', control: ui.select({ id: 'dn-courier', value: d.courier, w: 's', on: 'newF', options: D.couriers }) })}
          ${ui.formRow({ label: '송장번호', tip: ['발송 전이면 비워 두고 나중에 넣어요'], forId: 'dn-invoice', control: ui.input({ id: 'dn-invoice', value: d.invoice, w: 'm', max: 14, on: 'newF', num: true, bad: !!e.invoice }), error: e.invoice })}
          ${ui.formRow({ label: '발송 예정일', forId: 'dn-shipDate', control: ui.input({ id: 'dn-shipDate', type: 'date', value: d.shipDate, w: 's', on: 'newF', bad: !!e.shipDate }), error: e.shipDate })}
          ${ui.formRow({ label: '배송지', tip: ['매장 주소가 먼저 들어가요'], forId: 'dn-address', control: ui.input({ id: 'dn-address', value: d.address, w: 'xl', max: 80, on: 'newF', bad: !!e.address }), error: e.address })}
          ${ui.formRow({ label: '상태', control: ui.segmented({ items: ['배송준비', '배송중'].map((x) => ({ value: x, label: x })), value: d.status, action: 'newStatus', label: '배송 상태' }) })}
        </div>`,
      });
    },
    filters: [
      { key: 'store', label: '매장', type: 'text', get: (x) => storeName(x.store) + x.store, placeholder: '매장명 또는 코드' },
      { key: 'courier', label: '택배사', type: 'select', options: () => D.couriers, get: (x) => x.courier, w: 's' },
      { key: 'invoice', label: '송장번호', type: 'text', get: (x) => x.invoice },
      { key: 'status', label: '상태', type: 'select', options: ['배송준비', '배송중', '배송완료'], get: (x) => x.status, w: 's' },
      { key: 'ship', label: '발송 예정일', type: 'date', get: (x) => x.shipDate },
      { key: 'address', label: '배송지', type: 'text', get: (x) => x.address },
    ],
    columns: () => [
      { key: 'store', label: '매장', width: 192, render: (x) => html`<a class="cell-link" href="#/stores/${x.store}/stages">${storeName(x.store)}</a>` },
      { key: 'courier', label: '택배사', width: 112 },
      { key: 'invoice', label: '송장번호', width: 136, tnum: true },
      { key: 'shipDate', label: '발송 예정일', width: 112, tnum: true, render: (x) => fmt.date(x.shipDate) },
      { key: 'address', label: '배송지', width: 240, title: (x) => x.address },
      { key: 'status', label: '상태', width: 128, render: (x) => (x.status === '배송완료' ? ui.badge(x.status) : ui.select({ id: 'ds-' + x.id, value: x.status, w: 'xs', on: 'status', options: ['배송준비', '배송중', '배송완료'], label: '배송 상태' })) },
      { key: 'act', label: '', width: 80, render: (x) => (x.status === '배송준비' ? ui.button({ label: '삭제', size: 'sm', variant: 'ghost', action: 'del', value: x.id }) : '') },
    ],
    actions: {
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
        const ok = await App.modal({ title: '이 배송을 삭제할까요?', body: '배송 목록에서 빠지고 되돌릴 수 없어요', ok: '삭제', danger: true });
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
