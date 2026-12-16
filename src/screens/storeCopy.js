/* 기준 매장 설정 복사 (기준서 '설정 변경 안전 기준', '개발 전달 정리' 2026-12-16)
   브랜드 소속 매장 중 기준 매장 한 곳의 메뉴와 설정을 다른 소속 매장에 복사한다. 비즈사이트를 열기 전에는 운영팀이 관리자사이트에서 대신 실행한다
   범위는 메뉴만, 설정까지 중 고른다. 기준 매장과 다른 값만 항목별로 먼저 보여 주고, 매장마다 적용 여부를 고른다. 전체 덮어쓰기는 하지 않는다
   진행 중인 주문의 흐름을 바꾸지 않는 항목은 바로 적용한다. 주문 흐름을 바꾸는 항목은 영업중이 아니고 진행 중 주문 0건인 매장에만 적용하고,
   나머지 매장은 그 항목만 빼고 '일시중지 후 적용할 매장'으로 따로 보여 준다
   프로토타입은 매장 데이터에 값이 있는 항목만 다룬다. 받을 주문, 호출번호 규칙, 사용 PG, 출력은 실제 개발 때 같은 방식으로 더한다 */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;
  const S = { brandId: null, base: '', scope: 'menu', picked: new Set(), skip: {} };

  /* 메뉴와 다국어는 사장님사이트에 있는 값이라 프로토타입에서는 매장마다 정해진 예시 값을 쓴다 */
  const seed = (code) => [...String(code)].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
  const LANGS = ['영어', '중국어', '일본어'];
  const menuOf = (s) => s.menuCopy || { count: 10 + (seed(s.code) % 18), ver: `${s.code} 메뉴판` };
  const langsOf = (s) => s.langCopy || LANGS.slice(0, seed(s.code) % 4);
  const ITEMS = [
    { key: 'menu', label: '메뉴 및 이미지', scope: 'menu', when: 'now', get: (s) => menuOf(s), show: (v) => `메뉴 ${v.count}개 (${v.ver})`, same: (a, b) => a.ver === b.ver },
    { key: 'lang', label: '다국어', scope: 'menu', when: 'now', get: (s) => langsOf(s), show: (v) => (v.length ? v.join(', ') : '쓰지 않음'), same: (a, b) => a.join() === b.join() },
    { key: 'accept', label: '수락 방식', scope: 'set', when: 'now', get: (s) => App.flowOf(s).accept, show: (v) => (v === 'auto' ? '자동 수락' : '직접 수락') },
    { key: 'login', label: '손님 로그인', scope: 'set', when: 'now', get: (s) => App.loginOf(s), show: (v) => App.loginText(v), same: (a, b) => App.loginText(a) === App.loginText(b) },
    { key: 'opForm', label: '운영 형태', scope: 'set', when: 'lock', get: (s) => s.opForm || '', show: (v) => v || '정하기 전' },
    { key: 'payTiming', label: '결제 시점', scope: 'set', when: 'lock', get: (s) => s.payTiming || '', show: (v) => (v ? App.payLabel(v) : '정하기 전') },
    { key: 'steps', label: '주문 처리 단계', scope: 'set', when: 'lock', get: (s) => App.flowOf(s).steps, show: (v) => App.flowStepsLabel(v) },
    { key: 'call', label: '손님 호출', scope: 'set', when: 'lock', get: (s) => { const f = App.flowOf(s); return `${f.callEat}|${f.callTake}`; }, show: (v) => { const [e, t] = v.split('|'); return `먹고가기 ${App.flowCallLabel(e)}, 포장 ${App.flowCallLabel(t)}`; } },
  ];
  const itemsIn = () => ITEMS.filter((it) => S.scope === 'set' || it.scope === 'menu');
  const same = (it, a, b) => (it.same ? it.same(a, b) : a === b);

  const inProgressOf = (s) => (D.orders || []).filter((o) => o.store === s.code && o.at.slice(0, 10) === App.TODAY && (o.status === '주문접수' || o.status === '준비완료')).length;
  const brandStores = () => D.stores.filter((s) => s.brandId === S.brandId && s.serviceStatus !== '해지');
  const baseStore = () => (S.base ? App.storeBy(S.base) : null);

  /* 매장 하나에 대해 기준 매장과 다른 항목과 그 항목을 지금 적용할 수 있는지 */
  function diffOf(s) {
    const b = baseStore();
    if (!b) return [];
    const lock = App.flowLockOf(s, inProgressOf(s));
    const fixed = App.flowFixed(s);
    return itemsIn().map((it) => {
      const from = it.get(s);
      const to = it.get(b);
      if (same(it, from, to)) return null;
      let state = 'now';
      let why = '';
      if (it.when === 'lock') {
        if ((it.key === 'steps' || it.key === 'call') && fixed) { state = 'no'; why = `${fixed} 매장은 지금 흐름 그대로 써요`; }
        else if (it.key === 'payTiming' && to === '주문할 때 결제' && (!s.stages || s.stages[5] !== 'done')) { state = 'no'; why = '주문할 때 결제 신청을 마친 매장만 바꿀 수 있어요'; }
        else if (lock) { state = 'later'; why = lock.reason; }
      }
      return { it, from, to, state, why };
    }).filter(Boolean);
  }

  function setup() {
    const list = brandStores();
    return ui.panel({
      title: '기준 및 범위',
      tip: ['기준 매장의 값을 고른 매장에 복사해요', '메뉴만은 메뉴 및 이미지와 다국어만, 설정까지는 주문 설정도 함께 복사해요'],
      body: html`<div class="form-grid">
        ${ui.formRow({ label: '브랜드', control: html`<span>${App.brand(S.brandId).name} (${App.company(App.brand(S.brandId).companyId).name})</span>` })}
        ${ui.formRow({ label: '기준 매장', forId: 'cp-base', control: ui.select({ id: 'cp-base', value: S.base, w: 'l', on: 'cpBase', placeholder: '기준 매장 선택', options: list.map((s) => ({ value: s.code, label: `${s.name} (${s.code})` })) }) })}
        ${ui.formRow({ label: '복사 범위', control: ui.segmented({ items: [{ value: 'menu', label: '메뉴만' }, { value: 'set', label: '설정까지' }], value: S.scope, action: 'cpScope', label: '복사 범위' }) })}
      </div>`,
    });
  }

  function targets() {
    const rows = brandStores().filter((s) => s.code !== S.base).map((s) => {
      const d = diffOf(s);
      return { code: s.code, s, d, n: inProgressOf(s) };
    });
    const cols = [
      { key: 'name', label: '매장', width: 200, render: (r) => html`<a class="cell-link" href="#/stores/${r.code}">${r.s.name}</a><div class="sub">${r.code}</div>` },
      { key: 'biz', label: '영업 상태', width: 110, render: (r) => ui.badge(r.s.bizStatus || '-') },
      { key: 'n', label: '진행 중 주문', width: 120, num: true, render: (r) => `${r.n}건` },
      { key: 'diff', label: '다른 항목', width: 110, num: true, render: (r) => `${r.d.length}개` },
      { key: 'when', label: '적용', width: 220, grow: true, sortable: false, render: (r) => {
        if (!r.d.length) return html`<span class="muted">기준 매장과 같아요</span>`;
        const later = r.d.filter((x) => x.state === 'later').length;
        const no = r.d.filter((x) => x.state === 'no').length;
        const now = r.d.length - later - no;
        return html`${now ? ui.badge(`바로 적용 ${now}개`, 'ok') : ''} ${later ? ui.badge(`일시중지 후 적용 ${later}개`, 'warn') : ''} ${no ? ui.badge(`적용하지 않음 ${no}개`, 'neutral') : ''}`;
      } },
    ];
    const pickable = rows.filter((r) => r.d.length);
    return ui.panel({
      title: '복사할 매장',
      tip: ['기준 매장과 값이 다른 매장만 고를 수 있어요', '영업중이거나 진행 중 주문이 있는 매장은 주문 흐름을 바꾸는 항목만 빼고 적용해요'],
      flush: true,
      body: ui.table({
        columns: cols, rows, rowKey: 'code', label: '복사할 매장',
        empty: ui.empty({ text: S.base ? '이 브랜드에 다른 소속 매장이 없어요' : '기준 매장을 고르면 소속 매장이 보여요' }),
        select: { selected: S.picked, action: 'cpPick', allAction: 'cpAll', disabled: (r) => !r.d.length },
        rowClass: (r) => (r.d.length ? null : 'is-muted'),
      }),
      actions: pickable.length ? html`<span class="muted">${fmt.num(S.picked.size)}곳 고름</span>` : '',
    });
  }

  function preview() {
    const rows = [];
    [...S.picked].forEach((code) => {
      const s = App.storeBy(code);
      diffOf(s).forEach((x) => rows.push({ id: `${code}|${x.it.key}`, s, ...x }));
    });
    const cols = [
      { key: 'store', label: '매장', width: 160, render: (r) => r.s.name },
      { key: 'item', label: '항목', width: 130, render: (r) => r.it.label },
      { key: 'from', label: '지금 값', width: 220, render: (r) => r.it.show(r.from) },
      { key: 'to', label: '바뀔 값', width: 220, render: (r) => html`<b>${r.it.show(r.to)}</b>` },
      { key: 'state', label: '적용 시점', width: 240, grow: true, sortable: false, render: (r) => (r.state === 'now' ? ui.badge('바로 적용', 'ok') : html`${ui.badge(r.state === 'later' ? '일시중지 후 적용' : '적용하지 않음', r.state === 'later' ? 'warn' : 'neutral')}<div class="sub">${r.why}</div>`) },
    ];
    return ui.panel({
      title: '바뀌는 값 미리 보기',
      tip: ['고른 매장마다 기준 매장과 다른 값만 보여 줘요', '복사한 내용은 매장마다 매장 이력에 남아요'],
      flush: true,
      body: ui.table({ columns: cols, rows, rowKey: 'id', label: '바뀌는 값 미리 보기', empty: ui.empty({ text: '복사할 매장을 고르면 바뀌는 값이 보여요' }) }),
    });
  }

  App.screens.storeCopy = {
    menu: 'brands',
    title: '기준 매장 설정 복사',
    onEnter(ctx) {
      S.brandId = ctx.params.id; S.base = ''; S.scope = 'menu'; S.picked = new Set();
    },
    render() {
      const b = App.brand(S.brandId);
      const can = App.canEdit('brands');
      return html`<div class="page">
        ${ui.pageHead({
          back: { href: '#/brands', label: '브랜드 목록' },
          title: '기준 매장 설정 복사',
          tip: [`${b.name} 소속 매장에 기준 매장의 메뉴와 설정을 복사해요`, '비즈사이트를 열기 전에는 운영팀이 대신 실행해요'],
          actions: html`${ui.button({ label: '취소', href: '#/brands' })}${ui.button({ label: '복사', variant: 'primary', action: 'cpRun', disabled: !can || !S.picked.size, why: !can ? '보기만 할 수 있어요' : !S.picked.size ? '복사할 매장을 골라 주세요' : null })}`,
        })}
        <div class="stack">${setup()}${targets()}${preview()}</div>
      </div>`;
    },
    actions: {
      cpBase: (el, v) => { S.base = v; S.picked = new Set(); App.render(); },
      cpScope: (el, v) => { S.scope = v; [...S.picked].forEach((c) => { if (!diffOf(App.storeBy(c)).length) S.picked.delete(c); }); App.render(); },
      cpPick: (el, checked) => { const c = el.dataset.value; if (checked && diffOf(App.storeBy(c)).length) S.picked.add(c); else S.picked.delete(c); App.render(); },
      cpAll: (el, checked) => {
        const list = brandStores().filter((s) => s.code !== S.base && diffOf(s).length);
        S.picked = checked ? new Set(list.map((s) => s.code)) : new Set();
        App.render();
      },
      cpRun: async () => {
        const b = baseStore();
        const plans = [...S.picked].map((code) => ({ s: App.storeBy(code), d: diffOf(App.storeBy(code)) }));
        const later = plans.filter((x) => x.d.some((y) => y.state === 'later'));
        const ok = await App.modal({
          title: `매장 ${fmt.num(plans.length)}곳에 복사할까요?`,
          body: `${b.name}의 값으로 바꾸고 매장마다 이력에 남겨요${later.length ? `. 영업중이거나 진행 중 주문이 있는 ${fmt.num(later.length)}곳은 주문 흐름을 바꾸는 항목을 빼고 바꿔요` : ''}`,
          ok: '복사',
        });
        if (!ok) return;
        plans.forEach(({ s, d }) => {
          const apply = d.filter((x) => x.state === 'now');
          if (!apply.length) return;
          App.syncPatch(s.code, (p) => {
            const flow = { ...App.flowOf(s) };
            let flowOn = false;
            apply.forEach(({ it, to }) => {
              if (it.key === 'menu') p.fields.menuCopy = { ...to };
              if (it.key === 'lang') p.fields.langCopy = to.slice();
              if (it.key === 'login') p.fields.login = { ...to, kinds: to.kinds.slice() };
              if (it.key === 'opForm') p.fields.opForm = to || null;
              if (it.key === 'payTiming') p.fields.payTiming = to || null;
              if (it.key === 'accept') { flow.accept = to; flowOn = true; }
              if (it.key === 'steps') { flow.steps = to; flowOn = true; }
              if (it.key === 'call') { const [e, t] = to.split('|'); flow.callEat = e; flow.callTake = t; flowOn = true; }
            });
            if (flowOn) p.fields.orderFlow = flow;
            const left = d.filter((x) => x.state === 'later').map((x) => x.it.label);
            p.logs.push({ id: `CP-${s.code}-${Date.now()}`, kind: '수정', at: App.nowStamp(), text: `기준 매장 ${b.name}(${b.code})의 ${apply.map((x) => x.it.label).join(', ')}을 복사했어요${left.length ? `. ${left.join(', ')}은 일시중지 후 적용해요` : ''}`, by: App.me().name });
          });
        });
        S.picked = new Set();
        App.toast(later.length ? `${fmt.num(plans.length)}곳에 복사했어요. 일시중지 후 적용할 매장 ${fmt.num(later.length)}곳은 표에 남아 있어요` : `${fmt.num(plans.length)}곳에 복사했어요`);
        App.render();
      },
    },
  };
})();
