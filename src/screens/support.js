/* 손님, 혜택, 개발 전용 (2026-12-10, 레거시 대조 막힘 항목)
   기준서 이관 표 기준:
   회원 정보(손님)  개인정보가 담긴 목록의 엑셀 내려받기는 사유를 받고 기록
   쿠폰, 팝업, 배너, 리뷰, 푸시  내부관리자 혜택 관리, 콘텐츠 관리를 그대로 이관. 사장님사이트로 옮길 기능은 세부 기획에서 정함
   개발 전용(배치, 로그, 통화 환율, 전역설정, 알림문자)과 결정 전 메뉴(오프pg운영매장정보, 수집 매장, 카카오 파트너 정보, 룰렛, 매거진)는 그대로 이관
   세부 권한과 예외는 기본값으로 두고 개발하면서 맞춘다 */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;
  const r = App.rng(20261210);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const pad = (n) => String(n).padStart(2, '0');
  const ago = (d, h) => `${App.addDays(App.TODAY, -d)} ${pad(h)}:${pad(int(0, 59))}`;
  const live = D.stores.filter((s) => s.serviceStatus !== '해지' && s.installDate);
  const storeCell = (code) => { const s = App.storeBy(code); return s ? html`<a class="cell-link" href="#/stores/${s.code}">${s.name}</a>` : '-'; };
  const brandOf = (code) => { const s = App.storeBy(code); return s ? App.brand(s.brandId) : null; };
  const companyOf = (code) => { const b = brandOf(code); return b ? App.company(b.companyId) : null; };
  const store = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const save = (k, v) => localStorage.setItem(k, JSON.stringify(v));

  /* ================= 회원 정보(손님) ================= */
  const SUR = '김이박최정강조윤장임한오서신권'.split('');
  const GIV = ['민준', '서연', '도윤', '하은', '지호', '수빈', '예준', '지우', '현우', '유진', '태윤', '서영'];
  D.members = Array.from({ length: 64 }, (_, i) => {
    const name = pick(SUR) + pick(GIV);
    const mine = D.orders.filter((o, k) => k % 64 === i).slice(0, 12);
    return {
      id: 'M' + String(20001 + i), name, masked: name[0] + '*' + name.slice(2), phone: `010-****-${int(1000, 9999)}`,
      via: pick(['카카오', '네이버', '휴대폰 번호']), joinedAt: App.addDays(App.TODAY, -int(5, 500)), marketing: r() < 0.4,
      orders: mine.map((o) => o.no), lastAt: mine.length ? mine[0].at : null,
      spent: mine.filter((o) => o.status !== '취소').reduce((t, o) => t + o.amount, 0),
    };
  });
  const DLKEY = 'qro.memberDownloads';
  const DL_REASONS = ['손님 문의 대응', '분쟁 및 환불 확인', '수사기관 요청', '기타(직접 입력)'];
  const downloads = () => store(DLKEY, []);
  const memOrders = (m) => m.orders.map((no) => D.orders.find((o) => o.no === no)).filter(Boolean);
  const askReason = async (what) => {
    const content = html`${ui.field({ label: '내려받는 사유', forId: 'dl-reason', control: ui.select({ id: 'dl-reason', options: DL_REASONS, placeholder: '사유 고르기', w: 'l' }) })}${ui.field({ label: '직접 입력', forId: 'dl-etc', control: ui.input({ id: 'dl-etc', w: 'l', max: 60 }) })}`;
    return App.modal({ title: `${what}을 내려받을까요?`, body: '개인정보가 담긴 파일이에요. 사유와 내려받은 사람을 기록해요', content: content.s || content, ok: '내려받기', onOk: (root) => {
      const v = root.querySelector('#dl-reason').value; const etc = root.querySelector('#dl-etc').value.trim();
      if (!v || (v === '기타(직접 입력)' && !etc)) { App.toast('사유를 골라 주세요', 'info'); return false; }
      return v === '기타(직접 입력)' ? etc : v;
    } });
  };
  const logDl = (what, reason, n) => { const l = downloads(); l.unshift({ at: App.nowStamp(), by: App.me().name, what, reason, n }); save(DLKEY, l.slice(0, 50)); };

  App.screens.members = App.listScreen({
    id: 'mb', menu: 'members', title: '회원 정보', rowKey: 'id',
    tip: ['QR오더로 주문한 손님 회원이에요', '이름과 연락처는 가려서 보여 줘요', '엑셀로 내려받을 때는 사유를 받고 기록해요'],
    rows: () => D.members,
    rowHref: (m) => `#/members/${m.id}`,
    emptyText: '가입한 손님이 없어요',
    headActions: () => ui.button({ label: '엑셀 내려받기', icon: 'download', action: 'mbExcel', disabled: !App.canEdit('members') }),
    filters: [
      { key: 'name', label: '회원번호', type: 'text', get: (m) => m.id },
      { key: 'phone', label: '연락처 뒤 4자리', type: 'text', get: (m) => m.phone.slice(-4), w: 's' },
      { key: 'via', label: '가입 방법', type: 'select', options: ['카카오', '네이버', '휴대폰 번호'], get: (m) => m.via, w: 's' },
      { key: 'store', label: '주문 매장', type: 'text', test: (m, v) => memOrders(m).some((o) => ((App.storeBy(o.store) || {}).name || '').includes(v.trim())) },
      { key: 'joinedAt', label: '가입일', type: 'date', get: (m) => m.joinedAt },
    ],
    columns: () => [
      { key: 'id', label: '회원번호', width: 104, tnum: true },
      { key: 'masked', label: '이름', width: 88 },
      { key: 'phone', label: '연락처', width: 136, tnum: true },
      { key: 'via', label: '가입 방법', width: 104 },
      { key: 'joinedAt', label: '가입일', width: 112, tnum: true, render: (m) => fmt.date(m.joinedAt) },
      { key: 'orders', label: '주문 수', width: 88, num: true, render: (m) => `${m.orders.length}건` },
      { key: 'spent', label: '주문 금액', width: 120, num: true, render: (m) => fmt.won(m.spent) },
      { key: 'lastAt', label: '최근 주문', width: 144, tnum: true, render: (m) => (m.lastAt ? fmt.dt(m.lastAt) : '-') },
      { key: 'marketing', label: '마케팅 수신', width: 104, render: (m) => (m.marketing ? '동의' : '안 함') },
    ],
    below: () => {
      const l = downloads();
      return ui.panel({ title: '내려받기 기록', body: l.length ? ui.table({ rowKey: 'at', rows: l, columns: [{ key: 'at', label: '일시', width: 144, tnum: true, render: (x) => fmt.dt(x.at) }, { key: 'by', label: '내려받은 사람', width: 112 }, { key: 'what', label: '내용', width: 200 }, { key: 'n', label: '건수', width: 80, num: true, render: (x) => `${x.n}건` }, { key: 'reason', label: '사유', width: 240 }] }) : ui.msg('아직 내려받은 기록이 없어요', 'ok') });
    },
    actions: {
      mbExcel: async () => {
        const rows = App.screens.members.filtered();
        const reason = await askReason('회원 목록');
        if (!reason) return;
        logDl('회원 목록', reason, rows.length);
        App.toast(`회원 ${rows.length}건을 내려받았어요`); App.render();
      },
    },
  });

  App.screens.memberDetail = {
    menu: 'members',
    title: '회원 정보',
    render(ctx) {
      const m = D.members.find((x) => x.id === ctx.params.id);
      if (!m) return html`<div class="page">${ui.pageHead({ title: '회원 정보', back: '#/members' })}<div class="panel state-panel">${ui.empty({ icon: 'search', text: '회원을 찾을 수 없어요', action: ui.button({ label: '회원 목록으로', href: '#/members' }) })}</div></div>`;
      const os = memOrders(m);
      return html`<div class="page">${ui.pageHead({ title: `${m.masked} (${m.id})`, back: '#/members' })}
        ${ui.panel({ title: '회원', body: ui.kv([
          { label: '회원번호', value: m.id, num: true }, { label: '이름', value: m.masked }, { label: '연락처', value: m.phone, num: true },
          { label: '가입 방법', value: m.via }, { label: '가입일', value: fmt.date(m.joinedAt), num: true }, { label: '마케팅 수신', value: m.marketing ? '동의' : '안 함' },
        ], 3) })}
        ${ui.panel({ title: '주문 이력', body: ui.table({ rowKey: 'no', rows: os, rowHref: (o) => `#/orders/${o.no}`, empty: ui.empty({ text: '주문한 기록이 없어요' }), columns: [
          { key: 'at', label: '주문일시', width: 144, tnum: true, render: (o) => fmt.dt(o.at) },
          { key: 'no', label: '주문번호', width: 128, tnum: true },
          { key: 'store', label: '매장', width: 180, render: (o) => storeCell(o.store) },
          { key: 'method', label: '주문 방식', width: 104 },
          { key: 'amount', label: '금액', width: 112, num: true, render: (o) => fmt.won(o.amount) },
          { key: 'status', label: '상태', width: 96, render: (o) => ui.badge(o.status) },
        ] }) })}
      </div>`;
    },
  };

  /* ================= 혜택 및 콘텐츠 ================= */
  const BKEY = 'qro.benefits';
  const brandOpts = () => [{ value: '전체', label: '모든 매장' }, ...D.brands.map((b) => ({ value: b.name, label: b.name }))];
  const BEN = {
    coupon: {
      label: '쿠폰', add: '쿠폰 만들기',
      tip: ['브랜드 쿠폰의 할인 부담 주체(소프트먼트, 브랜드, 매장)와 정산 반영 방식은 정해야 해요'],
      fields: [['name', '쿠폰 이름', 'text'], ['target', '쓸 수 있는 곳', 'select', brandOpts], ['discount', '할인 금액(원)', 'num'], ['from', '시작일', 'date'], ['to', '종료일', 'date']],
      seed: () => [['첫 주문 2,000원 할인', '전체', 2000, 48, 31], ['한결국밥 겨울 할인', '한결국밥', 1000, 22, 9], ['다온카페 아메리카노 쿠폰', '다온카페', 1500, 15, 4], ['월 10,000원 자동 충전 쿠폰', '전체', 10000, 120, 87]].map(([name, target, discount, issued, used], i) => ({ id: 'CP' + (i + 1), name, target, discount, from: App.addDays(App.TODAY, -20 + i), to: App.addDays(App.TODAY, 20 + i * 5), issued, used })),
      cols: [['name', '쿠폰 이름', 240], ['target', '쓸 수 있는 곳', 136], ['discount', '할인', 104, (x) => fmt.won(Number(x.discount))], ['period', '기간', 200], ['issued', '발행', 80, (x) => `${x.issued || 0}장`], ['used', '사용', 80, (x) => `${x.used || 0}장`]],
    },
    popup: {
      label: '팝업', add: '팝업 만들기',
      fields: [['name', '제목', 'text'], ['target', '띄울 곳', 'select', brandOpts], ['from', '시작일', 'date'], ['to', '종료일', 'date']],
      seed: () => [['연말 영업시간 안내', '전체'], ['신메뉴 출시', '봄날치킨'], ['설 연휴 휴무 안내', '전체']].map(([name, target], i) => ({ id: 'PP' + (i + 1), name, target, from: App.addDays(App.TODAY, -10 + i * 9), to: App.addDays(App.TODAY, 5 + i * 9) })),
      cols: [['name', '제목', 280], ['target', '띄울 곳', 160], ['period', '기간', 200]],
    },
    banner: {
      label: '배너', add: '배너 만들기',
      fields: [['name', '배너 이름', 'text'], ['target', '띄울 곳', 'select', brandOpts], ['link', '누르면 갈 주소', 'text'], ['from', '시작일', 'date'], ['to', '종료일', 'date']],
      seed: () => [['겨울 시즌 메뉴', '전체', '/event/winter'], ['청춘야시장 지도', '청춘야시장', '/map']].map(([name, target, link], i) => ({ id: 'BN' + (i + 1), name, target, link, from: App.addDays(App.TODAY, -5), to: App.addDays(App.TODAY, 25) })),
      cols: [['name', '배너 이름', 240], ['target', '띄울 곳', 160], ['link', '누르면 갈 주소', 180], ['period', '기간', 200]],
    },
    review: {
      label: '리뷰',
      seed: () => Array.from({ length: 14 }, (_, i) => { const s = live[(i * 7) % live.length]; return { id: 'RV' + (i + 1), code: s.code, star: [5, 4, 5, 3, 5, 2, 4][i % 7], text: ['음식이 빨리 나왔어요', 'QR로 주문하니 편해요', '양이 조금 아쉬워요', '직원분이 친절해요', '결제가 한 번에 안 됐어요', '다음에 또 올게요', '포장이 깔끔해요'][i % 7], at: ago(i, 12 + (i % 8)), hidden: i === 4 }; }),
      cols: [['at', '작성일시', 144, (x) => fmt.dt(x.at)], ['store', '매장', 180, (x) => storeCell(x.code)], ['star', '별점', 72, (x) => `${x.star}점`], ['text', '내용', 320]],
    },
    push: {
      label: '푸시', add: '푸시 보내기',
      fields: [['name', '제목', 'text'], ['target', '받는 손님', 'select', () => [{ value: '마케팅 수신 동의 손님', label: '마케팅 수신 동의 손님' }, ...D.brands.map((b) => ({ value: `${b.name} 주문 손님`, label: `${b.name} 주문 손님` }))]], ['from', '보낼 날짜', 'date']],
      seed: () => [['주말 할인 쿠폰 도착', '마케팅 수신 동의 손님', 1820], ['한결국밥 신메뉴', '한결국밥 주문 손님', 412]].map(([name, target, sent], i) => ({ id: 'PS' + (i + 1), name, target, sent, from: App.addDays(App.TODAY, -3 - i * 4) })),
      cols: [['name', '제목', 280], ['target', '받는 손님', 200], ['from', '보낸 날짜', 112, (x) => fmt.date(x.from)], ['sent', '보낸 수', 96, (x) => (x.sent ? `${x.sent.toLocaleString()}명` : '-')]],
    },
  };
  const benAll = () => {
    const sv = store(BKEY, {});
    return Object.fromEntries(Object.entries(BEN).map(([k, c]) => {
      const base = c.seed();
      const add = (sv[k] || {}).added || [];
      const patch = (sv[k] || {}).patch || {};
      return [k, [...add, ...base].map((x) => ({ ...x, ...(patch[x.id] || {}) }))];
    }));
  };
  const statusOf = (x) => (x.sent != null ? (x.from > App.TODAY ? '보낼 예정' : '보냄') : x.hidden ? '숨김' : !x.from ? '노출' : x.to && x.to < App.TODAY ? '종료' : x.from > App.TODAY ? '예정' : '진행 중');
  const B = { form: null, err: {} };
  App.screens.benefits = {
    menu: 'benefits',
    title: '혜택 및 콘텐츠',
    onEnter() { B.form = null; B.err = {}; },
    render(ctx) {
      const tab = BEN[ctx.params.tab] ? ctx.params.tab : 'coupon';
      const c = BEN[tab];
      const rows = benAll()[tab];
      const can = App.canEdit('benefits');
      const cols = [
        ...c.cols.map(([key, label, width, render]) => ({ key, label, width, render: render || (key === 'period' ? (x) => `${fmt.date(x.from)} ~ ${fmt.date(x.to)}` : undefined) })),
        { key: 'st', label: '상태', width: 96, render: (x) => ui.badge(statusOf(x), statusOf(x) === '진행 중' || statusOf(x) === '노출' ? 'ok' : 'neutral') },
        ...(tab === 'review' ? [{ key: 'act', label: '', width: 112, render: (x) => ui.button({ label: x.hidden ? '다시 보이기' : '숨기기', size: 'sm', action: 'bnHide', value: x.id, disabled: !can }) }] : []),
      ];
      const f = B.form;
      const form = f ? html`<div class="inline-edit"><div class="inline-edit-head"><h3>${c.add}</h3><div class="btn-group">${ui.button({ label: '취소', action: 'bnCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'bnSave' })}</div></div><div class="inline-fields">
        ${c.fields.map(([key, label, type, opts]) => ui.field({ label, forId: 'bn-' + key, error: B.err[key], control: type === 'select' ? ui.select({ id: 'bn-' + key, value: f[key], options: opts(), w: 'm', on: 'bnF', placeholder: '고르기' }) : ui.input({ id: 'bn-' + key, value: f[key], type: type === 'date' ? 'date' : 'text', num: type === 'num', w: type === 'text' ? 'l' : 's', max: 40, on: 'bnF', bad: !!B.err[key] }) }))}
      </div></div>` : '';
      return html`<div class="page">${ui.pageHead({ title: '혜택 및 콘텐츠', tip: ['내부관리자 혜택 관리 및 콘텐츠 관리를 옮긴 화면이에요', '사장님사이트로 옮길 기능은 세부 기획에서 정해요'] })}
        ${ui.tabs(Object.entries(BEN).map(([k, x]) => ({ key: k, label: x.label, href: `#/benefits/${k}` })), tab)}
        ${ui.panel({ title: c.label, tip: c.tip, actions: c.add && !f ? ui.button({ label: c.add, icon: 'plus', variant: 'primary', action: 'bnNew', disabled: !can }) : '', body: html`${form}${ui.table({ rowKey: 'id', rows, columns: cols, empty: ui.empty({ text: `${c.label}이 아직 없어요` }) })}` })}
      </div>`;
    },
    actions: {
      bnNew: () => { const tab = BEN[App.ctx.params.tab] ? App.ctx.params.tab : 'coupon'; B.form = Object.fromEntries(BEN[tab].fields.map(([k, , t]) => [k, t === 'date' ? App.TODAY : ''])); B.err = {}; App.dirty = true; App.render(); },
      bnCancel: () => { B.form = null; B.err = {}; App.dirty = false; App.render(); },
      bnF: (el, v) => { B.form[el.id.slice(3)] = v; delete B.err[el.id.slice(3)]; if (el.tagName === 'SELECT') App.render(); },
      bnSave: () => {
        const tab = BEN[App.ctx.params.tab] ? App.ctx.params.tab : 'coupon';
        const f = B.form;
        BEN[tab].fields.forEach(([k, label, t]) => { if (!String(f[k] || '').trim()) B.err[k] = `${label}을 넣어 주세요`; else if (t === 'num' && isNaN(Number(String(f[k]).replace(/,/g, '')))) B.err[k] = '숫자만 넣어 주세요'; });
        if (f.from && f.to && f.from > f.to) B.err.to = '종료일이 시작일보다 빨라요';
        if (Object.keys(B.err).length) { App.render(); return; }
        const sv = store(BKEY, {}); sv[tab] = sv[tab] || { added: [], patch: {} };
        const row = { id: tab.slice(0, 2).toUpperCase() + Date.now(), ...f, ...(f.discount ? { discount: Number(String(f.discount).replace(/,/g, '')) } : {}), ...(tab === 'coupon' ? { issued: 0, used: 0 } : {}), ...(tab === 'push' ? { sent: 0 } : {}) };
        sv[tab].added.unshift(row); save(BKEY, sv);
        B.form = null; App.dirty = false; App.toast(`${BEN[tab].label}을 저장했어요`); App.render();
      },
      bnHide: (el, id) => {
        const sv = store(BKEY, {}); sv.review = sv.review || { added: [], patch: {} };
        const cur = benAll().review.find((x) => x.id === id);
        sv.review.patch[id] = { hidden: !cur.hidden }; save(BKEY, sv);
        App.toast(cur.hidden ? '리뷰를 다시 보이게 했어요' : '리뷰를 숨겼어요'); App.render();
      },
    },
  };

  /* ================= 개발 전용 및 결정 전 메뉴 ================= */
  const DEV = {
    batch: { label: '배치', cols: [['name', '작업', 240], ['cycle', '주기', 120], ['last', '최근 실행', 144], ['result', '결과', 96]], rows: [['정산 데이터 받기', '매일 06:00', '성공'], ['매출구간 대조', '반기', '성공'], ['이용료 정기 결제', '매일 09:00', '성공'], ['알림톡 발송 결과 받기', '10분마다', '실패'], ['주문 데이터 백업', '매일 03:00', '성공']].map(([name, cycle, result], i) => ({ id: 'BT' + i, name, cycle, result, last: ago(0, 3 + i) })), run: true },
    log: { label: '로그', cols: [['at', '일시', 144], ['level', '구분', 88], ['text', '내용', 420]], rows: Array.from({ length: 12 }, (_, i) => ({ id: 'LG' + i, at: ago(0, 23 - i), level: i % 5 === 3 ? '오류' : '정보', text: i % 5 === 3 ? '알림톡 발송 응답 시간 초과 (재시도 1회)' : ['관리자 로그인', '매장 설정 저장', '주문 결제 승인', '정산 파일 생성'][i % 4] })) },
    rate: { label: '통화 환율', cols: [['cur', '통화', 96], ['rate', '1단위 원화', 128], ['date', '기준일', 112]], rows: [['USD', '1,392.40'], ['JPY', '9.18'], ['CNY', '191.55'], ['EUR', '1,448.10']].map(([cur, rate], i) => ({ id: 'RT' + i, cur, rate, date: App.TODAY })) },
    config: { label: '전역설정', cols: [['key', '설정 이름', 240], ['value', '값', 160], ['desc', '설명', 320]], rows: [['ORDER_TIMEOUT_MIN', '30', '주문 수락 대기 시간(분)'], ['ALIMTALK_ENABLED', 'true', '알림톡 발송 사용'], ['MAX_QR_PER_STORE', '200', '매장당 QR 최대 수'], ['SETTLE_DELAY_DAYS', '3', '정산 영업일(D+N)']].map(([key, value, desc], i) => ({ id: 'CF' + i, key, value, desc })) },
    sms: { label: '알림문자', cols: [['code', '템플릿 코드', 160], ['name', '이름', 240], ['channel', '채널', 96], ['use', '사용', 72]], rows: [['ORD_ACCEPT', '주문 접수 안내', '알림톡'], ['ORD_READY', '준비 완료 안내', '알림톡'], ['BILL_NOTICE', '이용료 결제 예정 안내', '알림톡'], ['CARD_REG', '이용료 카드 등록 안내', '알림톡'], ['PW_RESET', '비밀번호 초기화', '문자']].map(([code, name, channel], i) => ({ id: 'SM' + i, code, name, channel, use: '사용' })) },
    offpg: { label: '오프pg운영매장', pending: true, cols: [['store', '매장', 180], ['tid', 'OffPG TID', 160], ['since', '등록일', 112]], rows: live.slice(0, 4).map((s, i) => ({ id: 'OP' + i, store: s.name, tid: 'KICCOFF' + (40210 + i), since: s.installDate })) },
    collect: { label: '수집 매장', pending: true, cols: [['store', '매장명', 180], ['region', '지역', 160], ['source', '수집 경로', 120]], rows: [['을지로 노포식당', '서울 중구', '지도 검색'], ['연남 브런치', '서울 마포구', '영업 리스트'], ['해운대 횟집', '부산 해운대구', '지도 검색']].map(([store, region, source], i) => ({ id: 'CL' + i, store, region, source })) },
    kakao: { label: '카카오 파트너 정보', pending: true, cols: [['store', '매장', 180], ['channel', '카카오톡 채널', 200], ['linked', '연결일', 112]], rows: live.slice(5, 8).map((s, i) => ({ id: 'KK' + i, store: s.name, channel: '@' + s.code.toLowerCase(), linked: s.installDate })) },
    roulette: { label: '룰렛', pending: true, cols: [['name', '이벤트', 220], ['prize', '경품', 200], ['period', '기간', 200]], rows: [{ id: 'RL0', name: '청춘야시장 룰렛', prize: '음료 무료, 1,000원 할인', period: '2026.10.01 ~ 2026.10.31' }] },
    magazine: { label: '매거진', pending: true, cols: [['title', '제목', 320], ['at', '게시일', 112]], rows: [{ id: 'MG0', title: '사장님 인터뷰: 테이블 회전율을 올린 방법', at: '2026.09.12' }, { id: 'MG1', title: '겨울 메뉴 사진 잘 찍는 법', at: '2026.11.03' }] },
  };
  App.screens.dev = {
    menu: 'dev',
    title: '개발 전용 메뉴',
    render(ctx) {
      const tab = DEV[ctx.params.tab] ? ctx.params.tab : 'batch';
      const c = DEV[tab];
      const cols = [...c.cols.map(([key, label, width]) => ({ key, label, width, render: ['since', 'linked', 'date'].includes(key) ? (x) => fmt.date(x[key]) : key === 'at' || key === 'last' ? (x) => (String(x[key]).includes(':') ? fmt.dt(x[key]) : x[key]) : key === 'result' || key === 'level' ? (x) => ui.badge(x[key], x[key] === '실패' || x[key] === '오류' ? 'bad' : 'ok') : undefined })),
        ...(c.run ? [{ key: 'run', label: '', width: 104, render: (x) => ui.button({ label: '다시 실행', size: 'sm', action: 'devRun', value: x.name }) }] : [])];
      return html`<div class="page">${ui.pageHead({ title: '개발 전용 메뉴', tip: ['내부관리자 서버 관리 메뉴를 옮긴 화면이에요', '관리자 역할만 들어와요'] })}
        ${ui.tabs(Object.entries(DEV).map(([k, x]) => ({ key: k, label: x.pending ? `${x.label}(결정 전)` : x.label, href: `#/dev/${k}` })), tab)}
        ${ui.panel({ title: c.label, body: html`${c.pending ? html`<div style="margin-bottom:var(--sp-12)">${ui.msg('용도와 유지 여부를 정할 때까지 그대로 옮긴 메뉴예요', 'warn')}</div>` : ''}${ui.table({ rowKey: 'id', rows: c.rows, columns: cols })}` })}
      </div>`;
    },
    actions: { devRun: (el, name) => App.toast(`'${name}'을 다시 실행했어요`) },
  };
})();
