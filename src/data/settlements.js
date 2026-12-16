/* 목 데이터: 정산 및 주문 에러 로그 (2026-12-08, 기존 시스템관리자 화면을 옮김)
   정산은 주문할 때 결제 매장의 결제일자 x 매장 한 줄이다. 정산일은 결제일자에서 영업일 3일 뒤다
   거래 금액 = PG사 수수료 합계 + PG사 입금액 = 매장 수수료 합계 + 결제대금 지급
   수수료율은 VAT 별도다. 수수료 = 거래 금액 x 수수료율(원 미만 버림), VAT = 수수료의 10%(원 미만 버림), 합계 = 수수료 + VAT
   PG사 수수료율은 매장에 걸린 국내카드 1차 원가, 매장 수수료율은 그 매장의 총 수수료율이다
   소프트먼트 매출 = 매장 수수료 - PG사 수수료 (수수료, VAT, 합계 각각) */
(function () {
  const D = App.data;
  const r = App.rng(4242);
  const feeOn = (amount, rate) => { const fee = Math.floor((amount * rate) / 100); const vat = Math.floor(fee / 10); return { fee, vat, total: fee + vat }; };

  D.holidayList = [
    { date: '2026-12-25', name: '성탄절' }, { date: '2027-01-01', name: '신정' },
    { date: '2027-02-06', name: '설날 연휴' }, { date: '2027-02-07', name: '설날' }, { date: '2027-02-08', name: '설날 연휴' },
    { date: '2027-02-09', name: '대체 공휴일' }, { date: '2027-03-01', name: '삼일절' },
  ];
  App.holidays = D.holidayList.map((h) => h.date);
  App.holidayName = (d) => (D.holidayList.find((h) => h.date === d) || {}).name || '';

  /* 정산은 주문할 때 결제 매출만 만든다. 나중에 결제 매출은 빼고, PG 연결이 없는 매장은 정산 내역이 없다 (2026-12-11 결정) */
  const one = (x) => {
    const f = App.feeOf(App.storeBy(x.store));
    const amt = x.prepaid;
    const pg = feeOn(amt, f.pg);
    const m = feeOn(amt, Math.max(f.pg, f.total));
    return {
      store: x.store, paidOn: x.date, count: x.count, amount: amt,
      pgRate: f.pg, mRate: Math.max(f.pg, f.total),
      pg: { ...pg, deposit: amt - pg.total },
      store_: { ...m, payout: amt - m.total },
      soft: { fee: m.fee - pg.fee, vat: m.vat - pg.vat, total: m.total - pg.total },
    };
  };
  /* 통합결제 그룹관 매장의 주문은 결제 받는 곳 한 곳이 받는다. 결제일자마다 결제 받는 곳 한 줄로 합치고, 매장별 금액은 parts에 참고로 남긴다 (2026-12-15 결정 88)
     수수료는 매장마다 그 매장 수수료율로 계산해 더한다 */
  const ugOf = (code) => { const s = App.storeBy(code); return D.groups.find((g) => g.unified && s.groupIds.includes(g.id)); };
  const merged = {};
  const rows = [];
  D.sales.filter((x) => x.settle != null).forEach((x) => {
    const o = one(x);
    const g = ugOf(x.store);
    if (!g) { rows.push(o); return; }
    const k = g.id + x.date;
    const add = (a, b) => ({ fee: a.fee + b.fee, vat: a.vat + b.vat, total: a.total + b.total });
    const m = merged[k];
    if (!m) { merged[k] = { ...o, store: null, group: g.id, payee: { ...(g.payee || { type: 'brand', id: g.brandId }) }, parts: [o] }; rows.push(merged[k]); return; }
    m.count += o.count; m.amount += o.amount; m.parts.push(o);
    m.pg = { ...add(m.pg, o.pg), deposit: m.pg.deposit + o.pg.deposit };
    m.store_ = { ...add(m.store_, o.store_), payout: m.store_.payout + o.store_.payout };
    m.soft = add(m.soft, o.soft);
  });
  D.settlements = rows.map((o, i) => {
    const settleOn = App.settleDate(o.paidOn);
    return { id: 'ST' + String(i + 1).padStart(5, '0'), ...o, settleOn, status: settleOn <= App.addDays(App.TODAY, -3) || (settleOn <= App.TODAY && r() < 0.6) ? '정산 완료' : '정산 대기', retried: null };
  });

  /* 주문 에러 로그: 주문 저장이나 결제 연동 중 실패한 건. 원문(JSON)을 그대로 남긴다 */
  const ERRORS = ['PG 승인 응답 시간 초과', '결제 금액 불일치', '주문접수앱 전송 실패', '품절 메뉴 주문', '중복 주문번호'];
  const pad = (n) => String(n).padStart(2, '0');
  const pick = (a) => a[Math.floor(r() * a.length)];
  D.orderErrors = D.orders.filter(() => r() < 0.012).slice(0, 14).map((o, i) => {
    const s = App.storeBy(o.store);
    const msg = pick(ERRORS);
    const at = `${o.at}:${pad(Math.floor(r() * 60))}`;
    const no = `T-${o.at.replace(/\D/g, '')}${String(800000 + i * 37).padStart(6, '0')}`;
    const group = s.groupIds && s.groupIds.length ? s.groupIds[0] : null;
    const raw = {
      order: { orderNo: no, storeCode: s.code, storeName: s.name, groupId: group, method: o.method, payTiming: o.timing, price: o.amount, payStatus: msg.startsWith('PG') ? 0 : 1 },
      error: { message: msg, code: 'E' + (100 + ERRORS.indexOf(msg)), at },
    };
    return { no, store: s.code, group, msg, at, raw: JSON.stringify(raw, null, 2) };
  }).sort((a, b) => (a.at < b.at ? 1 : -1));
})();
