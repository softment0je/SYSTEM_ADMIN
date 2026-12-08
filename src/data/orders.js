/* 목 데이터: 최근 14일 주문과 일자별 매출 */
(function () {
  const D = App.data;
  const r = App.rng(9001);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const pad = (n) => String(n).padStart(2, '0');

  const active = D.stores.filter((s) => s.stages[7] === 'done' && !s.churned && s.payTiming && s.payStatus !== '결제 실패').slice(0, 45);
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
  D.orders.sort((a, b) => (a.at < b.at ? 1 : -1));

  /* 매출: 취소 주문은 빼고 일자 x 매장으로 묶는다. 수수료는 관리자사이트에서 세 항목 합으로 계산 */
  const map = new Map();
  D.orders.filter((o) => o.status !== '취소').forEach((o) => {
    const key = o.at.slice(0, 10) + '|' + o.store;
    const cur = map.get(key) || { date: o.at.slice(0, 10), store: o.store, count: 0, amount: 0 };
    cur.count += 1;
    cur.amount += o.amount;
    map.set(key, cur);
  });
  D.sales = [...map.values()].map((x) => {
    const fee = App.feeOf(App.storeBy(x.store));
    const f = fee.applies ? Math.round((x.amount * fee.total) / 100) : 0;
    return { ...x, fee: f, settle: x.amount - f };
  }).sort((a, b) => (a.date === b.date ? (a.store < b.store ? -1 : 1) : a.date < b.date ? 1 : -1));
})();
