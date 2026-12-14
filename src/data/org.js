/* 목 데이터: 기업, 브랜드, 그룹관, 대리점. 이름은 모두 가상의 값 */
(function () {
  const D = App.data;

  D.companies = [
    { id: 'c1', name: '한결푸드', bizNo: '214-81-30217', billing: '기업 일괄 청구' },
    { id: 'c2', name: '다온외식', bizNo: '120-86-55120', billing: '매장별 청구' },
    { id: 'c3', name: '봄날에프앤비', bizNo: '317-87-01942', billing: '매장별 청구' },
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
    { id: 'b8', salesRate: 0.1, name: '청춘야시장', companyId: 'c6', defaultClass: '행사용', talkSetId: 't4' },
    { id: 'b9', salesRate: 0, name: '바다마켓', companyId: 'c7', defaultClass: '행사용', talkSetId: 't5' },
    { id: 'b0', salesRate: 0, name: 'QR오더', companyId: 'c0', defaultClass: '매장용' },
  ];

  /* 그룹관은 매장 동작을 바꾸지 않는다. 이름, 설명, 배너, 그룹관 매장과 노출 순서, 그룹관 전용 표시 정보만 갖는다 */
  const G = (id, name, brandId, period, alimtalk, unified, desc, display) => ({ id, name, brandId, period, alimtalk, unified, desc, display, banner: null });
  D.groups = [
    G('g1', '성수 한결 푸드코트', 'b1', '상시', '기본 세트', false, '성수동 한결 매장을 한 화면에서 고를 수 있어요', '2층 푸드코트 안'),
    G('g2', '다온 판교 테라스', 'b3', '상시', '기본 세트', false, '판교 테라스 층 다온 매장 모음', '테라스 B동'),
    G('g3', '2026 청춘야시장 여름', 'b8', '2026-07-01 ~ 2026-08-31', '행사 세트', true, '여름 야시장 부스를 한 번에 주문해요', '주문 뒤 부스 번호로 받아 가세요'),
    G('g4', '2026 청춘야시장 겨울', 'b8', '2026-12-12 ~ 2027-01-31', '행사 세트', true, '겨울 야시장 부스 모음', '주문 뒤 부스 번호로 받아 가세요'),
    G('g5', '바다마켓 주말장', 'b9', '상시', '행사 세트', false, '주말마다 열리는 바다마켓', '토/일 11:00 ~ 20:00'),
    G('g6', '모아김밥 역사점 묶음', 'b6', '상시', '기본 세트', false, '역사 안 모아김밥 매장', ''),
  ];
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
  /* 브랜드 기본 설정 항목: 소속 매장 매장 설정의 기본값. 관리자사이트는 보기만, 비즈사이트에서 고친다 */
  App.BRAND_CFG = [['guest', '회원 가입 없이 주문하기', false], ['enSms', '외국어 손님에게 영문 문자 보내기', false], ['fReq', '요청사항 칸 보여 주기', true], ['fCoupon', '쿠폰 쓰기 보여 주기', true], ['fVisit', '방문 인원 칸 보여 주기', false], ['fPhone', '휴대폰 번호 칸 보여 주기', false]];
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
