/* 목 데이터: 관리자사이트 계정과 역할
   1차는 권한을 하나로 둬서 모든 계정이 관리자 역할이다. 아래 역할 구분은 2차 이후 기준으로 남긴다 (2026-12-15 결정)
   1차는 계정마다 관리자 표시(admin)만 더한다. 관리자 표시 계정만 무료 기간 추가, PG Key, 재결제 및 관리자만으로 둔 동작을 한다 (2026-12-17 결정)
   역할은 관리자, 서비스운영, 정산 셋이다 (2026-12-08 결정. 고객지원 부서는 따로 없고 서비스운영팀이 맡는다)
   메뉴마다 'edit'(고치기), 'view'(보기만), 없음(메뉴 안 보임) 셋 중 하나를 준다
   정산 달력, 정산 내역, 주문 에러 로그는 이번 개발 범위에서 역할을 나누지 않아 세 역할 모두 고친다 (2026-12-14 결정)
   feeAdmin: 수수료 정책을 걸고 고칠 수 있음. docs: 가입 서류를 열람할 수 있음(보기는 열람 사유를 고른 뒤) */
(function () {
  const ALL = ['stores', 'noOrders', 'applications', 'groups', 'companies', 'brands', 'agencies', 'qr', 'deliveries', 'usage', 'billing', 'fees', 'orders', 'orderErrors', 'sales', 'settleCal', 'settlements', 'notices', 'members', 'benefits', 'accounts', 'alimtalk', 'dev'];
  App.data.menuKeys = ALL;
  const perms = (edit, view) => Object.fromEntries([...edit.map((k) => [k, 'edit']), ...view.map((k) => [k, 'view'])]);
  App.data.roles = [
    { id: 'admin', name: '관리자', menus: perms(ALL, []), feeAdmin: true, docs: true },
    { id: 'ops', name: '서비스운영', menus: perms(['stores', 'noOrders', 'applications', 'groups', 'companies', 'brands', 'agencies', 'qr', 'deliveries', 'orders', 'orderErrors', 'notices', 'members', 'benefits', 'settleCal', 'settlements', 'alimtalk'], ['usage', 'billing', 'fees', 'sales']), feeAdmin: false, docs: true },
    { id: 'fin', name: '정산', menus: perms(['usage', 'billing', 'fees', 'sales', 'settleCal', 'settlements', 'orderErrors'], ['stores', 'applications', 'companies', 'brands', 'agencies', 'orders', 'notices']), feeAdmin: false, docs: true },
  ];
  App.data.accounts = [
    { id: 'u1', email: 'ops01', name: '정하늘', org: '서비스운영팀', role: 'admin', admin: true, last: '2026-12-07 09:12' },
    { id: 'u2', email: 'ops02', name: '김도윤', org: '서비스운영팀', role: 'admin', admin: true, last: '2026-12-07 08:41' },
    { id: 'u3', email: 'ops03', name: '이서영', org: '서비스운영팀', role: 'admin', last: '2026-12-06 18:20' },
    { id: 'u4', email: 'fin01', name: '박준호', org: '정산팀', role: 'admin', last: '2026-12-05 15:02' },
    { id: 'u5', email: 'ops04', name: '최유진', org: '서비스운영팀', role: 'admin', last: '2026-11-28 11:47' },
  ];
})();
