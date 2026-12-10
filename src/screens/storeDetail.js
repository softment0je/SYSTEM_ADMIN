/* 2. 매장 상세
   상단 요약 + 탭 다섯 개(매장 정보, 운영 단계, 이용료/결제, 청구 이력, 매장 이력).
   정해지지 않은 업무 규칙이 필요한 자리는 비활성으로 두고 docs/정해야-할-것.md 에 적는다 */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;
  const S = { code: null, edit: null, draft: null, errors: {}, logKind: '전체', logNew: null, logEdit: null, free: null, freeBase: null, feeDraft: null, pg: null };
  const TABS = [['info', '매장 정보'], ['stages', '운영 단계'], ['fee', '이용료 및 결제'], ['billing', '청구 이력'], ['history', '매장 이력']];
  const LOG_KINDS = ['전체', '상담', '특이사항', '연락 기록', '상태 변경', '수정', '무료 기간', '보낸 메시지'];
  const MANUAL_KINDS = ['상담', '특이사항', '연락 기록'];
  /* 수수료 표 아래 길게 쓰던 설명은 툴팁으로 옮겼다 */
  const FEE_TIP = ['1차 원가는 PG사 원가표에서 매출구간에 맞춰 따라와요', '영업 지급 수수료는 소프트먼트 몫이 아니라 내줘야 하는 비용이에요', '사장님사이트에는 결제수단별 총 수수료율만 보여요'];
  const PENDING_TIP = '정해야 할 업무 규칙이라 아직 열지 않았어요';

  const store = () => App.storeBy(S.code);
  /* 승인 뒤 계약 값 변경: 사유 및 적용 시작일을 받는다. 오늘이면 즉시, 뒷날이면 예약 (2026-12-08 결정) */
  /* 소속 브랜드도 수수료 정책이 따라 바뀌어 계약 값으로 본다 (2026-12-08 결정) */
  const CONTRACT_KEYS = ['brandId', 'billingType', 'cls', 'payTiming', 'attr', 'manageOrg'];
  const CONTRACT_LABEL = { brandId: '소속 브랜드', billingType: '과금 유형', cls: '매장 분류', payTiming: '결제 시점', attr: '영업 귀속', manageOrg: '관리 소속' };
  const attrKey = (st) => (st.salesAttr.type === 'direct' ? 'direct' : `${st.salesAttr.type}:${st.salesAttr.id}`);
  const attrLabel = (k) => { if (k === 'direct') return '소프트먼트 직영'; const [t, id] = k.split(':'); return t === 'agency' ? App.agency(id).name : App.brand(id).name; };
  const attrOptions = (brandId, cur) => [
    { value: 'direct', label: '소프트먼트 직영' },
    ...D.agencies.filter((x) => x.status === '활성' || 'agency:' + x.id === cur).map((x) => ({ value: 'agency:' + x.id, label: `${x.name} (${x.grade})${x.status === '활성' ? '' : ' 중지'}` })),
    ...(brandId && brandId !== 'b0' ? [{ value: 'brand:' + brandId, label: `${App.brand(brandId).name} (브랜드)` }] : []),
  ];
  const josa = App.josa;
  const roOf = App.ro;
  const valueText = (k, v) => (k === 'attr' ? attrLabel(v) : k === 'brandId' ? App.brand(v).name : v || '없음');
  function applyContract(st, d) {
    const prevType = st.billingType;
    if (d.brandId && d.brandId !== st.brandId) { st.brandId = d.brandId; st.groupIds = []; }
    st.cls = d.cls;
    st.manageOrg = d.manageOrg;
    st.payTiming = d.payTiming || null;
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
  const cancelEnd = (s) => (s.billingType === '구독형' ? (s.nextPay ? App.addDays(s.nextPay, -1) : null) : s.contract ? s.contract.end : null);
  const resetEdit = () => { S.visit = null; S.edit = null; S.draft = null; S.errors = {}; S.free = null; S.feeDraft = null; S.pg = null; S.logNew = null; S.logEdit = null; App.dirty = false; };
  const startEdit = (key, draft) => { S.edit = key; S.draft = draft; S.errors = {}; };
  const editButtons = (key) => (S.edit === key
    ? html`${ui.button({ label: '취소', action: 'cancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'save', value: key })}`
    : ui.button({ label: '수정', action: 'edit', value: key, disabled: !!S.edit }));

  /* ---------- 매장 정보 ---------- */
  function infoTab(s) {
    const b = App.brand(s.brandId);
    const opText = s.opForm ? `${s.opForm}${s.payTiming ? ' / ' + s.payTiming : ''}` : '정하기 전';
    const fixedTip = ['승인할 때 운영팀이 지정한 값이에요'];
    let org;
    if (S.edit === 'org') {
      const d = S.draft;
      const e = S.errors;
      const brands = D.brands.filter((x) => x.companyId === d.companyId);
      const contractChanged = CONTRACT_KEYS.some((k) => d[k] !== d.orig[k] && !(!s.opForm && k === 'payTiming'));
      const timingOpts = d.opForm === '먹고가기' ? ['먼저 결제', '나중에 결제'] : d.opForm === '비주문형' ? [] : ['먼저 결제'];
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
        ${ui.msg('소속 브랜드, 과금 유형, 매장 분류, 결제 시점, 영업 귀속, 관리 소속은 사유 및 적용 시작일을 정해서 바꿔요', 'warn')}${polMsg}
        <div class="form-grid" style="margin-top:var(--sp-12)">
          ${ui.formRow({ label: '적용 시작일', tip: ['오늘을 고르면 저장하는 즉시 바뀌어요', '뒷날을 고르면 그날부터 바뀌도록 예약해요'], forId: 'sd-from', control: ui.input({ id: 'sd-from', type: 'date', value: d.from, w: 's', on: 'draft', bad: !!e.from }), error: e.from })}
          ${ui.formRow({ label: '사유', forId: 'sd-reason', control: ui.input({ id: 'sd-reason', value: d.reason, w: 'l', max: 60, on: 'draft', bad: !!e.reason }), error: e.reason })}
          ${d.billingType === '구독형' && s.billingType !== '구독형' ? ui.formRow({ label: '요금제', forId: 'sd-plan', control: ui.select({ id: 'sd-plan', value: d.plan, w: 'm', on: 'draft', options: D.plans.map((x) => ({ value: x.name, label: `${x.name} 월 ${fmt.won(x.price)}` })) }) }) : ''}
          ${toNonSub && d.billingType === '단기 계약' ? ui.formRow({ label: '선납 금액', tip: ['비워 두거나 0을 넣을 수 있어요'], forId: 'sd-prepaid', control: ui.input({ id: 'sd-prepaid', value: d.prepaid, w: 's', max: 12, placeholder: '0', on: 'draft', bad: !!e.prepaid }), error: e.prepaid }) : ''}
          ${toNonSub ? ui.formRow({ label: '계약 종료일', tip: ['시작일은 적용 시작일이에요'], forId: 'sd-end', control: ui.input({ id: 'sd-end', type: 'date', value: d.end, w: 's', on: 'draft', bad: !!e.end }), error: e.end }) : ''}
        </div>
        ${d.payTiming === '먼저 결제' && s.payTiming !== '먼저 결제' ? ui.msg('먼저 결제로 바꾸면 전자결제 계약이 필요하고 결제 수수료를 받아요', 'warn') : ''}
      </div>` : '';
      org = html`<div class="form-grid">
        ${ui.formRow({ label: '기업', forId: 'sd-companyId', control: ui.select({ id: 'sd-companyId', value: d.companyId, on: 'draft', options: D.companies.map((c) => ({ value: c.id, label: c.name })) }) })}
        ${ui.formRow({ label: '소속 브랜드', tip: ['소속을 옮겨도 매장식별코드는 그대로예요', '어느 브랜드에도 속하지 않으면 QR오더로 남아요'], forId: 'sd-brandId', control: ui.select({ id: 'sd-brandId', value: d.brandId, on: 'draft', placeholder: '브랜드 고르기', bad: !!e.brandId, options: brands.map((x) => ({ value: x.id, label: x.name })) }), error: e.brandId })}
        ${ui.formRow({ label: '관리 소속', forId: 'sd-manageOrg', control: ui.select({ id: 'sd-manageOrg', value: d.manageOrg, on: 'draft', options: ['서비스운영팀', ...D.agencies.filter((x) => x.status === '활성' || x.name === d.manageOrg).map((x) => x.name)] }) })}
        ${ui.formRow({ label: '영업 귀속', tip: ['영업 지급 수수료를 받는 대상이에요'], forId: 'sd-attr', control: ui.select({ id: 'sd-attr', value: d.attr, on: 'draft', options: attrOptions(d.brandId, d.attr) }) })}
        ${ui.formRow({ label: '매장 분류', control: ui.segmented({ items: [{ value: '매장용', label: '매장용' }, { value: '행사용', label: '행사용' }], value: d.cls, action: 'draftCls', label: '매장 분류' }) })}
        ${ui.formRow({ label: '과금 유형', forId: 'sd-billingType', control: ui.select({ id: 'sd-billingType', value: d.billingType, w: 's', on: 'draft', options: ['구독형', '단기 계약', '무상', '수수료형'] }) })}
        ${ui.formRow({ label: '운영 형태', forId: 'sd-opForm', control: ui.select({ id: 'sd-opForm', value: d.opForm, w: 's', on: 'draft', placeholder: s.opForm ? null : '운영 형태 고르기', options: ['먹고가기', '포장하기', '픽업', '비주문형'] }) })}
        ${s.billingType === '구독형' && d.billingType === '구독형' && !s.plan ? ui.formRow({ label: '요금제', tip: ['처음 정하는 요금제라 사유 없이 저장해요'], forId: 'sd-plan', control: ui.select({ id: 'sd-plan', value: d.plan, w: 'm', on: 'draft', options: D.plans.map((x) => ({ value: x.name, label: `${x.name} 월 ${fmt.won(x.price)}` })) }) }) : ''}
        ${ui.formRow({ label: '결제 시점', tip: ['먹고가기만 고를 수 있어요. 포장하기 및 픽업은 먼저 결제예요'], forId: 'sd-payTiming', control: timingOpts.length ? ui.select({ id: 'sd-payTiming', value: d.payTiming, w: 's', on: 'draft', options: timingOpts, disabled: timingOpts.length < 2 }) : html`<span class="muted">비주문형은 결제가 없어요</span>` })}
      </div>${!s.opForm && d.payTiming === '먼저 결제' && s.stages[5] !== 'done' ? ui.msg('전자결제 계약을 마치면 먼저 결제 주문을 받을 수 있어요', 'warn') : ''}${extra}`;
    } else {
      org = ui.kv([
        { label: '기업', value: App.company(b.companyId).name }, { label: '소속 브랜드', value: b.name },
        { label: '관리 소속', value: s.manageOrg }, { label: '영업 귀속', value: App.attrName(s) },
        { label: '매장 분류', value: s.cls }, { label: '과금 유형', value: s.billingType },
        { label: '운영 형태', value: opText }, { label: '그룹관', value: s.groupIds.map((g) => App.group(g).name).join(', ') || '-' },
      ], 4);
    }

    let basic;
    if (S.edit === 'basic') {
      const d = S.draft;
      const e = S.errors;
      basic = html`<div class="form-grid">
        ${ui.formRow({ label: '매장명', forId: 'sd-name', control: ui.input({ id: 'sd-name', value: d.name, w: 'l', max: 30, on: 'draft', bad: !!e.name }), error: e.name })}
        ${ui.formRow({ label: '사업자등록번호', tip: ['매출구간 파일을 대조하는 번호예요', '고치면 다음 대조부터 새 번호로 맞춰요. 지난 대조 및 수수료는 그대로예요'], forId: 'sd-bizNo', control: ui.input({ id: 'sd-bizNo', value: d.bizNo, w: 'm', max: 12, on: 'draft', bad: !!e.bizNo }), error: e.bizNo })}
        ${d.bizNo !== s.bizNo ? ui.formRow({ label: '고치는 사유', forId: 'sd-bizReason', control: ui.input({ id: 'sd-bizReason', value: d.bizReason, w: 'xl', max: 100, on: 'draft', bad: !!e.bizReason }), error: e.bizReason }) : ''}
        ${ui.formRow({ label: '대표자', forId: 'sd-owner', control: ui.input({ id: 'sd-owner', value: d.owner, w: 's', max: 20, on: 'draft', bad: !!e.owner }), error: e.owner })}
        ${ui.formRow({ label: '연락처', forId: 'sd-phone', control: ui.input({ id: 'sd-phone', value: d.phone, w: 's', max: 13, on: 'draft', bad: !!e.phone }), error: e.phone })}
        ${ui.formRow({ label: '세금계산서 이메일', forId: 'sd-taxEmail', control: ui.input({ id: 'sd-taxEmail', value: d.taxEmail || '', w: 'l', max: 60, on: 'draft' }) })}
        ${ui.formRow({ label: '연락 가능 시간', forId: 'sd-contactHours', control: ui.input({ id: 'sd-contactHours', value: d.contactHours, w: 's', max: 15, on: 'draft' }) })}
        ${ui.formRow({ label: 'POS 연동', control: ui.segmented({ items: [{ value: '사용', label: '사용' }, { value: '사용 안 함', label: '사용 안 함' }], value: d.pos, action: 'pos', label: 'POS 연동' }) })}
      </div>`;
    } else {
      basic = ui.kv([
        { label: '매장명', value: s.name }, { label: '간판명', value: s.signName }, { label: '사업자등록번호', value: s.bizNo, num: true }, { label: '대표자', value: s.owner },
        { label: '연락처', value: s.phone, num: true }, { label: '연락 가능 시간', value: s.contactHours, num: true }, { label: 'POS 연동', value: s.pos }, { label: '네이버 플레이스', value: s.naver ? `${s.naver.status}, ${s.naver.placeName}${s.naver.show === false ? ', 리뷰 버튼 숨김' : ''}` : '연결 전', tip: ['사장님이 사장님사이트에서 연결해요', '연결하면 손님이 주문 뒤 영수증 없이 네이버 리뷰를 쓸 수 있어요'] }, { label: '매장 생성일', value: fmt.date(s.createdAt), num: true },
        { label: '사장님 아이디', value: s.loginId || '-', tip: ['사장님이 가입할 때 정한 사장님사이트 로그인 아이디예요', '비밀번호는 운영팀도 볼 수 없어요'] }, { label: '세금계산서 이메일', value: s.taxEmail || '-' }, { label: '주소', value: s.address, span: 2 },
      ], 4);
    }
    const pend = s.pendingChange && S.edit !== 'org'
      ? html`<div class="alert-line" style="margin-bottom:var(--sp-12)">${ui.msg(`${fmt.date(s.pendingChange.from)}부터 ${s.pendingChange.text} 바꾸도록 예약했어요 (사유: ${s.pendingChange.reason})`, 'warn')}${ui.button({ label: '예약 취소', size: 'sm', action: 'pendCancel' })}</div>` : '';
    return html`<div class="stack">
      ${ui.panel({ title: '소속 및 분류', tip: ['소속 브랜드, 과금 유형, 매장 분류, 결제 시점, 영업 귀속, 관리 소속은 사유 및 적용 시작일을 정해서 바꿔요'], actions: editButtons('org'), body: html`${pend}${org}` })}
      ${ui.panel({ title: '기본 정보', actions: html`${S.edit === 'basic' ? '' : ui.button({ label: '사장님사이트에서 수정', action: 'ownerStore', title: '간판명, 주소는 사장님사이트에서 고쳐요' })}${editButtons('basic')}`, body: basic })}
    </div>`;
  }

  /* ---------- 운영 단계 ---------- */
  function stagesTab(s) {
    const info = App.stageInfo(s.stages);
    const pct = info.total ? Math.round((info.done / info.total) * 100) : 0;
    const label = (st, i) => (st === 'done' ? '완료' : st === 'na' ? '해당 없음' : i === info.now ? '지금 할 일' : '대기');
    const steps = html`<ol class="steps">${s.stages.map((st, i) => html`<li class="step${i === info.now ? ' is-now' : ''}${st === 'na' ? ' is-na' : ''}"><span class="step-no">${i + 1}</span><span class="step-name">${App.STAGES[i]}</span>${ui.badge(label(st, i))}</li>`)}</ol>`;
    const progress = ui.panel({
      title: '운영 단계',
      tip: ['끝나지 않은 첫 단계를 지금 할 일로 보여 줘요', '해당 없는 단계는 진행률에서 제외해요'],
      body: html`<div class="progress-head"><span><b>${pct}%</b> <span class="sub tnum">${info.done}/${info.total}단계</span></span>${info.nowName ? html`<span>지금 할 일 <b style="font-size:inherit">${info.nowName}</b></span>` : html`<span class="sub">완료</span>`}</div><div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>${steps}`,
    });
    const installed = !!s.installDate;
    /* 설치 완료는 운영 형태 및 요금제(구독형)를 정한 이용 중 매장만 한다 (2026-12-08 결정) */
    const installBlock = s.serviceStatus !== '이용 중' ? '이용 중인 매장만 설치 완료로 처리할 수 있어요' : !s.opForm ? '운영 형태를 정하면 설치 완료로 처리할 수 있어요' : s.billingType === '구독형' && !s.plan ? '요금제를 정하면 설치 완료로 처리할 수 있어요' : null;
    const fd = App.freeDaysOf(s);
    const freeText = installed && s.freeEnd ? `${fmt.date(s.installDate)} ~ ${fmt.date(App.addDays(s.freeEnd, -1))}` : `${fd.label} (${fd.src})`;
    const install = ui.panel({
      title: '설치',
      tip: ['설치일은 운영팀이 설치 완료로 처리한 날이에요', '배송 완료만으로는 설치 완료가 되지 않아요', '설치일이 무료 기간 시작일이자 사용 정착 관리 기준일이에요'],
      actions: installed ? '' : ui.button({ label: '설치 완료 처리', variant: 'primary', action: 'install', disabled: !!installBlock, title: installBlock }),
      body: html`${ui.kv([
        { label: '설치일', value: fmt.date(s.installDate), num: true },
        { label: '무료 기간', value: s.conv ? `적용 안 함 (${s.conv.label})` : freeText, num: true },
        { label: '설치 및 교육 일정', value: html`${s.visit ? html`<span class="tnum">${fmt.date(s.visit.date)} ${s.visit.time}</span> ` : installed ? '-' : ''}${installed || S.visit ? '' : ui.button({ label: s.visit ? '바꾸기' : '일정 잡기', size: 'sm', action: 'visitOpen' })}` },
        { label: '사용 교육', value: s.training ? fmt.date(s.training) : installed ? ui.button({ label: '교육 완료로 기록', size: 'sm', action: 'training' }) : '-' },
        { label: 'QR카드 배송 상태', value: s.qrShip ? html`${ui.badge(s.qrShip)} <a href="#/deliveries?q=${encodeURIComponent(s.name)}">배송 관리에서 보기</a>` : '-' },
      ], 2)}${S.visit ? html`<div class="inline-edit"><div class="inline-row">${ui.input({ id: 'vs-date', type: 'date', value: S.visit.date, w: 'm', on: 'visitF', label: '방문 날짜' })}${ui.input({ id: 'vs-time', type: 'time', value: S.visit.time, w: 's', on: 'visitF', label: '방문 시각' })}<div class="btn-group">${ui.button({ label: '취소', size: 'sm', action: 'visitCancel' })}${ui.button({ label: '저장', size: 'sm', variant: 'primary', action: 'visitSave' })}</div></div>${S.errors.visit ? ui.msg(S.errors.visit) : ''}</div>` : ''}`,
    });
    return html`<div class="two-col">${progress}${install}</div>`;
  }

  /* ---------- 이용료/결제: 과금 유형에 따라 내용이 통째로 달라진다 ---------- */
  /* 결제수단별 수수료: 정책을 따르고, 특정 매장만 행을 직접 수정할 수 있다 (2026-12-08 결정) */
  function feeRows(s, editable) {
    const f = App.feeOf(s);
    if (!f.applies) return ui.msg(!s.opForm ? '운영 형태를 정하면 결제 수수료 적용 여부가 정해져요' : s.opForm === '비주문형' ? '비주문형 매장이라 결제 수수료를 받지 않아요' : '나중에 결제 매장이라 결제 수수료를 받지 않아요', 'ok');
    const d = editable ? S.feeDraft : null;
    const e = S.errors;
    const canPick = f.source === '매장' || f.source === '기본';
    const policyLine = html`<div class="alert-line" style="margin-bottom:var(--sp-12)"><p>적용 정책 <b>${f.policy.name}</b> <span class="sub">${f.source === '기본' ? '건 정책 없음' : f.source === '매장' ? '매장에 직접 건 정책' : html`${f.by} ${f.source}에 건 정책. <a href="#/fees/assign">수수료 설정의 정책 적용 대상</a>에서 바꿀 수 있어요`}</span></p>${s.overrideLog && !editable ? html`<span class="sub">직접 수정 ${fmt.date(s.overrideLog.from)}부터, 사유: ${s.overrideLog.reason}</span>` : ''}</div>`;
    const pend = s.feePending && !editable ? html`<div class="alert-line" style="margin-bottom:var(--sp-12)">${ui.msg(`${fmt.date(s.feePending.from)} 결제분부터 수수료를 바꾸도록 예약했어요 (사유: ${s.feePending.reason})`, 'warn')}${App.canFeeAdmin() ? ui.button({ label: '예약 취소', size: 'sm', action: 'feePendCancel' }) : ''}</div>` : '';
    const editHead = d ? html`<div class="inline-fields" style="margin-bottom:var(--sp-12)">
      ${canPick ? ui.field({ label: '이 매장 정책', tip: ['대리점이나 브랜드에 정책이 없을 때만 매장에 걸 수 있어요'], forId: 'fd-policyId', control: ui.select({ id: 'fd-policyId', value: d.policyId, w: 'm', on: 'feeDraft', options: D.feePolicies.map((p) => ({ value: p.id, label: p.name })) }) }) : ''}
      ${ui.field({ label: '적용 시작 결제일자', tip: ['이날 결제분부터 적용해요', '지난 결제분에는 소급하지 않아요'], forId: 'fd-from', control: ui.input({ id: 'fd-from', type: 'date', value: d.from, w: 's', on: 'feeDraft', bad: !!e.fdFrom }), error: e.fdFrom })}
      ${ui.field({ label: '사유', forId: 'fd-reason', control: ui.input({ id: 'fd-reason', value: d.reason, w: 'l', max: 100, on: 'feeDraft', bad: !!e.fdReason }), error: e.fdReason })}
    </div>` : '';
    const policy = d ? App.policy(d.policyId) : f.policy;
    const rows = D.payMethods.map((m) => {
      if (!d) return f.rows.find((x) => x.key === m.key);
      const base = policy.rows[m.key];
      const x = d.rows[m.key];
      const cost = x.pg ? App.pgCostOf(x.pg, m.key, s.tier) : null;
      const soft = Number(x.soft);
      return { ...m, on: !!x.pg, pg: x.pg, cost, soft, sales: App.salesSum(s.salesAttr), total: x.pg && !isNaN(soft) ? +(cost + soft + App.salesSum(s.salesAttr)).toFixed(2) : null, overridden: (base ? base.pg : '') !== x.pg || (base && x.pg && Number(x.soft) !== base.soft), base };
    });
    const visible = rows.filter((x) => d || x.on || x.overridden);
    const table = ui.table({
      rows: visible, rowKey: 'key', label: '결제수단별 수수료',
      columns: [
        { key: 'name', label: '결제수단', width: 128 },
        { key: 'pg', label: 'PG사', width: 168, render: (x) => (d ? ui.select({ id: 'fp-' + x.key, value: d.rows[x.key].pg, w: 's', on: 'feeRow', placeholder: '받지 않음', options: App.pgOptions(x.key), label: x.name + ' PG사' }) : x.on ? html`${x.pg}${x.contract ? '' : html` ${ui.badge('미계약', 'warn')}`}` : html`<span class="muted">받지 않음</span>`) },
        { key: 'cost', label: '1차 원가', width: 96, num: true, render: (x) => (x.on ? fmt.pct(x.cost) : '-') },
        { key: 'soft', label: '소프트페이 매출', width: 136, num: true, render: (x) => (d ? (x.on ? ui.input({ id: 'fs-' + x.key, value: d.rows[x.key].soft, w: 'xs', max: 5, num: true, suffix: '%', on: 'feeRow', bad: !!e['fs-' + x.key], label: x.name + ' 소프트페이 매출' }) : '-') : x.on ? fmt.pct(x.soft) : '-') },
        { key: 'sales', label: '영업 지급 수수료', width: 128, num: true, render: (x) => (x.on ? fmt.pct(x.sales) : '-') },
        { key: 'total', label: '총 수수료율', width: 112, num: true, render: (x) => (x.on && x.total != null ? html`<b>${fmt.pct(x.total)}</b>` : '-') },
        { key: 'mark', label: '', width: 96, render: (x) => (x.overridden ? ui.badge('직접 수정', 'brand') : '') },
      ],
    });
    return html`${policyLine}${pend}${editHead}<div class="table-scroll" style="max-height:none">${table}</div>
      <p class="sub" style="margin-top:var(--sp-8)">매출구간 ${s.tier}, 영업 지급 ${App.salesText(s.salesAttr)}</p>`;
  }

  function feeActions(s) {
    if (!App.feeOf(s).applies) return '';
    const can = App.canFeeAdmin();
    const tip = can ? null : '관리자 역할만 고칠 수 있어요';
    if (S.edit === 'fee') return editButtons('fee');
    return html`${s.overrides && Object.keys(s.overrides).length ? ui.button({ label: '직접 수정 되돌리기', action: 'feeReset', disabled: !can || !!S.edit, title: tip }) : ''}${ui.button({ label: '수수료 직접 수정', action: 'edit', value: 'fee', disabled: !can || !!S.edit, title: tip })}`;
  }

  /* 결제 연동: PG Key는 매장에만 넣고 관리자사이트에서만 넣고 고친다. 전자결제 계약을 마치면 PG사에서 나오고, 결제에 쓸 PG사의 키를 넣으면 전자결제 계약 완료가 되어 주문할 때 결제를 받는다 (2026-12-09 결정)
     지금은 소프트먼트 PIS에서 만드는 NICE, KICC 키와 KICC OffPG TID 세 값을 받는다. 2차 PG 구조가 아닌 PG사가 붙으면 PG_FIELDS에 항목을 더한다 */
  const PG_FIELDS = [
    { key: 'nice', label: 'NICE PG Key', pg: 'NICE' },
    { key: 'kicc', label: 'KICC PG Key', pg: 'KICC' },
    { key: 'kiccTid', label: 'KICC OffPG TID', of: 'KICC' },
  ];
  const PG_USE = PG_FIELDS.filter((f) => f.pg);
  /* 결제수단과 그 결제수단을 주는 PG사. 기본은 모든 결제수단을 PG사 하나로 받고, 특이건만 결제수단마다 PG사를 따로 붙인다 (2026-12-10 결정) */
  const PG_METHODS = { NICE: ['카드', '네이버페이', '카카오페이', '토스페이'], KICC: ['카드', '해외카드', '네이버페이', '카카오페이', '토스페이'] };
  const ALL_METHODS = ['카드', '해외카드', '네이버페이', '카카오페이', '토스페이'];
  const pgsFor = (m) => Object.keys(PG_METHODS).filter((pg) => PG_METHODS[pg].includes(m));
  const methodPg = (p, m) => (p.methods ? p.methods[m] || null : (PG_METHODS[p.use].includes(m) ? p.use : null));
  App.PG_METHODS = PG_METHODS;
  const fieldsOf = (pg) => PG_FIELDS.filter((f) => (f.pg || f.of) === pg);
  App.PG_FIELDS = PG_FIELDS;
  const needPg = (s) => !!s.opForm && s.opForm !== '비주문형' && (s.payTiming === '먼저 결제' || !!s.prepayAt);
  const fakeKey = (code, salt) => { let h = 7; for (const ch of String(code) + salt) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h.toString(16).toUpperCase().padStart(8, '0') + String(code).replace(/\D/g, '').slice(-4); };
  const pgOf = (s) => {
    if (s.pgKeys === undefined && s.payTiming === '먼저 결제' && s.stages[5] === 'done') {
      const use = parseInt(fakeKey(s.code, 'u').slice(5, 7), 16) % 3 ? 'NICE' : 'KICC';
      /* 일부 매장은 두 PG사 키를 다 갖고 있다. 브랜드 일괄 변경에서 바뀌는 매장과 남는 매장을 함께 보기 위해서다 */
      const both = parseInt(fakeKey(s.code, 'b').slice(5, 7), 16) % 3 === 0;
      s.pgKeys = { nice: use === 'NICE' || both ? 'NIC' + fakeKey(s.code, 'n') : '', kicc: use === 'KICC' || both ? 'KIC' + fakeKey(s.code, 'k') : '', kiccTid: use === 'KICC' || both ? '0' + fakeKey(s.code, 't').slice(0, 9) : '', use, methods: null, at: s.installDate || App.TODAY, by: '서비스운영팀' };
      /* 두 키를 다 가진 매장 일부는 결제수단마다 다르게 받는 특이건으로 둔다 */
      if (both && parseInt(fakeKey(s.code, 'm').slice(5, 7), 16) % 6 === 0) s.pgKeys.methods = { 카드: 'KICC', 해외카드: 'KICC', 네이버페이: 'KICC', 카카오페이: 'NICE', 토스페이: 'KICC' };
    }
    return s.pgKeys || null;
  };
  App.pgOf = pgOf;
  App.needPg = needPg;
  /* 결제 연동: 위는 결제수단마다 받는 PG사, 아래는 PG사마다 키 묶음. PG사가 늘어도 묶음 하나씩만 늘어난다 */
  function pgPanel(s) {
    const k = pgOf(s);
    const e = S.errors;
    const can = App.canPgAdmin();
    const d = S.pg;
    const cur = d || k;
    const val = (v) => (v ? html`<span class="tnum">${v}</span>` : html`<span class="muted">없음</span>`);
    const cell = (id, control) => html`${control}${ui.fieldMsg(e[id])}`;
    const mainKey = (pg) => PG_USE.find((f) => f.pg === pg).key;
    const hasKey = (pg) => !!(cur && String(cur[mainKey(pg)] || '').trim());
    const usedBy = (pg) => (cur ? ALL_METHODS.filter((m) => methodPg(cur, m) === pg) : []);
    /* 그룹관 통합결제 중이면 이 매장의 모든 주문을 통합결제 키로 결제하고, 매장 키는 쓰지 않고 보관한다 (2026-12-10 결정) */
    const ug = !d && App.unifiedGroupOf ? App.unifiedGroupOf(s) : null;
    const actions = d
      ? html`${ui.button({ label: '취소', action: 'pgCancel' })}${ui.button({ label: k ? '저장' : '연결', variant: 'primary', action: 'pgSave' })}`
      : ui.button({ label: k ? '수정' : 'PG 연결하기', variant: k ? undefined : 'primary', action: 'pgOpen', disabled: !!S.edit || !can, title: can ? null : '관리자 및 서비스운영 역할만 넣고 고칠 수 있어요' });
    /* 결제수단별 PG사 */
    const modeRow = d ? html`<div class="pg-mode">${ui.segmented({ items: [{ value: 'same', label: '모든 결제수단 같은 PG사' }, { value: 'split', label: '결제수단마다 다르게' }], value: d.split ? 'split' : 'same', action: 'pgMode', label: '결제수단에 PG사 붙이는 방식' })}${d.split ? '' : ui.segmented({ items: PG_USE.map((f) => ({ value: f.pg, label: f.pg })), value: d.use, action: 'pgUse', label: '모든 결제수단에 쓸 PG사' })}</div>` : '';
    const status = (m) => {
      if (ug) return ui.badge('그룹관에서 받는 중', 'ok');
      const pg = cur ? methodPg(cur, m) : null;
      if (!pg) return ui.badge(cur && !(d ? d.split : cur.methods) && !pgsFor(m).includes(cur.use) ? `${cur.use}는 이 결제수단을 받지 않아요` : '받지 않음', 'neutral');
      return hasKey(pg) ? ui.badge('받는 중', 'ok') : ui.badge('키 필요', 'warn');
    };
    const pgCell = (m) => (d && d.split
      ? ui.select({ id: 'pgm-' + m, value: d.methods[m] || '', w: 's', on: 'pgMethod', label: `${m} 받는 PG사`, options: [{ value: '', label: '받지 않음' }, ...pgsFor(m).map((pg) => ({ value: pg, label: pg }))] })
      : ug ? `통합결제 ${ug.up.pg}` : (cur && methodPg(cur, m)) || html`<span class="muted">-</span>`);
    const methodTable = ui.table({
      rows: ALL_METHODS.map((m) => ({ m })), rowKey: 'm', label: '결제수단별 PG사',
      columns: [
        { key: 'm', label: '결제수단', width: 160 },
        { key: 'pg', label: '받는 PG사', width: 200, render: (r) => pgCell(r.m) },
        { key: 'st', label: '상태', width: 200, render: (r) => status(r.m) },
      ],
    });
    /* PG사별 키 묶음. 쓰지 않는 PG사 키는 지우지 않고 보관 중으로 둔다 */
    const block = (pg) => {
      const used = usedBy(pg);
      const key = hasKey(pg);
      const badge = ug && key ? ui.badge('보관 중', 'neutral') : used.length ? (key ? ui.badge('연결됨', 'ok') : ui.badge('키 필요', 'warn')) : key ? ui.badge('보관 중', 'neutral') : ui.badge('키 없음', 'neutral');
      const fields = fieldsOf(pg);
      const showFields = d || key;
      return html`<div class="pg-block">
        <div class="pg-block-head"><strong>${pg}</strong>${badge}<span class="muted">${used.length ? used.join(', ') : '쓰는 결제수단 없음'}</span></div>
        ${showFields ? html`<div class="pg-block-body">${ui.kv(fields.map((f) => ({ label: f.label, value: d ? cell('pg-' + f.key, ui.input({ id: 'pg-' + f.key, value: d[f.key], max: 100, on: 'pg', bad: !!e['pg-' + f.key], label: f.label })) : val(k[f.key]) })), 2)}</div>` : ''}
      </div>`;
    };
    const needReason = d && (k || d.split);
    return ui.panel({
      title: '결제 연동',
      tip: ['결제수단마다 받는 PG사와 PG사 키를 한 곳에서 넣고 고쳐요', '보통은 모든 결제수단을 PG사 하나로 받아요', '쓰지 않는 PG사 키는 지우지 않고 보관해요'],
      actions,
      body: html`${ug ? ui.msg(html`<a href="#/groups/${ug.g.id}">${ug.g.name}</a> 통합결제 ${ug.up.pg} 키로 결제하고 있어요`, 'ok') : ''}${k || d || ug ? '' : ui.msg('결제에 쓸 PG사를 고르고 그 PG사 키를 넣으면 주문할 때 결제를 받을 수 있어요', 'warn')}
        ${ui.kv([
          { label: '전자결제 계약', value: ui.badge(k ? '완료' : '진행 중', k ? 'ok' : 'warn') },
          { label: '받는 방식', value: ug ? `그룹관 통합결제 ${ug.up.pg}` : cur ? (cur.methods || (d && d.split) ? '결제수단마다 다르게' : `모든 결제수단 ${cur.use}`) : '-' },
          { label: '마지막 수정', value: k ? `${fmt.date(k.at)} ${k.by}` : '-', num: true },
        ], 3)}
        <h3 class="pg-sec">결제수단별 PG사</h3>${modeRow}${ui.fieldMsg(e['pg-methods'])}${methodTable}
        <h3 class="pg-sec">PG사별 키</h3>${PG_USE.map((f) => block(f.pg))}
        ${upBlock(s, d, e)}
        ${needReason ? html`<div class="pg-reason">${ui.field({ label: d.split ? '수정 사유 (결제수단마다 다르게 받는 이유)' : '수정 사유', forId: 'pg-reason', control: ui.input({ id: 'pg-reason', value: d.reason, w: 'xl', max: 100, on: 'pg', bad: !!e['pg-reason'] }), error: e['pg-reason'] })}</div>` : ''}`,
    });
  }

  /* 통합결제 키: 그룹관 통합결제 키와 정산 대상 사업자도 이 입력창에서 넣는다. 같은 그룹관 매장이 이미 넣은 값이 있으면 그 값으로 채우고, 다르면 저장하지 않는다 (2026-12-10 결정)
     그룹관에 들어간 매장에서만 입력 칸이 열리고, 값을 넣은 매장에서만 보기 화면에 보인다 */
  function upBlock(s, d, e) {
    const groups = (s.groupIds || []).map((id) => App.group(id)).filter(Boolean);
    const cur = d ? d.up : s.upay;
    if (!d && !cur) return '';
    if (d && !groups.length) return '';
    const g = cur && cur.groupId ? App.group(cur.groupId) : null;
    const val = (v) => (v ? html`<span class="tnum">${v}</span>` : html`<span class="muted">없음</span>`);
    if (!d) {
      return html`<h3 class="pg-sec">통합결제</h3><div class="pg-block">
        <div class="pg-block-head"><strong>${g ? html`<a href="#/groups/${g.id}">${g.name}</a>` : '-'}</strong>${ui.badge(g && g.unified ? '사용 중' : '켜기 전', g && g.unified ? 'ok' : 'neutral')}<span class="muted">${cur.pg}</span></div>
        <div class="pg-block-body">${ui.kv([{ label: `${cur.pg} 통합결제 PG Key`, value: val(cur.key) }, { label: '정산 대상 사업자', value: cur.name || '-' }, { label: '사업자등록번호', value: val(cur.no) }, { label: '정산 계좌', value: val(cur.account) }], 2)}</div></div>`;
    }
    const locked = !!(s.upay && g && g.unified);
    const peers = g ? App.upayPeers(s, g.id) : [];
    const inp = (k, label, w) => html`${ui.input({ id: 'pu-' + k, value: cur[k], w: w || 'l', max: 100, on: 'pgUp', bad: !!e['pu-' + k], label, disabled: locked })}${ui.fieldMsg(e['pu-' + k])}`;
    return html`<h3 class="pg-sec">통합결제</h3>
      ${locked ? ui.msg('그룹관 통합결제가 켜져 있어요. 그룹관에서 끈 뒤 고칠 수 있어요', 'info') : ''}
      <div class="form-grid">
        ${ui.formRow({ label: '통합결제 그룹관', forId: 'pu-group', control: ui.select({ id: 'pu-group', value: cur.groupId, w: 'l', on: 'pgUpGroup', disabled: locked, label: '통합결제 그룹관', options: [{ value: '', label: '쓰지 않음' }, ...groups.map((x) => ({ value: x.id, label: x.name }))] }) })}
        ${cur.groupId ? html`
          ${ui.formRow({ label: '통합결제 PG사', control: ui.segmented({ items: App.UPAY_PG.map((x) => ({ value: x, label: x })), value: cur.pg, action: 'pgUpPg', disabled: locked, label: '통합결제 PG사' }) })}
          ${ui.formRow({ label: `${cur.pg} 통합결제 PG Key`, forId: 'pu-key', control: inp('key', `${cur.pg} 통합결제 PG Key`, 'xl') })}
          ${ui.formRow({ label: '정산 대상 사업자명', forId: 'pu-name', control: inp('name', '정산 대상 사업자명') })}
          ${ui.formRow({ label: '사업자등록번호', forId: 'pu-no', control: inp('no', '사업자등록번호', 'm') })}
          ${ui.formRow({ label: '정산 계좌', forId: 'pu-account', control: inp('account', '정산 계좌') })}` : ''}
      </div>
      ${cur.groupId && peers.length && !locked ? ui.msg(`같은 그룹관 매장 ${peers.length}곳이 넣은 값으로 채웠어요. 모든 매장이 같은 값이어야 저장돼요`, 'info') : ''}${ui.fieldMsg(e['pu-diff'])}`;
  }

  /* 전환 매장 (결정 51): 첫 결제 2027-01-01, 2027-01-31까지는 결제가 안 돼도 새 주문을 막지 않는다 */
  function convMsg(s) {
    if (!s.conv || s.payStatus === '결제 실패') return '';
    const noCard = s.payMethod === '결제수단 등록 전';
    if (App.TODAY > s.conv.graceEnd) return '';
    if (App.TODAY < s.conv.firstPay) return ui.msg(noCard ? `카드를 등록하면 ${fmt.date(s.conv.firstPay)}에 첫 결제하고, ${fmt.date(s.conv.graceEnd)}까지는 결제가 안 돼도 새 주문을 받아요` : `${fmt.date(s.conv.firstPay)}에 등록한 카드로 첫 결제해요`, noCard ? 'warn' : 'ok');
    return ui.msg(`${fmt.date(s.conv.graceEnd)}까지 첫 결제를 하면 계속 주문을 받아요`, 'warn');
  }

  function feeTab(s) {
    const t = s.billingType;
    const parts = [];
    if (needPg(s)) parts.push(pgPanel(s));
    if (t === '구독형') {
      const failed = s.payStatus === '결제 실패';
      const freeEdit = S.free
        ? html`<div class="inline-edit"><div class="inline-edit-head"><h3>무료 기간 추가</h3><div class="btn-group">${ui.button({ label: '취소', action: 'freeCancel' })}${ui.button({ label: '추가', variant: 'primary', action: 'freeApply' })}</div></div><div class="inline-fields">
            ${ui.field({ label: '추가 일수', tip: ['한 번에 90일까지 추가할 수 있어요'], forId: 'free-days', control: ui.input({ id: 'free-days', value: S.free.days, w: 'xs', max: 3, num: true, suffix: '일', on: 'free', bad: !!S.errors.days }), error: S.errors.days })}
            ${ui.field({ label: '사유', forId: 'free-reason', control: ui.input({ id: 'free-reason', value: S.free.reason, w: 'l', max: 40, on: 'free', bad: !!S.errors.freeReason }), error: S.errors.freeReason })}
          </div></div>`
        : S.freeBase
        ? html`<div class="inline-edit"><div class="inline-edit-head"><h3>무료 기간 일수</h3><div class="btn-group">${ui.button({ label: '취소', action: 'fbCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'fbSave' })}</div></div><div class="inline-fields">
            ${ui.field({ label: '일수', tip: ['비우면 브랜드 값 또는 기본값 1개월을 따라요'], forId: 'fb-days', control: ui.input({ id: 'fb-days', value: S.freeBase.days, w: 'xs', max: 3, num: true, suffix: '일', on: 'fb', bad: !!S.errors.fbDays }), error: S.errors.fbDays })}
            ${ui.field({ label: '사유', forId: 'fb-reason', control: ui.input({ id: 'fb-reason', value: S.freeBase.reason, w: 'l', max: 40, on: 'fb', bad: !!S.errors.fbReason }), error: S.errors.fbReason })}
          </div></div>`
        : '';
      const fd = App.freeDaysOf(s);
      parts.push(ui.panel({
        title: '구독',
        actions: html`${failed ? ui.button({ label: '재결제', variant: 'primary', action: 'repay' }) : ''}${s.installDate ? '' : ui.button({ label: '무료 기간 일수', action: 'fbOpen', disabled: !!S.freeBase || !!S.free })}${ui.button({ label: '무료 기간 추가', action: 'freeOpen', disabled: !!S.free || !!S.freeBase || !s.nextPay })}`,
        body: html`${failed ? ui.msg(`${fmt.date(s.failedOn)} 이용료가 결제되지 않아 새 주문을 받지 않고 있어요`, 'bad') : ''}${convMsg(s)}${ui.kv([
          { label: '요금제', value: !s.plan ? '정하기 전' : html`${s.plan.name} 월 ${fmt.won(s.plan.price)}${s.planPending ? html` <span class="sub">${fmt.date(s.planPending.from)} 결제분부터 ${fmt.won(s.planPending.price)}</span>` : ''}`, num: true },
          { label: '결제일', value: s.conv ? '매월 1일' : s.installDate ? `매월 ${Number(s.installDate.slice(8))}일` : '-', num: true },
          { label: '다음 결제일', value: fmt.date(s.nextPay), num: true, tip: ['무료 기간을 추가하면 정한 일수만큼 뒤로 미뤄요', '서비스는 계속 쓸 수 있어요'] },
          { label: '결제수단', value: s.payMethod },
          { label: '결제 상태', value: ui.badge(s.payStatus) },
          { label: '무료 기간', value: s.conv ? `적용 안 함 (${s.conv.label})` : s.installDate ? `${fmt.date(s.installDate)} ~ ${fmt.date(App.addDays(s.freeEnd, -1))}` : `${fd.label} (${fd.src}). 설치일부터 시작`, num: true, tip: ['기본 1개월이고 브랜드 또는 매장 단위로 일수를 정할 수 있어요', '설치 후에는 무료 기간 추가로 늘려요'] },
        ], 3)}${freeEdit}`,
      }));
      parts.push(ui.panel({ title: '결제 수수료', tip: ['구독형은 먼저 결제일 때만 결제 수수료를 받아요', ...FEE_TIP], actions: feeActions(s), body: feeRows(s, S.edit === 'fee') }));
    } else if (t === '수수료형') {
      const f = App.feeOf(s);
      parts.push(ui.panel({
        title: '이용료',
        body: ui.kv([
          { label: '이용료', value: '0원', num: true }, { label: '매출구간', value: s.tier }, { label: '영업 귀속', value: App.attrName(s) },
          { label: '수수료 정책', value: f.policy.name }, { label: '계약서', value: ui.button({ label: '계약서 보기', size: 'sm', icon: 'file', action: 'contract' }) },
        ], 3),
      }));
      parts.push(ui.panel({ title: '수수료', tip: ['수수료율은 전자결제 계약서에 적힌 값이 기준이에요', '결제수단마다 PG사를 따로 붙여요', ...FEE_TIP], actions: feeActions(s), body: feeRows(s, S.edit === 'fee') }));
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
      if (s.payTiming === '먼저 결제') parts.push(ui.panel({ title: '결제 수수료', tip: FEE_TIP, actions: feeActions(s), body: feeRows(s, S.edit === 'fee') }));
    }
    if (s.contract && t === '수수료형') {
      const c = s.contract;
      parts.push(ui.panel({ title: '계약 기록', body: ui.kv([{ label: '시작일', value: fmt.date(c.start), num: true }, { label: '종료일', value: fmt.date(c.end), num: true }, { label: '사유', value: c.reason }, { label: '승인자', value: c.approver }], 4) }));
    }
    return html`<div class="stack">${parts}</div>`;
  }

  /* ---------- 청구 이력 ---------- */
  function billingTab(s, ctx) {
    const rows = App.viewRows(ctx, s.bills);
    return html`<div class="table-card" style="flex:none">${html`<div class="table-scroll" data-keep-scroll="bills">${ui.table({
      rows, label: '청구 이력',
      empty: ui.empty({ text: s.conv ? `아직 청구한 내역이 없어요. ${fmt.date(s.conv.firstPay)}에 첫 청구가 생겨요` : s.billingType === '구독형' ? '아직 청구한 내역이 없어요. 설치 후 무료 기간이 끝나면 첫 청구가 생겨요' : '이 매장은 월 이용료를 청구하지 않아요' }),
      columns: [
        { key: 'date', label: '결제일자', width: 112, tnum: true, render: (b) => fmt.date(b.date) },
        { key: 'service', label: '서비스', width: 96 },
        { key: 'item', label: '항목', width: 200 },
        { key: 'amount', label: '금액', width: 120, num: true, render: (b) => fmt.won(b.amount) },
        { key: 'method', label: '결제수단', width: 176 },
        { key: 'status', label: '상태', width: 104, render: (b) => ui.badge(b.status) },
        { key: 'act', label: '', width: 96, render: (b) => (b.status === '결제 실패' ? ui.button({ label: '재결제', size: 'sm', variant: 'primary', action: 'repay' }) : '') },
      ],
    })}</div>`}<div class="table-foot"><div>총 <b class="tnum">${rows.length}</b>건</div><div>누적 청구액 <b class="tnum">${fmt.won(App.cumBilled(s))}</b></div></div></div>`;
  }

  /* ---------- 매장 이력: 지우지 않는다 ---------- */
  function historyTab(s, ctx) {
    const all = App.viewRows(ctx, s.logs);
    const counts = Object.fromEntries(LOG_KINDS.map((k) => [k, k === '전체' ? all.length : all.filter((l) => l.kind === k).length]));
    const rows = S.logKind === '전체' ? all : all.filter((l) => l.kind === S.logKind);
    const editor = S.logNew
      ? html`<div class="inline-edit" style="margin-top:0;padding-top:0;border-top:0;margin-bottom:var(--sp-16)"><div class="inline-edit-head"><h3>기록 추가</h3><div class="btn-group">${ui.button({ label: '취소', action: 'logCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'logSave' })}</div></div><div class="inline-fields">
          ${ui.field({ label: '구분', forId: 'log-kind', control: ui.select({ id: 'log-kind', value: S.logNew.kind, w: 's', on: 'logNew', options: MANUAL_KINDS }) })}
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
        empty: ui.empty({ text: '이 구분의 기록이 없어요. 다른 구분을 고르거나 기록을 추가해 주세요' }),
        columns: [
          { key: 'at', label: '일시', width: 152, tnum: true, render: (l) => fmt.dt(l.at) },
          { key: 'kind', label: '구분', width: 112, render: (l) => ui.badge(l.kind) },
          { key: 'text', label: '내용', width: 480, render: textCell },
          { key: 'by', label: '남긴 사람', width: 112 },
          { key: 'act', label: '', width: 80, render: (l) => (MANUAL_KINDS.includes(l.kind) && !S.logEdit ? ui.button({ label: '수정', size: 'sm', variant: 'ghost', action: 'logEdit', value: l.id }) : '') },
        ],
        rowClass: () => 'wrap-row',
      })}</div>`,
    });
  }

  function notFound() {
    return html`<div class="page">${ui.pageHead({ back: { href: '#/stores', label: '매장 목록' }, title: '매장 상세' })}<div class="panel state-panel">${ui.empty({ text: '이 주소의 매장은 매장 목록에 없어요. 매장식별코드를 다시 확인해 주세요', action: ui.button({ label: '매장 목록 보기', href: '#/stores' }) })}</div></div>`;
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
        badges: html`${ui.badge(s.bizStatus)}${s.serviceStatus !== '이용 중' ? ui.badge(s.serviceStatus) : ''}${expired ? ui.badge('계약 만료', 'warn') : ''}`,
        actions: html`
          ${ui.button({ label: '사장님사이트 보기', icon: 'external', variant: 'primary', action: 'ownerSite' })}
          ${ui.button({ label: '비밀번호 초기화', action: 'resetPw' })}
          ${ui.button({ label: '해지 접수', variant: 'danger-line', action: 'cancelSvc', disabled: !cancelable, title: cancelable ? null : s.payStatus === '결제 실패' ? '결제 실패 매장은 새 주문을 받지 않고 있어요. 재결제하면 다시 주문을 받아요' : s.serviceStatus === '해지 예약' ? '이미 해지를 접수했어요' : s.serviceStatus === '해지' ? '해지한 매장이에요' : s.billingType === '구독형' ? '설치 후 결제가 시작된 매장만 해지를 접수해요' : '계약 종료일이 지난 매장이에요' })}`,
      });
      const summary = html`<div class="summary">${[
        ['매장식별코드', s.code], ['사업자등록번호', s.bizNo], ['과금 유형', s.billingType], ['설치일', fmt.date(s.installDate)],
        ['누적 청구액', fmt.won(App.cumBilled(s))], ['최종 결제', last ? `${fmt.date(last.date)} ${fmt.won(last.amount)}` : '-'],
      ].map(([k, v]) => html`<div class="summary-item"><span class="summary-label">${k}</span><span class="summary-value" title="${v}">${v}</span></div>`)}</div>`;
      const alert = s.payStatus === '결제 실패' && tab !== 'fee'
        ? html`<div class="alert-line">${ui.msg(`${fmt.date(s.failedOn)} 이용료가 결제되지 않아 새 주문을 받지 않고 있어요`, 'bad')}${ui.button({ label: '재결제', size: 'sm', variant: 'primary', action: 'repay' })}</div>`
        : expired ? html`<div class="alert-line">${ui.msg(`${fmt.date(s.contract.end)}에 계약이 끝나 새 주문을 받지 않고 있어요`, 'warn')}</div>` : '';
      const body = { info: infoTab, stages: stagesTab, fee: feeTab, billing: billingTab, history: historyTab }[tab](s, ctx);
      return html`<div class="page">${head}${summary}${alert}${ui.tabs(TABS.map(([k, l]) => ({ key: k, label: l, href: `#/stores/${s.code}/${k}` })), tab)}${body}</div>`;
    },
    actions: {
      edit: (el, key) => {
        const s = store();
        if (key === 'org') {
          const orig = { brandId: s.brandId, billingType: s.billingType, cls: s.cls, payTiming: s.payTiming || '', attr: attrKey(s), manageOrg: s.manageOrg };
          startEdit('org', { companyId: App.brand(s.brandId).companyId, brandId: s.brandId, opForm: s.opForm, ...orig, orig, from: App.TODAY, reason: '', plan: D.plans[0].name, end: '', prepaid: '' });
        }
        if (key === 'basic') startEdit('basic', { bizNo: s.bizNo, bizReason: '', name: s.name, signName: s.signName, owner: s.owner, phone: s.phone, contactHours: s.contactHours, address: s.address, pos: s.pos, taxEmail: s.taxEmail || '' });
        if (key === 'fee') {
          const f = App.feeOf(s);
          startEdit('fee', {});
          S.feeDraft = { policyId: f.policy.id, from: App.TODAY, reason: '', rows: Object.fromEntries(f.rows.map((x) => [x.key, { pg: x.on ? x.pg : '', soft: x.on ? String(x.soft) : '' }])) };
        }
        App.render();
      },
      cancel: () => { resetEdit(); App.render(); },
      draft: (el, v) => {
        const k = el.id.slice(3);
        S.draft[k] = v;
        if (k === 'companyId' && App.brand(S.draft.brandId).companyId !== v) S.draft.brandId = '';
        if (k === 'opForm') S.draft.payTiming = v === '비주문형' ? '' : v === '먹고가기' ? S.draft.payTiming || '나중에 결제' : '먼저 결제';
        if (k === 'brandId' && S.draft.attr.startsWith('brand:') && S.draft.attr !== 'brand:' + v) S.draft.attr = 'direct';
        delete S.errors[k];
        App.dirty = true;
        App.render();
        const s = store();
        if ((k === 'payTiming' || k === 'opForm') && S.draft.payTiming === '먼저 결제' && S.draft.orig.payTiming !== '먼저 결제' && s.stages[5] !== 'done' && !S.draft.csShown) { S.draft.csShown = true; App.csGuide(); }
      },
      draftCls: (el, v) => { S.draft.cls = v; App.dirty = true; App.render(); },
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
        if (k === 'policyId') d.rows = Object.fromEntries(D.payMethods.map((m) => { const b = App.policy(v).rows[m.key]; return [m.key, { pg: b ? b.pg : '', soft: b ? String(b.soft) : '' }]; }));
        delete S.errors['fd' + k[0].toUpperCase() + k.slice(1)];
        App.dirty = true; App.render();
      },
      feeRow: (el, v) => {
        const m = el.id.slice(3);
        const x = S.feeDraft.rows[m];
        if (el.id.startsWith('fp-')) { x.pg = v; if (v && x.soft === '') { const b = App.policy(S.feeDraft.policyId).rows[m]; x.soft = b ? String(b.soft) : '0.3'; } } else x.soft = v;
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
        if (key === 'org') {
          if (!d.brandId) S.errors.brandId = '소속 브랜드를 골라 주세요';
          /* 직접 등록한 매장은 운영 형태/결제 시점/요금제를 처음 정할 때 계약 변경으로 보지 않는다 (2026-12-08 결정) */
          const first = !s.opForm;
          const cKeys = CONTRACT_KEYS.filter((k) => d[k] !== d.orig[k] && !(first && k === 'payTiming'));
          if (cKeys.length) {
            if (!d.from || d.from < App.TODAY) S.errors.from = '오늘 이후 날짜로 골라 주세요';
            if (!d.reason.trim()) S.errors.reason = '바꾸는 사유를 넣어 주세요';
            if (d.billingType !== '구독형' && d.billingType !== s.billingType && (!d.end || d.end <= d.from)) S.errors.end = '적용 시작일보다 뒤 날짜로 골라 주세요';
            if (App.prepaidErr(d.prepaid)) S.errors.prepaid = App.prepaidErr(d.prepaid);
          }
          if (Object.keys(S.errors).length) return App.render();
          if (cKeys.length && !(await App.confirmOverwrite(s.pendingChange))) return;
          if (cKeys.length) {
            const text = cKeys.map((k) => `${josa(CONTRACT_LABEL[k], '을', '를')} ${valueText(k, d.orig[k])}에서 ${roOf(valueText(k, d[k]))}`).join(', ');
            if (d.from === App.TODAY) {
              s.pendingChange = null;
              applyContract(s, d);
              App.addLog(s, '수정', `${text} 바꿨어요. 사유: ${d.reason.trim()}`);
            } else {
              s.pendingChange = { from: d.from, text, reason: d.reason.trim(), draft: { ...d } };
              App.addLog(s, '수정', `${fmt.date(d.from)}부터 ${text} 바꾸도록 예약했어요. 사유: ${d.reason.trim()}`);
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
            /* 비주문형은 전자결제 계약과 첫 주문 확인이 해당 없음이다 */
            [5, 7].forEach((k) => { if (s.opForm === '비주문형') s.stages[k] = 'na'; else if (s.stages[k] === 'na') s.stages[k] = 'wait'; });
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
          if (Object.keys(S.errors).length) return App.render();
          const LABEL = { name: '매장명', owner: '대표자', phone: '연락처', contactHours: '연락 가능 시간', pos: 'POS 연동', taxEmail: '세금계산서 이메일' };
          const changed = Object.keys(LABEL).filter((k) => d[k] !== (s[k] ?? ''));
          changed.forEach((k) => { s[k] = d[k]; });
          if (changed.length) App.addLog(s, '수정', josa(changed.map((k) => LABEL[k]).join(', '), '을', '를') + ' 고쳤어요');
          if (bizChanged) {
            App.addLog(s, '수정', `사업자등록번호를 ${s.bizNo}에서 ${roOf(d.bizNo)} 고쳤어요. 다음 매출구간 대조부터 새 번호로 맞춰요. 사유: ${d.bizReason.trim()}`);
            s.bizNo = d.bizNo;
          }
        }
        if (key === 'fee') {
          const d = S.feeDraft;
          const policy = App.policy(d.policyId);
          D.payMethods.forEach((m) => { const x = d.rows[m.key]; const n = Number(x.soft); if (x.pg && (x.soft === '' || isNaN(n) || n < 0 || n > 10)) S.errors['fs-' + m.key] = true; });
          if (!d.from || d.from < App.TODAY) S.errors.fdFrom = '오늘 이후 날짜로 골라 주세요';
          if (!d.reason.trim()) S.errors.fdReason = '바꾸는 사유를 넣어 주세요';
          if (Object.keys(S.errors).length) { if (Object.keys(S.errors).some((k) => k.startsWith('fs-'))) App.toast('소프트페이 매출은 0에서 10 사이 숫자로 넣어 주세요', 'bad'); return App.render(); }
          if (!(await App.confirmOverwrite(s.feePending))) return;
          const overrides = {};
          D.payMethods.forEach((m) => {
            const b = policy.rows[m.key];
            const x = d.rows[m.key];
            if (!x.pg) { if (b) overrides[m.key] = { off: true }; return; }
            const o = {};
            if (!b || b.pg !== x.pg) o.pg = x.pg;
            if (!b || b.soft !== Number(x.soft)) o.soft = Number(x.soft);
            if (Object.keys(o).length) overrides[m.key] = o;
          });
          const f = App.feeOf(s);
          const policyChanged = (f.source === '매장' || f.source === '기본') && d.policyId !== f.policy.id;
          const n = Object.keys(overrides).length;
          const pol = policyChanged ? `매장 정책을 ${roOf(policy.name)} ` : '';
          const [now, later] = n ? [`${pol ? pol.trim().replace(/ $/, '') + ' 바꾸고 ' : ''}결제수단 ${n}개를 직접 수정했어요`, `${pol ? pol + '바꾸고 ' : ''}결제수단 ${n}개를 직접 수정하도록 예약했어요`]
            : pol ? [`${pol}바꿨어요`, `${pol}바꾸도록 예약했어요`] : ['직접 수정을 모두 풀었어요', '직접 수정을 모두 풀도록 예약했어요'];
          const change = { policyId: policyChanged ? (d.policyId === 'p0' ? null : d.policyId) : s.policyId, overrides, log: n ? { from: d.from, reason: d.reason.trim(), by: App.me().name } : null };
          if (d.from === App.TODAY) {
            s.policyId = change.policyId; s.overrides = overrides; s.overrideLog = change.log; s.feePending = null;
            App.addLog(s, '수정', `${now}. 사유: ${d.reason.trim()}`);
          } else {
            s.feePending = { ...change, from: d.from, reason: d.reason.trim() };
            App.addLog(s, '수정', `${fmt.date(d.from)} 결제분부터 ${later}. 사유: ${d.reason.trim()}`);
          }
        }
        resetEdit();
        App.toast('저장했어요');
        App.render();
      },
      install: async () => {
        const s = store();
        const ok = await App.modal({ title: '설치 완료로 처리할까요?', body: `오늘(${fmt.date(App.TODAY)})을 설치일로 두고 ${App.freeDaysOf(store()).label} 무료 기간을 시작해요`, ok: '설치 완료 처리', irreversible: true });
        if (!ok) return;
        s.installDate = App.TODAY;
        s.stages[6] = 'done';
        if (s.billingType === '구독형') { s.payStatus = '무료 기간'; s.freeEnd = App.freeEndOf(s, App.TODAY); s.nextPay = s.freeEnd; }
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
        App.addLog(s, '연락 기록', `설치 및 사용 교육 일정을 ${fmt.date(v.date)} ${v.time}으로 잡았어요`);
        S.visit = null; App.toast('일정을 잡고 사장님사이트 홈에 보여 줬어요'); App.render();
      },
      training: () => { const s = store(); s.training = App.TODAY; App.addLog(s, '연락 기록', '사용 교육을 마쳤어요'); App.toast('사용 교육 완료로 기록했어요'); App.render(); },
      repay: () => {
        const s = store();
        const failed = s.bills.find((b) => b.status === '결제 실패');
        if (failed) failed.status = '재결제 완료';
        s.payStatus = '정상';
        s.nextPay = App.addMonths(s.failedOn, 1);
        App.addLog(s, '상태 변경', '재결제해서 새 주문 차단을 풀었어요');
        App.toast('재결제하고 새 주문 차단을 풀었어요');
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
        App.addLog(s, '무료 기간', `무료 기간을 ${before.label}에서 ${after.label}(${after.src})${App.jong(after.src) ? '으로' : '로'} 바꿨어요. 사유: ${S.freeBase.reason.trim()}`);
        S.freeBase = null; App.dirty = false;
        App.toast(`무료 기간을 ${App.ro(after.label)} 바꿨어요`);
        App.render();
      },
      freeOpen: () => { S.free = { days: '', reason: '' }; S.errors = {}; App.render(); },
      freeCancel: () => { S.free = null; S.errors = {}; App.dirty = false; App.render(); },
      free: (el, v) => { S.free[el.id === 'free-days' ? 'days' : 'reason'] = v; delete S.errors[el.id === 'free-days' ? 'days' : 'freeReason']; App.dirty = true; App.render(); },
      freeApply: () => {
        const s = store();
        const n = Number(S.free.days);
        /* 무료 기간 추가: 한 번에 1~90일, 사유 필수. 매장을 고칠 수 있는 역할(관리자, 서비스운영)이 한다 (2026-12-08 결정) */
        if (!Number.isInteger(n) || n < 1 || n > 90) S.errors.days = '1에서 90 사이 숫자로 넣어 주세요';
        if (!S.free.reason.trim()) S.errors.freeReason = '사유를 넣어 주세요';
        if (S.errors.days || S.errors.freeReason) return App.render();
        const before = s.nextPay;
        s.nextPay = App.addDays(s.nextPay, n);
        App.addLog(s, '무료 기간', `${n}일 추가했어요. 다음 결제일을 ${fmt.date(before)}에서 ${roOf(fmt.date(s.nextPay))} 미뤘어요. 사유: ${S.free.reason.trim()}`);
        S.free = null; App.dirty = false;
        App.toast(`다음 결제일을 ${roOf(fmt.date(s.nextPay))} 미뤘어요`);
        App.render();
      },
      pgOpen: () => {
        const k = pgOf(store());
        const base = k || { use: 'NICE', methods: null };
        const su = store().upay;
        S.pg = { ...Object.fromEntries(PG_FIELDS.map((f) => [f.key, k ? k[f.key] || '' : ''])), use: base.use, split: !!base.methods, methods: Object.fromEntries(ALL_METHODS.map((m) => [m, methodPg(base, m) || ''])), reason: '', up: su ? { ...su } : { groupId: '', pg: 'KICC', key: '', name: '', no: '', account: '' } };
        S.errors = {}; App.render();
      },
      pgCancel: () => { S.pg = null; S.errors = {}; App.dirty = false; App.render(); },
      pg: (el, v) => { S.pg[el.id.slice(3)] = v; delete S.errors[el.id]; App.dirty = true; },
      pgUse: (el, v) => { S.pg.use = v; S.pg.methods = Object.fromEntries(ALL_METHODS.map((m) => [m, PG_METHODS[v].includes(m) ? v : ''])); S.errors = {}; App.dirty = true; App.render(); },
      pgMode: (el, v) => {
        const d = S.pg; d.split = v === 'split';
        if (!d.split) d.methods = Object.fromEntries(ALL_METHODS.map((m) => [m, PG_METHODS[d.use].includes(m) ? d.use : '']));
        S.errors = {}; App.dirty = true; App.render();
      },
      pgUpGroup: (el, v) => {
        const up = S.pg.up;
        up.groupId = v;
        const peers = v ? App.upayPeers(store(), v) : [];
        if (peers.length) ['pg', 'key', 'name', 'no', 'account'].forEach((f) => { up[f] = peers[0].upay[f]; });
        delete S.errors['pu-diff']; App.dirty = true; App.render();
      },
      pgUpPg: (el, v) => { S.pg.up.pg = v; delete S.errors['pu-diff']; App.dirty = true; App.render(); },
      pgUp: (el, v) => { S.pg.up[el.id.slice(3)] = v; delete S.errors[el.id]; delete S.errors['pu-diff']; App.dirty = true; },
      pgMethod: (el, v) => { S.pg.methods[el.id.slice(4)] = v; S.errors = {}; App.dirty = true; App.render(); },
      pgSave: async () => {
        const s = store();
        const k = pgOf(s);
        const d = S.pg;
        S.errors = {};
        /* 붙여 넣을 때 섞인 띄어쓰기 및 줄바꿈은 오류로 막지 않고 빼고 저장한다 */
        const next = Object.fromEntries(PG_FIELDS.map((f) => [f.key, String(d[f.key] || '').replace(/\s+/g, '')]));
        const methods = d.split ? { ...d.methods } : null;
        const map = Object.fromEntries(ALL_METHODS.map((m) => [m, d.split ? d.methods[m] || null : (PG_METHODS[d.use].includes(m) ? d.use : null)]));
        const used = [...new Set(Object.values(map).filter(Boolean))];
        if (!used.length) S.errors['pg-methods'] = '결제를 받을 결제수단을 하나 이상 골라 주세요';
        used.forEach((pg) => { const f = PG_USE.find((x) => x.pg === pg); if (!next[f.key]) S.errors['pg-' + f.key] = `${pg}로 받는 결제수단이 있어 ${f.label}를 넣어야 해요`; });
        const oldMap = k ? Object.fromEntries(ALL_METHODS.map((m) => [m, methodPg(k, m)])) : null;
        const moved = k ? ALL_METHODS.filter((m) => map[m] !== oldMap[m]) : [];
        const keyChanged = k ? PG_FIELDS.filter((f) => next[f.key] !== (k[f.key] || '')) : [];
        /* 통합결제 키: 그룹관을 고르면 모든 칸을 채워야 하고, 같은 그룹관 매장과 값이 같아야 한다 */
        const u = d.up;
        const upNext = u.groupId ? { groupId: u.groupId, pg: u.pg, key: String(u.key || '').replace(/\s+/g, ''), name: String(u.name || '').trim(), no: String(u.no || '').trim(), account: String(u.account || '').trim() } : null;
        if (upNext) {
          if (!upNext.key) S.errors['pu-key'] = `${upNext.pg} 통합결제 PG Key를 넣어 주세요`;
          if (!upNext.name) S.errors['pu-name'] = '정산 대상 사업자명을 넣어 주세요';
          if (!/^\d{3}-\d{2}-\d{5}$/.test(upNext.no)) S.errors['pu-no'] = '사업자등록번호를 000-00-00000 모양으로 넣어 주세요';
          if (!upNext.account) S.errors['pu-account'] = '정산 계좌를 넣어 주세요';
          const peer = App.upayPeers(s, upNext.groupId)[0];
          if (peer && App.upayDiff(upNext, peer.upay).length) S.errors['pu-diff'] = `이 그룹관의 다른 매장(${peer.name})과 값이 달라요. 같은 값으로 넣어 주세요`;
        }
        const oldUp = s.upay ? { groupId: s.upay.groupId, ...Object.fromEntries(['pg', 'key', 'name', 'no', 'account'].map((f) => [f, s.upay[f]])) } : null;
        const upChanged = JSON.stringify(oldUp) !== JSON.stringify(upNext);
        if (k && !moved.length && !keyChanged.length && !upChanged) { S.pg = null; App.dirty = false; return App.render(); }
        if ((k || d.split) && !d.reason.trim()) S.errors['pg-reason'] = '사유를 넣어 주세요';
        if (Object.keys(S.errors).length) return App.render();
        const ok = await App.modal(k
          ? { title: '결제 연동을 고칠까요?', body: moved.length ? `새 주문부터 바뀐 PG사로 결제해요` : '저장한 뒤 들어오는 결제부터 고친 키로 받아요', ok: '저장' }
          : { title: 'PG를 연결할까요?', body: `전자결제 계약 완료로 바뀌고 손님이 주문할 때 ${d.split ? '결제수단마다 고른 PG사' : d.use}로 결제를 받아요`, ok: '연결' });
        if (!ok) return;
        const use = d.split ? used[0] : d.use;
        if (upChanged) s.upay = upNext ? { ...upNext, at: App.TODAY, by: App.me().name } : null;
        const pgKeys = { ...next, use, methods, at: App.TODAY, by: App.me().name };
        const stages = s.stages.slice(); stages[5] = 'done';
        App.syncPatch(s.code, (p) => { Object.assign(p.fields, { pgKeys, stages, payTiming: '먼저 결제' }); });
        if (k) {
          const what = [...keyChanged.map((f) => f.label), ...(upChanged ? ['통합결제 키'] : []), ...moved.map((m) => `${m} PG사(${oldMap[m] || '받지 않음'}에서 ${map[m] || '받지 않음'})`)];
          App.addLog(s, '수정', `${josa(what.join(', '), '을', '를')} 고쳤어요. 사유: ${d.reason.trim()}`);
        } else App.addLog(s, '상태 변경', `PG를 연결해 전자결제 계약을 마쳤어요. ${App.pgSummary(pgKeys)}로 결제를 받아요${d.split ? `. 사유: ${d.reason.trim()}` : ''}`);
        S.pg = null; App.dirty = false;
        App.toast(k ? '결제 연동을 고쳤어요' : '전자결제 계약을 완료했어요');
        App.render();
      },
      contract: () => App.toast('프로토타입에는 계약서 파일이 없어요', 'info'),
      /* 사장님사이트(owner.html)를 새 탭으로 연다. 가입 화면에서 만든 매장은 그 가입으로, 나머지는 매장 정보를 넘겨 연다 */
      /* 간판명, 주소처럼 매장이 운영하는 정보는 사장님사이트 매장 정보에서 고친다 (기준서 0. 정보별 수정 위치) */
      ownerStore: () => { window.open(`owner.html?code=${encodeURIComponent(store().code)}#/store`, '_blank', 'noopener'); },
      ownerSite: () => {
        /* 사장님사이트도 같은 매장 데이터를 읽어 매장식별코드만 넘긴다 */
        window.open(`owner.html?code=${encodeURIComponent(store().code)}#/home`, '_blank', 'noopener');
      },
      resetPw: async () => {
        const ok = await App.modal({ title: '비밀번호를 초기화할까요?', body: '지금 비밀번호로는 사장님이 로그인할 수 없게 돼요', ok: '초기화', danger: true });
        if (!ok) return;
        App.addLog(store(), '상태 변경', '사장님사이트 비밀번호를 초기화했어요');
        App.toast('비밀번호를 초기화했어요');
        App.render();
      },
      cancelSvc: async () => {
        const s = store();
        const end = cancelEnd(s);
        const ok = await App.modal({ title: '해지를 접수할까요?', body: s.billingType === '구독형' ? `이미 결제한 기간 끝인 ${fmt.date(end)}까지 쓰고 종료해요` : `계약 종료일인 ${fmt.date(end)}까지 쓰고 종료해요`, ok: '해지 접수', danger: true });
        if (!ok) return;
        s.serviceStatus = '해지 예약';
        s.cancelAt = end;
        App.addLog(s, '상태 변경', `해지를 접수했어요. ${fmt.date(end)}에 종료해요`);
        App.toast('해지를 접수했어요');
        App.render();
      },
      logKind: (el, v) => { S.logKind = v; App.render(); },
      logOpen: () => { S.logNew = { kind: '상담', text: '' }; App.render(); },
      logCancel: () => { S.logNew = null; delete S.errors.logText; App.dirty = false; App.render(); },
      logNew: (el, v) => { S.logNew[el.id === 'log-kind' ? 'kind' : 'text'] = v; delete S.errors.logText; App.dirty = true; if (el.id === 'log-kind') App.render(); },
      logSave: () => {
        if (!S.logNew.text.trim()) { S.errors.logText = '내용을 넣어 주세요'; return App.render(); }
        App.addLog(store(), S.logNew.kind, S.logNew.text.trim());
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
