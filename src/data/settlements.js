/* 목 데이터: 정산 및 주문 에러 로그 (2026-12-08, 기존 시스템관리자 화면을 옮김)
   정산은 먼저 결제 매장의 승인일 x 매장 한 줄이다. 정산일은 승인일에서 영업일 3일 뒤다
   거래 금액 = PG사 수수료 합계 + PG사 입금액 = 매장 수수료 합계 + 결제대금 지급
   소프트먼트 매출 = 매장 수수료 합계 - PG사 수수료 합계. 수수료 합계는 VAT 포함이고 VAT는 합계의 11분의 1이다 */
(function () {
  const D = App.data;
  const r = App.rng(4242);
  const vat = (total) => Math.round(total / 11);
  const PG_RATE = 1.31; /* 화면 예시용 평균 원가(%) */

  D.holidayList = [
    { date: '2026-12-25', name: '성탄절' }, { date: '2027-01-01', name: '신정' },
    { date: '2027-02-06', name: '설날 연휴' }, { date: '2027-02-07', name: '설날' }, { date: '2027-02-08', name: '설날 연휴' },
    { date: '2027-02-09', name: '대체 공휴일' }, { date: '2027-03-01', name: '삼일절' },
  ];
  App.holidays = D.holidayList.map((h) => h.date);
  App.holidayName = (d) => (D.holidayList.find((h) => h.date === d) || {}).name || '';

  D.settlements = D.sales.filter((x) => App.feeOf(App.storeBy(x.store)).applies).map((x, i) => {
    const f = App.feeOf(App.storeBy(x.store));
    const pgTotal = Math.round((x.amount * PG_RATE) / 100);
    const mTotal = Math.max(pgTotal, Math.round((x.amount * f.total) / 100));
    const sTotal = mTotal - pgTotal;
    const settleOn = App.settleDate(x.date);
    return {
      id: 'ST' + String(i + 1).padStart(5, '0'), store: x.store, approvedOn: x.date, settleOn, count: x.count, amount: x.amount,
      pg: { fee: pgTotal - vat(pgTotal), vat: vat(pgTotal), total: pgTotal, deposit: x.amount - pgTotal },
      store_: { fee: mTotal - vat(mTotal), vat: vat(mTotal), total: mTotal, payout: x.amount - mTotal },
      soft: { fee: sTotal - vat(sTotal), vat: vat(sTotal), total: sTotal },
      status: settleOn <= App.addDays(App.TODAY, -3) || (settleOn <= App.TODAY && r() < 0.6) ? '정산 완료' : '정산 대기',
      retried: null,
    };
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
