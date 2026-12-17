/* 3. 가입 신청 / 4. 가입 신청 상세
   네 경로가 한 목록으로 들어온다. 승인 조건 중 문서에 적힌 것은 '선불 결제 매장은 신청까지 끝나야 승인' 하나뿐이라
   작성 중 신청은 승인하지 않고, 서류 완비는 막지 않고 경고만 한다 (2026-12-08 결정) */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;
  const PAGE = 50;
  const PENDING_TIP = '정해야 할 업무 규칙이라 아직 열지 않았어요';

  /* ---------- 목록 ---------- */
  const EMPTY_F = { name: '', bizNo: '', route: '', brand: '', from: '', to: '', status: '' };
  const L = { f: { ...EMPTY_F }, d: { ...EMPTY_F }, open: true, chip: '전체', page: 1, showHidden: false };
  const CHIPS = ['전체', '작성 중', '승인 대기', '서류 보완', '상담 필요', '반려'];
  const activeCount = () => Object.keys(EMPTY_F).filter((k) => L.f[k] !== '').length;

  function filtered() {
    const f = L.f;
    const name = f.name.trim().toLowerCase();
    return D.applications.filter((a) => {
      if (name && !a.storeName.toLowerCase().includes(name)) return false;
      if (f.bizNo && !a.bizNo.replace(/-/g, '').includes(f.bizNo.replace(/-/g, ''))) return false;
      if (f.route && a.route !== f.route) return false;
      if (f.brand && (!a.assign || a.assign.brandId !== f.brand)) return false;
      if (f.from && a.appliedAt < f.from) return false;
      if (f.to && a.appliedAt > f.to) return false;
      if (f.status && a.status !== f.status) return false;
      return true;
    });
  }

  App.screens.applications = {
    menu: 'applications',
    title: '가입 신청',
    onEnter(ctx) { L.page = 1; if (ctx && ctx.query.chip && CHIPS.includes(ctx.query.chip)) L.chip = ctx.query.chip; },
    render(ctx) {
      const all = App.viewRows(ctx, filtered());
      const hiddenN = all.filter((a) => a.hidden).length;
      const base = L.showHidden ? all : all.filter((a) => !a.hidden);
      const counts = Object.fromEntries(CHIPS.map((c) => [c, c === '전체' ? base.filter((a) => a.status !== '반려').length : base.filter((a) => a.status === c).length]));
      const rows = base.filter((a) => (L.chip === '전체' ? a.status !== '반려' : a.status === L.chip));
      const size = App.pageSize('applications', PAGE);
      const pg = App.paginate(App.presort('가입 신청', rows), L.page, size);
      const f = L.d;
      const bad = f.from && f.to && f.from > f.to;
      const sel = (key, label, options, w = 'm') => ui.field({ label, forId: 'ap-' + key, control: ui.select({ id: 'ap-' + key, value: f[key], w, placeholder: '전체', on: 'f', options }) });
      const panel = ui.searchPanel({
        open: L.open, count: activeCount(), dirty: JSON.stringify(L.d) !== JSON.stringify(L.f),
        items: [
          { field: ui.field({ label: '매장명', forId: 'ap-name', control: ui.input({ id: 'ap-name', value: f.name, w: 'm', max: 30, on: 'f' }) }) },
          { field: ui.field({ label: '사업자등록번호', forId: 'ap-bizNo', control: ui.input({ id: 'ap-bizNo', value: f.bizNo, w: 'm', max: 12, on: 'f' }) }) },
          { field: sel('route', '경로', D.appRoutes) },
          { field: sel('brand', '소속 브랜드', D.brands.map((b) => ({ value: b.id, label: b.name }))) },
          { span: 2, field: ui.field({ label: '신청일', control: ui.range({ from: 'ap-from', to: 'ap-to', values: [f.from, f.to], type: 'date', on: 'f', error: bad ? '시작일이 종료일보다 늦어요' : null }) }) },
          { field: sel('status', '상태', [...D.appStatuses, '반려'], 's') },
        ],
      });
      const empty = ctx.view === 'empty' && activeCount() === 0
        ? ui.empty({ icon: 'inbox', text: '새로 들어온 가입 신청이 없지만 홈페이지, 사장님사이트, 대리점, 비즈사이트에서 들어오면 여기에 쌓여요' })
        : ui.empty({ icon: 'search', text: '조건에 맞는 신청이 없으니 조건을 하나씩 풀어 보세요', action: ui.button({ label: '조건 초기화', action: 'reset' }) });
      return html`<div class="page">
        ${ui.pageHead({ title: '가입 신청', tip: ['홈페이지, 사장님사이트, 대리점, 비즈사이트 신청이 모두 들어와요', '관리자사이트에서 직접 등록한 매장은 거치지 않아요'], actions: ui.button({ label: '사장님 가입 화면 열기', href: 'signup.html', target: '_blank' }) })}
        ${panel}
        <div class="list-bar">${ui.chips({ items: CHIPS, active: L.chip, action: 'chip', counts })}${ui.checkbox({ id: 'ap-hidden', checked: L.showHidden, label: `숨긴 신청도 보기 (${hiddenN})`, on: 'showHidden' })}</div>
        ${ui.tableCard({
          key: 'apps', viewport: true,
          table: ui.table({
            rows: pg.rows, rowKey: 'id', sticky: 1, rowHref: (a) => `#/applications/${a.id}`, empty, label: '가입 신청',
            columns: [
              { key: 'storeName', label: '매장명', width: 200, render: (a) => html`<a class="cell-link" href="#/applications/${a.id}">${a.storeName}</a>`, title: (a) => a.storeName },
              { key: 'bizNo', label: '사업자등록번호', width: 136, tnum: true },
              { key: 'route', label: '경로', width: 184 },
              { key: 'brand', label: '소속 브랜드', width: 120, render: (a) => (a.assign ? App.brand(a.assign.brandId).name : '-') },
              { key: 'appliedAt', label: '신청일', width: 112, tnum: true, render: (a) => fmt.date(a.appliedAt) },
              { key: 'rest', label: '지금 할 일', width: 176, render: (a) => { const i = App.stageInfo(a.stages); return i.nowName ? html`${i.nowName} <span class="muted tnum">${i.done}/${i.total}</span>` : html`<span class="muted">모두 마침</span>`; } },
              { key: 'status', label: '상태', width: 136, render: (a) => html`${ui.badge(a.status)}${a.hidden ? html` ${ui.badge('숨김')}` : ''}` },
            ],
          }),
          total: rows.length, page: pg.page, pages: pg.pages, pageAction: 'page', size, sizeAction: 'pageSize',
        })}
      </div>`;
    },
    actions: {
      f: (el, v) => { L.d[el.id.slice(3)] = v; if (el.tagName === 'SELECT') App.render(); },
      search: () => { L.f = { ...L.d }; L.page = 1; App.render(); },
      toggle: () => { L.open = !L.open; App.render(); },
      reset: () => { L.f = { ...EMPTY_F }; L.d = { ...EMPTY_F }; L.chip = '전체'; L.page = 1; App.render(); },
      chip: (el, v) => { L.chip = v; L.page = 1; App.render(); },
      showHidden: (el, on) => { L.showHidden = on; L.page = 1; App.render(); },
      pageSize: (el) => { App.setPageSize('applications', el.value); L.page = 1; App.render(); },
      page: (el, v) => { L.page = Number(v); App.render(); },
    },
  };

  /* ---------- 상세 ---------- */
  /* 열람 사유: 세 가지에 기타(직접 입력)를 더한다. 보기 및 내려받기는 열람 기록으로 남긴다 (2026-12-08 결정) */
  const READ_REASONS = ['가입 서류 확인', '보완 요청 검토', '정산/세무 확인', '기타(직접 입력)'];
  const ETC = '기타(직접 입력)';
  const readReason = () => (S.reason === ETC ? S.etc.trim() : S.reason);
  const logRead = (kind) => { const a = app(); (a.docLog = a.docLog || []).unshift({ at: App.nowStamp(), by: App.me().name, doc: S.viewer, reason: readReason(), kind }); };
  const S = { id: null, d: null, errors: {}, viewer: null, reason: '', etc: '', opened: false, fix: null, reject: null };
  const app = () => App.appBy(S.id);

  const attrObj = (attr) => { if (!attr || attr === 'direct') return { type: 'direct' }; const [type, id] = attr.split(':'); return { type, id }; };
  const salesRateOf = (attr) => App.salesSum(attrObj(attr));

  function assignPanel(a, locked) {
    const d = S.d;
    const e = S.errors;
    const type = d.billingType;
    /* 소속은 브랜드 하나만 고른다. 기업은 브랜드에 따라온다 (2026-12-15 결정 85) */
    const brands = D.brands;
    const attrOpts = [
      { value: 'direct', label: '소프트먼트 직영' },
      ...D.agencies.filter((x) => x.status === '활성' || 'agency:' + x.id === d.salesAttr).map((x) => ({ value: 'agency:' + x.id, label: `${x.name} (${x.grade})${x.status === '활성' ? '' : ' 중지'}` })),
      ...(d.brandId && d.brandId !== 'b0' ? [{ value: 'brand:' + d.brandId, label: `${App.brand(d.brandId).name} (브랜드)` }] : []),
    ];
    const needContract = type !== '구독형';
    /* 운영 형태를 승인 뒤에 정하는 셀프 가입도 선불이 될 수 있어 수수료 정책을 함께 고른다 */
    const feeApplies = type === '수수료형' || a.payTiming === '주문할 때 결제' || !a.opForm;
    const sales = salesRateOf(d.salesAttr);
    /* 수수료 정책: 승인할 때 꼭 고른다. 처음에는 비워 두고, 맨 위에 대리점/브랜드 정책(없으면 기본 정책) 따르기를 둔다 (2026-12-17 결정)
       따르기는 모든 계정이 고를 수 있고, 다른 정책을 고르면 매장 정책으로 저장하므로 관리자 표시 계정만 고른다 */
    const [aType, aId] = (d.salesAttr || 'direct').split(':');
    const base = { brandId: d.brandId, salesAttr: aType === 'direct' ? { type: 'direct' } : { type: aType, id: aId }, tier: d.tier, billingType: type, payTiming: a.payTiming, overrides: {} };
    const inherit = App.feeOf(base);
    const pf = App.feeOf({ ...base, policyId: d.policy && d.policy !== 'inherit' ? d.policy : null });
    const polOpts = [
      { value: 'inherit', label: inherit.source === '기본' ? '기본 정책 따르기' : `${inherit.source} 정책 따르기 (${inherit.policy.name})` },
      ...(App.isAdmin() ? D.feePolicies.filter((x) => x.id !== 'p0').map((x) => ({ value: x.id, label: `${x.name} (매장 정책)` })) : []),
    ];
    const card = pf.rows.find((x) => x.key === 'card');
    const dis = locked;
    const row = (label, control, error, tip, forId) => ui.formRow({ label, control, error, tip, forId });

    const fee = feeApplies ? html`<div class="inline-edit"><div class="inline-edit-head"><h3>결제 수수료</h3></div>
      ${row('매출구간', ui.select({ id: 'as-tier', value: d.tier, w: 's', on: 'd', disabled: dis, options: D.feeTiers.map((x) => x.tier) }), null, ['반기마다 들어오는 구간 파일에서 사업자등록번호로 찾아 넣어요'], 'as-tier')}
      ${!a.tierVerified ? html`<div class="form-row"><span></span>${ui.msg('구간 파일에서 이 사업자등록번호를 찾지 못해 일반 구간으로 두었으니 서류로 확인해 주세요', 'warn')}</div>` : ''}
      ${row('수수료 정책', ui.select({ id: 'as-policy', value: d.policy || '', w: 'l', on: 'd', disabled: dis, placeholder: '수수료 정책 고르기', bad: !!e.policy, options: polOpts }), e.policy, App.isAdmin() ? ['따르기를 고르면 대리점/브랜드 정책이 바뀔 때 함께 바뀌어요', '다른 정책을 고르면 이 매장에만 걸어요'] : ['따르기를 고르면 대리점/브랜드 정책이 바뀔 때 함께 바뀌어요', '다른 정책은 관리자 표시 계정만 고를 수 있어요'], 'as-policy')}
      ${row('받는 PG사', html`<span>승인 뒤 매장 결제 연동에서 정해요</span>`, null, ['1차 원가 및 총 수수료율은 PG사를 정한 뒤 매장 상세에서 볼 수 있어요'])}
      ${row('국내카드 소프트페이 매출', html`<span class="tnum">${card && card.soft != null ? fmt.pct(card.soft) : '-'}</span>`)}
      ${row('영업 지급 수수료', html`<span class="tnum">${fmt.pct(sales)}</span> <span class="sub">${App.salesText(attrObj(d.salesAttr))}</span>`, null, ['소프트먼트 몫이 아니라 영업 귀속 대상에게 내줘야 하는 비용이에요', '영업 귀속 대상의 수수료율을 따라와요'])}
    </div>` : '';

    const contract = needContract ? html`<div class="inline-edit"><div class="inline-edit-head"><h3>계약 기록</h3></div>
      ${row('사용 기간', html`<div class="range">${ui.input({ id: 'as-start', type: 'date', value: d.start, w: 's', on: 'd', label: '시작일', bad: !!e.start, disabled: dis })}<span class="range-sep">~</span>${ui.input({ id: 'as-end', type: 'date', value: d.end, w: 's', on: 'd', label: '종료일', bad: !!e.end, disabled: dis })}</div>`, e.start || e.end)}
      ${type === '단기 계약' ? row('선납 금액', ui.input({ id: 'as-prepaid', value: d.prepaid || '', w: 's', max: 12, placeholder: '0', on: 'd', bad: !!e.prepaid, disabled: dis }), e.prepaid, ['비워 두거나 0을 넣을 수 있어요'], 'as-prepaid') : ''}
      ${row('사유', ui.input({ id: 'as-reason', value: d.reason, w: 'l', max: 40, on: 'd', bad: !!e.reason, disabled: dis }), e.reason, null, 'as-reason')}
      ${row('승인자', html`<span>${App.me().name}</span>`, null, ['승인하는 사람이 자동으로 들어가요'])}
    </div>` : '';

    return ui.panel({
      title: '1. 소속 및 유형 지정',
      tip: ['사장님이 고르시지 않아요. 승인하면서 운영팀이 지정해요', '매장 분류, 과금 유형, 결제 시점은 서로 독립이에요'],
      body: html`<div class="form-grid">
        ${row('소속 브랜드', ui.select({ id: 'as-brandId', value: d.brandId, on: 'd', disabled: dis, placeholder: '브랜드 선택', bad: !!e.brandId, options: brands.map((b) => ({ value: b.id, label: `${b.name} (${App.company(b.companyId).name})` })) }), e.brandId, ['어느 브랜드에도 속하지 않으면 QR오더로 둬요', '기업은 고른 브랜드에 따라와요'], 'as-brandId')}
        ${row('기업', html`<span>${d.brandId ? App.company(App.brand(d.brandId).companyId).name : '-'}</span>`)}
        ${row('관리 소속', ui.select({ id: 'as-manageOrg', value: d.manageOrg, on: 'd', disabled: dis, options: ['서비스운영팀', ...D.agencies.filter((x) => x.status === '활성' || x.name === d.manageOrg).map((x) => x.name)] }), null, ['매장을 관리하는 조직이에요'], 'as-manageOrg')}
        ${row('영업 귀속', ui.select({ id: 'as-salesAttr', value: d.salesAttr, on: 'd', disabled: dis || a.route === '대리점 가입 신청', options: attrOpts }), null, a.route === '대리점 가입 신청' ? ['대리점 전용 가입 링크로 들어와 자동으로 지정했어요'] : ['영업 지급 수수료를 받는 대상이에요'], 'as-salesAttr')}
        ${row('매장 분류', ui.segmented({ items: [{ value: '매장용', label: '매장용' }, { value: '행사용', label: '행사용' }], value: d.cls, action: 'cls', label: '매장 분류', disabled: dis }))}
        ${row('과금 유형', html`${ui.select({ id: 'as-billingType', value: type, w: 's', on: 'd', disabled: dis, options: ['구독형', '단기 계약', '무상', '수수료형'], })}${a.wantBilling ? html` <span class="sub">대리점 희망: ${a.wantBilling}</span>` : ''}`, null, a.wantBilling ? ['대리점이 신청할 때 적은 희망값이에요', '과금 유형은 운영팀이 정해요'] : null, 'as-billingType')}
        ${row('요금제', type === '수수료형'
          ? ui.select({ id: 'as-plan', value: '', w: 'm', disabled: true, placeholder: '수수료형은 요금제가 없어요', options: [] })
          : ui.select({ id: 'as-plan', value: d.plan, w: 'm', on: 'd', disabled: dis, options: D.plans.map((p) => ({ value: p.name, label: `${p.name} 월 ${fmt.won(p.price)}` })) }), null, null, 'as-plan')}
        ${row('운영 형태', !a.opForm ? html`<span>승인 뒤 매장 상세에서 정해요</span>` : html`<span>${a.opForm} / ${App.payLabel(a.payTiming)}</span>${a.ways && a.ways.length ? html` <span class="sub">사장님 답: ${a.ways.join(', ')}</span>` : ''}`, null, ['사장님이 신청하실 때 고르신 값이에요'])}
      </div>${fee}${contract}`,
    });
  }

  function docsPanel(a) {
    const v = S.viewer;
    const doc = v ? a.docs.find((x) => x.name === v) : null;
    /* 서류 보기는 화면 위 팝업으로 연다. 표 아래로 펼치지 않는다 (2026-12-11) */
    const viewer = doc ? html`<div class="modal-overlay doc-overlay"><div class="doc-dialog" role="dialog" aria-modal="true" aria-label="${doc.name}">
      <div class="inline-edit-head"><h3>${doc.name}</h3><div class="btn-group">
        ${ui.select({ id: 'doc-reason', value: S.reason, w: 'm', on: 'reason', placeholder: '열람 사유 선택', options: READ_REASONS, label: '열람 사유', disabled: S.opened })}
        ${S.reason === ETC ? ui.input({ id: 'doc-etc', value: S.etc, w: 'm', max: 40, on: 'docEtc', label: '열람 사유 직접 입력', disabled: S.opened }) : ''}
        ${S.opened ? '' : ui.button({ label: '열기', variant: 'primary', action: 'docView', disabled: !readReason() })}
        ${ui.button({ label: '내려받기', icon: 'download', action: 'docDown', value: doc.name })}
        ${ui.button({ label: '닫기', action: 'docClose' })}
      </div></div>
      ${S.opened
        ? html`<div class="doc-page"><div class="doc-sheet"><b>${doc.name}</b><i></i><i style="width:80%"></i><i style="width:60%"></i><i></i><i style="width:70%"></i></div></div>`
        : html`<div class="doc-page">${ui.msg('열람 사유를 고르고 열기를 누르면 서류가 열려요', 'warn')}</div>`}
    </div></div>` : '';
    return ui.panel({
      title: '2. 제출 서류',
      tip: ['보기는 열람 사유를 고른 뒤에 열려요', '보기 및 내려받기는 열람 기록에 남아요'],
      flush: true,
      body: html`${ui.table({
        rows: a.docs, rowKey: 'name', label: '제출 서류',
        empty: ui.empty({ text: '아직 제출한 서류가 없어요' }),
        columns: [
          { key: 'name', label: '서류명', width: 200 },
          { key: 'at', label: '제출일', width: 120, tnum: true, render: (x) => fmt.date(x.at) },
          { key: 'status', label: '상태', width: 112, render: (x) => ui.badge(x.status) },
          { key: 'view', label: '', width: 200, render: (x) => (x.status === '미제출' ? '' : html`<div class="btn-group">${ui.button({ label: '보기', size: 'sm', icon: 'file', action: 'docOpen', value: x.name, disabled: !App.canDocs(), title: App.canDocs() ? null : '서류 열람 권한이 없어요' })}${ui.button({ label: '내려받기', size: 'sm', icon: 'download', action: 'docDown', value: x.name, disabled: !App.canDocs(), title: App.canDocs() ? null : '서류 열람 권한이 없어요' })}</div>`) },
        ],
      })}${viewer}
      <div style="padding:0 var(--sp-24)"><h3 class="sub-title">열람 기록</h3></div>${ui.table({
        rows: (a.docLog || []).map((x, i) => ({ ...x, key: i })), rowKey: 'key', label: '열람 기록',
        empty: ui.empty({ text: '아직 서류를 열람한 사람이 없어요' }),
        columns: [
          { key: 'at', label: '일시', width: 184, tnum: true },
          { key: 'by', label: '열람한 사람', width: 112 },
          { key: 'doc', label: '서류', width: 176 },
          { key: 'kind', label: '구분', width: 88 },
          { key: 'reason', label: '사유', width: 240 },
        ],
      })}`,
    });
  }

  function rejectBox() {
    return S.reject ? html`<div class="inline-edit"><div class="inline-edit-head"><h3>반려</h3><div class="btn-group">${ui.button({ label: '반려', variant: 'danger', action: 'rejectSend' })}${ui.button({ label: '취소', action: 'rejectCancel' })}</div></div>
      ${ui.field({ label: '반려 사유', tip: ['사장님에게 알림톡으로 그대로 보내요'], forId: 'reject-text', control: ui.textarea({ id: 'reject-text', value: S.reject.text, rows: 3, w: 'xl', max: 300, on: 'rejectText' }), error: S.errors.reject })}
    </div>` : '';
  }

  /* 반려한 신청: 반려 칩에 보관한다. 운영팀이 사유를 남기고 숨길 수 있고, 사장님이 고쳐 다시 제출하면 승인 대기로 돌아온다 (2026-12-08 결정) */
  function rejectedBody(a) {
    const hideBox = S.hide ? html`<div class="inline-edit"><div class="inline-edit-head"><h3>숨기기</h3><div class="btn-group">${ui.button({ label: '취소', action: 'hideCancel' })}${ui.button({ label: '숨기기', variant: 'primary', action: 'hideSave' })}</div></div>
      ${ui.field({ label: '숨기는 사유', forId: 'hide-text', control: ui.textarea({ id: 'hide-text', value: S.hide.text, rows: 2, w: 'xl', max: 200, on: 'hideText' }), error: S.errors.hide })}</div>` : '';
    return ui.panel({
      title: '반려',
      tip: ['반려 칩에 보관해요', '사장님이 반려 건을 고쳐 다시 제출하시면 같은 신청 번호로 승인 대기에 돌아와요'],
      actions: a.hidden ? ui.button({ label: '다시 보이기', action: 'unhide' }) : ui.button({ label: '숨기기', action: 'hideOpen', disabled: !!S.hide }),
      body: html`${ui.msg(`반려 사유: ${a.rejectReason}`, 'bad')}${a.hidden ? ui.msg('목록에서 숨긴 신청이라 가입 신청 목록에서 숨긴 신청도 보기를 켜면 보여요', 'warn') : ''}${hideBox}`,
    });
  }

  function historyPanel(a) {
    const add = S.note ? html`<div class="inline-edit" style="margin-top:0;padding-top:0;border-top:0"><div class="inline-edit-head"><h3>기록 추가</h3><div class="btn-group">${ui.button({ label: '취소', action: 'noteCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'noteSave' })}</div></div>
      ${ui.field({ label: '내용', forId: 'note-text', control: ui.textarea({ id: 'note-text', value: S.note.text, rows: 3, w: 'xl', max: 500, on: 'noteText' }), error: S.errors.note })}</div>` : '';
    return ui.panel({
      title: '처리 이력',
      tip: ['반려, 알림톡, 보완 요청, 숨김, 재제출 및 운영팀 기록을 남겨요', '기록은 지우지 않아요'],
      actions: ui.button({ label: '기록 추가', icon: 'plus', action: 'noteOpen', disabled: !!S.note }),
      flush: true,
      body: html`${add ? html`<div style="padding:var(--sp-16) var(--sp-24)">${add}</div>` : ''}${ui.table({
        rows: a.history, rowKey: 'id', label: '처리 이력',
        columns: [
          { key: 'at', label: '일시', width: 184, tnum: true, render: (h) => fmt.dt(h.at) },
          { key: 'kind', label: '구분', width: 112, render: (h) => ui.badge(h.kind) },
          { key: 'text', label: '내용', width: 480, render: (h) => html`<div class="log-text">${h.text}</div>` },
          { key: 'by', label: '남긴 사람', width: 112 },
        ],
      })}`,
    });
  }

  function approvePanel(a) {
    if (a.status === '반려') return rejectedBody(a);
    const info = App.stageInfo(a.stages);
    /* 승인 조건: 사장님이 신청을 마침(작성 중 아님). 서류는 경고만 (2026-12-08 결정). 선불을 원해도 후불로 먼저 승인하고 선불은 승인 뒤 따로 신청받는다 (2026-12-15 결정 75) */
    const drafting = a.status === '작성 중';
    const blocked = drafting;
    const wantPre = a.payTiming === '주문할 때 결제';
    const missing = a.docs.filter((x) => x.status !== '제출');
    const closed = a.status === '반려';
    const fix = S.fix ? html`<div class="inline-edit"><div class="inline-edit-head"><h3>보완 요청</h3><div class="btn-group">${ui.button({ label: '취소', action: 'fixCancel' })}${ui.button({ label: '보완 요청 보내기', variant: 'primary', action: 'fixSend' })}</div></div>
      <div class="plain-list">${a.docs.map((x) => ui.checkbox({ id: 'fix-' + x.name, checked: S.fix.docs.has(x.name), label: x.name, on: 'fixDoc', value: x.name }))}</div>
      ${ui.fieldMsg(S.errors.fixDocs)}
      <div style="margin-top:var(--sp-12)">${ui.field({ label: '사장님에게 보낼 내용', forId: 'fix-text', control: ui.textarea({ id: 'fix-text', value: S.fix.text, rows: 3, w: 'xl', max: 300, on: 'fixText' }) })}</div>
    </div>` : '';
    const reject = rejectBox();
    return ui.panel({
      title: '3. 승인',
      tip: ['승인해야 매장식별코드가 나오고 설치를 시작해요', '빠진 서류가 있어도 승인은 막지 않아요'],
      actions: closed ? '' : html`${ui.button({ label: '반려', variant: 'danger-line', action: 'rejectOpen', disabled: !!S.reject || !!S.fix })}${ui.button({ label: '보완 요청', action: 'fixOpen', disabled: !!S.fix || !!S.reject || !a.docs.length, why: !a.docs.length ? '받은 서류가 있어야 보완을 요청할 수 있어요' : null })}${ui.button({ label: '승인', variant: 'primary', action: 'approve', disabled: blocked })}`,
      body: html`
        ${!closed && drafting ? ui.msg('사장님이 신청을 마쳐 승인 대기가 되면 승인할 수 있어요', 'warn') : ''}
        ${!closed && !blocked && missing.length ? ui.msg(`${App.josa(missing.map((x) => x.name).join(', '), '이', '가')} 아직 제출 상태가 아니니 확인한 뒤 승인해 주세요`, 'warn') : ''}
        ${ui.kv([
          { label: '발급할 매장식별코드', value: closed ? '-' : App.nextStoreCode(), num: true, tip: ['승인하는 순간 발급해요'] },
          { label: '결제 시점', value: !a.opForm ? '승인 뒤 매장 상세에서 정해요' : a.opForm === '비주문형' ? '결제 없음' : wantPre ? '선불 (승인 뒤 선불 신청 페이지에서 서류 제출)' : '선불 (후불 결제 흐름 개발 전이라 선불로 승인)' },
          { label: '지금 할 일', value: info.nowName ? html`${info.nowName} <span class="muted tnum">전체 ${info.total}단계 중 ${info.done}단계 마침</span>` : '모두 마침' },
        ], 3)}
        <div class="inline-edit"><div class="inline-edit-head"><h3>동의 이력</h3></div>${a.consents.map((c) => html`<div class="consent-row"><span>${c.name}</span><span class="tnum ${c.at ? '' : 'muted'}">${c.at ? fmt.dt(c.at) : '미동의'}</span></div>`)}</div>
        ${fix}${reject}`,
    });
  }

  /* 상담 신청 승인: 운영팀이 승인하면서 브랜드를 만든다. 매장은 그 브랜드 아래로 따로 들어온다 (2026-12-08 결정)
     브랜드가 먼저이고 기업은 고르지 않아도 된다. 기업을 정하지 않으면 브랜드명과 같은 이름으로 기업을 함께 만든다 (2026-12-15) */
  /* 이동형(옮겨 다니는 매장) 상담: 수수료형으로 받는다 (2026-12-16 결정) */
  App.isMobileConsult = (a) => /옮겨 다/.test(a.answer || '');
  function consultApprove(a) {
    /* 매장 사장님 상담(옮겨 다니는 매장)은 브랜드를 만들지 않고 매장 등록 화면으로 넘긴다 (2026-12-15 결정) */
    if (/^매장 사장님/.test(a.answer || '')) {
      return ui.panel({
        title: '매장 등록',
        actions: html`${ui.button({ label: '반려', variant: 'danger-line', action: 'rejectOpen', disabled: !!S.reject })}${ui.button({ label: '매장 등록으로 넘기기', variant: 'primary', action: 'consultToStore' })}`,
        body: html`<p class="up-what">${App.isMobileConsult(a) ? '이동형 매장은 수수료형으로 받고, 넘기면 매장명, 사장님 이름, 연락처, 과금 유형이 채워져 있어요' : '상담을 마치면 매장명, 사장님 이름, 연락처가 채워진 매장 등록 화면으로 넘겨 매장을 바로 등록해요'}</p>${rejectBox()}`,
      });
    }
    const b = S.cb;
    const e = S.errors;
    const isNew = b.companyId === 'new';
    const brand = b.brandName.trim();
    const coName = isNew ? (b.companyName.trim() || '새 기업') : b.companyId ? App.company(b.companyId).name : brand;
    const sameCo = !b.companyId && brand ? D.companies.find((c) => c.name === brand) : null;
    const sameBrands = sameCo ? D.brands.filter((x) => x.companyId === sameCo.id).map((x) => x.name) : [];
    const siblings = !isNew && b.companyId ? D.brands.filter((x) => x.companyId === b.companyId).map((x) => x.name) : [];
    return ui.panel({
      title: '소속 정하기',
      actions: html`${ui.button({ label: '반려', variant: 'danger-line', action: 'rejectOpen', disabled: !!S.reject })}${ui.button({ label: b.mode === 'qr' ? '승인' : '등록 후 승인', variant: 'primary', action: 'consultApprove' })}`,
      body: html`<div class="form-grid">${ui.formRow({ label: '소속', control: ui.segmented({ items: [{ value: 'qr', label: 'QR오더 (기본)' }, { value: 'link', label: '브랜드에 넣기' }], value: b.mode, action: 'cbMode', label: '소속' }) })}</div>
      ${b.mode === 'qr' ? html`<p class="up-what" style="margin-top:var(--sp-16)">따로 묶을 브랜드가 없으면 QR오더 소속으로 승인해요</p>${rejectBox()}` : html`<h3 class="pg-sec">브랜드</h3><div class="form-grid">
        ${ui.formRow({ label: '브랜드명', forId: 'cb-brandName', control: ui.input({ id: 'cb-brandName', value: b.brandName, w: 'm', max: 30, on: 'cb', bad: !!e.brandName }), error: e.brandName })}
        ${ui.formRow({ label: '기본 매장 분류', control: ui.segmented({ items: [{ value: '매장용', label: '매장용' }, { value: '행사용', label: '행사용' }], value: b.cls, action: 'cbCls', label: '기본 매장 분류' }) })}
      </div>
      <h3 class="pg-sec">기업 (선택)</h3><div class="form-grid">
        ${ui.formRow({ label: '기업', forId: 'cb-companyId', tip: ['기업을 고르지 않으면 브랜드명으로 기업을 함께 만들어요'], control: ui.select({ id: 'cb-companyId', value: b.companyId, w: 'ml', on: 'cb', options: [{ value: '', label: '브랜드명과 같은 이름으로 만들기' }, { value: 'new', label: '새 기업 등록' }, ...D.companies.map((c) => ({ value: c.id, label: c.name }))] }) })}
        ${isNew ? ui.formRow({ label: '기업명', forId: 'cb-companyName', control: ui.input({ id: 'cb-companyName', value: b.companyName, w: 'm', max: 30, on: 'cb', bad: !!e.companyName }), error: e.companyName }) : ''}
        ${isNew ? ui.formRow({ label: '사업자등록번호', forId: 'cb-bizNo', control: ui.input({ id: 'cb-bizNo', value: b.bizNo, w: 'm', max: 12, on: 'cb', bad: !!e.bizNo }), error: e.bizNo }) : ''}
        ${isNew ? ui.formRow({ label: '청구 방식', control: ui.segmented({ items: [{ value: '매장별 청구', label: '매장별 청구' }, { value: '기업 일괄 청구', label: '기업 일괄 청구' }], value: b.billing, action: 'cbBilling', label: '청구 방식' }) }) : ''}
        ${siblings.length ? ui.formRow({ label: '등록된 브랜드', control: html`<span class="muted">${siblings.join(', ')}</span>` }) : ''}
        ${sameCo ? ui.formRow({ label: '같은 이름의 기업', control: ui.segmented({ items: [{ value: 'use', label: '이 기업 아래에 두기' }, { value: 'new', label: '새 기업으로 만들기' }], value: b.sameFor === brand ? b.sameV : '', action: 'cbSame', label: '같은 이름의 기업' }), error: e.same }) : ''}
        ${sameCo && b.sameFor === brand && b.sameV === 'new' ? ui.formRow({ label: '사업자등록번호', forId: 'cb-bizNo', control: ui.input({ id: 'cb-bizNo', value: b.bizNo, w: 'm', max: 12, on: 'cb', bad: !!e.bizNo }), error: e.bizNo }) : ''}
      </div>
      ${sameCo ? ui.msg(`${sameCo.name} 기업이 이미 있어요 (사업자등록번호 ${sameCo.bizNo || '없음'}, 등록된 브랜드 ${sameBrands.join(', ') || '없음'}). 이 기업의 브랜드인가요?`, 'warn') : ''}
      ${brand && !(sameCo && !(b.sameFor === brand && b.sameV)) ? html`<p class="up-what" style="margin-top:var(--sp-16)">${sameCo && b.sameV === 'new' ? `승인하면 ${coName} 기업을 새로 만들고 그 아래에 ${brand} 브랜드를 등록해요` : `승인하면 ${coName} 기업 아래에 ${brand} 브랜드를 등록해요`}. 매장은 이 브랜드 아래로 따로 가입해요</p>` : ''}${rejectBox()}`}`,
    });
  }

  function consultBody(a) {
    const c = a.consult;
    return html`<div class="stack">
      ${ui.panel({
        title: '상담 정보',
        tip: ['매장 사장님이 아니거나 사업자등록 전이면 상담 필요로 들어와요'],
        body: ui.kv([
          { label: '가입 질문 응답', value: a.answer, span: 2 }, { label: /^매장 사장님/.test(a.answer || '') ? '사장님' : '담당자', value: a.owner }, { label: '연락처', value: c.contact, num: true },
          /* 매장 사장님(옮겨 다니는 매장, 사업자등록 전)은 매장명과 주로 운영하는 지역만 받는다 */
          ...(/^매장 사장님/.test(a.answer || '')
            ? [{ label: '매장명', value: c.org }, { label: '주로 운영하는 지역', value: c.period || '-' }]
            : /브랜드/.test(a.answer || '')
              ? [{ label: '브랜드명', value: c.org }, { label: '예상 매장 수', value: `${c.count}곳`, num: true }, { label: '전달할 내용', value: c.memo || '-', span: 3 }]
              : [{ label: '행사명', value: c.org }, { label: '운영 예정 기간', value: c.period, num: true }, { label: '예상 매장 수', value: `${c.count}곳`, num: true }, { label: '전달할 내용', value: c.memo || '-', span: 3 }]),
        ], 4),
      })}
      ${a.status === '반려' ? rejectedBody(a) : consultApprove(a)}
    </div>`;
  }

  App.screens.applicationDetail = {
    menu: 'applications',
    title: (ctx) => (App.appBy(ctx.params.id) || {}).storeName || '가입 신청 상세',
    key: (ctx) => ctx.params.id,
    onEnter(ctx) {
      S.id = ctx.params.id; S.errors = {}; S.viewer = null; S.reason = ''; S.etc = ''; S.opened = false; S.fix = null; S.reject = null; S.hide = null; S.note = null;
      const a = app();
      S.d = a && a.assign ? { ...a.assign } : null;
      /* 기업명은 비워 둔다. 브랜드명은 브랜드 본사가 신청서에 적은 브랜드명만 미리 채운다. 매장명이나 행사명을 브랜드명으로 채우지 않는다 */
      S.cb = a && a.consult ? { mode: 'qr', companyId: '', companyName: '', bizNo: '', billing: '기업 일괄 청구', brandName: /브랜드/.test(a.answer || '') ? a.consult.org : '', cls: /행사/.test(a.answer) ? '행사용' : '매장용' } : null;
      if (S.d && !S.d.plan) S.d.plan = '베이직';
    },
    loading(ctx) {
      const a = App.appBy(ctx.params.id);
      return html`<div class="page">${ui.pageHead({ back: { href: '#/applications', label: '가입 신청' }, title: a ? a.storeName : '가입 신청 상세' })}<div class="panel">${ui.loading({ rows: 6 })}</div></div>`;
    },
    render(ctx) {
      const a = ctx.view === 'empty' ? null : app();
      if (!a) {
        const made = App.signupStoreOf ? App.signupStoreOf(ctx.params.id) : null;
        /* 바로 매장이 된 가입(후불)이나 승인한 신청은 그 매장 상세로 넘긴다 */
        if (made && made.code && App.storeBy(made.code)) { setTimeout(() => location.replace(`#/stores/${made.code}`), 0); return html`<div class="page"></div>`; }
        const body = made
          ? ui.empty({ text: `이 신청은 승인해서 ${made.name} 매장이 됐어요`, action: ui.button({ label: '매장 상세 보기', variant: 'primary', href: `#/stores/${made.code}` }) })
          : ui.empty({ text: `신청 번호 ${App.josa(ctx.params.id, '은', '는')} 가입 신청 목록에 없고 지웠거나 다른 브라우저에서 보낸 신청일 수 있어요`, action: ui.button({ label: '가입 신청 목록 보기', href: '#/applications' }) });
        return html`<div class="page">${ui.pageHead({ back: { href: '#/applications', label: '가입 신청' }, title: '가입 신청 상세' })}<div class="panel state-panel">${body}</div></div>`;
      }
      const head = ui.pageHead({ back: { href: '#/applications', label: '가입 신청' }, title: a.storeName, badges: html`${ui.badge(a.status)}${App.isMobileConsult(a) ? ui.badge('이동형', 'brand') : ''}${a.hidden ? ui.badge('숨김') : ''}` });
      const summary = html`<div class="summary" style="--cols:${a.loginId ? 7 : 6}">${[
        ['신청 번호', a.id], ['경로', a.route], ['신청일', fmt.date(a.appliedAt)], ['대표자', a.owner], ['연락처', a.phone], ['사업자등록번호', a.bizNo], ...(a.subBizNo ? [['종사업장번호', a.subBizNo]] : []),
        ...(a.loginId ? [['사장님 아이디', a.loginId]] : []),
      ].map(([k, v]) => html`<div class="summary-item"><span class="summary-label">${k}</span><span class="summary-value" title="${v}">${v}</span></div>`)}</div>`;
      if (a.consult) return html`<div class="page">${head}${summary}<div class="stack">${consultBody(a)}${historyPanel(a)}</div></div>`;
      const same = a.status === '승인' ? '' : App.sameBizMsg(App.sameBiz(a.bizNo), '새 매장 추가인지, 중복 신청인지 확인하고 승인 또는 반려해 주세요');
      return html`<div class="page">${head}${summary}${same}<div class="stack">${assignPanel(a, a.status === '반려')}${docsPanel(a)}${approvePanel(a)}${historyPanel(a)}</div></div>`;
    },
    actions: {
      d: (el, v) => {
        const k = el.id.slice(3);
        S.d[k] = v;
        if (k === 'brandId' && v) S.d.companyId = App.brand(v).companyId;
        if (k === 'brandId' && S.d.salesAttr.startsWith('brand:')) S.d.salesAttr = 'direct';
        if (k === 'brandId' && v) S.d.cls = App.brand(v).defaultClass;
        delete S.errors[k];
        App.dirty = true;
        App.render();
      },
      cls: (el, v) => { S.d.cls = v; App.dirty = true; App.render(); },
      docOpen: (el, name) => { S.viewer = name; S.reason = ''; S.etc = ''; S.opened = false; App.render(); },
      docClose: () => { S.viewer = null; S.reason = ''; S.etc = ''; S.opened = false; App.render(); },
      reason: (el, v) => { S.reason = v; App.render(); },
      docEtc: (el, v) => { S.etc = v; App.render(); },
      docView: () => { if (!readReason()) return; S.opened = true; logRead('보기'); App.render(); },
      docDown: (el, name) => { const a = app(); (a.docLog = a.docLog || []).unshift({ at: App.nowStamp(), by: App.me().name, doc: name, reason: readReason() && S.viewer === name ? readReason() : '-', kind: '내려받기' }); App.toast(`${App.josa(name, '을', '를')} 내려받았어요`); App.render(); },
      fixOpen: () => { const a = app(); S.fix = { docs: new Set(a.docs.filter((x) => x.status !== '제출').map((x) => x.name)), text: '' }; App.render(); },
      fixCancel: () => { S.fix = null; delete S.errors.fixDocs; App.render(); },
      fixDoc: (el, checked) => { const n = el.dataset.value; if (checked) S.fix.docs.add(n); else S.fix.docs.delete(n); delete S.errors.fixDocs; App.render(); },
      fixText: (el, v) => { S.fix.text = v; },
      fixSend: () => {
        if (!S.fix.docs.size) { S.errors.fixDocs = '보완할 서류를 하나 이상 골라 주세요'; return App.render(); }
        const a = app();
        a.docs.forEach((x) => { if (S.fix.docs.has(x.name)) x.status = '보완 필요'; });
        a.status = '서류 보완';
        App.appLog(a, '보완 요청', `${[...S.fix.docs].join(', ')} 보완을 요청했어요${S.fix.text.trim() ? ` (${S.fix.text.trim()})` : ''}`);
        S.fix = null;
        App.toast('보완 요청을 보냈어요');
        App.render();
      },
      cb: (el, v) => { const k = el.id.slice(3); S.cb[k] = v; delete S.errors[k]; App.dirty = true; if (el.tagName === 'SELECT') App.render(); },
      cbBilling: (el, v) => { S.cb.billing = v; App.render(); },
      cbCls: (el, v) => { S.cb.cls = v; App.render(); },
      cbSame: (el, v) => { S.cb.sameV = v; S.cb.sameFor = S.cb.brandName.trim(); delete S.errors.same; App.dirty = true; App.render(); },
      cbMode: (el, v) => { S.cb.mode = v; S.errors = {}; App.render(); },
      consultToStore: () => {
        const a = app();
        App.storePrefill = { from: a.id, name: a.consult.org || a.name || '', owner: a.owner || '', phone: a.consult.contact || '', billingType: App.isMobileConsult(a) ? '수수료형' : null };
        App.dirty = false;
        location.hash = '#/stores/new';
      },
      consultApprove: async () => {
        const a = app();
        const b = S.cb;
        /* 기본은 QR오더 소속. 기업이나 브랜드 아래로 묶어야 할 때만 새로 등록한다 (2026-12-11) */
        if (b.mode === 'qr') {
          const okQr = await App.modal({ title: '상담 신청을 승인할까요?', body: 'QR오더 소속으로 승인해요. 매장은 사장님이 가입하시면 QR오더 아래로 들어와요', ok: '승인' });
          if (!okQr) return;
          D.applications.splice(D.applications.indexOf(a), 1);
          App.dirty = false;
          App.toast('QR오더 소속으로 승인했어요');
          location.hash = '#/applications';
          return;
        }
        const e = {};
        if (b.companyId === 'new') {
          if (!b.companyName.trim()) e.companyName = '기업명을 넣어 주세요';
          if (!/^\d{3}-\d{2}-\d{5}$/.test(b.bizNo)) e.bizNo = '000-00-00000 형식으로 넣어 주세요';
          else if (D.companies.some((c) => c.bizNo === b.bizNo)) e.bizNo = '이미 등록한 기업이니 목록에서 골라 주세요';
        }
        if (!b.brandName.trim()) e.brandName = '브랜드명을 넣어 주세요';
        else if (b.companyId && b.companyId !== 'new' && D.brands.some((x) => x.companyId === b.companyId && x.name === b.brandName.trim())) e.brandName = '이 기업에 같은 이름의 브랜드가 있어요';
        /* 같은 이름의 기업이 있으면 막지 않고 묻는다. 같은 기업인지는 운영자가 판단한다 (2026-12-15) */
        const sameCo = !b.companyId ? D.companies.find((c) => c.name === b.brandName.trim()) : null;
        const sameV = sameCo && b.sameFor === b.brandName.trim() ? b.sameV : '';
        if (sameCo && !sameV) e.same = '이 기업의 브랜드인지 골라 주세요';
        else if (sameCo && sameV === 'new' && !/^\d{3}-\d{2}-\d{5}$/.test(b.bizNo)) e.bizNo = '000-00-00000 형식으로 넣어 주세요';
        else if (sameCo && sameV === 'new' && D.companies.some((c) => c.bizNo === b.bizNo)) e.bizNo = sameCo.bizNo === b.bizNo ? '이미 등록한 기업이니 이 기업 아래에 두기를 골라 주세요' : `${D.companies.find((c) => c.bizNo === b.bizNo).name} 기업의 사업자등록번호예요`;
        else if (sameCo && sameV === 'use' && D.brands.some((x) => x.companyId === sameCo.id && x.name === b.brandName.trim())) e.brandName = '이 기업에 같은 이름의 브랜드가 있어요';
        S.errors = e;
        if (Object.keys(e).length) return App.render();
        const companyLabel = b.companyId === 'new' ? b.companyName.trim() : b.companyId ? App.company(b.companyId).name : b.brandName.trim();
        const ok = await App.modal({ title: '상담 신청을 승인할까요?', body: sameCo && sameV === 'new' ? `${companyLabel} 기업을 새로 만들고 그 아래에 ${b.brandName.trim()} 브랜드를 등록해요` : `${companyLabel} 기업 아래에 ${b.brandName.trim()} 브랜드를 등록해요`, ok: '등록 후 승인', irreversible: true });
        if (!ok) return;
        let companyId = b.companyId;
        if (companyId === 'new') {
          companyId = 'c' + (D.companies.length + 10);
          D.companies.unshift({ id: companyId, name: b.companyName.trim(), bizNo: b.bizNo, billing: b.billing });
        } else if (!companyId && sameCo && sameV === 'use') {
          companyId = sameCo.id;
        } else if (!companyId) {
          /* 기업을 정하지 않으면 브랜드명과 같은 이름으로 기업을 만든다 */
          companyId = 'c' + (D.companies.length + 10);
          D.companies.unshift({ id: companyId, name: b.brandName.trim(), bizNo: sameCo && sameV === 'new' ? b.bizNo : '', billing: '매장별 청구' });
        }
        const brandId = 'b' + (D.brands.length + 10);
        D.brands.unshift({ id: brandId, salesRate: 0, name: b.brandName.trim(), companyId, defaultClass: b.cls });
        D.applications.splice(D.applications.indexOf(a), 1);
        App.dirty = false;
        App.toast(`${b.brandName.trim()} 브랜드를 등록하고 승인했어요`);
        location.hash = '#/brands';
      },
      hideOpen: () => { S.hide = { text: '' }; App.render(); },
      hideCancel: () => { S.hide = null; delete S.errors.hide; App.dirty = false; App.render(); },
      hideText: (el, v) => { S.hide.text = v; delete S.errors.hide; App.dirty = true; },
      hideSave: () => {
        if (!S.hide.text.trim()) { S.errors.hide = '숨기는 사유를 넣어 주세요'; return App.render(); }
        const a = app();
        a.hidden = true;
        App.appLog(a, '숨김', S.hide.text.trim());
        S.hide = null; App.dirty = false;
        App.toast('목록에서 숨겼어요');
        App.render();
      },
      unhide: async () => {
        const ok = await App.modal({ title: '이 신청을 다시 보일까요?', body: '가입 신청 목록의 반려 칩에 다시 보여요', ok: '다시 보이기' });
        if (!ok) return;
        const a = app();
        a.hidden = false;
        App.appLog(a, '숨김 해제', '목록에 다시 보이게 했어요');
        App.toast('다시 보이게 했어요');
        App.render();
      },
      noteOpen: () => { S.note = { text: '' }; App.render(); },
      noteCancel: () => { S.note = null; delete S.errors.note; App.dirty = false; App.render(); },
      noteText: (el, v) => { S.note.text = v; delete S.errors.note; App.dirty = true; },
      noteSave: () => {
        if (!S.note.text.trim()) { S.errors.note = '내용을 넣어 주세요'; return App.render(); }
        App.appLog(app(), '운영팀 기록', S.note.text.trim());
        S.note = null; App.dirty = false;
        App.toast('기록을 남겼어요');
        App.render();
      },
      rejectOpen: () => { S.reject = { text: '' }; App.render(); },
      rejectCancel: () => { S.reject = null; delete S.errors.reject; App.render(); },
      rejectText: (el, v) => { S.reject.text = v; delete S.errors.reject; },
      rejectSend: async () => {
        if (!S.reject.text.trim()) { S.errors.reject = '반려 사유를 넣어 주세요'; return App.render(); }
        const ok = await App.modal({ title: '이 신청을 반려할까요?', body: '반려 칩으로 옮기고 사장님에게 사유를 알림톡으로 보내요', ok: '반려', danger: true });
        if (!ok) return;
        const a = app();
        a.status = '반려';
        App.appLog(a, '반려', S.reject.text.trim());
        App.appLog(a, '알림톡', '반려 사유를 알림톡으로 보냈어요', '자동 발송');
        a.rejectReason = S.reject.text.trim();
        S.reject = null; App.dirty = false;
        App.toast('반려하고 사유를 알림톡으로 보냈어요');
        App.render();
      },
      approve: async () => {
        const a = app();
        const d = S.d;
        const e = {};
        if (!d.brandId) e.brandId = '소속 브랜드를 골라 주세요';
        if ((d.billingType === '수수료형' || a.payTiming === '주문할 때 결제' || !a.opForm) && !d.policy) e.policy = '수수료 정책을 골라 주세요';
        if (d.billingType !== '구독형') {
          if (!d.start || !d.end) e.start = '시작일 및 종료일을 넣어 주세요';
          else if (d.start > d.end) e.start = '시작일이 종료일보다 늦어요';
          if (!d.reason.trim()) e.reason = '사유를 넣어 주세요';
          if (d.billingType === '단기 계약' && App.prepaidErr(d.prepaid)) e.prepaid = App.prepaidErr(d.prepaid);
        }
        S.errors = e;
        if (Object.keys(e).length) { App.render(); App.toast('빠진 칸을 채워 주세요', 'bad'); return; }
        const code = App.nextStoreCode();
        const ok = await App.modal({ title: '이 신청을 승인할까요?', body: a.loginId ? `매장식별코드 ${App.josa(code, '을', '를')} 발급하고 매장 목록에 올려요` : `매장식별코드 ${App.josa(code, '을', '를')} 발급하고 사장님 계정 ${App.josa(code.toLowerCase(), "을", "를")} 만들어요. 사장님 휴대폰으로 접속 안내 알림톡을 보내요`, ok: '승인', irreversible: true });
        if (!ok) return;
        const plan = D.plans.find((p) => p.name === d.plan);
        const [attrType, attrId] = d.salesAttr.split(':');
        /* 후불 결제 흐름 개발 전에는 새 매장에 후불을 열지 않는다. 선불을 원한 신청은 선불로 승인하고 선불 결제 신청 단계를 대기로 둔다 (2026-12-16 결정) */
        const preLater = false;
        /* 셀프 가입은 가입 때 받은 요금제, 카드, 서류로 매장을 만들고 운영팀이 정한 소속 및 과금만 덮는다 (2026-12-16 결정) */
        const self = a.signup && a.signup.instant ? App.signupStore(a.signup, code) : null;
        const s = self ? Object.assign(self, {
          brandId: d.brandId, cls: d.cls, tier: d.tier, manageOrg: d.manageOrg, billingType: d.billingType, policyId: d.policy && d.policy !== 'inherit' ? d.policy : null,
          salesAttr: attrType === 'direct' ? { type: 'direct' } : { type: attrType, id: attrId },
          plan: d.billingType === '구독형' ? { ...plan } : null, payMethod: d.billingType === '구독형' ? self.payMethod : null,
          stages: self.stages.map((x, i) => (i === 4 && d.billingType !== '구독형' ? 'na' : x)),
          contract: d.billingType !== '구독형' ? { start: d.start, end: d.end, reason: d.reason.trim(), approver: App.me().name, prepaid: d.billingType === '단기 계약' ? App.prepaidVal(d.prepaid) : null } : undefined,
        }) : {
          code, name: a.storeName, signName: a.storeName, bizNo: a.bizNo, subBizNo: a.subBizNo || '', brandId: d.brandId, groupIds: [], cls: d.cls, billingType: d.billingType,
          opForm: a.opForm, payTiming: preLater ? '나중에 결제' : a.payTiming, stages: a.stages.map((x, i) => (i === 4 ? (d.billingType !== '구독형' ? 'na' : 'wait') : i === 5 ? (preLater || a.payTiming !== '주문할 때 결제' ? 'na' : 'wait') : x)),
          installDate: null, bizStatus: '영업중', payStatus: '-', plan: d.billingType === '구독형' ? { ...plan } : null, payMethod: d.billingType === '구독형' ? '결제수단 등록 전' : null,
          tier: d.tier, policyId: d.policy && d.policy !== 'inherit' ? d.policy : null, overrides: {}, feePending: null,
          salesAttr: attrType === 'direct' ? { type: 'direct' } : { type: attrType, id: attrId }, manageOrg: d.manageOrg,
          owner: a.owner, phone: a.phone, contactHours: '-', address: '-', pos: '사용 안 함', loginId: a.loginId || code.toLowerCase(), pwTemp: !a.loginId,
          createdAt: App.TODAY, training: null, qrShip: null, serviceStatus: '이용 중', bills: [], logs: [],
          contract: d.billingType !== '구독형' ? { start: d.start, end: d.end, reason: d.reason.trim(), approver: App.me().name, prepaid: d.billingType === '단기 계약' ? App.prepaidVal(d.prepaid) : null } : undefined,
        };
        D.stores.unshift(s);
        App.addLog(s, '상태 변경', `가입 신청 ${App.josa(a.id, '을', '를')} 승인했어요`);
        if (self) App.addLog(s, '보낸 메시지', '가입 승인 알림톡을 보냈고 사장님이 가입 때 정한 아이디로 사장님사이트에 로그인할 수 있어요');
        if (s.stages[5] === 'wait' && s.payTiming === '주문할 때 결제') App.addLog(s, '보낸 메시지', '선불 신청 페이지 링크를 알림톡으로 보냈고 사장님이 사업자등록증, 통장 사본, 대표자 신분증을 올리면 결제사 심사를 진행해요');
        /* 대리점 신청과 브랜드 요청은 승인할 때 사장님 계정을 만든다. 직접 등록과 같은 규칙 (2026-12-14 결정) */
        if (s.pwTemp) App.addLog(s, '보낸 메시지', `사장님 계정 ${App.josa(s.loginId, "을", "를")} 만들고 접속 안내 알림톡을 보냈어요`);
        if (a.fromSignup) App.saveSignupStore(a.id, s);
        D.applications.splice(D.applications.indexOf(a), 1);
        App.dirty = false;
        App.toast(`승인하고 매장식별코드 ${App.josa(code, '을', '를')} 발급했어요`);
        location.hash = `#/stores/${code}`;
      },
    },
  };
})();
