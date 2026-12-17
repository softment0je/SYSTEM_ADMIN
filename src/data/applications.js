/* 목 데이터: 가입 신청. 네 경로가 한 목록으로 들어온다. 관리자사이트에서 직접 등록한 매장은 여기를 거치지 않는다 */
(function () {
  const D = App.data;
  const r = App.rng(31337);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const weighted = (pairs) => { let x = r() * pairs.reduce((s, p) => s + p[1], 0); for (const [v, w] of pairs) { x -= w; if (x < 0) return v; } return pairs[0][0]; };

  D.appRoutes = ['홈페이지 가입', '사장님사이트 신청', '대리점 가입 신청', '비즈사이트 매장 생성 요청'];
  D.appStatuses = ['작성 중', '승인 대기', '서류 보완', '상담 필요'];
  const NAMES = ['한솥밥상', '빵굽는언덕', '오롯커피', '담솥', '연희동국시', '바삭치킨', '모퉁이분식', '포근카페', '정갈한식', '청춘우동', '골목초밥', '해들김밥', '달달디저트', '산들식당', '마당쌈밥', '두레국밥', '봄내음베이커리', '숯불한판', '노을카페', '온새미로', '참맛순두부', '정원파스타'];
  const CONSULT = [
    { name: '2027 청춘야시장 봄', who: '행사 주최사예요', org: '2027 청춘야시장 봄', period: '2027-03-20 ~ 2027-05-31', count: 24, memo: '부스마다 메뉴가 달라 부스별로 주문을 나눠 받고 싶어요' },
    { name: '한빛 프랜차이즈 본사 상담', who: '브랜드 본사예요', org: '한빛만두', count: 40, memo: '직영 12곳부터 먼저 쓰고, 가맹점은 3월부터 늘릴 계획이에요' },
    { name: '강변 푸드트럭 페스타', who: '매장 사장님이에요 / 푸드트럭이나 행사 부스처럼 옮겨 다녀요', org: '강변 푸드트럭', period: '서울 한강공원 일대', count: 1 },
    { name: '망원동 국수집 (개업 준비)', who: '매장 사장님이에요 / 사업자등록 전이에요', org: '망원동 국수집', period: '서울 마포구 망원동', count: 1 },
  ];
  const DOCS = ['사업자등록증', '통장 사본', '대표자 신분증'];
  const person = () => pick('김이박최정강조윤장임한오'.split('')) + pick(['민준', '서연', '도윤', '하은', '지호', '수빈', '현우', '유진', '성민', '다은']);

  D.applications = [];
  let seq = 1;
  const mk = (o) => {
    const id = 'AP' + String(2612000 + seq++);
    D.applications.push({ id, ...o });
  };

  NAMES.forEach((name, i) => {
    const route = weighted([['홈페이지 가입', 4], ['사장님사이트 신청', 3], ['대리점 가입 신청', 3], ['비즈사이트 매장 생성 요청', 2]]);
    /* 가입 때는 전자결제 계약을 하지 않아 '계약 대기' 상태가 없다. 선불을 원해도 승인 대기로 들어온다 (2026-12-15 결정 75). 난수 순서를 지키려고 뽑은 뒤 바꾼다 */
    const raw = weighted([['작성 중', 3], ['승인 대기', 5], ['서류 보완', 3], ['계약 대기', 3]]);
    const status = raw === '계약 대기' ? '승인 대기' : raw;
    const brand = route === '비즈사이트 매장 생성 요청' ? pick(D.brands.filter((b) => b.defaultClass === '매장용' && b.id !== 'b0')) : r() < 0.7 ? App.brand('b0') : pick(D.brands.filter((b) => b.defaultClass === '매장용'));
    const agency = route === '대리점 가입 신청' ? pick(D.agencies) : null;
    const opForm = weighted([['먹고가기', 7], ['포장하기', 2], ['픽업', 1]]);
    const payTiming = opForm === '먹고가기' ? weighted([['나중에 결제', 5], ['주문할 때 결제', 5]]) : '주문할 때 결제';
    const stages = Array(8).fill('wait');
    stages[0] = 'done';
    const prog = status === '작성 중' ? 1 : status === '서류 보완' ? 1 : raw === '계약 대기' ? 5 : int(2, 5);
    for (let k = 0; k < prog; k++) stages[k] = 'done';
    const contract = '미요청';
    const docs = DOCS.map((d, k) => {
      let st = '제출';
      if (status === '작성 중' && k >= 2) st = '미제출';
      return { name: d, status: st, at: st === '미제출' ? null : App.addDays(App.TODAY, -int(1, 20)) };
    });
    if (status === '서류 보완') docs[int(0, DOCS.length - 1)].status = '보완 필요';
    const applied = App.addDays(App.TODAY, -int(0, 28));
    mk({
      storeName: brand.id === 'b0' ? name : `${brand.name} ${pick(['신당', '망원', '광교', '동탄', '세종', '김해', '구미', '포항'])}점`,
      bizNo: `${int(101, 899)}-${int(10, 99)}-${int(10000, 99999)}`,
      route, status, appliedAt: applied, owner: person(), phone: `010-${int(2000, 9999)}-${int(1000, 9999)}`, phoneAuth: route === '홈페이지 가입',
      answer: '매장 사장님이에요 / 한곳에 고정된 매장이에요', opForm, payTiming, stages, contract, docs,
      consents: [
        { name: '서비스 이용약관', at: `${applied} 10:${String(int(10, 59))}` },
        { name: '개인정보 수집/이용', at: `${applied} 10:${String(int(10, 59))}` },
        { name: '전자금융거래 이용약관', at: `${applied} 10:${String(int(10, 59))}` },
        { name: '마케팅 정보 수신', at: r() < 0.5 ? `${applied} 10:${String(int(10, 59))}` : null },
      ],
      assign: {
        companyId: brand.companyId, brandId: brand.id, manageOrg: agency ? agency.name : '서비스운영팀',
        salesAttr: agency ? 'agency:' + agency.id : brand.id === 'b0' ? 'direct' : 'brand:' + brand.id,
        cls: '매장용', billingType: '구독형', plan: '베이직', tier: r() < 0.85 ? pick(['영세', '중소1', '중소2', '중소3', '일반']) : '일반',
        softpay: '', sales: agency ? String(App.agRate(agency)) : '', start: '', end: '', reason: '',
      },
      tierVerified: r() < 0.85,
      /* 대리점 신청은 희망 과금 유형을 받는다. 과금 유형은 승인 때 운영팀이 정한다 (2026-12-08 결정) */
      wantBilling: agency ? weighted([['구독형', 5], ['수수료형', 4], ['단기 계약', 1]]) : null,
    });
    void i;
  });

  CONSULT.forEach((c) => mk({
    storeName: c.name, bizNo: '-', route: '홈페이지 가입', status: '상담 필요', appliedAt: App.addDays(App.TODAY, -int(0, 10)),
    owner: person(), phone: `010-${int(2000, 9999)}-${int(1000, 9999)}`, answer: c.who,
    consult: { contact: `010-${int(2000, 9999)}-${int(1000, 9999)}`, org: c.org, period: c.period, count: c.count, memo: c.memo || '' },
    stages: ['done', 'wait', 'wait', 'wait', 'wait', 'wait', 'wait', 'wait'], docs: [], consents: [],
  }));

  D.applications.forEach((a) => { if (a.assign && !a.tierVerified) a.assign.tier = '일반'; });

  /* 처리 이력: 반려, 알림톡, 숨김, 재제출, 운영팀 기록. 지우지 않는다 */
  let hseq = 1;
  App.appLog = (a, kind, text, by, at) => { a.history.unshift({ id: 'H' + hseq++, kind, at: at || App.nowStamp(), text, by: by || App.me().name }); };
  D.applications.forEach((a) => {
    a.history = [];
    a.hidden = false;
    App.appLog(a, '신청', `${App.ro(a.route)} 신청했어요`, '사장님', `${a.appliedAt} 10:05`);
  });
  /* 예시: 반려 뒤 고쳐서 다시 제출한 건, 반려 보관 중인 건, 숨긴 반려 건 */
  const byStatus = (st) => D.applications.filter((a) => a.status === st);
  const re = byStatus('승인 대기')[1];
  if (re) {
    App.appLog(re, '반려', '사업자등록증 상호가 매장명과 달라요', '김도윤', `${App.addDays(re.appliedAt, 1)} 15:10`);
    App.appLog(re, '알림톡', '반려 사유를 알림톡으로 보냈어요', '자동 발송', `${App.addDays(re.appliedAt, 1)} 15:10`);
    App.appLog(re, '재제출', '사장님이 반려 건을 고쳐 다시 제출했어요', '사장님', `${App.addDays(re.appliedAt, 2)} 09:40`);
  }
  byStatus('작성 중').slice(0, 2).forEach((a, i) => {
    a.status = '반려';
    a.rejectReason = i === 0 ? '사업자등록증의 업종이 음식점이 아니에요' : '같은 매장으로 이미 신청한 건이 있어요';
    App.appLog(a, '반려', a.rejectReason, '이서영', `${App.addDays(a.appliedAt, 1)} 11:20`);
    App.appLog(a, '알림톡', '반려 사유를 알림톡으로 보냈어요', '자동 발송', `${App.addDays(a.appliedAt, 1)} 11:20`);
    if (i === 1) {
      a.hidden = true;
      App.appLog(a, '숨김', '중복 신청이라 목록에서 숨겨요', '이서영', `${App.addDays(a.appliedAt, 2)} 10:00`);
    }
  });
  D.applications.sort((a, b) => (a.appliedAt < b.appliedAt ? 1 : -1));
  App.appBy = (id) => D.applications.find((a) => a.id === id);
  App.nextStoreCode = () => 'QR' + (Math.max(...D.stores.map((s) => Number(s.code.slice(2)))) + 1);

  /* 사장님 가입 화면(signup.html)에서 보낸 신청. 서버가 없어 같은 브라우저의 localStorage로 주고받는다
     qro.signups: 사장님이 보낸 신청, qro.signupStores: 그 신청을 승인해 만든 매장(새로고침해도 남게) */
  App.SIGNUP_KEY = 'qro.signups';
  App.SIGNUP_STORE_KEY = 'qro.signupStores';
  const readLS = (k) => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } };
  const b0 = App.brand('b0');
  function fromSignup(x) {
    const at = `${App.TODAY} ${x.time}`;
    const consents = (x.terms || []).map((name) => ({ name, at }));
    const base = { id: x.id, route: '홈페이지 가입', appliedAt: App.TODAY, consents, history: [], hidden: false, fromSignup: true };
    let a;
    if (x.kind === 'consult') {
      const c = x.consult;
      a = { ...base, storeName: c.org, bizNo: '-', status: '상담 필요', owner: c.name, phone: c.phone,
        answer: x.who === '매장 사장님이에요' ? `${x.who} / ${x.noBiz ? '사업자등록 전이에요' : x.where}` : x.who,
        consult: { contact: c.phone, org: c.org, period: c.period || '-', count: Number(String(c.count || '').replace(/\D/g, '')) || 1, memo: c.memo || '' },
        stages: ['done', 'wait', 'wait', 'wait', 'wait', 'wait', 'wait', 'wait'], docs: [] };
    } else {
      const st = x.store;
      /* 사장님이 고른 바꾸고 싶은 주문은 운영 형태 초깃값으로만 쓴다. 운영 형태는 운영팀이 정한다 */
      const ways = x.ways || [];
      /* 셀프 가입은 쓰는 방식을 묻지 않는다. 운영 형태는 승인한 뒤 매장 상세에서 정한다 (2026-12-17 결정) */
      const opForm = ways.length ? App.goalOpForm(ways) : null;
      const docs = DOCS.map((d) => ({ name: d, status: x.docs.includes(d) ? '제출' : '미제출', at: x.docs.includes(d) ? App.TODAY : null }));
      /* 셀프 가입은 사장님이 가입을 마치면 승인 대기로 들어오고, 운영팀이 사장님과 소통한 뒤 승인하면 매장이 된다 (2026-12-16 결정). 서류는 나중에 올려도 된다 */
      a = { ...base, storeName: st.storeName, bizNo: st.bizNo, status: x.instant || x.docs.length === DOCS.length ? '승인 대기' : '작성 중', signup: x.instant ? x : null,
        owner: st.owner, phone: st.phone, phoneAuth: !!x.auth, answer: '매장 사장님이에요 / 한곳에 고정된 매장이에요',
        loginId: x.account ? x.account.loginId : null,
        ways, opForm, payTiming: !opForm || opForm === '비주문형' ? null : opForm === '먹고가기' ? '나중에 결제' : '주문할 때 결제',
        stages: ['done', 'wait', 'wait', 'wait', 'wait', 'wait', 'wait', 'wait'], contract: '미요청', docs,
        assign: { companyId: b0.companyId, brandId: b0.id, manageOrg: '서비스운영팀', salesAttr: 'direct', cls: '매장용', billingType: '구독형', plan: x.plan && x.plan.name ? x.plan.name : '베이직', tier: '일반', softpay: '', sales: '', start: '', end: '', reason: '' },
        tierVerified: false, wantBilling: null };
    }
    App.appLog(a, '신청', '홈페이지 가입으로 신청했어요', '사장님', at);
    return a;
  }
  /* 가입 답(바꾸고 싶은 주문)을 운영 형태로 바꾼다. 예전 답(먹고 가요/포장해 가요)도 읽는다 */
  App.goalOpForm = (w) => w.includes('QR로 주문 및 결제 받기') || w.includes('카운터 주문 개선하기') || w.includes('카운터 줄 줄이기') ? '포장하기' : w.includes('QR로 메뉴판만 보여 주기') || w.includes('메뉴판 개선하기') || w.includes('메뉴만 보여 주기') ? '비주문형' : w.includes('자리에서 주문받기') || w.includes('매장에서 먹고 가요') || !w.length ? '먹고가기' : '포장하기';
  /* 사장님사이트 초기 설정은 먹고가기/포장 여부로 읽으므로 새 답을 그 형태로 옮긴다 */
  App.legacyWays = (w) => w.includes('자리에서 주문받기') ? ['매장에서 먹고 가요'] : w.includes('QR로 주문 및 결제 받기') || w.includes('카운터 주문 개선하기') || w.includes('카운터 줄 줄이기') ? ['포장해 가요'] : w.includes('QR로 메뉴판만 보여 주기') || w.includes('메뉴판 개선하기') || w.includes('메뉴만 보여 주기') ? [] : w;
  /* 셀프 가입 신청을 승인할 때 가입 때 받은 값(요금제, 카드, 서류)으로 매장을 만든다 */
  App.signupStore = function instantStore(x, code) {
    const st = x.store;
    const ways = x.ways || [];
    const opForm = ways.length ? App.goalOpForm(ways) : null;
    const plan = D.plans.find((p) => p.name === x.plan.name) || D.plans[0];
    const at = `${App.TODAY} ${x.time}`;
    const s = {
      code, name: st.storeName, signName: st.storeName, bizNo: st.bizNo, subBizNo: st.subNo || '', brandId: b0.id, groupIds: [], cls: '매장용', billingType: '구독형',
      /* 매장 정보 및 사업자 확인은 가입 때 사업자등록번호 조회로 완료한다. 서류는 이 단계의 조건이 아니다 (2026-12-16 결정) */
      /* 카드 등록까지 마쳐 이용료 결제수단 등록은 끝났다. 새 매장은 비주문형 또는 선불로 시작한다. 후불은 결제 흐름 개발 전까지 열지 않는다 (2026-12-16 결정)
         선불은 가입 서류 첨부 단계에서 통장 사본 및 대표자 신분증을 받았으므로 선불 결제 신청 단계는 결제사 심사를 기다리는 대기다. 비주문형은 선불 결제 신청 및 첫 주문 확인이 해당 없음 */
      opForm, payTiming: !opForm || opForm === '비주문형' ? null : '주문할 때 결제', needPrepay: !!opForm && opForm !== '비주문형',
      stages: ['done', 'done', 'done', 'wait', 'done', opForm === '비주문형' ? 'na' : 'wait', 'wait', opForm === '비주문형' ? 'na' : 'wait'], ways,
      bizCheckedAt: App.TODAY, installDate: null, bizStatus: '영업중', payStatus: '-', plan: { ...plan }, payMethod: `카드 ****${x.card}`,
      tier: '일반', policyId: null, overrides: {}, feePending: null, salesAttr: { type: 'direct' }, manageOrg: '서비스운영팀',
      owner: st.owner, phone: st.phone, contactHours: '-', address: '-', pos: '사용 안 함', loginId: x.account ? x.account.loginId : null,
      createdAt: App.TODAY, training: null, qrShip: null, serviceStatus: '이용 중', bills: [], logs: [], fromSignup: true,
      /* 가입 때 올린 사업자등록증은 사장님사이트 매장 정보에 올렸음으로 보인다 */
      signupBizDoc: (x.docs || []).includes('사업자등록증') ? ((x.docFiles || {})['사업자등록증'] || '사업자등록증') : null,
      /* 선불로 가입하며 올린 결제사 심사 서류. 사장님사이트 선불 결제 신청은 '서류 제출'로 시작한다 */
      signupPrepay: opForm !== '비주문형' && ['통장 사본', '대표자 신분증'].every((k) => (x.docs || []).includes(k)) ? { '통장 사본': (x.docFiles || {})['통장 사본'] || '통장 사본', '대표자 신분증': (x.docFiles || {})['대표자 신분증'] || '대표자 신분증' } : null,
    };
    s.logs.unshift({ id: App.nextLogId(), kind: '신청', at, text: `홈페이지에서 가입하고 ${plan.name} 요금제 및 카드를 등록했어요 (신청 번호 ${x.id})`, by: '사장님' });
    return s;
  };
  /* 승인 전인 셀프 가입 아이디: 사장님사이트 로그인에서 확인 중이라고 알린다 */
  App.pendingSignupLogin = (loginId) => readLS(App.SIGNUP_KEY).some((x) => x.instant && x.account && x.account.loginId === String(loginId).trim() && !readLS(App.SIGNUP_STORE_KEY).some((y) => y.appId === x.id));
  /* 새로 들어온 신청 수를 돌려준다. 가입 화면에서 지운 신청은 목록에서도 뺀다 */
  App.loadSignups = () => {
    const list = readLS(App.SIGNUP_KEY);
    const done = new Set(readLS(App.SIGNUP_STORE_KEY).map((x) => x.appId));
    const ids = new Set(list.map((x) => x.id));
    for (let i = D.applications.length - 1; i >= 0; i--) if (D.applications[i].fromSignup && !ids.has(D.applications[i].id)) D.applications.splice(i, 1);
    let added = 0;
    list.forEach((x) => {
      if (done.has(x.id) || D.applications.some((a) => a.id === x.id)) return;
      D.applications.unshift(fromSignup(x));
      added++;
    });
    return added;
  };
  App.signupStoreOf = (appId) => { const x = readLS(App.SIGNUP_STORE_KEY).find((y) => y.appId === appId); return x ? App.storeBy(x.store.code) || x.store : null; };
  App.signupAppOf = (code) => { const x = readLS(App.SIGNUP_STORE_KEY).find((y) => y.store && y.store.code === code); return x ? x.appId : null; };
  App.saveSignupStore = (appId, store) => {
    const all = readLS(App.SIGNUP_STORE_KEY);
    all.push({ appId, store });
    localStorage.setItem(App.SIGNUP_STORE_KEY, JSON.stringify(all));
  };
  readLS(App.SIGNUP_STORE_KEY).forEach((x) => { if (!D.stores.some((s) => s.code === x.store.code)) D.stores.unshift(x.store); });
  App.loadSignups();
  window.addEventListener('storage', (e) => {
    if (e.key !== App.SIGNUP_KEY && e.key !== null) return;
    const n = App.loadSignups();
    if (n) App.toast(`사장님 가입 화면에서 새 가입이 ${n}건 들어왔어요`);
    App.render();
  });
})();
