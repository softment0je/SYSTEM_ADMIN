/* 목 데이터: 결제 수수료
   수수료 정책(2026-12-08 결정)
   결제수단마다 PG사를 따로 붙인다. 같은 국내카드라도 정책에 따라 KICC나 나이스페이먼츠로 나눈다
   정책 행 = 결제수단, PG사, 소프트페이 매출. 1차 원가는 PG사 원가표에서 따라온다(매출구간별 또는 정률)
   어느 정책을 쓰는지는 브랜드 > 매장 > 기본 정책 순서로 정한다. 브랜드 값은 매장에 그대로 따라간다
   대리점에는 정책을 걸지 않는다. 대리점 몫은 대리점 지급률로만 더한다 (2026-12-16 결정)
   특정 매장만 다르게 받으려면 매장에서 행을 직접 수정한다(관리자 표시 계정, 사유, 적용 시작 결제일자)
   원가표는 이 사이트가 단일 기준이다. 처음 값은 노션에서 옮겼고 PG 담당 확인 전이다 */
(function () {
  const D = App.data;
  D.tiers = ['영세', '중소1', '중소2', '중소3', '일반'];
  D.feeTiers = D.tiers.map((tier) => ({ tier }));

  /* 간편결제는 카드와 머니를 나눈다. 원가가 카드는 매출구간별, 머니는 정률로 다르다 (2026-12-08 결정) */
  D.payMethods = [
    { key: 'card', name: '국내카드', group: '국내' },
    { key: 'naver_c', name: '네이버페이(카드)', group: '국내 간편결제' },
    { key: 'naver_m', name: '네이버페이(머니)', group: '국내 간편결제' },
    { key: 'kakao_c', name: '카카오페이(카드)', group: '국내 간편결제' },
    { key: 'kakao_m', name: '카카오페이(머니)', group: '국내 간편결제' },
    { key: 'toss_c', name: '토스페이(카드)', group: '국내 간편결제' },
    { key: 'toss_m', name: '토스페이(머니)', group: '국내 간편결제' },
    { key: 'payco_c', name: '페이코(카드)', group: '국내 간편결제' },
    { key: 'payco_m', name: '페이코(머니)', group: '국내 간편결제' },
    { key: 'apple', name: '애플페이', group: '국내 간편결제' },
    { key: 'samsung', name: '삼성페이', group: '국내 간편결제' },
    { key: 'phone', name: '휴대폰', group: '국내' },
    { key: 'intlcard', name: '해외카드', group: '해외' },
    { key: 'alipay', name: '알리페이', group: '해외 간편결제' },
    { key: 'alipayplus', name: '알리페이플러스', group: '해외 간편결제' },
    { key: 'wechat', name: '위챗페이', group: '해외 간편결제' },
    { key: 'line', name: '라인페이', group: '해외 간편결제' },
    { key: 'grab', name: '그랩페이', group: '해외 간편결제' },
    { key: 'paypay', name: '페이페이', group: '해외 간편결제' },
    { key: 'shopee', name: '쇼피페이', group: '해외 간편결제' },
    { key: 'paypal', name: '페이팔', group: '해외 간편결제' },
  ];
  App.method = (k) => D.payMethods.find((m) => m.key === k);

  /* 손님 결제 화면의 결제수단 선택 항목 10가지. 사장님사이트는 이 이름으로 보여 준다 (2026-12-11)
     fee는 수수료를 따라오는 위 결제수단 키다. 간편결제는 카드와 머니 수수료가 따로 있다. soon은 아직 받을 수 없는 항목 */
  D.checkoutMethods = [
    { key: 'card', name: '신용/체크카드', group: '국내', fee: ['card'] },
    { key: 'cardnum', name: '카드번호 입력', group: '국내', fee: ['card'] },
    { key: 'naver', name: '네이버페이', group: '국내', fee: ['naver_c', 'naver_m'] },
    { key: 'kakao', name: '카카오페이', group: '국내', fee: ['kakao_c', 'kakao_m'] },
    { key: 'toss', name: '토스페이', group: '국내', fee: ['toss_c', 'toss_m'] },
    { key: 'intlcard', name: '해외카드', group: '해외', fee: ['intlcard'] },
    { key: 'alipay', name: '알리페이', group: '해외', fee: ['alipay'], soon: true },
    { key: 'wechat', name: '위챗페이', group: '해외', fee: ['wechat'], soon: true },
    { key: 'paypal', name: '페이팔', group: '해외', fee: ['paypal'] },
    { key: 'phone', name: '휴대폰결제', group: '국내', fee: ['phone'], soon: true },
  ];
  App.checkout = (k) => D.checkoutMethods.find((m) => m.key === k);
  App.checkoutName = (m) => (m.soon ? `${m.name} (준비 중)` : m.name);

  /* PG사 원가표: 이 사이트가 원가의 단일 기준이다. 노션 원가 DB는 더 쓰지 않는다 (2026-12-08 결정)
     항목마다 원가(매출구간별 또는 정률), 계약방식, 계약 여부, 비고를 둔다. 없는 결제수단은 그 PG사에서 받을 수 없다
     처음 값은 노션에서 옮겨 왔고 PG 담당 확인 전이다(checked: false). 관리자가 한 번 저장하면 확인한 값이 된다 */
  const tier = (a) => Object.fromEntries(D.tiers.map((t, i) => [t, a[i]]));
  const c = (rate, contract, via, note) => ({ rate, contract, via, note: note || '', checked: false, pending: null });
  const each = (keys, f) => Object.fromEntries(keys.map((k) => [k, f()]));
  const KICC_T = [0.5, 1.1, 1.25, 1.55, 2.3];
  const NICE_T = [0.5, 1.1, 1.25, 1.5, 2.3];
  const DANAL_T = [0.5, 1.1, 1.25, 1.55, 2.35];
  const KG_T = [0.47, 1.07, 1.22, 1.5, 2.28];
  D.pgs = ['KICC', '나이스페이먼츠', '다날', 'KG모빌리언스', '엑심베이'];
  D.pgVia = ['2차PG', '영업대행', '대표가맹점', '직접사용', '직계약'];
  D.pgCost = {
    KICC: {
      card: c(tier(KICC_T), true, '2차PG'),
      ...each(['naver_c', 'kakao_c', 'toss_c'], () => c(tier(KICC_T), true, '2차PG')),
      ...each(['naver_m', 'kakao_m', 'toss_m'], () => c(2.3, true, '2차PG')),
      intlcard: c(3.1, true, '영업대행'),
      alipay: c(1.7, true, '영업대행', '2.2% 초과는 온/오프 PG'),
      alipayplus: c(2.2, true, '영업대행'),
      wechat: c(0.7, true, '영업대행', '1.5% 초과는 온/오프 PG'),
      ...each(['payco_c', 'apple', 'samsung'], () => c(tier(KICC_T), true, '2차PG', '노션 원가표에 없어 국내카드 원가로 임시로 넣었어요')),
      payco_m: c(2.3, true, '2차PG', '노션 원가표에 없어 간편결제 머니 원가로 임시로 넣었어요'),
    },
    나이스페이먼츠: {
      card: c(tier(NICE_T), true, '2차PG'),
      ...each(['naver_c', 'kakao_c', 'toss_c'], () => c(tier(NICE_T), true, '2차PG')),
      ...each(['naver_m', 'kakao_m', 'toss_m'], () => c(2.3, true, '2차PG')),
    },
    다날: {
      phone: c(2.95, true, '2차PG', '정산주기별로 달라요 (익주 수요일 2.90%, 익월 5일 2.65%, 익월 25일 2.35%, 익월 말일 2.30%)'),
      card: c(tier(DANAL_T), false, '2차PG'),
      ...each(['naver_c', 'kakao_c'], () => c(tier(DANAL_T), false, '2차PG', '별도 부수계약 필요')),
      ...each(['naver_m', 'kakao_m'], () => c(2.35, false, '2차PG', '별도 부수계약 필요')),
      payco_c: c(tier(DANAL_T), false, '2차PG', '별도 부수계약 필요'),
      payco_m: c(tier([1.2, 1.7, 1.8, 2.0, 2.35]), false, '2차PG', '별도 부수계약 필요'),
    },
    KG모빌리언스: {
      card: c(tier(KG_T), true, '2차PG', '자동(정기) 결제 동일 적용'),
      ...each(['naver_c', 'kakao_c', 'toss_c'], () => c(tier(KG_T), true, '2차PG')),
      ...each(['naver_m', 'kakao_m', 'toss_m'], () => c(2.28, true, '2차PG')),
      apple: c(tier(KG_T), true, '2차PG'),
      samsung: c(tier(KG_T), true, '2차PG', '인증수수료 0.30% 별도'),
      phone: c(2.87, false, '직접사용', '선급정산, 간편결제 포함'),
    },
    엑심베이: {
      intlcard: c(3.0, false, '영업대행'),
      alipay: c(2.0, false, '영업대행'),
      alipayplus: c(2.3, false, '영업대행'),
      wechat: c(1.0, false, '영업대행'),
      line: c(3.1, false, '영업대행'),
      grab: c(1.7, false, '영업대행'),
      paypay: c(3.85, false, '영업대행'),
      shopee: c(3.2, false, '영업대행'),
      paypal: c(4.0, false, '직계약'),
    },
  };
  App.pgEntry = (pg, m) => (D.pgCost[pg] && D.pgCost[pg][m]) || null;
  App.pgsFor = (m) => D.pgs.filter((p) => App.pgEntry(p, m));
  App.pgOptions = (m) => App.pgsFor(m).map((p) => ({ value: p, label: App.pgEntry(p, m).contract ? p : `${p} (미계약)` }));
  App.pgContract = (pg, m) => { const e = App.pgEntry(pg, m); return !!(e && e.contract); };
  App.pgCostOf = (pg, m, t) => { const e = App.pgEntry(pg, m); return !e ? null : typeof e.rate === 'number' ? e.rate : e.rate[t]; };
  App.pgCostText = (pg, m) => { const e = App.pgEntry(pg, m); return !e ? '-' : typeof e.rate === 'number' ? App.fmt.pct(e.rate) : `구간별 ${App.fmt.pct(e.rate['영세'])}~${App.fmt.pct(e.rate['일반'])}`; };

  /* 수수료 정책: rows[결제수단] = { soft } 또는 null(정책에 값 없음). 정책에는 PG사를 두지 않는다
     결제수단마다 받는 PG사는 매장 결제 연동에서만 정하고, 1차 원가는 그 PG사와 매출구간으로 원가표에서 따라온다 (2026-12-10 결정)
     기본 정책은 QR오더 B2C 매장형 적용 수수료에서 KICC 원가를 뺀 값을 소프트페이 매출로 둔다 (2026-12-08 결정)
     B2C 매장형 적용 수수료(2026-12-11 확인): 신용카드 영세 0.60, 중소1 1.20, 중소2 1.35, 중소3 1.65, 일반 2.40, 간편 카드는 신용카드와 같고 머니/포인트 2.80, 해외카드 3.50, 해외 간편 3.00
     나머지 정책은 화면 구조를 보여 주는 예시다(sample: true). 실제 정책은 관리자가 사이트에서 만든다 (2026-12-08 결정) */
  const rows = (o) => Object.fromEntries(D.payMethods.map((m) => [m.key, o[m.key] == null ? null : { soft: o[m.key] }]));
  const all = (soft, keys) => Object.fromEntries(keys.map((k) => [k, soft]));
  const EASY_C = ['naver_c', 'kakao_c', 'toss_c'];
  const EASY_M = ['naver_m', 'kakao_m', 'toss_m'];
  const BASE = { ...all(0.1, ['card', ...EASY_C, 'payco_c', 'apple', 'samsung']), ...all(0.5, EASY_M), payco_m: 0.2, phone: 0, intlcard: 0.4, alipay: 1.3, alipayplus: 0.8, wechat: 2.3 };
  D.feePolicies = [
    { id: 'p0', name: '기본 정책', note: '어느 정책도 걸지 않은 매장이 따라요', rows: rows(BASE) },
    { id: 'p1', sample: true, name: '행사장 정책', note: '야시장, 축제처럼 해외 손님이 많은 행사', rows: rows({ ...all(0.3, ['card', ...EASY_C, ...EASY_M, 'payco_c', 'payco_m', 'apple', 'samsung', 'phone']), ...all(0.7, ['intlcard', 'alipay', 'alipayplus', 'wechat', 'line', 'grab', 'paypay', 'shopee', 'paypal']) }) },
    { id: 'p2', sample: true, name: '지역 정책', note: '수도권, 대전 외 지역 매장', rows: rows({ ...BASE, ...all(0.2, ['card', ...EASY_C, 'apple', 'samsung', 'phone']), ...all(0.3, EASY_M) }) },
    { id: 'p3', sample: true, name: '프랜차이즈 우대 정책', note: '기업 계약으로 소프트페이 매출을 낮춘 브랜드', rows: rows({ ...BASE, ...all(0.05, ['card', ...EASY_C, 'apple', 'samsung']), ...all(0.1, EASY_M), phone: 0 }) },
  ];
  App.policy = (id) => D.feePolicies.find((p) => p.id === id);
  /* 소프트페이 매출은 PG사마다 따로 둔다. PG사를 바꿔도 수수료가 이어지도록 PG사별 값을 미리 정해 둔다 (2026-12-16 팀 미팅)
     pgRows[PG사][결제수단]이 있으면 그 값을, 없으면 정책 기본값(rows)을 쓴다 */
  App.policySoft = (policy, pg, key) => {
    const r = policy.pgRows && policy.pgRows[pg];
    return r && key in r ? r[key] : policy.rows[key];
  };
  App.policySoftOf = (policy, s, key) => { const label = App.storePg(s, key); return App.policySoft(policy, label ? App.KEY_PG[label] : null, key); };

  /* 관리자 표시 계정만 정책을 걸고, 정책 행과 매장 행을 고친다 (2026-12-08 결정, 2026-12-17 관리자 표시로 바꿈) */
  App.canFeeAdmin = () => App.isAdmin();
  /* 주문 처리 단계, 손님 로그인, 손님 결제수단은 1차 권한 하나로 모든 계정이 고친다 */
  App.canPgAdmin = () => true;
  /* PG Key(결제 연동)는 관리자 표시 계정만 넣고 고친다 (2026-12-17 결정 15) */
  App.canPgKey = () => App.isAdmin();
  /* 손님 로그인 수단은 외부 연동이라 관리자사이트가 정한다. 한 번 로그인하면 그룹관 안 다른 매장에서 다시 묻지 않는다 */
  /* 로그인 수단은 이 넷뿐이다. 네이버와 FC서울은 연동 전이라 고를 수 없다 */
  App.LOGIN_KINDS = [
    { key: 'phone', label: '휴대폰 번호' }, { key: 'kakao', label: '카카오' },
    { key: 'naver', label: '네이버', soon: '연동 전' }, { key: 'fcseoul', label: 'FC서울 계정', soon: '연동 전' },
  ];
  App.LOGIN_DEFAULT = ['phone', 'kakao'];
  /* 손님 로그인 (기준서 '손님 로그인', 2026-12-16): 관리자사이트 매장 설정에서 로그인을 받을지와 받을 수단을 함께 정한다
     매장마다 다른 것이 평범해 예외 사유는 받지 않는다. 사장님사이트 주문 시작 화면은 보기만 한다
     전에 사장님이 정한 값(qro.owner.<코드>.settings.entry)과 매장 예외(loginOwn)가 있으면 처음 값으로 읽는다 */
  App.LOGIN_ASK = [{ value: 'none', label: '받지 않음' }, { value: 'login', label: '로그인' }, { value: 'phone', label: '휴대폰 번호만' }];
  const legacyEntry = (s) => { try { const st = JSON.parse(localStorage.getItem('qro.owner.' + s.code) || 'null'); return (st && st.settings && st.settings.entry) || {}; } catch (e) { return {}; } };
  /* 로그인 없이 주문(로그인을 받을 때)과 번호 없이 주문(휴대폰 번호만 받을 때)도 관리자사이트에서 함께 정한다 (2026-12-16 결정) */
  /* 브랜드 기본 로그인 규칙 (기준서 '손님 로그인', 2026-12-16): 매장을 만들 때 기본값으로 넣는다. 그 뒤에는 매장 값을 덮어쓰지 않는다
     이미 있는 매장에 맞추려면 매장 상세에서 하나씩, 여러 매장은 기준 매장 설정 복사로 한다. QR오더 브랜드(b0)는 기본값을 두지 않는다 */
  const loginNorm = (x) => ({ ask: x.ask, kinds: x.kinds.slice(), guest: x.guest !== false, phoneSkip: !!x.phoneSkip });
  App.brandLoginOf = (b) => (b && b.id !== 'b0' && b.login ? loginNorm(b.login) : null);
  App.loginOf = (s) => {
    if (s && s.login) return loginNorm(s.login);
    const e = s ? legacyEntry(s) : {};
    return { ask: e.mode || 'none', kinds: (s && s.loginOwn ? s.loginOwn.list : App.LOGIN_DEFAULT).slice(), guest: e.guest !== false, phoneSkip: !!e.phoneSkip };
  };
  App.loginSame = (a, b) => App.loginText(a) === App.loginText(b);
  App.LOGIN_FREE = [{ value: 'on', label: '할 수 있음' }, { value: 'off', label: '할 수 없음' }];
  App.loginText = (x) => (x.ask === 'login' ? `로그인(${App.loginLabel(x.kinds)}, 로그인 없이 주문 ${x.guest ? '할 수 있음' : '할 수 없음'})` : x.ask === 'phone' ? `휴대폰 번호만(번호 없이 주문 ${x.phoneSkip ? '할 수 있음' : '할 수 없음'})` : App.loginAskLabel(x.ask));
  App.loginKindsOf = (s) => App.loginOf(s).kinds;
  App.loginLabel = (list) => list.map((k) => (App.LOGIN_KINDS.find((x) => x.key === k) || {}).label).join(', ');
  App.loginAskLabel = (v) => (App.LOGIN_ASK.find((x) => x.value === v) || App.LOGIN_ASK[0]).label;

  /* 주문 처리 단계 (QR-75 확정 기준, 2026-12-18): 관리자사이트와 사장님사이트가 같은 값을 공유한다
     단계는 주문, 수락, 준비완료, 전달완료. 주문/수락은 항상 쓰고, 준비완료/전달완료는 켜고 끄되 하나는 꼭 켠다. 켜진 마지막 단계가 주문 끝
     구성 1: 수락, 준비완료 / 구성 2: 수락, 전달완료 / 구성 3: 수락, 준비완료, 전달완료
     수락과 준비완료는 직접/자동, 전달완료는 직접만. 호출은 단계가 아닌 별도 동작이고 세 구성 모두 쓸 수 있다
     호출 버튼은 준비완료를 쓰면 준비완료된 주문에, 쓰지 않으면 준비중 주문에 보인다
     모든 항목은 매장이 일시중지이고 끝나지 않은 당일 주문이 0건일 때만 바꾼다. 비연동 후불 및 POS 연동 매장은 지금 흐름 그대로
     후불은 범위 밖이고, 나중에 맨 끝에 '결제' 단계를 붙일 수 있게 단계 목록을 배열로 둔다 */
  App.CALL_MAX = 5;
  /* 새 매장 기본값: 수락 자동, 준비완료 직접(자동 시간은 비워 둠), 호출 알림톡과 함께 호출 모두 먹고가기 꺼짐, 포장하기 켜짐
     단계 구성은 매장 분류를 따른다. 매장용은 구성 1, 행사용은 구성 2 */
  App.FLOW_DEFAULT = { ready: true, deliver: false, accept: 'auto', readyMode: 'manual', readyMin: null, eat: { talk: false, withReady: false }, take: { talk: true, withReady: true }, callMax: App.CALL_MAX };
  /* 기존 매장 이전 (배포 시점). 수락 방식은 매장마다 지금 설정 그대로 옮긴다(프로토타입은 지금 값 직접으로 둔다)
     매장용: 구성 1, 먹고가기와 포장하기 모두 호출 알림톡 및 함께 호출 켬. 자동 준비완료 매장은 자동 설정과 시간 유지(사장님사이트 매장 설정 값에서 옮김)
     행사용(야외형, 체험형): 구성 2, 먹고가기와 포장하기 모두 호출 알림톡 켬. 첫 호출은 호출만 하고 주문은 전달완료로 끝난다 */
  const MOVED = {
    매장용: { ready: true, deliver: false, accept: 'manual', eat: { talk: true, withReady: true }, take: { talk: true, withReady: true } },
    행사용: { ready: false, deliver: true, accept: 'manual', eat: { talk: true, withReady: false }, take: { talk: true, withReady: false } },
  };
  App.flowBase = (s) => {
    if (!s) return App.FLOW_DEFAULT;
    const ev = s.cls === '행사용';
    if (s.installDate) return { ...App.FLOW_DEFAULT, ...MOVED[ev ? '행사용' : '매장용'] };
    return ev ? { ...App.FLOW_DEFAULT, ready: false, deliver: true } : App.FLOW_DEFAULT;
  };
  /* 옛 값(steps, callEat/callTake 문자열)을 새 구조로 옮긴다. 준비완료 때 알림톡이 자동으로 나가던 매장(auto)은 함께 호출을 켠 상태로 옮긴다 */
  const oldCall = (v) => (v === 'auto' ? { talk: true, withReady: true } : v === 'button' ? { talk: true, withReady: false } : { talk: false, withReady: false });
  const normFlow = (o) => {
    if (!o) return {};
    const r = { ...o };
    if (r.steps) { r.ready = r.steps !== 'deliver'; r.deliver = r.steps !== 'ready'; delete r.steps; }
    if (typeof r.callEat === 'string') { r.eat = oldCall(r.callEat); delete r.callEat; }
    if (typeof r.callTake === 'string') { r.take = oldCall(r.callTake); delete r.callTake; }
    return r;
  };
  App.flowOf = (s, fallback) => {
    const f = { ...App.flowBase(s), ...normFlow(fallback), ...normFlow(s && s.orderFlow) };
    return { ...f, eat: { ...f.eat }, take: { ...f.take } };
  };
  App.flowStepList = (f) => ['주문', '수락', f.ready && '준비완료', f.deliver && '전달완료'].filter(Boolean);
  App.flowStepsLabel = (f) => App.flowStepList(f).join(', ');
  App.flowWithReadyOn = (f, t) => f[t].talk && f[t].withReady && f.ready && f.readyMode !== 'auto';
  App.flowCallText = (f, t) => (!f[t].talk ? '호출 알림톡 보내지 않음' : App.flowWithReadyOn(f, t) ? '호출 알림톡, 준비완료할 때 함께 호출' : '호출 알림톡');
  App.flowModeText = (f) => [`수락 ${f.accept === 'auto' ? '자동' : '직접'}`, f.ready ? `준비완료 ${f.readyMode === 'auto' ? `자동(${f.readyMin == null ? '-' : f.readyMin}분)` : '직접'}` : null, f.deliver ? '전달완료 직접' : null].filter(Boolean).join(', ');
  /* 지금 흐름 그대로 쓰는 매장: POS 연동, 비연동 후불 */
  App.flowFixed = (s) => (s.pos === '사용' ? 'POS 연동' : s.payTiming === '나중에 결제' ? '비연동 후불' : null);
  /* n: 끝나지 않은 주문 수. 설치 전 매장은 주문이 없어 바로 바꾼다 */
  App.flowLockOf = (s, n) => {
    if (!s.installDate) return null;
    if (s.bizStatus === '영업중') return { reason: '영업을 멈추거나 마친 뒤 바꿀 수 있어요', n };
    if (n) return { reason: `끝나지 않은 주문 ${n}건을 주문접수앱에서 마치면 바꿀 수 있어요`, n };
    return null;
  };
  /* 주문 처리 단계만: 매장이 일시중지이고 끝나지 않은 당일 주문이 0건일 때만 바꾼다 (QR-75 확정 기준) */
  App.stepLockOf = (s, n) => {
    if (!s.installDate) return null;
    if (s.bizStatus !== '일시중지') return { reason: '영업을 일시중지한 뒤 바꿀 수 있어요', n };
    if (n) return { reason: `끝나지 않은 주문 ${n}건을 주문접수앱에서 마치면 바꿀 수 있어요`, n };
    return null;
  };
  /* 값 바꾸기: 준비완료/전달완료 중 하나는 늘 켜 둔다. 숫자는 1~99 */
  App.flowSet = (d, key, v) => {
    if (key === 'ready' || key === 'deliver') { const other = key === 'ready' ? 'deliver' : 'ready'; if (!v && !d[other]) return false; d[key] = !!v; return true; }
    if (key === 'readyMin' || key === 'callMax') { const t = String(v).replace(/[^0-9]/g, ''); d[key] = t === '' ? null : Math.min(99, Math.max(1, +t)); return true; }
    if (key === 'eatTalk' || key === 'takeTalk') { d[key.slice(0, -4)].talk = !!v; return true; }
    if (key === 'eatWith' || key === 'takeWith') { d[key.slice(0, -4)].withReady = !!v; return true; }
    d[key] = v; return true;
  };
  App.flowErrors = (d) => {
    const e = {};
    if (d.ready && d.readyMode === 'auto' && (d.readyMin == null || d.readyMin < 1)) e.readyMin = '1~99분 사이로 넣어 주세요';
    if (d.callMax == null || d.callMax < 1) e.callMax = '1~99번 사이로 넣어 주세요';
    return e;
  };
  /* 공용 편집 화면: 두 사이트가 같은 칸을 쓴다. canSteps/canCallMax가 없으면 회색으로 잠가 보여 준다
     액션 이름은 두 사이트 모두 fx.로 시작한다. types: 받는 주문 유형 */
  App.flowEditor = ({ d, off, why, canSteps, canCallMax, types = ['먹고가기', '포장하기'], errors = {}, ownerTips }) => {
    const { html, attrs, ui } = App;
    const wrap = (x, t) => (t ? html`<span class="btn-why" title="${t}">${x}</span>` : x);
    const stepLock = off ? why : !canSteps ? (ownerTips ? '매장 운영 형태에 맞춰 정해진 값이에요' : null) : null;
    const step = (no, name, key) => {
      const locked = !key;
      const on = locked ? true : d[key];
      const last = key && on && !d[key === 'ready' ? 'deliver' : 'ready'];
      const t = locked ? '주문과 수락은 항상 써요' : stepLock || (last ? '준비완료와 전달완료 중 하나는 켜 둬야 해요' : null);
      return html`<span class="flow-step"><span class="tnum muted">${no}</span><b>${name}</b>${wrap(ui.toggle({ checked: on, action: 'fx.step', value: key || '', label: `${name} 사용`, disabled: locked || !!stepLock || last }), t)}</span>`;
    };
    const seg = (key, items, label) => wrap(ui.segmented({ items, value: d[key], action: 'fx.' + key, label, disabled: off }), off ? why : null);
    const num = (key, unit, label, dis) => html`<span class="input-wrap"><input ${attrs({ id: 'fx-' + key, class: `input w-xs num${errors[key] ? ' is-bad' : ''}`, type: 'number', min: 1, max: 99, value: d[key] == null ? '' : d[key], disabled: !!dis, 'aria-label': label, 'data-input': 'fx.num', autocomplete: 'off' })}><span class="input-suffix">${unit}</span></span>`;
    const callRow = (t) => {
      const k = t === '먹고가기' ? 'eat' : 'take';
      const withDis = off || !d[k].talk || d.readyMode === 'auto';
      const withWhy = d.readyMode === 'auto' ? '준비완료를 자동으로 넘기면 함께 호출할 수 없어요.' : off ? why : null;
      return ui.formRow({ label: `${t} 호출`, control: html`<div class="flow-call">
        <label class="flow-call-on">${wrap(ui.toggle({ checked: d[k].talk, action: 'fx.talk', value: k, label: `${t} 호출 알림톡을 보내요`, disabled: off }), off ? why : null)}<span>호출 알림톡을 보내요</span></label>
        ${d.ready ? wrap(ui.checkbox({ id: `fx-with-${k}`, checked: d[k].withReady && d.readyMode !== 'auto', label: '준비완료할 때 함께 호출해요', on: 'fx.with', value: k, disabled: withDis }), withWhy) : ''}
      </div>` });
    };
    return html`<div class="form-grid is-single">
      ${ui.formRow({ label: '단계', tip: ['켜진 단계 중 마지막 단계에서 주문이 끝나요', '단계 이름은 바꿀 수 없어요'], control: html`<div class="flow-steps">${step(1, '주문')}${step(2, '수락')}${step(3, '준비완료', 'ready')}${step(4, '전달완료', 'deliver')}</div>` })}
      ${ui.formRow({ label: '수락', control: seg('accept', [{ value: 'manual', label: '직접' }, { value: 'auto', label: '자동' }], '수락 처리 방식') })}
      ${d.ready ? ui.formRow({ label: '준비완료', tip: ['자동이면 수락하고 정한 시간 뒤에 넘어가요'], error: errors.readyMin, control: html`<div class="flow-inline">${seg('readyMode', [{ value: 'manual', label: '직접' }, { value: 'auto', label: '자동' }], '준비완료 처리 방식')}${d.readyMode === 'auto' ? html`<span>수락하고</span>${wrap(num('readyMin', '분', '자동 준비완료 시간', off), off ? why : null)}<span>뒤</span>` : ''}</div>` }) : ''}
      ${d.deliver ? ui.formRow({ label: '전달완료', control: html`<span class="muted">직접 처리해요</span>` }) : ''}
      ${types.map(callRow)}
      ${ui.formRow({ label: '호출 횟수', tip: ['한 주문에 첫 호출을 포함한 횟수예요', '두 번째부터 버튼 이름은 재호출이에요'], error: errors.callMax, control: canCallMax ? wrap(num('callMax', '번', '호출 횟수', off), off ? why : null) : wrap(html`<span class="muted tnum flow-lock">${ui.icon('lock', 14)}${d.callMax}번</span>`, ownerTips ? '늘리려면 고객센터로 문의할 수 있어요' : null) })}
    </div>`;
  };
  /* 공용 액션: 두 화면이 같은 이름으로 연결한다. get()은 편집 중 값, done()은 다시 그리기 */
  App.flowActions = (get, done) => ({
    'fx.step': (el, v) => { const d = get(); if (App.flowSet(d, v, !d[v])) done(); },
    'fx.accept': (el, v) => { App.flowSet(get(), 'accept', v); done(); },
    'fx.readyMode': (el, v) => { const d = get(); App.flowSet(d, 'readyMode', v); if (v === 'auto' && d.readyMin == null) d.readyMin = null; done(); },
    'fx.talk': (el, v) => { const d = get(); App.flowSet(d, v + 'Talk', !d[v].talk); done(); },
    'fx.with': (el) => { App.flowSet(get(), el.dataset.value + 'With', el.checked); done(); },
    'fx.num': (el) => { App.flowSet(get(), el.id.slice(3), el.value); done(true); },
  });
  App.flowSame = (a, b) => JSON.stringify(App.flowOf(null, a)) === JSON.stringify(App.flowOf(null, b));

  /* 영업 지급 수수료: 소프트먼트 몫이 아니라 내줘야 하는 비용이다. 상한은 두지 않는다 (2026-12-08 결정)
     대리점이 모집한 매장은 모집한 대리점에 rate를, 그 위 상위 대리점마다 subRate(하위 모집 지급률)를 따로 지급한다
     브랜드 귀속은 브랜드마다 따로 둔 지급률을 쓴다. 새 브랜드는 0%로 시작한다 (2026-12-08 결정)
     대리점 지급률은 등급별 기본값을 따르고, 필요하면 대리점마다 개별값을 둔다(rate/subRate가 null이면 기본값) (2026-12-08 결정) */
  D.gradeRates = { 총판: { rate: 0.3, subRate: 0.1 }, 대리점: { rate: 0.2, subRate: 0.05 }, 딜러: { rate: 0.1, subRate: 0 } };
  App.agRate = (a) => (a.rate != null ? a.rate : D.gradeRates[a.grade].rate);
  App.agSub = (a) => (a.grade === '딜러' ? 0 : a.subRate != null ? a.subRate : D.gradeRates[a.grade].subRate);
  App.agCustom = (a) => a.rate != null || a.subRate != null;
  App.salesSplit = (attr) => {
    if (!attr || attr.type === 'direct') return [];
    if (attr.type === 'brand') return [{ name: App.brand(attr.id).name, rate: App.brand(attr.id).salesRate || 0, role: '브랜드' }];
    const out = [];
    let a = App.agency(attr.id);
    out.push({ name: a.name, rate: App.agRate(a), role: '모집' });
    while (a.parent) { a = App.agency(a.parent); if (App.agSub(a)) out.push({ name: a.name, rate: App.agSub(a), role: '상위' }); }
    return out;
  };
  App.salesSum = (attr) => +App.salesSplit(attr).reduce((n, x) => n + x.rate, 0).toFixed(2);
  App.salesText = (attr) => { const sp = App.salesSplit(attr); return sp.length ? sp.map((x) => `${x.name}${x.role === '상위' ? '(상위)' : ''} ${App.fmt.pct(x.rate)}`).join(', ') : '지급 대상 없음(소프트먼트 직영)'; };

  /* 결제 연동 PG사(키 이름) → 원가표 PG사. 지금 키를 받는 PG사는 NICE, KICC 두 곳이다 */
  App.KEY_PG = { NICE: '나이스페이먼츠', KICC: 'KICC' };
  /* 그 PG사 키로 받을 수 있는 결제수단. 예시 값은 내부관리자 브랜드 '사용PG' 체크 기준이다 (2026-12-10 확인, PG 담당 확정 전)
     KICC: KICC_일반, KICC_네이버페이, KICC_카카오페이, KICC_토스페이, SM_KICC_해외, 이지페이(알리페이), 이지페이(위챗페이)
     NICE: 신규_일반결제, 신규_네이버페이, 신규_카카오페이, 신규_토스페이 */
  App.KEY_PG_METHODS = {
    KICC: ['card', 'naver_c', 'naver_m', 'kakao_c', 'kakao_m', 'toss_c', 'toss_m', 'intlcard', 'alipay', 'wechat'],
    NICE: ['card', 'naver_c', 'naver_m', 'kakao_c', 'kakao_m', 'toss_c', 'toss_m'],
  };
  App.keyPgMethods = (label) => (App.KEY_PG_METHODS[label] || []).filter((k) => App.pgEntry(App.KEY_PG[label], k));
  App.methodPg = (p, m) => (!p ? null : p.methods ? p.methods[m] || null : (App.keyPgMethods(p.use).includes(m) ? p.use : null));
  const fakeKey = (code, salt) => { let h = 7; for (const ch of String(code) + salt) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h.toString(16).toUpperCase().padStart(8, '0') + String(code).replace(/\D/g, '').slice(-4); };
  App.fakeKey = fakeKey;
  App.needPg = (s) => !!s.opForm && s.opForm !== '비주문형' && (s.payTiming === '주문할 때 결제' || !!s.prepayAt);
  /* 결제 연동 값. 목 데이터는 결제 연동을 마친 주문할 때 결제 매장에 키를 만들어 둔다 */
  /* 오프라인 PG(OFF TID)는 온라인 PG 키와 따로 둔다 (2026-12-21) */
  App.offPgOf = (s) => { App.pgOf(s); return s.offPg || null; };
  App.pgOf = (s) => {
    if (s.pgKeys === undefined && s.payTiming === '주문할 때 결제' && s.stages && s.stages[5] === 'done') {
      /* 내부관리자 기준 선불 매장은 대부분 KICC이고 NICE(신규_)는 일부다 */
      const use = parseInt(fakeKey(s.code, 'u').slice(5, 7), 16) % 5 ? 'KICC' : 'NICE';
      /* 일부 매장은 두 PG사 키를 다 갖고 있다. 브랜드 일괄 변경에서 바뀌는 매장과 남는 매장을 함께 보기 위해서다 */
      const both = parseInt(fakeKey(s.code, 'b').slice(5, 7), 16) % 3 === 0;
      s.pgKeys = { nice: use === 'NICE' || both ? 'NIC' + fakeKey(s.code, 'n') : '', kicc: use === 'KICC' || both ? 'KIC' + fakeKey(s.code, 'k') : '', use, methods: null, at: s.installDate || App.TODAY, by: '서비스운영팀' };
      /* 수기결제를 쓰는 매장 일부는 수기결제 Key를 따로 둔다 */
      if (parseInt(fakeKey(s.code, 'q').slice(5, 7), 16) % 4 === 0) s.pgKeys[use === 'KICC' ? 'kiccKeyin' : 'niceKeyin'] = (use === 'KICC' ? 'KIK' : 'NIK') + fakeKey(s.code, 'q');
      /* 두 키를 다 가진 매장 일부는 결제수단마다 다르게 받는 특이건으로 둔다 */
      if (both && parseInt(fakeKey(s.code, 'm').slice(5, 7), 16) % 6 === 0) s.pgKeys.methods = Object.fromEntries(App.keyPgMethods('KICC').map((k) => [k, ['naver_c', 'naver_m', 'kakao_c', 'kakao_m'].includes(k) ? 'NICE' : 'KICC']));
    }
    /* 내부관리자 오프라인 PG 값을 옮긴 목 데이터: KICC 선불 매장 일부에 OFF TID가 있다 */
    if (s.offPg === undefined) s.offPg = s.pgKeys && s.pgKeys.use === 'KICC' && parseInt(fakeKey(s.code, 't').slice(5, 7), 16) % 2 === 0 ? { tid: '0' + fakeKey(s.code, 't').slice(0, 9), at: s.pgKeys.at, by: '서비스운영팀' } : null;
    return s.pgKeys || null;
  };
  /* 매장이 이 결제수단을 받는 PG사(키 이름). 그룹관 통합결제 중이면 통합결제 PG사 */
  App.storePg = (s, m) => {
    /* 매장이 미사용으로 둔 결제수단은 손님 결제에 보이지 않는다 (2026-12-11) */
    if (s.methodOff && s.methodOff[m]) return null;
    const ug = App.unifiedGroupOf ? App.unifiedGroupOf(s) : null;
    if (ug && ug.up) return App.methodPg(ug.up.keys, m);
    return App.methodPg(App.pgOf(s), m);
  };

  /* 매장에 걸리는 정책과 출처: 매장에서 직접 정한 정책 > 브랜드 정책 > 기본 정책. 대리점에는 정책을 걸지 않는다 (2026-12-17 결정) */
  /* 매장을 만들 때(가입 승인, 직접 등록) 고르는 수수료 정책 선택지. 처음에는 비워 두고 꼭 고른다 (2026-12-17 결정)
     맨 위는 대리점/브랜드 정책(없으면 기본 정책) 따르기로 모든 계정이 고르고, 다른 정책은 매장 정책으로 저장하므로 관리자 표시 계정만 고른다 */
  App.policyChoices = (s) => {
    const inh = App.policyOf({ ...s, policyId: null });
    return [
      { value: 'inherit', label: inh.source === '기본' ? '기본 정책 따르기' : `${inh.source} 정책 따르기 (${inh.policy.name})` },
      ...(App.isAdmin() ? D.feePolicies.filter((x) => x.id !== 'p0').map((x) => ({ value: x.id, label: `${x.name} (매장 정책)` })) : []),
    ];
  };
  App.policyTip = () => (App.isAdmin() ? ['따르기를 고르면 대리점/브랜드 정책이 바뀔 때 함께 바뀌어요', '다른 정책을 고르면 이 매장에만 걸어요'] : ['따르기를 고르면 대리점/브랜드 정책이 바뀔 때 함께 바뀌어요', '다른 정책은 관리자 표시 계정만 고를 수 있어요']);
  App.policyIdOf = (v) => (v && v !== 'inherit' ? v : null);
  App.policyOf = (s) => {
    const br = D.brands.find((b) => b.id === s.brandId);
    if (s.policyId) return { policy: App.policy(s.policyId), source: '매장', by: s.name };
    if (br && br.policyId) return { policy: App.policy(br.policyId), source: '브랜드', by: br.name };
    return { policy: App.policy('p0'), source: '기본', by: '기본 정책' };
  };

  /* 매장이 내는 결제수단별 총 수수료 = 1차 원가 + 소프트페이 매출 + 영업 지급 수수료
     받는 PG사는 결제 연동에서, 소프트페이 매출은 정책(또는 매장 직접 수정)에서 온다 (2026-12-10 결정)
     구독형은 주문할 때 결제일 때만 결제 수수료를 받는다 (domain.md 과금 유형)
     대표값(pg, softpay, total)은 국내카드 행이다. 결제 연동 전 매장은 정산 목 데이터를 위해 KICC 국내카드 원가로 셈한다 */
  App.feeOf = (s) => {
    const { policy, source, by } = App.policyOf(s);
    const ov = s.overrides || {};
    const sales = App.salesSum(s.salesAttr);
    const rowsOut = D.payMethods.map((m) => {
      const label = App.storePg(s, m.key);
      const pg = label ? App.KEY_PG[label] : null;
      const base = App.policySoft(policy, pg, m.key);
      const o = ov[m.key];
      const soft = o && o.soft != null ? o.soft : base ? base.soft : null;
      if (!label) return { ...m, on: false, soft, overridden: !!o, base };
      const cost = App.pgCostOf(pg, m.key, s.tier);
      return { ...m, on: true, label, pg, contract: App.pgContract(pg, m.key), cost, soft, sales, total: soft == null ? null : +(cost + soft + sales).toFixed(2), overridden: !!o, base };
    });
    const fallback = () => { const cost = App.pgCostOf('KICC', 'card', s.tier); const soft = policy.rows.card ? policy.rows.card.soft : 0; return { cost, soft, total: +(cost + soft + sales).toFixed(2) }; };
    const rep = rowsOut.find((r) => r.key === 'card' && r.on && r.total != null) || rowsOut.find((r) => r.on && r.total != null) || fallback();
    const applies = s.billingType === '수수료형' || s.payTiming === '주문할 때 결제';
    return { rows: rowsOut, policy, source, by, pg: rep.cost, pgDefault: rep.cost, softpay: rep.soft, sales, total: rep.total, applies };
  };
})();

