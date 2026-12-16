/* 주문 시작 화면: 손님이 QR을 찍고 처음 보는 화면. 관리자사이트 매장 설정 '손님 로그인' 값을 보기만 한다 (2026-12-16 기준서)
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

  /* 로그인을 받을지와 받을 수단은 관리자사이트 매장 설정 '손님 로그인'에서 정한다. 여기서는 보기만 한다 (2026-12-16 기준서 '손님 로그인')
     로그인 없이 주문하기와 번호 없이 주문하기도 관리자사이트에서 정한 값을 그대로 보여 준다 (2026-12-16 결정) */
  const current = () => { const L = App.loginOf(O.store()); return { ...saved(), mode: L.ask, guest: L.guest, phoneSkip: L.phoneSkip }; };
  App.screens.entry = {
    title: '주문 설정',
    menu: 'orderSetup',
    render() {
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
        body: html`${O.orderTabs('entry')}<div class="o-line">${ui.icon('lock', 16)}<span>주문 시작 화면은 보기만 할 수 있어요. 바꾸려면 고객센터로 문의할 수 있어요</span></div><div class="two-col o-setup"><div class="stack">${ui.panel({ title: '주문 시작 화면', body: html`${q1}${more}` })}</div>${preview(d)}</div>`,
      });
    },
    actions: {},
  };
})();
