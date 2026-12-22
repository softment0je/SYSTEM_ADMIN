/* 목 데이터: 관리자사이트 계정
   관리자사이트는 권한을 하나로 두고 계정마다 관리자 표시(admin)만 더한다 (2026-12-15, 2026-12-17 결정)
   관리자 표시 계정만 무료 이용 기간, PG Key, 재결제 및 관리자만으로 둔 동작을 한다
   menus는 화면 권한 판단에 쓰는 내부 값이고, 모든 계정이 같은 권한 하나를 쓴다 */
(function () {
  const ALL = ['stores', 'noOrders', 'applications', 'groups', 'companies', 'brands', 'agencies', 'qr', 'deliveries', 'usage', 'billing', 'fees', 'orders', 'orderErrors', 'sales', 'settleCal', 'settlements', 'notices', 'members', 'benefits', 'accounts', 'alimtalk', 'dev'];
  App.data.menuKeys = ALL;
  const perms = (edit, view) => Object.fromEntries([...edit.map((k) => [k, 'edit']), ...view.map((k) => [k, 'view'])]);
  App.data.roles = [
    { id: 'admin', name: '관리자사이트 계정', menus: perms(ALL, []), feeAdmin: true, docs: true },
  ];
  App.data.accounts = [
    { id: 'u1', email: 'ops01', name: '정하늘', org: '서비스운영팀', role: 'admin', admin: true, last: '2026-12-07 09:12' },
    { id: 'u2', email: 'ops02', name: '김도윤', org: '서비스운영팀', role: 'admin', admin: true, last: '2026-12-07 08:41' },
    { id: 'u3', email: 'ops03', name: '이서영', org: '서비스운영팀', role: 'admin', last: '2026-12-06 18:20' },
    { id: 'u4', email: 'fin01', name: '박준호', org: '정산팀', role: 'admin', last: '2026-12-05 15:02' },
    { id: 'u5', email: 'ops04', name: '최유진', org: '서비스운영팀', role: 'admin', last: '2026-11-28 11:47' },
  ];
})();
