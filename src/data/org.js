/* 목 데이터: 기업, 브랜드, 그룹관, 대리점. 이름은 모두 가상의 값 */
(function () {
  const D = App.data;

  D.companies = [
    { id: 'c1', name: '한결푸드', bizNo: '214-81-30217', billing: '기업 일괄 청구' },
    { id: 'c2', name: '다온외식', bizNo: '120-86-55120', billing: '매장별 청구' },
    { id: 'c3', name: '봄날에프앤비', bizNo: '317-87-01942', billing: '매장별 청구', linkBy: '이메일' },
    { id: 'c4', name: '모아식품', bizNo: '605-81-77213', billing: '기업 일괄 청구' },
    { id: 'c5', name: '해든외식', bizNo: '449-88-00315', billing: '매장별 청구' },
    { id: 'c6', name: '청춘축제조합', bizNo: '503-82-11094', billing: '기업 일괄 청구' },
    { id: 'c7', name: '바다마켓운영위원회', bizNo: '611-82-40021', billing: '기업 일괄 청구' },
    { id: 'c0', name: '소프트먼트', bizNo: '220-88-12345', billing: '매장별 청구' },
  ];

  /* 어느 브랜드에도 속하지 않는 매장은 브랜드가 QR오더로 남는다 */
  D.brands = [
    { id: 'b1', salesRate: 0.1, name: '한결국밥', companyId: 'c1', defaultClass: '매장용' },
    { id: 'b2', salesRate: 0, name: '한결분식', companyId: 'c1', defaultClass: '매장용' },
    { id: 'b3', salesRate: 0, name: '다온카페', companyId: 'c2', defaultClass: '매장용' },
    { id: 'b4', salesRate: 0, name: '다온베이커리', companyId: 'c2', defaultClass: '매장용' },
    { id: 'b5', salesRate: 0.15, name: '봄날치킨', companyId: 'c3', defaultClass: '매장용' },
    { id: 'b6', salesRate: 0, name: '모아김밥', companyId: 'c4', defaultClass: '매장용' },
    { id: 'b7', salesRate: 0, name: '해든버거', companyId: 'c5', defaultClass: '매장용' },
    /* 결제 받는 곳 결제 연동 (2026-12-15 결정 88): 통합결제 결제 받는 곳으로 지정한 브랜드 및 기업만 갖는다. 모양은 매장 결제 연동과 같다 */
    { id: 'b8', salesRate: 0.1, name: '청춘야시장', companyId: 'c6', defaultClass: '행사용', talkSetId: 't4', pay: { use: 'KICC', kicc: 'KC7Y2M41B008', nice: '', bizNo: '214-86-55021', bank: '국민은행', acct: '****-**-**4410', holder: '청춘축제조합' } },
    { id: 'b9', salesRate: 0, name: '바다마켓', companyId: 'c7', defaultClass: '행사용', talkSetId: 't5' },
    { id: 'b0', salesRate: 0, name: 'QR오더', companyId: 'c0', defaultClass: '매장용' },
  ];

  /* 그룹관은 매장 동작을 바꾸지 않는다. 이름, 설명, 배너, 그룹관 매장과 노출 순서, 그룹관 전용 표시 정보만 갖는다 */
  /* payee: 통합결제 결제 받는 곳. 기본값은 그룹관의 브랜드이고 드물게 그룹관 매장 한 곳(store). company는 전에 저장한 값만 읽는다 (2026-12-16 기준서) */
  const G = (id, name, brandId, period, alimtalk, unified, desc, display, payee) => ({ id, name, brandId, period, alimtalk, unified, desc, display, banner: null, payee: payee || { type: 'brand', id: brandId } });
  D.groups = [
    G('g1', '성수 한결 푸드코트', 'b1', '상시', '기본 세트', false, '성수동 한결 매장을 한 화면에서 고를 수 있어요', '2층 푸드코트 안'),
    G('g2', '다온 판교 테라스', 'b3', '상시', '기본 세트', false, '판교 테라스 층 다온 매장 모음', '테라스 B동'),
    G('g3', '2026 청춘야시장 여름', 'b8', '2026-07-01 ~ 2026-08-31', '행사 세트', false, '여름 야시장 부스를 한 번에 주문해요', '주문 뒤 부스 번호로 받아 가세요', { type: 'brand', id: 'b8' }),
    G('g4', '2026 청춘야시장 겨울', 'b8', '2026-11-20 ~ 2027-01-31', '행사 세트', true, '겨울 야시장 부스 모음', '주문 뒤 부스 번호로 받아 가세요', { type: 'brand', id: 'b8' }),
    G('g5', '바다마켓 주말장', 'b9', '상시', '행사 세트', false, '주말마다 열리는 바다마켓', '토/일 11:00 ~ 20:00'),
    G('g6', '모아김밥 역사점 묶음', 'b6', '상시', '기본 세트', false, '역사 안 모아김밥 매장', ''),
  ];
  /* 관리자사이트에서 바꾼 통합결제 상태 및 결제 받는 곳. 매장, 주문, 정산 목 데이터보다 먼저 읽어 세 사이트가 같은 값을 쓴다 (2026-12-16) */
  try { const a = JSON.parse(localStorage.getItem('qro.adminSync') || '{}'); Object.entries(a.groups || {}).forEach(([id, v]) => { const g = D.groups.find((x) => x.id === id); if (g) Object.assign(g, v); }); } catch (e) { /* 저장값이 깨졌으면 목 데이터 그대로 */ }
  D.alimtalkSets = ['기본 세트', '행사 세트'];

  D.agencies = [
    { id: 'a1', name: '동남솔루션', grade: '총판', parent: null, rate: null, subRate: null, status: '활성', link: 'qrorder.ai.kr/join/DN7K2Q' },
    { id: 'a2', name: '부산오더파트너스', grade: '대리점', parent: 'a1', rate: 0.25, subRate: 0.05, status: '활성', link: null },
    { id: 'a3', name: '해운대테이블', grade: '딜러', parent: 'a2', rate: null, subRate: null, status: '활성', link: null },
    { id: 'a4', name: '수도권매장지원', grade: '총판', parent: null, rate: null, subRate: null, status: '활성', link: 'qrorder.ai.kr/join/SD4M8P' },
    { id: 'a5', name: '성수오더랩', grade: '대리점', parent: 'a4', rate: null, subRate: null, status: '활성', link: null },
    { id: 'a6', name: '판교스마트주문', grade: '대리점', parent: 'a4', rate: null, subRate: null, status: '중지', link: null },
    { id: 'a7', name: '중부포스넷', grade: '대리점', parent: null, rate: null, subRate: null, status: '활성', link: null },
    { id: 'a8', name: '대전테이블오더', grade: '딜러', parent: 'a7', rate: null, subRate: null, status: '활성', link: null },
  ];

  App.brand = (id) => D.brands.find((b) => b.id === id);
  App.company = (id) => D.companies.find((c) => c.id === id);
  App.agency = (id) => D.agencies.find((a) => a.id === id);
  App.group = (id) => D.groups.find((g) => g.id === id);
  /* 통합결제 결제 받는 곳 (2026-12-15 결정 88)
     그룹관 매장, 브랜드, 기업 중 한 곳. 통합결제 주문은 결제 받는 곳의 PG Key로 결제하고 결제 받는 곳이 정산을 받는다
     그룹관 매장이면 그 매장의 결제 연동 및 정산 계좌를, 브랜드 및 기업이면 그곳에 넣은 결제 연동 및 정산 계좌(pay)를 쓴다 */
  App.PAYEE_KIND = { store: '그룹관 매장', brand: '브랜드', company: '기업' };
  const keyDone = (k) => !!(k && String(k[k.use === 'NICE' ? 'nice' : 'kicc'] || '').trim());
  App.payeeOf = (g) => {
    const p = g && (g.payee || { type: 'brand', id: g.brandId });
    if (!p || !p.id) return null;
    if (p.type === 'store') {
      const s = App.storeBy(p.id);
      if (!s || !(s.groupIds || []).includes(g.id)) return null;
      const k = App.pgOf(s);
      return { type: 'store', id: s.code, ent: s, store: s, name: s.name, kind: '매장', keys: k, pgDone: keyDone(k), accDone: App.settleAccDone(s), bizNo: s.bizNo, href: `#/stores/${s.code}/fee` };
    }
    const ent = p.type === 'brand' ? App.brand(p.id) : App.company(p.id);
    if (!ent) return null;
    /* 기업이 결제 받는 곳이면 PG 가맹 사업자는 그 기업이다. 사업자등록번호는 기업 정보의 값을 쓴다 */
    const k = ent.pay ? { ...ent.pay, bizNo: p.type === 'company' ? ent.bizNo : ent.pay.bizNo } : null;
    return { type: p.type, id: ent.id, ent, store: null, name: ent.name, kind: p.type === 'brand' ? '브랜드' : '기업', keys: k, pgDone: keyDone(k), accDone: !!(k && k.acct), bizNo: k ? k.bizNo : ent.bizNo || '', acct: k ? `${k.bank} ${k.acct} (${k.holder})` : '', href: p.type === 'brand' ? '#/brands' : '#/companies' };
  };
  /* 이 브랜드 및 기업을 결제 받는 곳으로 지정한 그룹관 */
  App.payeeGroups = (type, id) => D.groups.filter((g) => g.payee && g.payee.type === type && g.payee.id === id);
  /* 결제 받는 곳이 이용 중인지 (2026-12-16 결정 89): 매장은 해지, 해지 예약, 사용 중지(브랜드 및 기업 단위 포함)가 아니어야 하고, 브랜드 및 기업은 사용 중지가 아니어야 한다 */
  App.payeeStop = (u) => {
    if (!u) return null;
    if (u.type === 'store') return u.store.serviceStatus === '해지' || u.store.serviceStatus === '해지 예약' ? u.store.serviceStatus : App.stopOf(u.store) ? '사용 중지' : null;
    const co = u.type === 'brand' ? App.company(u.ent.companyId) : u.ent;
    return u.ent.stopped || (co && co.stopped) ? '사용 중지' : null;
  };
  /* 해지 및 사용 중지 전에 확인한다: 통합결제가 켜진 그룹관의 결제 받는 곳이 들어 있으면 그 그룹관을 돌려준다. 먼저 통합결제를 꺼야 한다 (결정 89) */
  App.unifiedPayeeHit = ({ stores = [], brands = [], companies = [] }) => D.groups.find((g) => {
    if (!g.unified || !g.payee) return false;
    const p = g.payee;
    if (p.type === 'store') return stores.includes(p.id);
    if (p.type === 'brand') return brands.includes(p.id);
    return companies.includes(p.id);
  });
  App.payeeLockMsg = (g) => { const u = App.payeeOf(g); const n = u ? u.name : '결제 받는 곳'; return `${App.josa(n, '이', '가')} ${g.name} 통합결제의 결제 받는 곳이라 먼저 통합결제를 꺼 주세요`; };
  /* 브랜드 기본 설정 항목: 소속 매장 매장 설정의 기본값. 관리자사이트는 보기만, 비즈사이트에서 고친다 */
  /* 손님 로그인 규칙은 관리자사이트에서만 고친다. 브랜드 기본 설정에는 두지 않는다 (2026-12-17 결정) */
  App.BRAND_CFG = [['enSms', '외국어 손님에게 영문 문자 보내기', false], ['fReq', '요청사항 칸 보여 주기', true], ['fCoupon', '쿠폰 쓰기 보여 주기', true], ['fVisit', '방문 인원 칸 보여 주기', false], ['fPhone', '휴대폰 번호 칸 보여 주기', false]];
  /* 기준서 '식별/소속': 매장, 브랜드, 그룹관, 대리점(및 기업)마다 고유 식별코드. 형식은 기준서에 없어 매장식별코드 모양을 빌린 임시값 (2026-12-11) */
  const PFX = { group: 'GR', brand: 'BR', company: 'CO', agency: 'AG' };
  const LIST = { group: () => D.groups, brand: () => D.brands, company: () => D.companies, agency: () => D.agencies };
  const seq = {};
  App.orgCode = (kind, x) => {
    if (!x.code) {
      if (!seq[kind]) seq[kind] = 10000;
      x.code = PFX[kind] + String(++seq[kind]);
    }
    return x.code;
  };
  Object.keys(LIST).forEach((k) => LIST[k]().forEach((x) => App.orgCode(k, x)));
})();
