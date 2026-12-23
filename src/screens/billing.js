/* 10. 이용 현황 / 11. 이용료 결제내역 / 12. 수수료 설정 */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;
  /* PG 연결이 없는 매장(수수료형 나중에 결제)은 매장 상세와 같이 소프트페이 매출만 보인다. 1차 원가 기준은 아직 정하지 않았다 */
  const feeText = (s) => { const f = App.feeOf(s); if (!f.applies) return '-'; return App.needPg(s) ? fmt.pct(f.total) : html`${fmt.pct(f.softpay)}<div class="sub">소프트페이 매출</div>`; };
  const payDay = (s) => (s.payDay ? `매월 ${s.payDay}일` : s.conv ? '매월 1일' : s.gov ? `매월 ${Number(App.addDays(s.gov.to, 1).slice(8))}일` : s.billingType === '구독형' && s.installDate ? `매월 ${Number(App.freeStartDay(s.installDate).slice(8))}일` : '-');

  /* ---------- 10. 이용 현황 ---------- */
  /* 요금제: 관리자가 만들고 금액을 고친다 (2026-12-08 결정)
     매장은 가입할 때의 요금제 금액을 그대로 들고 간다. 금액을 바꾸면 적용 시작 결제일자 이후 가입하는 매장부터 새 금액이다
     기존 매장을 함께 올리려면 적용 범위에서 일부 또는 전체를 고른다. 그 매장은 적용 시작 결제일자부터 새 금액으로 결제한다 */
  const PL = { d: null, errors: {}, sel: new Set() };
  const SCOPES = [{ value: 'new', label: '새로 가입하는 매장만' }, { value: 'some', label: '기존 매장 일부도' }, { value: 'all', label: '기존 매장 전체도' }];
  const planUsers = (p) => D.stores.filter((s) => s.serviceStatus !== '해지' && s.plan && s.plan.id === p.id);
  function planPanel() {
    const can = App.canFeeAdmin();
    const tip = can ? null : '관리자만 고칠 수 있어요';
    const d = PL.d;
    const e = PL.errors;
    const plan = d && !d.isNew ? D.plans.find((p) => p.id === d.id) : null;
    const users = plan ? planUsers(plan) : [];
    const box = d ? html`<div class="plan-form">
      <div class="plan-form-head"><h3>${d.isNew ? '새 요금제' : html`${plan.name} 금액 수정 <span class="sub">지금 월 ${fmt.won(plan.price)}</span>`}</h3><div class="btn-group">${ui.button({ label: '취소', action: 'plCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'plSave' })}</div></div>
      <div class="inline-fields">
        ${d.isNew ? ui.field({ label: '요금제명', forId: 'pl-name', control: ui.input({ id: 'pl-name', value: d.name, w: 'm', max: 20, on: 'plF', bad: !!e.name }), error: e.name }) : ''}
        ${ui.field({ label: '월 이용료', forId: 'pl-price', control: ui.input({ id: 'pl-price', value: d.price, w: 's', max: 9, num: true, suffix: '원', on: 'plF', bad: !!e.price }), error: e.price })}
        ${ui.field({ label: d.isNew ? '판매 시작일' : '적용 시작 결제일자', tip: d.isNew ? ['이날부터 가입 승인 때 고를 수 있어요'] : ['이날 이후 가입하는 매장부터 새 금액이에요', '지난 결제분에는 소급하지 않아요'], forId: 'pl-from', control: ui.input({ id: 'pl-from', type: 'date', value: d.from, w: 's', on: 'plF', bad: !!e.from }), error: e.from })}
        ${ui.field({ label: '사유', forId: 'pl-reason', control: ui.input({ id: 'pl-reason', value: d.reason, w: 'l', max: 100, on: 'plF', bad: !!e.reason }), error: e.reason })}
      </div>
      ${d.isNew ? '' : html`<div class="inline-fields" style="margin-top:var(--sp-12)">${ui.field({ label: '적용 범위', tip: ['기존 매장은 가입할 때 금액을 그대로 쓰는 게 기본이에요', '기존 매장을 함께 바꾸면 그 매장에 미리 안내해 주세요'], control: ui.segmented({ items: SCOPES, value: d.scope, action: 'plScope', label: '적용 범위' }) })}</div>${d.scope !== 'new' ? html`<p class="plan-scope-count${d.scope === 'some' && !PL.sel.size ? ' is-empty' : ''}">${d.scope === 'some' && !PL.sel.size ? '함께 바꿀 기존 매장을 아래에서 골라 주세요' : `기존 매장 ${d.scope === 'all' ? users.length : PL.sel.size}곳이 함께 바뀌어요`}</p>` : ''}
      ${d.scope === 'some' ? html`<div class="table-scroll" style="max-height:280px;margin-top:var(--sp-12)">${ui.table({
        rows: users, rowKey: 'code', label: `${plan.name} 쓰는 매장`,
        select: { selected: PL.sel, action: 'plSel', allAction: 'plSelAll' },
        empty: ui.empty({ text: '이 요금제를 쓰는 매장이 없어요' }),
        columns: [
          ui.seqCol(), ...ui.storeCols((s) => s.code),
          { key: 'price', label: '월 이용료', width: 128, num: true, render: (s) => fmt.won(s.plan.price) },
          { key: 'installDate', label: '설치일', width: 112, tnum: true, render: (s) => fmt.date(s.installDate) },
        ],
      })}</div>` : ''}`}
    </div>` : '';
    return ui.panel({
      title: '요금제',
      tip: ['매장은 가입할 때의 금액을 그대로 써요', '금액을 바꾸면 적용 시작 결제일자 이후 가입하는 매장부터 새 금액이에요'],
      actions: html`${ui.pickBar({ id: 'plans', rows: D.plans, actions: [{ label: '수정', action: 'plOpen', disabled: () => !can || !!d, why: () => tip }] })}${ui.button({ label: '요금제 추가', icon: 'plus', action: 'plNew', disabled: !can || !!d, title: tip })}`,
      flush: true,
      body: html`${box}${ui.table({
        rows: D.plans, rowKey: 'id', label: '요금제', pick: 'plans',
        columns: [
          { key: 'name', label: '요금제', width: 176 },
          { key: 'price', label: '신규 가입 월 이용료', width: 176, num: true, render: (p) => html`${fmt.won(p.price)}${p.pending ? html`<div class="sub">${fmt.date(p.pending.from)}부터 ${fmt.won(p.pending.price)}</div>` : ''}` },
          { key: 'users', label: '사용 매장 수', width: 112, num: true, render: (p) => `${planUsers(p).length}곳` },
          { key: 'old', label: '이전 금액 매장 수', width: 136, num: true, render: (p) => { const n = planUsers(p).filter((s) => s.plan.price !== p.price).length; return n ? `${n}곳` : html`<span class="muted">-</span>`; } },
          { key: 'from', label: '판매 시작일', width: 120, tnum: true, render: (p) => fmt.date(p.from) },
        ],
      })}`,
    });
  }
  /* 요금제는 드물게 고치는 참고 정보라 두 번째 탭으로 둔다 (2026-12-08) */
  const usageTabs = (k) => ui.tabs([{ key: 'stores', label: '매장별 이용 현황', href: '#/usage' }, { key: 'plans', label: '요금제', href: '#/usage/plans' }], k);
  App.screens.usage = App.listScreen({
    id: 'us', menu: 'usage', title: '이용 현황', rowKey: 'code', rowHref: (s) => `#/stores/${s.code}/fee`,
    rows: () => D.stores.filter((s) => s.serviceStatus !== '해지'),
    emptyText: '이용 중인 매장이 없어요',
    above: () => usageTabs('stores'),
    chips: {
      /* 칩은 할 일만 둔다. 과금 유형은 상세 검색으로 거른다 (2026-12-14) */
      items: ['전체', '결제 실패', '계약 전', '카드 등록 전', '지자체 종료 30일 전 미준비'],
      test: (s, c) => c === '전체' || (c === '지자체 사업' ? !!s.gov : c === '지자체 종료 30일 전 미준비' ? !!s.gov && App.govState(s).soon && !App.govState(s).ready : c === '결제 실패' ? s.payStatus === '결제 실패' : c === '카드 등록 전' ? !!s.conv && s.payMethod === '결제수단 등록 전' : c === '계약 전' ? !!s.conv && !s.conv.signedAt : false),
    },
    filters: [
      { key: 'name', label: '매장명', type: 'text', get: (s) => s.name + s.code },
      { key: 'kind', label: '구분', type: 'select', options: ['전환 매장', '지자체 사업'], test: (s, v) => (v === '전환 매장' ? !!s.conv : !!s.gov), w: 's' },
      { key: 'billing', label: '과금 유형', type: 'select', options: ['구독형', '단기 계약', '무상', '수수료형'], get: (s) => s.billingType, w: 's' },
      { key: 'plan', label: '요금제', type: 'select', options: () => D.plans.map((p) => p.name), get: (s) => (s.plan ? s.plan.name : ''), w: 's' },
      { key: 'pay', label: '결제 상태', type: 'select', options: [...App.PAY_STATES, '해당 없음'], test: (s, v) => (v === '해당 없음' ? App.payState(s) === '-' : App.payState(s) === v), w: 's' },
      { key: 'fee', label: '수수료율', type: 'num', suffix: '%', test: (s, [a, b]) => { const f = App.feeOf(s); return f.applies && (a === '' || f.total >= Number(a)) && (b === '' || f.total <= Number(b)); } },
      { key: 'install', label: '설치일', type: 'date', get: (s) => s.installDate },
    ],
    sticky: 5,
    columns: () => [
      ui.seqCol(), ...ui.storeCols((s) => s.code, (s) => `#/stores/${s.code}/fee`),
      { key: 'billingType', label: '과금 유형', width: 104 },
      { key: 'plan', label: '요금제', width: 208, render: (s) => (s.plan ? html`${s.plan.name} 월 ${fmt.won(s.plan.price)}${s.planPending ? html`<div class="sub">${fmt.date(s.planPending.from)}부터 ${fmt.won(s.planPending.price)}</div>` : ''}` : '-') },
      { key: 'payDay', label: '결제일', width: 104, render: payDay },
      { key: 'payStatus', label: '결제 상태', width: 224, render: (s) => html`${ui.badge(App.payState(s))}${App.payFreeLine(s) && !s.gov && !s.conv ? html`<div class="sub">${App.payFreeLine(s)}</div>` : ''}${s.gov ? html`<div class="sub">지자체 사업 무료 ~${fmt.date(s.gov.to)}</div>` : ''}${s.conv ? html`<div class="sub">${s.conv.label} 무료 ~${fmt.date(App.addDays(s.conv.firstPay, -1))}${s.conv.signedAt ? '' : ', 계약 전'}${s.payMethod === '결제수단 등록 전' ? ', 카드 등록 전' : ''}</div>` : ''}` },
      { key: 'fee', label: '수수료율', width: 96, num: true, render: feeText },
      { key: 'installDate', label: '설치일', width: 112, tnum: true, render: (s) => fmt.date(s.installDate) },
    ],
    actions: {
      plNew: () => { PL.d = { isNew: true, name: '', price: '', from: App.TODAY, reason: '' }; PL.errors = {}; App.render(); },
      plOpen: (el, id) => { const p = D.plans.find((x) => x.id === id); PL.d = { isNew: false, id, price: String(p.price), from: App.addDays(App.TODAY, 1), reason: '', scope: 'new' }; PL.sel = new Set(); PL.errors = {}; App.render(); },
      plCancel: () => { PL.d = null; PL.errors = {}; App.dirty = false; App.render(); },
      plF: (el, v) => { const k = el.id.slice(3); PL.d[k] = v; delete PL.errors[k]; App.dirty = true; App.render(); },
      plScope: (el, v) => { PL.d.scope = v; App.render(); },
      plSel: (el, on) => { const c = el.dataset.value; if (on) PL.sel.add(c); else PL.sel.delete(c); App.render(); },
      plSelAll: (el, on) => { const p = D.plans.find((x) => x.id === PL.d.id); planUsers(p).forEach((s) => (on ? PL.sel.add(s.code) : PL.sel.delete(s.code))); App.render(); },
      plSave: async () => {
        const d = PL.d;
        const e = {};
        const price = Number(String(d.price).replace(/,/g, ''));
        if (d.isNew && !d.name.trim()) e.name = '요금제명을 넣어 주세요';
        else if (d.isNew && D.plans.some((p) => p.name === d.name.trim())) e.name = '같은 이름의 요금제가 있어요';
        if (!d.price || isNaN(price) || price <= 0) e.price = '금액을 넣어 주세요';
        if (!d.from || d.from < App.TODAY) e.from = '오늘 이후 날짜로 골라 주세요';
        if (!d.reason.trim()) e.reason = '사유를 넣어 주세요';
        if (!d.isNew && d.scope === 'some' && !PL.sel.size) e.scope = true;
        PL.errors = e;
        if (e.scope) App.toast('함께 바꿀 기존 매장을 골라 주세요', 'bad');
        if (Object.keys(e).length) return App.render();
        if (d.isNew) {
          D.plans.push({ id: 'pl' + (D.plans.length + 1), name: d.name.trim(), price, from: d.from, pending: null });
          PL.d = null; App.dirty = false;
          App.toast('요금제를 추가했어요');
          return App.render();
        }
        const p = D.plans.find((x) => x.id === d.id);
        const targets = d.scope === 'all' ? planUsers(p) : d.scope === 'some' ? planUsers(p).filter((s) => PL.sel.has(s.code)) : [];
        if (!(await App.confirmOverwrite(p.pending))) return;
        const ok = await App.modal({ title: '요금제 금액을 바꿀까요?', body: `${fmt.date(d.from)}부터 새로 가입하는 매장은 월 ${fmt.won(price)}이에요${targets.length ? `. 기존 매장 ${targets.length}곳도 이날 결제분부터 바뀌어요` : '. 기존 매장은 지금 금액을 그대로 써요'}`, ok: '저장' });
        if (!ok) return;
        const reason = d.reason.trim();
        if (d.from === App.TODAY) { p.price = price; p.pending = null; } else p.pending = { price, from: d.from, reason };
        targets.forEach((s) => {
          const before = s.plan.price;
          if (d.from === App.TODAY) { s.plan = { ...s.plan, price }; s.planPending = null; } else s.planPending = { price, from: d.from, reason };
          App.addLog(s, '수정', `${p.name} 월 이용료를 ${fmt.won(before)}에서 ${fmt.won(price)}으로 ${d.from === App.TODAY ? '바꿨어요' : `${fmt.date(d.from)} 결제분부터 바꾸도록 예약했어요`} (사유: ${reason})`);
        });
        PL.d = null; App.dirty = false;
        App.toast(d.from === App.TODAY ? '요금제 금액을 바꿨어요' : '요금제 금액 변경을 예약했어요');
        App.render();
      },
    },
  });

  App.screens.usagePlans = {
    menu: 'usage',
    title: '이용 현황',
    render: () => html`<div class="page">${ui.pageHead({ title: '이용 현황' })}${usageTabs('plans')}${planPanel()}</div>`,
    get actions() { return App.screens.usage.actions; },
  };

  /* ---------- 11. 이용료 결제내역 ---------- */
  /* 개발명세 7.5: 결제일별 전체 매장의 월 이용료 청구 결과. 금액은 VAT 포함, 기본 검색 기간은 당일 */
  const fee = (b) => /이용료/.test(b.item);
  const vatIn = (n) => n + Math.floor(n * 0.1);
  const allBills = () => D.stores.flatMap((s) => s.bills.filter(fee).map((b) => ({ ...b, store: s }))).sort((a, b) => (a.date < b.date ? 1 : -1));
  const PAID = ['결제 완료', '납입 완료'];
  App.screens.billing = App.listScreen({
    id: 'bl', menu: 'billing', title: '이용료 결제내역', rowKey: 'id', rowHref: (b) => `#/stores/${b.code}/billing`,
    tip: ['적용 기준은 정산일이 아니라 결제일자예요', '금액은 VAT 포함이에요'],
    rows: allBills,
    emptyText: '청구한 내역이 없어요',
    onEnter: (ctx, L) => { if (!L.dayInit) { L.f.dateFrom = App.TODAY; L.f.dateTo = App.TODAY; L.dayInit = true; } },
    filters: [
      { key: 'date', label: '결제일자', type: 'date', get: (b) => b.date },
      { key: 'status', label: '상태', type: 'select', options: ['결제 완료', '결제 실패', '납입 대기', '납입 완료', '무료'], get: (b) => b.status, w: 's' },
      { key: 'name', label: '매장명', type: 'text', get: (b) => b.store.name + b.code },
    ],
    above: () => {
      const rows = App.screens.billing.filtered();
      const done = rows.filter((b) => PAID.includes(b.status));
      return html`<div class="summary" style="--cols:3">${[
        ['청구 건수', `${fmt.num(rows.length)}건`],
        ['결제 완료 금액', fmt.won(done.reduce((t, b) => t + vatIn(b.amount), 0))],
        ['결제 실패 건수', `${fmt.num(rows.filter((b) => b.status === '결제 실패').length)}건`],
      ].map(([k, v]) => html`<div class="summary-item"><span class="summary-label">${k}</span><span class="summary-value">${v}</span></div>`)}</div>`;
    },
    sticky: 1,
    columns: () => [
      ui.seqCol(),
      { key: 'date', label: '결제일자', width: 112, tnum: true, render: (b) => fmt.date(b.date) },
      { key: 'storeName', label: '매장명', width: 176, render: (b) => b.store.name },
      { key: 'code', label: '매장식별번호', width: 120, tnum: true },
      { key: 'plan', label: '요금제', width: 96, render: (b) => b.store.plan.name },
      { key: 'amount', label: '금액', width: 112, num: true, render: (b) => fmt.won(vatIn(b.amount)) },
      { key: 'method', label: '결제수단', width: 152, render: (b) => b.method || '-' },
      { key: 'status', label: '상태', width: 104, render: (b) => ui.badge(b.status) },
      { key: 'failReason', label: '실패 사유', width: 112, render: (b) => (b.status === '결제 실패' ? b.failReason || '-' : '-') },
      { key: 'links', label: '결제 링크 발송', width: 112, num: true, render: (b) => (b.status === '결제 실패' && b.store.payLink ? `${b.store.payLink.count}회` : '-') },
    ],
    footLeft: (rows) => html`총 <b class="tnum">${fmt.num(rows.length)}</b>건`,
  });

  /* ---------- 12. 수수료 설정 ----------
     수수료 정책(2026-12-08 결정): 정책마다 결제수단별 PG사와 소프트페이 매출을 둔다. 1차 원가는 PG사 원가표에서 따라온다
     정책은 브랜드, 매장에 걸고 브랜드 > 매장 > 기본 정책 순서로 따른다. 대리점에는 걸지 않고 지급률만 둔다 (2026-12-16 결정). 관리자만 걸고 고친다 */
  const F = { pol: 'p0', polPg: 'KICC', pEdit: null, cEdit: null, cPg: null, assign: null, errors: {}, upload: null, history: [], tierDraft: {} };
  const ADMIN_TIP = '관리자만 고칠 수 있어요';
  /* 대리점 또는 브랜드에 건 정책을 지금 따르는 매장 (해지 제외) */
  const reachOf = (name) => D.stores.filter((s) => s.serviceStatus !== '해지' && App.policyOf(s).by === name);
  const roOf = App.ro;
  const usedBy = (pid) => ({
    brands: D.brands.filter((b) => b.policyId === pid),
    stores: D.stores.filter((s) => s.policyId === pid),
  });
  const reach = (pid) => D.stores.filter((s) => s.serviceStatus !== '해지' && App.policyOf(s).policy.id === pid).length;
  const targetName = (kind, id) => (kind === '대리점' ? App.agency(id).name : kind === '브랜드' ? App.brand(id).name : App.storeBy(id).name);
  const targetOf = (kind, id) => (kind === '대리점' ? App.agency(id) : kind === '브랜드' ? App.brand(id) : App.storeBy(id));

  /* 매장 수수료 계산 방식: 세 조각을 누가 받고 어디서 정하는지 한 표로 보여 준다. 대리점 몫이 어떻게 더해지는지 담당자마다 다르게 이해해서 화면에 꺼내 둔다 (2026-12-16 팀 미팅)
     예시는 기본 정책, KICC 국내카드, 일반 구간, 상위 대리점이 있는 대리점이 모집한 매장이다 */
  /* 지급률 수정은 수수료 설정 영업 지급 수수료 탭에서만 한다. 대리점 관리, 브랜드 목록은 보기만 (2026-12-16 결정)
     매장 수수료 세 조각을 한 페이지에서 정하게 한다 */
  const RT = { id: null, d: null, errors: {} };
  const GR = { d: null, errors: {} };
  const BRT = { id: null, d: null, errors: {} };
  const GRADES = ['총판', '대리점', '딜러'];
  const rateBusy = () => !!(RT.id || GR.d || BRT.id);
  function gradeBox() {
    const d = GR.d;
    const e = GR.errors;
    const inp = (k, f) => ui.input({ id: `gr-${k}-${f}`, label: `${k} ${f === 'rate' ? '직접 모집' : '하위 모집'} 지급률`, value: d[k][f], w: 'xs', max: 5, num: true, suffix: '%', on: 'grF', bad: !!e[`${k}-${f}`] });
    const n = D.agencies.filter((a) => !App.agCustom(a)).length;
    return ui.panel({
      title: '등급 기본 지급률',
      tip: [`개별값이 없는 대리점 ${n}곳이 이 값을 따라요`, '개별값을 둔 대리점은 그대로예요'],
      actions: html`${ui.button({ label: '취소', action: 'grCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'grSave' })}`,
      body: html`<div style="max-width:560px">${ui.table({
        rows: GRADES.map((g) => ({ g })),
        rowKey: (r) => r.g,
        label: '등급 기본 지급률',
        noSeq: true,
        columns: [
          { key: 'g', label: '등급', width: 120, render: (r) => html`<b>${r.g}</b>` },
          { key: 'rate', label: '직접 모집', width: 160, tip: ['직접 모집한 매장에서 받아요'], render: (r) => inp(r.g, 'rate') },
          { key: 'subRate', label: '하위 모집', width: 160, grow: true, tip: ['아래 대리점/딜러가 모집한 매장에서 받아요'], render: (r) => (r.g === '딜러' ? html`<span class="muted">없음</span>` : inp(r.g, 'subRate')) },
        ],
      })}</div>
      <div class="inline-fields" style="margin-top:var(--sp-16)">
        ${ui.field({ label: '적용 시작 결제일자', tip: ['이날 결제분부터 적용해요', '지난 결제분에는 소급하지 않아요'], forId: 'gr-from', control: ui.input({ id: 'gr-from', type: 'date', value: d.from, w: 's', on: 'grF', bad: !!e.from }), error: e.from })}
        ${ui.field({ label: '사유', forId: 'gr-reason', control: ui.input({ id: 'gr-reason', value: d.reason, w: 'l', max: 100, on: 'grF', bad: !!e.reason }), error: e.reason })}
      </div>`,
    });
  }
  function rtBox() {
      const a = App.agency(RT.id);
      const d = RT.d;
      const e = RT.errors;
      return ui.panel({
        title: `${a.name} 영업 지급 수수료율`,
        actions: html`${ui.button({ label: '취소', action: 'rtCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'rtSave' })}`,
        body: html`<div class="inline-fields">
          ${ui.field({ label: '값', control: ui.segmented({ items: [{ value: '등급 기본값', label: '등급 기본값' }, { value: '개별값', label: '개별값' }], value: d.custom ? '개별값' : '등급 기본값', action: 'rtCustom', label: '지급률 값' }) })}
          ${d.custom ? ui.field({ label: '직접 모집 지급률', tip: ['매장 수수료에 더해지는 비율이에요. 총 수수료가 아니에요', '대리점마다 한 가지 비율만 둬요'], forId: 'rt-rate', control: ui.input({ id: 'rt-rate', value: d.rate, w: 'xs', max: 5, num: true, suffix: '%', on: 'rtF', bad: !!e.rate }), error: e.rate }) : ''}
          ${d.custom && a.grade !== '딜러' ? ui.field({ label: '하위 모집 지급률', tip: ['하위 대리점/딜러가 모집한 매장에서 따로 지급해요', '매장 수수료에 더해지는 비율이에요'], forId: 'rt-subRate', control: ui.input({ id: 'rt-subRate', value: d.subRate, w: 'xs', max: 5, num: true, suffix: '%', on: 'rtF', bad: !!e.subRate }), error: e.subRate }) : ''}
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
          return html`<div style="margin-top:var(--sp-16)">${ui.msg(`모집한 매장 예시: PG사 원가 ${fmt.pct(cost)} + 소프트페이 매출 ${fmt.pct(soft)} + 대리점 ${fmt.pct(r)}${upSum ? ` + 상위 대리점 ${fmt.pct(upSum)}` : ''} = 매장 수수료 ${fmt.pct(total)}`, 'info')}</div>`;
        })()}`,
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

  /* 대리점마다 매장 수수료가 어떻게 쌓이고 대리점이 얼마를 가져가는지 한 줄로 보여 준다 (2026-12-16)
     예시 값은 기본 정책, KICC 국내카드, 일반 구간. 정책이 걸린 매장은 소프트페이 매출만 달라진다 */
  function agencyStructPanel() {
    const cost = App.pgCostOf('KICC', 'card', '일반');
    const base = App.policySoft(App.policy('p0'), 'KICC', 'card');
    const soft = base ? base.soft : 0;
    const rows = D.agencies.filter((a) => a.status === '활성').map((a) => {
      const split = App.salesSplit({ type: 'agency', id: a.id });
      const up = split.filter((x) => x.role === '상위');
      const upRate = +up.reduce((n, x) => n + x.rate, 0).toFixed(2);
      return { key: a.id, a, up, upRate, total: +(cost + soft + App.agRate(a) + upRate).toFixed(2) };
    });
    const can = App.canFeeAdmin();
    const why = () => (can ? (rateBusy() ? '수정 중인 내용을 먼저 저장하거나 취소해 주세요' : null) : ADMIN_TIP);
    return ui.panel({
      title: '대리점별 수수료 구조',
      actions: html`${ui.pickBar({ id: 'agst', rows, rowKey: 'key', actions: [{ label: '지급률 수정', action: 'rtOpen', disabled: () => !can || rateBusy(), why }] })}${ui.button({ label: '등급 기본값 수정', action: 'grOpen', disabled: !can || rateBusy(), title: why() })}`,
      tip: ['국내카드, 기본 정책, KICC 일반 구간 기준이에요', '하위 모집은 아래 대리점 매장에서 더 받는 비율이에요'],
      flush: true,
      body: ui.table({
        rows, rowKey: 'key', label: '대리점별 수수료 구조', pick: 'agst',
        columns: [
          { key: 'name', label: '대리점명', width: 152, render: (r) => html`<b>${r.a.name}</b><div class="sub">${r.a.grade}</div>` },
          { key: 'cost', label: 'PG사 원가', width: 88, num: true, render: () => fmt.pct(cost) },
          { key: 'soft', label: '소프트페이 매출', width: 112, num: true, render: () => fmt.pct(soft) },
          { key: 'rate', label: '대리점', width: 88, num: true, render: (r) => html`<b>${fmt.pct(App.agRate(r.a))}</b>${App.agCustom(r.a) ? html`<div class="sub">${ui.badge('개별', 'brand')}</div>` : ''}${r.a.ratePending ? html`<div class="sub">${fmt.date(r.a.ratePending.from)}부터 ${fmt.pct(r.a.ratePending.rate)}</div>` : ''}` },
          { key: 'up', label: '상위 대리점 몫', width: 168, grow: true, tip: ['위 대리점이 하위 모집 지급률로 받는 몫이에요', '맨 위 대리점부터 보여요'], render: (r) => (r.up.length ? r.up.slice().reverse().map((x) => html`<div>${x.name} <span class="tnum">${fmt.pct(x.rate)}</span></div>`) : html`<span class="muted">-</span>`) },
          { key: 'total', label: '매장 수수료', width: 96, num: true, render: (r) => html`<b>${fmt.pct(r.total)}</b>` },
          { key: 'sub', label: '하위 모집', width: 88, num: true, render: (r) => (r.a.grade === '딜러' ? html`<span class="muted">-</span>` : fmt.pct(App.agSub(r.a))) },
        ],
      }),
    });
  }

  /* 정책 목록은 왼쪽 세로 목록, 고른 정책의 결제수단별 수수료는 오른쪽에 둔다 (2026-12-08) */
  function policyList() {
    return html`<div class="panel pol-list" role="list">${D.feePolicies.map((p) => {
      return html`<button type="button" role="listitem" class="pol-item${p.id === F.pol ? ' is-on' : ''}" data-action="polPick" data-value="${p.id}" aria-current="${p.id === F.pol ? 'true' : 'false'}"${F.pEdit ? ' disabled' : ''}>
        <span class="pol-item-top"><span class="pol-item-name">${p.name}</span>${p.sample ? ui.badge('예시', 'neutral') : ''}</span>
        ${p.note ? html`<span class="pol-item-note">${p.note}</span>` : ''}
      </button>`;
    })}</div>`;
  }

  function policyDetail(can) {
    const p = App.policy(F.pol);
    const d = F.pEdit;
    const e = F.errors;
    const head = d ? html`<div class="inline-fields" style="padding:var(--sp-16) var(--sp-24)">
      ${ui.field({ label: '정책명', forId: 'pe-name', control: ui.input({ id: 'pe-name', value: d.name, w: 'm', max: 30, on: 'pe', bad: !!e.peName }), error: e.peName })}
      ${ui.field({ label: '설명', forId: 'pe-note', control: ui.input({ id: 'pe-note', value: d.note, w: 'l', max: 60, on: 'pe' }) })}
      ${d.isNew ? '' : ui.field({ label: '적용 시작 결제일자', tip: ['이날 결제분부터 이 정책을 따르는 매장 모두에 적용해요', '지난 결제분에는 소급하지 않아요'], forId: 'pe-from', control: ui.input({ id: 'pe-from', type: 'date', value: d.from, w: 's', on: 'pe', bad: !!e.peFrom }), error: e.peFrom })}
      ${ui.field({ label: '사유', forId: 'pe-reason', control: ui.input({ id: 'pe-reason', value: d.reason, w: 'l', max: 100, on: 'pe', bad: !!e.peReason }), error: e.peReason })}
    </div>` : '';
    /* 같은 구분끼리 모아 구분은 첫 줄에만 적는다 */
    const groups = [...new Set(D.payMethods.map((m) => m.group))];
    const pg = F.polPg;
    /* PG사 탭: 같은 정책 안에서 PG사마다 소프트페이 매출을 따로 정하고, 그 PG사 1차 원가를 더한 매장 수수료 예시를 바로 보여 준다 (2026-12-16 팀 미팅)
       예시는 일반 구간 원가에 영업 지급 수수료가 없는 매장 기준이다. 대리점이나 브랜드가 모집한 매장은 그 지급률이 더해진다 */
    const methods = groups.flatMap((g) => D.payMethods.filter((m) => m.group === g)).filter((m) => App.pgCostOf(pg, m.key, '일반') != null);
    const softOf = (m) => { if (d) return d.byPg[pg][m.key]; const r = App.policySoft(p, pg, m.key); return r ? r.soft : null; };
    const costOf = (m) => App.pgCostOf(pg, m.key, '일반');
    const totalOf = (m) => { const v = softOf(m); return v === '' || v == null || isNaN(Number(v)) ? null : +(costOf(m) + Number(v)).toFixed(2); };
    const pgTabs = html`<div style="padding:var(--sp-12) var(--sp-24) var(--sp-16)">${ui.segmented({ items: D.pgs.map((x) => ({ value: x, label: x })), value: pg, action: 'polPg', label: 'PG사' })}</div>`;
    const first = (m) => { const i = methods.indexOf(m); return i === 0 || methods[i - 1].group !== m.group; };
    const table = ui.table({
      rows: methods, rowKey: 'key', label: `${p.name} 결제수단`,
      rowClass: (m) => (first(m) && methods.indexOf(m) > 0 ? 'grp-start' : ''),
      columns: [
        { key: 'group', label: '구분', width: 120, render: (m) => (first(m) ? m.group : html`<span></span>`) },
        { key: 'name', label: '결제수단', width: 152 },
        { key: 'cost', label: `1차 원가(${pg})`, width: 136, num: true, render: (m) => fmt.pct(costOf(m)) },
        { key: 'soft', label: '소프트페이 매출', width: 144, num: true, render: (m) => (d ? ui.input({ id: 'ps-' + m.key, value: d.byPg[pg][m.key], w: 'xs', max: 5, num: true, suffix: '%', on: 'peRow', bad: !!e['ps-' + pg + '-' + m.key], label: m.name + ' 소프트페이 매출' }) : softOf(m) != null ? fmt.pct(softOf(m)) : html`<span class="muted">-</span>`) },
        { key: 'total', label: '매장 수수료 예시', width: 144, grow: true, num: true, render: (m) => (totalOf(m) != null ? html`<b class="tnum">${fmt.pct(totalOf(m))}</b>` : html`<span class="muted">-</span>`) },
      ],
    });
    const pend = p.pending ? html`<div style="padding:var(--sp-12) var(--sp-24)">${ui.msg(`${fmt.date(p.pending.from)} 결제분부터 정책 값을 바꾸도록 예약했어요 (사유: ${p.pending.reason})`, 'warn')}</div>` : '';
    return ui.panel({
      title: d && d.isNew ? '새 정책 소프트페이 매출' : `${p.name} 소프트페이 매출`,
      tip: ['PG사마다 결제수단별 소프트페이 매출을 정해요', '매장 PG사를 바꿔도 수수료가 이어져요'],
      actions: d ? html`${ui.button({ label: '취소', action: 'peCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'peSave' })}` : html`${ui.button({ label: '복사해서 새 정책', icon: 'plus', action: 'peNew', disabled: !can || !!F.cEdit || !!F.assign, title: can ? null : ADMIN_TIP })}${ui.button({ label: '수정', action: 'peOpen', disabled: !can || !!F.cEdit || !!F.assign, title: can ? null : ADMIN_TIP })}`,
      flush: true,
      body: html`${pend}${head}${pgTabs}<div class="table-scroll" style="max-height:none">${table}</div>`,
    });
  }

  /* PG사 원가표: 이 사이트가 원가의 단일 기준이다 (2026-12-08 결정). 항목마다 원가, 계약방식, 계약 여부, 비고를 관리한다 */
  const costRows = () => D.pgs.flatMap((pg) => D.payMethods.filter((m) => App.pgEntry(pg, m.key)).map((m) => ({ id: `${pg}|${m.key}`, pg, m, e: App.pgEntry(pg, m.key) })))
    .filter((r) => !F.cPg || r.pg === F.cPg);
  const rateText = (rate) => (typeof rate === 'number' ? fmt.pct(rate) : `${fmt.pct(rate['영세'])}~${fmt.pct(rate['일반'])}`);

  function costEditBox() {
    const d = F.cEdit;
    const er = F.errors;
    const freeMethods = d.pg ? D.payMethods.filter((m) => !App.pgEntry(d.pg, m.key)) : [];
    const rateFields = d.kind === '정률'
      ? ui.field({ label: '원가', forId: 'ce-flat', control: ui.input({ id: 'ce-flat', value: d.flat, w: 'xs', max: 5, num: true, suffix: '%', on: 'ceF', bad: !!er['ce-flat'] }) })
      : D.tiers.map((t, i) => ui.field({ label: t, forId: `ce-t${i}`, control: ui.input({ id: `ce-t${i}`, value: d.tiers[t], w: 'xs', max: 5, num: true, suffix: '%', on: 'ceF', bad: !!er[`ce-t${i}`] }) }));
    return html`<div style="padding:var(--sp-16) var(--sp-24)">
      <div class="inline-fields">
        ${d.isNew ? html`${ui.field({ label: 'PG사', forId: 'ce-pg', control: ui.select({ id: 'ce-pg', value: d.pg, w: 's', on: 'ceF', placeholder: '선택', options: D.pgs, bad: !!er.cePg }), error: er.cePg })}
          ${ui.field({ label: '결제수단', forId: 'ce-m', control: ui.select({ id: 'ce-m', value: d.m, w: 'm', on: 'ceF', placeholder: d.pg ? '고르기' : 'PG사를 먼저 골라 주세요', disabled: !d.pg, options: freeMethods.map((m) => ({ value: m.key, label: m.name })), bad: !!er.ceM }), error: er.ceM })}
          ${ui.field({ label: '원가 방식', control: ui.segmented({ items: [{ value: '매출구간별', label: '매출구간별' }, { value: '정률', label: '정률' }], value: d.kind, action: 'ceKind', label: '원가 방식' }) })}`
        : html`<p><b>${d.pg}</b> ${App.method(d.m).name}</p>`}
      </div>
      <div class="inline-fields" style="margin-top:var(--sp-12)">${rateFields}</div>
      <div class="inline-fields" style="margin-top:var(--sp-12)">
        ${ui.field({ label: '계약 방식', forId: 'ce-via', control: ui.select({ id: 'ce-via', value: d.via, w: 's', on: 'ceF', options: D.pgVia }) })}
        ${ui.field({ label: '계약 여부', control: ui.segmented({ items: [{ value: '계약', label: '계약' }, { value: '미계약', label: '미계약' }], value: d.contract ? '계약' : '미계약', action: 'ceContract', label: '계약 여부' }) })}
        ${ui.field({ label: '비고', forId: 'ce-note', control: ui.input({ id: 'ce-note', value: d.note, w: 'l', max: 100, on: 'ceF' }) })}
      </div>
      <div class="inline-fields" style="margin-top:var(--sp-12)">
        ${ui.field({ label: '적용 시작 결제일자', tip: ['이날 결제분부터 새 원가를 적용해요', '지난 결제분에는 소급하지 않아요'], forId: 'ce-from', control: ui.input({ id: 'ce-from', type: 'date', value: d.from, w: 's', on: 'ceF', bad: !!er.ceFrom }), error: er.ceFrom })}
        ${ui.field({ label: '사유', forId: 'ce-reason', control: ui.input({ id: 'ce-reason', value: d.reason, w: 'l', max: 100, on: 'ceF', bad: !!er.ceReason }), error: er.ceReason })}
      </div>
    </div>`;
  }

  function costPanel(can) {
    const d = F.cEdit;
    const busy = !!F.pEdit || !!F.assign || !!d;
    const table = ui.table({
      rows: costRows(), rowKey: 'id', label: 'PG사 원가표', pick: 'cost',
      columns: [
        { key: 'pg', label: 'PG사', width: 128 },
        { key: 'm', label: '결제수단', width: 152, render: (r) => r.m.name },
        { key: 'via', label: '계약 방식', width: 96, render: (r) => r.e.via },
        { key: 'contract', label: '계약 여부', width: 88, render: (r) => ui.badge(r.e.contract ? '계약' : '미계약', r.e.contract ? 'ok' : 'warn') },
        ...D.tiers.map((t) => ({ key: t, label: t, width: 72, num: true, render: (r) => fmt.pct(typeof r.e.rate === 'number' ? r.e.rate : r.e.rate[t]) })),
        { key: 'note', label: '비고', width: 300, render: (r) => html`${r.e.checked ? '' : html`${ui.badge('PG 담당 확인 전', 'neutral')} `}${r.e.note ? html`<span class="sub">${r.e.note}</span>` : ''}${r.e.pending ? html`<div class="sub">${fmt.date(r.e.pending.from)} 결제분부터 ${rateText(r.e.pending.rate)}</div>` : ''}` },
      ],
    });
    return ui.panel({
      title: 'PG사 원가표',
      tip: ['PG사 계약 1차 원가예요. 이 표가 원가의 기준이에요', '비어 있는 결제수단은 그 PG사에서 받을 수 없어요'],
      actions: d ? html`${ui.button({ label: '취소', action: 'ceCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'ceSave' })}` : html`${ui.pickBar({ id: 'cost', rows: costRows(), actions: [{ label: '수정', action: 'ceOpen', disabled: () => !can || busy, why: () => (can ? null : ADMIN_TIP) }] })}${ui.select({ id: 'c-pg', value: F.cPg || '', w: 's', on: 'cePg', placeholder: '모든 PG사', options: D.pgs, label: 'PG사로 거르기' })}${ui.button({ label: '원가 추가', icon: 'plus', action: 'ceNew', disabled: !can || busy, title: can ? null : ADMIN_TIP })}`,
      flush: true,
      body: html`${d ? costEditBox() : ''}<div class="table-scroll" style="max-height:480px">${table}</div>${F.history.length ? html`<div style="padding:var(--sp-12) var(--sp-24)">${F.history.map((h) => html`<p class="sub">${h}</p>`)}</div>` : ''}`,
    });
  }

  function assignRows() {
    const one = (kind, t, id, href, extra) => ({ key: kind + id, kind, id, name: t.name, href, policy: t.policyId ? App.policy(t.policyId).name : null, pend: t.policyPending, ...extra });
    return [
      ...D.brands.filter((b) => b.policyId || b.policyPending).map((b) => one('브랜드', b, b.id, `#/stores?brand=${b.id}`, {})),
      ...D.stores.filter((s) => s.policyId || s.policyPending || (s.overrides && Object.keys(s.overrides).length)).map((s) => one('매장', s, s.code, `#/stores/${s.code}/fee`, { over: Object.keys(s.overrides || {}).length, overLog: s.overrideLog })),
    ];
  }

  function assignBox() {
    const x = F.assign;
    if (!x) return '';
    const e = F.errors;
    const opts = x.kind === '브랜드' ? D.brands.filter((b) => b.id !== 'b0').map((b) => ({ value: b.id, label: b.name })) : null;
    return html`<div style="padding:var(--sp-16) var(--sp-24)"><div class="inline-edit" style="margin-top:0;padding-top:0;border-top:0"><div class="inline-edit-head"><h3>정책 적용</h3><div class="btn-group">${ui.button({ label: '취소', action: 'asCancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'asSave' })}</div></div><div class="inline-fields">
      ${ui.field({ label: '대상', control: ui.segmented({ items: ['브랜드', '매장'].map((k) => ({ value: k, label: k })), value: x.kind, action: 'asKind', label: '대상 종류' }) })}
      ${opts ? ui.field({ label: x.kind, forId: 'as-id', control: ui.select({ id: 'as-id', value: x.id, w: 'm', placeholder: `${x.kind} 선택`, on: 'asF', bad: !!e.asId, options: opts }), error: e.asId })
        : ui.field({ label: '매장식별코드', tip: ['브랜드에 정책이 없는 매장만 걸 수 있어요'], forId: 'as-id', control: ui.input({ id: 'as-id', value: x.id, w: 's', max: 7, on: 'asF', bad: !!e.asId }), error: e.asId })}
      ${ui.field({ label: '정책', forId: 'as-policyId', control: ui.select({ id: 'as-policyId', value: x.policyId, w: 'm', on: 'asF', options: [{ value: 'none', label: '정책 해제' }, ...D.feePolicies.filter((p) => p.id !== 'p0').map((p) => ({ value: p.id, label: p.name }))] }) })}
      ${ui.field({ label: '적용 시작 결제일자', tip: ['이날 결제분부터 적용해요', '지난 결제분에는 소급하지 않아요'], forId: 'as-from', control: ui.input({ id: 'as-from', type: 'date', value: x.from, w: 's', on: 'asF', bad: !!e.asFrom }), error: e.asFrom })}
      ${ui.field({ label: '사유', forId: 'as-reason', control: ui.input({ id: 'as-reason', value: x.reason, w: 'l', max: 100, on: 'asF', bad: !!e.asReason }), error: e.asReason })}
    </div></div></div>`;
  }

  /* 고른 정책을 쓰는 대상: 정책을 건 대리점, 브랜드, 매장과 이 정책을 따르면서 일부 값을 따로 정한 매장 (2026-12-11 탭 합침) */
  function policyTargets(pid) {
    const pend = (t) => t.policyPending && (t.policyPending.policyId || null) === pid;
    return assignRows().filter((r) => {
      if (r.kind === '매장') { const st = App.storeBy(r.id); return App.policyOf(st).policy.id === pid || pend(st); }
      const t = targetOf(r.kind, r.id);
      return t.policyId === pid || pend(t);
    });
  }
  function targetsPanel(can, ctx) {
    const p = App.policy(F.pol);
    const rows = App.viewRows(ctx, policyTargets(F.pol));
    return ui.panel({
      title: `${App.josa(p.name, '을', '를')} 쓰는 대상`,
      tip: ['둘 다 걸리면 브랜드 정책, 없으면 기본 정책을 따라요', '대리점에는 정책을 걸지 않아요'],
      actions: ui.button({ label: '정책 적용', icon: 'plus', action: 'asOpen', disabled: !can || !!F.assign || !!F.pEdit || !!F.cEdit, why: can ? '수정 중인 내용을 먼저 저장하거나 취소해 주세요' : ADMIN_TIP }),
      flush: true,
      body: html`${assignBox()}${F.pol === 'p0' ? html`<div class="flush-msg">${ui.msg('대리점, 브랜드, 매장 어디에도 정책을 걸지 않은 매장은 모두 기본 정책을 따르고, 아래는 그중 일부 값을 따로 정한 매장이에요', 'info')}</div>` : ''}${ui.table({
        rows, rowKey: 'key', label: '이 정책을 쓰는 대상',
        empty: ui.empty({ text: F.pol === 'p0' ? '따로 값을 정한 매장이 없어요' : '이 정책을 건 대상이 없지만 정책 적용으로 대리점, 브랜드, 매장에 걸 수 있어요' }),
        columns: [
          { key: 'kind', label: '구분', width: 72 },
          { key: 'name', label: '대상', width: 200, render: (r) => html`<a class="cell-link" href="${r.href}">${r.name}</a>${r.pend ? html`<div class="sub">${fmt.date(r.pend.from)}부터 ${r.pend.policyId ? App.policy(r.pend.policyId).name : '정책 해제'} 예약</div>` : ''}` },
          { key: 'over', label: '정책과 다른 수수료', tip: ['정책 값 대신 이 매장만 소프트페이 매출을 따로 정한 결제수단 수예요', '매장 상세 이용료 및 결제에서 고쳐요'], width: 168, render: (r) => html`${r.over ? html`결제수단 ${r.over}개${r.overLog ? ui.tip([`사유: ${r.overLog.reason}`]) : ''}` : '-'}` },
          { key: 'reach', label: '적용 매장 수', width: 112, num: true, render: (r) => (r.kind === '매장' ? '-' : html`<button type="button" class="cell-link" data-action="reachList" data-value="${r.name}">${reachOf(r.name).length}곳</button>`) },
        ],
      })}`,
    });
  }

  /* 영업 지급 수수료: 결제일자가 그달인 결제 금액 x 지급률을 지급 대상마다 자동으로 더한다 (2026-12-11)
     지급 대상은 모집한 대리점(직접 모집 지급률), 그 위 상위 대리점(하위 모집 지급률), 영업 귀속 브랜드(브랜드 지급률) */
  function brandRatePanel() {
    const can = App.canFeeAdmin();
    const why = () => (can ? (rateBusy() ? '수정 중인 내용을 먼저 저장하거나 취소해 주세요' : null) : ADMIN_TIP);
    const rows = D.brands.filter((b) => b.id !== 'b0').map((b) => ({ key: b.id, b, n: D.stores.filter((s) => s.serviceStatus !== '해지' && s.salesAttr.type === 'brand' && s.salesAttr.id === b.id).length }));
    return ui.panel({
      title: '브랜드별 지급률',
      tip: ['영업 귀속이 브랜드인 매장에서 그 브랜드에 지급해요', '새 브랜드는 0%로 시작해요'],
      actions: ui.pickBar({ id: 'brst', rows, rowKey: 'key', actions: [{ label: '지급률 수정', action: 'brtOpen', disabled: () => !can || rateBusy(), why }] }),
      flush: true,
      body: html`<div class="table-scroll" style="max-height:360px">${ui.table({
        rows, rowKey: 'key', label: '브랜드별 지급률', pick: 'brst',
        columns: [
          { key: 'name', label: '브랜드', width: 200, grow: true, render: (r) => r.b.name },
          { key: 'n', label: '영업 귀속 매장 수', width: 144, num: true, render: (r) => `${r.n}곳` },
          { key: 'rate', label: '지급률', width: 144, num: true, render: (r) => html`${fmt.pct(r.b.salesRate || 0)}${r.b.ratePending ? html`<div class="sub">${fmt.date(r.b.ratePending.from)}부터 ${fmt.pct(r.b.ratePending.rate)}</div>` : ''}` },
        ],
      })}</div>`,
    });
  }

  function payoutRows(month) {
    const by = {};
    /* 통합결제 정산은 매장별 금액(parts)으로 나눠 영업 지급을 계산한다 (2026-12-15 결정 88) */
    D.settlements.filter((x) => (x.paidOn || '').slice(0, 7) === month).flatMap((x) => x.parts || [x]).forEach((x) => {
      const st = App.storeBy(x.store);
      if (!st) return;
      App.salesSplit(st.salesAttr).forEach((sp) => {
        if (!sp.rate) return;
        const kind = sp.role === '브랜드' ? '브랜드' : '대리점';
        const k = kind + sp.name + sp.role;
        const r = by[k] || (by[k] = { key: k, kind, name: sp.name, role: sp.role === '모집' ? '직접 모집' : sp.role === '상위' ? '하위 모집' : '브랜드 귀속', rate: sp.rate, stores: {}, amount: 0, pay: 0 });
        const one = r.stores[st.code] || (r.stores[st.code] = { code: st.code, name: st.name, amount: 0, pay: 0 });
        const pay = Math.round(x.amount * sp.rate / 100);
        one.amount += x.amount; one.pay += pay; r.amount += x.amount; r.pay += pay;
      });
    });
    return Object.values(by).sort((a, b) => b.pay - a.pay);
  }
  function payoutPanel() {
    const months = [...new Set(D.settlements.map((x) => (x.paidOn || '').slice(0, 7)).filter(Boolean))].sort().reverse();
    if (!F.payMonth || !months.includes(F.payMonth)) F.payMonth = months[0];
    const rows = payoutRows(F.payMonth);
    const tot = rows.reduce((t, r) => ({ amount: t.amount + r.amount, pay: t.pay + r.pay }), { amount: 0, pay: 0 });
    const [y, m] = (F.payMonth || '').split('-');
    return ui.panel({
      title: '영업 지급 수수료',
      tip: ['대리점이나 브랜드에 내주는 비용이에요. 소프트먼트 몫이 아니에요', '지난 결제분에는 소급하지 않아요'],
      actions: ui.select({ id: 'po-month', value: F.payMonth, w: 's', on: 'payMonth', options: months.map((x) => ({ value: x, label: `${x.slice(0, 4)}년 ${Number(x.slice(5))}월` })), label: '결제 월' }),
      flush: true,
      body: html`<div class="flush-msg">${ui.msg(`${y}년 ${Number(m)}월 결제분 지급액 = 지급 대상 매장의 결제 금액 × 지급률. 매장마다 셈해서 대상별로 더해요`, 'info')}</div>
      <div class="payout-sum">
        <div><span class="summary-label">지급 대상</span><b class="tnum">${new Set(rows.map((r) => r.kind + r.name)).size}곳</b></div>
        <div><span class="summary-label">대상 결제 금액</span><b class="tnum">${fmt.won(tot.amount)}</b></div>
        <div><span class="summary-label">지급액 합계</span><b class="tnum">${fmt.won(tot.pay)}</b></div>
      </div>
      ${ui.table({
        rows, rowKey: 'key', label: '영업 지급 수수료',
        empty: ui.empty({ text: '이달 지급할 영업 지급 수수료가 없어요' }),
        columns: [
          { key: 'kind', label: '구분', width: 72 },
          { key: 'name', label: '지급 대상', width: 176 },
          { key: 'role', label: '지급 기준', width: 104, tip: ['직접 모집: 대리점이 직접 모집한 매장', '하위 모집: 아래 대리점이 모집한 매장'] },
          { key: 'rate', label: '지급률', width: 80, num: true, render: (r) => fmt.pct(r.rate) },
          { key: 'n', label: '대상 매장 수', width: 112, num: true, render: (r) => html`<button type="button" class="cell-link" data-action="payStores" data-value="${r.key}">${Object.keys(r.stores).length}곳</button>` },
          { key: 'amount', label: '대상 결제 금액', width: 144, num: true, render: (r) => fmt.won(r.amount) },
          { key: 'pay', label: '지급액', width: 128, num: true, render: (r) => html`<b>${fmt.won(r.pay)}</b>` },
        ],
      })}`,
    });
  }

  App.screens.fees = {
    menu: 'fees',
    title: '수수료 설정',
    onEnter() { RT.id = null; GR.d = null; BRT.id = null; Object.assign(F, { pol: 'p0', pEdit: null, cEdit: null, assign: null, errors: {}, upload: null, polQ: null, tierDraft: {} }); },
    loading: () => html`<div class="page">${ui.pageHead({ title: '수수료 설정' })}<div class="panel">${ui.loading({ rows: 6 })}</div></div>`,
    render(ctx) {
      const can = App.canFeeAdmin();
      /* 세로로 길게 이어지던 네 영역을 탭으로 나눠 필요한 곳만 바로 연다 (2026-12-08) */
      /* 탭 이름은 총 수수료 조각 이름에 맞춘다. 정책 적용 대상은 소프트페이 매출(정책) 탭에 합쳤다 (2026-12-11) */
      /* 수수료 조각 탭 셋을 먼저 두고, 성격이 다른 매출구간 대조는 맨 뒤에 둔다 (2026-12-16) */
      const FEE_TABS = [['policy', '소프트페이 매출(정책)'], ['cost', 'PG사 원가'], ['payout', '영업 지급 수수료'], ['tier', '매출구간(파일 대조)']];
      const tab = FEE_TABS.some(([k]) => k === ctx.params.tab) ? ctx.params.tab : 'policy';
      /* 매장 상세에서 정책 이름을 누르고 오면 그 정책을 골라 둔다 */
      if (ctx.query.pol && App.policy(ctx.query.pol) && F.polQ !== ctx.query.pol && !F.pEdit) { F.pol = ctx.query.pol; F.polQ = ctx.query.pol; }
      const up = F.upload;
      return html`<div class="page">
        ${ui.pageHead({ title: '수수료 설정', tip: ['매장 수수료 = PG사 원가 + 소프트페이 매출 + 영업 지급 수수료', '대리점 몫은 정책이 아니라 지급률로 더해요'] })}
        ${ui.tabs(FEE_TABS.map(([k, l]) => ({ key: k, label: l, href: `#/fees/${k}` })), tab)}
        <div class="stack">
          ${tab === 'policy' ? html`<div class="pol-split">${ui.panel({
            title: '정책 목록',
            tip: ['정책을 누르면 오른쪽에 PG사별 수수료가 나와요', '정책을 쓰는 곳은 수수료 표 아래에 있어요'],
            body: policyList(),
            flush: true,
          })}
          <div class="stack">${policyDetail(can)}${targetsPanel(can, ctx)}</div></div>` : ''}
          ${tab === 'cost' ? costPanel(can) : ''}
          ${tab === 'payout' ? html`${GR.d ? gradeBox() : RT.id ? rtBox() : BRT.id ? brandRateBox() : ''}${agencyStructPanel()}${brandRatePanel()}${payoutPanel()}` : ''}
          ${tab === 'tier' ? ui.panel({
            title: '구간 파일 대조',
            tip: ['구간 파일을 올리면 사업자등록번호로 자동 대조해요', '못 찾은 매장만 확인 목록에 보여요'],
            /* 구간 지정은 고른 뒤 저장해야 반영한다. 고른 게 있으면 저장 및 취소 버튼이 나온다 (2026-12-11) */
            actions: Object.keys(F.tierDraft).length
              ? html`${ui.button({ label: '취소', action: 'tierCancel' })}${ui.button({ label: `저장 (${Object.keys(F.tierDraft).length}곳)`, variant: 'primary', action: 'tierSave', disabled: !can, why: ADMIN_TIP })}`
              : ui.button({ label: '구간 파일 올리기', icon: 'upload', action: 'upload' }),
            flush: !!up,
            body: up ? html`<div class="flush-msg">${ui.msg(html`${up.file}에서 ${fmt.num(up.matched)}곳을 대조했고 ${fmt.num(up.changed)}곳의 매출구간을 바꿨어요${up.missing.length ? html`<br>구간을 찾지 못한 ${up.missing.length}곳을 확인해 주세요` : ''}`, up.missing.length ? 'warn' : 'ok')}</div>${ui.table({
              rows: up.missing, rowKey: 'code', label: '구간을 찾지 못한 매장',
              empty: ui.empty({ text: '구간을 모두 찾았어요' }),
              columns: [
                ui.seqCol(), ...ui.storeCols((s) => s.code, (s) => `#/stores/${s.code}/fee`),
                { key: 'bizNo', label: '사업자등록번호', width: 144, tnum: true },
                { key: 'tier', label: '현재 구간', width: 112 },
                { key: 'set', label: '구간 지정', width: 160, render: (s) => ui.select({ id: 'mt-' + s.code, value: F.tierDraft[s.code] || s.tier, w: 's', on: 'setTier', options: D.tiers, label: '구간 지정' }) },
              ],
            })}` : html`<p class="sub">2026.07.01에 상반기 파일을 대조했고 다음 파일은 2027년 1월에 들어와요</p>`,
          }) : ''}
        </div>
      </div>`;
    },
    actions: {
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
      polPick: (el, id) => { if (F.pEdit) return; F.pol = id; App.render(); },
      polPg: (el, v) => { F.polPg = v; App.render(); },
      /* 정책 수정/복사 */
      peOpen: () => { const p = App.policy(F.pol); F.pEdit = { isNew: false, name: p.name, note: p.note, from: App.addDays(App.TODAY, 1), reason: '', byPg: Object.fromEntries(D.pgs.map((g) => [g, Object.fromEntries(D.payMethods.map((m) => { const r = App.policySoft(p, g, m.key); return [m.key, r ? String(r.soft) : '']; }))])) }; F.errors = {}; App.render(); },
      peNew: () => { App.screens.fees.actions.peOpen(); Object.assign(F.pEdit, { isNew: true, name: `${App.policy(F.pol).name} 복사본`, note: '' }); App.render(); },
      peCancel: () => { F.pEdit = null; F.errors = {}; App.dirty = false; App.render(); },
      pe: (el, v) => { const k = el.id.slice(3); F.pEdit[k] = v; delete F.errors['pe' + k[0].toUpperCase() + k.slice(1)]; App.dirty = true; App.render(); },
      peRow: (el, v) => { const m = el.id.slice(3); F.pEdit.byPg[F.polPg][m] = v; delete F.errors['ps-' + F.polPg + '-' + m]; App.dirty = true; App.render(); },
      peSave: async () => {
        const d = F.pEdit;
        const e = {};
        if (!d.name.trim()) e.peName = '정책명을 넣어 주세요';
        else if (D.feePolicies.some((p) => p.name === d.name.trim() && (d.isNew || p.id !== F.pol))) e.peName = '같은 이름의 정책이 있어요';
        if (!d.isNew && (!d.from || d.from <= App.TODAY)) e.peFrom = '내일 이후 날짜로 골라 주세요';
        if (!d.reason.trim()) e.peReason = '사유를 넣어 주세요';
        D.pgs.forEach((g) => D.payMethods.forEach((m) => { const v = d.byPg[g][m.key]; const n = Number(v); if (v !== '' && (isNaN(n) || n < 0 || n > 10)) e['ps-' + g + '-' + m.key] = true; }));
        F.errors = e;
        /* 잘못 넣은 값이 다른 PG사 탭에 있으면 그 탭을 연다 */
        const badPg = D.pgs.find((g) => Object.keys(e).some((k) => k.startsWith('ps-' + g + '-')));
        if (badPg && badPg !== F.polPg) F.polPg = badPg;
        if (Object.keys(e).length) { if (Object.keys(e).some((k) => k.startsWith('ps-'))) App.toast('소프트페이 매출은 0에서 10 사이 숫자로 넣어 주세요', 'bad'); return App.render(); }
        /* 기본값(rows)은 KICC 탭 값으로 두고, PG사마다 정한 값은 pgRows에 둔다 */
        const rowsOf = (g) => Object.fromEntries(D.payMethods.map((m) => [m.key, d.byPg[g][m.key] !== '' ? { soft: Number(d.byPg[g][m.key]) } : null]));
        const rows = rowsOf('KICC');
        const pgRows = Object.fromEntries(D.pgs.map((g) => [g, rowsOf(g)]));
        if (d.isNew) {
          const id = 'p' + (D.feePolicies.length + 10);
          D.feePolicies.push({ id, name: d.name.trim(), note: d.note.trim(), rows, pgRows });
          F.history.unshift(`${App.nowStamp()} ${App.me().name}: ${App.josa(App.policy(F.pol).name, '을', '를')} 복사해 ${d.name.trim()} 정책을 만들었어요 (사유: ${d.reason.trim()})`);
          F.pol = id;
          F.pEdit = null; App.dirty = false;
          App.toast('새 정책을 만들었고 정책 적용 대상에서 걸 수 있어요');
          return App.render();
        }
        const n = reach(F.pol);
        if (!(await App.confirmOverwrite(App.policy(F.pol).pending))) return;
        const ok = await App.modal({ title: '정책 값을 바꿀까요?', body: `${fmt.date(d.from)} 결제분부터 이 정책을 따르는 매장 ${n}곳에 적용해요. 직접 수정한 행은 그대로예요`, ok: '저장' });
        if (!ok) return;
        const p = App.policy(F.pol);
        p.name = d.name.trim(); p.note = d.note.trim();
        p.pending = { rows, pgRows, from: d.from, reason: d.reason.trim() };
        F.history.unshift(`${App.nowStamp()} ${App.me().name}: ${p.name} 정책 값을 ${fmt.date(d.from)} 결제분부터 바꾸도록 예약했어요 (사유: ${d.reason.trim()})`);
        F.pEdit = null; App.dirty = false;
        App.toast('정책 변경을 예약했어요');
        App.render();
      },
      /* PG사 원가표 */
      cePg: (el, v) => { F.cPg = v || null; App.render(); },
      ceOpen: (el, id) => {
        const [pg, m] = id.split('|');
        const e = App.pgEntry(pg, m);
        const tiered = typeof e.rate !== 'number';
        F.cEdit = { isNew: false, pg, m, kind: tiered ? '매출구간별' : '정률', flat: tiered ? '' : String(e.rate), tiers: Object.fromEntries(D.tiers.map((t) => [t, tiered ? String(e.rate[t]) : ''])), via: e.via, contract: e.contract, note: e.note, from: App.TODAY, reason: '' };
        F.errors = {}; App.render();
      },
      ceNew: () => { F.cEdit = { isNew: true, pg: F.cPg || '', m: '', kind: '매출구간별', flat: '', tiers: Object.fromEntries(D.tiers.map((t) => [t, ''])), via: '2차PG', contract: true, note: '', from: App.TODAY, reason: '' }; F.errors = {}; App.render(); },
      ceCancel: () => { F.cEdit = null; F.errors = {}; App.dirty = false; App.render(); },
      ceKind: (el, v) => { F.cEdit.kind = v; App.render(); },
      ceContract: (el, v) => { F.cEdit.contract = v === '계약'; App.dirty = true; App.render(); },
      ceF: (el, v) => {
        const d = F.cEdit;
        const k = el.id.slice(3);
        if (/^t\d$/.test(k)) d.tiers[D.tiers[Number(k.slice(1))]] = v;
        else if (k === 'pg') { d.pg = v; d.m = ''; } else d[k] = v;
        delete F.errors[el.id]; delete F.errors['ce' + k[0].toUpperCase() + k.slice(1)];
        App.dirty = true; App.render();
      },
      ceSave: async () => {
        const d = F.cEdit;
        const e = {};
        const bad = (v) => v === '' || isNaN(Number(v)) || Number(v) < 0 || Number(v) > 10;
        if (d.isNew && !d.pg) e.cePg = 'PG사를 골라 주세요';
        if (d.isNew && !d.m) e.ceM = '결제수단을 골라 주세요';
        if (d.kind === '정률') { if (bad(d.flat)) e['ce-flat'] = true; } else D.tiers.forEach((t, i) => { if (bad(d.tiers[t])) e[`ce-t${i}`] = true; });
        if (!d.from || d.from < App.TODAY) e.ceFrom = '오늘 이후 날짜로 골라 주세요';
        if (!d.reason.trim()) e.ceReason = '사유를 넣어 주세요';
        F.errors = e;
        if (Object.keys(e).length) { App.toast('입력한 값을 확인해 주세요', 'bad'); return App.render(); }
        const rate = d.kind === '정률' ? Number(d.flat) : Object.fromEntries(D.tiers.map((t) => [t, Number(d.tiers[t])]));
        const name = `${d.pg} ${App.method(d.m).name}`;
        const old = d.isNew ? null : App.pgEntry(d.pg, d.m);
        const users = D.stores.filter((s) => s.serviceStatus !== '해지' && App.feeOf(s).rows.some((r) => r.on && r.key === d.m && r.pg === d.pg)).length;
        if (!d.isNew && !(await App.confirmOverwrite((D.pgCost[d.pg][d.m] || {}).pending))) return;
        const ok = await App.modal({ title: d.isNew ? '원가를 추가할까요?' : '원가를 바꿀까요?', body: d.isNew ? `${name} 원가를 원가표에 추가해요` : `${fmt.date(d.from)} 결제분부터 ${App.ro(name)} 받는 매장 ${users}곳의 1차 원가가 바뀌어요`, ok: '저장' });
        if (!ok) return;
        if (d.isNew) {
          D.pgCost[d.pg][d.m] = { rate, contract: d.contract, via: d.via, note: d.note.trim(), checked: true, pending: null };
        } else {
          if (JSON.stringify(old.rate) !== JSON.stringify(rate)) {
            if (d.from === App.TODAY) { old.rate = rate; old.pending = null; } else old.pending = { rate, from: d.from };
          }
          Object.assign(old, { contract: d.contract, via: d.via, note: d.note.trim(), checked: true });
        }
        F.history.unshift(`${App.nowStamp()} ${App.me().name}: ${name} 원가를 ${d.isNew ? '추가했어요' : d.from === App.TODAY ? '바꿨어요' : `${fmt.date(d.from)} 결제분부터 바꾸도록 예약했어요`} (사유: ${d.reason.trim()})`);
        F.cEdit = null; App.dirty = false;
        App.toast(d.isNew ? '원가를 추가했어요' : '원가를 저장했어요');
        App.render();
      },
      /* 정책 걸기 */
      asOpen: () => { F.assign = { kind: '브랜드', id: '', policyId: F.pol !== 'p0' ? F.pol : D.feePolicies[1].id, from: App.TODAY, reason: '' }; F.errors = {}; App.render(); },
      asCancel: () => { F.assign = null; F.errors = {}; App.dirty = false; App.render(); },
      asKind: (el, v) => { F.assign.kind = v; F.assign.id = ''; delete F.errors.asId; App.render(); },
      asF: (el, v) => { const k = el.id.slice(3); F.assign[k] = v; delete F.errors['as' + k[0].toUpperCase() + k.slice(1)]; App.dirty = true; App.render(); },
      asSave: async () => {
        const x = F.assign;
        const e = {};
        const id = x.kind === '매장' ? x.id.trim().toUpperCase() : x.id;
        const t = id ? targetOf(x.kind, id) : null;
        if (!t) e.asId = x.kind === '매장' ? '매장식별코드를 확인해 주세요' : `${App.josa(x.kind, '을', '를')} 골라 주세요`;
        else if (x.kind === '매장') { const src = App.policyOf({ ...t, policyId: null }).source; if (src !== '기본') e.asId = `${src}에 건 정책을 따르는 매장이라 특정 값만 다르게 받으려면 매장 상세에서 직접 수정해 주세요`; }
        if (!x.from || x.from < App.TODAY) e.asFrom = '오늘 이후 날짜로 골라 주세요';
        if (!x.reason.trim()) e.asReason = '사유를 넣어 주세요';
        F.errors = e;
        if (Object.keys(e).length) return App.render();
        const pid = x.policyId === 'none' ? null : x.policyId;
        const name = targetName(x.kind, id);
        const affected = x.kind === '매장' ? 1 : D.stores.filter((s) => s.serviceStatus !== '해지' && (s.brandId === id)).length;
        if (!(await App.confirmOverwrite(t.policyPending))) return;
        const ok = await App.modal({ title: pid ? '정책을 적용할까요?' : '정책을 해제할까요?', body: `${fmt.date(x.from)} 결제분부터 ${name}${x.kind === '매장' ? '' : ` 소속 매장 ${affected}곳`}에 ${pid ? App.josa(App.policy(pid).name, '을', '를') + ' 적용해요' : '위 순서의 정책이나 기본 정책을 적용해요'}`, ok: pid ? '정책 적용' : '정책 해제', danger: !pid });
        if (!ok) return;
        const now = x.from === App.TODAY;
        if (now) { t.policyId = pid; t.policyPending = null; } else t.policyPending = { policyId: pid, from: x.from, reason: x.reason.trim() };
        const when = now ? '' : `${fmt.date(x.from)} 결제분부터 `;
        const what = pid ? `${when}${roOf(App.policy(pid).name)} ${now ? '바꿨어요' : '바꾸도록 예약했어요'}` : `${when}${now ? '해제했어요' : '해제하도록 예약했어요'}`;
        const line = `${x.kind === '매장' ? '' : `${name} ${x.kind} `}수수료 정책을 ${what} (사유: ${x.reason.trim()})`;
        if (x.kind === '매장') App.addLog(t, '수정', line);
        else if (x.kind === '브랜드') D.stores.filter((s) => s.brandId === id).forEach((s) => App.addLog(s, '수정', line));
        F.history.unshift(`${App.nowStamp()} ${App.me().name}: ${name} ${line}`);
        F.assign = null; App.dirty = false;
        App.toast(x.from === App.TODAY ? '정책을 반영했어요' : '정책을 예약했어요');
        App.render();
      },
      upload: () => {
        const pool = D.stores.filter((s) => s.serviceStatus !== '해지');
        const missing = pool.filter((s, i) => i % 23 === 5);
        /* 대조된 매장은 파일의 구간으로 바로 바꾸고 매장 이력에 남긴다. 수수료는 매장 구간을 읽어 따라 바뀐다 */
        const file = '매출구간_2027상반기.xlsx';
        let changed = 0;
        pool.forEach((s, i) => {
          if (missing.includes(s) || i % 9 !== 2) return;
          const next = D.tiers[(D.tiers.indexOf(s.tier) + 1 + (i % 3)) % D.tiers.length];
          if (next === s.tier) return;
          App.addLog(s, '수정', `구간 파일 대조로 매출구간을 ${s.tier}에서 ${App.ro(next)} 바꿨어요 (${file})`);
          s.tier = next; changed += 1;
        });
        F.upload = { file, matched: pool.length - missing.length, changed, missing };
        App.toast('구간 파일을 대조했어요');
        App.render();
      },
      /* 적용 매장 수를 누르면 어느 매장인지 목록으로 본다 (2026-12-11) */
      reachList: (el, name) => {
        const list = reachOf(name);
        const e = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
        App.modal({ title: `${name} 정책 적용 매장 ${list.length}곳`, content: `<ul class="reach-list">${list.map((s) => `<li><a href="#/stores/${s.code}/fee">${e(s.name)}</a><span class="sub">${e(App.brand(s.brandId).name)}<span class="tnum" style="margin-left:8px">${s.code}</span></span></li>`).join('')}</ul>` });
      },
      payMonth: (el, v) => { F.payMonth = v; App.render(); },
      payStores: (el, key) => {
        const r = payoutRows(F.payMonth).find((x) => x.key === key);
        if (!r) return;
        const e = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
        const list = Object.values(r.stores).sort((a, b) => b.pay - a.pay);
        App.modal({ title: `${r.name} ${r.role} 지급액 ${fmt.won(r.pay)}`, body: `매장마다 결제 금액 × ${fmt.pct(r.rate)}`, content: `<ul class="reach-list">${list.map((x) => `<li><a href="#/stores/${x.code}/fee">${e(x.name)}</a><span class="sub tnum">${fmt.won(x.amount)} × ${fmt.pct(r.rate)} = <b>${fmt.won(x.pay)}</b></span></li>`).join('')}</ul>` });
      },
      setTier: (el, v) => { const s = App.storeBy(el.id.slice(3)); if (v === s.tier) delete F.tierDraft[s.code]; else F.tierDraft[s.code] = v; App.dirty = Object.keys(F.tierDraft).length > 0; App.render(); },
      tierCancel: () => { F.tierDraft = {}; App.dirty = false; App.render(); },
      tierSave: async () => {
        const list = Object.entries(F.tierDraft).map(([code, v]) => [App.storeBy(code), v]);
        const ok = await App.modal({ title: `${list.length}곳의 매출구간을 바꿀까요?`, body: '오늘 결제분부터 바꾼 구간의 1차 원가로 셈해요', ok: '저장' });
        if (!ok) return;
        list.forEach(([s, v]) => { App.addLog(s, '수정', `매출구간을 ${s.tier}에서 ${App.ro(v)} 바꿨어요`); s.tier = v; });
        F.tierDraft = {}; App.dirty = false;
        App.toast(`${list.length}곳의 매출구간을 저장했어요`);
        App.render();
      },
    },
  };
})();
