/* 목 데이터: 최근 14일 주문과 일자별 매출 */
(function () {
  const D = App.data;
  const r = App.rng(9001);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const pad = (n) => String(n).padStart(2, '0');

  const active = D.stores.filter((s) => App.takesOrders(s)).slice(0, 45);
  D.orders = [];
  for (let day = 13; day >= 0; day--) {
    const date = App.addDays(App.TODAY, -day);
    active.forEach((s) => {
      const n = int(0, 4);
      for (let i = 0; i < n; i++) {
        const hour = int(11, 21);
        const isToday = day === 0;
        const status = isToday && hour >= 19 ? pick(['주문접수', '준비완료']) : r() < 0.06 ? '취소' : '완료';
        D.orders.push({
          no: `${date.slice(2).replace(/-/g, '')}-${String(D.orders.length + 1).padStart(5, '0')}`,
          store: s.code, method: s.opForm === '먹고가기' ? (r() < 0.8 ? '먹고가기' : '포장하기') : s.opForm,
          timing: s.payTiming, amount: int(8, 62) * 1000 + pick([0, 500]),
          status, at: `${date} ${pad(hour)}:${pad(int(0, 59))}`,
        });
      }
    });
  }
  /* 통합결제 그룹관 매장 주문: 결제 받는 곳 정산을 보여 주기 위해 따로 만든다. 다른 목 데이터가 바뀌지 않게 난수를 따로 쓴다 (2026-12-15) */
  const r2 = App.rng(9101);
  const upMembers = D.stores.filter((s) => App.takesOrders(s) && !active.includes(s) && s.payTiming === '주문할 때 결제' && s.groupIds.some((id) => (App.group(id) || {}).unified));
  for (let day = 13; day >= 0; day--) {
    const date = App.addDays(App.TODAY, -day);
    upMembers.forEach((s) => {
      const n = 1 + Math.floor(r2() * 4);
      for (let i = 0; i < n; i++) {
        const hour = 11 + Math.floor(r2() * 11);
        D.orders.push({
          no: `${date.slice(2).replace(/-/g, '')}-${String(D.orders.length + 1).padStart(5, '0')}`,
          store: s.code, method: s.opForm === '먹고가기' ? '먹고가기' : s.opForm, timing: s.payTiming,
          amount: (8 + Math.floor(r2() * 30)) * 1000, status: day === 0 && hour >= 19 ? '주문접수' : '완료', at: `${date} ${pad(hour)}:${pad(Math.floor(r2() * 60))}`,
        });
      }
    });
  }
  D.orders.sort((a, b) => (a.at < b.at ? 1 : -1));

  /* 매출: 취소 주문은 빼고 일자 x 매장으로 묶는다. 수수료는 관리자사이트에서 세 항목 합으로 계산 */
  const map = new Map();
  D.orders.filter((o) => o.status !== '취소').forEach((o) => {
    const key = o.at.slice(0, 10) + '|' + o.store;
    const cur = map.get(key) || { date: o.at.slice(0, 10), store: o.store, count: 0, amount: 0, prepaid: 0 };
    cur.count += 1;
    cur.amount += o.amount;
    if (o.timing === '주문할 때 결제') cur.prepaid += o.amount;
    map.set(key, cur);
  });
  /* 정산 대상은 주문할 때 결제 매출뿐이다. 나중에 결제 매출은 매장이 직접 받아 소프트먼트가 정산하지 않는다 (2026-12-11 결정)
     수수료 = 정산 대상 매출 x 총 수수료율(원 미만 버림), VAT = 수수료의 10%(원 미만 버림). 정산 내역과 같은 식이다 */
  D.sales = [...map.values()].map((x) => {
    const s = App.storeBy(x.store);
    const on = x.prepaid > 0 && App.needPg(s);
    if (!on) return { ...x, prepaid: 0, fee: null, settle: null };
    const f = App.feeOf(s);
    const fee = Math.floor((x.prepaid * Math.max(f.pg, f.total)) / 100);
    const total = fee + Math.floor(fee / 10);
    return { ...x, fee: total, settle: x.prepaid - total };
  }).sort((a, b) => (a.date === b.date ? (a.store < b.store ? -1 : 1) : a.date < b.date ? 1 : -1));
})();
