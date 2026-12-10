/* 목 데이터: 관리자사이트 계정과 역할
   역할은 관리자, 서비스운영, 정산 셋이다 (2026-12-08 결정. 고객지원 부서는 따로 없고 서비스운영팀이 맡는다)
   메뉴마다 'edit'(고치기), 'view'(보기만), 없음(메뉴 안 보임) 셋 중 하나를 준다
   feeAdmin: 수수료 정책을 걸고 고칠 수 있음. docs: 가입 서류를 열람할 수 있음(보기는 열람 사유를 고른 뒤) */
(function () {
  const ALL = ['stores', 'applications', 'groups', 'companies', 'brands', 'agencies', 'qr', 'deliveries', 'usage', 'billing', 'fees', 'orders', 'orderErrors', 'sales', 'settleCal', 'settlements', 'notices', 'inquiries', 'members', 'benefits', 'accounts', 'dev'];
  App.data.menuKeys = ALL;
  const perms = (edit, view) => Object.fromEntries([...edit.map((k) => [k, 'edit']), ...view.map((k) => [k, 'view'])]);
  App.data.roles = [
    { id: 'admin', name: '관리자', menus: perms(ALL, []), feeAdmin: true, docs: true },
    { id: 'ops', name: '서비스운영', menus: perms(['stores', 'applications', 'groups', 'companies', 'brands', 'agencies', 'qr', 'deliveries', 'orders', 'orderErrors', 'notices', 'inquiries', 'members', 'benefits'], ['usage', 'billing', 'fees', 'sales', 'settleCal', 'settlements']), feeAdmin: false, docs: true },
    { id: 'fin', name: '정산', menus: perms(['usage', 'billing', 'fees', 'sales', 'settleCal', 'settlements'], ['stores', 'applications', 'companies', 'brands', 'agencies', 'orders', 'orderErrors', 'notices', 'inquiries']), feeAdmin: false, docs: true },
  ];
  App.data.accounts = [
    { id: 'u1', email: 'ops01', name: '정하늘', org: '서비스운영팀', role: 'admin', last: '2026-12-07 09:12' },
    { id: 'u2', email: 'ops02', name: '김도윤', org: '서비스운영팀', role: 'ops', last: '2026-12-07 08:41' },
    { id: 'u3', email: 'ops03', name: '이서영', org: '서비스운영팀', role: 'ops', last: '2026-12-06 18:20' },
    { id: 'u4', email: 'fin01', name: '박준호', org: '정산팀', role: 'fin', last: '2026-12-05 15:02' },
    { id: 'u5', email: 'ops04', name: '최유진', org: '서비스운영팀', role: 'ops', last: '2026-11-28 11:47' },
  ];
})();
