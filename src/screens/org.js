/* 5. 그룹관 관리 / 6. 기업, 브랜드 / 7. 대리점 관리 */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;
  const storesOfBrand = (id) => D.stores.filter((s) => s.brandId === id);
  const storesOfGroup = (id) => D.stores.filter((s) => s.groupIds.includes(id));
  const brandOpts = () => D.brands.map((b) => ({ value: b.id, label: b.name }));
  const companyOpts = () => D.companies.map((c) => ({ value: c.id, label: c.name }));

  /* 그룹관 이름, 설명, 배너, 노출 순서, 그룹관 매장은 브랜드가 운영하는 정보라 비즈사이트(biz.html)에서 수정한다 (기준서 0. 정보별 수정 위치, 2026-12-10)
     관리자사이트에서는 보기만 하고, 수정 버튼은 그 브랜드 권한의 비즈사이트를 연다 */
  /* 그룹관 이미지 3종과 규격은 QR-56 이미지 관리 체계 정리 기준을 따른다. 권장 크기는 개발팀 검토 중인 예시이고, 접속 팝업 이미지 규격은 아직 정하지 않았다 (2026-12-10) */
  const GROUP_IMGS = [
    { key: 'top', name: '그룹관 상단 배너', where: '그룹관 첫 화면 맨 위에 보여요', spec: '가로 1080px 이상, 세로 길이는 자유', cls: 'is-top' },
    { key: 'popup', name: '접속 팝업 이미지', where: '그룹관에 들어올 때 한 번 떠요', spec: '규격을 정하는 중이에요', cls: 'is-popup' },
    { key: 'strip', name: '공통 띠배너', where: '그룹관 매장마다 메뉴판 위에 같은 띠배너가 보여요', spec: '가로 6 : 세로 1 (1005 × 168px), 비율이 다르면 올릴 수 없어요', cls: 'is-strip' },
  ];
  /* 사장님사이트 보기처럼, 그룹관을 고치는 브랜드 권한의 비즈사이트를 새 탭으로 연다 (2026-12-11) */
  const bizHref = (brandId, path = '#/groups') => (brandId ? `biz.html?brand=${brandId}${path}` : `biz.html${path}`);
  const bizOpen = (brandId, path) => ui.button({ label: `${App.brand(brandId).name} 비즈사이트 보기`, icon: 'external', variant: 'primary', href: bizHref(brandId, path), target: '_blank' });
  const bizBtn = (label = '비즈사이트에서 수정', brandId, path) => ui.button({ label, icon: 'external', href: bizHref(brandId, path), target: '_blank' });

  /* ---------- 5. 그룹관 관리: 목록 ---------- */
  const NEW = { on: false, name: '', brandId: '', errors: {} };
  App.screens.groups = App.listScreen({
    id: 'gr', menu: 'groups', title: '그룹관 관리', rowKey: 'id', rowHref: (g) => `#/groups/${g.id}`,
    tip: ['그룹관은 매장 동작을 바꾸지 않아요', '이름, 설명, 배너, 그룹관 매장 및 노출 순서, 그룹관 전용 표시 정보만 가져요'],
    rows: () => D.groups,
    emptyText: '아직 만든 그룹관이 없어요. 푸드코트나 행사처럼 여러 매장을 한 화면에 묶을 때 만들어 주세요',
    emptyAction: bizBtn('비즈사이트에서 만들기', null, '#/pick'),
    headActions: () => bizBtn('비즈사이트에서 만들기', null, '#/pick'),
    above: () => (NEW.on ? ui.panel({
      title: '그룹관 만들기',
      actions: html`${ui.button({ label: '취소', action: 'newCancel' })}${ui.button({ label: '만들기', variant: 'primary', action: 'newSave' })}`,
      body: html`<div class="inline-fields">
        ${ui.field({ label: '그룹관명', forId: 'gn-name', control: ui.input({ id: 'gn-name', value: NEW.name, w: 'l', max: 30, on: 'newF', bad: !!NEW.errors.name }), error: NEW.errors.name })}
        ${ui.field({ label: '소속 브랜드', tip: ['그룹관에는 소속 브랜드의 매장만 넣을 수 있어요'], forId: 'gn-brandId', control: ui.select({ id: 'gn-brandId', value: NEW.brandId, on: 'newF', placeholder: '브랜드 선택', options: brandOpts(), bad: !!NEW.errors.brandId }), error: NEW.errors.brandId })}
      </div>`,
    }) : ''),
    filters: [
      { key: 'code', label: '그룹관번호', type: 'text', get: (g) => App.orgCode('group', g) },
      { key: 'name', label: '그룹관명', type: 'text', get: (g) => g.name },
      { key: 'brand', label: '소속 브랜드', type: 'select', options: brandOpts, get: (g) => g.brandId },
      { key: 'unified', label: '통합결제', type: 'select', options: ['사용', '사용 안 함'], get: (g) => (g.unified ? '사용' : '사용 안 함'), w: 's' },
      { key: 'count', label: '그룹관 매장 수', type: 'num', get: (g) => storesOfGroup(g.id).length, suffix: '곳' },
      { key: 'period', label: '운영 기간', type: 'text', get: (g) => g.period },
    ],
    columns: () => [
      { key: 'code', label: '그룹관번호', width: 128, tnum: true, render: (g) => App.orgCode('group', g) },
      { key: 'name', label: '그룹관명', width: 208, render: (g) => html`<a class="cell-link" href="#/groups/${g.id}">${g.name}</a>` },
      { key: 'brand', label: '소속 브랜드', width: 128, render: (g) => App.brand(g.brandId).name },
      { key: 'count', label: '그룹관 매장 수', width: 112, num: true, render: (g) => `${storesOfGroup(g.id).length}곳` },
      { key: 'period', label: '운영 기간', width: 216, tnum: true },
      { key: 'unified', label: '통합결제', width: 104, render: (g) => ui.badge(g.unified ? '사용' : '사용 안 함') },
    ],
    actions: {
      newOpen: () => { Object.assign(NEW, { on: true, name: '', brandId: '', errors: {} }); App.render(); },
      newCancel: () => { NEW.on = false; App.dirty = false; App.render(); },
      newF: (el, v) => { NEW[el.id.slice(3)] = v; delete NEW.errors[el.id.slice(3)]; App.dirty = true; App.render(); },
      newSave: () => {
        NEW.errors = {};
        if (!NEW.name.trim()) NEW.errors.name = '그룹관명을 넣어 주세요';
        else if (D.groups.some((g) => g.name === NEW.name.trim())) NEW.errors.name = '같은 이름의 그룹관이 있어요';
        if (!NEW.brandId) NEW.errors.brandId = '소속 브랜드를 골라 주세요';
        if (Object.keys(NEW.errors).length) return App.render();
        const id = 'g' + (Math.max(...D.groups.map((g) => Number(g.id.slice(1)))) + 1);
        D.groups.unshift({ id, name: NEW.name.trim(), brandId: NEW.brandId, period: '상시', alimtalk: D.alimtalkSets[0], unified: false, desc: '', display: '', banner: null });
        NEW.on = false; App.dirty = false;
        App.toast('그룹관을 만들었어요');
        location.hash = `#/groups/${id}`;
      },
    },
  });

  /* ---------- 5. 그룹관 관리: 상세 ---------- */
  const G = { id: null, edit: false, d: null, errors: {}, adding: false, pick: '', up: null, reason: '', pv: 'main' };

  /* 오른쪽 손님 화면 미리 보기: 그룹관 정보, 이미지 자리, 매장 노출 순서를 손님이 보는 모양으로 보여 준다 (2026-12-11) */
  function groupPreview(g, members) {
    const d = G.edit ? { ...g, ...G.d } : g;
    const slot = (cls, label) => html`<div class="gp-img ${cls}"><span>${label}</span></div>`;
    const first = members[0];
    const menu = html`<div class="gp-scroll">
        <div class="gp-menu-head"><span>${d.name}</span><b>${first ? first.name : '그룹관 매장'}</b></div>
        ${slot('is-strip', '공통 띠배너')}
        <div class="gp-cat"><b>대표 메뉴</b><b class="is-off">식사</b><b class="is-off">음료</b></div>
        <div class="gp-list">${['대표 메뉴 1', '대표 메뉴 2', '대표 메뉴 3', '대표 메뉴 4'].map((m) => html`<div class="gp-store"><i></i><div><b>${m}</b><span>9,000원</span></div></div>`)}</div>
      </div>`;
    const screen = G.pv === 'popup'
      ? html`<div class="gp-dim"></div><div class="gp-popup">${slot('is-popup', '접속 팝업 이미지')}<div class="gp-popup-foot"><span>오늘 그만 보기</span><b>닫기</b></div></div>`
      : '';
    return html`<aside class="gp-side" aria-label="손님 화면 미리 보기">
      <div class="gp-head"><h2>손님 화면</h2>${ui.segmented({ items: [{ value: 'main', label: '그룹관 화면' }, { value: 'popup', label: '접속 팝업' }, { value: 'menu', label: '매장 메뉴판' }], value: G.pv, action: 'pv', label: '미리 보기 화면' })}</div>
      <div class="gp-phone">${G.pv === 'menu' ? menu : html`<div class="gp-scroll">
        ${slot('is-top', '그룹관 상단 배너')}
        <div class="gp-info"><b>${d.name}</b>${d.desc ? html`<span>${d.desc}</span>` : ''}${d.display ? html`<span class="gp-display">${d.display}</span>` : ''}</div>
        <div class="gp-list">${members.length ? members.map((s) => html`<div class="gp-store${s.bizStatus === '영업중' ? '' : ' is-off'}"><i></i><div><b>${s.name}</b><span>${s.bizStatus === '영업중' ? '주문할 수 있어요' : '지금은 주문할 수 없어요'}</span></div></div>`) : html`<span class="gp-empty">넣은 매장이 없어요</span>`}</div>
      </div>`}${screen}</div>
    </aside>`;
  }
  const group = () => App.group(G.id);
  /* 그룹관 통합결제 (2026-12-11 결정, 2026-12-15 결정 88로 고침)
     그룹관에는 PG Key를 두지 않는다. 결제 받는 곳(g.payee)를 그룹관 매장, 브랜드, 기업 중에서 고르면, 통합결제 때 결제 받는 곳의 PG Key로 결제하고 결제 받는 곳이 정산을 받는다 */
  function upayOf(g) {
    const u = App.payeeOf(g);
    if (!u) return null;
    return { ...u, pg: u.keys ? (u.keys.methods ? App.pgSummary(u.keys) : u.keys.use) : null, no: u.bizNo };
  }
  App.groupUpay = upayOf;
  /* 매장 결제 연동이 끝났는지: 결제에 쓰는 PG사 키가 있는지로 본다 */
  const storePgDone = (s) => { const k = App.pgOf(s); return !!(k && String(k[k.use === 'NICE' ? 'nice' : 'kicc'] || '').trim()); };
  function upayChecks(g) {
    const members = storesOfGroup(g.id);
    const up = upayOf(g);
    const open = members.filter((s) => s.bizStatus === '영업중');
    const noPg = members.filter((s) => !storePgDone(s));
    /* 매장은 통합결제 그룹관 한 곳에만 들어간다 (2026-12-10 결정) */
    const multi = members.filter((s) => s.groupIds.length > 1);
    const few = (arr) => `${arr.slice(0, 3).map((s) => s.name).join(', ')}${arr.length > 3 ? ' 외' : ''}`;
    return [
      { label: '결제 받는 곳 고르기', ok: !!up, left: '' },
      /* 결제 받는 곳이 해지되거나 사용 중지되면 받을 곳 없는 결제가 생긴다 (2026-12-16 결정 89) */
      { label: '결제 받는 곳이 이용 중', ok: !!up && !App.payeeStop(up), left: !up ? '' : `${App.josa(up.name, '이', '가')} ${App.payeeStop(up)} 상태예요. 다른 결제 받는 곳을 고르거나 ${App.payeeStop(up) === '사용 중지' ? '사용 중지를 풀어' : '해지를 취소해'} 주세요` },
      { label: '결제 받는 곳의 결제 연동 마치기', ok: !!up && up.pgDone, left: !up ? '' : up.store ? html`<a href="${up.href}">${up.name} 결제 연동으로 가기</a>` : html`<a href="${up.href}">${up.kind} 목록</a>에서 ${up.name}의 '결제 연동 및 정산 계좌'로 넣을 수 있어요` },
      /* 정산 계좌: 매장은 사장님이 사장님사이트에서 등록한다. 브랜드 및 기업은 관리자사이트에서 넣는다 (부록 3 조건 3) */
      { label: '결제 받는 곳의 정산 계좌 등록하기', ok: !!up && up.accDone, left: !up ? '' : up.store ? `${up.name} 사장님이 사장님사이트 내 정보에서 등록할 수 있어요` : html`<a href="${up.href}">${up.kind} 목록</a>에서 ${up.name}의 '결제 연동 및 정산 계좌'로 넣을 수 있어요` },
      { label: '그룹관 매장 모두 결제 연동 마치기', ok: members.length > 0 && !noPg.length, left: !members.length ? '그룹관에 매장이 없어요' : `통합결제를 끄면 매장마다 다시 직접 받아요. 남은 매장 ${noPg.length}곳: ${few(noPg)}` },
      { label: '다른 그룹관에 함께 들어간 매장 빼기', ok: !multi.length, left: `남은 매장 ${multi.length}곳: ${few(multi)}` },
      { label: '그룹관 매장 모두 영업 끝내기', ok: !open.length, left: `영업 중에는 켜고 끌 수 없어요. 영업 중 ${open.length}곳: ${few(open)}` },
    ];
  }
  /* 매장 상세 결제 연동에서 쓴다: 이 매장이 통합결제 중인 그룹관 */
  App.unifiedGroupOf = (s) => {
    const g = D.groups.find((x) => x.unified && s.groupIds && s.groupIds.includes(x.id));
    return g ? { g, up: upayOf(g) } : null;
  };
  /* 결제 받는 곳 결제 연동 및 정산 계좌: 브랜드 및 기업에 넣는다. 결제 받는 곳으로 지정한 통합결제에만 쓴다 (2026-12-15 결정 88)
     결제 받는 곳으로 지정된 동안에는 비울 수 없다. 칸을 모두 채워야 저장한다 */
  const payeeCol = (type) => ({ key: 'payee', label: '결제 받는 곳', width: 136, render: (x) => { const n = App.payeeGroups(type, x.id).length; return n ? html`<a class="cell-link" href="#/groups">그룹관 ${n}곳</a>` : html`<span class="muted">-</span>`; } });
  const payAction = (type) => ({ label: '결제 연동 및 정산 계좌', action: 'payOpen', disabled: (x) => !App.canPgAdmin() || (type === 'brand' && x.id === 'b0') || (type === 'company' && x.id === 'c0'), why: (x) => (!App.canPgAdmin() ? '관리자 및 서비스운영 역할만 넣을 수 있어요' : '소프트먼트 직영은 결제 받는 곳으로 쓰지 않아요') });
  async function payOpen(type, id) {
    const ent = type === 'brand' ? App.brand(id) : App.company(id);
    const p = { use: 'KICC', kicc: '', nice: '', bizNo: '', bank: '', acct: '', holder: '', ...(ent.pay || {}) };
    /* 기업은 기업 정보의 사업자등록번호를 그대로 쓴다. 바꾸려면 '기업 정보 수정'에서 고친다 */
    if (type === 'company') p.bizNo = ent.bizNo || '';
    const gs = App.payeeGroups(type, id);
    const f = (label, key, val, w) => { const x = ui.field({ label, forId: 'py-' + key, control: ui.input({ id: 'py-' + key, value: val, w: w || 'm', max: 30 }) }); return x.s || x; };
    const sel = ui.field({ label: '결제 PG사', forId: 'py-use', control: ui.select({ id: 'py-use', value: p.use, w: 's', options: ['KICC', 'NICE'] }) });
    const bizF = type === 'company' ? (() => { const x = ui.field({ label: '사업자등록번호', forId: 'py-bizNo', control: ui.input({ id: 'py-bizNo', value: p.bizNo, w: 'm', disabled: true }) }); return x.s || x; })() : f('사업자등록번호', 'bizNo', p.bizNo);
    const content = `<div class="form-stack" style="display:grid;grid-template-columns:1fr 1fr;gap:var(--sp-12) var(--sp-16)">${bizF}${sel.s || sel}${f('PG Key', 'key', p[p.use === 'NICE' ? 'nice' : 'kicc'])}${f('은행', 'bank', p.bank)}${f('계좌번호', 'acct', p.acct)}${f('예금주', 'holder', p.holder)}</div>`;
    const v = await App.modal({
      title: `${ent.name} 결제 연동 및 정산 계좌를 저장할까요?`,
      body: gs.length ? `${gs.map((g) => g.name).join(', ')} 통합결제 주문을 이 PG Key로 결제하고 이 계좌로 정산해요. ${gs.some((g) => g.unified) ? '통합결제 중이라 저장한 뒤 들어오는 결제부터 바로 바뀌어요' : '통합결제를 켜면 이 값으로 받아요'}` : `${type === 'brand' ? '이 브랜드를' : '이 기업을'} 그룹관의 결제 받는 곳으로 지정하면 통합결제에 써요`,
      content, ok: '저장',
      onOk: (root) => {
        const val = (k) => root.querySelector('#py-' + k).value.trim();
        const bad = ['bizNo', 'key', 'bank', 'acct', 'holder'].filter((k) => !val(k) || (k === 'bizNo' && !/^\d{3}-\d{2}-\d{5}$/.test(val(k))));
        ['bizNo', 'key', 'bank', 'acct', 'holder'].forEach((k) => root.querySelector('#py-' + k).classList.toggle('is-bad', bad.includes(k)));
        if (bad.length) { App.toast(type === 'company' && bad.includes('bizNo') ? '기업 정보 수정에서 사업자등록번호를 먼저 넣어 주세요' : bad.includes('bizNo') && val('bizNo') ? '사업자등록번호를 000-00-00000 형식으로 넣어 주세요' : '모든 칸을 넣어 주세요', 'bad'); return false; }
        const use = val('use');
        return { use, kicc: use === 'KICC' ? val('key') : (p.kicc || ''), nice: use === 'NICE' ? val('key') : (p.nice || ''), bizNo: val('bizNo'), bank: val('bank'), acct: val('acct'), holder: val('holder') };
      },
    });
    if (!v) return;
    App.adminPatch((a) => { const box = type === 'brand' ? a.brands : a.companies; box[id] = { ...(box[id] || {}), pay: v }; });
    gs.forEach((g) => D.stores.filter((s) => s.groupIds.includes(g.id)).forEach((s) => App.addLog(s, '설정 변경', `결제 받는 곳 ${ent.name}의 결제 연동 및 정산 계좌를 바꿨어요`)));
    App.toast('결제 연동 및 정산 계좌를 저장했어요'); App.render();
  }
  App.screens.groupDetail = {
    menu: 'groups',
    title: (ctx) => (App.group(ctx.params.id) || {}).name || '그룹관 상세',
    key: (ctx) => ctx.params.id,
    onEnter(ctx) { Object.assign(G, { id: ctx.params.id, edit: false, d: null, errors: {}, adding: false, pick: '', up: null, reason: '', ptype: null }); },
    loading: () => html`<div class="page">${ui.pageHead({ back: { href: '#/groups', label: '그룹관 관리' }, title: '그룹관 상세' })}<div class="panel">${ui.loading({ rows: 6 })}</div></div>`,
    render(ctx) {
      const g = ctx.view === 'empty' ? null : group();
      const back = { href: '#/groups', label: '그룹관 관리' };
      if (!g) return html`<div class="page">${ui.pageHead({ back, title: '그룹관 상세' })}<div class="panel state-panel">${ui.empty({ text: '이 주소의 그룹관은 그룹관 관리 목록에 없어요', action: ui.button({ label: '그룹관 관리 보기', href: '#/groups' }) })}</div></div>`;
      const members = storesOfGroup(g.id);
      /* 통합결제는 그룹관 매장이 영업 중일 때 켜거나 끌 수 없다 (2026-12-10 결정) */
      const openNow = members.filter((s) => s.bizStatus === '영업중');
      const d = G.d;
      const info = G.edit
        ? html`<div class="form-grid">
            ${ui.formRow({ label: '그룹관명', forId: 'gd-name', control: ui.input({ id: 'gd-name', value: d.name, w: 'l', max: 30, on: 'd', bad: !!G.errors.name }), error: G.errors.name })}
            ${ui.formRow({ label: '운영 기간', forId: 'gd-period', control: ui.input({ id: 'gd-period', value: d.period, w: 'l', max: 30, on: 'd' }) })}
            ${ui.formRow({ label: '설명', forId: 'gd-desc', control: ui.input({ id: 'gd-desc', value: d.desc, w: 'xl', max: 60, on: 'd' }) })}
            ${ui.formRow({ label: '그룹관 전용 표시 정보', tip: ['손님 화면의 그룹관 안에서만 보여요'], forId: 'gd-display', control: ui.input({ id: 'gd-display', value: d.display, w: 'xl', max: 40, on: 'd' }) })}
          </div>`
        : ui.kv([
          { label: '그룹관번호', value: App.orgCode('group', g), num: true }, { label: '그룹관명', value: g.name }, { label: '소속 브랜드', value: App.brand(g.brandId).name }, { label: '운영 기간', value: g.period, num: true },
          { label: '설명', value: g.desc, span: 2 }, { label: '그룹관 전용 표시 정보', value: g.display, span: 2 },
        ], 4);
      const pool = storesOfBrand(g.brandId).filter((s) => !s.groupIds.includes(g.id) && s.serviceStatus !== '해지');
      const candidates = pool.filter((s) => !App.unifiedGroupOf(s));
      const lockedN = pool.length - candidates.length;
      const lockedMsg = lockedN ? ui.msg(`통합결제 중인 그룹관에 들어간 매장 ${lockedN}곳은 넣을 수 없어요`, 'info') : '';
      const addRow = G.adding ? html`<div class="inline-edit" style="margin-top:0;border-top:0;padding:0 0 var(--sp-16)"><div class="inline-edit-head"><h3>매장 추가</h3><div class="btn-group">${ui.button({ label: '취소', action: 'addCancel' })}${ui.button({ label: '추가', variant: 'primary', action: 'addSave', disabled: !G.pick })}</div></div>
        ${candidates.length ? ui.select({ id: 'gd-pick', value: G.pick, w: 'l', on: 'pick', placeholder: '매장 선택', options: candidates.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` })), label: '넣을 매장' }) : lockedN ? '' : ui.msg(`${App.brand(g.brandId).name} 소속 매장을 모두 넣었어요`, 'ok')}${lockedMsg}</div>` : '';
      return html`<div class="page">
        ${ui.pageHead({ back, title: g.name, actions: bizOpen(g.brandId, `#/groups/${g.id}`) })}
        <div class="gp-layout"><div class="stack">
          ${ui.panel({ title: '기본 정보', actions: bizBtn(undefined, g.brandId, `#/groups/${g.id}`), body: info })}
          ${ui.panel({ title: '그룹관 이미지', actions: bizBtn(undefined, g.brandId, `#/groups/${g.id}`), body: html`<div class="img-slots">${GROUP_IMGS.map((m) => html`<div class="img-slot"><strong>${m.name}${ui.tip([m.where])}</strong><span class="sub">${m.spec}</span><div class="img-box ${m.cls}">${ui.icon('upload', 20)}<span>${(g.images && g.images[m.key]) || '이미지가 없어요'}</span></div></div>`)}</div>` })}
          ${matchPanel(g, members)}
          ${upayPanel(g, members)}
          ${ui.panel({
            title: '그룹관 매장 및 노출 순서',
            tip: ['소속 브랜드의 매장만 넣을 수 있어요', '매장을 행사용으로 둔다고 따라오지 않아요'],
            actions: bizBtn(undefined, g.brandId, `#/groups/${g.id}`),
            flush: true,
            body: html`${G.adding ? html`<div style="padding:var(--sp-16) var(--sp-24)">${addRow}</div>` : ''}${ui.table({
              rows: members, rowKey: 'code', label: '그룹관 매장',
              empty: ui.empty({ text: '넣은 매장이 없어요. 비즈사이트에서 소속 브랜드 매장을 넣을 수 있어요' }),
              columns: [
                { key: 'order', label: '순서', width: 64, num: true, seq: true },
                ...ui.storeCols((s) => s.code, (s) => `#/stores/${s.code}`),
                { key: 'bizStatus', label: '영업 상태', width: 96, render: (s) => ui.badge(s.bizStatus) },
              ],
            })}`,
          })}
        </div>${groupPreview(g, members)}</div>
      </div>`;
    },
    actions: {
      pv: (el, v) => { G.pv = v; App.render(); },
      edit: () => { const g = group(); G.edit = true; G.d = { name: g.name, period: g.period, desc: g.desc, display: g.display }; App.render(); },
      cancel: () => { G.edit = false; G.errors = {}; App.dirty = false; App.render(); },
      d: (el, v) => { G.d[el.id.slice(3)] = v; delete G.errors[el.id.slice(3)]; App.dirty = true; if (el.tagName === 'SELECT') App.render(); },
      save: () => {
        if (!G.d.name.trim()) { G.errors.name = '그룹관명을 넣어 주세요'; return App.render(); }
        Object.assign(group(), { ...G.d, name: G.d.name.trim() });
        G.edit = false; App.dirty = false;
        App.toast('저장했어요');
        App.render();
      },
      upReason: (el, v) => { G.reason = v; delete G.errors.reason; },
      unified: async (el, v) => {
        const on = v === 'on';
        const g = group();
        const members = storesOfGroup(g.id);
        if (App.me().role !== 'admin') { App.toast('관리자 역할만 통합결제를 켜고 끌 수 있어요', 'info'); return; }
        const checks = upayChecks(g);
        if (on ? checks.some((c) => !c.ok) : !checks[checks.length - 1].ok) { App.toast(on ? '켜려면 위 항목을 모두 마쳐 주세요' : '그룹관 매장이 영업 중이라 끌 수 없어요', 'info'); return App.render(); }
        if (!G.reason.trim()) { G.errors.reason = '바꾸는 이유를 넣어 주세요'; return App.render(); }
        const up = upayOf(g);
        const ok = await App.modal(on
          ? { title: '통합결제를 켤까요?', body: `그룹관 매장 ${members.length}곳의 주문 돈을 모두 결제 받는 곳 ${up.name}(${up.kind})에서 받아요`, ok: '통합결제 켜기' }
          : { title: '통합결제를 끌까요?', body: `그룹관 매장 ${members.length}곳이 다시 각자 돈을 받아요`, ok: '통합결제 끄기', danger: true });
        if (!ok) return;
        g.unified = on;
        App.adminPatch((a) => { a.groups[g.id] = { ...(a.groups[g.id] || {}), unified: on }; });
        const reason = G.reason.trim();
        members.forEach((s) => App.addLog(s, '설정 변경', on ? `그룹관 통합결제 시작 (${g.name}, 결제 받는 곳 ${up.name} ${up.kind}): ${reason}` : `그룹관 통합결제 종료 (${g.name}), 매장 PG Key로 다시 결제: ${reason}`));
        G.reason = ''; G.errors = {};
        App.toast(on ? '통합결제를 켰어요' : '통합결제를 껐어요');
        App.render();
      },
      upExport: () => App.toast('매장별 매출 집계를 엑셀로 내려받았어요'),
      upPick: (el, val) => {
        const g = group();
        const [type, v] = String(val).split(':');
        const before = g.payee ? g.payee.type + g.payee.id : '';
        g.payee = { type, id: v };
        App.adminPatch((a) => { a.groups[g.id] = { ...(a.groups[g.id] || {}), payee: g.payee }; });
        if (v && type + v !== before) { const u = App.payeeOf(g); storesOfGroup(g.id).forEach((x) => App.addLog(x, '설정 변경', `그룹관 ${g.name} 결제 받는 곳을 ${u.kind} ${App.ro(u.name)} 정했어요`)); App.toast('결제 받는 곳을 정했어요'); }
        App.render();
      },
      banner: () => App.toast('프로토타입에서는 파일을 올리지 않아요', 'info'),
      addOpen: () => { G.adding = true; G.pick = ''; App.render(); },
      addCancel: () => { G.adding = false; App.render(); },
      pick: (el, v) => { G.pick = v; App.render(); },
      addSave: () => { const s = App.storeBy(G.pick); if (App.unifiedGroupOf(s)) { App.toast('통합결제 중인 그룹관에 들어간 매장이라 넣을 수 없어요', 'info'); return; } s.groupIds.push(G.id); G.adding = false; App.toast(`${App.josa(s.name, '을', '를')} 그룹관에 넣었어요`); App.render(); },
      remove: async (el, code) => {
        const s = App.storeBy(code);
        const ok = await App.modal({ title: '그룹관에서 제외할까요?', body: `${App.josa(s.name, '이', '가')} 이 그룹관 화면에 보이지 않아요`, ok: '그룹관에서 제외', danger: true });
        if (!ok) return;
        s.groupIds = s.groupIds.filter((x) => x !== G.id);
        /* 결제 받는 매장을 빼면 기본값인 브랜드로 돌아간다 */
        const gg = group(); if (gg.payee && gg.payee.type === 'store' && gg.payee.id === code) { gg.payee = { type: 'brand', id: gg.brandId }; App.adminPatch((a) => { a.groups[gg.id] = { ...(a.groups[gg.id] || {}), payee: gg.payee }; }); }
        App.toast('그룹관에서 제외했어요');
        App.render();
      },
    },
  };
  /* 매장 설정 일치 확인: 그룹관 매장은 결제 방식, 받을 주문, 주문 전 손님 확인 방식이 모두 같아야 한다
     매장 설정은 매장 한 곳에서만 바꾸고, 그룹관은 모아 보여 주기만 한다. 가장 많은 매장이 쓰는 값과 다른 칸을 빨간 글씨로 보여 준다 */
  function setupOf(s) {
    let st = null;
    try { st = JSON.parse(localStorage.getItem('qro.owner.' + s.code) || 'null'); } catch (e) { st = null; }
    const w = (s.ways && App.legacyWays(s.ways)) || (s.opForm === '포장하기' ? ['포장해 가요'] : s.opForm === '먹고가기' ? ['매장에서 먹고 가요'] : ['매장에서 먹고 가요', '포장해 가요']);
    const now = s.payTiming === '주문할 때 결제';
    const su = (st && st.setup) || { eat: s.opForm !== '비주문형' && (w.includes('매장에서 먹고 가요') || !w.length), take: s.opForm !== '비주문형' && (w.includes('포장해 가요') || s.opForm === '픽업' || s.opForm === '포장하기'), payEat: now ? 'now' : 'later', payTake: now ? 'now' : 'later' };
    /* 손님 로그인은 관리자사이트 매장 설정 값을 읽는다 (2026-12-16 기준서 '손님 로그인') */
    const en = { mode: App.loginOf(s).ask };
    return {
      kinds: [su.eat && '먹고가기', su.take && '포장'].filter(Boolean).join(', ') || '받지 않음',
      payEat: su.eat ? (su.payEat === 'now' ? '선불 결제' : '후불 결제') : '-',
      payTake: su.take ? (su.payTake === 'now' ? '선불 결제' : '후불 결제') : '-',
      entry: App.loginAskLabel(en.mode),
    };
  }
  function matchPanel(g, members) {
    if (!members.length) return '';
    const cols = [['kinds', '받을 주문'], ['payEat', '먹고가기 결제'], ['payTake', '포장 결제'], ['entry', '주문 전 손님 확인']];
    const rows = members.map((s) => ({ s, code: s.code, ...setupOf(s)}));
    const top = Object.fromEntries(cols.map(([k]) => { const c = {}; rows.forEach((r) => { c[r[k]] = (c[r[k]] || 0) + 1; }); return [k, Object.keys(c).sort((a, b) => c[b] - c[a])[0]]; }));
    const bad = (r, k) => r[k] !== top[k];
    const off = rows.filter((r) => cols.some(([k]) => bad(r, k))).length;
    const cell = (k) => (r) => (bad(r, k) ? html`<span class="cell-diff">${r[k]}</span>` : r[k]);
    return ui.panel({
      title: '매장 설정 일치 확인',
      tip: ['그룹관 매장의 설정을 모아 보여 줘요. 매장 설정은 매장에서 바꿔요', '가장 많은 매장이 쓰는 값과 다른 매장은 줄 전체에 색을 칠하고, 다른 값은 빨간 글씨로 보여요', '설정이 달라도 그룹관 QR은 그대로 쓸 수 있어요. 이 패널은 안내만 해요'],
      /* 설정이 달라도 그룹관 QR을 막지 않고 항상 보여 준다. 불일치는 안내만 한다 (2026-12-16 결정) */
      flush: true,
      body: html`<div class="flush-msg">${off ? ui.msg(`${members.length}곳 중 ${off}곳의 설정이 달라 손님이 매장마다 다른 방식으로 주문해요`, 'warn') : ui.msg(`${members.length}곳 모두 같은 설정이에요`, 'ok')}</div><div class="table-scroll" style="max-height:none">${ui.table({
        rows, rowKey: 'code', label: '매장 설정 일치 확인',
        /* 설정이 다른 매장은 줄 전체를 칠해 바로 눈에 띄게 한다 (2026-12-16 팀 미팅) */
        rowClass: (r) => (cols.some(([k]) => bad(r, k)) ? 'row-diff' : ''),
        columns: [
          ...ui.storeCols((r) => r.code, (r) => `#/stores/${r.code}`),
          ...cols.map(([k, l]) => ({ key: k, label: l, width: 136, render: cell(k) })),
        ],
      })}</div>`,
    });
  }
  function upayPanel(g, members) {
    const up = upayOf(g);
    const e = G.errors;
    const isAdmin = App.me().role === 'admin';
    const checks = upayChecks(g);
    const allOk = checks.every((c) => c.ok);
    const open = checks.find((c) => c.label === '그룹관 매장 모두 영업 끝내기');
    const canSwitch = g.unified ? open.ok : allOk;
    /* 통합결제: 그룹관 매장의 주문 돈을 결제 받는 곳 한 곳이 모두 받는 기능. 툴팁 없이 화면 글자만 읽고 알 수 있게 둔다 (2026-12-11, 2026-12-15 결정 88) */
    const now = g.unified && up
      ? html`<p class="up-now is-on">지금은 그룹관 매장 ${members.length}곳의 주문 돈을 모두 결제 받는 곳 <b>${up.name}</b>(${up.kind})에서 받아요</p>`
      : html`<p class="up-now">지금은 손님이 주문한 매장이 각자 돈을 받아요</p><p class="up-what">통합결제를 켜면 손님이 어느 매장에서 주문하든 돈은 결제 받는 곳 한 곳에서 받아요</p>`;
    /* 결제 받는 곳은 기본값이 그룹관의 브랜드이고, 드물게 그룹관 매장 한 곳을 고른다 (2026-12-16 기준서 '통합결제') */
    const cur = g.payee ? `${g.payee.type}:${g.payee.id}` : `brand:${g.brandId}`;
    const opts = [
      { value: `brand:${g.brandId}`, label: `${App.brand(g.brandId).name} (브랜드)` },
      ...(g.payee && g.payee.type === 'company' ? [{ value: cur, label: `${(App.company(g.payee.id) || {}).name} (기업)` }] : []),
      ...members.map((s) => ({ value: `store:${s.code}`, label: `${s.name} (그룹관 매장)` })),
    ];
    const lock = g.unified || !isAdmin;
    const pick = html`<div class="inline-fields">${ui.field({ label: '결제 받는 곳', forId: 'up-payee', control: html`<span class="btn-why" title="${g.unified ? '통합결제를 끈 뒤 바꿀 수 있어요' : !isAdmin ? '관리자만 바꿀 수 있어요' : ''}">${ui.select({ id: 'up-payee', value: cur, w: 'l', on: 'upPick', label: '결제 받는 곳', disabled: lock, options: opts })}</span>` })}</div>
      ${up ? ui.kv([
        { label: '구분', value: up.kind }, { label: '사업자등록번호', value: up.no || '-', num: true },
        { label: '결제 PG사', value: up.pg || '결제 연동 전' }, { label: '정산 계좌', value: up.store ? (up.accDone ? '사장님사이트에서 등록함' : '등록 전') : up.acct || '등록 전' },
      ], 4) : ''}`;
    const list = (items) => html`<ul class="up-list">${items.map((c) => html`<li class="${c.ok ? 'is-ok' : ''}">${ui.icon(c.ok ? 'check' : 'alert', 16)}<div><span>${c.label}</span>${!c.ok && c.left ? html`<small>${c.left}</small>` : ''}</div></li>`)}</ul>`;
    const todo = g.unified
      ? (open.ok ? '' : html`<h3 class="pg-sec">끄려면</h3>${list([open])}`)
      : html`<h3 class="pg-sec">켜려면 아래를 모두 마쳐 주세요 <span class="pg-sec-count">${checks.filter((c) => c.ok).length}/${checks.length}</span></h3>${list(checks)}`;
    const switchRow = html`<div class="pg-reason">
      ${ui.field({ label: '바꾸는 이유', forId: 'up-reason', control: ui.input({ id: 'up-reason', value: G.reason, w: 'xl', max: 100, on: 'upReason', bad: !!e.reason, disabled: !canSwitch || !isAdmin }), error: e.reason })}
      <div style="margin-top:var(--sp-12)">${ui.button({ label: g.unified ? '통합결제 끄기' : '통합결제 켜기', variant: g.unified ? undefined : 'primary', action: 'unified', value: g.unified ? 'off' : 'on', disabled: !canSwitch || !isAdmin, why: !isAdmin ? '관리자만 켜고 끌 수 있어요' : g.unified ? '그룹관 매장이 모두 영업을 끝내야 끌 수 있어요' : '위 항목을 모두 마쳐야 켤 수 있어요' })}</div>
    </div>`;
    return ui.panel({
      title: '통합결제',
      actions: g.unified ? ui.button({ label: '매장별 매출 내려받기', icon: 'download', action: 'upExport' }) : '',
      body: html`${now}${pick}${todo}${switchRow}`,
    });
  }
  /* 노출 순서는 매장 배열 순서로 흉내 낸다. 그룹관 매장이 차지한 자리에 새 순서대로 다시 채운다 */
  function applyOrder(codes) {
    const members = storesOfGroup(G.id);
    const slots = members.map((s) => D.stores.indexOf(s)).sort((a, b) => a - b);
    const ordered = codes.map((c) => members.find((s) => s.code === c));
    ordered.forEach((s, i) => { D.stores[slots[i]] = s; });
  }
  const rowCodes = (tbody) => [...tbody.querySelectorAll('[data-drag]')].map((b) => b.dataset.drag);
  function commit(tbody, before, focusCode) {
    const after = rowCodes(tbody);
    if (after.join() === before.join()) return;
    applyOrder(after);
    App.toast('노출 순서를 바꿨어요');
    App.render();
    if (focusCode) { const b = document.querySelector(`[data-drag="${focusCode}"]`); if (b) b.focus(); }
  }
  /* 손잡이를 끌어 위아래로 옮긴다. 놓는 순간 순서를 저장한다 */
  let drag = null;
  document.addEventListener('pointerdown', (ev) => {
    const h = ev.target.closest('.drag-handle');
    if (!h || ev.button !== 0) return;
    const row = h.closest('tr');
    ev.preventDefault();
    drag = { row, tbody: row.parentElement, before: rowCodes(row.parentElement), id: ev.pointerId };
    h.setPointerCapture(ev.pointerId);
    row.classList.add('is-dragging');
    document.body.classList.add('is-sorting');
  });
  document.addEventListener('pointermove', (ev) => {
    if (!drag || ev.pointerId !== drag.id) return;
    const rows = [...drag.tbody.children].filter((r) => r !== drag.row && r.querySelector('[data-drag]'));
    const next = rows.find((r) => { const b = r.getBoundingClientRect(); return ev.clientY < b.top + b.height / 2; });
    if (next) { if (drag.row.nextElementSibling !== next) drag.tbody.insertBefore(drag.row, next); }
    else if (drag.tbody.lastElementChild !== drag.row) drag.tbody.appendChild(drag.row);
  });
  const end = () => {
    if (!drag) return;
    const d = drag; drag = null;
    d.row.classList.remove('is-dragging');
    document.body.classList.remove('is-sorting');
    commit(d.tbody, d.before);
  };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
  /* 키보드로도 옮길 수 있게: 손잡이에서 위아래 화살표 */
  document.addEventListener('keydown', (ev) => {
    const h = ev.target.closest && ev.target.closest('.drag-handle');
    if (!h || (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown')) return;
    ev.preventDefault();
    const row = h.closest('tr'), tbody = row.parentElement, before = rowCodes(tbody);
    if (ev.key === 'ArrowUp' && row.previousElementSibling) tbody.insertBefore(row, row.previousElementSibling);
    if (ev.key === 'ArrowDown' && row.nextElementSibling) tbody.insertBefore(row.nextElementSibling, row);
    commit(tbody, before, h.dataset.drag);
  });

  /* ---------- 6. 기업 ---------- */
  const NC = { on: false, name: '', bizNo: '', billing: '매장별 청구', errors: {} };
  App.screens.companies = App.listScreen({
    id: 'co', menu: 'companies', title: '기업 목록', rowKey: 'id', rowHref: (c) => `#/stores?company=${c.id}`,
    tip: ['행을 누르면 이 기업 매장만 매장 목록에서 봐요'],
    rows: () => D.companies,
    emptyText: '등록한 기업이 없어요',
    headActions: () => ui.button({ label: '기업 추가', variant: 'primary', icon: 'plus', action: 'newOpen', disabled: NC.on }),
    above: () => (NC.on ? ui.panel({
      title: '기업 추가',
      actions: html`${ui.button({ label: '취소', action: 'newCancel' })}${ui.button({ label: '추가', variant: 'primary', action: 'newSave' })}`,
      body: html`<div class="inline-fields">
        ${ui.field({ label: '기업명', forId: 'nc-name', control: ui.input({ id: 'nc-name', value: NC.name, w: 'm', max: 30, on: 'newF', bad: !!NC.errors.name }), error: NC.errors.name })}
        ${ui.field({ label: '사업자등록번호', forId: 'nc-bizNo', control: ui.input({ id: 'nc-bizNo', value: NC.bizNo, w: 'm', max: 12, on: 'newF', bad: !!NC.errors.bizNo }), error: NC.errors.bizNo })}
        ${ui.field({ label: '청구 방식', control: ui.segmented({ items: [{ value: '매장별 청구', label: '매장별 청구' }, { value: '기업 일괄 청구', label: '기업 일괄 청구' }], value: NC.billing, action: 'newBilling', label: '청구 방식' }) })}
      </div>`,
    }) : ''),
    filters: [
      { key: 'code', label: '기업식별코드', type: 'text', get: (c) => App.orgCode('company', c) },
      { key: 'name', label: '기업명', type: 'text', get: (c) => c.name },
      { key: 'bizNo', label: '사업자등록번호', type: 'text', get: (c) => c.bizNo },
      { key: 'billing', label: '청구 방식', type: 'select', options: ['매장별 청구', '기업 일괄 청구'], get: (c) => c.billing },
      { key: 'stores', label: '소속 매장 수', type: 'num', suffix: '곳', get: (c) => D.stores.filter((s) => App.brand(s.brandId).companyId === c.id).length },
    ],
    columns: () => [
      { key: 'code', label: '기업식별코드', width: 128, tnum: true, render: (c) => App.orgCode('company', c) },
      { key: 'name', label: '기업명', width: 200, render: (c) => html`<a class="cell-link" href="#/stores?company=${c.id}">${c.name}</a>` },
      { key: 'bizNo', label: '사업자등록번호', width: 144, tnum: true, render: (c) => c.bizNo || html`<span class="muted">등록 전</span>` },
      { key: 'brands', label: '소속 브랜드 수', width: 128, num: true, render: (c) => `${D.brands.filter((b) => b.companyId === c.id).length}개` },
      { key: 'stores', label: '소속 매장 수', width: 120, num: true, render: (c) => `${D.stores.filter((s) => App.brand(s.brandId).companyId === c.id).length}곳` },
      { key: 'billing', label: '청구 방식', width: 136 },
      payeeCol('company'),
      { key: 'stopped', label: '사용 상태', width: 128, render: (c) => (c.stopped ? ui.badge('사용 중지') : ui.badge('사용')) },
    ],
    /* 관리자가 기업 소속 매장 전체를 사용 중지한다. 청구 방식과 관계없이 걸 수 있다 (2026-12-15 결정 78) */
    rowActions: () => {
      const admin = App.me().role === 'admin';
      return [{ label: '소속 매장 전체 사용 중지', action: 'coStop', disabled: (c) => !admin || !!c.stopped,
        why: (c) => (!admin ? '관리자 역할만 할 수 있어요' : c.stopped ? '이미 사용 중지한 기업이에요' : null) },
      /* 기업명과 사업자등록번호를 고친다. 브랜드명으로 자동 생성한 기업을 실제 기업명으로 바로잡는 용도 (2026-12-15 결정 86) */
      payAction('company'),
      { label: '기업 정보 수정', action: 'coEdit', disabled: () => !App.canEdit('companies'), why: () => (App.canEdit('companies') ? null : '보기만 할 수 있어요') },
      { label: '사용 중지 해제', action: 'coResume', disabled: (c) => !admin || !c.stopped, why: (c) => (!admin ? '관리자 역할만 할 수 있어요' : !c.stopped ? '사용 중지한 기업이 아니에요' : null) }];
    },
    actions: {
      coStop: async (el, id) => {
        const c = App.company(id);
        const list = D.stores.filter((s) => App.brand(s.brandId).companyId === id && s.serviceStatus !== '해지');
        const hit = App.unifiedPayeeHit({ companies: [id], brands: D.brands.filter((b) => b.companyId === id).map((b) => b.id), stores: list.map((s) => s.code) });
        if (hit) return App.toast(App.payeeLockMsg(hit), 'info');
        const reason = await App.stopAsk(`${c.name} 소속 매장 ${list.length}곳을 사용 중지할까요?`, '소속 매장 모두 새 주문을 받지 않고 이용료를 청구하지 않아요');
        if (!reason) return;
        const stopped = { at: App.TODAY, reason, by: App.me().name };
        App.adminPatch((a) => { a.companies[id] = { ...(a.companies[id] || {}), stopped }; });
        list.forEach((s) => App.addLog(s, '상태 변경', `${c.name} 기업 소속 매장 전체를 사용 중지했어요. 사유: ${reason}`));
        App.toast(`${list.length}곳을 사용 중지했어요`); App.render();
      },
      payOpen: (el, id) => payOpen('company', id),
      coEdit: async (el, id) => {
        const c = App.company(id);
        const f1 = ui.field({ label: '기업명', forId: 'ce-name', control: ui.input({ id: 'ce-name', value: c.name, w: 'xl', max: 30 }) });
        const f2 = ui.field({ label: '사업자등록번호', forId: 'ce-bizNo', control: ui.input({ id: 'ce-bizNo', value: c.bizNo || '', w: 'm', max: 12 }) });
        /* 청구 방식을 바꾸면 소속 매장마다 다음 결제일부터 새 방식으로 청구한다 (2026-12-16 A14) */
        const f3 = ui.field({ label: '청구 방식', forId: 'ce-billing', control: ui.select({ id: 'ce-billing', value: c.billing, w: 'm', options: ['매장별 청구', '기업 일괄 청구'] }) });
        const v = await App.modal({ title: `${c.name} 기업 정보를 고칠까요?`, body: '소속 브랜드 및 매장 화면에 바뀐 기업명이 보여요. 청구 방식을 바꾸면 매장마다 다음 결제일부터 바뀐 방식으로 청구해요', content: `${f1.s || f1}<div style="margin-top:var(--sp-12)">${f2.s || f2}</div><div style="margin-top:var(--sp-12)">${f3.s || f3}</div>`, ok: '저장', onOk: (root) => {
          const n = root.querySelector('#ce-name'); const bz = root.querySelector('#ce-bizNo');
          const name = n.value.trim(); const biz = bz.value.trim();
          n.classList.toggle('is-bad', !name);
          const bizBad = !!biz && (!/^\d{3}-\d{2}-\d{5}$/.test(biz) || D.companies.some((x) => x.id !== id && x.bizNo === biz));
          bz.classList.toggle('is-bad', bizBad);
          if (!name || bizBad) { App.toast(!name ? '기업명을 넣어 주세요' : '사업자등록번호를 000-00-00000 형식으로, 다른 기업과 겹치지 않게 넣어 주세요', 'bad'); return false; }
          return { name, bizNo: biz, billing: root.querySelector('#ce-billing').value };
        } });
        if (!v) return;
        const before = c.name; const oldBill = c.billing;
        const members = D.stores.filter((s) => App.brand(s.brandId).companyId === id && s.serviceStatus !== '해지');
        const prevWay = new Map(members.map((s) => [s.code, App.billPending(s) ? s.billPend.prev : oldBill]));
        App.adminPatch((a) => { a.companies[id] = { ...(a.companies[id] || {}), name: v.name, bizNo: v.bizNo, billing: v.billing }; });
        if (before !== v.name) members.forEach((s) => App.addLog(s, '상태 변경', `소속 기업명을 ${before}에서 ${App.ro(v.name)} 바꿨어요`));
        let changed = 0; let noCard = 0;
        if (oldBill !== v.billing) members.forEach((s) => {
          /* 매장 예외(매장별 청구로 둔 매장)는 그대로 둔다. 다음 결제일이 오늘 뒤인 매장만 그날까지 지금 방식으로 청구한다 */
          if (s.billOwn || s.billingType !== '구독형') return;
          if (s.nextPay && s.nextPay > App.TODAY && prevWay.get(s.code) !== v.billing) {
            s.billPend = { prev: prevWay.get(s.code), from: s.nextPay };
            changed += 1;
          } else s.billPend = null;
          App.syncPatch(s.code, (p) => { p.fields = { ...(p.fields || {}), billPend: s.billPend }; });
          if (v.billing === '매장별 청구' && (!s.payMethod || s.payMethod === '결제수단 등록 전')) noCard += 1;
          App.addLog(s, '상태 변경', `${v.name} 기업의 청구 방식을 ${oldBill}에서 ${App.ro(v.billing)} 바꿨어요${s.billPend ? `. 이용료는 ${fmt.date(s.nextPay)} 결제분부터 ${App.ro(v.billing)} 청구해요` : ''}`);
        });
        App.toast(oldBill !== v.billing ? `기업 정보를 고쳤어요. ${changed ? `${changed}곳은 다음 결제일부터 ${App.ro(v.billing)} 청구해요` : '청구 방식을 바꿨어요'}${noCard ? `. 카드가 없는 ${noCard}곳은 카드 등록이 필요해요` : ''}` : '기업 정보를 고쳤어요'); App.render();
      },
      coResume: async (el, id) => {
        const c = App.company(id);
        const list = D.stores.filter((s) => App.brand(s.brandId).companyId === id && s.serviceStatus !== '해지');
        const ok = await App.modal({ title: `${c.name} 소속 매장 사용 중지를 풀까요?`, body: `${list.length}곳이 새 주문을 다시 받고 이용료를 다시 청구해요`, ok: '해제' });
        if (!ok) return;
        App.adminPatch((a) => { a.companies[id] = { ...(a.companies[id] || {}), stopped: null }; });
        list.forEach((s) => App.addLog(s, '상태 변경', `${c.name} 소속 매장 사용 중지를 풀었어요`));
        App.toast('사용 중지를 풀었어요'); App.render();
      },
      newOpen: () => { Object.assign(NC, { on: true, name: '', bizNo: '', billing: '매장별 청구', errors: {} }); App.render(); },
      newCancel: () => { NC.on = false; App.dirty = false; App.render(); },
      newF: (el, v) => { NC[el.id.slice(3)] = v; delete NC.errors[el.id.slice(3)]; App.dirty = true; },
      newBilling: (el, v) => { NC.billing = v; App.render(); },
      newSave: () => {
        NC.errors = {};
        if (!NC.name.trim()) NC.errors.name = '기업명을 넣어 주세요';
        if (!/^\d{3}-\d{2}-\d{5}$/.test(NC.bizNo)) NC.errors.bizNo = '000-00-00000 형식으로 넣어 주세요';
        else if (D.companies.some((c) => c.bizNo === NC.bizNo)) NC.errors.bizNo = '이미 등록한 사업자등록번호예요';
        if (Object.keys(NC.errors).length) return App.render();
        D.companies.unshift({ id: 'c' + (D.companies.length + 10), name: NC.name.trim(), bizNo: NC.bizNo, billing: NC.billing });
        NC.on = false; App.dirty = false;
        App.toast('기업을 추가했어요');
        App.render();
      },
    },
  });

  /* ---------- 6. 브랜드 ---------- */
  const NB = { on: false, name: '', companyId: '', cls: '매장용', sameV: '', sameFor: '', bizNo: '', errors: {} };
  const nbSame = () => (!NB.companyId && NB.name.trim() ? D.companies.find((c) => c.name === NB.name.trim()) : null);
  /* 브랜드 영업 지급 수수료율: 브랜드마다 따로 둔다. 관리자만, 적용 시작 결제일자 및 사유를 받는다 (2026-12-08 결정) */
  const BRT = { id: null, d: null, errors: {} };
  /* 브랜드 무료 기간 일수: 소속 매장의 기본값. 비우면 기본 1개월, 사유 필수 (2026-12-08 결정) */
  /* 브랜드 기본 설정: 레거시 브랜드 config. 소속 매장 매장 설정의 기본값이고, 매장에서 따로 바꾼 값이 있으면 매장 값을 따른다 */
  const BCFG = App.BRAND_CFG;
  const BS = { id: null, d: null };
  function brandSetBox() {
    const b = App.brand(BS.id);
    const d = BS.d;
    return ui.panel({
      title: `${b.name} 기본 설정`, tip: ['소속 매장의 매장 설정 기본값이에요', '매장에서 따로 바꾼 값은 그대로 둬요'],
      /* 브랜드가 운영하는 정보라 비즈사이트에서 수정한다. 관리자사이트에서는 보기만 한다 (기준서 0. 정보별 수정 위치) */
      actions: html`${ui.button({ label: '닫기', action: 'bsCancel' })}${bizBtn(undefined, b.id, '#/brand')}`,
      body: html`<div class="inline-fields">
        ${BCFG.map(([k, l]) => ui.field({ label: l, control: ui.toggle({ checked: d[k], action: 'bsT', value: k, label: l, disabled: true }) }))}
      </div>`,
    });
  }
  /* 브랜드 기본 로그인 규칙 (기준서 '손님 로그인', 2026-12-16): 손님 로그인은 관리자사이트에서만 정한다
     매장을 만들 때 기본값으로 넣고, 그 뒤에는 매장 값을 덮어쓰지 않는다. 이미 있는 매장은 기준 매장 설정 복사로 맞춘다 */
  const BL = { d: null, errors: {} };
  const b0Login = () => (BS.id === 'b0' ? '' : brandLoginBox());
  function brandLoginBox() {
    const b = App.brand(BS.id);
    const cur = App.brandLoginOf(b);
    const can = App.canPgAdmin();
    const list = storesOfBrand(b.id).filter((s) => s.serviceStatus !== '해지');
    const same = cur ? list.filter((s) => App.loginSame(App.loginOf(s), cur)).length : 0;
    const d = BL.d;
    const FREE = App.LOGIN_FREE;
    let body;
    if (d) {
      body = html`<div class="form-grid">
        ${ui.formRow({ label: '로그인 받기', control: ui.segmented({ items: App.LOGIN_ASK, value: d.ask, action: 'blAsk', label: '로그인 받기' }) })}
        ${d.ask === 'login' ? ui.formRow({ label: '받을 수단', control: html`<div class="inline-row">${App.LOGIN_KINDS.map((k) => ui.checkbox({ id: 'bl-' + k.key, checked: d.kinds.includes(k.key), label: k.soon ? `${k.label} (${k.soon})` : k.label, on: 'blKind', value: k.key, disabled: !!k.soon }))}</div>`, error: BL.errors.list }) : ''}
        ${d.ask === 'login' ? ui.formRow({ label: '로그인 없이 주문', control: ui.segmented({ items: FREE, value: d.guest ? 'on' : 'off', action: 'blGuest', label: '로그인 없이 주문' }) }) : ''}
        ${d.ask === 'phone' ? ui.formRow({ label: '번호 없이 주문', control: ui.segmented({ items: FREE, value: d.phoneSkip ? 'on' : 'off', action: 'blSkip', label: '번호 없이 주문' }) }) : ''}
      </div>`;
    } else if (cur) {
      body = ui.kv([
        { label: '로그인 받기', value: App.loginAskLabel(cur.ask) },
        { label: '받을 수단', value: cur.ask === 'login' ? App.loginLabel(cur.kinds) : '-' },
        ...(cur.ask === 'login' ? [{ label: '로그인 없이 주문', value: cur.guest ? '할 수 있음' : '할 수 없음' }] : []),
        ...(cur.ask === 'phone' ? [{ label: '번호 없이 주문', value: cur.phoneSkip ? '할 수 있음' : '할 수 없음' }] : []),
        { label: '기본값과 같은 매장', value: `${fmt.num(same)}곳`, num: true },
        { label: '기본값과 다른 매장', value: `${fmt.num(list.length - same)}곳`, num: true },
      ], 4);
    } else {
      body = html`<span class="muted">브랜드 기본값을 정하지 않았어요. 새 매장은 로그인을 받지 않는 값으로 시작해요</span>`;
    }
    return ui.panel({
      title: '손님 로그인 기본값',
      tip: ['이 브랜드로 새 매장을 만들 때 손님 로그인 처음 값으로 넣어요', '이미 있는 매장은 바뀌지 않아요. 맞추려면 기준 매장 설정 복사를 써요'],
      actions: d
        ? html`${ui.button({ label: '취소', action: 'blCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'blSave' })}`
        : ui.button({ label: cur ? '수정' : '기본값 정하기', action: 'blOpen', disabled: !can, why: '관리자 및 서비스운영 역할만 정할 수 있어요' }),
      body,
    });
  }
  /* 브랜드 결제 연동: 통합결제 결제 받는 곳으로 쓰는 PG Key 및 정산 계좌. 값은 보여 주지 않고 등록 상태만 보여 준다 (2026-12-16 기준서 '통합결제') */
  function brandPayBox() {
    const b = App.brand(BS.id);
    const p = b.pay || {};
    const keyOn = !!String(p[p.use === 'NICE' ? 'nice' : 'kicc'] || '').trim();
    const st = (on) => (on ? ui.badge('등록됨', 'ok') : ui.badge('등록 전'));
    const gs = App.payeeGroups('brand', b.id);
    return ui.panel({
      title: '결제 연동',
      tip: ['통합결제 그룹관의 결제 받는 곳이 이 브랜드일 때 써요', '키와 계좌 값은 이 화면에 보여 주지 않아요'],
      actions: b.id === 'b0' ? '' : ui.button({ label: '결제 연동 및 정산 계좌', action: 'payOpen', value: b.id, disabled: !App.canPgAdmin(), why: '관리자 및 서비스운영 역할만 넣을 수 있어요' }),
      body: ui.kv([
        { label: '브랜드 PG Key', value: st(keyOn) },
        { label: '정산 계좌', value: st(!!p.acct) },
        { label: '결제 받는 그룹관', value: gs.length ? gs.map((g) => g.name).join(', ') : '-', span: 2 },
      ], 4),
    });
  }
  const BFD = { id: null, d: null, errors: {} };
  function brandFreeBox() {
    const b = App.brand(BFD.id);
    const d = BFD.d;
    const e = BFD.errors;
    return ui.panel({
      title: `${b.name} 무료 기간 일수`,
      actions: html`${ui.button({ label: '취소', action: 'bfdCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'bfdSave' })}`,
      body: html`<div class="inline-fields">
        ${ui.field({ label: '일수', tip: ['이 브랜드 소속 매장의 기본 무료 기간이에요', '비우면 기본값 1개월을 따라요', '이미 설치한 매장의 무료 기간은 바뀌지 않아요'], forId: 'bf-days', control: ui.input({ id: 'bf-days', value: d.days, w: 'xs', max: 3, num: true, suffix: '일', on: 'bfdF', bad: !!e.days }), error: e.days })}
        ${ui.field({ label: '사유', forId: 'bf-reason', control: ui.input({ id: 'bf-reason', value: d.reason, w: 'l', max: 100, on: 'bfdF', bad: !!e.reason }), error: e.reason })}
      </div>`,
    });
  }
  function brandRateBox() {
    const b = App.brand(BRT.id);
    const d = BRT.d;
    const e = BRT.errors;
    return ui.panel({
      title: `${b.name} 영업 지급 수수료율`,
      actions: html`${ui.button({ label: '취소', action: 'brtCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'brtSave' })}`,
      body: html`<div class="inline-fields">
        ${ui.field({ label: '지급률', tip: ['영업 귀속이 이 브랜드인 매장에서 이 브랜드에 지급해요', '총 수수료가 아니라 매장 수수료(1차 원가 + 소프트페이 매출)에 더해지는 비율이에요'], forId: 'bt-rate', control: ui.input({ id: 'bt-rate', value: d.rate, w: 'xs', max: 5, num: true, suffix: '%', on: 'brtF', bad: !!e.rate }), error: e.rate })}
        ${ui.field({ label: '적용 시작 결제일자', tip: ['이날 결제분부터 적용해요', '지난 결제분에는 소급하지 않아요'], forId: 'bt-from', control: ui.input({ id: 'bt-from', type: 'date', value: d.from, w: 's', on: 'brtF', bad: !!e.from }), error: e.from })}
        ${ui.field({ label: '사유', forId: 'bt-reason', control: ui.input({ id: 'bt-reason', value: d.reason, w: 'l', max: 100, on: 'brtF', bad: !!e.reason }), error: e.reason })}
      </div>`,
    });
  }

  /* 브랜드 결제 PG사 일괄 변경 (2026-12-10 결정): 바꿀 PG사 키가 있는 매장만 바꾸고, 없는 매장은 남은 목록으로 보여 준다. 매장마다 매장 이력에 남긴다 */
  const BPG = { id: null, to: 'KICC', reason: '', errors: {}, result: null };
  function brandPgPlan(id, to) {
    const keyOf = (to === 'NICE' ? 'nice' : 'kicc');
    const list = storesOfBrand(id).filter((s) => s.serviceStatus !== '해지' && App.needPg(s) && App.pgOf(s));
    return {
      all: list,
      same: list.filter((s) => App.pgOf(s).use === to && !App.pgOf(s).methods),
      move: list.filter((s) => (App.pgOf(s).use !== to || App.pgOf(s).methods) && App.pgOf(s)[keyOf]),
      left: list.filter((s) => (App.pgOf(s).use !== to || App.pgOf(s).methods) && !App.pgOf(s)[keyOf]),
      split: list.filter((s) => App.pgOf(s).methods && App.pgOf(s)[keyOf]),
    };
  }
  function brandPgBox() {
    const b = App.brand(BPG.id);
    const e = BPG.errors;
    const names = (arr) => arr.map((s) => `${s.name} (${s.code})`).join(', ');
    if (BPG.result) {
      const r = BPG.result;
      return ui.panel({
        title: `${b.name} 결제 PG사 바꾸기`,
        actions: ui.button({ label: '닫기', action: 'bpgCancel' }),
        body: html`${ui.msg(`${r.moved}곳이 새 주문부터 ${App.ro(r.to)} 결제해요`, 'ok')}${r.left.length ? html`<div style="margin-top:var(--sp-12)">${ui.msg(`${r.to} 키가 없어 바꾸지 않은 매장 ${r.left.length}곳: ${names(r.left)}`, 'warn')}</div>` : ''}`,
      });
    }
    const plan = brandPgPlan(BPG.id, BPG.to);
    const by = (pg) => plan.all.filter((s) => !App.pgOf(s).methods && App.pgOf(s).use === pg).length;
    const mixed = plan.all.filter((s) => App.pgOf(s).methods).length;
    return ui.panel({
      title: `${b.name} 결제 PG사 바꾸기`,
      tip: ['바꿀 PG사 키가 있는 매장만 바꿔요', '이미 결제한 주문의 취소 및 정산은 원래 PG사로 처리해요'],
      actions: html`${ui.button({ label: '취소', action: 'bpgCancel' })}${ui.button({ label: `${plan.move.length}곳 바꾸기`, variant: 'primary', action: 'bpgSave', disabled: !plan.move.length, why: '바뀌는 매장이 없어요' })}`,
      body: html`<div class="inline-fields">
        ${ui.field({ label: '지금 결제 PG사', control: html`<span class="tnum">NICE ${by('NICE')}곳, KICC ${by('KICC')}곳${mixed ? `, 결제수단별 지정 ${mixed}곳` : ''}</span>` })}
        ${ui.field({ label: '바꿀 PG사', control: ui.segmented({ items: [{ value: 'NICE', label: 'NICE' }, { value: 'KICC', label: 'KICC' }], value: BPG.to, action: 'bpgTo', label: '바꿀 PG사' }) })}
        ${ui.field({ label: '사유', forId: 'bp-reason', control: ui.input({ id: 'bp-reason', value: BPG.reason, w: 'l', max: 100, on: 'bpgF', bad: !!e.reason }), error: e.reason })}
      </div>
      ${ui.kv([
        { label: '바뀌는 매장', value: plan.move.length ? `${plan.move.length}곳` : '없음', num: true },
        { label: '이미 이 PG사', value: `${plan.same.length}곳`, num: true },
        plan.split.length ? { label: '결제수단별로 PG사를 지정한 매장', value: html`${plan.split.length}곳 <span class="muted">${BPG.to} 하나로 받게 바꿔요</span>`, span: 3 } : null,
        { label: `${BPG.to} 키가 없어 남는 매장`, value: plan.left.length ? html`${plan.left.length}곳 <span class="muted">${names(plan.left)}</span>` : '없음', span: 3 },
      ], 3)}`,
    });
  }

  App.screens.brands = App.listScreen({
    id: 'br', menu: 'brands', title: '브랜드 목록', rowKey: 'id', rowHref: (b) => `#/stores?brand=${b.id}`,
    tip: ['기업을 정하지 않으면 브랜드명과 같은 이름으로 기업을 함께 만들어요', '한 기업 아래에 브랜드를 여러 개 둘 때는 소속 기업을 따로 고를 수 있어요', '행을 누르면 이 브랜드 매장만 매장 목록에서 봐요'],
    rows: () => D.brands,
    emptyText: '등록한 브랜드가 없어요',
    headActions: () => ui.button({ label: '브랜드 추가', variant: 'primary', icon: 'plus', action: 'newOpen', disabled: NB.on }),
    above: () => (BPG.id ? brandPgBox() : BS.id ? html`<div class="stack">${brandSetBox()}${b0Login()}${brandPayBox()}</div>` : BFD.id ? brandFreeBox() : BRT.id ? brandRateBox() : NB.on ? ui.panel({
      title: '브랜드 추가',
      actions: html`${ui.button({ label: '취소', action: 'newCancel' })}${ui.button({ label: '추가', variant: 'primary', action: 'newSave' })}`,
      body: html`<div class="inline-fields">
        ${ui.field({ label: '브랜드명', forId: 'nb-name', control: ui.input({ id: 'nb-name', value: NB.name, w: 'm', max: 30, on: 'newF', bad: !!NB.errors.name }), error: NB.errors.name })}
        ${ui.field({ label: '소속 기업 (선택)', forId: 'nb-companyId', control: ui.select({ id: 'nb-companyId', value: NB.companyId, w: 'ml', on: 'newF', options: [{ value: '', label: '브랜드명과 같은 이름으로 만들기' }, ...companyOpts()], bad: !!NB.errors.companyId }), error: NB.errors.companyId })}
        ${ui.field({ label: '기본 매장 분류', tip: ['이 브랜드로 들어오는 매장의 매장 분류 초깃값이에요'], control: ui.segmented({ items: [{ value: '매장용', label: '매장용' }, { value: '행사용', label: '행사용' }], value: NB.cls, action: 'newCls', label: '기본 매장 분류' }) })}
        ${nbSame() ? ui.field({ label: '같은 이름의 기업', control: ui.segmented({ items: [{ value: 'use', label: '이 기업 아래에 두기' }, { value: 'new', label: '새 기업으로 만들기' }], value: NB.sameFor === NB.name.trim() ? NB.sameV : '', action: 'newSame', label: '같은 이름의 기업' }), error: NB.errors.same }) : ''}
        ${nbSame() && NB.sameFor === NB.name.trim() && NB.sameV === 'new' ? ui.field({ label: '사업자등록번호', forId: 'nb-bizNo', control: ui.input({ id: 'nb-bizNo', value: NB.bizNo, w: 'm', max: 12, on: 'newF', bad: !!NB.errors.bizNo }), error: NB.errors.bizNo }) : ''}
      </div>${nbSame() ? ui.msg(`${nbSame().name} 기업이 이미 있어요 (사업자등록번호 ${nbSame().bizNo || '없음'}, 등록된 브랜드 ${D.brands.filter((x) => x.companyId === nbSame().id).map((x) => x.name).join(', ') || '없음'}). 이 기업의 브랜드인가요?`, 'warn') : ''}`,
    }) : ''),
    filters: [
      { key: 'code', label: '브랜드식별코드', type: 'text', get: (b) => App.orgCode('brand', b) },
      { key: 'name', label: '브랜드명', type: 'text', get: (b) => b.name },
      { key: 'company', label: '소속 기업', type: 'select', options: companyOpts, get: (b) => b.companyId },
      { key: 'cls', label: '기본 매장 분류', type: 'select', options: ['매장용', '행사용'], get: (b) => b.defaultClass, w: 's' },
      { key: 'stores', label: '소속 매장 수', type: 'num', suffix: '곳', get: (b) => storesOfBrand(b.id).length },
    ],
    columns: () => [
      { key: 'code', label: '브랜드식별코드', width: 128, tnum: true, render: (b) => App.orgCode('brand', b) },
      { key: 'name', label: '브랜드명', width: 176, render: (b) => html`<a class="cell-link" href="#/stores?brand=${b.id}">${b.name}</a>` },
      { key: 'company', label: '소속 기업', width: 176, render: (b) => App.company(b.companyId).name },
      { key: 'stores', label: '소속 매장 수', width: 120, num: true, render: (b) => `${storesOfBrand(b.id).length}곳` },
      { key: 'groups', label: '그룹관 수', width: 104, num: true, render: (b) => html`<a class="cell-link" href="#/groups">${D.groups.filter((g) => g.brandId === b.id).length}개</a>` },
      { key: 'cls', label: '기본 매장 분류', width: 128, render: (b) => b.defaultClass },
      { key: 'policy', label: '수수료 정책', width: 160, render: (b) => (b.policyId ? App.policy(b.policyId).name : html`<span class="muted">없음</span>`) },
      { key: 'salesRate', label: '영업 지급 수수료율', width: 144, num: true, render: (b) => html`${fmt.pct(b.salesRate || 0)}${b.ratePending ? html`<div class="sub">${fmt.date(b.ratePending.from)}부터 ${fmt.pct(b.ratePending.rate)}</div>` : ''}` },
      { key: 'talk', label: '알림톡 세트', width: 176, render: (b) => (b.talkSetId ? App.talkSetById(b.talkSetId).name : html`<span class="muted">매장 분류 기본</span>`) },
      { key: 'freeDays', label: '무료 기간', width: 112, num: true, render: (b) => html`${b.freeDays != null ? b.freeDays + '일' : App.FREE_LABEL}${b.freeDays != null ? '' : html` <span class="sub">기본</span>`}` },
      payeeCol('brand'),
      { key: 'stopped', label: '사용 상태', width: 112, render: (b) => (b.stopped ? ui.badge('사용 중지') : ui.badge('사용')) },
    ],
    /* 행마다 같은 버튼을 달지 않고, 행을 고른 뒤 표 위 버튼으로 바꾼다 (2026-12-14) */
    rowActions: () => [
      payAction('brand'),
      { label: '결제 PG사 바꾸기', action: 'bpgOpen', disabled: () => !App.canPgAdmin() || !!BPG.id, why: () => (App.canPgAdmin() ? null : '관리자 및 서비스운영 역할만 바꿀 수 있어요') },
      { label: '기본 설정 보기', action: 'bsOpen', disabled: () => !!BS.id || !!BFD.id },
      /* 비즈사이트를 열기 전에는 운영팀이 관리자사이트에서 기준 매장 설정 복사를 대신 실행한다 (2026-12-16 결정) */
      { label: '기준 매장 설정 복사', action: 'cpGo', disabled: (b) => b.id === 'b0', why: (b) => (b.id === 'b0' ? 'QR오더 브랜드 매장은 서로 다른 사장님 매장이라 복사하지 않아요' : null) },
      { label: '무료 기간 수정', action: 'bfdOpen', disabled: () => !App.canEdit('brands') || !!BFD.id || !!BRT.id || NB.on, why: () => (App.canEdit('brands') ? null : '보기만 할 수 있어요') },
      { label: '알림톡 세트 지정', action: 'btalkOpen', disabled: () => !App.canEdit('brands'), why: () => (App.canEdit('brands') ? null : '보기만 할 수 있어요') },
      { label: '지급률 수정', action: 'brtOpen', disabled: () => !App.canFeeAdmin() || !!BRT.id || NB.on, why: () => (App.canFeeAdmin() ? null : '관리자 역할만 고칠 수 있어요') },
      /* 관리자가 브랜드 소속 매장 전체를 사용 중지한다 (2026-12-15 결정 78) */
      { label: '소속 매장 전체 사용 중지', action: 'brStop', disabled: (b) => App.me().role !== 'admin' || !!b.stopped, why: (b) => (App.me().role !== 'admin' ? '관리자 역할만 할 수 있어요' : b.stopped ? '이미 사용 중지한 브랜드예요' : null) },
      /* 브랜드를 다른 기업 아래로 옮긴다. 조직은 바로 옮기고, 이용료 청구는 매장마다 다음 결제일부터 새 기업 기준으로 바꾼다 (2026-12-15 결정 87) */
      { label: '소속 기업 바꾸기', action: 'brMove', disabled: (b) => !App.canEdit('brands') || b.id === 'b0', why: (b) => (!App.canEdit('brands') ? '보기만 할 수 있어요' : b.id === 'b0' ? 'QR오더 브랜드는 옮길 수 없어요' : null) },
      { label: '사용 중지 해제', action: 'brResume', disabled: (b) => App.me().role !== 'admin' || !b.stopped, why: (b) => (App.me().role !== 'admin' ? '관리자 역할만 할 수 있어요' : !b.stopped ? '사용 중지한 브랜드가 아니에요' : null) },
    ],
    actions: {
      cpGo: (el, id) => { location.hash = `#/brands/${id}/copy`; },
      brStop: async (el, id) => {
        const b = App.brand(id);
        const list = storesOfBrand(id).filter((s) => s.serviceStatus !== '해지');
        const hit = App.unifiedPayeeHit({ brands: [id], stores: list.map((s) => s.code) });
        if (hit) return App.toast(App.payeeLockMsg(hit), 'info');
        const reason = await App.stopAsk(`${b.name} 소속 매장 ${list.length}곳을 사용 중지할까요?`, '소속 매장 모두 새 주문을 받지 않고 이용료를 청구하지 않아요');
        if (!reason) return;
        const stopped = { at: App.TODAY, reason, by: App.me().name };
        App.adminPatch((a) => { a.brands[id] = { ...(a.brands[id] || {}), stopped }; });
        list.forEach((s) => App.addLog(s, '상태 변경', `${b.name} 브랜드 소속 매장 전체를 사용 중지했어요. 사유: ${reason}`));
        App.toast(`${list.length}곳을 사용 중지했어요`); App.render();
      },
      payOpen: (el, id) => payOpen('brand', id),
      brMove: async (el, id) => {
        const b = App.brand(id);
        const from = App.company(b.companyId);
        const opts = D.companies.filter((c) => c.id !== b.companyId).map((c) => `<option value="${c.id}">${c.name} (${c.billing})</option>`).join('');
        const v = await App.modal({ title: `${b.name} 브랜드를 다른 기업 아래로 옮길까요?`, body: `지금은 ${from.name}(${from.billing}) 소속이에요. 이용료 청구 방식이 바뀌는 매장은 매장마다 다음 결제일부터 새 기업 기준으로 청구해요`,
          content: `<label class="field-label" for="bm-co">옮길 기업</label><select id="bm-co" class="select" style="width:100%"><option value="">기업 선택</option>${opts}</select>`, ok: '옮기기',
          onOk: (root) => { const s = root.querySelector('#bm-co'); if (!s.value) { s.classList.add('is-bad'); return false; } return s.value; } });
        if (!v) return;
        const to = App.company(v);
        const list = storesOfBrand(id).filter((s) => s.serviceStatus !== '해지');
        const oldCorp = (s) => App.corpBill(s);
        const before = new Map(list.map((s) => [s.code, oldCorp(s) ? oldCorp(s).id : null]));
        const prevBill = new Map(list.map((s) => [s.code, App.billCompany(s).id]));
        App.adminPatch((a) => { a.brands[id] = { ...(a.brands[id] || {}), companyId: v }; });
        let changed = 0; let noCard = 0;
        list.forEach((s) => {
          const nowCorp = to.billing === '기업 일괄 청구' ? to.id : null;
          /* 다음 결제일이 오늘 뒤인 매장만 그날까지 지금 기준으로 청구한다. 결제일이 없거나 지난 매장은 바로 바뀐다 */
          if (s.billingType === '구독형' && before.get(s.code) !== nowCorp && s.nextPay && s.nextPay > App.TODAY) {
            s.coPend = { prev: prevBill.get(s.code), from: s.nextPay };
            App.syncPatch(s.code, (p) => { p.fields = { ...(p.fields || {}), coPend: s.coPend }; });
            changed += 1;
            if (!nowCorp && (!s.payMethod || s.payMethod === '결제수단 등록 전')) noCard += 1;
            App.addLog(s, '상태 변경', `${b.name} 브랜드의 소속 기업을 ${from.name}에서 ${App.ro(to.name)} 바꿨어요. 이용료는 ${fmt.date(s.nextPay)} 결제분부터 ${to.name} 기준(${to.billing})으로 청구해요`);
          } else {
            App.addLog(s, '상태 변경', `${b.name} 브랜드의 소속 기업을 ${from.name}에서 ${App.ro(to.name)} 바꿨어요`);
          }
        });
        App.toast(changed ? `옮겼어요. ${changed}곳은 다음 결제일부터 바뀐 기준으로 청구해요${noCard ? `. 카드가 없는 ${noCard}곳은 그 전에 카드 등록이 필요해요` : ''}` : '옮겼어요');
        App.render();
      },
      brResume: async (el, id) => {
        const b = App.brand(id);
        const list = storesOfBrand(id).filter((s) => s.serviceStatus !== '해지');
        const ok = await App.modal({ title: `${b.name} 소속 매장 사용 중지를 풀까요?`, body: `${list.length}곳이 새 주문을 다시 받고 이용료를 다시 청구해요`, ok: '해제' });
        if (!ok) return;
        App.adminPatch((a) => { a.brands[id] = { ...(a.brands[id] || {}), stopped: null }; });
        list.forEach((s) => App.addLog(s, '상태 변경', `${b.name} 브랜드 소속 매장 사용 중지를 풀었어요`));
        App.toast('사용 중지를 풀었어요'); App.render();
      },
      btalkOpen: async (el, id) => {
        const b = App.brand(id);
        const opts = [`<option value="">매장 분류 기본 세트를 따름</option>`, ...App.data.talkSets.map((t) => `<option value="${t.id}"${b.talkSetId === t.id ? ' selected' : ''}>${App.esc ? App.esc(App.talkLabel(t)) : App.talkLabel(t)}</option>`)].join('');
        const v = await App.modal({ title: `${b.name} 알림톡 세트를 바꿀까요?`, body: '따로 지정하지 않은 소속 매장은 새 주문부터 이 세트로 보내요', content: `<label class="field-label" for="bt-set">알림톡 세트</label><select id="bt-set" class="select" style="width:100%">${opts}</select>`, ok: '저장', onOk: (root) => root.querySelector('#bt-set').value || '' });
        if (v === false) return;
        const before = b.talkSetId ? App.talkSetById(b.talkSetId).name : '매장 분류 기본';
        b.talkSetId = v || null;
        const after = v ? App.talkSetById(v).name : '매장 분류 기본';
        if (before !== after) App.toast(`${b.name} 알림톡 세트를 ${App.ro(after)} 바꿨어요`);
        App.render();
      },
      bpgOpen: (el, id) => { Object.assign(BPG, { id, to: 'KICC', reason: '', errors: {}, result: null }); App.render(); },
      bpgCancel: () => { BPG.id = null; BPG.result = null; App.dirty = false; App.render(); },
      bpgTo: (el, v) => { BPG.to = v; App.render(); },
      bpgF: (el, v) => { BPG.reason = v; delete BPG.errors.reason; App.dirty = true; },
      bpgSave: async () => {
        if (!BPG.reason.trim()) { BPG.errors.reason = '바꾸는 사유를 넣어 주세요'; return App.render(); }
        const plan = brandPgPlan(BPG.id, BPG.to);
        const ok = await App.modal({ title: `${plan.move.length}곳의 결제 PG사를 ${App.ro(BPG.to)} 바꿀까요?`, body: `새 주문부터 ${App.ro(BPG.to)} 결제해요.${plan.left.length ? ` ${BPG.to} 키가 없는 ${plan.left.length}곳은 그대로 둬요` : ''}`, ok: '바꾸기' });
        if (!ok) return;
        const to = BPG.to, reason = BPG.reason.trim();
        plan.move.forEach((s) => {
          const from = App.pgSummary(App.pgOf(s));
          const pgKeys = { ...App.pgOf(s), use: to, methods: null, at: App.TODAY, by: App.me().name };
          App.syncPatch(s.code, (p) => { Object.assign(p.fields, { pgKeys }); });
          App.addLog(s, '수정', `브랜드 일괄 변경으로 결제 PG사(${from}에서 ${to})를 바꿨어요. 사유: ${reason}`);
        });
        BPG.result = { to, moved: plan.move.length, left: plan.left };
        App.dirty = false;
        App.toast(`${plan.move.length}곳의 결제 PG사를 바꿨어요`);
        App.render();
      },
      bsOpen: (el, id) => { const s = App.brand(id).settings || {}; BS.id = id; BS.d = { talkType: s.talkType || '일반', ...Object.fromEntries(BCFG.map(([k, , v]) => [k, s[k] ?? v])) }; App.render(); },
      bsCancel: () => { BS.id = null; BL.d = null; App.dirty = false; App.render(); },
      blOpen: () => { const c = App.brandLoginOf(App.brand(BS.id)); BL.d = c || { ask: 'login', kinds: App.LOGIN_DEFAULT.slice(), guest: true, phoneSkip: false }; BL.errors = {}; App.render(); },
      blCancel: () => { BL.d = null; BL.errors = {}; App.dirty = false; App.render(); },
      blAsk: (el, v) => { BL.d.ask = v; BL.errors = {}; App.dirty = true; App.render(); },
      blGuest: (el, v) => { BL.d.guest = v === 'on'; App.dirty = true; App.render(); },
      blSkip: (el, v) => { BL.d.phoneSkip = v === 'on'; App.dirty = true; App.render(); },
      blKind: (el, checked) => { const k = el.dataset.value; const l = BL.d.kinds.filter((x) => x !== k); BL.d.kinds = checked ? App.LOGIN_KINDS.map((x) => x.key).filter((x) => x === k || l.includes(x)) : l; BL.errors = {}; App.dirty = true; App.render(); },
      blSave: () => {
        const id = BS.id; const b = App.brand(id); const d = BL.d;
        if (d.ask === 'login' && !d.kinds.length) { BL.errors = { list: '받을 수단을 하나 이상 골라 주세요' }; App.render(); return; }
        const before = App.brandLoginOf(b);
        const login = { ask: d.ask, kinds: d.kinds.slice(), guest: d.guest, phoneSkip: d.phoneSkip };
        if (before && App.loginSame(before, login)) { BL.d = null; App.dirty = false; App.render(); return; }
        App.adminPatch((a) => { a.brands[id] = { ...(a.brands[id] || {}), login }; });
        BL.d = null; App.dirty = false;
        App.toast('손님 로그인 기본값을 저장했어요. 새로 만드는 매장부터 적용해요');
        App.render();
      },
      bsT: (el, k) => { BS.d[k] = !BS.d[k]; App.dirty = true; App.render(); },
      bsV: (el, v) => { BS.d.talkType = v; App.dirty = true; App.render(); },
      bsSave: () => {
        const id = BS.id; const v = { ...BS.d };
        App.adminPatch((a) => { a.brands[id] = { ...(a.brands[id] || {}), settings: v }; });
        App.toast('브랜드 기본 설정을 저장했어요');
        BS.id = null; App.dirty = false; App.render();
      },
      bfdOpen: (el, id) => { const b = App.brand(id); BFD.id = id; BFD.d = { days: b.freeDays != null ? String(b.freeDays) : '', reason: '' }; BFD.errors = {}; App.render(); },
      bfdCancel: () => { BFD.id = null; BFD.errors = {}; App.dirty = false; App.render(); },
      bfdF: (el, v) => { const k = el.id.slice(3); BFD.d[k] = v; delete BFD.errors[k]; App.dirty = true; App.render(); },
      bfdSave: () => {
        const b = App.brand(BFD.id);
        const raw = String(BFD.d.days).trim();
        const n = Number(raw);
        const e = {};
        if (raw !== '' && (!Number.isInteger(n) || n < 0 || n > 365)) e.days = '0에서 365 사이 숫자로 넣어 주세요';
        if (!BFD.d.reason.trim()) e.reason = '사유를 넣어 주세요';
        BFD.errors = e;
        if (Object.keys(e).length) return App.render();
        const before = b.freeDays != null ? b.freeDays + '일' : App.FREE_LABEL;
        b.freeDays = raw === '' ? null : n;
        (b.freeLog = b.freeLog || []).unshift({ at: App.nowStamp(), by: App.me().name, text: `무료 기간 ${before}에서 ${b.freeDays != null ? b.freeDays + '일' : App.FREE_LABEL}`, reason: BFD.d.reason.trim() });
        BFD.id = null; App.dirty = false;
        App.toast('무료 기간 일수를 바꿨어요');
        App.render();
      },
      brtOpen: (el, id) => { const b = App.brand(id); BRT.id = id; BRT.d = { rate: String(b.salesRate || 0), from: App.TODAY, reason: '' }; BRT.errors = {}; App.render(); },
      brtCancel: () => { BRT.id = null; BRT.errors = {}; App.dirty = false; App.render(); },
      brtF: (el, v) => { const k = el.id.slice(3); BRT.d[k] = v; delete BRT.errors[k]; App.dirty = true; App.render(); },
      brtSave: async () => {
        const b = App.brand(BRT.id);
        const d = BRT.d;
        const e = {};
        if (d.rate === '' || isNaN(Number(d.rate)) || Number(d.rate) < 0 || Number(d.rate) > 10) e.rate = '0에서 10 사이 숫자로 넣어 주세요';
        if (!d.from || d.from < App.TODAY) e.from = '오늘 이후 날짜로 골라 주세요';
        if (!d.reason.trim()) e.reason = '사유를 넣어 주세요';
        BRT.errors = e;
        if (Object.keys(e).length) return App.render();
        const rate = Number(d.rate);
        const n = D.stores.filter((s) => s.serviceStatus !== '해지' && s.salesAttr.type === 'brand' && s.salesAttr.id === b.id).length;
        if (!(await App.confirmOverwrite(b.ratePending))) return;
        const ok = await App.modal({ title: '지급률을 바꿀까요?', body: `${fmt.date(d.from)} 결제분부터 영업 귀속이 ${b.name}인 매장 ${n}곳의 영업 지급 수수료가 바뀌어요`, ok: '저장' });
        if (!ok) return;
        (b.rateLog = b.rateLog || []).unshift({ at: App.nowStamp(), by: App.me().name, text: `지급률 ${fmt.pct(b.salesRate || 0)}에서 ${fmt.pct(rate)}`, from: d.from, reason: d.reason.trim() });
        if (d.from === App.TODAY) { b.salesRate = rate; b.ratePending = null; } else b.ratePending = { rate, from: d.from, reason: d.reason.trim() };
        BRT.id = null; App.dirty = false;
        App.toast(d.from === App.TODAY ? '지급률을 바꿨어요' : '지급률 변경을 예약했어요');
        App.render();
      },
      newOpen: () => { Object.assign(NB, { on: true, name: '', companyId: '', cls: '매장용', sameV: '', sameFor: '', bizNo: '', errors: {} }); App.render(); },
      newCancel: () => { NB.on = false; App.dirty = false; App.render(); },
      newF: (el, v) => { NB[el.id.slice(3)] = v; delete NB.errors[el.id.slice(3)]; App.dirty = true; if (el.tagName === 'SELECT') App.render(); },
      newCls: (el, v) => { NB.cls = v; App.render(); },
      newSame: (el, v) => { NB.sameV = v; NB.sameFor = NB.name.trim(); delete NB.errors.same; App.dirty = true; App.render(); },
      newSave: () => {
        NB.errors = {};
        if (!NB.name.trim()) NB.errors.name = '브랜드명을 넣어 주세요';
        /* 같은 이름의 기업이 있으면 막지 않고 묻는다. 같은 기업인지는 운영자가 판단한다 (2026-12-15) */
        const sameCo = nbSame();
        const sameV = sameCo && NB.sameFor === NB.name.trim() ? NB.sameV : '';
        if (sameCo && !sameV) NB.errors.same = '이 기업의 브랜드인지 골라 주세요';
        else if (sameCo && sameV === 'new' && !/^\d{3}-\d{2}-\d{5}$/.test(NB.bizNo)) NB.errors.bizNo = '000-00-00000 형식으로 넣어 주세요';
        else if (sameCo && sameV === 'new' && D.companies.some((c) => c.bizNo === NB.bizNo)) NB.errors.bizNo = sameCo.bizNo === NB.bizNo ? '이미 등록한 기업이에요. 이 기업 아래에 두기를 골라 주세요' : `${D.companies.find((c) => c.bizNo === NB.bizNo).name} 기업의 사업자등록번호예요`;
        else if (sameCo && sameV === 'use' && D.brands.some((x) => x.companyId === sameCo.id && x.name === NB.name.trim())) NB.errors.name = '이 기업에 같은 이름의 브랜드가 있어요';
        if (Object.keys(NB.errors).length) return App.render();
        let companyId = NB.companyId;
        if (!companyId && sameCo && sameV === 'use') companyId = sameCo.id;
        if (!companyId) {
          /* 기업을 정하지 않으면 브랜드명과 같은 이름으로 기업을 만든다 */
          companyId = 'c' + (D.companies.length + 10);
          D.companies.unshift({ id: companyId, name: NB.name.trim(), bizNo: sameCo && sameV === 'new' ? NB.bizNo : '', billing: '매장별 청구' });
        }
        D.brands.unshift({ id: 'b' + (D.brands.length + 10), salesRate: 0, name: NB.name.trim(), companyId, defaultClass: NB.cls });
        NB.on = false; App.dirty = false;
        App.toast('브랜드를 추가했어요');
        App.render();
      },
    },
  });

  /* ---------- 7. 대리점 관리 ---------- */
  const recruited = (a) => D.stores.filter((s) => s.salesAttr.type === 'agency' && s.salesAttr.id === a.id).length;
  const LINK = { open: null };
  /* 대리점 지급률 수정: 관리자만, 적용 시작 결제일자 및 사유를 받는다. 상한은 두지 않는다 (2026-12-08 결정) */
  const RT = { id: null, d: null, errors: {} };
  const AG = { d: null, errors: {} };
  const GR = { d: null, errors: {} };
  /* 대리점 등급별 기본 지급률: 개별값이 없는 대리점이 따른다. 관리자만 고친다 (2026-12-08 결정) */
  const GRADES = ['총판', '대리점', '딜러'];
  function gradeLine() {
    const g = D.gradeRates;
    return html`<div class="alert-line"><p>등급 기본 지급률 <span class="sub">${GRADES.map((k) => `${k} ${fmt.pct(g[k].rate)}${k === '딜러' ? '' : `(하위 ${fmt.pct(g[k].subRate)})`}`).join(', ')}</span>${D.gradePending ? html` <span class="sub">${fmt.date(D.gradePending.from)}부터 변경 예약</span>` : ''}</p>${ui.button({ label: '기본값 수정', size: 'sm', action: 'grOpen', disabled: !App.canFeeAdmin() || !!RT.id || !!GR.d, title: App.canFeeAdmin() ? null : '관리자 역할만 고칠 수 있어요' })}</div>`;
  }
  function gradeBox() {
    const d = GR.d;
    const e = GR.errors;
    const inp = (k, f, label) => ui.field({ label, forId: `gr-${k}-${f}`, control: ui.input({ id: `gr-${k}-${f}`, value: d[k][f], w: 'xs', max: 5, num: true, suffix: '%', on: 'grF', bad: !!e[`${k}-${f}`] }) });
    const n = D.agencies.filter((a) => !App.agCustom(a)).length;
    return ui.panel({
      title: '등급 기본 지급률',
      tip: [`개별값이 없는 대리점 ${n}곳이 이 값을 따라요`, '개별값을 둔 대리점은 그대로예요'],
      actions: html`${ui.button({ label: '취소', action: 'grCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'grSave' })}`,
      body: html`<div class="inline-fields">
        ${inp('총판', 'rate', '총판 직접 모집')}${inp('총판', 'subRate', '총판 하위 모집')}
        ${inp('대리점', 'rate', '대리점 직접 모집')}${inp('대리점', 'subRate', '대리점 하위 모집')}
        ${inp('딜러', 'rate', '딜러 직접 모집')}
      </div>
      <div class="inline-fields" style="margin-top:var(--sp-12)">
        ${ui.field({ label: '적용 시작 결제일자', tip: ['이날 결제분부터 적용해요', '지난 결제분에는 소급하지 않아요'], forId: 'gr-from', control: ui.input({ id: 'gr-from', type: 'date', value: d.from, w: 's', on: 'grF', bad: !!e.from }), error: e.from })}
        ${ui.field({ label: '사유', forId: 'gr-reason', control: ui.input({ id: 'gr-reason', value: d.reason, w: 'l', max: 100, on: 'grF', bad: !!e.reason }), error: e.reason })}
      </div>`,
    });
  }

  App.screens.agencies = App.listScreen({
    id: 'ag', menu: 'agencies', title: '대리점 관리', rowKey: 'id',
    tip: ['전용 가입 링크로 들어온 매장은 영업 귀속을 그 대리점으로 자동 지정해요'],
    rows: () => D.agencies,
    emptyText: '등록한 대리점이 없어요',
    headActions: () => ui.button({ label: '대리점 추가', icon: 'plus', variant: 'primary', action: 'agNew', disabled: !!AG.d || !!RT.id || !!GR.d }),
    above: () => {
      if (AG.d) {
        const d = AG.d; const e = AG.errors;
        const parents = D.agencies.filter((a) => a.grade !== '딜러' && a.id !== d.id && (d.grade === '총판' ? false : d.grade === '대리점' ? a.grade === '총판' : true));
        return ui.panel({
          title: d.id ? `${d.name0} 정보 수정` : '대리점 추가',
          actions: html`${ui.button({ label: '취소', action: 'agCancel' })}${ui.button({ label: d.id ? '저장' : '추가', variant: 'primary', action: 'agSave' })}`,
          body: html`<div class="inline-fields">
            ${ui.field({ label: '대리점명', forId: 'ag-name', control: ui.input({ id: 'ag-name', value: d.name, w: 'm', max: 30, on: 'agF', bad: !!e.name }), error: e.name })}
            ${ui.field({ label: '등급', forId: 'ag-grade', control: ui.select({ id: 'ag-grade', value: d.grade, w: 's', on: 'agF', options: GRADES }) })}
            ${d.grade !== '총판' ? ui.field({ label: '상위 대리점', forId: 'ag-parent', control: ui.select({ id: 'ag-parent', value: d.parent, w: 'm', on: 'agF', placeholder: '골라 주세요', options: parents.map((a) => ({ value: a.id, label: a.name })), bad: !!e.parent }), error: e.parent }) : ''}
            ${ui.field({ label: '사업자등록번호', forId: 'ag-bizNo', control: ui.input({ id: 'ag-bizNo', value: d.bizNo, w: 's', max: 12, on: 'agF', bad: !!e.bizNo }), error: e.bizNo })}
            ${ui.field({ label: '담당자', forId: 'ag-manager', control: ui.input({ id: 'ag-manager', value: d.manager, w: 's', max: 20, on: 'agF' }) })}
            ${ui.field({ label: '연락처', forId: 'ag-phone', control: ui.input({ id: 'ag-phone', value: d.phone, w: 's', max: 13, on: 'agF' }) })}
            ${ui.field({ label: '상태', control: ui.segmented({ items: [{ value: '활성', label: '활성' }, { value: '중지', label: '중지' }], value: d.status, action: 'agSt', label: '상태' }) })}
          </div>`,
        });
      }
      if (GR.d) return gradeBox();
      if (!RT.id) return gradeLine();
      const a = App.agency(RT.id);
      const d = RT.d;
      const e = RT.errors;
      return ui.panel({
        title: `${a.name} 영업 지급 수수료율`,
        actions: html`${ui.button({ label: '취소', action: 'rtCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'rtSave' })}`,
        body: html`<div class="inline-fields">
          ${ui.field({ label: '값', control: ui.segmented({ items: [{ value: '등급 기본값', label: '등급 기본값' }, { value: '개별값', label: '개별값' }], value: d.custom ? '개별값' : '등급 기본값', action: 'rtCustom', label: '지급률 값' }) })}
          ${d.custom ? ui.field({ label: '직접 모집 지급률', tip: ['이 대리점이 직접 모집한 매장에서 이 대리점에 지급해요', '총 수수료가 아니라 매장 수수료(1차 원가 + 소프트페이 매출)에 더해지는 비율이에요', '대리점마다 한 가지 비율만 둬요. 브랜드별로 다르게 두지 않아요'], forId: 'rt-rate', control: ui.input({ id: 'rt-rate', value: d.rate, w: 'xs', max: 5, num: true, suffix: '%', on: 'rtF', bad: !!e.rate }), error: e.rate }) : ''}
          ${d.custom && a.grade !== '딜러' ? ui.field({ label: '하위 모집 지급률', tip: ['하위 대리점/딜러가 모집한 매장에서 이 대리점에 따로 지급해요', '매장 수수료에 더해지는 비율이에요'], forId: 'rt-subRate', control: ui.input({ id: 'rt-subRate', value: d.subRate, w: 'xs', max: 5, num: true, suffix: '%', on: 'rtF', bad: !!e.subRate }), error: e.subRate }) : ''}
          ${ui.field({ label: '적용 시작 결제일자', tip: ['이날 결제분부터 적용해요', '지난 결제분에는 소급하지 않아요'], forId: 'rt-from', control: ui.input({ id: 'rt-from', type: 'date', value: d.from, w: 's', on: 'rtF', bad: !!e.from }), error: e.from })}
          ${ui.field({ label: '사유', forId: 'rt-reason', control: ui.input({ id: 'rt-reason', value: d.reason, w: 'l', max: 100, on: 'rtF', bad: !!e.reason }), error: e.reason })}
        </div>${(() => {
          /* 지급률이 매장 수수료에 어떻게 더해지는지 바로 보여 준다 (2026-12-16 팀 미팅) */
          const cost = App.pgCostOf('KICC', 'card', '일반');
          const b = App.policySoft(App.policy('p0'), 'KICC', 'card'); const soft = b ? b.soft : 0;
          const r = Number(d.custom ? d.rate : App.agRate({ ...a, rate: null }));
          const up = []; let p = a; while (p.parent) { p = App.agency(p.parent); if (App.agSub(p)) up.push(App.agSub(p)); }
          const upSum = +up.reduce((n, x) => n + x, 0).toFixed(2);
          if (isNaN(r)) return '';
          const total = +(cost + soft + r + upSum).toFixed(2);
          return html`<div style="margin-top:var(--sp-16)">${ui.msg(`이 대리점이 모집한 매장 예시: PG사 원가 ${fmt.pct(cost)} + 소프트페이 매출 ${fmt.pct(soft)} + 이 대리점 ${fmt.pct(r)}${upSum ? ` + 상위 대리점 ${fmt.pct(upSum)}` : ''} = 매장 수수료 ${fmt.pct(total)}`, 'info')}</div>`;
        })()}`,
      });
    },
    filters: [
      { key: 'code', label: '대리점식별코드', type: 'text', get: (a) => App.orgCode('agency', a) },
      { key: 'name', label: '대리점명', type: 'text', get: (a) => a.name },
      { key: 'grade', label: '등급', type: 'select', options: ['총판', '대리점', '딜러'], get: (a) => a.grade, w: 's' },
      { key: 'parent', label: '상위 대리점', type: 'select', options: () => D.agencies.filter((a) => a.grade !== '딜러').map((a) => ({ value: a.id, label: a.name })), get: (a) => a.parent },
      { key: 'status', label: '상태', type: 'select', options: ['활성', '중지'], get: (a) => a.status, w: 's' },
      { key: 'count', label: '모집 매장 수', type: 'num', suffix: '곳', get: recruited },
      { key: 'rate', label: '직접 모집 지급률', type: 'num', suffix: '%', get: (a) => App.agRate(a) },
    ],
    columns: () => [
      { key: 'code', label: '대리점식별코드', width: 128, tnum: true, render: (a) => App.orgCode('agency', a) },
      { key: 'name', label: '대리점명', width: 176 },
      { key: 'grade', label: '등급', width: 80 },
      { key: 'parent', label: '상위 대리점', width: 152, render: (a) => (a.parent ? App.agency(a.parent).name : '-') },
      { key: 'count', label: '모집 매장 수', width: 112, num: true, render: (a) => html`<a class="cell-link" href="#/stores">${recruited(a)}곳</a>` },
      { key: 'rate', label: '직접 모집 지급률', width: 136, num: true, render: (a) => html`${fmt.pct(App.agRate(a))}${App.agCustom(a) ? html` ${ui.badge('개별', 'brand')}` : ''}${a.ratePending ? html`<div class="sub">${fmt.date(a.ratePending.from)}부터 ${fmt.pct(a.ratePending.rate)}</div>` : ''}` },
      { key: 'subRate', label: '하위 모집 지급률', width: 136, num: true, render: (a) => (a.grade === '딜러' ? html`<span class="muted">-</span>` : html`${fmt.pct(App.agSub(a))}${a.ratePending ? html`<div class="sub">${fmt.date(a.ratePending.from)}부터 ${fmt.pct(a.ratePending.subRate)}</div>` : ''}`) },
      { key: 'policy', label: '수수료 정책', width: 160, render: (a) => (a.policyId ? App.policy(a.policyId).name : html`<span class="muted">없음</span>`) },
      { key: 'status', label: '상태', width: 80, render: (a) => ui.badge(a.status) },
      { key: 'link', label: '전용 가입 링크', width: 304, render: (a) => (a.link
        ? html`<div class="btn-group"><span class="tnum" title="${a.link}">${a.link}</span>${ui.button({ label: '복사', size: 'sm', variant: 'ghost', action: 'copy', value: a.id })}</div>`
        : ui.button({ label: '링크 만들기', size: 'sm', action: 'makeLink', value: a.id, disabled: a.status !== '활성', title: a.status !== '활성' ? '중지한 대리점은 링크를 만들 수 없어요' : null })) },
    ],
    rowActions: () => [
      { label: '정보 수정', action: 'agOpen', disabled: () => !!AG.d || !!RT.id },
      { label: '지급률 수정', action: 'rtOpen', disabled: () => !App.canFeeAdmin() || !!RT.id, why: () => (App.canFeeAdmin() ? null : '관리자 역할만 고칠 수 있어요') },
    ],
    actions: {
      agNew: () => { AG.d = { id: null, name: '', grade: '대리점', parent: '', bizNo: '', manager: '', phone: '', status: '활성' }; AG.errors = {}; App.render(); },
      agOpen: (el, id) => { const a = App.agency(id); AG.d = { id, name0: a.name, name: a.name, grade: a.grade, parent: a.parent || '', bizNo: a.bizNo || '', manager: a.manager || '', phone: a.phone || '', status: a.status }; AG.errors = {}; App.render(); },
      agCancel: () => { AG.d = null; AG.errors = {}; App.dirty = false; App.render(); },
      agF: (el, v) => { const k = el.id.slice(3); AG.d[k] = v; if (k === 'grade') AG.d.parent = ''; delete AG.errors[k]; App.dirty = true; if (el.tagName === 'SELECT') App.render(); },
      agSt: (el, v) => { AG.d.status = v; App.render(); },
      agSave: () => {
        const d = AG.d; const e = {};
        if (!d.name.trim()) e.name = '대리점명을 넣어 주세요';
        else if (D.agencies.some((a) => a.name === d.name.trim() && a.id !== d.id)) e.name = '같은 이름의 대리점이 있어요';
        if (d.grade !== '총판' && !d.parent) e.parent = '상위 대리점을 골라 주세요';
        if (d.bizNo && d.bizNo.replace(/\D/g, '').length !== 10) e.bizNo = '사업자등록번호 10자리를 넣어 주세요';
        AG.errors = e;
        if (Object.keys(e).length) return App.render();
        const v = { name: d.name.trim(), grade: d.grade, parent: d.grade === '총판' ? null : d.parent, bizNo: d.bizNo.trim(), manager: d.manager.trim(), phone: d.phone.trim(), status: d.status };
        const id = d.id || 'a' + (D.agencies.length + 1) + '_' + Date.now().toString(36).slice(-3);
        App.adminPatch((a) => { a.agencies[id] = d.id ? { ...(a.agencies[id] || {}), ...v } : { rate: null, subRate: null, link: null, policyId: null, ...v }; });
        App.toast(d.id ? '대리점 정보를 고쳤어요' : '대리점을 추가했어요');
        AG.d = null; App.dirty = false; App.render();
      },
      makeLink: async (el, id) => {
        const a = App.agency(id);
        const ok = await App.modal({ title: '전용 가입 링크를 만들까요?', body: `이 링크로 가입한 매장은 영업 귀속을 ${App.ro(a.name)} 자동 지정해요`, ok: '링크 만들기' });
        if (!ok) return;
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        a.link = 'qrorder.ai.kr/join/' + Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
        App.toast('전용 가입 링크를 만들었어요');
        App.render();
      },
      rtCustom: (el, v) => { RT.d.custom = v === '개별값'; App.dirty = true; App.render(); },
      grOpen: () => { const g = D.gradeRates; GR.d = { ...Object.fromEntries(Object.entries(g).map(([k, x]) => [k, { rate: String(x.rate), subRate: String(x.subRate) }])), from: App.TODAY, reason: '' }; GR.errors = {}; App.render(); },
      grCancel: () => { GR.d = null; GR.errors = {}; App.dirty = false; App.render(); },
      grF: (el, v) => { const [, k, f] = el.id.split('-'); if (f) GR.d[k][f] = v; else GR.d[k] = v; delete GR.errors[f ? `${k}-${f}` : k]; App.dirty = true; App.render(); },
      grSave: async () => {
        const d = GR.d;
        const e = {};
        const bad = (v) => v === '' || isNaN(Number(v)) || Number(v) < 0 || Number(v) > 10;
        ['총판', '대리점', '딜러'].forEach((k) => ['rate', 'subRate'].forEach((f) => { if (!(k === '딜러' && f === 'subRate') && bad(d[k][f])) e[`${k}-${f}`] = true; }));
        if (!d.from || d.from < App.TODAY) e.from = '오늘 이후 날짜로 골라 주세요';
        if (!d.reason.trim()) e.reason = '사유를 넣어 주세요';
        GR.errors = e;
        if (Object.keys(e).length) return App.render();
        const next = Object.fromEntries(['총판', '대리점', '딜러'].map((k) => [k, { rate: Number(d[k].rate), subRate: k === '딜러' ? 0 : Number(d[k].subRate) }]));
        const n = D.agencies.filter((a) => !App.agCustom(a)).length;
        if (!(await App.confirmOverwrite(D.gradePending))) return;
        const ok = await App.modal({ title: '기본 지급률을 바꿀까요?', body: `${fmt.date(d.from)} 결제분부터 개별값이 없는 대리점 ${n}곳의 지급률이 바뀌어요`, ok: '저장' });
        if (!ok) return;
        if (d.from === App.TODAY) { D.gradeRates = next; D.gradePending = null; } else D.gradePending = { rates: next, from: d.from, reason: d.reason.trim() };
        GR.d = null; App.dirty = false;
        App.toast(d.from === App.TODAY ? '기본 지급률을 바꿨어요' : '기본 지급률 변경을 예약했어요');
        App.render();
      },
      rtOpen: (el, id) => { const a = App.agency(id); RT.id = id; RT.d = { custom: App.agCustom(a), rate: String(App.agRate(a)), subRate: String(App.agSub(a)), from: App.TODAY, reason: '' }; RT.errors = {}; App.render(); },
      rtCancel: () => { RT.id = null; RT.errors = {}; App.dirty = false; App.render(); },
      rtF: (el, v) => { const k = el.id.slice(3); RT.d[k] = v; delete RT.errors[k]; App.dirty = true; App.render(); },
      rtSave: async () => {
        const a = App.agency(RT.id);
        const d = RT.d;
        const e = {};
        const bad = (v) => v === '' || isNaN(Number(v)) || Number(v) < 0 || Number(v) > 10;
        if (d.custom && bad(d.rate)) e.rate = '0에서 10 사이 숫자로 넣어 주세요';
        if (d.custom && a.grade !== '딜러' && bad(d.subRate)) e.subRate = '0에서 10 사이 숫자로 넣어 주세요';
        if (!d.from || d.from < App.TODAY) e.from = '오늘 이후 날짜로 골라 주세요';
        if (!d.reason.trim()) e.reason = '사유를 넣어 주세요';
        RT.errors = e;
        if (Object.keys(e).length) return App.render();
        const def = D.gradeRates[a.grade];
        const rate = d.custom ? Number(d.rate) : null;
        const subRate = !d.custom ? null : a.grade === '딜러' ? 0 : Number(d.subRate);
        const nr = rate != null ? rate : def.rate;
        const ns = a.grade === '딜러' ? 0 : subRate != null ? subRate : def.subRate;
        const n = D.stores.filter((s) => s.serviceStatus !== '해지' && App.salesSplit(s.salesAttr).some((x) => x.name === a.name)).length;
        if (!(await App.confirmOverwrite(a.ratePending))) return;
        const ok = await App.modal({ title: '지급률을 바꿀까요?', body: `${fmt.date(d.from)} 결제분부터 ${a.name}에 지급하는 매장 ${n}곳의 영업 지급 수수료가 바뀌어요`, ok: '저장' });
        if (!ok) return;
        const text = [!d.custom && App.agCustom(a) && '등급 기본값으로 되돌림', nr !== App.agRate(a) && `직접 모집 지급률 ${fmt.pct(App.agRate(a))}에서 ${fmt.pct(nr)}`, a.grade !== '딜러' && ns !== App.agSub(a) && `하위 모집 지급률 ${fmt.pct(App.agSub(a))}에서 ${fmt.pct(ns)}`].filter(Boolean).join(', ') || '값 그대로';
        if (d.from === App.TODAY) { a.rate = rate; a.subRate = subRate; a.ratePending = null; } else a.ratePending = { rate: nr, subRate: ns, custom: { rate, subRate }, from: d.from, reason: d.reason.trim() };
        (a.rateLog = a.rateLog || []).unshift({ at: App.nowStamp(), by: App.me().name, text, from: d.from, reason: d.reason.trim() });
        RT.id = null; App.dirty = false;
        App.toast(d.from === App.TODAY ? '지급률을 바꿨어요' : '지급률 변경을 예약했어요');
        App.render();
      },
      copy: (el, id) => { const a = App.agency(id); if (navigator.clipboard) navigator.clipboard.writeText('https://' + a.link).catch(() => {}); App.toast('링크를 복사했어요'); },
    },
  });
  void LINK;
})();
