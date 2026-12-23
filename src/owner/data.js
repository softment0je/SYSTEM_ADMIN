/* 사장님사이트 데이터
   매장 값(소속, 과금, 운영 단계, 이용료, QR카드)은 관리자사이트와 같은 목 데이터(src/data)를 읽고, 바꾼 값은 ownerSync 로 함께 보낸다
   사장님만 쓰는 값(매장 소개, 주문 받는 방식, 메뉴, 직원 계정, 문의 등)은 qro.owner.<매장식별코드> 에 둔다 */
(function () {
  const D = App.data;
  const O = (App.owner = {});
  const read = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
  const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
  const SESSION = 'qro.ownerSession';

  /* 로그인: 가입 때 정한 아이디가 사장님사이트 계정이다. 비밀번호는 저장하지 않아 프로토타입에서는 아이디만 맞으면 들어간다 (결정 45)
     ?id=신청번호 또는 ?code=매장식별코드 로 열면 그 매장으로 로그인한 상태로 연다. 아무것도 없으면 마지막 가입으로 연다 */
  const signups = () => read('qro.signups', []).filter((x) => x.kind !== 'consult' && x.instant);
  const codeOfSignup = (x) => { const st = x && App.signupStoreOf(x.id); return st ? st.code : null; };
  O.loginIds = () => D.stores.filter((s) => s.loginId).map((s) => ({ id: s.loginId, code: s.code }));
  O.resolve = () => {
    const q = new URLSearchParams(location.search);
    const sess = read(SESSION, null);
    let code = null;
    let via = null;
    if (q.get('code') && App.storeBy(q.get('code'))) { code = q.get('code'); via = 'admin'; }
    else if (q.get('id')) { code = codeOfSignup(signups().find((x) => x.id === q.get('id'))); via = 'signup'; }
    else if (sess && sess.code && App.storeBy(sess.code)) { code = sess.code; via = sess.via; }
    else if (!sess || !sess.out) { const list = signups(); code = codeOfSignup(list[list.length - 1]); via = 'signup'; }
    if (code) write(SESSION, { code, via });
    O.code = code;
    O.via = via;
  };
  O.login = (loginId) => {
    const hit = O.loginIds().find((x) => x.id === loginId.trim());
    if (!hit) return false;
    write(SESSION, { code: hit.code, via: 'login' });
    O.code = hit.code; O.via = 'login';
    O.load();
    return true;
  };
  O.logout = () => { write(SESSION, { out: true }); O.code = null; history.replaceState(null, '', location.pathname + '#/login'); };

  O.store = () => App.storeBy(O.code);
  O.TODAY = App.TODAY;

  /* 매장 값 바꾸기: 관리자사이트도 같은 값을 보도록 ownerSync 에 남긴다 */
  let logSeq = 1;
  O.set = (fields) => App.syncPatch(O.code, (p) => { Object.assign(p.fields, JSON.parse(JSON.stringify(fields))); });
  O.log = (kind, text) => App.syncPatch(O.code, (p) => { p.logs.push({ id: `OL-${O.code}-${Date.now()}-${logSeq++}`, kind, at: App.nowStamp(), text, by: O.via === 'admin' ? '운영팀' : '사장님' }); });
  O.bill = (b) => App.syncPatch(O.code, (p) => { p.bills.push(b); });
  O.qr = (qc, v) => App.syncPatch(O.code, (p) => { p.qrs[qc] = { ...(p.qrs[qc] || {}), ...v }; });

  /* 사장님만 쓰는 값 */
  const KEY = () => 'qro.owner.' + O.code;
  O.save = () => write(KEY(), O.st);
  O.load = () => {
    const s = O.store();
    if (!s) { O.st = null; return; }
    O.st = read(KEY(), null) || seed(s);
    /* 관리자사이트는 카드가 없을 때 '결제수단 등록 전' 문구를 넣어 둔다. 사장님사이트에서는 등록 전으로 본다 */
    if (s.payMethod === '결제수단 등록 전') s.payMethod = null;
    /* 관리자사이트에서 PG Key를 넣으면 주문할 때 결제 신청 완료로 따라온다 */
    if (s.pgKeys && O.st.prepay && O.st.prepay.status !== '계약 완료') { O.st.prepay = { ...O.st.prepay, status: '계약 완료', doneAt: s.pgKeys.at }; O.save(); }
    /* 계정 역할은 사장님과 직원 둘뿐이다. 전에 저장한 매니저 계정은 직원으로 본다 (2026-12-14) */
    if (O.st.staff && O.st.staff.some((r) => r.role === '매니저')) { O.st.staff.forEach((r) => { if (r.role === '매니저') r.role = '직원'; }); O.save(); }
    /* 테이블은 관리자사이트와 같은 목록을 쓴다 (QR-107) */
    if (s.tables) O.st.tables = s.tables.map((t) => ({ ...t }));
    else if (O.st.tables.length) s.tables = O.st.tables.map((t, i) => ({ no: i + 1, on: true, ...t }));
    App.onTablesSaved = (x, tables) => { if (x.code === s.code) { O.st.tables = tables.map((t) => ({ ...t })); O.save(); } };
    O.orders = makeOrders(s);
  };
  /* 기업 일괄 청구 매장: 이용료는 기업이 소속 매장 몫을 한꺼번에 결제한다 (기준서 결제 주체) */
  O.corp = (s = O.store()) => App.corpBill(s);
  O.reset = () => { localStorage.removeItem(KEY()); App.syncClear(O.code); location.reload(); };

  const ways = (s) => (s.ways && App.legacyWays(s.ways)) || (s.opForm === '포장하기' ? ['포장해 가요'] : s.opForm === '먹고가기' ? ['매장에서 먹고 가요'] : ['매장에서 먹고 가요', '포장해 가요']);
  function seed(s) {
    const w = ways(s);
    const mode = s.opForm === '픽업' || s.opForm === '포장하기' ? 'pickup' : s.opForm === '비주문형' ? 'menu' : 'table';
    const sample = !s.fromSignup;
    return {
      profile: {
        displayName: s.signName || s.name, address: s.address === '-' ? '' : s.address, intro: '', link: '',
        hours: [{ id: 1, days: ['월', '화', '수', '목', '금'], open: '10:00', close: '21:00', last: '20:30' }, { id: 2, days: ['토', '일'], open: '11:00', close: '20:00', last: '19:30' }],
        holidays: [],
      },
      bizDoc: sample ? { name: '사업자등록증.pdf', at: s.createdAt || App.TODAY } : s.signupBizDoc ? { name: s.signupBizDoc, at: s.createdAt || App.TODAY } : null,
      settleAcc: sample ? { bank: '신한은행', last4: '1234', holder: s.owner, at: s.createdAt || App.TODAY, verified: true } : null,
      settleAccLog: [],
      setup: {
        mode, eat: mode === 'menu' ? false : w.includes('매장에서 먹고 가요') || !w.length, take: mode === 'menu' ? false : w.includes('포장해 가요') || mode === 'pickup',
        payEat: s.payTiming === '주문할 때 결제' ? 'now' : 'later', payTake: s.payTiming === '주문할 때 결제' ? 'now' : 'later',
        callNo: { type: 'phone4', start: 1, end: 999, digits: 3, reset: '05:00' },
      },
      flow: null,
      staffCall: { on: true, voice: true, print: false, items: ['물', '앞접시', '수저', '물티슈'] },
      staff: [{ id: 'S1', role: '사장님', loginId: s.loginId || '-', name: s.owner, phone: s.phone, on: true, at: s.createdAt || App.TODAY }]
        .concat(sample ? [{ id: 'S2', role: '직원', loginId: s.code.toLowerCase() + 'st02', name: '김직원', phone: '010-2345-6789', on: true, at: s.createdAt || App.TODAY }, { id: 'S3', role: '직원', loginId: s.code.toLowerCase() + 'st01', name: '이직원', phone: '010-3456-7890', on: true, at: s.createdAt || App.TODAY }] : []),
      cats: sample ? SAMPLE_CATS.map((c) => ({ ...c })) : [],
      menus: sample ? SAMPLE_MENUS.map((m) => ({ ...m, at: '2026-11-02 10:00' })) : [],
      optGroups: sample ? SAMPLE_OPTS.map((g) => ({ ...g, items: g.items.map((i) => ({ ...i })) })) : [],
      prep: {},
      trans: { langs: ['영어', '중국어(간체)', '일본어'], saved: sample ? Object.fromEntries(SAMPLE_MENUS.slice(0, 6).map((m) => [m.id, { 영어: '2026-11-03 09:00', '중국어(간체)': '2026-11-03 09:00', 일본어: '2026-11-03 09:00' }])) : {} },
      inquiries: [],
      prepay: s.signupPrepay && s.stages[5] === 'wait' ? { status: '서류 제출', at: s.createdAt || App.TODAY, docs: { ...s.signupPrepay } } : s.fromSignup && s.stages[5] === 'wait' ? null : s.payTiming === '주문할 때 결제' ? { status: '계약 완료', at: s.createdAt || App.TODAY } : null,
      qrReq: [],
      tables: mode === 'table' && s.installDate ? Array.from({ length: 6 }, (_, i) => ({ id: 'T' + (i + 1), name: `테이블 ${i + 1}`, area: i < 4 ? '1층' : '2층', seats: 4 })) : [],
      done: {},
    };
  }

  /* 예시 메뉴: 관리자사이트에서 연 기존 매장에만 넣는다. 가입한 매장은 사장님이 직접 등록한다 */
  const SAMPLE_CATS = [{ id: 'C1', name: '커피', color: '#1654DC' }, { id: 'C2', name: '음료', color: '#11893E' }, { id: 'C3', name: '디저트', color: '#B05F00' }];
  const M = (id, cat, name, price, cook, ten, desc = '') => ({ id, cat, name, price, desc, cook, ten, sold: false, hidden: false, opts: [] });
  const SAMPLE_MENUS = [
    M('M1', 'C1', '아메리카노', 4000, 2, 8), M('M2', 'C1', '카페라떼', 4500, 3, 10), M('M3', 'C1', '바닐라라떼', 5000, 3, 11), M('M4', 'C1', '콜드브루', 4800, 1, 5),
    M('M5', 'C2', '자몽에이드', 5500, 3, 12), M('M6', 'C2', '유자차', 5000, 2, 8), M('M7', 'C2', '딸기우유', 5800, 3, 12),
    M('M8', 'C3', '치즈케이크', 6500, 1, 6), M('M9', 'C3', '크로플', 5500, 6, 25), M('M10', 'C3', '마들렌', 2800, 1, 4),
  ].map((m) => ({ ...m, opts: m.cat === 'C1' ? ['G1', 'G2'] : [] }));
  const SAMPLE_OPTS = [
    { id: 'G1', name: '온도', required: true, multi: false, items: [{ name: 'HOT', price: 0 }, { name: 'ICE', price: 0 }] },
    { id: 'G2', name: '샷 추가', required: false, multi: true, items: [{ name: '1샷 추가', price: 500 }, { name: '2샷 추가', price: 1000 }] },
  ];

  /* 주문: 설치일부터 오늘까지 메뉴로 만든 결정적 목 데이터. 메뉴가 없거나 설치 전이면 주문이 없다
     진행 중 주문은 수락 전, 준비 중, 준비완료 뒤 전달 전, 나중에 결제 계산 전을 모두 센다 (기준서 설정 변경 안전 기준) */
  O.IN_PROGRESS = ['수락 전', '준비 중', '준비완료', '계산 전'];
  function makeOrders(s) {
    const st = O.st;
    if (!s.installDate || !st.menus.length) return [];
    const r = App.rng(Number(s.code.slice(2)) * 31 + st.menus.length);
    const int = (a, b) => a + Math.floor(r() * (b - a + 1));
    const pick = (a) => a[Math.floor(r() * a.length)];
    const from = App.diffDays(s.installDate, App.TODAY) > 62 ? App.addDays(App.TODAY, -62) : s.installDate;
    const live = st.menus.filter((m) => !m.hidden);
    const prepay = s.payTiming === '주문할 때 결제';
    /* 손님 결제수단 선택 항목 키 (D.checkoutMethods). 준비 중인 항목과 이 매장이 받을 수 없는 항목은 주문이 없다 */
    const feeOn = Object.fromEntries(App.feeOf(s).rows.map((x) => [x.key, x.on]));
    const all = ['card', 'card', 'card', 'cardnum', 'kakao', 'kakao', 'naver', 'toss', 'intlcard', 'paypal'];
    const ok = all.filter((k) => App.checkout(k).fee.some((f) => feeOn[f]));
    const methods = ok.length ? ok : ['card'];
    const out = [];
    let seq = 1;
    for (let d = from; d <= App.TODAY; d = App.addDays(d, 1)) {
      const wd = new Date(d + 'T00:00:00').getDay();
      const n = d === App.TODAY ? int(9, 14) : int(wd === 0 || wd === 6 ? 22 : 12, wd === 0 || wd === 6 ? 38 : 26);
      for (let i = 0; i < n; i++) {
        const h = int(10, 20);
        const items = Array.from({ length: int(1, 3) }, () => { const m = pick(live); return { name: m.name, qty: int(1, 2), price: m.price }; });
        const amount = items.reduce((t, x) => t + x.price * x.qty, 0);
        const type = st.setup.mode === 'pickup' ? (st.setup.eat && st.setup.take ? pick(['먹고가기', '포장하기']) : st.setup.take ? '포장하기' : '먹고가기') : st.setup.take && r() < 0.22 ? '포장하기' : '먹고가기';
        const where = type === '포장하기' || st.setup.mode === 'pickup' ? `호출 ${String(int(1, 300)).padStart(3, '0')}` : `테이블 ${int(1, 6)}`;
        const now = prepay || (type === '포장하기' && st.setup.payTake === 'now');
        let status = r() < 0.025 ? '취소' : '전달완료';
        if (d === App.TODAY && i >= n - 3 && s.bizStatus === '영업중') status = pick(O.IN_PROGRESS.filter((x) => now ? x !== '계산 전' : true));
        out.push({
          id: `${d.replace(/-/g, '').slice(2)}-${String(seq++).padStart(4, '0')}`, date: d, time: `${String(h).padStart(2, '0')}:${String(int(0, 59)).padStart(2, '0')}`,
          type, where, items, amount, pay: now ? '주문할 때 결제' : type === '포장하기' ? '받아 갈 때 결제' : '나갈 때 계산', method: now ? pick(methods) : null, status,
        });
      }
    }
    return out.sort((a, b) => (a.date + a.time < b.date + b.time ? 1 : -1));
  }
  O.remakeOrders = () => { O.orders = makeOrders(O.store()); };
  O.inProgress = () => (O.orders || []).filter((o) => O.IN_PROGRESS.includes(o.status));

  /* 주문 흐름을 바꾸는 설정은 영업중이 아니고 진행 중 주문 0건일 때만 바꾼다 (기준서 설정 변경 안전 기준)
     지금 영업중이 아닌 상태는 일시중지 및 영업종료다. 설치 전 매장은 주문이 들어오지 않으므로 바로 바꿀 수 있다 */
  O.flowLock = () => App.flowLockOf(O.store(), O.inProgress().length);
  O.stepLock = () => App.stepLockOf(O.store(), O.inProgress().length);

  /* 결제 수수료: 사장님사이트에는 결제수단별 합산 한 줄만 보여 준다 (기준서 수수료). 나중에 결제만 쓰는 구독형 매장은 결제 수수료가 없다 */
  O.fee = () => App.feeOf(O.store());
  /* 결제수단 선택 항목의 수수료: 간편결제는 카드 수수료를 기준으로 셈한다 */
  O.feeRate = (k) => { const m = App.checkout(k); const rows = O.fee().rows; const row = m && m.fee.map((f) => rows.find((x) => x.key === f)).find((x) => x && x.on && x.total != null); return row ? row.total : null; };
  O.methodName = (k) => (k ? App.checkout(k).name : '카운터 결제');

  /* 매장이 지금 막혀 있는 이유: 결제 실패, 해지, 계약 만료는 새 주문을 막는다 (기준서 매장 상태별 제한) */
  O.blocks = () => {
    const s = O.store();
    const out = [];
    /* 카드 결제 매장의 카드 미등록: 모든 화면 맨 위 안내 띠 (개발명세 7.10). 기업 일괄 청구, 결제 실패, 지자체 차단 매장은 다른 띠로 안내 */
    const sub = `subscribe.html?code=${encodeURIComponent(s.code)}`;
    const noCard = !s.payMethod || s.payMethod === '결제수단 등록 전';
    if (s.billingType === '구독형' && noCard && !App.corpBill(s) && s.payStatus !== '결제 실패' && !s.govBlock && s.serviceStatus !== '해지' && s.serviceStatus !== '해지 예약') {
      out.push({ all: true, tone: 'warn', text: s.conv ? `${App.fmt.date(s.conv.firstPay)}에 첫 이용료가 결제돼요. 카드를 등록해 주세요` : '이용료 카드를 등록해 주세요. 무료 기간이 끝나면 등록한 카드로 결제돼요', action: { label: '카드 등록', href: sub } });
    }
    if (s.govBlock) out.push({ tone: 'bad', text: `지자체 사업 무료 기간이 끝나 새 주문을 받을 수 없어요. ${[!s.gov.signedAt ? '서비스 계약서 작성' : '', noCard ? '카드 등록' : ''].filter(Boolean).join('과 ')}을 마치면 바로 다시 이용할 수 있어요`, action: noCard ? { label: '카드 등록', href: sub } : null });
    if (!s.installDate) out.push({ tone: 'brand', text: '설치를 마치면 주문을 받을 수 있고, 그 전에 메뉴와 주문 설정을 미리 준비할 수 있어요' });
    if (s.payStatus === '결제 실패' && !App.convGrace(s) && !App.isB2C(s)) out.push({ tone: 'warn', text: `${App.fmt.date(s.failedOn)} 이용료가 결제되지 않았지만 서비스는 계속 이용할 수 있어요`, action: { label: '이용료 결제', href: `paylink.html?code=${encodeURIComponent(s.code)}` } });
    else if (s.payStatus === '결제 실패' && App.convGrace(s)) out.push({ tone: 'warn', text: `${App.fmt.date(s.failedOn)} 첫 이용료가 결제되지 않았어요`, action: { label: '이용료 결제', href: `paylink.html?code=${encodeURIComponent(s.code)}` } });
    else if (s.payStatus === '결제 실패') out.push({ tone: 'bad', text: `${App.fmt.date(s.failedOn)} 이용료가 결제되지 않아 서비스를 이용할 수 없어요. 결제하면 바로 다시 이용할 수 있어요`, action: { label: '이용료 결제', href: `paylink.html?code=${encodeURIComponent(s.code)}` } });
    /* 전자결제 계약 전에는 주문을 받지 않는다. 후불은 결제 흐름 개발 전까지 새 매장에 열지 않아 '나중에 결제로 먼저 받기'는 두지 않는다 (2026-12-16 결정) */
    if (O.prepayWait(s)) out.push({ tone: 'warn', text: O.st.prepay ? '결제사 심사를 마치면 주문할 때 결제로 주문을 받을 수 있어요' : '사업자등록증, 통장 사본, 대표자 신분증을 올리면 결제사 심사를 시작하고, 심사를 마치면 주문을 받을 수 있어요', action: { label: O.st.prepay ? '신청 내용 보기' : '서류 올리기', href: '#/billing?tab=prepay' } });
    if (s.serviceStatus === '해지 예약') out.push({ tone: 'warn', text: `${App.fmt.date(s.cancelAt)}까지 쓰고 이용을 마쳐요` });
    if (s.serviceStatus === '해지') out.push({ tone: 'bad', text: '해지한 매장이라 새 주문을 받지 않아요' });
    { const st = App.stopOf(s); if (st) out.push({ tone: 'bad', text: st.corp ? '본사 이용료가 결제되지 않아 새 주문을 받지 않으니 본사에 문의해 주세요' : '사용이 중지되어 지금은 주문을 받을 수 없으니 고객센터로 문의해 주세요' }); }
    if (App.contractExpired(s)) out.push({ tone: 'bad', text: '계약 기간이 끝나 지금은 주문을 받을 수 없고, 다시 쓰려면 고객센터로 문의해 주세요' });
    return out;
  };
  O.prepayWait = (s = O.store()) => s.opForm !== '비주문형' && s.payTiming === '주문할 때 결제' && s.stages[5] === 'wait';
  O.canOrder = () => { const s = O.store(); return !!s.installDate && !O.prepayWait(s) && (s.payStatus !== '결제 실패' || App.failOpen(s)) && s.serviceStatus !== '해지' && !App.contractExpired(s) && !App.coStopped(s); };
})();
