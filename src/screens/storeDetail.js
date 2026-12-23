/* 2. 매장 상세
   상단 요약 + 탭 다섯 개(매장 정보, 운영 단계, 이용료/결제, 청구 이력, 매장 이력).
   정해지지 않은 업무 규칙이 필요한 자리는 비활성으로 두고 docs/정해야-할-것.md 에 적는다 */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;
  const S = { code: null, edit: null, draft: null, errors: {}, logKind: '전체', logNew: null, logEdit: null, fu: null, freeBase: null, feeDraft: null, pg: null, login: null, flow: null };
  const TABS = [['info', '매장 정보'], ['stages', '운영 단계'], ['fee', '이용료 및 결제'], ['billing', '청구 이력'], ['history', '매장 이력']];
  const LOG_KINDS = ['전체', '상담', '특이사항', '연락 기록', '상태 변경', '수정', '무료 기간', '보낸 메시지'];
  const MANUAL_KINDS = ['상담', '특이사항', '연락 기록'];
  /* 특이사항 분류 (QR-108, 2026-12-14 결정). 매장 이력은 지우지 않는다 */
  const NOTE_CATS = ['일반', '운영', '설치·교육', '장애·오류', '요청사항', '기타'];
  const PENDING_TIP = '정해야 할 업무 규칙이라 아직 열지 않았어요';

  const store = () => App.storeBy(S.code);
  /* 승인 뒤 계약 값 변경: 사유 및 적용 시작일을 받는다. 오늘이면 즉시, 뒷날이면 예약 (2026-12-08 결정) */
  /* 소속 브랜드도 수수료 정책이 따라 바뀌어 계약 값으로 본다 (2026-12-08 결정) */
  /* 결제 시점은 계약 값이 아니라 매장 설정이다. 사장님사이트 주문 설정에서 바꾸고 운영팀은 그 화면을 열어 바꾼다 (2026-12-16 결정) */
  const CONTRACT_KEYS = ['brandId', 'billingType', 'cls', 'attr', 'manageOrg'];
  const CONTRACT_LABEL = { brandId: '소속 브랜드', billingType: '과금 유형', cls: '매장 분류', attr: '영업 귀속', manageOrg: '관리 소속' };
  const attrKey = (st) => (st.salesAttr.type === 'direct' ? 'direct' : `${st.salesAttr.type}:${st.salesAttr.id}`);
  const attrLabel = (k) => { if (k === 'direct') return '소프트먼트 직영'; const [t, id] = k.split(':'); return t === 'agency' ? App.agency(id).name : App.brand(id).name; };
  const attrOptions = (brandId, cur) => [
    { value: 'direct', label: '소프트먼트 직영' },
    ...D.agencies.filter((x) => x.status === '활성' || 'agency:' + x.id === cur).map((x) => ({ value: 'agency:' + x.id, label: `${x.name} (${x.grade})${x.status === '활성' ? '' : ' 중지'}` })),
    ...(brandId && brandId !== 'b0' ? [{ value: 'brand:' + brandId, label: `${App.brand(brandId).name} (브랜드)` }] : []),
  ];
  const josa = App.josa;
  /* 사유를 받아야 진행하는 팝업 */
  const askReason = (title, body, ok) => { const f = ui.field({ label: '사유', forId: 'ask-reason', control: ui.input({ id: 'ask-reason', w: 'xl', max: 60 }) }); return App.modal({ title, body, content: f.s || f, ok, onOk: (root) => { const el = root.querySelector('#ask-reason'); const v = el.value.trim(); if (!v) { el.classList.add('is-bad'); return false; } return v; } }); };
  /* 무료 이용 기간 (2026-12-22 결정): 면제 처리, 무료 기간 추가, 임시 해제를 하나로 합쳤다. '관리자' 표시 계정만 적용과 취소를 한다
     시작일 이후 아직 결제하지 않은 첫 결제일을 고른 일수만큼 미룬다. 그 결제일 청구 건이 이미 있으면 무료로 바꾼다
     시작일이 오늘이면 밀린 청구 건(결제 실패, 납입 대기)도 무료로 바꾼다. 결제 완료 건은 그대로이고 환불은 없다 */
  const FU_CATS = ['고객 요청', '해지 방어', '프로모션', '보상'];
  const CX_CODES = ['폐업/휴업', '이용료 부담', '기능 불편', '기타'];
  const isFee = (b) => /이용료/.test(b.item);
  function fuPlan(s, from, to) {
    const days = App.diffDays(from, to) + 1;
    const base = s.payStatus === '결제 실패' && s.failedOn ? s.failedOn : s.nextPay;
    let k = 0; let due = base;
    while (due < from) { k += 1; due = App.addMonths(base, k); }
    const dueBill = s.bills.find((b) => isFee(b) && b.date === due && (b.status === '결제 전' || b.status === '결제 실패'));
    const overdue = from === App.TODAY ? s.bills.filter((b) => isFee(b) && b !== dueBill && (b.status === '결제 실패' || b.status === '납입 대기')) : [];
    const keep = from !== App.TODAY && s.bills.some((b) => isFee(b) && (b.status === '결제 실패' || b.status === '납입 대기'));
    return { days, due, newNext: App.addDays(due, days), freeBills: [dueBill, ...overdue].filter(Boolean), keep };
  }
  const fuText = (f) => `${fmt.date(f.from)} ~ ${fmt.date(f.to)} (${f.days}일)`;
  const roOf = App.ro;
  const valueText = (k, v) => (k === 'attr' ? attrLabel(v) : k === 'brandId' ? App.brand(v).name : v || '없음');
  function applyContract(st, d) {
    const prevType = st.billingType;
    if (d.brandId && d.brandId !== st.brandId) { st.brandId = d.brandId; st.groupIds = []; }
    st.cls = d.cls;
    st.manageOrg = d.manageOrg;
    if (d.attr !== attrKey(st)) {
      const [t, id] = d.attr.split(':');
      st.salesAttr = t === 'direct' ? { type: 'direct' } : { type: t, id };
    }
    if (d.billingType !== prevType) {
      st.billingType = d.billingType;
      if (d.billingType === '구독형') {
        st.plan = { ...D.plans.find((x) => x.name === d.plan) };
        st.payMethod = st.payMethod || '결제수단 등록 전';
        st.contract = undefined;
        st.stages[4] = 'wait';
        st.nextPay = d.from;
        st.payStatus = st.installDate ? '정상' : '-';
      } else {
        st.plan = null;
        st.payStatus = '-';
        st.nextPay = null;
        st.stages[4] = 'na';
        st.contract = { start: d.from, end: d.end, reason: d.reason.trim(), approver: App.me().name, prepaid: App.prepaidVal(d.prepaid) };
      }
    }
  }
  App.applyContract = applyContract;
  /* 해지는 예약 방식. 구독형은 이미 결제한 기간 끝, 그 밖의 과금 유형은 계약 종료일에 끝난다 (2026-12-08 결정) */
  /* 링크를 이메일로 보낼 때 받을 주소 칸: 세금계산서 이메일을 기본으로 채우고 바꿀 수 있다. 보낸 주소를 돌려준다 (2026-12-16 A7) */
  const mailBox = (s) => {
    const f = ui.field({ label: '받을 이메일', forId: 'lk-email', control: ui.input({ id: 'lk-email', value: s.taxEmail || '', w: 'xl', max: 60 }) });
    return { content: f.s || f, onOk: (root) => { const el = root.querySelector('#lk-email'); const v = el.value.trim(); const bad = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); el.classList.toggle('is-bad', bad); if (bad) { App.toast(v ? '이메일 형식을 확인해 주세요' : '받을 이메일을 넣어 주세요', 'info'); return false; } return v; } };
  };
  const cancelEnd = (s) => (s.billingType === '구독형' ? (s.nextPay ? App.addDays(s.nextPay, -1) : null) : s.contract ? s.contract.end : null);
  const resetEdit = () => { S.visit = null; S.edit = null; S.draft = null; S.errors = {}; S.fu = null; S.feeDraft = null; S.pg = null; S.logNew = null; S.logEdit = null; S.flow = null; App.leaveSave = null; S.login = null; App.dirty = false; };
  const startEdit = (key, draft) => { S.edit = key; S.draft = draft; S.errors = {}; };
  const editButtons = (key) => (S.edit === key
    ? html`${ui.button({ label: '취소', action: 'cancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'save', value: key })}`
    : ui.button({ label: '수정', action: 'edit', value: key, disabled: !!S.edit }));

  /* ---------- 매장 정보 ---------- */
  function infoTab(s) {
    const b = App.brand(s.brandId);
    /* 주문 처리 단계는 이 화면 '주문 처리 단계' 패널에서 정한다. POS 연동 및 비연동 후불 매장은 지금 흐름을 그대로 쓴다 (2026-12-16 기준서) */
    const fl = App.flowOf(s);
    const flowText = s.opForm === '비주문형' ? '-' : App.flowFixed(s) ? `지금 흐름 그대로 (${App.flowFixed(s)})` : `${App.flowStepsLabel(fl)}, ${fl.accept === 'auto' ? '자동 수락' : '직접 수락'}`;
    const opText = s.opForm ? `${s.opForm}${s.payTiming ? ' / ' + App.payLabel(s.payTiming) : ''}` : '정하기 전';
    const fixedTip = ['승인할 때 운영팀이 지정한 값이에요'];
    let org;
    if (S.edit === 'org') {
      const d = S.draft;
      const e = S.errors;
      const brands = D.brands.filter((x) => x.companyId === d.companyId);
      /* 통합결제가 켜진 그룹관 매장은 그룹관에서 뺄 수 없으므로 소속 브랜드도 바꿀 수 없다 (2026-12-11) */
      const lockBrand = App.unifiedGroupOf && App.unifiedGroupOf(s) ? `${App.unifiedGroupOf(s).g.name} 통합결제를 끄고 그룹관에서 뺀 뒤 바꿀 수 있어요` : null;
      const contractChanged = CONTRACT_KEYS.some((k) => d[k] !== d.orig[k]);
      const toNonSub = d.billingType !== '구독형' && d.billingType !== s.billingType;
      /* 소속 브랜드나 영업 귀속을 바꾸면 따르는 수수료 정책을 저장 전에 보여 준다 */
      let polMsg = '';
      if (d.brandId && (d.brandId !== d.orig.brandId || d.attr !== d.orig.attr)) {
        const [t, id] = d.attr.split(':');
        const before = App.feeOf(s).policy.name;
        const after = App.feeOf({ ...s, brandId: d.brandId, salesAttr: t === 'direct' ? { type: 'direct' } : { type: t, id } }).policy.name;
        polMsg = ui.msg(before === after ? `수수료 정책은 ${before} 그대로예요` : `수수료 정책이 ${before}에서 ${App.ro(after)} 바뀌어요`, before === after ? 'ok' : 'warn');
      }
      const extra = contractChanged ? html`<div class="inline-edit"><div class="inline-edit-head"><h3>계약 값 변경</h3></div>
        ${ui.msg('소속 브랜드, 과금 유형, 매장 분류, 영업 귀속, 관리 소속은 사유 및 적용 시작일을 정해서 바꿔요', 'warn')}${polMsg}
        <div class="form-grid" style="margin-top:var(--sp-12)">
          ${ui.formRow({ label: '적용 시작일', tip: ['오늘을 고르면 저장하는 즉시 바뀌어요', '뒷날을 고르면 그날부터 바뀌도록 예약해요'], forId: 'sd-from', control: ui.input({ id: 'sd-from', type: 'date', value: d.from, w: 's', on: 'draft', bad: !!e.from }), error: e.from })}
          ${ui.formRow({ label: '사유', forId: 'sd-reason', control: ui.input({ id: 'sd-reason', value: d.reason, w: 'l', max: 60, on: 'draft', bad: !!e.reason }), error: e.reason })}
          ${d.billingType === '구독형' && s.billingType !== '구독형' ? ui.formRow({ label: '요금제', forId: 'sd-plan', control: ui.select({ id: 'sd-plan', value: d.plan, w: 'm', on: 'draft', options: D.plans.map((x) => ({ value: x.name, label: `${x.name} 월 ${fmt.won(x.price)}` })) }) }) : ''}
          ${toNonSub && d.billingType === '단기 계약' ? ui.formRow({ label: '선납 금액', tip: ['비워 두거나 0을 넣을 수 있어요'], forId: 'sd-prepaid', control: ui.input({ id: 'sd-prepaid', value: d.prepaid, w: 's', max: 12, placeholder: '0', on: 'draft', bad: !!e.prepaid }), error: e.prepaid }) : ''}
          ${toNonSub ? ui.formRow({ label: '계약 종료일', tip: ['시작일은 적용 시작일이에요'], forId: 'sd-end', control: ui.input({ id: 'sd-end', type: 'date', value: d.end, w: 's', on: 'draft', bad: !!e.end }), error: e.end }) : ''}
        </div>
      </div>` : '';
      org = html`<div class="form-grid">
        ${ui.formRow({ label: '기업', forId: 'sd-companyId', control: ui.select({ id: 'sd-companyId', value: d.companyId, on: 'draft', options: D.companies.map((c) => ({ value: c.id, label: c.name })) }) })}
        ${ui.formRow({ label: '소속 브랜드', tip: ['소속을 옮겨도 매장식별코드는 그대로예요', '어느 브랜드에도 속하지 않으면 QR오더로 남아요'], forId: 'sd-brandId', control: lockBrand ? html`<span class="btn-why" title="${lockBrand}">${ui.select({ id: 'sd-brandId', value: d.brandId, disabled: true, options: brands.map((x) => ({ value: x.id, label: x.name })) })}</span>` : ui.select({ id: 'sd-brandId', value: d.brandId, on: 'draft', placeholder: '브랜드 선택', bad: !!e.brandId, options: brands.map((x) => ({ value: x.id, label: x.name })) }), error: e.brandId })}
        ${ui.formRow({ label: '관리 소속', forId: 'sd-manageOrg', control: ui.select({ id: 'sd-manageOrg', value: d.manageOrg, on: 'draft', options: ['서비스운영팀', ...D.agencies.filter((x) => x.status === '활성' || x.name === d.manageOrg).map((x) => x.name)] }) })}
        ${ui.formRow({ label: '영업 귀속', tip: ['영업 지급 수수료를 받는 대상이에요'], forId: 'sd-attr', control: ui.select({ id: 'sd-attr', value: d.attr, on: 'draft', options: attrOptions(d.brandId, d.attr) }) })}
        ${ui.formRow({ label: '매장 분류', control: ui.segmented({ items: [{ value: '매장용', label: '매장용' }, { value: '행사용', label: '행사용' }], value: d.cls, action: 'draftCls', label: '매장 분류' }) })}
        ${ui.formRow({ label: '알림톡 세트', tip: ['따로 정하지 않으면 브랜드에 지정한 세트, 없으면 기본 세트를 따라요', '다르게 정하면 사유를 남겨요'], forId: 'sd-talkSet', control: ui.select({ id: 'sd-talkSet', value: d.talkSet, w: 'l', on: 'draft', options: D.talkSets.map((t) => ({ value: t.id, label: App.talkLabel(t) })) }) })}
        ${d.talkSet !== App.talkInherit(s, d.cls, d.brandId).id ? ui.formRow({ label: '세트 사유', forId: 'sd-talkReason', control: ui.input({ id: 'sd-talkReason', value: d.talkReason, w: 'l', max: 60, on: 'draft', bad: !!e.talkReason }), error: e.talkReason }) : ''}
        ${ui.formRow({ label: '과금 유형', forId: 'sd-billingType', control: ui.select({ id: 'sd-billingType', value: d.billingType, w: 's', on: 'draft', options: ['구독형', '단기 계약', '무상', '수수료형'] }) })}
        ${ui.formRow({ label: '운영 형태', forId: 'sd-opForm', control: ui.select({ id: 'sd-opForm', value: d.opForm, w: 's', on: 'draft', placeholder: s.opForm ? null : '운영 형태 고르기', options: ['먹고가기', '포장하기', '픽업', '비주문형'] }) })}
        ${s.billingType === '구독형' && d.billingType === '구독형' && !s.plan ? ui.formRow({ label: '요금제', tip: ['처음 정하는 요금제라 사유 없이 저장해요'], forId: 'sd-plan', control: ui.select({ id: 'sd-plan', value: d.plan, w: 'm', on: 'draft', options: D.plans.map((x) => ({ value: x.name, label: `${x.name} 월 ${fmt.won(x.price)}` })) }) }) : ''}
        ${ui.formRow({ label: '결제 시점', tip: s.opForm ? ['사장님사이트 주문 설정에서 바꿔요', '운영팀이 바꾸면 바꾼 사람과 시각이 이력에 남아요'] : ['운영 형태를 처음 정하면 선불 결제로 정해져요', '후불 결제는 후불 결제 흐름 개발을 마친 뒤에 열어요'], control: d.opForm === '비주문형' ? html`<span class="muted">비주문형은 결제가 없어요</span>` : html`<span>${d.payTiming ? App.payLabel(d.payTiming) : '정하기 전'}</span>${s.opForm ? ui.button({ label: '주문 설정 열기', size: 'sm', action: 'ownerAt', value: '/store/order', icon: 'external' }) : ''}` })}
      </div>${!s.opForm && d.payTiming === '주문할 때 결제' && s.stages[5] !== 'done' ? ui.msg('선불 결제 신청을 마치면 손님이 선불 결제할 수 있어요', 'warn') : ''}${extra}`;
    } else {
      org = ui.kv([
        { label: '기업', value: App.company(b.companyId).name }, { label: '소속 브랜드', value: b.name },
        { label: '관리 소속', value: s.manageOrg }, { label: '영업 귀속', value: App.attrName(s) },
        { label: '매장 분류', value: s.cls }, { label: '알림톡 세트', value: html`${App.talkSetOf(s).name}<div class="sub">${App.talkSetOf(s).channel}, ${App.talkFrom(s)}</div>` }, { label: '과금 유형', value: s.billingType },
        { label: '운영 형태', value: opText }, { label: '그룹관', value: s.groupIds.map((g) => App.group(g).name).join(', ') || '-' },
        { label: '주문 처리 단계', value: flowText }, { label: '손님 대기 안내', tip: ['사장님이 사장님사이트 주문 설정에서 정해요'], value: App.waitGuideText(s) }, { label: '받지 못한 주문 자동취소', value: s.pos === '사용' ? '1분' : '15분' },
      ], 4);
    }

    let basic;
    if (S.edit === 'basic') {
      const d = S.draft;
      const e = S.errors;
      basic = html`<div class="form-grid">
        ${ui.formRow({ label: '매장명', forId: 'sd-name', control: ui.input({ id: 'sd-name', value: d.name, w: 'l', max: 30, on: 'draft', bad: !!e.name }), error: e.name })}
        ${ui.formRow({ label: '사업자등록번호', tip: ['매출구간 파일을 대조하는 번호예요', '고치면 다음 대조부터 새 번호로 맞춰요. 지난 대조 및 수수료는 그대로예요'], forId: 'sd-bizNo', control: ui.input({ id: 'sd-bizNo', value: d.bizNo, w: 'm', max: 12, on: 'draft', bad: !!e.bizNo }), error: e.bizNo })}
        ${ui.formRow({ label: '종사업장번호', forId: 'sd-subBizNo', control: ui.input({ id: 'sd-subBizNo', value: d.subBizNo, w: 's', max: 4, on: 'draft', bad: !!e.subBizNo }), error: e.subBizNo })}
        ${d.bizNo !== s.bizNo ? ui.formRow({ label: '고치는 사유', forId: 'sd-bizReason', control: ui.input({ id: 'sd-bizReason', value: d.bizReason, w: 'xl', max: 100, on: 'draft', bad: !!e.bizReason }), error: e.bizReason }) : ''}
        ${ui.formRow({ label: '상호명', tip: ['사업자등록증에 적힌 상호예요'], forId: 'sd-tradeName', control: ui.input({ id: 'sd-tradeName', value: d.tradeName, w: 'l', max: 30, on: 'draft' }) })}
        ${ui.formRow({ label: '대표자', forId: 'sd-owner', control: ui.input({ id: 'sd-owner', value: d.owner, w: 's', max: 20, on: 'draft', bad: !!e.owner }), error: e.owner })}
        ${ui.formRow({ label: '휴대폰', forId: 'sd-phone', control: ui.input({ id: 'sd-phone', value: d.phone, w: 's', max: 13, on: 'draft', bad: !!e.phone }), error: e.phone })}
        ${ui.formRow({ label: '일반전화', tip: ['사장님사이트 매장 정보에서 고칠 수 있어요'], control: html`<span class="tnum">${s.tel || '-'}</span>` })}
        ${ui.formRow({ label: '실운영자', tip: ['대표자와 실제로 매장을 운영하는 분이 다를 때 넣어요'], forId: 'sd-operator', control: ui.input({ id: 'sd-operator', value: d.operator, w: 's', max: 20, on: 'draft' }) })}
        ${ui.formRow({ label: '실운영자 휴대폰', forId: 'sd-opPhone', control: ui.input({ id: 'sd-opPhone', value: d.opPhone, w: 's', max: 13, on: 'draft', bad: !!e.opPhone }), error: e.opPhone })}
        ${ui.formRow({ label: '세금계산서 이메일', forId: 'sd-taxEmail', control: ui.input({ id: 'sd-taxEmail', value: d.taxEmail || '', w: 'l', max: 60, on: 'draft' }) })}
        ${ui.formRow({ label: '연락 가능 시간', forId: 'sd-contactHours', control: ui.input({ id: 'sd-contactHours', value: d.contactHours, w: 's', max: 15, on: 'draft' }) })}
        ${ui.formRow({ label: 'POS 연동', control: ui.segmented({ items: [{ value: '사용', label: '사용' }, { value: '사용 안 함', label: '사용 안 함' }], value: d.pos, action: 'pos', label: 'POS 연동' }) })}
      </div>`;
    } else {
      basic = ui.kv([
        { label: '매장명', value: s.name }, { label: '상호명', value: s.tradeName || s.name }, { label: '간판명', value: s.signName }, { label: '사업자등록번호', value: s.bizNo, num: true }, { label: '종사업장번호', value: s.subBizNo || '없음', num: true }, { label: '대표자', value: s.owner },
        { label: '휴대폰', value: s.phone, num: true }, { label: '일반전화', value: s.tel || '-', num: true, tip: ['사장님사이트 매장 정보에서 고칠 수 있어요'] }, { label: '실운영자', value: s.operator ? `${s.operator}${s.opPhone ? ` ${s.opPhone}` : ''}` : '대표자와 같음' }, { label: '연락 가능 시간', value: s.contactHours, num: true }, { label: 'POS 연동', value: s.pos }, { label: '네이버 플레이스', value: s.naver ? `${s.naver.status}, ${s.naver.placeName}${s.naver.show === false ? ', 리뷰 버튼 숨김' : ''}` : '연결 전', tip: ['사장님이 사장님사이트에서 연결하셔야 해요', '연결하면 손님이 주문 뒤 영수증 없이 네이버 리뷰를 쓸 수 있어요'] }, { label: '매장 생성일', value: fmt.date(s.createdAt), num: true },
        { label: '사장님 아이디', value: s.loginId || '-', tip: ['사장님이 가입하실 때 정하신 사장님사이트 로그인 아이디예요', '비밀번호는 운영팀도 볼 수 없어요'] }, { label: '세금계산서 이메일', value: s.taxEmail || '-' }, { label: '주소', value: s.address, span: 2 },
      ], 4);
    }
    const pend = s.pendingChange && S.edit !== 'org'
      ? html`<div class="alert-line" style="margin-bottom:var(--sp-12)">${ui.msg(`${fmt.date(s.pendingChange.from)}부터 ${s.pendingChange.text} 바꾸도록 예약했어요 (사유: ${s.pendingChange.reason})`, 'warn')}${ui.button({ label: '예약 취소', size: 'sm', action: 'pendCancel' })}</div>` : '';
    return html`<div class="stack">
      ${ui.panel({ title: '소속 및 분류', tip: ['소속, 과금, 분류, 귀속은 사유 및 적용 시작일을 정해 바꿔요'], actions: editButtons('org'), body: html`${pend}${org}` })}
      ${ui.panel({ title: '기본 정보', tip: ['간판명과 주소는 사장님사이트 보기에서 수정할 수 있어요'], actions: html`${editButtons('basic')}`, body: basic })}
      ${flowPanel(s)}
      ${loginPanel(s)}
      ${App.tablePanel(s, { qrOf: (t) => { const q = App.data.qrs.find((x) => x.store === s.code && x.status === '연결됨' && x.target === t.name); return q ? q.code : ''; } })}
    </div>`;
  }

  /* 진행 중 주문: 오늘 들어와 아직 끝나지 않은 주문 (주문접수, 준비완료) */
  const inProgressOf = (s) => (D.orders || []).filter((o) => o.store === s.code && o.at.slice(0, 10) === App.TODAY && (o.status === '주문접수' || o.status === '준비완료')).length;
  /* 주문 처리 단계 (QR-75 확정 기준, 2026-12-18): 관리자사이트와 사장님사이트가 같은 값을 공유한다
     관리자는 모든 항목을 바꾸고, 모든 항목은 매장이 일시중지이고 끝나지 않은 당일 주문이 0건일 때만 저장한다. 편집 칸은 App.flowEditor를 함께 쓴다 */
  function flowPanel(s) {
    const fixed = App.flowFixed(s);
    const noOrder = s.opForm === '비주문형';
    const cur = App.flowOf(s);
    const F = S.flow;
    const lock = App.stepLockOf(s, inProgressOf(s));
    const can = App.canPgAdmin();
    const types = [s.eat !== false ? '먹고가기' : null, s.take !== false ? '포장하기' : null].filter(Boolean);
    let body;
    if (F) {
      const why = lock ? lock.reason : '';
      body = html`${lock ? ui.msg(`${lock.reason} (지금 ${s.bizStatus}, 끝나지 않은 주문 ${lock.n || 0}건)`, 'warn') : ''}${App.flowEditor({ d: F, off: !!lock, why, canSteps: true, canCallMax: true, types: types.length ? types : ['먹고가기', '포장하기'], errors: S.errors || {} })}`;
    } else if (noOrder) {
      body = html`<span class="muted">비주문형은 주문을 받지 않아요</span>`;
    } else if (fixed) {
      body = ui.kv([{ label: '단계', value: `지금 흐름 그대로 (${fixed})` }, { label: '받지 못한 주문 자동취소', value: s.pos === '사용' ? '1분' : '15분' }], 2);
    } else {
      body = ui.kv([
        { label: '단계', value: App.flowStepsLabel(cur) },
        { label: '처리 방식', value: App.flowModeText(cur) },
        { label: '먹고가기 호출', value: App.flowCallText(cur, 'eat') },
        { label: '포장하기 호출', value: App.flowCallText(cur, 'take') },
        { label: '호출 횟수', value: `한 주문에 ${cur.callMax}번` },
        { label: '받지 못한 주문 자동취소', value: '15분' },
      ], 3);
    }
    /* 매장 설정은 사장님사이트 한 곳에서 고친다. 관리자는 마스터로 들어가 사장님에게 잠긴 칸까지 바꾼다 (2026-12-18 매장 설정 한 곳 결정) */
    const editWhy = noOrder ? '비주문형은 주문을 받지 않아요' : fixed ? `${fixed} 매장은 지금 흐름을 그대로 써요` : !can ? '권한이 있는 계정만 수정할 수 있어요' : null;
    return ui.panel({
      title: '주문 처리 단계',
      tip: ['사장님사이트 주문 처리 단계에서 고쳐요', '영업을 일시중지하고 끝나지 않은 주문이 없을 때 바꿀 수 있어요'],
      actions: ui.button({ label: '사장님사이트에서 수정', icon: 'external', action: 'ownerAt', value: '/store/flow', disabled: !!editWhy, why: editWhy }),
      body,
    });
  }

  /* 손님 로그인 (기준서 '손님 로그인', 2026-12-16): 로그인을 받을지와 받을 수단을 매장마다 함께 정한다
     매장마다 다른 것이 평범해 사유는 받지 않고 매장 이력에 남긴다. 진행 중 주문에 영향이 없어 바로 적용한다 */
  function loginPanel(s) {
    const cur = App.loginOf(s);
    const can = App.canPgAdmin();
    const L = S.login;
    const bl = App.brandLoginOf(App.brand(s.brandId));
    let body;
    if (L) {
      body = html`<div class="form-grid">
        ${ui.formRow({ label: '로그인 받기', control: ui.segmented({ items: App.LOGIN_ASK, value: L.ask, action: 'lgAsk', label: '로그인 받기' }) })}
        ${L.ask === 'login' ? ui.formRow({ label: '받을 수단', control: html`<div class="inline-row">${App.LOGIN_KINDS.map((k) => ui.checkbox({ id: 'lg-' + k.key, checked: L.kinds.includes(k.key), label: k.soon ? `${k.label} (${k.soon})` : k.label, on: 'lgKind', value: k.key, disabled: !!k.soon }))}</div>`, error: S.errors.lgList }) : ''}
        ${L.ask === 'login' ? ui.formRow({ label: '로그인 없이 주문', tip: ['할 수 있음이면 로그인 화면에 \'로그인 없이 주문하기\' 버튼이 보여요'], control: ui.segmented({ items: App.LOGIN_FREE, value: L.guest ? 'on' : 'off', action: 'lgGuest', label: '로그인 없이 주문' }) }) : ''}
        ${L.ask === 'phone' ? ui.formRow({ label: '번호 없이 주문', tip: ['할 수 있음이면 번호 입력 화면에 \'번호 없이 주문하기\' 버튼이 보여요'], control: ui.segmented({ items: App.LOGIN_FREE, value: L.phoneSkip ? 'on' : 'off', action: 'lgSkip', label: '번호 없이 주문' }) }) : ''}
      </div>`;
    } else {
      body = ui.kv([
        ...(bl ? [{ label: '브랜드 기본값', value: App.loginSame(cur, bl) ? '같음' : html`다름 <span class="muted">${App.loginText(bl)}</span>`, span: 2 }] : []),
        { label: '로그인 받기', value: App.loginAskLabel(cur.ask) },
        { label: '받을 수단', value: cur.ask === 'login' ? App.loginLabel(cur.kinds) : '-' },
        ...(cur.ask === 'login' ? [{ label: '로그인 없이 주문', value: cur.guest ? '할 수 있음' : '할 수 없음' }] : []),
        ...(cur.ask === 'phone' ? [{ label: '번호 없이 주문', value: cur.phoneSkip ? '할 수 있음' : '할 수 없음' }] : []),
      ], 2);
    }
    return ui.panel({
      title: '손님 로그인',
      tip: ['사장님사이트 주문 시작 화면에서 고쳐요', '한 번 로그인한 손님은 그룹관 안 다른 매장에서 다시 로그인하지 않아요'],
      actions: ui.button({ label: '사장님사이트에서 수정', icon: 'external', action: 'ownerAt', value: '/store/entry', disabled: !can, why: can ? null : '권한이 있는 계정만 수정할 수 있어요' }),
      body,
    });
  }

  /* ---------- 운영 단계 ---------- */
  function stagesTab(s) {
    const info = App.stageInfo(s.stages);
    const pct = info.total ? Math.round((info.done / info.total) * 100) : 0;
    const label = (st, i) => (st === 'done' ? '완료' : st === 'na' ? '해당 없음' : i === info.now ? '지금 할 일' : '대기');
    /* 지금 할 일 단계 아래에 누가 무엇을 하면 되는지와 운영팀이 바로 도울 수 있는 버튼을 둔다 (2026-12-14) */
    const code = encodeURIComponent(s.code);
    const noCard = (!s.payMethod || s.payMethod === '결제수단 등록 전');
    const own = (hash, label) => ui.button({ label, size: 'sm', action: 'ownerAt', value: hash, icon: 'external' });
    const go = (href, label) => ui.button({ label, size: 'sm', href });
    const GUIDE = [
      null,
      /* 사업자 확인은 사업자등록번호 조회로 끝난다. 사업자등록증은 조건이 아니다 (2026-12-16 결정) */
      ['운영팀이 사업자등록번호를 조회해 휴업 또는 폐업이 아니면 완료로 바꿔요', html`${go(`#/stores/${code}/info`, '매장 정보 보기')}`],
      ['사장님이 사장님사이트 홈에서 운영 형태 및 요금제를 고르셔야 하지만 전화로 정하셨다면 운영팀이 매장 정보에서 대신 정할 수 있어요', html`${go(`#/stores/${code}/info`, '운영 형태 정하기')}${own('/home', '사장님사이트 홈')}`],
      ['사장님이 결제사 인증창에서 이용료 카드를 등록하셔야 해요', html`${noCard ? ui.button({ label: '링크 보내기', size: 'sm', action: 'cardLink' }) : ''}${go(`#/stores/${code}/fee`, '이용료 및 결제 보기')}`],
      ['사장님이 메뉴를 등록하시면 운영팀이 손님 주문 화면을 검수해요', html`${own('/menu', '사장님사이트 메뉴판')}`],
      ['선불 결제를 쓰는 매장만 신청하고 서류와 계약을 마치면 완료돼요', html`${go(`#/stores/${code}/fee`, '이용료 및 결제 보기')}`],
      ['운영팀이 QR카드 배송을 등록하고, 설치를 마치면 오른쪽 설치 완료 처리를 눌러요', html`${go(`#/deliveries?q=${encodeURIComponent(s.name)}`, '배송 관리')}`],
      ['손님 주문이 처음 들어오면 저절로 완료돼요', html`${go(`#/orders?store=${code}`, '주문 내역 보기')}`],
    ];
    const guide = (i) => { const g = GUIDE[i]; return g ? html`<div class="step-guide btn-group">${g[1]}</div>` : ''; };
    /* 운영 단계는 순서대로만 가지 않는다. 운영팀이 개입하면 뒤 단계를 먼저 처리할 수 있어 대기 단계도 눌러 열고 바로 처리한다 (2026-12-14 결정) */
    const open = S.stageOpen != null && s.stages[S.stageOpen] === 'wait' ? S.stageOpen : info.now;
    const steps = html`<ol class="steps">${App.stageList(s.stages).map(({ v: st, i, no }) => {
      const isOpen = i === open && st === 'wait';
      const can = st === 'wait' && !isOpen;
      return html`<li ${App.attrs({ class: `step${i === info.now ? ' is-now' : ''}${isOpen ? ' is-open' : ''}${st === 'na' ? ' is-na' : ''}${can ? ' is-openable' : ''}`, 'data-action': can ? 'stageOpen' : null, 'data-value': can ? i : null })}><span class="step-no">${no}</span><span class="step-name">${App.STAGES[i]}${isOpen && GUIDE[i] ? ui.tip(GUIDE[i][0].split('. ')) : ''}</span>${ui.badge(label(st, i))}${isOpen ? guide(i) : ''}</li>`;
    })}</ol>`;
    const progress = ui.panel({
      title: '운영 단계',
      tip: ['끝나지 않은 첫 단계를 지금 할 일로 보여 줘요', '대기 단계를 누르면 먼저 처리할 수 있어요'],
      body: html`<div class="progress-head"><span><b>${pct}%</b> <span class="sub tnum">${info.done}/${info.total}단계</span></span></div><div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>${steps}`,
    });
    const installed = !!s.installDate;
    /* 설치 완료는 운영 형태 및 요금제(구독형)를 정한 이용 중 매장만 한다 (2026-12-08 결정) */
    const installBlock = s.serviceStatus !== '이용 중' ? '이용 중인 매장만 설치 완료로 처리할 수 있어요' : App.agreePending(s) ? '이용 계약을 마치면 설치 완료로 처리할 수 있어요' : !s.opForm ? '운영 형태를 정하면 설치 완료로 처리할 수 있어요' : s.billingType === '구독형' && App.freeNeedCard(s) && (!s.payMethod || s.payMethod === '결제수단 등록 전') ? '카드를 등록하면 설치 완료로 처리할 수 있어요' : s.billingType === '구독형' && !s.plan ? '요금제를 정하면 설치 완료로 처리할 수 있어요' : null;
    const fd = App.freeDaysOf(s);
    const freeText = fd.days === 0 ? `없음 (${fd.src})` : installed && s.freeEnd ? `${fmt.date(App.freeStartDay(s.installDate))} ~ ${fmt.date(App.addDays(s.freeEnd, -1))}` : `${fd.label} (${fd.src})`;
    const install = ui.panel({
      title: '설치',
      tip: ['운영팀이 설치 완료로 처리한 날이에요', '사용 정착 관리의 기준일이고, 무료 기간은 다음 날부터 시작해요'],
      actions: installed ? '' : ui.button({ label: '설치 완료 처리', variant: 'primary', action: 'install', disabled: !!installBlock, title: installBlock }),
      body: html`${ui.kv([
        { label: '설치일', value: fmt.date(s.installDate), num: true },
        { label: '무료 기간', value: s.conv ? `${fmt.date(App.addDays(s.conv.firstPay, -1))}까지 (사유: ${s.conv.label})` : freeText, num: true },
        ...(!installed && !s.conv && fd.days !== 0 && s.billingType === '구독형' ? [{ label: '무료 기간 시작 조건', value: App.freeNeedCard(s) ? `카드 등록 뒤 시작${(!s.payMethod || s.payMethod === '결제수단 등록 전') ? ' (카드 등록 전)' : ''}` : '카드 없이 시작', tip: ['브랜드 무료 기간 설정을 따라요'] }] : []),
        { label: '설치 및 교육 일정', value: html`${s.visit ? html`<span class="tnum">${fmt.date(s.visit.date)} ${s.visit.time}</span> ` : installed ? '-' : ''}${installed || S.visit ? '' : ui.button({ label: s.visit ? '바꾸기' : '일정 잡기', size: 'sm', action: 'visitOpen' })}` },
        { label: '사용 교육', value: s.training ? fmt.date(s.training) : installed ? ui.button({ label: '교육 완료로 기록', size: 'sm', action: 'training' }) : '-' },
        { label: 'QR카드 배송 상태', value: s.qrShip ? html`${ui.badge(s.qrShip)} <a href="#/deliveries?q=${encodeURIComponent(s.name)}">배송 관리에서 보기</a>` : '-' },
      ], 2)}${S.visit ? html`<div class="inline-edit"><div class="inline-row">${ui.input({ id: 'vs-date', type: 'date', value: S.visit.date, w: 'm', on: 'visitF', label: '방문 날짜' })}${ui.input({ id: 'vs-time', type: 'time', value: S.visit.time, w: 's', on: 'visitF', label: '방문 시각' })}<div class="btn-group">${ui.button({ label: '취소', size: 'sm', action: 'visitCancel' })}${ui.button({ label: '저장', size: 'sm', variant: 'primary', action: 'visitSave' })}</div></div>${S.errors.visit ? ui.msg(S.errors.visit) : ''}</div>` : ''}`,
    });
    return html`<div class="two-col">${progress}${install}</div>`;
  }

  /* ---------- 이용료/결제: 과금 유형에 따라 내용이 통째로 달라진다 ---------- */
  /* 결제수단별 수수료: 정책을 따르고, 특정 매장만 행을 직접 수정할 수 있다 (2026-12-08 결정) */
  /* 결제 연동 및 수수료: 결제수단마다 받는 PG사와 총 수수료율을 표 하나로 본다 (2026-12-10 결정)
     받는 PG사는 결제 연동에서만 정하고, 수수료 정책은 소프트페이 매출만 둔다. 1차 원가는 PG사 원가표에서 따라온다 */
  const PG_FIELDS = [
    { key: 'nice', label: 'NICE PG Key', pg: 'NICE' },
    { key: 'kicc', label: 'KICC PG Key', pg: 'KICC' },
    /* 수기결제(Key in)는 결제 키를 따로 받는다. 쓰는 매장만 넣는다 */
    { key: 'kiccKeyin', label: 'KICC 수기결제 Key', of: 'KICC', keyin: true },
    { key: 'niceKeyin', label: 'NICE 수기결제 Key', of: 'NICE', keyin: true },
  ];
  const PG_USE = PG_FIELDS.filter((f) => f.pg);
  App.PG_FIELDS = PG_FIELDS;
  const fieldsOf = (pg) => PG_FIELDS.filter((f) => (f.pg || f.of) === pg);
  /* 키를 받는 PG사 중 하나라도 주는 결제수단만 결제 연동 대상이다 */
  const PAY_KEYS = D.payMethods.filter((m) => PG_USE.some((f) => App.keyPgMethods(f.pg).includes(m.key))).map((m) => m.key);
  const mName = (k) => App.method(k).name;
  const pgsFor = (m) => PG_USE.map((f) => f.pg).filter((pg) => App.keyPgMethods(pg).includes(m));
  const methodPg = App.methodPg;
  const pgOf = App.pgOf;
  const needPg = App.needPg;

  /* 결제 연동이 없는 매장(예: 수수료형 나중에 결제)은 PG 연결 없이 수수료만 본다 (2026-12-10 결정) */
  function feeOnlyPanel(s) {
    const f = App.feeOf(s);
    const e = S.errors;
    const canFee = App.canFeeAdmin();
    const fd = S.edit === 'fee' ? S.feeDraft : null;
    const busy = !!S.edit || !!S.pg;
    const actions = fd ? editButtons('fee')
      : html`${s.overrides && Object.keys(s.overrides).length ? ui.button({ label: '직접 수정 되돌리기', action: 'feeReset', disabled: !canFee || busy, title: canFee ? null : '관리자만 고칠 수 있어요' }) : ''}${ui.button({ label: '수수료 직접 수정', action: 'edit', value: 'fee', disabled: !canFee || busy, title: canFee ? null : '관리자만 고칠 수 있어요' })}`;
    const rows = f.rows.filter((r) => r.soft != null);
    const policyVal = html`${f.policy.name} <span class="sub">${f.source === '기본' ? '' : f.source === '매장' ? '매장에 적용' : html`<a href="#/fees/policy?pol=${f.policy.id}">${f.by} ${f.source}</a>`}</span>`;
    const fdHead = fd ? html`<div class="inline-fields" style="margin-top:var(--sp-16)">
      ${f.source === '매장' || f.source === '기본' ? ui.field({ label: '이 매장 정책', tip: ['대리점이나 브랜드에 정책이 없을 때만 매장에 적용할 수 있어요'], forId: 'fd-policyId', control: ui.select({ id: 'fd-policyId', value: fd.policyId, w: 'm', on: 'feeDraft', options: D.feePolicies.map((x) => ({ value: x.id, label: x.name })) }) }) : ''}
      ${ui.field({ label: '적용 시작 결제일자', tip: ['이날 결제분부터 적용해요', '지난 결제분에는 소급하지 않아요'], forId: 'fd-from', control: ui.input({ id: 'fd-from', type: 'date', value: fd.from, w: 's', on: 'feeDraft', bad: !!e.fdFrom }), error: e.fdFrom })}
      ${ui.field({ label: '사유', forId: 'fd-reason', control: ui.input({ id: 'fd-reason', value: fd.reason, w: 'l', max: 100, on: 'feeDraft', bad: !!e.fdReason }), error: e.fdReason })}
    </div>` : '';
    const pend = s.feePending && !fd ? html`<div class="alert-line">${ui.msg(`${fmt.date(s.feePending.from)} 결제분부터 수수료를 바꾸도록 예약했어요 (사유: ${s.feePending.reason})`, 'warn')}${canFee ? ui.button({ label: '예약 취소', size: 'sm', action: 'feePendCancel' }) : ''}</div>` : '';
    const table = ui.table({ rows, rowKey: 'key', label: '결제수단별 수수료', columns: [
      { key: 'name', label: '결제수단', width: 168 },
      { key: 'soft', label: '소프트페이 매출', width: 168, grow: true, num: !fd, render: (r) => (fd ? ui.input({ id: 'fs-' + r.key, value: fd.rows[r.key].soft, w: 'xs', max: 5, num: true, suffix: '%', on: 'feeRow', bad: !!e['fs-' + r.key], label: r.name + ' 소프트페이 매출' }) : html`${fmt.pct(r.soft)}${r.overridden ? html` ${ui.badge('직접 수정', 'brand')}` : ''}`) },
    ] });
    return ui.panel({
      title: '수수료',
      tip: ['수수료 정책의 결제수단별 소프트페이 매출이에요'],
      actions,
      body: html`${pend}<div class="facts"><span><em>수수료 정책</em>${policyVal}</span><span><em>매출구간</em>${s.tier}</span><span><em>영업 지급</em>${App.salesText(s.salesAttr)}</span></div>${fdHead}
        <h3 class="pg-sec">결제수단별 수수료</h3><div class="table-scroll" style="max-height:none">${table}</div>`,
    });
  }

  function pgPanel(s) {
    const k = pgOf(s);
    const e = S.errors;
    const canPg = App.canPgKey();
    const canFee = App.canFeeAdmin();
    const d = S.pg;
    const fd = S.edit === 'fee' ? S.feeDraft : null;
    const cur = d || k;
    const f = App.feeOf(s);
    const val = (v) => (v ? html`<span class="tnum">${v}</span>` : html`<span class="muted">없음</span>`);
    const cell = (id, control) => html`${control}${ui.fieldMsg(e[id])}`;
    const mainKey = (pg) => PG_USE.find((x) => x.pg === pg).key;
    const hasKey = (pg) => !!(cur && String(cur[mainKey(pg)] || '').trim());
    const usedBy = (pg) => (cur ? PAY_KEYS.filter((m) => methodPg(cur, m) === pg) : []);
    /* 그룹관 통합결제 중이면 이 매장의 모든 주문을 통합결제 키로 결제하고, 매장 키는 쓰지 않고 보관한다 (2026-12-10 결정) */
    const ug = !d && App.unifiedGroupOf ? App.unifiedGroupOf(s) : null;
    const busy = !!S.edit || !!d;
    const actions = d ? html`${ui.button({ label: '취소', action: 'pgCancel' })}${ui.button({ label: k ? '저장' : '연결', variant: 'primary', action: 'pgSave' })}`
      : fd ? editButtons('fee')
      : html`${f.applies && s.overrides && Object.keys(s.overrides).length ? ui.button({ label: '직접 수정 되돌리기', action: 'feeReset', disabled: !canFee || busy, title: canFee ? null : '관리자만 고칠 수 있어요' }) : ''}${f.applies ? ui.button({ label: '수수료 직접 수정', action: 'edit', value: 'fee', disabled: !canFee || busy, title: canFee ? null : '관리자만 고칠 수 있어요' }) : ''}${ui.button({ label: k ? '결제 연동 수정' : 'PG 연결하기', variant: k ? undefined : 'primary', action: 'pgOpen', disabled: busy || !canPg, title: canPg ? null : '관리자만 넣고 고칠 수 있어요' })}`;
    const modeRow = d ? html`<div class="pg-mode">${ui.segmented({ items: [{ value: 'same', label: 'PG사 하나로 받기' }, { value: 'split', label: '결제수단별로 PG사 지정' }], value: d.split ? 'split' : 'same', action: 'pgMode', label: '받는 방식' })}${d.split ? '' : ui.segmented({ items: PG_USE.map((x) => ({ value: x.pg, label: x.pg })), value: d.use, action: 'pgUse', label: '받는 PG사' })}</div>` : '';
    const pgOfRow = (m) => (ug ? (ug.up ? methodPg(ug.up.keys, m) : null) : cur ? methodPg(cur, m) : null);
    /* 사용 여부: 매장이 이 결제수단을 손님에게 열지 정한다. 쓸 수 없는 까닭(키, 계약)은 옆에 글로 적는다 (2026-12-11) */
    const isOff = (m) => (fd ? !!(fd.off || {})[m] : !!(s.methodOff || {})[m]);
    const status = (m) => {
      const pg = pgOfRow(m);
      const why = !pg ? '받는 PG사 없음' : ug ? '' : !hasKey(pg) ? '키 필요' : !App.pgContract(App.KEY_PG[pg], m) ? '미계약' : '';
      const over = f.applies && (f.rows.find((x) => x.key === m) || {}).overridden ? ui.badge('수수료 직접 수정', 'brand') : '';
      if (fd && pg) return html`<span class="use-cell">${ui.segmented({ items: [{ value: m + ':on', label: '사용' }, { value: m + ':off', label: '미사용' }], value: m + (isOff(m) ? ':off' : ':on'), action: 'methodUse', label: `${mName(m)} 사용 여부` })}${why ? html`<span class="sub">${why}</span>` : ''}</span>`;
      if (!pg || isOff(m) || why) return html`${ui.badge('미사용', 'neutral')}${why ? html`<span class="sub use-why">${why}</span>` : ''}`;
      return html`${ui.badge('사용', 'ok')}${ug ? html`<span class="sub use-why">그룹관 통합결제</span>` : ''}${over}`;
    };
    const pgCell = (m) => (d && d.split
      ? ui.select({ id: 'pgm-' + m, value: d.methods[m] || '', w: 's', on: 'pgMethod', label: `${mName(m)} 받는 PG사`, options: [{ value: '', label: '받지 않음' }, ...pgsFor(m).map((pg) => ({ value: pg, label: pg }))] })
      : pgOfRow(m) ? (ug ? `통합결제 ${pgOfRow(m)}` : pgOfRow(m)) : html`<span class="muted">-</span>`);
    /* 총 수수료율 칸: 1차 원가, 소프트페이 매출, 영업 지급 수수료는 툴팁으로 본다 */
    const feeCell = (m) => {
      const r = f.rows.find((x) => x.key === m);
      if (fd) return ui.input({ id: 'fs-' + m, value: fd.rows[m].soft, w: 'xs', max: 5, num: true, suffix: '%', on: 'feeRow', bad: !!e['fs-' + m], label: mName(m) + ' 소프트페이 매출' });
      /* 결제 연동을 고치는 중이면 고른 PG사 기준으로 바로 다시 셈한다 */
      const label = pgOfRow(m);
      if (!label || r.soft == null) return html`<span class="muted">-</span>`;
      const pg = App.KEY_PG[label];
      const cost = App.pgCostOf(pg, m, s.tier);
      const total = +(cost + r.soft + f.sales).toFixed(2);
      return html`<span class="fee-total"><b class="tnum">${fmt.pct(total)}</b>${ui.tip([`1차 원가 ${fmt.pct(cost)} (${pg}, ${s.tier})`, `소프트페이 매출 ${fmt.pct(r.soft)}, 영업 지급 ${fmt.pct(f.sales)}`])}</span>`;
    };
    const rowKeys = d ? PAY_KEYS : PAY_KEYS.filter((m) => pgOfRow(m));
    const cols = [
      { key: 'm', label: '결제수단', width: 168, render: (r) => mName(r.m) },
      { key: 'pg', label: '받는 PG사', width: 168, render: (r) => pgCell(r.m) },
      ...(f.applies ? [{ key: 'fee', label: fd ? '소프트페이 매출' : '총 수수료율', width: 168, num: !fd, render: (r) => feeCell(r.m) }] : []),
      { key: 'st', label: '사용 여부', width: 200, grow: true, render: (r) => status(r.m) },
    ];
    const methodTable = html`<div class="table-scroll" style="max-height:none">${ui.table({ rows: rowKeys.map((m) => ({ m })), rowKey: 'm', label: '결제수단별 PG사 및 수수료', columns: cols, empty: ui.empty({ text: 'PG를 연결하면 결제수단이 보여요' }) })}</div>`;
    const off = PAY_KEYS.length - rowKeys.length;
    /* PG사별 키 묶음. 쓰지 않는 PG사 키는 지우지 않고 보관 중으로 둔다 */
    /* PG사별 키: PG사 한 줄씩 표로 본다. 쓰지 않는 PG사 키는 지우지 않고 보관 중으로 둔다 */
    const keyState = (pg) => {
      const used = usedBy(pg).length; const key = hasKey(pg);
      return ug && key ? ui.badge('보관 중', 'neutral') : used ? (key ? ui.badge('연결됨', 'ok') : ui.badge('키 필요', 'warn')) : key ? ui.badge('보관 중', 'neutral') : ui.badge('키 없음', 'neutral');
    };
    const keyCell = (f) => (!f ? html`<span class="muted">-</span>` : d ? cell('pg-' + f.key, ui.input({ id: 'pg-' + f.key, value: d[f.key], w: 'fill', max: 100, on: 'pg', bad: !!e['pg-' + f.key], label: f.label })) : val(k && k[f.key]));
    const keyTable = ui.table({ rows: PG_USE.map((x) => ({ pg: x.pg })), rowKey: 'pg', label: 'PG사별 키', columns: [
      { key: 'pg', label: 'PG사', width: 120 },
      { key: 'st', label: '상태', width: 120, render: (r) => keyState(r.pg) },
      { key: 'n', label: '사용 결제수단 수', width: 120, num: true, render: (r) => (usedBy(r.pg).length ? `${usedBy(r.pg).length}개` : html`<span class="muted">없음</span>`) },
      { key: 'key', label: 'PG Key', width: 240, render: (r) => keyCell(PG_USE.find((x) => x.pg === r.pg)) },
      { key: 'keyin', label: '수기결제 Key', width: 240, grow: true, render: (r) => keyCell(PG_FIELDS.find((x) => x.of === r.pg && x.keyin)) },
    ] });
    const policyVal = html`${f.policy.name} <span class="sub">${f.source === '기본' ? '' : f.source === '매장' ? '매장에 적용' : html`<a href="#/fees/policy?pol=${f.policy.id}">${f.by} ${f.source}</a>`}</span>`;
    const fdHead = fd ? html`<div class="inline-fields" style="margin-top:var(--sp-16)">
      ${f.source === '매장' || f.source === '기본' ? ui.field({ label: '이 매장 정책', tip: ['대리점이나 브랜드에 정책이 없을 때만 매장에 적용할 수 있어요'], forId: 'fd-policyId', control: ui.select({ id: 'fd-policyId', value: fd.policyId, w: 'm', on: 'feeDraft', options: D.feePolicies.map((x) => ({ value: x.id, label: x.name })) }) }) : ''}
      ${ui.field({ label: '적용 시작 결제일자', tip: ['이날 결제분부터 적용해요', '지난 결제분에는 소급하지 않아요'], forId: 'fd-from', control: ui.input({ id: 'fd-from', type: 'date', value: fd.from, w: 's', on: 'feeDraft', bad: !!e.fdFrom }), error: e.fdFrom })}
      ${ui.field({ label: '사유', forId: 'fd-reason', control: ui.input({ id: 'fd-reason', value: fd.reason, w: 'l', max: 100, on: 'feeDraft', bad: !!e.fdReason }), error: e.fdReason })}
    </div>` : '';
    const pend = s.feePending && !fd ? html`<div class="alert-line">${ui.msg(`${fmt.date(s.feePending.from)} 결제분부터 수수료를 바꾸도록 예약했어요 (사유: ${s.feePending.reason})`, 'warn')}${App.canFeeAdmin() ? ui.button({ label: '예약 취소', size: 'sm', action: 'feePendCancel' }) : ''}</div>` : '';
    const needReason = d && (k || d.split);
    return ui.panel({
      title: '결제 연동 및 수수료',
      tip: ['결제수단마다 받는 PG사는 여기서만 정해요', '쓰지 않는 PG사 키는 지우지 않고 보관해요'],
      actions,
      body: html`${ug ? ui.msg(html`<a href="#/groups/${ug.g.id}">${ug.g.name}</a> 통합결제 중이라 ${ug.up && ug.up.store === s ? '그룹관 매장의 주문 돈을 모두 이 매장에서 받아요' : ug.up ? `결제 및 정산은 결제 받는 곳 ${ug.up.name}(${ug.up.kind})${App.josa(ug.up.kind, '이', '가').slice(ug.up.kind.length)} 받아요` : ''}`, 'ok') : ''}${k || d || ug ? '' : ui.msg('결제에 쓸 PG사를 고르고 그 PG사 키를 넣으면 선불 결제를 받을 수 있어요', 'warn')}${pend}
        <div class="facts">
          <span><em>선불 결제 신청</em>${ui.badge(k ? '완료' : '진행 중', k ? 'ok' : 'warn')}</span>${!k && s.stages[5] === 'wait' ? html`<span><em>선불 서류</em>${s.prepayAt ? `${fmt.date(s.prepayAt)} 제출` : '제출 전'} <a class="cell-link" href="prepay.html?code=${s.code}" target="_blank" rel="noopener">선불 신청 페이지</a></span>` : ''}
          ${f.applies ? html`<span><em>수수료 정책</em>${policyVal}</span><span><em>매출구간</em>${s.tier}</span><span><em>영업 지급</em>${App.salesText(s.salesAttr)}</span>` : ''}
        </div>
        ${fdHead}
        <h3 class="pg-sec">결제수단별 PG사${f.applies ? ' 및 수수료' : ''}</h3>${modeRow}${ui.fieldMsg(e['pg-methods'])}${methodTable}${!d && !fd && off > 0 && cur ? html`<p class="sub" style="margin-top:var(--sp-8)">받지 않는 결제수단 ${off}개</p>` : ''}
        <h3 class="pg-sec">PG사별 키</h3><div class="table-scroll" style="max-height:none">${keyTable}</div>
        ${upBlock(s, d)}
        ${needReason ? html`<div class="pg-reason">${ui.field({ label: d.split ? '수정 사유 (결제수단별로 PG사를 지정하는 이유)' : '수정 사유', forId: 'pg-reason', control: ui.input({ id: 'pg-reason', value: d.reason, w: 'xl', max: 100, on: 'pg', bad: !!e['pg-reason'] }), error: e['pg-reason'] })}</div>` : ''}`,
    });
  }

  /* 그룹관 통합결제 (2026-12-11 결정): 매장에는 통합결제용 입력 칸이 없다. 이 매장이 결제 받는 매장이거나 통합결제 중이면 보기로만 알린다 */
  function upBlock(s, d) {
    if (d) return '';
    const mine = D.groups.filter((g) => (s.groupIds || []).includes(g.id) && App.groupUpay(g) && App.groupUpay(g).store === s);
    if (!mine.length) return '';
    return html`<h3 class="pg-sec">통합결제</h3>${mine.map((g) => ui.msg(g.unified ? `${g.name} 그룹관의 결제 받는 곳이라 그룹관 매장의 주문 돈을 모두 이 매장에서 받아요` : `${g.name} 그룹관의 결제 받는 곳이라 통합결제를 켜면 그룹관 매장의 주문 돈을 모두 이 매장에서 받아요`, g.unified ? 'ok' : 'info'))}`;
  }

  /* 지자체 사업 무료 기간 (2026-12-11 결정) */
  /* 표 위 안내 줄이 여러 개일 때 줄 사이와 표 사이에 간격을 둔다 (2026-12-14) */
  App.msgStack = App.msgStack || ((inner) => (String(inner).trim() ? html`<div class="msg-stack" style="display:flex;flex-direction:column;gap:var(--sp-8);margin-bottom:var(--sp-16)">${inner}</div>` : ''));
  function govMsg(s) {
    const g = App.govState(s);
    if (!g || s.payStatus === '결제 실패') return '';
    const need = [!s.gov.signedAt ? '서비스 계약서 작성' : '', s.payMethod === '결제수단 등록 전' ? '카드 등록' : ''].filter(Boolean).join(' 및 ');
    if (!need) return ui.msg(`${fmt.date(App.addDays(s.gov.to, 1))}에 첫 결제해요`, 'ok');
    if (g.over) return ui.msg(`지자체 사업 무료 기간이 끝나 새 주문을 받을 수 없어요. ${App.josa(need, '을', '를')} 마치면 바로 다시 이용할 수 있어요`, 'bad');
    return ui.msg(`지자체 사업 무료 기간이라 ${fmt.date(s.gov.to)}까지 ${App.josa(need, '을', '를')} 마쳐야 새 주문을 계속 받아요`, g.soon ? 'warn' : 'info');
  }

  /* 전환 매장 (결정 51): 첫 결제 2027-01-01, 2027-01-31까지는 결제가 안 돼도 새 주문을 막지 않는다 */
  function convMsg(s) {
    if (!s.conv || s.payStatus === '결제 실패' || App.lastPaid(s)) return '';
    const noCard = s.payMethod === '결제수단 등록 전';
    /* 이용 계약 전: 카드가 있어도 결제하지 않고, 계약을 마친 날 첫 결제 (2026-12-11 결정)
       계약 전 매장의 새 주문은 당분간 막지 않는다. 막는 날은 개발 일정을 보고 유예 기간을 두어 정한다 (2026-12-16 A5) */
    if (!s.conv.signedAt) return ui.msg('이용 계약을 마친 날 첫 결제하지만 계약 전에도 새 주문은 막지 않아요', 'warn');
    if (App.TODAY > s.conv.graceEnd) return '';
    if (App.TODAY < s.conv.firstPay) return ui.msg(noCard ? `카드를 등록하면 ${fmt.date(s.conv.firstPay)}에 첫 결제해요` : `${fmt.date(s.conv.firstPay)}에 등록한 카드로 첫 결제해요`, noCard ? 'warn' : 'ok');
    return ui.msg(`${fmt.date(s.conv.graceEnd)}까지 첫 결제를 하면 계속 주문을 받아요`, 'warn');
  }

  /* 손님 결제수단 요약: 켜고 끄기는 사장님사이트 마스터 화면 '손님 결제수단'에서 한다 (2026-12-18 매장 설정 한 곳 결정) */
  function methodsPanel(s) {
    const can = App.canPgAdmin();
    const st = App.checkoutStates(s);
    const on = st.filter((x) => x.on).map((x) => x.m.name);
    const offOk = st.filter((x) => !x.on && !x.why).map((x) => x.m.name);
    return ui.panel({
      title: '손님 결제수단',
      tip: ['사장님사이트 손님 결제수단에서 고쳐요', '받는 PG사가 없는 결제수단은 켤 수 없어요'],
      actions: html`<span class="sub">${on.length}개 사용 중</span>${ui.button({ label: '사장님사이트에서 수정', icon: 'external', action: 'ownerAt', value: '/store/pay', disabled: !can, why: can ? null : '권한이 있는 계정만 수정할 수 있어요' })}`,
      body: ui.kv([
        { label: '사용 중', value: on.length ? on.join(', ') : '없음', span: 2 },
        { label: '켤 수 있지만 끈 결제수단', value: offOk.length ? offOk.join(', ') : '없음', span: 2 },
      ], 2),
    });
  }

  /* 오프라인 PG (2026-12-21): 단말기 결제는 온라인 PG와 따로 OFF TID 하나만 넣는다. PG Key와 PG사 선택이 없고,
     OFF TID는 모두 소프트먼트 사업자번호로 발급돼 매장마다 단말 사업자 정보를 받지 않는다. 매장당 1개 */
  function offPgPanel(s) {
    const o = App.offPgOf(s);
    const d = S.edit === 'offpg' ? S.draft : null;
    const e = S.errors;
    const can = App.canPgKey();
    const actions = d ? editButtons('offpg') : ui.button({ label: o ? '수정' : 'OFF TID 등록', action: 'edit', value: 'offpg', disabled: !!S.edit || !!S.pg || !can, title: can ? null : "'관리자' 표시 계정만 넣고 고칠 수 있어요" });
    const body = d
      ? html`<div class="inline-fields">${ui.field({ label: 'OFF TID', tip: ['비우고 저장하면 OFF TID를 지워요'], forId: 'sd-tid', control: ui.input({ id: 'sd-tid', value: d.tid, w: 'm', max: 20, on: 'draft', bad: !!e.tid }), error: e.tid })}${o ? ui.field({ label: '수정 사유', forId: 'sd-reason', control: ui.input({ id: 'sd-reason', value: d.reason, w: 'l', max: 60, on: 'draft', bad: !!e.reason }), error: e.reason }) : ''}</div>`
      : ui.kv([
          { label: 'OFF TID', value: o ? html`<span class="tnum">${o.tid}</span>` : html`<span class="muted">없음</span>` },
          { label: '등록', value: o ? `${fmt.date(o.at)} ${o.by}` : '-', num: true },
        ], 2);
    return ui.panel({ title: '오프라인 PG', tip: ['단말기 결제에 쓰는 OFF TID를 넣어요', '온라인 PG Key 없이 넣을 수 있어요', 'OFF TID는 소프트먼트 사업자번호로 발급돼요'], actions, body });
  }

  function feeTab(s) {
    const t = s.billingType;
    const parts = [];
    if (needPg(s)) parts.push(pgPanel(s));
    else if (App.feeOf(s).applies) parts.push(feeOnlyPanel(s));
    if (needPg(s)) parts.push(methodsPanel(s));
    if (s.opForm && s.opForm !== '비주문형') parts.push(offPgPanel(s));
    if (t === '구독형') {
      const failed = s.payStatus === '결제 실패';
      const admin = App.isAdmin();
      const link = App.payLinkOf(s);
      /* 카드 미등록 매장: 관리자사이트에서 카드 등록 링크를 보낸다. 기업 일괄 청구 매장은 카드가 없어도 된다 (2026-12-14 결정) */
      const noCard = (!s.payMethod || s.payMethod === '결제수단 등록 전') && !App.corpBill(s);
      const fuEdit = S.fu
        ? html`<div class="inline-edit"><div class="inline-edit-head"><h3>무료 이용 기간</h3><div class="btn-group">${ui.button({ label: '취소', action: 'fuCancel' })}${ui.button({ label: '적용', variant: 'primary', action: 'fuApply' })}</div></div><div class="inline-fields">
            ${ui.field({ label: '기간', tip: ['오늘 이후 날짜만 고를 수 있어요', '시작일은 오늘이 기본값이에요', '최대 기간은 없어요'], forId: 'fu-from', control: html`<div class="range">${ui.input({ id: 'fu-from', type: 'date', value: S.fu.from, min: App.TODAY, w: 's', on: 'fu', label: '시작일', bad: !!S.errors.fuDate })}<span class="range-sep">~</span>${ui.input({ id: 'fu-to', type: 'date', value: S.fu.to, min: S.fu.from || App.TODAY, w: 's', on: 'fu', label: '종료일', bad: !!S.errors.fuDate })}</div>`, error: S.errors.fuDate })}
            ${ui.field({ label: '사유 구분', forId: 'fu-cat', control: ui.select({ id: 'fu-cat', value: S.fu.cat, options: FU_CATS, placeholder: '선택', w: 's', on: 'fuCat', bad: !!S.errors.fuCat }), error: S.errors.fuCat })}
            ${ui.field({ label: '상세 사유', forId: 'fu-reason', control: ui.input({ id: 'fu-reason', value: S.fu.reason, w: 'l', max: 40, on: 'fu', bad: !!S.errors.fuReason }), error: S.errors.fuReason })}
          </div></div>`
        : '';
      const fuRows = s.freeUse || [];
      const fuList = fuRows.length ? html`<div style="margin-top:var(--sp-16)">${ui.table({
        rows: fuRows, label: '무료 이용 기간', noSeq: true,
        columns: [
          { key: 'period', label: '무료 이용 기간', width: 240, tnum: true, render: (f) => fuText(f) },
          { key: 'cat', label: '사유 구분', width: 96 },
          { key: 'reason', label: '상세 사유', width: 200 },
          { key: 'by', label: '적용', width: 180, render: (f) => `${f.by} ${fmt.date(f.at)}` },
          { key: 'state', label: '상태', width: 96, render: (f) => (f.state === '취소' ? html`<span title="${f.cancel.by} ${fmt.date(f.cancel.at)} (${f.cancel.reason})">취소</span>` : '적용') },
          { key: 'act', label: '', width: 80, render: (f) => (f.state === '적용' ? ui.button({ label: '취소', size: 'sm', action: 'fuUndo', value: f.id, disabled: !admin, why: '관리자만 취소할 수 있어요' }) : '') },
        ],
      })}</div>` : '';
      const fbEdit = S.freeBase
        ? html`<div class="inline-edit"><div class="inline-edit-head"><h3>무료 기간 일수</h3><div class="btn-group">${ui.button({ label: '취소', action: 'fbCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'fbSave' })}</div></div><div class="inline-fields">
            ${ui.field({ label: '일수', tip: ['비우면 브랜드 값 또는 기본값 1개월을 따라요'], forId: 'fb-days', control: ui.input({ id: 'fb-days', value: S.freeBase.days, w: 'xs', max: 3, num: true, suffix: '일', on: 'fb', bad: !!S.errors.fbDays }), error: S.errors.fbDays })}
            ${ui.field({ label: '사유', forId: 'fb-reason', control: ui.input({ id: 'fb-reason', value: S.freeBase.reason, w: 'l', max: 40, on: 'fb', bad: !!S.errors.fbReason }), error: S.errors.fbReason })}
          </div></div>`
        : '';
      const fuNow = App.freeUseNow(s);
      const fuWhy = !admin ? '관리자만 적용할 수 있어요' : s.paying ? '결제 중이라 잠시 뒤 적용할 수 있어요' : !s.nextPay && !failed ? '결제일이 정해진 뒤 적용할 수 있어요' : null;
      const fd = App.freeDaysOf(s);
      const corpB = App.corpBill(s);
      const corpP = corpB ? ui.panel({
        title: '구독',
        tip: ['기업이 소속 매장 이용료를 한꺼번에 내요', '매장별 청구로 예외를 둘 수 있어요'],
        actions: ui.button({ label: '매장별 청구로 예외 두기', action: 'billOwnOpen' }),
        body: ui.kv([
          { label: '요금제', value: !s.plan ? '정하기 전' : `${s.plan.name} 월 ${fmt.won(s.plan.price)}`, num: true },
          { label: '청구 방식', value: `${corpB.name} 일괄 청구` },
          { label: '이용료 청구', value: App.stopOf(s) ? '사용 중지 동안 청구하지 않아요' : '기업 청구에 포함' },
          { label: 'QR카드 추가 제작 결제 카드', value: s.qrCard || '등록 전' },
        ], 3),
      }) : null;
      /* 기업 일괄 청구 기업 소속이지만 이 매장만 매장별 청구로 예외를 둔 경우 (2026-12-16 결정) */
      const corpO = !corpB && s.billOwn && App.corpOf(s);
      if (corpO) parts.push(ui.panel({
        title: '청구 방식',
        actions: ui.button({ label: '기업 일괄 청구로 되돌리기', action: 'billOwnReset' }),
        body: ui.kv([
          { label: '청구 방식', value: html`매장별 청구 ${ui.badge('매장 예외', 'brand')}`, tip: [`${corpO.name}은 기업 일괄 청구예요`] },
          { label: '예외 사유', value: s.billOwn.reason },
          { label: '정한 날', value: `${fmt.date(s.billOwn.at)} ${s.billOwn.by}`, num: true },
        ], 3),
      }));
      parts.push(corpP || ui.panel({
        title: '구독',
        actions: html`${failed && !noCard && s.payMethod ? ui.button({ label: '다시 결제', action: 'opsRepay', disabled: !admin, why: '관리자만 다시 결제할 수 있어요' }) : ''}${failed ? ui.button({ label: '링크 보내기', action: 'repay' }) : ''}${!failed && !App.corpBill(s) ? ui.button({ label: '링크 보내기', action: 'cardLink' }) : ''}${s.conv && !s.conv.signedAt ? ui.button({ label: '계약 완료로 표시', action: 'convSign' }) : ''}${s.gov && !s.gov.signedAt ? ui.button({ label: '서비스 계약서 작성 완료로 표시', action: 'govSign' }) : ''}${s.installDate ? '' : ui.button({ label: '무료 기간 일수 수정', action: 'fbOpen', disabled: !!S.freeBase || !!S.fu })}${ui.button({ label: '무료 이용 기간', action: 'fuOpen', disabled: !!S.fu || !!S.freeBase || !!fuWhy, why: fuWhy })}`,
        body: html`${App.msgStack(html`${fuNow ? ui.msg(`${fmt.date(fuNow.to)}까지 이용료 없이 쓸 수 있어요`, 'info') : ''}${failed ? (App.convGrace(s) ? ui.msg(`${fmt.date(s.failedOn)} 첫 이용료가 결제되지 않았지만 ${fmt.date(s.conv.graceEnd)}까지 서비스는 계속 이용할 수 있어요`, 'warn') : !App.isB2C(s) ? ui.msg(`${fmt.date(s.failedOn)} 이용료가 결제되지 않았지만 서비스는 계속 이용할 수 있어요`, 'warn') : ui.msg(`${fmt.date(s.failedOn)} 이용료가 결제되지 않아 서비스를 이용할 수 없어요`, 'bad')) : ''}${link ? ui.msg(html`${link.auto ? `${fmt.date(link.sentOn)} 결제 실패 즉시 사장님에게 결제 링크를 ${App.payChannel(s)}${App.payChannel(s) === '이메일' ? '로' : '으로'} 보냈어요` : `${fmt.date(link.sentOn)} 결제 링크를 다시 보냈어요 (${link.count}번째)`}<a class="msg-link" href="paylink.html?code=${encodeURIComponent(s.code)}" target="_blank" rel="noopener">사장님이 받는 화면 보기</a>`, 'info') : ''}${!failed && s.cardLink ? ui.msg(`${fmt.date(s.cardLink.sentOn)} ${noCard ? '카드 등록' : '카드 변경'} 링크를 ${App.payChannel(s)}${App.payChannel(s) === '이메일' ? '로' : '으로'} 보냈어요 (${s.cardLink.count}번째)`, 'info') : ''}${convMsg(s)}${govMsg(s)}`)}${ui.kv([
          { label: '요금제', value: !s.plan ? '정하기 전' : html`${s.plan.name} 월 ${fmt.won(s.plan.price)}${s.planPending ? html` <span class="sub">${fmt.date(s.planPending.from)} 결제분부터 ${fmt.won(s.planPending.price)}</span>` : ''}`, num: true },
          ...(s.conv ? [{ label: '이용 계약', value: s.conv.signedAt ? `완료 ${fmt.date(s.conv.signedAt)}` : '계약 전', num: true }] : []),
          ...(s.gov ? [{ label: '서비스 계약서', value: s.gov.signedAt ? `작성 ${fmt.date(s.gov.signedAt)}` : '작성 전', num: true }] : []),
          { label: '결제일', value: s.payDay ? `매월 ${s.payDay}일` : s.conv ? '매월 1일' : s.gov ? `매월 ${Number(App.addDays(s.gov.to, 1).slice(8))}일` : s.installDate ? `매월 ${Number(App.freeStartDay(s.installDate).slice(8))}일` : '-', num: true },
          { label: '다음 결제일', value: App.stopOf(s) ? '사용 중지 동안 청구하지 않아요' : App.blockedB2C(s) ? '밀린 이용료를 결제한 뒤 정해져요' : s.conv && !s.conv.signedAt ? '계약을 마친 날' : s.gov && !App.govState(s).ready ? `${fmt.date(s.nextPay)} (계약서 및 카드 등록 뒤)` : fmt.date(s.nextPay), num: true, tip: ['무료 이용 기간을 적용하면 그 일수만큼 뒤로 미뤄요', '미룬 날짜가 새 결제일이에요'] },
          { label: '결제수단', value: s.payMethod },
          { label: '결제 상태', value: html`${ui.badge(App.payState(s))}${App.payFreeLine(s) ? html` <span class="sub">${App.payFreeLine(s)}</span>` : ''}` },
          { label: '무료 기간', value: s.conv ? `${fmt.date(App.addDays(s.conv.firstPay, -1))}까지 (사유: ${s.conv.label})` : s.gov ? `${fmt.date(s.gov.from)} ~ ${fmt.date(s.gov.to)} (사유: ${s.gov.label})` : fd.days === 0 ? `없음 (${fd.first ? `같은 사업자로 먼저 연 ${fd.first.name}` : fd.src})` : s.installDate ? `${fmt.date(App.freeStartDay(s.installDate))} ~ ${fmt.date(App.addDays(s.freeEnd, -1))}` : `${fd.label} (${fd.src}). 설치일 다음 날부터 시작`, num: true, tip: ['기본 1개월이고 브랜드 또는 매장 단위로 일수를 정할 수 있어요', '설치 후에는 무료 이용 기간으로 늘려요'] },
          { label: '무료 이용 기간', value: App.freeUses(s).length ? App.freeUses(s).map(fuText).join(', ') : '없음', num: true },
        ], 3)}${fuEdit}${fbEdit}${fuList}`,
      }));
    } else if (t === '수수료형') {
      parts.unshift(ui.panel({
        title: '이용료',
        body: ui.kv([
          { label: '이용료', value: '0원', num: true }, { label: '영업 귀속', value: App.attrName(s) },
          { label: '계약서', value: ui.button({ label: '계약서 보기', size: 'sm', icon: 'file', action: 'contract' }) },
          ...(App.feeLater(s) ? [{ label: '직접 받은 결제분 수수료', value: '매월 1일에 지난달분 청구', tip: ['주문 금액에 수수료율을 곱해 청구해요', '취소한 주문은 빼요'] }, { label: '청구 카드', value: s.feeCard || '등록 전' }] : []),
        ], 3),
      }));
    } else {
      const c = s.contract;
      parts.push(ui.panel({
        title: t === '단기 계약' ? '단기 계약' : '무상',
        body: ui.kv([
          { label: '이용료', value: t === '단기 계약' ? (c.prepaid == null ? '-' : `${fmt.won(c.prepaid)} 선납`) : '0원', num: true },
          { label: '사용 기한', value: `${fmt.date(c.start)} ~ ${fmt.date(c.end)}`, num: true },
          { label: '남은 일수', value: App.diffDays(App.TODAY, c.end) >= 0 ? `${App.diffDays(App.TODAY, c.end)}일` : '계약 만료', num: true },
          { label: '사유', value: c.reason }, { label: '승인자', value: c.approver },
        ], 3),
      }));
    }
    if (s.contract && t === '수수료형') {
      const c = s.contract;
      parts.push(ui.panel({ title: '계약 기록', body: ui.kv([{ label: '시작일', value: fmt.date(c.start), num: true }, { label: '종료일', value: fmt.date(c.end), num: true }, { label: '사유', value: c.reason }, { label: '승인자', value: c.approver }], 4) }));
    }
    return html`<div class="stack">${parts}</div>`;
  }

  /* ---------- 청구 이력 ---------- */
  function billingTab(s, ctx) {
    if (App.corpBill(s) && !s.bills.some((b) => /QR카드/.test(b.item))) return html`<div class="panel state-panel">${ui.empty({ text: `${App.corpBill(s).name} 일괄 청구 매장이라 이용료는 기업 단위로 청구하고 QR카드 추가 제작 결제만 여기에 보여요` })}</div>`;
    /* 일괄 청구 매장은 이용료를 기업 단위로 청구하므로 매장에는 QR카드 추가 제작 결제만 남는다 (2026-12-15 결정 84) */
    const own = App.corpBill(s) ? s.bills.filter((b) => /QR카드/.test(b.item)) : s.bills;
    const rows = App.viewRows(ctx, own);
    return html`<div class="table-card" style="flex:none">${html`<div class="table-scroll" data-keep-scroll="bills">${ui.table({
      rows, label: '청구 이력',
      empty: ui.empty({ text: s.conv ? (s.conv.signedAt ? `아직 청구한 내역이 없고 ${fmt.date(s.conv.firstPay)}에 첫 청구가 생겨요` : '아직 청구한 내역이 없고 이용 계약을 마친 날 첫 청구가 생겨요') : s.gov ? `아직 청구한 내역이 없고 지자체 사업 무료 기간이 끝난 ${fmt.date(App.addDays(s.gov.to, 1))}에 첫 청구가 생겨요` : s.billingType === '구독형' ? '아직 청구한 내역이 없고 설치 후 무료 기간이 끝나면 첫 청구가 생겨요' : '이 매장은 월 이용료를 청구하지 않아요' }),
      columns: [
        { key: 'date', label: '결제일자', width: 112, tnum: true, render: (b) => fmt.date(b.date) },
        { key: 'item', label: '항목', width: 168 },
        { key: 'amount', label: '금액', width: 104, num: true, render: (b) => fmt.won(b.amount + Math.floor(b.amount * 0.1)) },
        { key: 'method', label: '결제수단', width: 152 },
        { key: 'status', label: '상태', width: 104, render: (b) => ui.badge(b.status) },
        { key: 'tries', label: '결제 시도', width: 160, render: (b) => (b.tries ? html`<span title="마지막 시도 ${fmt.date(b.date)} ${b.triedAt}">${b.tries}회 실패 <span class="sub">${b.failReason}</span></span>` : '') },
        { key: 'act', label: '처리', width: 96, render: (b) => (b.status === '결제 실패' ? ui.button({ label: '링크 보내기', size: 'sm', action: 'repay' }) : '') },
      ],
    })}</div>`}<div class="table-foot"><div>총 <b class="tnum">${rows.length}</b>건</div><div>누적 청구액 <b class="tnum">${fmt.won(App.corpBill(s) ? App.paidSum(rows) : App.cumBilled(s))}</b></div></div></div>`;
  }

  /* ---------- 매장 이력: 지우지 않는다 ---------- */
  function historyTab(s, ctx) {
    const all = App.viewRows(ctx, s.logs);
    const counts = Object.fromEntries(LOG_KINDS.map((k) => [k, k === '전체' ? all.length : all.filter((l) => l.kind === k).length]));
    const rows = S.logKind === '전체' ? all : all.filter((l) => l.kind === S.logKind);
    const editor = S.logNew
      ? html`<div class="inline-edit" style="margin-top:0;padding-top:0;border-top:0;margin-bottom:var(--sp-16)"><div class="inline-edit-head"><h3>기록 추가</h3><div class="btn-group">${ui.button({ label: '취소', action: 'logCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'logSave' })}</div></div><div class="inline-fields">
          <div class="inline-fields">${ui.field({ label: '구분', forId: 'log-kind', control: ui.select({ id: 'log-kind', value: S.logNew.kind, w: 's', on: 'logNew', options: MANUAL_KINDS }) })}${S.logNew.kind === '특이사항' ? ui.field({ label: '분류', forId: 'log-cat', control: ui.select({ id: 'log-cat', value: S.logNew.cat, w: 's', on: 'logNew', options: NOTE_CATS }) }) : ''}</div>
          ${ui.field({ label: '내용', forId: 'log-text', control: ui.textarea({ id: 'log-text', value: S.logNew.text, rows: 3, w: 'xl', max: 500, on: 'logNew' }), error: S.errors.logText })}
        </div></div>`
      : '';
    const textCell = (l) => {
      if (S.logEdit && S.logEdit.id === l.id) {
        return html`<div class="log-text">${ui.textarea({ id: 'log-edit', value: S.logEdit.text, rows: 3, w: 'xl', max: 500, on: 'logEditText', label: '내용 수정' })}<div class="btn-group" style="margin-top:var(--sp-8)">${ui.button({ label: '취소', size: 'sm', action: 'logEditCancel' })}${ui.button({ label: '저장', size: 'sm', variant: 'primary', action: 'logEditSave' })}</div></div>`;
      }
      return html`<div class="log-text">${l.text}${l.editedAt ? html`<span class="log-edited">${fmt.dt(l.editedAt)} ${l.editedBy} 고침</span>` : ''}</div>`;
    };
    return ui.panel({
      title: '매장 이력',
      tip: ['기록은 지우지 않아요', '고칠 때는 고친 사람 및 일시를 남겨요'],
      actions: ui.button({ label: '기록 추가', icon: 'plus', action: 'logOpen', disabled: !!S.logNew }),
      flush: true,
      body: html`<div style="padding:var(--sp-16) var(--sp-24) 0">${editor}${ui.chips({ items: LOG_KINDS, active: S.logKind, action: 'logKind', counts })}</div><div style="margin-top:var(--sp-12)">${ui.table({
        rows, label: '매장 이력',
        empty: ui.empty({ text: '이 구분의 기록이 없으니 다른 구분을 고르거나 기록을 추가해 주세요' }),
        columns: [
          { key: 'at', label: '일시', width: 184, tnum: true, render: (l) => fmt.dt(l.at) },
          { key: 'kind', label: '구분', width: 168, render: (l) => html`${ui.badge(l.kind)}${l.cat ? html` <span class="sub">${l.cat}</span>` : ''}` },
          { key: 'text', label: '내용', width: 480, render: textCell },
          { key: 'by', label: '남긴 사람', width: 112 },
          { key: 'act', label: '', width: 80, render: (l) => (MANUAL_KINDS.includes(l.kind) && !S.logEdit ? ui.button({ label: '수정', size: 'sm', variant: 'ghost', action: 'logEdit', value: l.id }) : '') },
        ],
        rowClass: () => 'wrap-row',
      })}</div>`,
    });
  }

  function notFound() {
    return html`<div class="page">${ui.pageHead({ back: { href: '#/stores', label: '매장 목록' }, title: '매장 상세' })}<div class="panel state-panel">${ui.empty({ text: '이 주소의 매장은 매장 목록에 없으니 매장식별코드를 다시 확인해 주세요', action: ui.button({ label: '매장 목록 보기', href: '#/stores' }) })}</div></div>`;
  }

  App.screens.storeDetail = {
    menu: 'stores',
    title: (ctx) => (App.storeBy(ctx.params.code) || {}).name || '매장 상세',
    key: (ctx) => ctx.params.code,
    onEnter(ctx) { S.code = ctx.params.code; S.logKind = '전체'; resetEdit(); },
    loading(ctx) {
      const s = App.storeBy(ctx.params.code);
      return html`<div class="page">${ui.pageHead({ back: { href: '#/stores', label: '매장 목록' }, title: s ? s.name : '매장 상세' })}<div class="panel">${ui.loading({ rows: 6 })}</div></div>`;
    },
    render(ctx) {
      const s = ctx.view === 'empty' ? null : store();
      if (!s) return notFound();
      const tab = TABS.some(([k]) => k === ctx.params.tab) ? ctx.params.tab : 'info';
      if (S.edit && S.editTab !== tab) resetEdit();
      S.editTab = tab;
      const last = App.lastPaid(s);
      const cancelable = s.serviceStatus === '이용 중' && s.payStatus !== '결제 실패' && !!cancelEnd(s) && cancelEnd(s) >= App.TODAY;
      const expired = App.contractExpired(s);
      const head = ui.pageHead({
        back: { href: '#/stores', label: '매장 목록' },
        title: s.name,
        badges: html`${ui.badge(s.bizStatus)}${s.serviceStatus !== '이용 중' ? ui.badge(s.serviceStatus) : ''}${expired ? ui.badge('계약 만료', 'warn') : ''}${App.stopOf(s) ? ui.badge('사용 중지') : ''}`,
        actions: html`
          ${ui.button({ label: '사장님사이트 보기', icon: 'external', variant: 'primary', action: 'ownerSite' })}
          ${ui.button({ label: '비밀번호 초기화', action: 'resetPw' })}
          ${s.serviceStatus === '해지' ? '' : s.stopped ? ui.button({ label: '사용 중지 해제', action: 'stResume', disabled: !App.isAdmin(), title: !App.isAdmin() ? '관리자만 할 수 있어요' : null }) : ui.button({ label: '사용 중지', variant: 'danger-line', action: 'stStop', disabled: !App.isAdmin(), title: !App.isAdmin() ? '관리자만 할 수 있어요' : null })}
          ${ui.button({ label: '해지 처리', variant: 'danger-line', action: 'cancelSvc', disabled: !cancelable, title: cancelable ? null : s.payStatus === '결제 실패' ? (App.failOpen(s) ? '밀린 첫 이용료를 결제한 뒤 해지할 수 있어요' : '이용료가 결제되지 않아 서비스를 이용할 수 없는 매장이에요. 재결제하면 다시 이용할 수 있어요') : s.serviceStatus === '해지 예약' ? '이미 해지 예약한 매장이에요' : s.serviceStatus === '해지' ? '해지한 매장이에요' : s.billingType === '구독형' ? '설치 후 결제가 시작된 매장만 해지할 수 있어요' : '계약 종료일이 지난 매장이에요' })}`,
      });
      const summary = html`<div class="summary">${[
        ['매장식별코드', s.code], ['사업자등록번호', s.subBizNo ? `${s.bizNo} (종사업장 ${s.subBizNo})` : s.bizNo], ['과금 유형', s.billingType], ['설치일', fmt.date(s.installDate)],
        ...(App.corpBill(s) ? [['청구 방식', `${App.corpBill(s).name} 일괄 청구`]] : [['누적 청구액', fmt.won(App.cumBilled(s))], ['최종 결제일', last ? fmt.date(last.date) : '-']]),
        ...(App.blockedB2C(s) || s.govBlock ? [['서비스 이용', '이용 불가']] : []),
      ].map(([k, v]) => html`<div class="summary-item"><span class="summary-label">${k}</span><span class="summary-value" title="${v}">${v}</span></div>`)}</div>`;
      const coStop = App.coStopped(s);
      const alert = coStop ? html`<div class="alert-line">${ui.msg(`${fmt.date(coStop.stopped.at)}에 ${coStop.level === '매장' ? '이 매장을' : `${coStop.name} ${coStop.level} 소속 매장 전체를`} 사용 중지해 새 주문을 받지 않고 이용료를 청구하지 않아요 (사유: ${coStop.stopped.reason})`, 'bad')}</div>` : s.payStatus === '결제 실패' && tab !== 'fee'
        ? html`<div class="alert-line">${App.convGrace(s) ? ui.msg(`${fmt.date(s.failedOn)} 첫 이용료가 결제되지 않았지만 ${fmt.date(s.conv.graceEnd)}까지 서비스는 계속 이용할 수 있어요`, 'warn') : !App.isB2C(s) ? ui.msg(`${fmt.date(s.failedOn)} 이용료가 결제되지 않았지만 서비스는 계속 이용할 수 있어요`, 'warn') : ui.msg(`${fmt.date(s.failedOn)} 이용료가 결제되지 않아 서비스를 이용할 수 없어요`, 'bad')}${ui.button({ label: '링크 보내기', size: 'sm', action: 'repay' })}</div>`
        : expired ? html`<div class="alert-line">${ui.msg(`${fmt.date(s.contract.end)}에 계약이 끝나 새 주문을 받지 않고 있어요`, 'warn')}</div>`
        : App.freeUseNow(s) && tab !== 'fee' ? html`<div class="alert-line">${ui.msg(`${fmt.date(App.freeUseNow(s).to)}까지 이용료 없이 쓸 수 있어요`, 'info')}</div>` : '';
      /* 직접 등록 매장의 이용 계약: 계약서 발송과 완료 표시는 운영팀이 손으로 한다. 완료로 표시해야 사장님 계정이 열린다 (2026-12-15 결정 73) */
      const agree = App.agreePending(s) && s.serviceStatus !== '해지' ? html`<div style="margin-bottom:var(--sp-24)">${ui.panel({
        title: '이용 계약',
        tip: ['직접 등록한 매장은 모두싸인으로 이용 계약을 받아요', '계약 전에는 로그인, 카드 등록, 설치 완료를 할 수 없어요'],
        actions: html`${!s.agree.sentAt ? ui.button({ label: '계약서 보냄으로 표시', action: 'agreeSent' }) : ''}${ui.button({ label: '계약 완료로 표시', variant: 'primary', action: 'agreeSign' })}`,
        body: ui.kv([
          { label: '이용 계약서', value: s.agree.sentAt ? `${fmt.date(s.agree.sentAt)} 보냄` : '보내기 전', num: true },
          { label: '이용 계약', value: '계약 전' },
          { label: '사장님 계정', value: `계약을 마치면 열려요 (아이디 ${s.loginId})`, span: 2 },
        ]),
      })}</div>` : '';
      const body = { info: infoTab, stages: stagesTab, fee: feeTab, billing: billingTab, history: historyTab }[tab](s, ctx);
      const pend = App.coPending(s) ? html`<div class="alert-line">${ui.msg(`소속 기업이 ${App.ro(App.company(App.brand(s.brandId).companyId).name)} 바뀌어 이용료는 ${fmt.date(s.coPend.from)} 결제분부터 바뀐 기준으로 청구하고, 그 전까지는 ${App.company(s.coPend.prev).name} 기준이에요`, 'warn')}</div>` : '';
      const billPend = App.billPending(s) ? html`<div class="alert-line">${ui.msg(`${App.company(App.brand(s.brandId).companyId).name} 기업의 청구 방식이 바뀌어 이용료는 ${fmt.date(s.billPend.from)} 결제분부터 바뀐 방식으로 청구하고, 그 전까지는 ${s.billPend.prev}예요`, 'warn')}</div>` : '';
      const feeLater = App.feeLater(s) ? html`<div class="alert-line"><p class="inline-msg">${ui.icon('help', 16)}<span>수수료형 후불 매장이라 수수료는 주문 금액 기준이고, 사장님이 직접 받은 결제분은 매장에 청구해요</span></p></div>` : '';
      return html`<div class="page">${head}${summary}${alert}${pend}${billPend}${feeLater}${agree}${ui.tabs(TABS.map(([k, l]) => ({ key: k, label: k === 'history' ? `${l} ${s.logs.length}` : l, href: `#/stores/${s.code}/${k}` })), tab)}${body}</div>`;
    },
    actions: {
      flOpen: () => { const s = App.storeBy(S.code); S.flow = App.flowOf(s); S.errors = {}; App.leaveSave = () => { App.screens.storeDetail.actions.flSave(); return !S.flow; }; App.render(); },
      flCancel: () => { S.flow = null; S.errors = {}; App.dirty = false; App.leaveSave = null; App.render(); },
      ...App.flowActions(() => S.flow, (quiet) => { App.dirty = true; if (!quiet) App.render(); }),
      flSave: () => {
        const s = App.storeBy(S.code);
        const cur = App.flowOf(s);
        const d = App.flowOf(null, S.flow);
        if (App.stepLockOf(s, inProgressOf(s))) { App.toast('영업을 일시중지하고 끝나지 않은 주문이 없을 때 저장할 수 있어요', 'bad'); return; }
        const errs = App.flowErrors(d);
        if (Object.keys(errs).length) { S.errors = errs; App.render(); App.shake(); return; }
        const what = [];
        if (App.flowStepsLabel(d) !== App.flowStepsLabel(cur)) what.push(`단계 ${App.flowStepsLabel(cur)}에서 ${App.flowStepsLabel(d)}`);
        if (App.flowModeText(d) !== App.flowModeText(cur)) what.push(`처리 방식 ${App.flowModeText(cur)}에서 ${App.flowModeText(d)}`);
        ['eat', 'take'].forEach((t) => { if (App.flowCallText(d, t) !== App.flowCallText(cur, t)) what.push(`${t === 'eat' ? '먹고가기' : '포장하기'} 호출 ${App.flowCallText(cur, t)}에서 ${App.flowCallText(d, t)}`); });
        if (d.callMax !== cur.callMax) what.push(`호출 횟수 ${cur.callMax}번에서 ${d.callMax}번`);
        S.flow = null; S.errors = {}; App.dirty = false; App.leaveSave = null;
        if (!what.length) { App.render(); return; }
        App.syncPatch(s.code, (p) => { p.fields.orderFlow = d; p.logs.push({ id: `FL-${s.code}-${Date.now()}`, kind: '수정', at: App.nowStamp(), text: `주문 처리 단계를 바꿨어요 (${what.join(', ')})`, by: App.me().name }); });
        App.toast('주문 처리 단계를 저장했고 새 주문부터 적용해요');
        App.render();
      },
      lgOpen: () => { const s = App.storeBy(S.code); S.login = App.loginOf(s); S.errors = {}; App.render(); },
      lgBrand: () => { const bl = App.brandLoginOf(App.brand(App.storeBy(S.code).brandId)); Object.assign(S.login, bl, { kinds: bl.kinds.slice() }); delete S.errors.lgList; App.dirty = true; App.render(); },
      lgCancel: () => { S.login = null; S.errors = {}; App.dirty = false; App.render(); },
      lgAsk: (el, v) => { S.login.ask = v; delete S.errors.lgList; App.dirty = true; App.render(); },
      lgGuest: (el, v) => { S.login.guest = v === 'on'; App.dirty = true; App.render(); },
      lgSkip: (el, v) => { S.login.phoneSkip = v === 'on'; App.dirty = true; App.render(); },
      lgKind: (el, checked) => { const k = el.dataset.value; const l = S.login.kinds.filter((x) => x !== k); S.login.kinds = checked ? App.LOGIN_KINDS.map((x) => x.key).filter((x) => x === k || l.includes(x)) : l; delete S.errors.lgList; App.dirty = true; App.render(); },
      lgSave: () => {
        const s = App.storeBy(S.code);
        const L = S.login;
        if (L.ask === 'login' && !L.kinds.length) { S.errors = { lgList: '받을 수단을 하나 이상 골라 주세요' }; App.render(); return; }
        const cur = App.loginOf(s);
        const txt = App.loginText;
        const login = { ask: L.ask, kinds: L.kinds.slice(), guest: L.guest, phoneSkip: L.phoneSkip };
        S.login = null; S.errors = {}; App.dirty = false;
        if (txt(cur) === txt(login) && cur.kinds.join() === login.kinds.join()) { App.render(); return; }
        App.syncPatch(s.code, (p) => { p.fields.login = login; p.logs.push({ id: `LG-${s.code}-${Date.now()}`, kind: '수정', at: App.nowStamp(), text: `손님 로그인을 ${txt(cur)}에서 ${App.ro(txt(login))} 바꿨어요`, by: App.me().name }); });
        App.toast('손님 로그인을 저장했고 다음 손님부터 적용해요');
        App.render();
      },
      edit: (el, key) => {
        const s = store();
        if (key === 'org') {
          const orig = { brandId: s.brandId, billingType: s.billingType, cls: s.cls, payTiming: s.payTiming || '', attr: attrKey(s), manageOrg: s.manageOrg };
          startEdit('org', { companyId: App.brand(s.brandId).companyId, brandId: s.brandId, opForm: s.opForm, ...orig, orig, talkSet: App.talkSetOf(s).id, talkReason: '', from: App.TODAY, reason: '', plan: D.plans[0].name, end: '', prepaid: '' });
        }
        if (key === 'basic') startEdit('basic', { tradeName: s.tradeName || s.name, operator: s.operator || '', opPhone: s.opPhone || '', bizNo: s.bizNo, subBizNo: s.subBizNo || '', bizReason: '', name: s.name, signName: s.signName, owner: s.owner, phone: s.phone, contactHours: s.contactHours, address: s.address, pos: s.pos, taxEmail: s.taxEmail || '' });
        if (key === 'offpg') { const o = App.offPgOf(s); startEdit('offpg', { tid: o ? o.tid : '', reason: '' }); }
        if (key === 'fee') {
          const f = App.feeOf(s);
          startEdit('fee', {});
          S.feeDraft = { off: { ...(s.methodOff || {}) }, policyId: f.policy.id, from: App.TODAY, reason: '', rows: Object.fromEntries(f.rows.map((x) => [x.key, { soft: x.soft == null ? '' : String(x.soft) }])) };
        }
        App.render();
      },
      cancel: () => { resetEdit(); App.render(); },
      draft: (el, v) => {
        const k = el.id.slice(3);
        S.draft[k] = v;
        if (k === 'companyId' && App.brand(S.draft.brandId).companyId !== v) S.draft.brandId = '';
        if (k === 'opForm') S.draft.payTiming = v === '비주문형' ? '' : '주문할 때 결제'; /* 후불 결제 흐름 개발 전에는 새 매장에 후불을 열지 않는다 (2026-12-16 결정) */
        if (k === 'brandId' && S.draft.attr.startsWith('brand:') && S.draft.attr !== 'brand:' + v) S.draft.attr = 'direct';
        delete S.errors[k];
        App.dirty = true;
        App.render();
        const s = store();
        if ((k === 'payTiming' || k === 'opForm') && S.draft.payTiming === '주문할 때 결제' && S.draft.orig.payTiming !== '주문할 때 결제' && s.stages[5] !== 'done' && !S.draft.csShown) { S.draft.csShown = true; App.csGuide(); }
      },
      draftCls: (el, v) => { const s0 = store(); if (S.draft.talkSet === App.talkInherit(s0, S.draft.cls, S.draft.brandId).id) S.draft.talkSet = App.talkInherit(s0, v, S.draft.brandId).id; S.draft.cls = v; App.dirty = true; App.render(); },
      pendCancel: async () => {
        const st = store();
        const ok = await App.modal({ title: '예약한 변경을 취소할까요?', body: '지금 값을 그대로 둬요', ok: '예약 취소', danger: true });
        if (!ok) return;
        App.addLog(st, '수정', `${fmt.date(st.pendingChange.from)}에 예약한 변경(${st.pendingChange.text})을 취소했어요`);
        st.pendingChange = null;
        App.toast('예약을 취소했어요');
        App.render();
      },
      pos: (el, v) => { S.draft.pos = v; App.dirty = true; App.render(); },
      feeDraft: (el, v) => {
        const k = el.id.slice(3);
        const d = S.feeDraft;
        d[k] = v;
        if (k === 'policyId') d.rows = Object.fromEntries(D.payMethods.map((m) => { const b = App.policySoftOf(App.policy(v), s, m.key); return [m.key, { soft: b ? String(b.soft) : '' }]; }));
        delete S.errors['fd' + k[0].toUpperCase() + k.slice(1)];
        App.dirty = true; App.render();
      },
      cmToggle: (el, key) => {
        const s = App.storeBy(S.code);
        const m = App.checkout(key);
        const tOff = { ...(s.checkoutOff || {}) };
        const off = { ...(s.methodOff || {}) };
        const turnOn = !!tOff[key] || m.fee.every((k) => off[k]);
        if (turnOn) { delete tOff[key]; m.fee.forEach((k) => { delete off[k]; }); } else tOff[key] = true;
        /* 수수료 키는 그 키를 쓰는 타일이 모두 꺼졌을 때만 미사용으로 둔다 */
        m.fee.forEach((k) => { if (App.data.checkoutMethods.filter((x) => x.fee.includes(k)).every((x) => tOff[x.key])) off[k] = true; });
        s.checkoutOff = tOff; s.methodOff = off;
        App.syncPatch(s.code, (p) => { p.fields.methodOff = { ...off }; p.fields.checkoutOff = { ...tOff }; });
        App.addLog(s, '결제 설정', `손님 결제수단 ${App.josa(m.name, '을', '를')} ${turnOn ? '켰어요' : '껐어요'}`);
        App.toast(`${App.josa(m.name, '을', '를')} ${turnOn ? '켰어요' : '껐어요'}`); App.render();
      },
      /* 전체 켜기/끄기: 켤 수 있는 결제수단(준비 중, 받는 PG사 없음, 수기결제 Key 없음 제외)만 한 번에 바꾼다 */
      cmAll: (el, v) => {
        const s = App.storeBy(S.code);
        const on = v === 'on';
        const tOff = { ...(s.checkoutOff || {}) };
        const off = { ...(s.methodOff || {}) };
        const ids = [...document.querySelectorAll('[data-action="cmToggle"]:not([disabled])')].map((x) => x.dataset.value);
        ids.forEach((key) => { const m = App.checkout(key); if (on) { delete tOff[key]; m.fee.forEach((k) => { delete off[k]; }); } else tOff[key] = true; });
        App.data.checkoutMethods.forEach((m) => m.fee.forEach((k) => { if (App.data.checkoutMethods.filter((x) => x.fee.includes(k)).every((x) => tOff[x.key])) off[k] = true; }));
        s.checkoutOff = tOff; s.methodOff = off;
        App.syncPatch(s.code, (p) => { p.fields.methodOff = { ...off }; p.fields.checkoutOff = { ...tOff }; });
        App.addLog(s, '결제 설정', `손님 결제수단 ${ids.length}개를 모두 ${on ? '켰어요' : '껐어요'}`);
        App.toast(`결제수단 ${ids.length}개를 모두 ${on ? '켰어요' : '껐어요'}`); App.render();
      },
      methodUse: (el, v) => { const [m, st] = String(v).split(':'); S.feeDraft.off[m] = st === 'off'; App.dirty = true; App.render(); },
      feeRow: (el, v) => {
        const m = el.id.slice(3);
        const x = S.feeDraft.rows[m];
        x.soft = v;
        delete S.errors['fs-' + m];
        App.dirty = true; App.render();
      },
      feeReset: async () => {
        const s = store();
        const ok = await App.modal({ title: '직접 수정을 되돌릴까요?', body: `오늘 결제분부터 ${App.feeOf({ ...s, overrides: {} }).policy.name} 값을 그대로 따라요`, ok: '되돌리기', danger: true });
        if (!ok) return;
        s.overrides = {}; s.overrideLog = null;
        App.addLog(s, '수정', '수수료 직접 수정을 되돌려 정책 값을 따르게 했어요');
        App.toast('정책 값으로 되돌렸어요');
        App.render();
      },
      feePendCancel: async () => {
        const s = store();
        const ok = await App.modal({ title: '예약한 수수료 변경을 취소할까요?', body: '지금 수수료를 그대로 둬요', ok: '예약 취소', danger: true });
        if (!ok) return;
        App.addLog(s, '수정', `${fmt.date(s.feePending.from)}에 예약한 수수료 변경을 취소했어요`);
        s.feePending = null;
        App.toast('예약을 취소했어요');
        App.render();
      },
      save: async (el, key) => {
        const s = store();
        const d = S.draft;
        S.errors = {};
        if (key === 'offpg') {
          const o = App.offPgOf(s);
          const tid = String(d.tid || '').replace(/\s+/g, '');
          if (!o && !tid) S.errors.tid = 'OFF TID를 넣어 주세요';
          if (o && tid === o.tid) { resetEdit(); return App.render(); }
          if (o && !d.reason.trim()) S.errors.reason = '사유를 넣어 주세요';
          if (Object.keys(S.errors).length) return App.render();
          const ok = await App.modal(!tid ? { title: 'OFF TID를 지울까요?', body: '이 매장 단말기로 결제를 받을 수 없어요', ok: '삭제', danger: true }
            : { title: o ? 'OFF TID를 수정할까요?' : 'OFF TID를 등록할까요?', body: '저장한 뒤 들어오는 단말기 결제부터 이 OFF TID로 받아요', ok: '저장' });
          if (!ok) return;
          const offPg = tid ? { tid, at: App.TODAY, by: App.me().name } : null;
          App.syncPatch(s.code, (p) => { p.fields.offPg = offPg; });
          s.offPg = offPg;
          App.addLog(s, '수정', !tid ? `OFF TID를 지웠어요 (사유: ${d.reason.trim()})` : o ? `OFF TID를 수정했어요 (사유: ${d.reason.trim()})` : 'OFF TID를 등록했어요');
          resetEdit(); App.toast(!tid ? 'OFF TID를 지웠어요' : 'OFF TID를 저장했어요'); return App.render();
        }
        if (key === 'org') {
          if (!d.brandId) S.errors.brandId = '소속 브랜드를 골라 주세요';
          /* 직접 등록한 매장은 운영 형태/요금제를 처음 정할 때 계약 변경으로 보지 않는다 (2026-12-08 결정) */
          const first = !s.opForm;
          const cKeys = CONTRACT_KEYS.filter((k) => d[k] !== d.orig[k]);
          if (cKeys.length) {
            if (!d.from || d.from < App.TODAY) S.errors.from = '오늘 이후 날짜로 골라 주세요';
            if (!d.reason.trim()) S.errors.reason = '바꾸는 사유를 넣어 주세요';
            if (d.billingType !== '구독형' && d.billingType !== s.billingType && (!d.end || d.end <= d.from)) S.errors.end = '적용 시작일보다 뒤 날짜로 골라 주세요';
            if (App.prepaidErr(d.prepaid)) S.errors.prepaid = App.prepaidErr(d.prepaid);
          }
          const talkOwn = d.talkSet !== App.talkInherit(s, d.cls, d.brandId).id;
          if (talkOwn && d.talkSet !== App.talkSetOf(s).id && !d.talkReason.trim()) S.errors.talkReason = '따로 정하는 사유를 넣어 주세요';
          if (Object.keys(S.errors).length) return App.render();
          if (d.talkSet !== App.talkSetOf(s).id || (!talkOwn && s.talkSetId)) {
            const before = App.talkSetOf(s).name;
            s.talkSetId = talkOwn ? d.talkSet : null;
            const after = App.talkSetById(d.talkSet).name;
            if (before !== after) App.addLog(s, '수정', `알림톡 세트를 ${before}에서 ${roOf(after)} 바꿨어요${talkOwn ? ` (사유: ${d.talkReason.trim()})` : ''}`);
          }
          if (cKeys.length && !(await App.confirmOverwrite(s.pendingChange))) return;
          if (cKeys.length) {
            const text = cKeys.map((k) => `${josa(CONTRACT_LABEL[k], '을', '를')} ${valueText(k, d.orig[k])}에서 ${roOf(valueText(k, d[k]))}`).join(', ');
            if (d.from === App.TODAY) {
              s.pendingChange = null;
              applyContract(s, d);
              App.addLog(s, '수정', `${text} 바꿨어요 (사유: ${d.reason.trim()})`);
            } else {
              s.pendingChange = { from: d.from, text, reason: d.reason.trim(), draft: { ...d } };
              App.addLog(s, '수정', `${fmt.date(d.from)}부터 ${text} 바꾸도록 예약했어요 (사유: ${d.reason.trim()})`);
            }
          }
          const reserved = cKeys.length && d.from !== App.TODAY;
          if (reserved && d.opForm && d.opForm !== s.opForm) {
            const more = `운영 형태를 ${roOf(d.opForm)}`;
            s.pendingChange.text += `, ${more}`;
            App.addLog(s, '수정', `${fmt.date(d.from)}부터 ${more} 함께 바꾸도록 예약했어요`);
          }
          const changed = [];
          if (!reserved && d.opForm && d.opForm !== s.opForm) {
            changed.push(`운영 형태를 ${roOf(d.opForm)}`); s.opForm = d.opForm; if (first) s.payTiming = d.payTiming || null;
            /* 비주문형은 주문할 때 결제 신청과 첫 주문 확인이 해당 없음이다 */
            [5, 7].forEach((k) => { if (s.opForm === '비주문형') s.stages[k] = 'na'; else if (s.stages[k] === 'na') s.stages[k] = 'wait'; });
            /* 운영 형태를 처음 정해 선불이 되면 선불 신청 페이지 링크를 보낸다 (2026-12-17 결정) */
            if (first && s.payTiming === '주문할 때 결제' && s.stages[5] === 'wait' && !s.prepayAt) App.addLog(s, '보낸 메시지', '선불 신청 페이지 링크를 알림톡으로 보냈어요');
          }
          if (s.billingType === '구독형' && !s.plan && d.plan) { const p = D.plans.find((x) => x.name === d.plan); s.plan = { ...p }; changed.push(`요금제를 ${p.name} 월 ${roOf(fmt.won(p.price))}`); }
          if (s.opForm && (s.billingType !== '구독형' || s.plan) && s.stages[2] !== 'done') s.stages[2] = 'done';
          if (changed.length) App.addLog(s, '수정', changed.join(', ') + (first ? ' 처음 정했어요' : ' 바꿨어요'));
        }
        if (key === 'basic') {
          if (!d.name.trim()) S.errors.name = '매장명을 넣어 주세요';
          if (!d.owner.trim()) S.errors.owner = '대표자 이름을 넣어 주세요';
          if (!/^01\d-\d{3,4}-\d{4}$/.test(d.phone)) S.errors.phone = '010-0000-0000 형식으로 넣어 주세요';
          const bizChanged = d.bizNo !== s.bizNo;
          if (bizChanged && !/^\d{3}-\d{2}-\d{5}$/.test(d.bizNo)) S.errors.bizNo = '000-00-00000 형식으로 넣어 주세요';
          if (bizChanged && !d.bizReason.trim()) S.errors.bizReason = '고치는 사유를 넣어 주세요';
          if (d.subBizNo && !/^\d{4}$/.test(d.subBizNo)) S.errors.subBizNo = '4자리 숫자로 넣어 주세요';
          if (d.opPhone && !/^01\d-\d{3,4}-\d{4}$/.test(d.opPhone)) S.errors.opPhone = '010-0000-0000 형식으로 넣어 주세요';
          if (Object.keys(S.errors).length) return App.render();
          const LABEL = { name: '매장명', tradeName: '상호명', subBizNo: '종사업장번호', owner: '대표자', phone: '휴대폰', operator: '실운영자', opPhone: '실운영자 휴대폰', contactHours: '연락 가능 시간', pos: 'POS 연동', taxEmail: '세금계산서 이메일' };
          const changed = Object.keys(LABEL).filter((k) => d[k] !== (k === 'tradeName' ? (s.tradeName || s.name) : (s[k] ?? '')));
          changed.forEach((k) => { s[k] = d[k]; });
          if (changed.length) App.addLog(s, '수정', josa(changed.map((k) => LABEL[k]).join(', '), '을', '를') + ' 고쳤어요');
          if (bizChanged) {
            App.addLog(s, '수정', `사업자등록번호를 ${s.bizNo}에서 ${roOf(d.bizNo)} 고쳤고 다음 매출구간 대조부터 새 번호로 맞춰요 (사유: ${d.bizReason.trim()})`);
            s.bizNo = d.bizNo;
          }
        }
        if (key === 'fee') {
          const d = S.feeDraft;
          const policy = App.policy(d.policyId);
          D.payMethods.forEach((m) => { const x = d.rows[m.key]; const n = Number(x.soft); if (x.soft !== '' && (isNaN(n) || n < 0 || n > 10)) S.errors['fs-' + m.key] = true; });
          if (!d.from || d.from < App.TODAY) S.errors.fdFrom = '오늘 이후 날짜로 골라 주세요';
          if (!d.reason.trim()) S.errors.fdReason = '바꾸는 사유를 넣어 주세요';
          if (Object.keys(S.errors).length) { if (Object.keys(S.errors).some((k) => k.startsWith('fs-'))) App.toast('소프트페이 매출은 0에서 10 사이 숫자로 넣어 주세요', 'bad'); return App.render(); }
          if (!(await App.confirmOverwrite(s.feePending))) return;
          const overrides = {};
          D.payMethods.forEach((m) => {
            const b = App.policySoftOf(policy, s, m.key);
            const x = d.rows[m.key];
            if (x.soft === '') return;
            if (!b || b.soft !== Number(x.soft)) overrides[m.key] = { soft: Number(x.soft) };
          });
          const f = App.feeOf(s);
          const policyChanged = (f.source === '매장' || f.source === '기본') && d.policyId !== f.policy.id;
          const n = Object.keys(overrides).length;
          const pol = policyChanged ? `매장 정책을 ${roOf(policy.name)} ` : '';
          const [now, later] = n ? [`${pol ? pol.trim().replace(/ $/, '') + ' 바꾸고 ' : ''}결제수단 ${n}개를 직접 수정했어요`, `${pol ? pol + '바꾸고 ' : ''}결제수단 ${n}개를 직접 수정하도록 예약했어요`]
            : pol ? [`${pol}바꿨어요`, `${pol}바꾸도록 예약했어요`] : ['직접 수정을 모두 해제했어요', '직접 수정을 모두 해제하도록 예약했어요'];
          const change = { policyId: policyChanged ? (d.policyId === 'p0' ? null : d.policyId) : s.policyId, overrides, log: n ? { from: d.from, reason: d.reason.trim(), by: App.me().name } : null };
          /* 사용 여부만 바꾼 저장이면 수수료 변경 기록을 남기지 않는다 */
          const feeSame = !policyChanged && JSON.stringify(overrides) === JSON.stringify(s.overrides || {});
          if (feeSame) { /* 수수료 그대로 */ } else if (d.from === App.TODAY) {
            s.policyId = change.policyId; s.overrides = overrides; s.overrideLog = change.log; s.feePending = null;
            App.addLog(s, '수정', `${now} (사유: ${d.reason.trim()})`);
          } else {
            s.feePending = { ...change, from: d.from, reason: d.reason.trim() };
            App.addLog(s, '수정', `${fmt.date(d.from)} 결제분부터 ${later} (사유: ${d.reason.trim()})`);
          }
          /* 사용 여부는 저장하는 즉시 바뀐다 */
          const before = s.methodOff || {};
          const changed = D.payMethods.filter((m) => !!before[m.key] !== !!d.off[m.key]);
          if (changed.length) {
            s.methodOff = { ...d.off };
            App.syncPatch(s.code, (p) => { p.fields.methodOff = { ...s.methodOff }; });
            changed.forEach((m) => App.addLog(s, '수정', `${m.name} 결제수단을 ${d.off[m.key] ? '미사용' : '사용'}으로 바꿨어요 (사유: ${d.reason.trim()})`));
          }
        }
        resetEdit();
        App.toast('저장했어요');
        App.render();
      },
      install: async () => {
        const s = store();
        const ok = await App.modal({ title: '설치 완료로 처리할까요?', body: App.freeDaysOf(store()).days === 0 ? `오늘(${fmt.date(App.TODAY)})을 설치일로 두고 내일 첫 이용료를 결제해요. 같은 사업자등록번호로 먼저 연 매장이 있어 무료 기간이 없어요` : `오늘(${fmt.date(App.TODAY)})을 설치일로 두고 내일부터 ${App.freeDaysOf(store()).label} 무료 기간을 시작해요`, ok: '설치 완료 처리', irreversible: true });
        if (!ok) return;
        s.installDate = App.TODAY;
        s.stages[6] = 'done';
        if (s.billingType === '구독형') { s.payStatus = App.freeDaysOf(s).days === 0 ? '정상' : '무료 기간'; s.freeEnd = App.freeEndOf(s, App.TODAY); s.nextPay = s.freeEnd; }
        s.qrShip = s.qrShip || null;
        App.addLog(s, '상태 변경', '설치 완료로 처리했어요');
        App.toast('설치 완료로 처리했어요');
        App.render();
      },
      /* 설치 및 사용 교육 일정: 사장님사이트 홈에 바로 보인다 */
      visitOpen: () => { const s = store(); S.visit = s.visit ? { date: s.visit.date, time: s.visit.time } : { date: App.addDays(App.TODAY, 3), time: '14:00' }; delete S.errors.visit; App.render(); },
      visitCancel: () => { S.visit = null; delete S.errors.visit; App.render(); },
      visitF: (el, v) => { S.visit[el.id === 'vs-date' ? 'date' : 'time'] = v; },
      visitSave: () => {
        const s = store();
        if (!S.visit.date || !S.visit.time) { S.errors.visit = '날짜와 시각을 넣어 주세요'; return App.render(); }
        if (S.visit.date < App.TODAY) { S.errors.visit = '오늘 이후 날짜를 골라 주세요'; return App.render(); }
        const v = { ...S.visit, by: App.me().name, at: App.TODAY };
        App.syncPatch(s.code, (p) => { p.fields.visit = v; });
        App.addLog(s, '연락 기록', `설치 및 사용 교육 일정을 ${fmt.date(v.date)} ${App.ro(v.time)} 잡았어요`);
        S.visit = null; App.toast('일정을 잡고 사장님사이트 홈에 보여 줬어요'); App.render();
      },
      training: () => { const s = store(); s.training = App.TODAY; App.addLog(s, '연락 기록', '사용 교육을 마쳤어요'); App.toast('사용 교육 완료로 기록했어요'); App.render(); },
      govSign: async () => {
        const s = store();
        const ok = await App.modal({ title: '서비스 계약서 작성 완료로 표시할까요?', body: s.payMethod === '결제수단 등록 전' ? '카드까지 등록하면 무료 기간이 끝난 다음 날 첫 결제해요' : `${fmt.date(App.addDays(s.gov.to, 1))}에 첫 결제해요`, ok: '완료로 표시' });
        if (!ok) return;
        s.gov.signedAt = App.TODAY;
        App.syncPatch(s.code, (p) => { p.fields.gov = { ...s.gov }; });
        App.addLog(s, '상태 변경', '지자체 사업 무료 기간 뒤 유료 전환을 위한 서비스 계약서를 받았어요');
        App.toast('서비스 계약서 작성 완료로 표시했어요');
        App.render();
      },
      /* 매장 단위 사용 중지: 관리자가 사유를 넣고 건다. 새 주문을 받지 않는다 (2026-12-15 결정 78) */
      stStop: async () => {
        const s = store();
        const hit = App.unifiedPayeeHit({ stores: [s.code] });
        if (hit) return App.toast(App.payeeLockMsg(hit), 'info');
        const reason = await App.stopAsk(`${s.name} 매장을 사용 중지할까요?`, '새 주문을 받지 않고 이용료를 청구하지 않아요');
        if (!reason) return;
        s.stopped = { at: App.TODAY, reason, by: App.me().name };
        App.syncPatch(s.code, (p) => { p.fields = { ...(p.fields || {}), stopped: s.stopped }; });
        App.addLog(s, '상태 변경', `매장을 사용 중지했어요 (사유: ${reason})`);
        App.toast('사용 중지했어요'); App.render();
      },
      stResume: async () => {
        const s = store();
        const ok = await App.modal({ title: `${s.name} 매장 사용 중지를 풀까요?`, body: '새 주문을 다시 받고 이용료를 다시 청구해요', ok: '해제' });
        if (!ok) return;
        s.stopped = null;
        App.syncPatch(s.code, (p) => { p.fields = { ...(p.fields || {}), stopped: null }; });
        App.addLog(s, '상태 변경', '매장 사용 중지를 풀었어요');
        App.toast('사용 중지를 풀었어요'); App.render();
      },
      agreeSent: () => {
        const s = store();
        s.agree.sentAt = App.TODAY;
        App.addLog(s, '상태 변경', '모두싸인으로 이용 계약서를 보냈어요');
        App.toast('계약서 보냄으로 표시했어요'); App.render();
      },
      agreeSign: async () => {
        const s = store();
        const ok = await App.modal({ title: '이용 계약 완료로 표시할까요?', body: `사장님 계정이 열려요. 아이디 ${s.loginId}와 처음 비밀번호(아이디와 같음)를 사장님께 알려 주세요`, ok: '계약 완료로 표시' });
        if (!ok) return;
        if (!s.agree.sentAt) s.agree.sentAt = App.TODAY;
        s.agree.signedAt = App.TODAY;
        App.addLog(s, '상태 변경', `이용 계약 완료로 표시하고 사장님 계정(아이디 ${s.loginId})을 열었으며 처음 로그인할 때 비밀번호를 바꿔야 들어갈 수 있어요`);
        App.toast('이용 계약 완료로 표시했으니 사장님께 아이디를 알려 주세요'); App.render();
      },
      convSign: async () => {
        const s = store();
        const ok = await App.modal({ title: '이용 계약 완료로 표시할까요?', body: s.payMethod === '결제수단 등록 전' ? '사장님이 카드를 등록하시면 첫 이용료를 결제해요' : App.TODAY < s.conv.firstPay ? `${fmt.date(s.conv.firstPay)}에 등록한 카드로 첫 이용료를 결제해요` : '오늘 등록한 카드로 첫 이용료를 결제해요', ok: '완료로 표시', cancel: '닫기' });
        if (!ok) return;
        s.conv.signedAt = App.TODAY;
        s.nextPay = App.TODAY < s.conv.firstPay ? s.conv.firstPay : App.TODAY;
        App.syncPatch(s.code, (p) => { p.fields.conv = { ...s.conv }; p.fields.nextPay = s.nextPay; });
        App.addLog(s, '상태 변경', '모두싸인 이용 계약을 마쳤어요');
        App.toast('이용 계약 완료로 표시했어요'); App.render();
      },
      /* 이메일로 정한 기업(B2B)의 링크는 세금계산서 이메일로 보낸다. 받을 주소는 보내기 전에 다른 주소로 바꿀 수 있다 (2026-12-16 A7) */
      /* 결제 실패 건은 운영팀이 대신 결제 완료로 바꾸지 않고 사장님에게 결제 링크를 보낸다.
         사장님이 링크에서 결제하면 결제 완료로 바뀌고 새 주문 차단이 풀린다 (2026-12-11) */
      repay: async () => {
        const s = store();
        /* 이미 결제한 청구 건에는 링크를 다시 보내지 않는다 (이중 결제 방지) */
        if (s.payStatus !== '결제 실패') { App.toast('이미 결제한 매장이에요'); return App.render(); }
        const prev = App.payLinkOf(s);
        const ch = App.payChannel(s);
        const ok = await App.modal({ title: '결제 링크를 보낼까요?', body: ch === '알림톡' ? `사장님 휴대폰 ${App.ro(s.phone || '')} 결제 링크를 알림톡으로 보내요. ${App.isB2C(s) ? '사장님이 로그인 없이 결제하시면 서비스를 바로 다시 이용할 수 있어요' : '로그인 없이 링크에서 결제할 수 있어요'}` : '아래 이메일로 결제 링크를 보내요. 로그인 없이 링크에서 결제할 수 있어요', ...(ch === '이메일' ? mailBox(s) : {}), ok: '보내기' });
        if (!ok) return;
        s.payLink = { sentOn: App.TODAY, count: (prev ? prev.count : 0) + 1 };
        App.addLog(s, '상태 변경', ch === '이메일' ? `결제 링크를 이메일로 다시 보냈어요 (받는 주소 ${ok}, ${s.payLink.count}번째)` : `결제 링크를 알림톡으로 다시 보냈어요 (${s.payLink.count}번째)`);
        App.toast('결제 링크를 보냈어요');
        App.render();
      },
      /* 사장님이 한도를 풀었다고 연락하면 운영팀이 등록 빌링키로 한 번 더 결제를 요청한다. 카드번호는 받지 않는다.
         서비스운영 누구나, 같은 청구 건은 한 번만 결제 (2026-12-15 결정) */
      opsRepay: async () => {
        const s = store();
        if (s.payStatus !== '결제 실패') { App.toast('이미 결제한 매장이에요'); return App.render(); }
        const failedBills = s.bills.filter((b) => b.status === '결제 실패');
        const amt = failedBills.reduce((t, b) => t + b.amount + Math.floor(b.amount * 0.1), 0);
        const ok = await App.modal({ title: `${fmt.won(amt)}을 다시 결제할까요?`, body: `${App.ro(s.payMethod)} 결제를 한 번 더 요청해요. 결제되면 보낸 결제 링크는 닫히고 서비스를 바로 다시 이용할 수 있어요`, ok: '결제하기' });
        if (!ok) return;
        const paid = failedBills.map((b) => ({ ...b, status: '결제 완료', retried: true, method: s.payMethod }));
        failedBills.forEach((b) => { b.status = '결제 완료'; b.retried = true; });
        s.nextPay = App.nextAfterPay(s.failedOn);
        s.payStatus = '정상'; s.failedOn = null; s.payLink = null;
        App.syncPatch(s.code, (p) => { Object.assign(p.fields, { payStatus: '정상', failedOn: null, payLink: null, nextPay: s.nextPay }); paid.forEach((b) => p.bills.push(b)); });
        App.addLog(s, '상태 변경', `운영팀이 ${App.ro(s.payMethod)} 밀린 이용료 ${fmt.won(amt)}을 다시 결제했어요`);
        App.toast('결제했어요. 서비스를 다시 이용할 수 있어요'); App.render();
      },
      cardLink: async () => {
        const s = store();
        if (App.agreePending(s)) return App.toast('이용 계약을 마치면 카드 등록 링크를 보낼 수 있어요');
        const ch = App.payChannel(s);
        const kind = (!s.payMethod || s.payMethod === '결제수단 등록 전') ? '카드 등록' : '카드 변경';
        const tail = kind === '카드 변경' ? '. 로그인 없이 카드를 바꿀 수 있어요' : '';
        const ok = await App.modal({ title: `${kind} 링크를 보낼까요?`, body: ch === '알림톡' ? `사장님 휴대폰 ${App.ro(s.phone || '')} ${kind} 링크를 알림톡으로 보내요${tail}` : `아래 이메일로 ${kind} 링크를 보내요${tail}`, ...(ch === '이메일' ? mailBox(s) : {}), ok: '보내기' });
        if (!ok) return;
        s.cardLink = { sentOn: App.TODAY, count: (s.cardLink ? s.cardLink.count : 0) + 1 };
        App.addLog(s, '상태 변경', ch === '이메일' ? `이용료 ${kind} 링크를 이메일로 보냈어요 (받는 주소 ${ok}, ${s.cardLink.count}번째)` : `이용료 ${kind} 링크를 사장님 휴대폰으로 보냈어요 (${s.cardLink.count}번째)`);
        App.toast(`${kind} 링크를 보냈어요`);
        App.render();
      },
      fbOpen: () => { const s = store(); S.freeBase = { days: s.freeDaysOwn ? String(s.freeDaysOwn.days) : '', reason: '' }; S.errors = {}; App.render(); },
      fbCancel: () => { S.freeBase = null; S.errors = {}; App.dirty = false; App.render(); },
      fb: (el, v) => { S.freeBase[el.id === 'fb-days' ? 'days' : 'reason'] = v; delete S.errors[el.id === 'fb-days' ? 'fbDays' : 'fbReason']; App.dirty = true; App.render(); },
      fbSave: () => {
        const s = store();
        const raw = String(S.freeBase.days).trim();
        const n = Number(raw);
        if (raw !== '' && (!Number.isInteger(n) || n < 0 || n > 365)) S.errors.fbDays = '0에서 365 사이 숫자로 넣어 주세요';
        if (!S.freeBase.reason.trim()) S.errors.fbReason = '사유를 넣어 주세요';
        if (S.errors.fbDays || S.errors.fbReason) return App.render();
        const before = App.freeDaysOf(s);
        s.freeDaysOwn = raw === '' ? null : { days: n, reason: S.freeBase.reason.trim() };
        const after = App.freeDaysOf(s);
        App.addLog(s, '무료 기간', `무료 기간을 ${before.label}에서 ${after.label}(${after.src})${App.jong(after.src) ? '으로' : '로'} 바꿨어요 (사유: ${S.freeBase.reason.trim()})`);
        S.freeBase = null; App.dirty = false;
        App.toast(`무료 기간을 ${App.ro(after.label)} 바꿨어요`);
        App.render();
      },
      fuOpen: () => { S.fu = { from: App.TODAY, to: '', cat: '', reason: '' }; S.errors = {}; App.render(); },
      fuCancel: () => { S.fu = null; S.errors = {}; App.dirty = false; App.render(); },
      fu: (el, v) => { const k = { 'fu-from': 'from', 'fu-to': 'to', 'fu-reason': 'reason' }[el.id]; S.fu[k] = v; delete S.errors[k === 'reason' ? 'fuReason' : 'fuDate']; App.dirty = true; if (k !== 'reason') App.render(); },
      fuCat: (el, v) => { S.fu.cat = v; delete S.errors.fuCat; App.dirty = true; App.render(); },
      fuApply: async () => {
        const s = store(); const d = S.fu; S.errors = {};
        if (s.paying) { App.toast('결제 중이라 잠시 뒤 적용할 수 있어요'); return; }
        if (!d.from || !d.to) S.errors.fuDate = '시작일과 종료일을 골라 주세요';
        else if (d.from < App.TODAY || d.to < App.TODAY) S.errors.fuDate = '오늘 이후 날짜만 고를 수 있어요';
        else if (d.to < d.from) S.errors.fuDate = '종료일은 시작일과 같거나 뒤로 골라 주세요';
        else if (App.freeUses(s).some((f) => !(d.to < f.from || d.from > f.to))) S.errors.fuDate = '이미 무료 이용 기간이 있는 날짜예요';
        if (!d.cat) S.errors.fuCat = '사유 구분을 골라 주세요';
        if (!d.reason.trim()) S.errors.fuReason = '상세 사유를 넣어 주세요';
        if (Object.keys(S.errors).length) return App.render();
        const p = fuPlan(s, d.from, d.to);
        const lines = [
          `다음 결제일은 ${fmt.date(p.newNext)}이고, 이후 매달 ${Number(p.newNext.slice(8))}일에 결제해요`,
          ...p.freeBills.map((b) => `${fmt.date(b.date)} 이용료 ${fmt.won(b.amount)}을 무료로 바꿔요`),
          ...(p.keep ? [App.isB2C(s) && !App.convGrace(s) ? '밀린 이용료는 그대로예요. 결제하기 전까지 새 주문을 받을 수 없어요' : '밀린 이용료는 그대로예요'] : []),
        ];
        const c = html`${lines.map((t) => html`<p class="modal-body">${t}</p>`)}`;
        const ok = await App.modal({ title: '무료 이용 기간을 적용할까요?', body: `${fmt.date(d.from)} ~ ${fmt.date(d.to)} (${p.days}일) 이용료 없이 쓸 수 있어요`, content: c.s || c, ok: '적용' });
        if (!ok) return;
        const why = `${d.cat}, ${d.reason.trim()}`;
        const rec = { id: 'F' + Date.now(), from: d.from, to: d.to, days: p.days, cat: d.cat, reason: d.reason.trim(), by: App.me().name, at: App.TODAY, beforeNext: s.nextPay, beforePayDay: s.payDay, afterNext: p.newNext, bills: p.freeBills.map((b) => ({ id: b.id, prev: b.status })), state: '적용' };
        p.freeBills.forEach((b) => { b.status = '무료'; });
        s.nextPay = p.newNext; s.payDay = Number(p.newNext.slice(8));
        if (s.payStatus === '결제 실패' && !s.bills.some((b) => isFee(b) && b.status === '결제 실패')) { s.payStatus = '정상'; s.failedOn = null; s.payLink = null; }
        (s.freeUse = s.freeUse || []).unshift(rec);
        App.addLog(s, '무료 기간', `무료 이용 기간을 ${fmt.date(d.from)} ~ ${roOf(fmt.date(d.to))} 적용했어요. 다음 결제일 ${fmt.date(p.newNext)} (${why})`);
        p.freeBills.forEach((b) => App.addLog(s, '무료 기간', `${fmt.date(b.date)} 이용료 ${fmt.won(b.amount)}을 무료로 바꿨어요 (${why})`));
        S.fu = null; App.dirty = false;
        App.toast('무료 이용 기간을 적용했어요');
        App.render();
      },
      /* 무료 이용 기간 취소: 결제하지 않고 되돌린다. 무료로 바꾼 건은 결제 실패(계좌이체는 납입 대기)로 돌아가고, 다음 결제일은 적용 전 기준일로 돌아간다
         다시 새 주문이 막히는 B2C 매장에는 결제 실패 안내 알림톡(결제 링크)을 한 번 보낸다 */
      fuUndo: async (el, id) => {
        const s = store(); const f = (s.freeUse || []).find((x) => x.id === id);
        if (!f || f.state !== '적용' || !App.isAdmin()) return;
        const v = await askReason('무료 이용 기간을 취소할까요?', `${fuText(f)} 적용을 취소해요. 무료로 바꾼 이용료는 결제하지 않고 되돌리고, 다음 결제일은 적용 전 날짜로 돌아가요`, '취소하기');
        if (!v) return;
        const back = f.bills.map((x) => { const b = s.bills.find((y) => y.id === x.id); if (!b) return null; b.status = x.prev === '결제 전' ? '결제 실패' : x.prev; return b; }).filter(Boolean);
        s.nextPay = s.nextPay === f.afterNext ? f.beforeNext : App.addDays(s.nextPay, -f.days); s.payDay = f.beforePayDay;
        f.state = '취소'; f.cancel = { by: App.me().name, at: App.TODAY, reason: v };
        App.addLog(s, '무료 기간', `무료 이용 기간 ${fmt.date(f.from)} ~ ${fmt.date(f.to)}을 취소했어요 (${v})`);
        back.forEach((b) => App.addLog(s, '무료 기간', `${fmt.date(b.date)} 이용료 ${fmt.won(b.amount)}을 무료에서 ${roOf(b.status)} 되돌렸어요`));
        const failedBills = s.bills.filter((b) => isFee(b) && b.status === '결제 실패');
        if (failedBills.length && s.payStatus !== '결제 실패') {
          s.payStatus = '결제 실패'; s.failedOn = failedBills[failedBills.length - 1].date; s.nextPay = s.failedOn;
          if (App.isB2C(s) && !App.convGrace(s)) {
            s.payLink = { sentOn: App.TODAY, count: 1 };
            App.addLog(s, '보낸 메시지', `이용료 결제 실패 안내 알림톡(결제 링크)을 ${App.payChannel(s)}${App.payChannel(s) === '이메일' ? '로' : '으로'} 보냈어요`);
          }
        }
        App.toast('무료 이용 기간을 취소했어요');
        App.render();
      },
      pgOpen: () => {
        const k = pgOf(store());
        const base = k || { use: 'NICE', methods: null };
        S.pg = { ...Object.fromEntries(PG_FIELDS.map((f) => [f.key, k ? k[f.key] || '' : ''])), use: base.use, split: !!base.methods, methods: Object.fromEntries(PAY_KEYS.map((m) => [m, methodPg(base, m) || ''])), reason: '' };
        S.errors = {}; App.render();
      },
      pgCancel: () => { S.pg = null; S.errors = {}; App.dirty = false; App.render(); },
      pg: (el, v) => { S.pg[el.id.slice(3)] = v; delete S.errors[el.id]; App.dirty = true; },
      pgUse: (el, v) => { S.pg.use = v; S.pg.methods = Object.fromEntries(PAY_KEYS.map((m) => [m, App.keyPgMethods(v).includes(m) ? v : ''])); S.errors = {}; App.dirty = true; App.render(); },
      pgMode: (el, v) => {
        const d = S.pg; d.split = v === 'split';
        if (!d.split) d.methods = Object.fromEntries(PAY_KEYS.map((m) => [m, App.keyPgMethods(d.use).includes(m) ? d.use : '']));
        S.errors = {}; App.dirty = true; App.render();
      },
      pgMethod: (el, v) => { S.pg.methods[el.id.slice(4)] = v; S.errors = {}; App.dirty = true; App.render(); },
      pgSave: async () => {
        const s = store();
        const k = pgOf(s);
        const d = S.pg;
        S.errors = {};
        /* 붙여 넣을 때 섞인 띄어쓰기 및 줄바꿈은 오류로 막지 않고 빼고 저장한다 */
        const next = Object.fromEntries(PG_FIELDS.map((f) => [f.key, String(d[f.key] || '').replace(/\s+/g, '')]));
        const methods = d.split ? { ...d.methods } : null;
        const map = Object.fromEntries(PAY_KEYS.map((m) => [m, d.split ? d.methods[m] || null : (App.keyPgMethods(d.use).includes(m) ? d.use : null)]));
        const used = [...new Set(Object.values(map).filter(Boolean))];
        if (!used.length) S.errors['pg-methods'] = '결제를 받을 결제수단을 하나 이상 골라 주세요';
        used.forEach((pg) => { const f = PG_USE.find((x) => x.pg === pg); if (!next[f.key]) S.errors['pg-' + f.key] = `${App.ro(pg)} 받는 결제수단이 있어 ${App.josa(f.label, '을', '를')} 넣어야 해요`; });
        const oldMap = k ? Object.fromEntries(PAY_KEYS.map((m) => [m, methodPg(k, m)])) : null;
        const moved = k ? PAY_KEYS.filter((m) => map[m] !== oldMap[m]) : [];
        const keyChanged = k ? PG_FIELDS.filter((f) => next[f.key] !== (k[f.key] || '')) : [];
        const upChanged = false;
        /* 결제 받는 곳 매장의 PG Key는 저장 즉시 통합결제에도 쓴다. 결제 받는 곳이 아닌 매장은 통합결제를 끈 뒤부터 쓴다 (2026-12-16 결정 89) */
        const ugNow = App.unifiedGroupOf ? App.unifiedGroupOf(s) : null;
        const payeeOn = App.unifiedPayeeHit({ stores: [s.code] });
        if (k && !moved.length && !keyChanged.length && !upChanged) { S.pg = null; App.dirty = false; return App.render(); }
        if ((k || d.split) && !d.reason.trim()) S.errors['pg-reason'] = '사유를 넣어 주세요';
        if (Object.keys(S.errors).length) return App.render();
        const ok = await App.modal(k
          ? { title: '결제 연동을 수정할까요?', body: `${moved.length ? '새 주문부터 바뀐 PG사로 결제해요' : '저장한 뒤 들어오는 결제부터 수정한 키로 받아요'}${payeeOn ? `. ${payeeOn.name} 통합결제의 결제 받는 곳이라 그룹관 매장 결제에도 바로 적용돼요` : ugNow && !payeeOn ? `. ${ugNow.g.name} 통합결제 중이라 수정한 키는 통합결제를 끈 뒤부터 써요` : ''}`, ok: '저장' }
          : { title: 'PG를 연결할까요?', body: `선불 결제 신청 완료로 바뀌고 손님이 주문할 때 ${App.ro(d.split ? '결제수단마다 고른 PG사' : d.use)} 결제를 받아요`, ok: '연결' });
        if (!ok) return;
        const use = d.split ? used[0] : d.use;
        const pgKeys = { ...next, use, methods, at: App.TODAY, by: App.me().name };
        const stages = s.stages.slice(); stages[5] = 'done';
        App.syncPatch(s.code, (p) => { Object.assign(p.fields, { pgKeys, stages, payTiming: '주문할 때 결제' }); });
        if (k) {
          const what = [...keyChanged.map((f) => f.label), ...(upChanged ? ['통합결제 키'] : []), ...moved.map((m) => `${mName(m)} PG사(${oldMap[m] || '받지 않음'}에서 ${map[m] || '받지 않음'})`)];
          App.addLog(s, '수정', `${josa(what.join(', '), '을', '를')} 수정했어요 (사유: ${d.reason.trim()})`);
        } else App.addLog(s, '상태 변경', `PG를 연결해 선불 결제 신청을 마쳤고${s.payTiming !== '주문할 때 결제' ? ` 결제 시점을 ${App.payLabel(s.payTiming || '나중에 결제')}에서 선불 결제로 바꿨으며` : ''} ${App.ro(App.pgSummary(pgKeys))} 결제를 받아요${d.split ? ` (사유: ${d.reason.trim()})` : ''}`);
        S.pg = null; App.dirty = false;
        App.toast(k ? '결제 연동을 수정했어요' : '선불 결제 신청을 완료했어요');
        App.render();
      },
      contract: () => App.toast('프로토타입에는 계약서 파일이 없어요', 'info'),
      /* 사장님사이트(owner.html)를 새 탭으로 연다. 가입 화면에서 만든 매장은 그 가입으로, 나머지는 매장 정보를 넘겨 연다 */
      /* 간판명, 주소처럼 매장이 운영하는 정보는 사장님사이트 매장 정보에서 고친다 (기준서 0. 정보별 수정 위치) */
      stageOpen: (el, v) => { S.stageOpen = Number(v); App.render(); },
      billOwnOpen: async () => {
        const s = store(); const c = App.corpOf(s);
        const v = await askReason('이 매장만 매장별 청구로 바꿀까요?', `${c.name} 일괄 청구에서 빠지고, 다음 결제일부터 이 매장 카드로 이용료를 청구해요. 사장님이 카드를 등록하셔야 해요`, '예외 두기');
        if (!v) return;
        s.billOwn = { reason: v, at: App.TODAY, by: App.me().name };
        App.syncPatch(s.code, (p) => { p.fields.billOwn = { ...s.billOwn }; });
        App.addLog(s, '수정', `청구 방식을 ${c.name} 일괄 청구에서 매장별 청구로 바꿨어요 (매장 예외, 사유: ${v})`);
        App.toast('매장별 청구로 바꿨어요'); App.render();
      },
      billOwnReset: async () => {
        const s = store(); const c = App.corpOf(s);
        const ok = await App.modal({ title: `${c.name} 일괄 청구로 되돌릴까요?`, body: '다음 결제일부터 기업이 이 매장 이용료를 한꺼번에 내요', ok: '되돌리기' });
        if (!ok) return;
        s.billOwn = null;
        App.syncPatch(s.code, (p) => { p.fields.billOwn = null; });
        App.addLog(s, '수정', `청구 방식을 매장 예외에서 ${c.name} 일괄 청구로 되돌렸어요`);
        App.toast('기업 일괄 청구로 되돌렸어요'); App.render();
      },
      ownerAt: (el, hash) => { window.open(`owner.html?code=${encodeURIComponent(store().code)}#${hash}`, '_blank', 'noopener'); },
      ownerSite: () => {
        /* 사장님사이트도 같은 매장 데이터를 읽어 매장식별코드만 넘긴다 */
        window.open(`owner.html?code=${encodeURIComponent(store().code)}#/home`, '_blank', 'noopener');
      },
      resetPw: async () => {
        /* 초기화하면 비밀번호가 아이디와 같아지고, 사장님이 다음 로그인 때 새 비밀번호를 정한다 (2026-12-11 결정) */
        const s0 = store();
        const ok = await App.modal({ title: '비밀번호를 초기화할까요?', body: s0.loginId ? `비밀번호가 아이디(${s0.loginId})와 같아져요. 사장님이 다음 로그인 때 새 비밀번호로 변경하셔야 해요` : '비밀번호가 아이디와 같아져요. 사장님이 다음 로그인 때 새 비밀번호로 변경하셔야 해요', ok: '초기화', danger: true });
        if (!ok) return;
        s0.pwTemp = true;
        App.syncPatch(s0.code, (p) => { p.fields = { ...(p.fields || {}), pwTemp: true }; });
        App.addLog(s0, '상태 변경', '사장님사이트 비밀번호를 초기화했고 사장님이 다음 로그인 때 새 비밀번호로 변경하셔야 해요');
        App.toast('비밀번호를 초기화했어요');
        App.render();
      },
      cancelSvc: async () => {
        const s = store();
        /* 통합결제 중인 결제 받는 곳은 먼저 통합결제를 끈다 (2026-12-16 결정 89) */
        const hit = App.unifiedPayeeHit({ stores: [s.code] });
        if (hit) return App.toast(App.payeeLockMsg(hit), 'info');
        const end = cancelEnd(s);
        /* 무료 기간 해지: 무료 기간 끝까지 쓰고 결제하지 않으며 등록한 카드는 접수할 때 삭제한다 (2026-12-15 결정 76) */
        const free = s.billingType === '구독형' && !App.lastPaid(s);
        const delCard = free && !!s.payMethod && s.payMethod !== '결제수단 등록 전';
        const ok = await App.modal({ title: '해지할까요?', body: free ? `무료 기간이 끝나는 ${fmt.date(end)}까지 쓰고 종료해요. 이용료는 결제하지 않아요${delCard ? '. 등록한 카드는 바로 삭제해요' : ''}` : s.billingType === '구독형' ? `이미 결제한 기간 끝인 ${fmt.date(end)}까지 쓰고 종료해요` : `계약 종료일인 ${fmt.date(end)}까지 쓰고 종료해요`, ok: '해지 처리', danger: true,
          /* 해지 사유 코드 필수. 기타는 직접 입력 (개발명세 7.3) */
          content: html`${ui.field({ label: '해지 사유', forId: 'cx-code', control: ui.select({ id: 'cx-code', w: 'm', placeholder: '선택해 주세요', options: CX_CODES }) })}${ui.field({ label: '기타 사유', forId: 'cx-etc', control: ui.input({ id: 'cx-etc', w: 'xl', max: 60, placeholder: '기타를 고르면 적어 주세요' }) })}`,
          onOk: (root) => {
            const c = root.querySelector('#cx-code'); const e = root.querySelector('#cx-etc');
            if (!c.value) { c.classList.add('is-bad'); return false; }
            if (c.value === '기타' && !e.value.trim()) { e.classList.add('is-bad'); return false; }
            return c.value === '기타' ? `기타: ${e.value.trim()}` : c.value;
          } });
        if (!ok) return;
        s.serviceStatus = '해지 예약';
        s.cancelAt = end;
        if (delCard) { s.payMethod = '결제수단 등록 전'; s.cancelCardDel = true; }
        s.cancelReason = ok;
        App.addLog(s, '상태 변경', `${free ? '무료 기간에 ' : ''}해지했어요 (${fmt.date(end)}까지 사용, ${ok})${delCard ? '. 등록한 카드는 삭제했어요' : ''}`);
        App.toast('해지했어요');
        App.render();
      },
      logKind: (el, v) => { S.logKind = v; App.render(); },
      logOpen: () => { S.logNew = { kind: '특이사항', cat: '일반', text: '' }; App.render(); },
      logCancel: () => { S.logNew = null; delete S.errors.logText; App.dirty = false; App.render(); },
      logNew: (el, v) => { S.logNew[{ 'log-kind': 'kind', 'log-cat': 'cat' }[el.id] || 'text'] = v; delete S.errors.logText; App.dirty = true; if (el.id !== 'log-text') App.render(); },
      logSave: () => {
        if (!S.logNew.text.trim()) { S.errors.logText = '내용을 넣어 주세요'; return App.render(); }
        App.addLog(store(), S.logNew.kind, S.logNew.text.trim());
        if (S.logNew.kind === '특이사항') store().logs[0].cat = S.logNew.cat || '일반';
        S.logNew = null; App.dirty = false;
        App.toast('기록을 남겼어요');
        App.render();
      },
      logEdit: (el, id) => { const l = store().logs.find((x) => x.id === id); S.logEdit = { id, text: l.text }; App.render(); },
      logEditText: (el, v) => { S.logEdit.text = v; App.dirty = true; },
      logEditCancel: () => { S.logEdit = null; App.dirty = false; App.render(); },
      logEditSave: () => {
        const l = store().logs.find((x) => x.id === S.logEdit.id);
        if (S.logEdit.text.trim() && S.logEdit.text !== l.text) { l.text = S.logEdit.text.trim(); l.editedAt = App.nowStamp(); l.editedBy = App.me().name; App.toast('기록을 고쳤어요'); }
        S.logEdit = null; App.dirty = false;
        App.render();
      },
    },
  };
})();
