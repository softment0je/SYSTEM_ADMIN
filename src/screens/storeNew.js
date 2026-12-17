/* 매장 직접 등록 (2026-12-08 결정)
   가입 신청 없이 관리자사이트에서 매장을 바로 만든다
   등록 때는 매장 정보, 소속, 매장 분류, 과금 유형만 받는다. 운영 형태, 결제 시점, 요금제는 등록한 뒤 매장 상세에서 정한다 (2026-12-08 결정)
   QR카드는 관리자가 매장에 배정하고, 테이블 연결은 사장님사이트에서 한다
   브랜드(B2B) 소속 매장은 브랜드에게 받은 정보로 여러 매장을 한 번에 등록한다. 계정은 매장마다 이용 계약을 마친 뒤 열린다 (2026-12-16 결정) */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;
  const S = { d: null, errors: {}, from: null, mode: 'one', m: null };
  const COLS = ['매장명', '사업자등록번호', '대표자', '휴대폰', '세금계산서 이메일'];
  const blankMany = () => ({ brandId: '', cls: '매장용', salesAttr: 'direct', policy: '', policyErr: '', text: '', rows: [], error: '' });
  const blank = () => ({
    name: '', tradeName: '', bizNo: '', owner: '', phone: '', tel: '', operator: '', opPhone: '', loginId: '', taxEmail: '',
    companyId: 'c0', brandId: 'b0', manageOrg: '서비스운영팀', salesAttr: 'direct',
    cls: '매장용', billingType: '구독형', policy: '',
    start: App.TODAY, end: '', reason: '', prepaid: '',
  });
  const row = (label, control, error, tip, forId) => ui.formRow({ label, control, error, tip, forId });
  const attrObj = (a) => { if (!a || a === 'direct') return { type: 'direct' }; const [type, id] = a.split(':'); return { type, id }; };

  function form() {
    const d = S.d;
    const e = S.errors;
    const type = d.billingType;
    /* 소속은 브랜드 하나만 고른다. 기업은 브랜드에 따라온다 (2026-12-15 결정 85) */
    const brands = D.brands;
    const attrOpts = [
      { value: 'direct', label: '소프트먼트 직영' },
      ...D.agencies.filter((x) => x.status === '활성').map((x) => ({ value: 'agency:' + x.id, label: `${x.name} (${x.grade})` })),
      ...(d.brandId && d.brandId !== 'b0' ? [{ value: 'brand:' + d.brandId, label: `${App.brand(d.brandId).name} (브랜드)` }] : []),
    ];
    const info = ui.panel({
      title: '매장 정보',
      body: html`<div class="form-grid">
        ${row('매장명', ui.input({ id: 'sn-name', value: d.name, w: 'l', max: 30, on: 'snF', bad: !!e.name }), e.name, null, 'sn-name')}
        ${row('사업자등록번호', ui.input({ id: 'sn-bizNo', value: d.bizNo, w: 'm', max: 12, on: 'snF', bad: !!e.bizNo }), e.bizNo, null, 'sn-bizNo')}
        ${App.sameBizMsg(App.sameBiz(d.bizNo), '종사업장이나 샵인샵이면 그대로 등록하고, 같은 매장을 두 번 넣는 중이면 기존 매장을 써 주세요')}
        ${row('상호명', ui.input({ id: 'sn-tradeName', value: d.tradeName, w: 'l', max: 30, on: 'snF' }), null, ['사업자등록증에 적힌 상호예요', '비워 두면 매장명과 같게 넣어요'], 'sn-tradeName')}
        ${row('대표자', ui.input({ id: 'sn-owner', value: d.owner, w: 'm', max: 20, on: 'snF', bad: !!e.owner }), e.owner, null, 'sn-owner')}
        ${row('휴대폰', ui.input({ id: 'sn-phone', value: d.phone, w: 'm', max: 13, on: 'snF', bad: !!e.phone }), e.phone, null, 'sn-phone')}
        ${row('일반전화', ui.input({ id: 'sn-tel', value: d.tel, w: 'm', max: 13, on: 'snF', bad: !!e.tel }), e.tel, null, 'sn-tel')}
        ${row('실운영자', ui.input({ id: 'sn-operator', value: d.operator, w: 'm', max: 20, on: 'snF' }), null, ['대표자와 실제로 매장을 운영하는 분이 다를 때 넣어요'], 'sn-operator')}
        ${row('실운영자 휴대폰', ui.input({ id: 'sn-opPhone', value: d.opPhone, w: 'm', max: 13, on: 'snF', bad: !!e.opPhone }), e.opPhone, null, 'sn-opPhone')}
        ${row('사장님 아이디', ui.input({ id: 'sn-loginId', value: d.loginId, w: 'm', max: 20, on: 'snF', bad: !!e.loginId }), e.loginId, ['비워 두면 매장식별코드로 만들어요', '첫 로그인 때 비밀번호를 바꾸셔야 해요'], 'sn-loginId')}
        ${row('세금계산서 이메일', ui.input({ id: 'sn-taxEmail', value: d.taxEmail, w: 'l', max: 60, on: 'snF', bad: !!e.taxEmail }), e.taxEmail, null, 'sn-taxEmail')}
      </div>`,
    });
    const org = ui.panel({
      title: '소속 및 유형 지정',
      tip: ['운영 형태, 결제 시점, 요금제는 등록한 뒤 매장 상세에서 정해요', '매장 분류 및 과금 유형도 매장 상세에서 언제든 바꿀 수 있어요'],
      body: html`<div class="form-grid">
        ${row('소속 브랜드', ui.select({ id: 'sn-brandId', value: d.brandId, on: 'snF', placeholder: '브랜드 선택', bad: !!e.brandId, options: brands.map((b) => ({ value: b.id, label: `${b.name} (${App.company(b.companyId).name})` })) }), e.brandId, ['어느 브랜드에도 속하지 않으면 QR오더로 둬요', '기업은 고른 브랜드에 따라와요'], 'sn-brandId')}
        ${row('기업', html`<span>${d.brandId ? App.company(App.brand(d.brandId).companyId).name : '-'}</span>`)}
        ${row('관리 소속', ui.select({ id: 'sn-manageOrg', value: d.manageOrg, on: 'snF', options: ['서비스운영팀', ...D.agencies.filter((x) => x.status === '활성').map((x) => x.name)] }), null, ['매장을 관리하는 조직이에요'], 'sn-manageOrg')}
        ${row('영업 귀속', ui.select({ id: 'sn-salesAttr', value: d.salesAttr, on: 'snF', options: attrOpts }), null, ['영업 지급 수수료를 받는 대상이에요'], 'sn-salesAttr')}
        ${row('매장 분류', ui.segmented({ items: [{ value: '매장용', label: '매장용' }, { value: '행사용', label: '행사용' }], value: d.cls, action: 'snCls', label: '매장 분류' }))}
        ${row('과금 유형', ui.select({ id: 'sn-billingType', value: type, w: 's', on: 'snF', options: ['구독형', '단기 계약', '무상', '수수료형'] }), null, null, 'sn-billingType')}
        ${row('수수료 정책', ui.select({ id: 'sn-policy', value: d.policy, w: 'l', on: 'snF', placeholder: '수수료 정책 고르기', bad: !!e.policy, options: App.policyChoices({ brandId: d.brandId, salesAttr: attrObj(d.salesAttr) }) }), e.policy, App.policyTip(), 'sn-policy')}
      </div>
      ${type !== '구독형' ? html`<div class="inline-edit"><div class="inline-edit-head"><h3>계약 기록</h3></div>
        ${row('사용 기간', html`<div class="range">${ui.input({ id: 'sn-start', type: 'date', value: d.start, w: 's', on: 'snF', label: '시작일', bad: !!e.start })}<span class="range-sep">~</span>${ui.input({ id: 'sn-end', type: 'date', value: d.end, w: 's', on: 'snF', label: '종료일', bad: !!e.start })}</div>`, e.start)}
        ${type === '단기 계약' ? row('선납 금액', ui.input({ id: 'sn-prepaid', value: d.prepaid, w: 's', max: 12, placeholder: '0', on: 'snF', bad: !!e.prepaid }), e.prepaid, ['비워 두거나 0을 넣을 수 있어요'], 'sn-prepaid') : ''}
        ${row('사유', ui.input({ id: 'sn-reason', value: d.reason, w: 'l', max: 40, on: 'snF', bad: !!e.reason }), e.reason, null, 'sn-reason')}
        ${row('승인자', html`<span>${App.me().name}</span>`, null, ['등록하는 사람이 자동으로 들어가요'])}
      </div>` : ''}`,
    });
    return html`${info}${org}`;
  }


  /* 한 매장 등록과 여러 매장 등록이 같은 값으로 매장을 만든다 */
  function makeStore(d, code, biz) {
    const [attrType, attrId] = d.salesAttr.split(':');
    const sub = d.billingType === '구독형';
    const stages = Array(8).fill('wait');
    stages[0] = 'done';
    if (!sub) stages[4] = 'na';
    return {
      code, name: d.name.trim(), signName: d.name.trim(), bizNo: `${biz.slice(0, 3)}-${biz.slice(3, 5)}-${biz.slice(5)}`, brandId: d.brandId, groupIds: [], cls: d.cls, billingType: d.billingType,
      login: App.brandLoginOf(App.brand(d.brandId)) || undefined, opForm: null, payTiming: null, stages, direct: true, loginId: d.loginId.trim() || code.toLowerCase(), pwTemp: true, tradeName: d.tradeName.trim() || d.name.trim(), tel: d.tel.trim(), operator: d.operator.trim(), opPhone: d.opPhone.trim(),
      installDate: null, bizStatus: '영업중', payStatus: '-', plan: null, payMethod: sub ? '결제수단 등록 전' : null,
      tier: '일반', policyId: App.policyIdOf(d.policy), overrides: {}, feePending: null,
      salesAttr: attrType === 'direct' ? { type: 'direct' } : { type: attrType, id: attrId }, manageOrg: d.manageOrg,
      owner: d.owner.trim(), phone: d.phone.trim(), taxEmail: d.taxEmail.trim(), contactHours: '-', address: '-', pos: '사용 안 함',
      agree: { sentAt: null, signedAt: null }, createdAt: App.TODAY, training: null, qrShip: null, serviceStatus: '이용 중', bills: [], logs: [],
      contract: sub ? undefined : { start: d.start, end: d.end, reason: d.reason.trim(), approver: App.me().name, prepaid: d.billingType === '단기 계약' ? App.prepaidVal(d.prepaid) : null },
    };
  }

  const phoneOk = (v) => /^01\d-\d{3,4}-\d{4}$/.test(v);
  const mailOk = (v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v);
  /* 붙여 넣은 내용을 줄마다 나누고 줄마다 확인한다. 엑셀에서 복사하면 칸이 탭으로 나뉜다 */
  function parseMany() {
    const m = S.m;
    const lines = m.text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).filter((l) => !l.startsWith('매장명'));
    const seen = new Set();
    m.rows = lines.map((l, idx) => {
      const c = (l.includes('\t') ? l.split('\t') : l.split(',')).map((x) => x.trim());
      const [name = '', bizRaw = '', owner = '', phone = '', taxEmail = ''] = c;
      const biz = bizRaw.replace(/\D/g, '');
      const errs = [];
      if (!name) errs.push('매장명 없음');
      if (biz.length !== 10) errs.push('사업자등록번호 10자리 아님');
      if (!owner) errs.push('대표자 없음');
      if (!phoneOk(phone)) errs.push('휴대폰 형식 다름');
      if (!mailOk(taxEmail)) errs.push('이메일 형식 다름');
      const warn = biz.length === 10 && (seen.has(biz) || App.sameBiz(bizRaw).length) ? '같은 사업자 매장 있음' : '';
      if (biz.length === 10) seen.add(biz);
      return { id: idx + 1, name, bizNo: bizRaw, biz, owner, phone, taxEmail, errs, warn };
    });
  }

  function many() {
    const m = S.m;
    const brands = D.brands.filter((b) => b.id !== 'b0');
    const attrOpts = [
      { value: 'direct', label: '소프트먼트 직영' },
      ...D.agencies.filter((x) => x.status === '활성').map((x) => ({ value: 'agency:' + x.id, label: `${x.name} (${x.grade})` })),
      ...(m.brandId ? [{ value: 'brand:' + m.brandId, label: `${App.brand(m.brandId).name} (브랜드)` }] : []),
    ];
    const okN = m.rows.filter((r) => !r.errs.length).length;
    const badN = m.rows.length - okN;
    const org = ui.panel({
      title: '소속 및 유형 지정',
      tip: ['한 번에 등록하는 매장은 모두 같은 브랜드에 들어가요', '운영 형태, 결제 시점, 요금제, 과금 유형은 등록한 뒤 매장 상세에서 정해요'],
      body: html`<div class="form-grid">
        ${row('소속 브랜드', ui.select({ id: 'sm-brandId', value: m.brandId, on: 'smF', placeholder: '브랜드 선택', bad: !!m.error && !m.brandId, options: brands.map((b) => ({ value: b.id, label: `${b.name} (${App.company(b.companyId).name})` })) }), !m.brandId && m.error ? m.error : null, ['브랜드에게 받은 정보로 등록하는 B2B 매장이에요'], 'sm-brandId')}
        ${row('기업', html`<span>${m.brandId ? App.company(App.brand(m.brandId).companyId).name : '-'}</span>`)}
        ${row('영업 귀속', ui.select({ id: 'sm-salesAttr', value: m.salesAttr, on: 'smF', options: attrOpts }), null, ['영업 지급 수수료를 받는 대상이에요'], 'sm-salesAttr')}
        ${row('매장 분류', ui.segmented({ items: [{ value: '매장용', label: '매장용' }, { value: '행사용', label: '행사용' }], value: m.cls, action: 'smCls', label: '매장 분류' }))}
        ${row('수수료 정책', ui.select({ id: 'sm-policy', value: m.policy, w: 'l', on: 'smF', placeholder: '수수료 정책 고르기', bad: !!m.policyErr, options: App.policyChoices({ brandId: m.brandId, salesAttr: attrObj(m.salesAttr) }) }), m.policyErr, App.policyTip(), 'sm-policy')}
      </div>`,
    });
    const paste = ui.panel({
      title: '매장 정보 붙여 넣기',
      tip: [`엑셀에서 ${COLS.join(', ')} 순서의 칸을 복사해 붙여 넣어요`, '양식의 첫 줄(항목 이름)은 같이 붙여 넣어도 돼요'],
      actions: ui.button({ label: '양식 내려받기', icon: 'download', action: 'smTemplate' }),
      body: html`${ui.field({ label: '매장 정보', forId: 'sm-text', control: ui.textarea({ id: 'sm-text', value: m.text, rows: 6, w: 'xl', on: 'smText', label: '매장 정보' }) })}`,
    });
    const cols = [
      { key: 'name', label: '매장명', width: 180 },
      { key: 'bizNo', label: '사업자등록번호', width: 140, tnum: true },
      { key: 'owner', label: '대표자', width: 100 },
      { key: 'phone', label: '휴대폰', width: 130, tnum: true },
      { key: 'taxEmail', label: '세금계산서 이메일', width: 200 },
      { key: 'check', label: '확인 결과', width: 220, grow: true, sortable: false, render: (r) => (r.errs.length ? ui.badge(r.errs.join(', '), 'bad') : r.warn ? ui.badge(r.warn, 'warn') : ui.badge('등록 가능', 'ok')) },
    ];
    const preview = ui.panel({
      title: '등록할 매장',
      tip: ['확인 결과에 고칠 내용이 있는 매장은 빼고 등록해요', '같은 사업자 매장이 있어도 종사업장이나 샵인샵이면 그대로 등록해요'],
      actions: m.rows.length ? html`<span class="muted">등록 가능 ${fmt.num(okN)}곳${badN ? `, 고칠 매장 ${fmt.num(badN)}곳` : ''}</span>` : '',
      flush: true,
      body: ui.table({ columns: cols, rows: m.rows, rowKey: 'id', label: '등록할 매장', empty: ui.empty({ text: '붙여 넣은 매장 정보가 여기에 보여요' }) }),
    });
    return html`${org}${paste}${preview}`;
  }

  App.screens.storeNew = {
    menu: 'stores',
    title: '매장 등록',
    onEnter() {
      S.d = blank(); S.errors = {}; S.from = null; S.mode = 'one'; S.m = blankMany();
      /* 매장 사장님 상담에서 넘어오면 상담에서 받은 값을 채워 둔다. 등록을 마쳐야 상담 건이 목록에서 빠진다 (2026-12-15 결정) */
      const p = App.storePrefill;
      if (p) { Object.assign(S.d, { name: p.name, owner: p.owner, phone: p.phone }, p.billingType ? { billingType: p.billingType } : {}); S.from = p.from; App.storePrefill = null; }
    },
    render() {
      if (!S.d) S.d = blank();
      if (!S.m) S.m = blankMany();
      const can = App.canEdit('stores');
      return html`<div class="page">
        ${ui.pageHead({
          back: { href: '#/stores', label: '매장 목록' },
          title: '매장 등록',
          tip: ['가입 신청 없이 매장을 바로 만들어요', '사장님 계정은 이용 계약을 마친 뒤에 열려요'],
          actions: html`${ui.button({ label: '취소', href: '#/stores' })}${ui.button({ label: S.mode === 'many' ? '한 번에 등록' : '등록', variant: 'primary', action: S.mode === 'many' ? 'smSave' : 'snSave', disabled: !can, title: can ? null : '편집 권한이 있어야 등록할 수 있어요' })}`,
        })}
        ${S.from ? '' : ui.tabs([{ key: 'one', label: '한 매장씩', action: 'snMode' }, { key: 'many', label: '여러 매장 한 번에', action: 'snMode' }], S.mode)}
        ${S.from ? ui.msg(`상담 신청 ${S.from}에서 넘어왔고 등록하면 상담 신청은 목록에서 빠져요`, 'info') : ''}
        <div class="stack">${S.mode === 'many' ? many() : form()}</div>
      </div>`;
    },
    actions: {
      snF: (el, v) => {
        const k = el.id.slice(3);
        S.d[k] = v;
        if (k === 'brandId' && v) S.d.companyId = App.brand(v).companyId;
        if (k === 'brandId' && S.d.salesAttr.startsWith('brand:')) S.d.salesAttr = 'direct';
        delete S.errors[k];
        App.dirty = true;
        App.render();
      },
      snCls: (el, v) => { S.d.cls = v; App.dirty = true; App.render(); },
      snMode: (el, v) => { S.mode = v; App.render(); },
      smF: (el, v) => {
        const k = el.id.slice(3);
        S.m[k] = v;
        if (k === 'brandId' && S.m.salesAttr.startsWith('brand:')) S.m.salesAttr = 'direct';
        S.m.error = '';
        if (k === 'policy') S.m.policyErr = '';
        App.dirty = true;
        App.render();
      },
      smCls: (el, v) => { S.m.cls = v; App.dirty = true; App.render(); },
      smText: (el, v) => { S.m.text = v; parseMany(); App.dirty = true; App.render(); },
      smTemplate: () => {
        const blob = new Blob(['\ufeff' + COLS.join(',') + '\n'], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = '매장 등록 양식.csv';
        a.click();
        URL.revokeObjectURL(a.href);
        App.toast('양식을 내려받았어요');
      },
      smSave: async () => {
        const m = S.m;
        const ok = m.rows.filter((r) => !r.errs.length);
        if (!m.brandId) { m.error = '소속 브랜드를 골라 주세요'; App.render(); App.toast('소속 브랜드를 골라 주세요', 'bad'); return; }
        if (!m.policy) { m.policyErr = '수수료 정책을 골라 주세요'; App.render(); App.toast('수수료 정책을 골라 주세요', 'bad'); return; }
        if (!ok.length) { App.toast('등록할 수 있는 매장이 없으니 매장 정보를 붙여 넣어 주세요', 'bad'); return; }
        const go = await App.modal({ title: `매장 ${fmt.num(ok.length)}곳을 등록할까요?`, body: `매장마다 매장식별코드를 발급하고 매장 목록에 올려요. 사장님 계정은 매장마다 이용 계약을 마치면 열려요${m.rows.length > ok.length ? `. 고칠 매장 ${fmt.num(m.rows.length - ok.length)}곳은 등록하지 않아요` : ''}`, ok: '한 번에 등록', irreversible: true });
        if (!go) return;
        const brand = App.brand(m.brandId);
        ok.forEach((r) => {
          const code = App.nextStoreCode();
          const d = { ...blank(), name: r.name, owner: r.owner, phone: r.phone, taxEmail: r.taxEmail, brandId: m.brandId, companyId: brand.companyId, cls: m.cls, salesAttr: m.salesAttr, policy: m.policy };
          const s = makeStore(d, code, r.biz);
          D.stores.unshift(s);
          App.addLog(s, '상태 변경', `${brand.name}에게 받은 정보로 관리자사이트에서 직접 등록했고 이용 계약을 마치면 사장님 계정(아이디 ${s.loginId})이 열려요`);
        });
        S.m = blankMany();
        App.dirty = false;
        App.toast(`매장 ${fmt.num(ok.length)}곳을 등록했으니 매장마다 이용 계약서를 보내 주세요`);
        location.hash = '#/stores';
      },
      snSave: async () => {
        const d = S.d;
        const e = {};
        if (!d.name.trim()) e.name = '매장명을 넣어 주세요';
        const biz = d.bizNo.replace(/\D/g, '');
        if (biz.length !== 10) e.bizNo = '사업자등록번호 10자리를 넣어 주세요';
        if (!d.owner.trim()) e.owner = '대표자 이름을 넣어 주세요';
        if (!/^01\d-\d{3,4}-\d{4}$/.test(d.phone.trim())) e.phone = '010-0000-0000 형식으로 넣어 주세요';
        if (d.tel.trim() && !/^0\d{1,2}-\d{3,4}-\d{4}$/.test(d.tel.trim())) e.tel = '02-000-0000 형식으로 넣어 주세요';
        if (d.opPhone.trim() && !/^01\d-\d{3,4}-\d{4}$/.test(d.opPhone.trim())) e.opPhone = '010-0000-0000 형식으로 넣어 주세요';
        if (d.loginId.trim() && !App.idOk(d.loginId.trim())) e.loginId = '영문 소문자와 숫자로 4~20자를 넣어 주세요';
        else if (d.loginId.trim() && D.stores.some((x) => x.loginId === d.loginId.trim())) e.loginId = '이미 쓰는 아이디예요';
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.taxEmail.trim())) e.taxEmail = '세금계산서를 받을 이메일을 넣어 주세요';
        if (!d.brandId) e.brandId = '소속 브랜드를 골라 주세요';
        if (!d.policy) e.policy = '수수료 정책을 골라 주세요';
        if (d.billingType !== '구독형') {
          if (!d.start || !d.end) e.start = '시작일 및 종료일을 넣어 주세요';
          else if (d.start > d.end) e.start = '시작일이 종료일보다 늦어요';
          if (!d.reason.trim()) e.reason = '사유를 넣어 주세요';
          if (d.billingType === '단기 계약' && App.prepaidErr(d.prepaid)) e.prepaid = App.prepaidErr(d.prepaid);
        }
        S.errors = e;
        if (Object.keys(e).length) { App.render(); App.toast('빠진 칸을 채워 주세요', 'bad'); return; }
        const code = App.nextStoreCode();
        const ok = await App.modal({ title: '이 매장을 등록할까요?', body: `매장식별코드 ${App.josa(code, '을', '를')} 발급하고 매장 목록에 올려요`, ok: '등록', irreversible: true });
        if (!ok) return;
        const s = makeStore(d, code, biz);
        D.stores.unshift(s);
        App.addLog(s, '상태 변경', `관리자사이트에서 직접 등록했고 이용 계약을 마치면 사장님 계정(아이디 ${s.loginId})이 열려요`);
        if (S.from) {
          const ap = D.applications.find((x) => x.id === S.from);
          if (ap) D.applications.splice(D.applications.indexOf(ap), 1);
          App.addLog(s, '상태 변경', `상담 신청 ${S.from}에서 넘겨 등록했어요`);
          S.from = null;
        }
        S.d = null;
        App.dirty = false;
        App.toast(`등록하고 매장식별코드 ${App.josa(code, '을', '를')} 발급했으니 이용 계약서를 보내 주세요`);
        location.hash = `#/stores/${code}`;
      },
    },
  };
})();
