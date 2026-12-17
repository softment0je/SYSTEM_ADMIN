/* 1. 매장 목록
   필터는 결과를 좁히는 조건일 뿐 필수가 아니다. 브랜드를 고르지 않고 매장명만으로도 바로 찾는다.
   표의 열 값은 웬만하면 모두 상세 검색 조건으로도 쓸 수 있게 둔다 */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;
  const PAGE = 50;
  const EMPTY_F = {
    q: '', company: '', brand: '', cls: '', billing: '', biz: '', svc: '',
    stage: '', tid: '', pay: '', payWay: '', regKind: '', regBy: '', installFrom: '', installTo: '', feeMin: '', feeMax: '',
  };
  /* d, qkD 는 칸에 넣고 있는 조건, f, qk 는 '검색'을 눌러 적용한 조건. 칸을 바꿀 때마다 찾지 않는다 (2026-12-10) */
  const S = { f: { ...EMPTY_F }, d: { ...EMPTY_F }, open: true, chip: '전체', page: 1, hidden: new Set(['fee', 'regKind', 'regBy']), colQ: '', qk: 'name', qkD: 'name' };
  const isDirty = () => S.qkD !== S.qk || JSON.stringify(S.d) !== JSON.stringify(S.f);
  /* 검색어는 무엇으로 찾을지 먼저 고르고 한 칸에 넣는다 (2026-12-08) */
  const QKEYS = [['name', '매장명', (s) => s.name], ['code', '매장식별코드', (s) => s.code], ['bizNo', '사업자등록번호', (s) => s.bizNo], ['owner', '대표자명', (s) => s.owner], ['phone', '연락처', (s) => s.phone]];

  /* 칩은 손이 가야 하는 매장만 바로 거른다. 영업 상태는 상세 검색에서만 고른다 (2026-12-08 결정) */
  const CHIPS = ['전체', '결제 실패', '설치 미완료', '미주문', '계약 만료'];
  const CHIP_TEST = {
    전체: () => true,
    '결제 실패': (s) => s.payStatus === '결제 실패',
    '설치 미완료': (s) => !s.installDate,
    /* 미주문 매장 화면과 같은 기준: 설치했고 첫 주문이 아직 없는 매장 */
    미주문: (s) => !!s.installDate && s.serviceStatus !== '해지' && s.stages[7] !== 'na' && !s.firstOrderAt,
    '계약 만료': (s) => App.contractExpired(s),
    /* 대시보드 결제 할 일에서 들어올 때만 칩 줄에 붙는다 */
    ...App.payTodo,
  };

  /* 매장식별코드, 기업, 브랜드명, 매장명 네 열은 고정해 좌우로 넘겨도 어느 매장인지 보인다. 이 넷은 숨길 수 없다
     나머지 열은 열 설정에서 눈 아이콘으로 숨기고 보인다. 수수료율은 처음에 숨겨 둔다 */
  const PINNED = ['no', 'code', 'company', 'brand', 'name'];
  /* 결제 방식, 등록구분, 등록주체 (시스템관리자 매장정보 목록, 2026-12-14) */
  const payWay = (s) => (s.payTiming === '주문할 때 결제' ? '선불' : s.payTiming === '나중에 결제' ? '후불' : '정하기 전');
  const regKind = (s) => (s.direct ? '직접 등록' : '가입 신청');
  const regBy = (s) => (s.direct ? '운영팀' : s.manageOrg && s.manageOrg !== '서비스운영팀' ? '대리점' : '사장님');
  const feeText = (s) => { const f = App.feeOf(s); return f.applies ? fmt.pct(f.total) : '-'; };
  const allColumns = () => [
    { key: 'no', label: '순번', width: 56, num: true, seq: true, render: (s) => S.rowNo.get(s.code) },
    { key: 'code', label: '매장식별코드', width: 112, tnum: true },
    { key: 'company', label: '기업', width: 128, render: (s) => App.company(App.brand(s.brandId).companyId).name },
    { key: 'brand', label: '브랜드명', width: 112, render: (s) => App.brand(s.brandId).name },
    { key: 'name', label: '매장명', width: 176, render: (s) => html`<a class="cell-link" href="#/stores/${s.code}">${s.name}</a>`, title: (s) => s.name },
    { key: 'cls', label: '매장 분류', width: 88 },
    { key: 'billingType', label: '과금 유형', width: 96 },
    { key: 'payWay', label: '결제 방식', width: 88, render: payWay },
    { key: 'regKind', label: '등록구분', width: 96, render: regKind },
    { key: 'regBy', label: '등록주체', width: 88, render: regBy },
    { key: 'bizStatus', label: '영업 상태', width: 96, render: (s) => ui.badge(s.bizStatus) },
    { key: 'stages', label: '운영 단계', width: 232, render: (s) => ui.stageText(s.stages, `#/stores/${s.code}/stages`) },
    { key: 'installDate', label: '설치일', width: 104, tnum: true, render: (s) => fmt.date(s.installDate) },
    { key: 'payStatus', label: '이용료 상태', width: 104, render: (s) => html`${ui.badge(App.payState(s))}${App.payFreeLine(s) ? html`<div class="sub">${App.payFreeLine(s)}</div>` : ''}` },
    { key: 'fee', label: '수수료율', width: 96, num: true, render: feeText },
  ];
  /* 결제 할 일 칩에서는 며칠 지났는지 보는 열을 매장명 뒤에 붙이고, 급한 매장부터 줄 세운다 (2026-12-14) */
  const ago = (d) => App.diffDays(d, App.TODAY);
  const TODO_COL = {
    '결제 링크 미결제': { key: 'linkOn', label: '결제 링크 보낸 날', width: 152, tnum: true, render: (s) => { const l = App.payLinkOf(s); return html`${fmt.date(l.sentOn)} <span class="sub">${ago(l.sentOn) ? `${ago(l.sentOn)}일 지남` : '오늘'}</span>`; }, sortBy: (s) => App.payLinkOf(s).sentOn, sortVal: (s) => App.payLinkOf(s).sentOn },
    '결제일 전 카드 미등록': { key: 'nextPayOn', label: '다음 결제일', width: 152, tnum: true, render: (s) => html`${fmt.date(s.nextPay)} <span class="sub">${ago(s.nextPay) ? `${-ago(s.nextPay)}일 남음` : '오늘'}</span>`, sortBy: (s) => s.nextPay, sortVal: (s) => s.nextPay },
  };
  const columns = () => { const c = allColumns().filter((x) => !S.hidden.has(x.key)); const t = TODO_COL[S.chip]; if (t) c.splice(c.findIndex((x) => x.key === 'name') + 1, 0, t); return c; };

  const activeCount = () => Object.keys(EMPTY_F).filter((k) => S.f[k] !== '').length;
  const num = (v) => (v === '' || isNaN(Number(v)) ? null : Number(v));
  const rangeBad = () => ({
    install: S.d.installFrom && S.d.installTo && S.d.installFrom > S.d.installTo,
    fee: num(S.d.feeMin) != null && num(S.d.feeMax) != null && num(S.d.feeMin) > num(S.d.feeMax),
  });

  function filtered() {
    const f = S.f;
    const q = f.q.trim().toLowerCase().replace(/-/g, '');
    const qget = QKEYS.find(([k]) => k === S.qk)[2];
    const fmin = num(f.feeMin), fmax = num(f.feeMax);
    return D.stores.filter((s) => {
      const b = App.brand(s.brandId);
      if (q && !String(qget(s) || '').toLowerCase().replace(/-/g, '').includes(q)) return false;
      if (f.company && b.companyId !== f.company) return false;
      if (f.brand && s.brandId !== f.brand) return false;
      if (f.cls && s.cls !== f.cls) return false;
      if (f.payWay && payWay(s) !== f.payWay) return false;
      if (f.regKind && regKind(s) !== f.regKind) return false;
      if (f.regBy && regBy(s) !== f.regBy) return false;
      if (f.billing && s.billingType !== f.billing) return false;
      if (f.biz && s.bizStatus !== f.biz) return false;
      if (f.svc && s.serviceStatus !== f.svc) return false;
      if (f.stage) {
        const info = App.stageInfo(s.stages);
        if (f.stage === 'all-done' ? info.now !== -1 : info.nowName !== f.stage) return false;
      }
      if (f.tid && (f.tid === '있음') !== !!((App.pgOf(s) || {}).kiccTid)) return false;
      if (f.pay && (f.pay === '해당 없음' ? App.payState(s) !== '-' : App.payState(s) !== f.pay)) return false;
      if (f.installFrom && (!s.installDate || s.installDate < f.installFrom)) return false;
      if (f.installTo && (!s.installDate || s.installDate > f.installTo)) return false;
      if (fmin != null || fmax != null) {
        const fee = App.feeOf(s);
        if (!fee.applies) return false;
        if (fmin != null && fee.total < fmin) return false;
        if (fmax != null && fee.total > fmax) return false;
      }
      return true;
    });
  }

  function searchPanel() {
    const f = S.d;
    const n = activeCount();
    const toggle = ui.button({ label: S.open ? '상세 검색 접기' : '상세 검색 펼치기', variant: 'ghost', size: 'sm', icon: S.open ? 'chevronUp' : 'chevronDown', action: 'toggle' });
    const reset = ui.button({ label: '조건 초기화', size: 'sm', icon: 'refresh', action: 'reset', disabled: n === 0 && !isDirty() });
    const search = ui.button({ label: '검색', size: 'sm', variant: 'primary', icon: 'search', action: 'search' });
    if (!S.open) {
      return html`<section class="search-panel" aria-label="상세 검색"><div class="search-summary"><p class="search-summary-text">${n ? html`검색 조건 <b class="tnum">${n}</b>개 적용 중` : '전체 매장'}</p><div class="btn-group">${reset}${toggle}</div></div></section>`;
    }
    const brands = D.brands.filter((b) => !f.company || b.companyId === f.company);
    const bad = rangeBad();
    const sel = (key, label, options, w = 'm') => ui.field({ label, forId: 'sl-' + key, control: ui.select({ id: 'sl-' + key, value: f[key], w, placeholder: '전체', on: 'f', options }) });
    const txt = (key, label, max, w, placeholder) => ui.field({ label, forId: 'sl-' + key, control: ui.input({ id: 'sl-' + key, value: f[key], w, max, placeholder, on: 'f' }) });
    const range = (from, to, type, w, suffix, error) => html`<div class="range">${ui.input({ id: 'sl-' + from, value: f[from], type, w, num: type !== 'date', suffix, on: 'f', label: '부터', max: type === 'date' ? null : 5 })}<span class="range-sep">~</span>${ui.input({ id: 'sl-' + to, value: f[to], type, w, num: type !== 'date', suffix, on: 'f', label: '까지', max: type === 'date' ? null : 5 })}</div>${ui.fieldMsg(error)}`;

    /* 5열에 세 줄로 모으고 칸은 칸 너비를 꽉 채운다 (2026-12-08) */
    return html`<section class="search-panel" aria-label="상세 검색"><div class="search-grid is-5">
      <div class="span-2">${ui.field({ label: '검색어', forId: 'sl-q', control: html`<div class="search-key">${ui.select({ id: 'sl-qk', value: S.qkD, w: 's', on: 'qk', label: '검색 기준', options: QKEYS.map(([k, l]) => ({ value: k, label: l })) })}${ui.input({ id: 'sl-q', value: f.q, w: 'full', max: 30, on: 'f' })}</div>` })}</div>
      ${sel('company', '기업', D.companies.map((c) => ({ value: c.id, label: c.name })))}
      ${sel('brand', '브랜드', brands.map((b) => ({ value: b.id, label: b.name })))}
      ${ui.field({ label: '수수료율', tip: ['결제 수수료를 받는 매장의 총 수수료율로 찾아요'], control: range('feeMin', 'feeMax', 'text', 'xs', '%', bad.fee ? '최솟값이 최댓값보다 커요' : null) })}
      ${sel('cls', '매장 분류', ['매장용', '행사용'], 's')}
      ${sel('billing', '과금 유형', ['구독형', '단기 계약', '무상', '수수료형'], 's')}
      ${sel('biz', '영업 상태', ['영업중', '일시중지', '영업종료'], 's')}
      ${sel('svc', '이용 상태', ['이용 중', '해지 예약', '해지'], 's')}
      ${ui.field({ label: '운영 단계', tip: ['지금 할 일 단계로 찾아요', '끝나지 않은 첫 단계가 지금 할 일이에요'], forId: 'sl-stage', control: ui.select({ id: 'sl-stage', value: f.stage, w: 'm', placeholder: '전체', on: 'f', options: [...App.STAGE_ORDER.map((i, k) => ({ value: App.STAGES[i], label: `${k + 1}. ${App.STAGES[i]}` })), { value: 'all-done', label: '모든 단계 완료' }] }) })}
      ${sel('tid', 'OffPG TID', ['있음', '없음'], 's')}
      ${sel('pay', '이용료 상태', [...App.PAY_STATES, '해당 없음'], 's')}
      ${sel('payWay', '결제 방식', ['선불', '후불', '정하기 전'], 's')}
      ${sel('regKind', '등록구분', ['가입 신청', '직접 등록'], 's')}
      ${sel('regBy', '등록주체', ['사장님', '대리점', '운영팀'], 's')}
      <div class="span-2">${ui.field({ label: '설치일', control: range('installFrom', 'installTo', 'date', 's', null, bad.install ? '시작일이 종료일보다 늦어요' : null) })}</div>
      <div class="search-actions span-2">${reset}${search}${toggle}</div>
    </div></section>`;
  }

  function columnPicker() {
    return ui.popover({
      key: 'sl-cols',
      trigger: ui.button({ label: '열 설정', icon: 'columns', action: 'app.popover', value: 'sl-cols', size: 'sm' }),
      body: html`<div class="col-picker">
        <span class="input-search">${ui.icon('search', 16)}${ui.input({ id: 'sl-colq', value: S.colQ, w: 'full', max: 20, on: 'colQ', label: '열 이름으로 찾기' })}</span>
        <p class="popover-title">열 표시</p>
        <div class="col-list">${allColumns().filter((c) => !S.colQ.trim() || c.label.includes(S.colQ.trim())).map((c) => {
          const pinned = PINNED.includes(c.key);
          const off = S.hidden.has(c.key);
          return pinned
            ? html`<div class="col-item is-pinned" title="고정 열이라 숨길 수 없어요"><span>${c.label}</span>${ui.icon('pin', 16)}</div>`
            : html`<button type="button" class="col-item${off ? ' is-off' : ''}" data-action="colEye" data-value="${c.key}" aria-pressed="${off ? 'false' : 'true'}" aria-label="${c.label} ${off ? '보이기' : '숨기기'}"><span>${c.label}</span>${ui.icon(off ? 'eyeOff' : 'eye', 16)}</button>`;
        })}</div>
      </div>`,
    });
  }

  App.screens.storeList = {
    menu: 'stores',
    title: '매장 목록',
    onEnter(ctx) {
      const q = ctx.query;
      /* 대시보드에서 숫자를 눌러 오면 그 칩으로 거른다 */
      if (q.chip && CHIP_TEST[q.chip]) { S.f = { ...EMPTY_F }; S.d = { ...EMPTY_F }; S.chip = q.chip; }
      if (q.company || q.brand) {
        S.f = { ...EMPTY_F, company: q.company || '', brand: q.brand || '' };
        if (S.f.brand && !S.f.company) S.f.company = App.brand(S.f.brand).companyId;
        S.d = { ...S.f };
        S.chip = '전체';
        S.open = true;
      }
      S.page = 1;
    },
    render(ctx) {
      const base = App.viewRows(ctx, filtered());
      const chipItems = CHIPS.includes(S.chip) ? CHIPS : [...CHIPS, S.chip];
      const counts = Object.fromEntries(chipItems.map((c) => [c, base.filter(CHIP_TEST[c]).length]));
      const rows = base.filter(CHIP_TEST[S.chip]);
      if (TODO_COL[S.chip]) { const by = TODO_COL[S.chip].sortBy; rows.sort((a, b) => (by(a) < by(b) ? -1 : by(a) > by(b) ? 1 : 0)); }
      const size = App.pageSize('stores', PAGE);
      const pg = App.paginate(App.presort('매장 목록', rows), S.page, size);
      S.rowNo = new Map(rows.map((x, i) => [x.code, i + 1]));
      S.page = pg.page;

      const empty = ctx.view === 'empty' && activeCount() === 0
        ? ui.empty({ text: '아직 운영매장이 없지만 가입 신청을 승인하면 여기에 쌓여요', action: ui.button({ label: '가입 신청 보기', href: '#/applications' }) })
        : ui.empty({ icon: 'search', text: '조건에 맞는 매장이 없으니 조건을 하나씩 풀어 보거나 매장명만으로 찾아 주세요', action: ui.button({ label: '조건 초기화', action: 'reset' }) });

      return html`<div class="page">
        ${ui.pageHead({ title: '매장 목록', actions: ui.button({ label: '매장 등록', icon: 'plus', variant: 'primary', href: '#/stores/new', disabled: !App.canEdit('stores'), why: '편집 권한이 있는 계정만 쓸 수 있어요' }) })}
        ${searchPanel()}
        <div class="list-bar">${ui.chips({ items: chipItems, active: S.chip, action: 'chip', counts })}${columnPicker()}</div>
        ${ui.tableCard({
          key: 'stores',
          viewport: true,
          table: ui.table({ columns: columns(), rows: pg.rows, rowKey: 'code', sticky: 5, rowHref: (s) => `#/stores/${s.code}`, empty, label: '매장 목록' }),
          total: rows.length, page: pg.page, pages: pg.pages, pageAction: 'page', size, sizeAction: 'pageSize',
        })}
      </div>`;
    },
    actions: {
      qk: (el, v) => { S.qkD = v; },
      f: (el, v) => {
        const key = el.id.slice(3);
        S.d[key] = v;
        if (key === 'company') {
          if (S.d.brand && v && App.brand(S.d.brand).companyId !== v) S.d.brand = '';
        }
        if (key === 'brand' && v) S.d.company = App.brand(v).companyId;
        if (el.tagName === 'SELECT') App.render();
      },
      search: () => { S.f = { ...S.d }; S.qk = S.qkD; S.page = 1; App.render(); },
      toggle: () => { S.open = !S.open; App.render(); },
      chip: (el, v) => { S.chip = v; S.page = 1; App.render(); },
      pageSize: (el) => { App.setPageSize('stores', el.value); S.page = 1; App.render(); },
      page: (el, v) => { S.page = Number(v); App.render(); const sc = document.querySelector('[data-keep-scroll="stores"]'); if (sc) sc.scrollTop = 0; },
      colEye: (el, k) => { if (PINNED.includes(k)) return; if (S.hidden.has(k)) S.hidden.delete(k); else S.hidden.add(k); App.render(); },
      colQ: (el, v) => { S.colQ = v; App.render(); },
      reset: () => {
        S.f = { ...EMPTY_F };
        S.d = { ...EMPTY_F };
        S.chip = '전체';
        S.page = 1;
        if (App.ctx.query.company || App.ctx.query.brand) location.hash = App.withQuery({ company: null, brand: null });
        else App.render();
      },
    },
  };
})();
