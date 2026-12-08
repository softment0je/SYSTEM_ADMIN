/* 목 데이터: QR카드와 배송
   QR카드는 미리 만들어 재고로 두고, 승인된 매장에 배정한 뒤 테이블이나 매장에 연결한다.
   매장에 연결한 QR은 한 종류이고 운영 형태에 따라 이름만 다르다 (포장 QR, 픽업 QR, 비주문형 QR) */
(function () {
  const D = App.data;
  const r = App.rng(4242);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  let seq = 1;
  const code = () => 'QC' + String(seq++).padStart(6, '0');
  App.storeQrName = (opForm) => ({ 포장하기: '포장 QR', 픽업: '픽업 QR', 비주문형: '비주문형 QR' }[opForm] || null);

  D.qrs = [];
  const stores = [...D.stores].sort((a, b) => (a.code < b.code ? -1 : 1));
  stores.forEach((s) => {
    if (s.qrShip === '배송완료') {
      const assigned = App.addDays(s.installDate, -int(3, 8));
      const tables = s.opForm === '먹고가기' ? int(2, 6) : 0;
      for (let i = 1; i <= tables; i++) D.qrs.push({ code: code(), status: '연결됨', store: s.code, target: `테이블 ${i}`, kind: '테이블 QR', assignedAt: assigned });
      const sq = App.storeQrName(s.opForm);
      if (sq) D.qrs.push({ code: code(), status: '연결됨', store: s.code, target: '매장', kind: sq, assignedAt: assigned });
      if (r() < 0.15) D.qrs.push({ code: code(), status: '배정만 됨', store: s.code, target: null, kind: null, assignedAt: assigned });
    } else if (s.qrShip) {
      const n = int(2, 4);
      for (let i = 0; i < n; i++) D.qrs.push({ code: code(), status: '배정만 됨', store: s.code, target: null, kind: null, assignedAt: App.addDays(App.TODAY, -int(1, 6)) });
    }
  });
  for (let i = 0; i < 60; i++) D.qrs.push({ code: code(), status: '재고', store: null, target: null, kind: null, assignedAt: null });
  D.qrs.reverse();
  App.newQrCode = code;

  /* 배송: 배정된 QR카드를 매장으로 보낸다. 삭제는 배송준비 상태에서만 */
  const COURIERS = ['CJ대한통운', '롯데택배', '한진택배', '우체국택배'];
  D.couriers = COURIERS;
  D.deliveries = [];
  let dseq = 1;
  D.stores.filter((s) => s.qrShip).forEach((s) => {
    const done = s.qrShip === '배송완료';
    const ship = done ? App.addDays(s.installDate, -int(2, 5)) : App.addDays(App.TODAY, s.qrShip === '배송준비' ? int(0, 3) : -int(1, 2));
    if (done && App.diffDays(s.installDate, App.TODAY) > 120 && r() < 0.7) return;
    D.deliveries.push({
      id: 'D' + String(dseq++).padStart(5, '0'), store: s.code, courier: pick(COURIERS),
      invoice: s.qrShip === '배송준비' ? '' : String(int(100000, 999999)) + String(int(100000, 999999)),
      shipDate: ship, address: s.address, status: s.qrShip, createdAt: App.addDays(ship, -1),
    });
  });
  D.deliveries.sort((a, b) => (a.shipDate < b.shipDate ? 1 : -1));
  App.nextDeliveryId = () => 'D' + String(dseq++).padStart(5, '0');
})();
