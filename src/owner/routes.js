/* 사장님사이트 주소와 화면 연결 */
(function () {
  const R = App.route;
  const O = App.owner;
  R('/login', 'login');
  R('/home', 'home');
  R('/orders', 'orders');
  R('/orders/:id', 'orderDetail');
  R('/sales', 'home'); /* 예전 주소. 매출 한눈에 보기는 홈으로 합침 */
  R('/sales/detail', 'salesDetail');
  R('/settle/calendar', 'settleCal');
  R('/settle', 'settleList');
  R('/settle/account', 'me'); /* 예전 주소. 정산 계좌는 내 정보로 옮김 */
  R('/menu', 'menu');
  R('/menu/prep', 'prep');
  R('/menu/translate', 'trans');
  R('/store', 'storeInfo');
  R('/docs', 'storeInfo'); /* 예전 주소. 서류 화면은 없앰 */
  R('/store/order', 'orderSetup');
  R('/store/entry', 'entry');
  R('/store/flow', 'flow');
  R('/store/wait', 'waitGuide');
  R('/store/call', 'staffCall');
  R('/store/settings', 'storeSettings');
  R('/store/pay', 'payMethods');
  R('/store/naver', 'naver');
  R('/store/qr', 'qr');
  R('/store/staff', 'staff');
  R('/billing', 'billing');
  R('/billing/history', 'bills');
  R('/benefit/coupon', 'coupon');
  R('/benefit/stamp', 'stamp');
  R('/benefit/membership', 'membership');
  R('/benefit/review', 'review');
  R('/notices/:id?', 'notices');
  R('/inquiry', 'notices'); /* 예전 주소. 1:1 문의는 없앰 */
  R('/me', 'me');
  App.screens.home.actions = { ...(App.screens.home.actions || {}), ...O.salesActions };
  O.resolve();
  if (O.code) O.load();
  /* 첫 주문이 있으면 '첫 주문 확인' 단계를 마친 것으로 맞춘다 */
  const s = O.store();
  if (s && O.orders && O.orders.length && s.stages[7] === 'wait') { const st = s.stages.slice(); st[7] = 'done'; O.set({ stages: st }); }
  /* 주소에 붙은 ?id= ?code= 는 로그인에만 쓰고 지운다. 새로고침하면 저장한 로그인으로 연다 */
  if (location.search) history.replaceState(null, '', location.pathname + (location.hash || '#/home'));
  App.start();
})();
