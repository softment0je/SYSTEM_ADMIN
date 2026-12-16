/* 목 데이터: 운영매장 약 140곳. 시드가 고정이라 새로고침해도 같은 데이터가 나온다 */
(function () {
  const D = App.data;
  const r = App.rng(20261207);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const weighted = (pairs) => {
    let x = r() * pairs.reduce((s, p) => s + p[1], 0);
    for (const [v, w] of pairs) { x -= w; if (x < 0) return v; }
    return pairs[0][0];
  };
  D.util = { pick, int, weighted, r };

  const surnames = '김이박최정강조윤장임한오서신권황안송류홍'.split('');
  const given = ['민준', '서연', '도윤', '하은', '지호', '수빈', '예준', '지우', '현우', '유진', '태윤', '서영', '준호', '은지', '성민', '다은', '재원', '하린', '동현', '미경', '영수', '정희'];
  const person = () => pick(surnames) + pick(given);
  const bizNo = () => `${int(101, 899)}-${int(10, 99)}-${int(10000, 99999)}`;
  const phone = () => `010-${int(2000, 9999)}-${int(1000, 9999)}`;

  const BR = [['강남', '서울 강남구 테헤란로'], ['역삼', '서울 강남구 역삼로'], ['성수', '서울 성동구 성수이로'], ['합정', '서울 마포구 양화로'], ['연남', '서울 마포구 동교로'], ['판교', '경기 성남시 분당구 판교역로'], ['분당', '경기 성남시 분당구 정자일로'], ['수원', '경기 수원시 팔달구 효원로'], ['인천', '인천 남동구 인하로'], ['부평', '인천 부평구 부평대로'], ['일산', '경기 고양시 일산동구 중앙로'], ['대전', '대전 서구 둔산로'], ['청주', '충북 청주시 흥덕구 대농로'], ['전주', '전북 전주시 완산구 효자로'], ['광주', '광주 서구 상무중앙로'], ['대구', '대구 중구 동성로'], ['부산', '부산 부산진구 중앙대로'], ['해운대', '부산 해운대구 해운대로'], ['서면', '부산 부산진구 서면로'], ['울산', '울산 남구 삼산로'], ['창원', '경남 창원시 성산구 중앙대로'], ['제주', '제주 제주시 신대로'], ['춘천', '강원 춘천시 중앙로'], ['천안', '충남 천안시 동남구 만남로'], ['송도', '인천 연수구 컨벤시아대로'], ['잠실', '서울 송파구 올림픽로'], ['건대', '서울 광진구 아차산로'], ['홍대', '서울 마포구 와우산로'], ['신촌', '서울 서대문구 신촌로'], ['노원', '서울 노원구 동일로'], ['목동', '서울 양천구 목동동로'], ['여의도', '서울 영등포구 국제금융로'], ['용산', '서울 용산구 한강대로'], ['종로', '서울 종로구 종로'], ['을지로', '서울 중구 을지로'], ['명동', '서울 중구 명동길']];
  const COUNTS = { b1: 18, b2: 10, b3: 16, b4: 8, b5: 14, b6: 12, b7: 10, b8: 12, b9: 8, b0: 30 };
  const INDEP = ['골목국수', '정담식당', '온기분식', '하루커피', '소담한상', '맛나김밥', '달빛포차', '마루베이글', '숲속카페', '청년닭갈비', '바른덮밥', '오늘의초밥', '두부마을', '소금빵공방', '라멘하루', '동네피자', '명가순대', '새벽커피', '진미반점', '푸른샐러드', '고향칼국수', '한입만두', '밀당면옥', '초록떡집', '어반버거', '작은부엌', '미소돈까스', '토담쌈밥', '별빛와플', '도란도란'];
  const BOOTH8 = ['닭꼬치', '떡볶이', '수제맥주', '츄러스', '타코야끼', '육전', '회오리감자', '컵과일', '막걸리', '어묵', '찹쌀도넛', '식혜'];
  const BOOTH9 = ['해물파전', '조개구이', '오징어순대', '대게라면', '꽃게튀김', '멍게비빔밥', '전복죽', '물회'];
  /* 요금제 (2026-12-08 결정): 베이직 19,500원, 프리미엄 39,500원, 캐치 연동형 24,000원, 브랜드 연동형 24,500원(캐치 외 브랜드 연동)
     매장에는 가입 때 금액을 복사해 둔다. 요금제 금액이 바뀌어도 기존 매장은 그대로다 */
  const PLANS = [
    { id: 'pl1', name: '베이직', price: 19500, from: '2025-01-01', pending: null },
    { id: 'pl2', name: '프리미엄', price: 39500, from: '2025-01-01', pending: null },
    { id: 'pl3', name: '캐치 연동형', price: 24000, from: '2025-06-01', pending: null },
    { id: 'pl4', name: '브랜드 연동형', price: 24500, from: '2025-06-01', pending: null },
  ];
  D.plans = PLANS;
  const METHODS = ['법인카드 ****4821', '개인카드 ****1093', '개인카드 ****7710', '법인카드 ****3358', '개인카드 ****2210'];

  function makeStore(name, b, i) {
    const [, addr] = BR[(i * 7 + b.id.charCodeAt(1)) % BR.length];
    const cls = b.defaultClass;
    const billingType = cls === '행사용'
      ? weighted([['수수료형', 5], ['단기 계약', 5]])
      : weighted([['구독형', 86], ['무상', 7], ['수수료형', 7]]);
    const opForm = cls === '행사용'
      ? weighted([['포장하기', 3], ['픽업', 7]])
      : weighted([['먹고가기', 70], ['포장하기', 14], ['픽업', 10], ['비주문형', 6]]);
    const payTiming = opForm === '비주문형' ? null : opForm === '먹고가기' ? weighted([['나중에 결제', 6], ['주문할 때 결제', 4]]) : '주문할 때 결제';

    /* 운영 단계: done 완료, wait 아직, na 해당 없음. 자리 2(서비스 선택)는 단계에서 뺐다 (2026-12-15) */
    const stages = Array(8).fill('wait');
    stages[2] = 'na';
    if (billingType !== '구독형') stages[4] = 'na';
    if (opForm === '비주문형') { stages[5] = 'na'; stages[7] = 'na'; }
    /* 선불을 신청하지 않은 후불 매장의 선불 결제 신청 단계는 해당 없음. 진행률에 넣지 않는다 (2026-12-16 A16) */
    if (payTiming === '나중에 결제') stages[5] = 'na';
    const applicable = stages.map((s, k) => k).filter((k) => stages[k] !== 'na');
    const progress = r() < 0.74 ? applicable.length : int(1, applicable.length - 1);
    applicable.slice(0, progress).forEach((k) => { stages[k] = 'done'; });

    const installed = stages[6] === 'done';
    let installDate = null;
    if (installed) installDate = stages[7] === 'wait' ? App.addDays(App.TODAY, -int(1, 45)) : App.addDays('2025-02-03', int(0, 640));
    /* 해지 여부와 영업 상태는 따로 본다. 영업 상태는 사장님이 그날 거는 개점/영업 시간 중 잠시 주문을 받지 않음/마감 표시다 (2026-12-08) */
    const life = installed ? weighted([['이용', 86], ['쉼', 6], ['해지', 8]]) : '이용';
    const churned = life === '해지';
    const bizStatus = churned ? '영업종료' : life === '쉼' ? '일시중지' : '영업중';

    let payStatus = '-';
    if (billingType === '구독형' && installed) {
      if (churned) payStatus = '-';
      else if (App.TODAY < App.addMonths(installDate, 1)) payStatus = '무료 기간';
      else {
        /* 기업 일괄 청구 매장은 카드 결제가 아니라 본사가 세금계산서로 낸다. 매장 단위 결제 실패가 생기지 않는다 (2026-12-15) */
        const fail = r() < 0.09;
        payStatus = fail && App.company(b.companyId).billing !== '기업 일괄 청구' ? '결제 실패' : '정상';
      }
    }

    const tier = weighted([['영세', 40], ['중소1', 20], ['중소2', 15], ['중소3', 10], ['일반', 15]]);
    const attr = weighted([['agency', 45], ['brand', b.id === 'b0' ? 0 : 20], ['direct', 35]]);
    const agency = attr === 'agency' ? pick(D.agencies) : null;
    const brandName = b.name;

    return {
      code: '', name, signName: b.id === 'b0' || cls === '행사용' ? name : brandName, bizNo: bizNo(),
      brandId: b.id, groupIds: [], cls, billingType, opForm, payTiming, stages, installDate, bizStatus, churned, payStatus,
      plan: billingType === '구독형' ? { ...weighted([[PLANS[0], 45], [PLANS[1], 25], [PLANS[2], 15], [PLANS[3], 15]]) } : null,
      /* 이용료 결제수단 등록 단계를 마친 매장만 카드가 있다 */
      payMethod: billingType === '구독형' ? [pick(METHODS)].map((m) => (stages[4] === 'done' ? m : '결제수단 등록 전'))[0] : null,
      tier, policyId: null, overrides: {}, feePending: null,
      salesAttr: agency ? { type: 'agency', id: agency.id } : attr === 'brand' ? { type: 'brand', id: b.id } : { type: 'direct' },
      manageOrg: agency && r() < 0.5 ? agency.name : '서비스운영팀',
      owner: person(), phone: phone(),
      contactHours: pick(['09:00 ~ 18:00', '10:00 ~ 21:00', '11:00 ~ 22:00', '17:00 ~ 02:00']),
      address: `${addr} ${int(1, 320)} 1층`,
      pos: weighted([['사용 안 함', 7], ['사용', 3]]),
    };
  }

  const list = [];
  for (const b of D.brands) {
    for (let i = 0; i < COUNTS[b.id]; i++) {
      const name = b.id === 'b0' ? INDEP[i]
        : b.id === 'b8' ? `청춘야시장 ${i + 1}번 ${BOOTH8[i]}`
          : b.id === 'b9' ? `바다마켓 ${BOOTH9[i]}`
            : `${b.name} ${BR[(i * 7 + b.id.charCodeAt(1)) % BR.length][0]}점`;
      list.push(makeStore(name, b, i));
    }
  }
  /* 매장식별코드는 승인 순서대로 매겨진 것처럼 섞어서 부여 */
  for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
  list.forEach((s, i) => { s.code = 'QR' + (10001 + i); });

  /* 전환 매장 (결정 51): 캐치/당근에서 옮겨 온 매장 및 남산203. 2026-12-31까지 무료 기간(사유: 전환), 2027-01-01 첫 결제, 2027-01-31까지 결제 유예.
     이용료 상태는 '무료 기간'으로 보여 준다 (2026-12-16 A4)
     기존 목 데이터가 바뀌지 않게 난수를 쓰지 않고 따로 만든다 */
  const CONV = [
    ['캐치', '파스타공방 신사점', 2, '먹고가기', '나중에 결제', '법인카드 ****5102', '서울 강남구 도산대로 112 1층'],
    ['캐치', '한우명가 청담점', 2, '먹고가기', '나중에 결제', null, '서울 강남구 선릉로 801 2층'],
    ['캐치', '스시하루 서초점', 2, '먹고가기', '주문할 때 결제', '개인카드 ****6631', '서울 서초구 서초대로 54 1층'],
    ['캐치', '모던브런치 한남점', 2, '먹고가기', '나중에 결제', null, '서울 용산구 한남대로 27 1층'],
    ['당근', '동네국밥 마포점', 3, '먹고가기', '나중에 결제', '개인카드 ****2284', '서울 마포구 마포대로 33 1층'],
    ['당근', '골목치킨 상수점', 3, '포장하기', '주문할 때 결제', null, '서울 마포구 독막로 71 1층'],
    ['당근', '아침빵집 망원점', 0, '포장하기', '주문할 때 결제', '개인카드 ****9015', '서울 마포구 포은로 18 1층'],
    ['당근', '소반식당 연희점', 0, '먹고가기', '나중에 결제', null, '서울 서대문구 연희로 90 1층'],
    ['남산203', '남산203', 0, '포장하기', '주문할 때 결제', '법인카드 ****7740', '서울 중구 소파로 203 1층'],
  ];
  CONV.forEach(([from, name, planIx, opForm, payTiming, method, address], i) => {
    list.push({
      code: 'QR' + (10001 + list.length), name, signName: name, bizNo: `${214 + i * 3}-${81 + i}-${String(40213 + i * 1117).slice(0, 5)}`,
      brandId: 'b0', groupIds: [], cls: '매장용', billingType: '구독형', opForm, payTiming,
      stages: ['done', 'done', 'done', 'done', method ? 'done' : 'wait', 'done', 'done', 'done'],
      installDate: '2026-12-0' + (1 + (i % 5)), bizStatus: '영업중', churned: false, payStatus: '무료 기간',
      plan: { ...PLANS[planIx] }, payMethod: method || '결제수단 등록 전',
      /* signedAt: 모두싸인 이용 계약을 마친 날. 계약 전이면 카드가 있어도 결제하지 않고 계약한 날 첫 결제 (2026-12-11 결정) */
      conv: { from, label: from === '남산203' ? '신규 계약' : `${from} 전환`, firstPay: '2027-01-01', graceEnd: '2027-01-31', signedAt: [1, 4, 6].includes(i) ? null : App.addDays('2026-11-27', i) },
      tier: '영세', policyId: null, overrides: {}, feePending: null, salesAttr: { type: 'direct' }, manageOrg: '서비스운영팀',
      owner: ['김민준', '이서연', '박도윤', '최하은', '정지호', '강수빈', '조예준', '윤지우', '장현우'][i], phone: `010-${3100 + i * 211}-${5200 + i * 37}`,
      contactHours: '10:00 ~ 21:00', address, pos: planIx === 2 || planIx === 3 ? '사용' : '사용 안 함',
    });
  });

  /* 지자체 사업 매장 (2026-12-11 결정): 면제 기간을 무료 기간으로 주고 사유를 '지자체 사업'으로 남긴다
     면제 기간에는 서비스 계약서와 카드 없이 쓰고, 종료일까지 둘 다 마치면 다음 날 첫 결제. 못 마치면 결제 실패처럼 새 주문을 막는다 */
  const GOV = [
    ['키비 동성로점', '먹고가기', '주문할 때 결제', '대구 중구 동성로2길 41 1층', '정민서', 'wait'],
    ['동성로 함박식당', '먹고가기', '나중에 결제', '대구 중구 동성로 12-3 2층', '한지훈', 'done'],
    ['교동 커피집', '포장하기', '나중에 결제', '대구 중구 교동길 18 1층', '오세린', 'done'],
  ];
  GOV.forEach(([name, opForm, payTiming, address, owner, st5], i) => {
    list.push({
      code: 'QR' + (10001 + list.length), name, signName: name, bizNo: `${504 + i * 7}-${21 + i}-${String(61820 + i * 1931).slice(0, 5)}`,
      brandId: 'b0', groupIds: [], cls: '매장용', billingType: '구독형', opForm, payTiming,
      stages: ['done', 'done', 'done', 'done', 'wait', payTiming === '주문할 때 결제' ? st5 : 'na', 'done', 'done'],
      installDate: '2026-11-30', bizStatus: '영업중', churned: false, payStatus: '무료 기간',
      plan: { ...PLANS[0] }, payMethod: '결제수단 등록 전',
      /* signedAt: 서비스 계약서를 쓴 날. 키비 동성로점은 주문할 때 결제 신청(PG 계약) 진행 중 */
      gov: { label: '지자체 사업', project: '대구 중구 다국어 메뉴판 지원 사업', from: '2026-11-30', to: '2027-11-30', signedAt: null },
      tier: '영세', policyId: null, overrides: {}, feePending: null, salesAttr: { type: 'direct' }, manageOrg: '서비스운영팀',
      owner, phone: `010-${4100 + i * 173}-${6200 + i * 41}`,
      contactHours: '10:00 ~ 21:00', address, pos: '사용 안 함',
    });
  });

  /* 그룹관 매장: 그룹관의 상위 브랜드 매장 일부
     매장은 통합결제 그룹관 한 곳에만 들어간다. 통합결제 그룹관은 다른 그룹관에 없는 매장만, 다른 그룹관은 통합결제 그룹관 매장을 빼고 고른다 (2026-12-10 결정) */
  const inUnified = (s) => s.groupIds.some((id) => (D.groups.find((x) => x.id === id) || {}).unified);
  /* 통합결제 그룹관부터 매장을 고른다. 개별결제 그룹관이 먼저 가져가면 통합결제 그룹관에 넣을 매장이 모자란다 */
  [...D.groups.filter((g) => g.unified), ...D.groups.filter((g) => !g.unified)].forEach((g) => {
    const mine = list.filter((s) => s.brandId === g.brandId);
    /* 통합결제 예시 그룹관은 켜는 조건을 채운 매장만 넣는다: 해지하지 않았고 매장 결제 연동을 마친 매장 (2026-12-15) */
    const pgDone = (s) => { const k = App.pgOf(s); return !!(k && String(k[k.use === 'NICE' ? 'nice' : 'kicc'] || '').trim()); };
    /* 통합결제 예시는 주문을 받고 있는 매장(운영 단계 마침)을 먼저 넣는다 */
    const ready = (s) => (s.stages[7] === 'done' ? 0 : 1);
    const pool = g.unified ? mine.filter((s) => !s.groupIds.length && !s.churned && pgDone(s)).sort((a, b) => ready(a) - ready(b)) : mine.filter((s) => !inUnified(s));
    const n = g.unified ? Math.max(2, Math.ceil(mine.length * 0.4)) : Math.max(2, Math.ceil(mine.length * 0.6));
    pool.slice(0, n).forEach((s) => s.groupIds.push(g.id));
  });

  D.stores = list.sort((a, b) => (a.code < b.code ? 1 : -1));
  /* 사장님사이트 체험용 아이디: 영업 중인 매장 하나, 가입 직후 매장 하나. 비밀번호는 저장하지 않아 아무 값이나 통과한다 */
  const DEMO = { QR10050: 'cafe10050', QR10095: 'ramen10095' };
  D.stores.forEach((x) => { if (DEMO[x.code] && !x.loginId) x.loginId = DEMO[x.code]; });
  /* 수수료 정책 목 데이터: 브랜드 두 곳과 대리점 두 곳에 정책을 걸고, 매장 몇 곳은 행을 직접 수정해 둔다 */
  App.brand('b8').policyId = 'p1';
  App.brand('b9').policyId = 'p1';
  App.brand('b5').policyId = 'p3';
  App.agency('a4').policyId = 'p2';
  App.agency('a5').policyId = 'p2';
  D.stores.filter((s, i) => i % 23 === 7 && s.brandId === 'b5').slice(0, 1).concat(D.stores.filter((s, i) => i % 29 === 3 && s.brandId !== 'b0').slice(0, 3)).forEach((s) => {
    s.overrides = { card: { soft: 0.6 } };
    s.overrideLog = { from: '2026-10-01', reason: '배달 연동 추가 지원으로 소프트페이 매출 상향 합의', by: '정하늘' };
  });
  App.storeBy = (code) => D.stores.find((s) => s.code === code);
  App.attrName = (s) => (s.salesAttr.type === 'agency' ? App.agency(s.salesAttr.id).name : s.salesAttr.type === 'brand' ? App.brand(s.salesAttr.id).name : '소프트먼트 직영');
})();
