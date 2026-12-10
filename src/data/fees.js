/* 목 데이터: 결제 수수료
   수수료 정책(2026-12-08 결정)
   결제수단마다 PG사를 따로 붙인다. 같은 국내카드라도 정책에 따라 KICC나 나이스페이먼츠로 나눈다
   정책 행 = 결제수단, PG사, 소프트페이 매출. 1차 원가는 PG사 원가표에서 따라온다(매출구간별 또는 정률)
   어느 정책을 쓰는지는 대리점 > 브랜드 > 매장 > 기본 정책 순서로 정한다. 브랜드 값은 매장에 그대로 따라간다
   특정 매장만 다르게 받으려면 매장에서 행을 직접 수정한다(관리자 역할, 사유, 적용 시작 결제일자)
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
      phone: c(2.95, true, '2차PG', '정산주기별로 달라요. 익주 수요일 2.90%, 익월 5일 2.65%, 익월 25일 2.35%, 익월 말일 2.30%'),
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

  /* 수수료 정책: rows[결제수단] = { pg, soft } 또는 null(받지 않음)
     기본 정책은 QR오더 B2C 적용 수수료에서 KICC 원가를 뺀 값을 소프트페이 매출로 둔다 (2026-12-08 결정)
     나머지 정책은 화면 구조를 보여 주는 예시다(sample: true). 실제 정책은 관리자가 사이트에서 만든다 (2026-12-08 결정) */
  const rows = (o) => Object.fromEntries(D.payMethods.map((m) => [m.key, o[m.key] || null]));
  const all = (pg, soft, keys) => Object.fromEntries(keys.map((k) => [k, { pg, soft }]));
  const EASY_C = ['naver_c', 'kakao_c', 'toss_c'];
  const EASY_M = ['naver_m', 'kakao_m', 'toss_m'];
  D.feePolicies = [
    { id: 'p0', name: '기본 정책', note: '어느 정책도 걸지 않은 매장이 따라요', rows: rows({ ...all('KICC', 0.1, ['card', ...EASY_C, 'payco_c', 'apple', 'samsung']), ...all('KICC', 0.2, [...EASY_M, 'payco_m']), phone: { pg: '다날', soft: 0 }, intlcard: { pg: 'KICC', soft: 0.4 }, alipay: { pg: 'KICC', soft: 1.3 }, alipayplus: { pg: 'KICC', soft: 0.8 }, wechat: { pg: 'KICC', soft: 1.8 } }) },
    { id: 'p1', sample: true, name: '행사장 정책', note: '야시장, 축제처럼 해외 손님이 많은 행사', rows: rows({ ...all('나이스페이먼츠', 0.3, ['card', ...EASY_C, ...EASY_M]), phone: { pg: '다날', soft: 0.3 }, ...all('KICC', 0.7, ['intlcard', 'alipay', 'alipayplus', 'wechat']), ...all('엑심베이', 0.7, ['line', 'grab', 'paypay', 'shopee', 'paypal']) }) },
    { id: 'p2', sample: true, name: '대리점 표준 정책', note: '대리점이 모집한 매장', rows: rows({ ...all('KICC', 0.2, ['card', ...EASY_C]), ...all('KICC', 0.3, EASY_M), ...all('KG모빌리언스', 0.2, ['apple', 'samsung']), phone: { pg: '다날', soft: 0.2 } }) },
    { id: 'p3', sample: true, name: '프랜차이즈 우대 정책', note: '기업 계약으로 소프트페이 매출을 낮춘 브랜드', rows: rows({ ...all('KG모빌리언스', 0.05, ['card', ...EASY_C, 'apple', 'samsung']), ...all('KG모빌리언스', 0.1, EASY_M), phone: { pg: '다날', soft: 0 } }) },
  ];
  App.policy = (id) => D.feePolicies.find((p) => p.id === id);

  /* 관리자 역할만 정책을 걸고, 정책 행과 매장 행을 고친다 (2026-12-08 결정) */
  App.canFeeAdmin = () => !!App.roleOf(App.me()).feeAdmin;
  /* PG Key는 관리자사이트 관리자 역할만 넣고 고친다 (2026-12-09 결정) */
  App.canPgAdmin = () => ['admin', 'ops'].includes(App.me().role);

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

  /* 매장에 걸리는 정책과 출처: 대리점 > 브랜드 > 매장 > 기본 */
  App.policyOf = (s) => {
    const ag = s.salesAttr && s.salesAttr.type === 'agency' ? App.agency(s.salesAttr.id) : null;
    if (ag && ag.policyId) return { policy: App.policy(ag.policyId), source: '대리점', by: ag.name };
    const br = D.brands.find((b) => b.id === s.brandId);
    if (br && br.policyId) return { policy: App.policy(br.policyId), source: '브랜드', by: br.name };
    if (s.policyId) return { policy: App.policy(s.policyId), source: '매장', by: s.name };
    return { policy: App.policy('p0'), source: '기본', by: '기본 정책' };
  };

  /* 매장이 내는 결제수단별 총 수수료 = 1차 원가 + 소프트페이 매출 + 영업 지급 수수료
     구독형은 먼저 결제일 때만 결제 수수료를 받는다 (domain.md 과금 유형)
     대표값(pg, softpay, total)은 국내카드 행이다 */
  App.feeOf = (s) => {
    const { policy, source, by } = App.policyOf(s);
    const ov = s.overrides || {};
    const sales = App.salesSum(s.salesAttr);
    const rowsOut = D.payMethods.map((m) => {
      const base = policy.rows[m.key];
      const o = ov[m.key];
      const r = o ? (o.off ? null : { pg: o.pg || (base && base.pg), soft: o.soft != null ? o.soft : base && base.soft }) : base;
      if (!r || !r.pg) return { ...m, on: false, overridden: !!o };
      const cost = App.pgCostOf(r.pg, m.key, s.tier);
      return { ...m, on: true, pg: r.pg, contract: App.pgContract(r.pg, m.key), cost, soft: r.soft, sales, total: +(cost + r.soft + sales).toFixed(2), overridden: !!o, base };
    });
    const rep = rowsOut.find((r) => r.key === 'card' && r.on) || rowsOut.find((r) => r.on) || { cost: 0, soft: 0, total: sales };
    const applies = s.billingType === '수수료형' || s.payTiming === '먼저 결제';
    return { rows: rowsOut, policy, source, by, pg: rep.cost, pgDefault: rep.cost, softpay: rep.soft, sales, total: rep.total, applies };
  };
})();
