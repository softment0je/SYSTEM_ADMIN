/* 주문 시작 화면: 손님이 QR을 찍고 처음 보는 화면. 사장님은 보기만 하고, 마스터(관리자)가 여기서 '손님 로그인'을 정한다 (2026-12-18 매장 설정 한 곳 결정)
   열 수 있는 로그인 종류, 개인정보 수집 동의 문구는 아직 정하지 않아 프로토타입 값으로 둔다 */
(function () {
  const { html, ui } = App;
  const O = App.owner;

  const DEF = { mode: 'none', guest: true, guestPhone: false, phoneSkip: false };
  const MARK = {
    kakao: { mark: 'K', color: '#fee500', ink: '#191919' },
    naver: { mark: 'N', color: '#03c75a', ink: '#fff' },
    fcseoul: { mark: 'FC', color: '#b5121b', ink: '#fff' },
    phone: { mark: '', color: 'var(--brand-600)', ink: '#fff' },
  };
  const provs = () => App.loginKindsOf(O.store()).map((k) => ({ key: k, label: (App.LOGIN_KINDS.find((x) => x.key === k) || {}).label, ...MARK[k] }));
  const MODES = [
    { value: 'none', label: '받지 않아요', sub: '아무것도 묻지 않고 메뉴판이 바로 열려요' },
    { value: 'login', label: '로그인을 받아요', sub: '로그인을 마친 손님이 주문해요' },
    { value: 'phone', label: '휴대폰 번호만 받아요', sub: '로그인 없이 번호만 적고 주문해요' },
  ];

  const saved = () => ({ ...DEF, ...((O.st.settings && O.st.settings.entry) || {}) });

  /* 오른쪽 미리 보기: 손님 쪽 문구는 손님에게 말을 거는 문장으로 둔다 */
  function preview(d) {
    const name = (O.st.profile && O.st.profile.displayName) || O.store().name;
    let body;
    if (d.mode === 'none') {
      body = html`<div class="o-en-pv-menu"><b>${name}</b><span>메뉴를 골라 주세요</span>${['아메리카노', '카페라떼', '치즈케이크'].map((m, i) => html`<div class="o-en-pv-item"><i></i><span>${m}</span><em>${['4,000', '4,500', '6,500'][i]}원</em></div>`)}</div>`;
    } else if (d.mode === 'login') {
      const list = provs();
      body = html`<div class="o-en-pv-top"><span class="o-en-pv-store">${name}</span><b>${d.guest ? '로그인하고 주문할까요?' : '로그인하고 주문해 주세요'}</b><span>로그인하면 주문 내역을 다시 볼 수 있어요</span></div>
        <div class="o-en-pv-btns">${list.map((p) => html`<span class="o-en-pv-btn"><i style="background:${p.color};color:${p.ink}">${p.mark || ui.icon('lock', 12)}</i>${App.ro(p.label)} 시작하기</span>`)}</div>
        ${d.guest ? html`<span class="o-en-pv-ghost">로그인 없이 주문하기</span>` : ''}`;
    } else {
      body = html`<div class="o-en-pv-top"><span class="o-en-pv-store">${name}</span><b>휴대폰 번호를 알려 주세요</b><span>주문이 준비되면 이 번호로 카카오 알림톡을 보내요</span></div>
        <div class="o-en-pv-input">010-0000-0000</div><span class="o-en-pv-main">주문 시작하기</span>${d.phoneSkip ? html`<span class="o-en-pv-ghost">번호 없이 주문하기</span>` : ''}`;
    }
    return html`<section class="block o-sticky"><header class="block-head"><div class="panel-title"><h2>손님이 처음 보는 화면</h2></div></header><div class="block-body"><div class="o-en-phone">${body}</div></div></section>`;
  }

  /* 로그인을 받을지와 받을 수단, 로그인 없이 주문, 번호 없이 주문은 마스터만 바꾼다. 사장님에게는 같은 값을 보기만 하게 둔다 (2026-12-16 기준서 '손님 로그인')
     매장마다 다른 것이 평범해 사유는 받지 않고 매장 이력에 남긴다. 진행 중 주문에 영향이 없어 바로 적용한다 */
  const current = () => { const L = App.loginOf(O.store()); return { ...saved(), mode: L.ask, guest: L.guest, phoneSkip: L.phoneSkip }; };
  const E = { d: null, err: '' };
  const eChanged = () => !!E.d && App.loginText(E.d) + E.d.kinds.join() !== App.loginText(App.loginOf(O.store())) + App.loginOf(O.store()).kinds.join();
  function masterForm() {
    const L = E.d;
    return html`<div class="form-grid is-single">
      ${ui.formRow({ label: '로그인 받기', control: ui.segmented({ items: App.LOGIN_ASK, value: L.ask, action: 'en.ask', label: '로그인 받기' }) })}
      ${L.ask === 'login' ? ui.formRow({ label: '받을 수단', error: E.err, control: html`<div class="inline-row">${App.LOGIN_KINDS.map((k) => ui.checkbox({ id: 'en-' + k.key, checked: L.kinds.includes(k.key), label: k.soon ? `${k.label} (${k.soon})` : k.label, on: 'en.kind', value: k.key, disabled: !!k.soon }))}</div>` }) : ''}
      ${L.ask === 'login' ? ui.formRow({ label: '로그인 없이 주문', tip: ['할 수 있음이면 로그인 화면에 \'로그인 없이 주문하기\' 버튼이 보여요'], control: ui.segmented({ items: App.LOGIN_FREE, value: L.guest ? 'on' : 'off', action: 'en.guest', label: '로그인 없이 주문' }) }) : ''}
      ${L.ask === 'phone' ? ui.formRow({ label: '번호 없이 주문', tip: ['할 수 있음이면 번호 입력 화면에 \'번호 없이 주문하기\' 버튼이 보여요'], control: ui.segmented({ items: App.LOGIN_FREE, value: L.phoneSkip ? 'on' : 'off', action: 'en.skip', label: '번호 없이 주문' }) }) : ''}
    </div>`;
  }
  const touch = () => { App.dirty = eChanged(); App.render(); };
  App.screens.entry = {
    title: '주문 설정',
    menu: 'orderSetup',
    onEnter() { E.d = App.loginOf(O.store()); E.err = ''; },
    render() {
      if (O.master()) {
        if (!E.d) E.d = App.loginOf(O.store());
        const pv = { ...saved(), mode: E.d.ask, guest: E.d.guest, phoneSkip: E.d.phoneSkip };
        const ch = eChanged();
        return O.page({
          title: '주문 설정',
          tip: ['손님이 QR을 찍고 처음 보는 화면이에요', '저장하면 다음에 QR을 찍는 손님부터 바뀌어요'],
          lines: false,
          actions: html`${ch ? html`<span class="o-changed">바꾼 내용이 있어요</span>` : ''}${ui.button({ label: '취소', action: 'en.reset', disabled: !ch })}${ui.button({ label: '저장', variant: 'primary', action: 'en.save', disabled: !ch })}`,
          body: html`${O.orderTabs('entry')}<div class="two-col o-setup"><div class="stack">${ui.panel({ title: '주문 시작 화면', body: masterForm() })}</div>${preview(pv)}</div>`,
        });
      }
      const d = current();
      const L = App.loginOf(O.store());
      const m = MODES.find((x) => x.value === d.mode) || MODES[0];
      const q1 = html`<div class="o-q"><h3>주문하기 전에 손님에게 받는 것</h3><p class="o-en-kinds">${m.label}</p><p class="o-help">${m.sub}</p></div>`;
      const more = d.mode === 'login'
        ? html`<div class="o-q"><h3>손님이 로그인할 수 있는 방법</h3><p class="o-en-kinds">${App.loginLabel(L.kinds)}</p></div><div class="o-q"><h3>로그인 없이 주문</h3><p class="o-en-kinds">${d.guest ? '할 수 있어요' : '할 수 없어요'}</p></div>`
        : d.mode === 'phone' ? html`<div class="o-q"><h3>번호 없이 주문</h3><p class="o-en-kinds">${d.phoneSkip ? '할 수 있어요' : '할 수 없어요'}</p></div>` : '';
      return O.page({
        title: '주문 설정',
        tip: '손님이 QR을 찍고 처음 보는 화면이에요',
        lines: false,
        body: html`${O.orderTabs('entry')}<div class="o-line">${ui.icon('lock', 16)}<span>주문 시작 화면은 보기만 할 수 있고, 바꾸려면 고객센터로 문의할 수 있어요</span></div><div class="two-col o-setup"><div class="stack">${ui.panel({ title: '주문 시작 화면', body: html`${q1}${more}` })}</div>${preview(d)}</div>`,
      });
    },
    actions: {
      'en.ask': (el, v) => { E.d.ask = v; E.err = ''; touch(); },
      'en.guest': (el, v) => { E.d.guest = v === 'on'; touch(); },
      'en.skip': (el, v) => { E.d.phoneSkip = v === 'on'; touch(); },
      'en.kind': (el, checked) => { const k = el.dataset.value; const l = E.d.kinds.filter((x) => x !== k); E.d.kinds = checked ? App.LOGIN_KINDS.map((x) => x.key).filter((x) => x === k || l.includes(x)) : l; E.err = ''; touch(); },
      'en.reset': () => { E.d = App.loginOf(O.store()); E.err = ''; App.dirty = false; App.render(); },
      'en.save': () => {
        const L = E.d;
        if (L.ask === 'login' && !L.kinds.length) { E.err = '받을 수단을 하나 이상 골라 주세요'; App.render(); return; }
        const cur = App.loginOf(O.store());
        const login = { ask: L.ask, kinds: L.kinds.slice(), guest: L.guest, phoneSkip: L.phoneSkip };
        O.set({ login });
        O.log('수정', `손님 로그인을 ${App.loginText(cur)}에서 ${App.ro(App.loginText(login))} 바꿨어요`);
        E.d = App.loginOf(O.store()); App.dirty = false;
        App.toast('저장했고 다음 손님부터 적용해요'); App.render();
      },
    },
  };
})();