/* 손님 결제수단 상태: 사장님사이트 마스터 화면(손님 결제수단)과 관리자사이트 매장 상세 요약이 같은 계산을 쓴다 (2026-12-18 매장 설정 한 곳 결정)
   타일 하나가 결제수단 수수료 키 여러 개를 묶는다(간편결제는 카드/머니). 끄면 묶인 키를 모두 미사용으로 둔다 */
(function () {
  App.checkoutStates = (s) => {
    const off = s.methodOff || {};
    const tOff = s.checkoutOff || {};
    const ug = App.unifiedGroupOf ? App.unifiedGroupOf(s) : null;
    const keys = (ug && ug.up ? ug.up.keys : App.pgOf(s)) || {};
    const hasPg = (k) => !!App.methodPg(ug && ug.up ? ug.up.keys : App.pgOf(s), k);
    /* 카드번호 입력은 카드를 받는 PG사의 수기결제 Key가 있어야 켤 수 있다 (2026-12-11) */
    const cardPg = hasPg('card') ? App.methodPg(ug && ug.up ? ug.up.keys : App.pgOf(s), 'card') : null;
    const keyinOk = cardPg === 'KICC' ? !!keys.kiccKeyin : cardPg === 'NICE' ? !!keys.niceKeyin : false;
    return App.data.checkoutMethods.map((m) => {
      const why = m.soon ? '준비 중' : !m.fee.some(hasPg) ? '받는 PG사 없음' : m.key === 'cardnum' && !keyinOk ? '수기결제 Key 없음' : '';
      return { m, why, on: !why && !tOff[m.key] && m.fee.some((k) => hasPg(k) && !off[k]) };
    });
  };
  /* 켜고 끄기: 수수료 키는 그 키를 쓰는 타일이 모두 꺼졌을 때만 미사용으로 둔다 */
  App.checkoutApply = (s, list, on) => {
    const tOff = { ...(s.checkoutOff || {}) };
    const off = { ...(s.methodOff || {}) };
    list.forEach((key) => { const m = App.checkout(key); if (on) { delete tOff[key]; m.fee.forEach((k) => { delete off[k]; }); } else tOff[key] = true; });
    App.data.checkoutMethods.forEach((m) => m.fee.forEach((k) => { if (App.data.checkoutMethods.filter((x) => x.fee.includes(k)).every((x) => tOff[x.key])) off[k] = true; }));
    return { checkoutOff: tOff, methodOff: off };
  };
})();
