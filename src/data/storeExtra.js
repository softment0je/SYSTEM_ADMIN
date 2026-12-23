/* 목 데이터: 매장마다 붙는 결제 일정, 계약 기록, 사용 교육, QR카드 배송, 청구 이력, 매장 이력 */
(function () {
  const D = App.data;
  const r = App.rng(77123);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const int = (a, b) => a + Math.floor(r() * (b - a + 1));
  const STAFF = ['정하늘', '김도윤', '이서영', '박준호'];
  D.staff = STAFF;
  let billSeq = 1;
  let logSeq = 1;

  const CONTRACT_REASON = {
    '단기 계약': ['2026 청춘야시장 여름 행사', '2026 청춘야시장 겨울 행사', '바다마켓 주말장 운영'],
    무상: ['파일럿 매장', '직영 매장'],
    수수료형: ['고정형 행사 매장 수수료 계약'],
  };

  /* 지자체 사업 무료 기간: 종료 30일 전부터 안내, 종료일이 지나도 서비스 계약서 및 카드가 없으면 새 주문을 막는다 (이용료 상태는 그대로) */
  /* 같은 사업자등록번호 매장 (2026-12-11 결정): 종사업장, 샵인샵처럼 한 사업자가 매장을 여러 개 둘 수 있어 막지 않는다.
     운영팀이 보고 새 매장 추가, 해지 뒤 다시 가입, 중복 신청을 가린다 */
  App.sameBiz = (bizNo, except) => {
    const n = String(bizNo || '').replace(/\D/g, '');
    if (n.length !== 10) return [];
    return D.stores.filter((s) => s.code !== except && s.bizNo.replace(/\D/g, '') === n);
  };
  /* 같은 사업자등록번호로 먼저 연 매장. 설치일이 이른 매장이 먼저, 둘 다 설치 전이면 매장식별코드 순 */
  App.firstOfBiz = (s) => {
    const key = (x) => (x.installDate || '9999') + x.code;
    return App.sameBiz(s.bizNo, s.code).filter((x) => key(x) < key(s)).sort((a, b) => (key(a) < key(b) ? -1 : 1))[0] || null;
  };
  /* 화면 확인용: 같은 사업자등록번호로 두 매장을 연 사장님. 두 번째 매장은 종사업장번호가 있고 무료 기간이 없다 (2026-12-14 결정 52, 53) */
  (() => {
    const pick = D.stores.filter((s) => s.brandId === 'b0' && s.installDate && s.billingType === '구독형' && !s.conv && !s.gov && !s.churned && s.payStatus !== '결제 실패');
    const a = pick.find((s) => s.installDate < App.addMonths(App.TODAY, -6));
    const b = pick.find((s) => s !== a && s.installDate > App.addDays(App.TODAY, -25));
    if (!a || !b) return;
    a.name = a.signName = '소담분식 본점'; a.bizNo = '123-45-67890'; a.subBizNo = '';
    b.name = b.signName = '소담분식 2호점'; b.bizNo = '123-45-67890'; b.subBizNo = '0001'; b.owner = a.owner; b.phone = a.phone;
  })();
  App.subLabel = (s) => (s.subBizNo ? `종사업장 ${s.subBizNo}` : '');
  App.sameBizMsg = (list, tail) => {
    if (!list.length) return '';
    const names = list.slice(0, 3).map((s) => `${s.name}(${[App.subLabel(s), s.serviceStatus || '이용 중'].filter(Boolean).join(', ')})`).join(', ') + (list.length > 3 ? ` 외 ${list.length - 3}곳` : '');
    const churned = list.some((s) => s.serviceStatus === '해지');
    return App.ui.msg(`같은 사업자등록번호로 등록한 매장이 ${list.length}곳(${names}) 있${churned ? '고 해지한 매장을 다시 여는 경우라면 무료 기간을 주지 않' : ''}으니 ${tail}`, 'info');
  };

  App.govState = (s) => {
    if (!s.gov) return null;
    const ready = !!s.gov.signedAt && s.payMethod !== '결제수단 등록 전';
    const soon = App.TODAY >= App.addDays(s.gov.to, -30);
    return { ready, soon, over: App.TODAY > s.gov.to };
  };
  App.govCheck = (s) => {
    const g = App.govState(s);
    if (!g) return;
    /* 무료 기간이 끝났는데 계약서나 카드가 없으면 청구 건 없이 새 주문만 막는다. 이용료 상태는 그대로 (개발명세 6.5) */
    s.govBlock = g.over && !g.ready;
    if (!g.over) s.payStatus = '무료 기간';
  };

  D.stores.forEach((s) => {
    if (s.conv) {
      s.createdAt = App.addDays(s.installDate, -3); s.training = null; s.qrShip = '배송완료'; s.serviceStatus = '이용 중';
      s.freeEnd = s.conv.firstPay; s.nextPay = s.conv.signedAt ? s.conv.firstPay : null; s.bills = [];
      const reg = s.payMethod !== '결제수단 등록 전';
      s.logs = [
        { id: 'L' + logSeq++, kind: '상태 변경', at: `${s.installDate} 10:00`, text: `${s.conv.from === '남산203' ? '구독형 주문할 때 결제로 등록했고' : `${s.conv.from}에서 전환해 등록했고`} ${s.conv.firstPay}에 첫 결제해요 (무료 기간 ${App.addDays(s.conv.firstPay, -1)}까지, 사유: ${s.conv.label})`, by: '정하늘' },
        { id: 'L' + logSeq++, kind: '보낸 메시지', at: `${App.addDays(s.installDate, 1)} 11:00`, text: '이용료 카드 등록 안내 알림톡을 보냈어요', by: '자동 발송' },
        ...(reg ? [{ id: 'L' + logSeq++, kind: '상태 변경', at: `${App.addDays(s.installDate, 2)} 15:20`, text: '사장님이 이용료 카드를 등록했어요', by: s.owner }] : []),
      ].sort((a, b) => (a.at < b.at ? 1 : -1));
      s.firstOrderAt = s.stages[7] === 'done' ? s.installDate : null; s.outcalls = [];
      return;
    }
    if (s.gov) {
      s.createdAt = App.addDays(s.installDate, -5); s.training = s.installDate; s.qrShip = '배송완료'; s.serviceStatus = '이용 중';
      /* 지자체 사업 기간은 무료 기간. 다음 결제일은 그 기간 끝 다음 날 */
      s.freeEnd = App.addDays(s.gov.to, 1); s.freeReason = s.gov.label; s.nextPay = s.freeEnd; s.bills = [];
      App.govCheck(s);
      s.logs = [
        { id: 'L' + logSeq++, kind: '상태 변경', at: `${s.installDate} 10:00`, text: `${s.gov.project} 매장으로 등록했어요 (무료 기간 ${s.gov.from} ~ ${s.gov.to}, 사유: 지자체 사업)`, by: '정하늘' },
        ...(s.payTiming === '주문할 때 결제' ? [{ id: 'L' + logSeq++, kind: '상태 변경', at: '2026-12-05 14:10', text: '사장님 요청으로 주문할 때 결제(선불)로 바꾸고 주문할 때 결제 신청(PG 계약)을 시작했어요', by: '정하늘' }] : []),
      ].sort((a, b) => (a.at < b.at ? 1 : -1));
      s.firstOrderAt = s.stages[7] === 'done' ? s.installDate : null; s.outcalls = [];
      return;
    }
    const created = s.installDate ? App.addDays(s.installDate, -int(10, 40)) : App.addDays(App.TODAY, -int(3, 40));
    s.createdAt = created;
    s.training = s.installDate && r() < 0.85 ? App.addDays(s.installDate, int(0, 5)) : null;
    s.qrShip = s.stages[6] === 'done' ? '배송완료' : s.stages[5] === 'done' || (s.stages[5] === 'na' && s.stages[3] === 'done') ? pick(['배송준비', '배송중']) : null;
    s.serviceStatus = s.churned ? '해지' : '이용 중';

    /* 단기 계약, 무상, 수수료형은 시작일, 종료일, 사유, 승인자를 기록한다 */
    if (s.billingType !== '구독형') {
      const start = s.installDate || created;
      const len = s.billingType === '단기 계약' ? int(3, 60) : s.billingType === '무상' ? 180 : 365;
      s.contract = { start, end: App.addDays(start, len), reason: pick(CONTRACT_REASON[s.billingType]), approver: pick(STAFF), prepaid: s.billingType === '단기 계약' ? pick([150000, 300000, 450000]) : null };
      /* 진행 중인 기간 행사 그룹관 매장은 계약이 행사 끝날 때까지 이어진다. 행사 중에 계약 만료로 주문이 막히는 예시가 생기지 않게 한다 (2026-12-16) */
      const ev = D.groups.find((g) => s.groupIds.includes(g.id) && /~/.test(g.period));
      if (ev) { const [a, b] = ev.period.split('~').map((x) => x.trim()); if (a <= App.TODAY && App.TODAY <= b) { if (s.contract.start > a) s.contract.start = a; if (s.contract.end < b) s.contract.end = b; s.contract.reason = `${ev.name} 운영`; } }
    }

    /* 구독형 결제 일정: 첫 결제일의 날짜(기준일)에 매달 결제. 첫 결제일이 말일로 당겨졌으면 당기기 전 날짜가 기준일 (2026-12-15 결정) */
    const bills = [];
    if (s.billingType === '구독형' && s.installDate) {
      const closedAt = s.churned ? App.addDays(s.installDate, Math.max(40, int(40, App.diffDays(s.installDate, App.TODAY)))) : null;
      const noFree = App.freeDaysOf(s).days === 0;
      if (noFree && s.payStatus === '무료 기간') s.payStatus = '정상';
      const fd = App.freeDaysOf(s).days;
      const base = fd == null || fd === 0 ? s.installDate : App.addDays(s.installDate, fd);
      let k = fd == null ? 1 : 0;
      let d = App.addMonths(base, k);
      s.freeEnd = App.freeEndOf(s, s.installDate);
      while (d <= App.TODAY && (!closedAt || d <= closedAt)) {
        bills.push({ date: d, item: `월 이용료 (${s.plan.name})`, amount: s.plan.price, method: s.payMethod, status: '결제 완료' });
        k += 1;
        d = App.addMonths(base, k);
      }
      s.nextPay = closedAt ? null : d;
      if (s.payStatus === '결제 실패' && bills.length) {
        bills[bills.length - 1].status = '결제 실패';
        /* 결제일 오전 9시 1회 시도 기록: 시도 횟수, 시도 시각, 실패 사유 (개발명세 6.2). 카드 만료는 미리 알 수 없고 실패 사유로만 안다 (2026-12-16 A6) */
        Object.assign(bills[bills.length - 1], { tries: 1, triedAt: '09:00', failReason: ['한도 초과', '카드 정지', '잔액 부족', '유효기간 만료'][s.code.charCodeAt(s.code.length - 1) % 4] });
        s.failedOn = bills[bills.length - 1].date;
        s.nextPay = s.failedOn;
      }
      if (r() < 0.2 && bills.length) bills.splice(1, 0, { date: App.addDays(s.installDate, 3), item: 'QR카드 추가 제작', amount: 11000, method: s.payMethod, status: '결제 완료' });
    }
    if (s.billingType === '단기 계약') bills.push({ date: s.contract.start, item: '단기 이용료 선납', amount: s.contract.prepaid, method: '계좌이체', status: '결제 완료' });
    s.bills = bills.map((b) => ({ id: 'B' + String(billSeq++).padStart(6, '0'), code: s.code, service: 'QR오더', ...b })).sort((a, b) => (a.date < b.date ? 1 : -1));

    /* 매장 이력: 지우지 않는다. 고칠 때는 고친 사람과 일시를 남긴다 */
    const logs = [];
    const at = (d) => `${d} ${String(int(9, 19)).padStart(2, '0')}:${String(int(0, 59)).padStart(2, '0')}`;
    logs.push({ kind: '상담', at: at(created), text: pick(['테이블 수와 운영 형태를 상담했어요', '먹고가기/포장하기를 같이 쓰는 방법을 안내했어요', 'POS 연동 여부를 확인했어요']), by: pick(STAFF) });
    if (s.installDate) logs.push({ kind: '상태 변경', at: at(s.installDate), text: '설치 완료로 처리했어요', by: pick(STAFF) });
    if (r() < 0.5) logs.push({ kind: '연락 기록', at: at(App.addDays(created, int(2, 20))), text: pick(['메뉴 사진 등록 방법을 전화로 안내했어요', '사장님이 부재중이라 문자를 남겼어요', '주문 화면 검수 결과를 공유했어요']), by: pick(STAFF) });
    if (r() < 0.3) logs.push({ kind: '특이사항', cat: pick(['일반', '운영', '설치·교육', '요청사항']), at: at(App.addDays(created, int(5, 30))), text: pick(['주말 저녁에만 통화할 수 있어요', '2층 테이블은 QR카드를 벽에 붙여요', '대표자와 실제 운영자가 달라요']), by: pick(STAFF) });
    if (r() < 0.35) logs.push({ kind: '보낸 메시지', at: at(App.addDays(created, int(1, 10))), text: pick(['설치 일정 안내 알림톡을 보냈어요', '결제수단 등록 안내 알림톡을 보냈어요']), by: '자동 발송' });
    if (r() < 0.12) logs.push({ kind: '수정', at: at(App.addDays(created, int(5, 30))), text: '연락 가능 시간을 고쳤어요', by: pick(STAFF) });
    if (s.payStatus === '결제 실패') logs.push({ kind: '상태 변경', at: at(s.failedOn), text: '이용료가 결제되지 않아 서비스를 이용할 수 없어요', by: '자동 처리' });
    s.logs = logs.map((l) => ({ id: 'L' + logSeq++, ...l })).sort((a, b) => (a.at < b.at ? 1 : -1));

    /* 첫 주문일과 아웃콜 기록 (QR-108 미주문 매장, 2026-12-14 결정) */
    s.firstOrderAt = s.installDate && s.stages[7] === 'done' ? App.addDays(s.installDate, r() < 0.85 ? int(0, 5) : r() < 0.6 ? int(8, 25) : int(31, 40)) : null;
    if (s.firstOrderAt && s.firstOrderAt > App.TODAY) s.firstOrderAt = App.TODAY;
    s.outcalls = [];
    if (s.installDate && App.diffDays(s.installDate, App.TODAY) >= 7 && (!s.firstOrderAt || App.diffDays(s.installDate, s.firstOrderAt) >= 7) && r() < 0.55) {
      const n = int(1, 3);
      for (let i = 0; i < n; i++) {
        const result = i < n - 1 ? '부재중' : pick(['부재중', '재통화 예정', '안내 완료', '사용 거부']);
        s.outcalls.push({ at: at(App.addDays(s.installDate, 7 + i * 2)), result, reason: result === '부재중' ? '' : pick(['사용 방법을 모름', '손님 이용 적음', '설치·기기 문제', '매장 사정(휴업 등)']), text: result === '부재중' ? '전화를 받지 않으셨어요' : pick(['메뉴 등록과 QR 사용 방법을 다시 안내했어요', '이번 주 안에 다시 연락드리기로 했어요', '손님이 아직 QR 주문에 익숙하지 않다고 하셨어요']), by: pick(STAFF) });
      }
    }
  });

  /* 영업 상태는 이용 상태와 무관하다. 이용 중인 매장 일부를 오늘 마감으로 둔다 */
  D.stores.filter((s) => s.serviceStatus === '이용 중' && s.installDate && s.bizStatus === '영업중').forEach((s, i) => { if (i % 15 === 7) s.bizStatus = '영업종료'; });

  /* 전환 매장 유예: 계약을 마친 전환 매장은 graceEnd(2027-01-31)까지 첫 결제가 안 돼도 새 주문을 막지 않는다 (결정 51) */
  App.convGrace = (s) => !!s.conv && !!s.conv.signedAt && App.TODAY <= s.conv.graceEnd;
  /* 결제 실패 즉시 차단은 B2C(브랜드 QR오더) 매장만. B2B는 막지 않는다 (2026-12-14 결정) */
  App.isB2C = (s) => s.brandId === 'b0';
  /* 기업 일괄 청구 매장이면 그 기업. 매장 화면에는 카드, 결제일, 매장별 청구 이력을 보여 주지 않고 기업명만 보여 준다 (2026-12-15 결정 80) */
  /* QR카드 추가 제작 비용은 매장이 낸다. 일괄 청구 매장은 이용료 카드가 없으므로 추가 제작용 카드를 따로 등록한다 (2026-12-15 결정 84) */
  App.extraCard = (s) => { const m = App.corpBill(s) ? s.qrCard : s.payMethod; return m && m !== '결제수단 등록 전' ? m : null; };
  /* 브랜드의 소속 기업을 바꾸면 조직은 바로 옮기고, 이용료 청구는 매장의 다음 결제일부터 새 기업 기준으로 바꾼다. 그 전까지는 coPend.prev 기업 기준 (2026-12-15 결정 87) */
  App.coPending = (s) => (s.coPend && s.coPend.from && App.TODAY < s.coPend.from ? s.coPend : null);
  App.billCompany = (s) => { const p = App.coPending(s); if (p) return App.company(p.prev); const b = App.brand(s.brandId); return b && App.company(b.companyId); };
  /* 청구 방식은 기업이 갖는다. 매장별 예외만 사유와 함께 둔다 (s.billOwn, 2026-12-16 결정) */
  /* 기업의 청구 방식을 바꾸면 매장마다 다음 결제일부터 새 방식으로 청구한다. 그 전까지는 billPend.prev 방식 (2026-12-16 A14) */
  App.billPending = (s) => (s.billPend && s.billPend.from && App.TODAY < s.billPend.from ? s.billPend : null);
  App.corpOf = (s) => { const c = App.billCompany(s); if (!c) return null; const bp = App.billPending(s); return (bp ? bp.prev : c.billing) === '기업 일괄 청구' ? c : null; };
  App.corpBill = (s) => (s.billOwn ? null : App.corpOf(s));
  /* 이용료 상태값은 카드 미등록, 결제 전, 결제 중, 결제 완료, 결제 실패 다섯 개다 (2026-12-17 결정 6)
     내부 값 payStatus(무료 기간, 정상, 결제 실패)는 흐름 판단에만 쓰고 화면에는 이 값을 보여 준다. 무료 기간은 상태가 아니라 따로 표시한다 */
  App.PAY_STATES = ['카드 미등록', '결제 전', '결제 중', '결제 완료', '결제 실패'];
  App.payState = (s) => {
    if (!s || s.billingType !== '구독형' || !s.payStatus || s.payStatus === '-') return '-';
    if (s.payStatus === '결제 실패') return '결제 실패';
    if (s.paying) return '결제 중';
    if ((!s.payMethod || s.payMethod === '결제수단 등록 전') && !App.corpBill(s)) return '카드 미등록';
    const paid = (s.bills || []).some((b) => b.status === '결제 완료' && /이용료/.test(b.item));
    return paid && s.payStatus === '정상' ? '결제 완료' : '결제 전';
  };
  App.payFreeLine = (s) => (s && s.payStatus === '무료 기간' && s.freeEnd ? `무료 기간 ~${App.fmt.date(App.addDays(s.freeEnd, -1))}` : '');
  /* 알림톡 세트: 주문용(매장용 및 행사용 공통)과 예약용 2벌. 세트마다 카카오톡 채널이 다르고, 행사 매장이 요청하면 그 채널로 보낸다
     매장은 매장에 지정한 세트 > 브랜드에 지정한 세트 > 주문용 기본 세트 순으로 따른다. 예약용은 예약 기능을 개발할 때 지정해서 쓴다 (2026-12-17 결정, 알림톡 정리안) */
  App.TALK_TYPES = ['주문용', '예약용'];
  const ORDER_T = ['주문 완료', '주문수락', '준비완료', '선불취소', '후불취소'];
  App.data.talkSets = [
    { id: 't1', name: '기본 세트', type: '주문용', channel: '@QR오더', base: true, items: ORDER_T.slice() },
    { id: 't3', name: '예약 세트', type: '예약용', channel: '@QR오더', base: true, items: ['결제완료', '예약등록', '입장호출'] },
    { id: 't4', name: '청춘야시장 세트', type: '주문용', channel: '@청춘야시장', base: false, items: ORDER_T.slice() },
    { id: 't5', name: '바다마켓 세트', type: '주문용', channel: '@바다마켓', base: false, items: ORDER_T.slice() },
  ];
  App.talkSetById = (id) => App.data.talkSets.find((t) => t.id === id);
  App.talkBase = () => App.data.talkSets.find((t) => t.base && t.type === '주문용');
  /* 매장에 따로 지정하지 않았을 때 따르는 세트 */
  App.talkInherit = (s, cls = s.cls, brandId = s.brandId) => { const b = App.brand(brandId); return (b && b.talkSetId && App.talkSetById(b.talkSetId)) || App.talkBase(cls); };
  App.talkSetOf = (s) => (s.talkSetId && App.talkSetById(s.talkSetId)) || App.talkInherit(s);
  App.talkFrom = (s) => (s.talkSetId ? '매장 지정' : App.brand(s.brandId).talkSetId ? '브랜드 지정' : '기본 세트');
  App.talkLabel = (t) => `${t.name} (${t.type}, ${t.channel})`;
  /* 기업 일괄 청구가 결제되지 않으면 자동 차단은 하지 않고, 관리자가 기업 소속 매장 전체를 사용 중지할 수 있다 (2026-12-14 결정) */
  /* 사용 중지는 관리자가 매장, 브랜드, 기업 단위로 건다. 가장 가까운 단위부터 본다 (2026-12-15 결정 78) */
  App.stopOf = (s) => {
    const b = App.brand(s.brandId); const c = b && App.company(b.companyId);
    if (s.stopped) return { level: '매장', name: s.name, stopped: s.stopped };
    if (b && b.stopped) return { level: '브랜드', name: b.name, stopped: b.stopped };
    if (c && c.stopped) return { level: '기업', name: c.name, stopped: c.stopped, corp: c.billing === '기업 일괄 청구' };
    return null;
  };
  App.coStopped = App.stopOf;
  /* 사용 중지 사유를 받는 팝업. 사유를 넣어야 진행한다 */
  App.stopAsk = (title, body) => { const f = App.ui.field({ label: '사유', forId: 'stop-reason', control: App.ui.input({ id: 'stop-reason', w: 'xl', max: 40 }) }); return App.modal({ title, body, content: f.s || f, ok: '사용 중지', danger: true, onOk: (root) => { const el = root.querySelector('#stop-reason'); const v = el.value.trim(); if (!v) { el.classList.add('is-bad'); return false; } return v; } }); };
  App.failOpen = (s) => App.convGrace(s) || !App.isB2C(s);
  /* 무료 이용 기간: 면제 처리, 무료 기간 추가, 임시 해제를 하나로 합쳤다 (2026-12-22 결정)
     적용 중인 기간 목록과 오늘이 그 안에 있는지 본다 */
  App.freeUses = (s) => (s.freeUse || []).filter((f) => f.state === '적용');
  App.freeUseNow = (s) => App.freeUses(s).find((f) => f.from <= App.TODAY && App.TODAY <= f.to) || null;
  /* 정산 계좌 등록 여부: 예시 매장은 등록해 둔 것으로 보고, 가입 화면으로 들어온 매장은 사장님이 등록해야 생긴다 */
  App.settleAccDone = (s) => !s.fromSignup || !!s.settleAcc;
  /* 예시 주문을 만들 수 있는 매장: 계약 만료 매장은 새 주문을 받지 않고(결정 30), 선불 신청을 마치기 전에는 선불 주문을 받지 않는다(결정 24) */
  App.takesOrders = (s) => s.stages[7] === 'done' && !s.churned && !!s.payTiming && s.payStatus !== '결제 실패' && !App.contractExpired(s) && !(s.payTiming === '주문할 때 결제' && s.stages[5] === 'wait');
  /* 결제 안내 경로: B2C는 알림톡. B2B도 알림톡으로 보내고, 그 법인이 알림톡을 받을 수 없으면 기업 정보에서 이메일로 정한다 (2026-12-17 결정) */
  App.linkByOf = (c) => (c && c.linkBy) || '알림톡';
  App.payChannel = (s) => (App.isB2C(s) ? '알림톡' : App.linkByOf(App.company(App.brand(s.brandId).companyId)));
  /* 예시 데이터: B2B 매장의 세금계산서 이메일. 이용료 이메일 안내 및 링크의 기본 주소로 쓴다 (2026-12-16 A7) */
  /* 매장 전화는 매장 값 하나(tel)다. 사장님사이트 매장 정보에서 고치고 관리자사이트는 보기만 한다 (2026-12-16 A24) */
  D.stores.forEach((s) => { if (s.tel === undefined && !s.fromSignup) s.tel = '02-336-' + s.code.slice(-4); });
  D.stores.forEach((s) => { if (!s.taxEmail && !App.isB2C(s)) s.taxEmail = `tax${s.code.slice(2)}@${(App.brand(s.brandId) || {}).id || 'store'}.co.kr`; });
  /* 결제 링크는 결제 실패 즉시 자동으로 한 번 보낸다. 운영팀은 다시 보내기만 한다 */
  /* 대시보드 결제 할 일 (2026-12-14 결정). 칩 이름에 일수를 넣지 않고 상태로 묶는다. 며칠 지났는지는 목록 열로 본다 (2026-12-14) */
  /* 직접 등록 매장은 이용 계약(모두싸인)을 마쳐야 사장님 계정이 열린다. 계약서 발송과 완료 표시는 운영팀이 손으로 한다 (2026-12-15 결정 73) */
  App.agreePending = (s) => !!s.agree && !s.agree.signedAt;
  { const ds = D.stores.find((s) => !s.installDate && s.serviceStatus === '이용 중' && !s.conv && !s.gov && !s.fromSignup && s.payMethod === '결제수단 등록 전'); if (ds) { ds.direct = true; ds.loginId = ds.loginId || ds.code.toLowerCase(); ds.pwTemp = true; ds.agree = { sentAt: '2026-12-12', signedAt: null }; } }
  App.payTodo = {
    '이용 계약 전': (s) => App.agreePending(s) && s.serviceStatus !== '해지',
    '오늘 결제 실패': (s) => s.payStatus === '결제 실패' && s.failedOn === App.TODAY,
    /* 결제일 7일 전부터 센다. 지자체 사업 매장 및 전환 매장은 대시보드 전용 항목에서만 센다 (2026-12-16 A9) */
    '결제일 전 카드 미등록': (s) => s.billingType === '구독형' && !s.conv && !s.gov && s.serviceStatus !== '해지 예약' && !App.stopOf(s) && !App.corpBill(s) && (!s.payMethod || s.payMethod === '결제수단 등록 전') && !!s.nextPay && App.diffDays(App.TODAY, s.nextPay) >= 0 && App.diffDays(App.TODAY, s.nextPay) <= 7,
    '결제 링크 미결제': (s) => !!App.payLinkOf(s),
  };
  /* 수수료형 후불: 수수료는 주문 금액 기준이다. QR오더로 결제된 부분은 정산에서 떼고, 사장님이 직접 받은 부분(입금, 현금, POS)은 주문 금액에 수수료율을 곱해 매장에 청구한다 (2026-12-16 결정, A27 수정) */
  /* 손님 대기 안내 (2026-12-16): 사장님이 사장님사이트 주문 설정에서 정하고, 관리자사이트 매장 상세에서 본다 */
  App.WAIT_DEF = { display: 'time', base: 10, marginal: 2, batch: 6, hasHelper: false, helpers: 1, buffer: 2 };
  App.waitGuideText = (s) => {
    const w = { ...App.WAIT_DEF, ...(s.waitGuide || {}) };
    if (w.display === 'off') return '보여 주지 않기';
    if (w.display === 'queue') return '대기 주문 수';
    const people = w.hasHelper ? 1 + w.helpers : 1;
    return `예상 시간 (1개 ${w.base}분, 1개 더 ${w.marginal}분, 한 번에 ${w.batch}개, ${people}명, 여유 ${w.buffer}분)`;
  };
  App.feeLater = (s) => s.billingType === '수수료형' && s.payTiming === '나중에 결제';
  App.payLinkOf = (s) => (s.payStatus !== '결제 실패' ? null : s.payLink || (s.failedOn ? { sentOn: s.failedOn, count: 1, auto: true } : null));
  /* 누적 청구액: 결제 완료와 납입 완료 합계, VAT 포함 (개발명세 7.4) */
  App.paidSum = (bills) => bills.filter((b) => b.status === '결제 완료' || b.status === '납입 완료').reduce((t, b) => t + b.amount + Math.floor(b.amount * 0.1), 0);
  App.cumBilled = (s) => App.paidSum(s.bills);
  App.lastPaid = (s) => s.bills.find((b) => b.status !== '결제 실패' && b.status !== '무료') || null;
  App.addLog = (s, kind, text) => { s.logs.unshift({ id: 'L' + logSeq++, kind, at: App.nowStamp(), text, by: App.me().name }); };
  App.nextLogId = () => 'L' + logSeq++;
  App.nextBillId = () => 'B' + String(billSeq++).padStart(6, '0');
})();
