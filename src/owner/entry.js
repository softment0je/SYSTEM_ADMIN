/* 주문 시작 화면: 손님이 QR을 찍고 처음 보는 화면을 사장님이 정한다
   바로 주문 / 간편 로그인 / 휴대폰 번호만 받기 세 가지에서 고르고, 로그인이면 열 로그인과 로그인 없이 주문하기 버튼을 정한다
   값은 매장 설정(O.st.settings.entry)에 저장해 관리자사이트 '사장님사이트 보기'에서도 같은 값을 본다
   열 수 있는 로그인 종류, 개인정보 수집 동의 문구는 아직 정하지 않아 프로토타입 값으로 둔다 */
(function () {
  const { html, ui, attrs } = App;
  const O = App.owner;

  const DEF = { mode: 'none', providers: ['kakao', 'naver'], guest: true, guestPhone: false, phoneSkip: false };
  const PROVIDERS = [
    { key: 'kakao', label: '카카오', mark: 'K', color: '#fee500', ink: '#191919' },
    { key: 'naver', label: '네이버', mark: 'N', color: '#03c75a', ink: '#fff' },
    { key: 'apple', label: '애플', mark: 'A', color: '#111', ink: '#fff' },
    { key: 'google', label: '구글', mark: 'G', color: '#fff', ink: '#3c4043' },
    { key: 'phone', label: '휴대폰 번호 인증', mark: '', color: 'var(--brand-600)', ink: '#fff' },
  ];
  const MODES = [
    { value: 'none', label: '받지 않아요', sub: '아무것도 묻지 않고 메뉴판이 바로 열려요' },
    { value: 'login', label: '로그인을 받아요', sub: '카카오, 네이버 같은 로그인으로 들어와요' },
    { value: 'phone', label: '휴대폰 번호만 받아요', sub: '로그인 없이 번호만 적고 주문해요' },
  ];
  const MAX = 4;

  const saved = () => ({ ...DEF, ...((O.st.settings && O.st.settings.entry) || {}) });
  const E = { d: null };
  const changed = () => JSON.stringify(E.d) !== JSON.stringify(saved());

  const radio = (m, on) => html`<label class="o-radio${on ? ' is-on' : ''}"><input ${attrs({ type: 'radio', name: 'en-mode', value: m.value, checked: on, 'data-change': 'en.mode' })}><span class="o-radio-mark"></span><span class="o-radio-text"><b>${m.label}</b><span>${m.sub}</span></span></label>`;
  const row = (label, sub, k, on) => html`<div class="o-en-row"><div><b>${label}</b>${sub ? html`<span>${sub}</span>` : ''}</div>${ui.toggle({ checked: on, action: 'en.t', value: k, label })}</div>`;

  /* 오른쪽 미리 보기: 손님 쪽 문구는 손님에게 말을 거는 문장으로 둔다 */
  function preview(d) {
    const name = (O.st.profile && O.st.profile.displayName) || O.store().name;
    let body;
    if (d.mode === 'none') {
      body = html`<div class="o-en-pv-menu"><b>${name}</b><span>메뉴를 골라 주세요</span>${['아메리카노', '카페라떼', '치즈케이크'].map((m, i) => html`<div class="o-en-pv-item"><i></i><span>${m}</span><em>${['4,000', '4,500', '6,500'][i]}원</em></div>`)}</div>`;
    } else if (d.mode === 'login') {
      const list = PROVIDERS.filter((p) => d.providers.includes(p.key));
      body = html`<div class="o-en-pv-top"><span class="o-en-pv-store">${name}</span><b>${d.guest ? '로그인하고 주문할까요?' : '로그인하고 주문해 주세요'}</b><span>로그인하면 주문 내역을 다시 볼 수 있어요</span></div>
        <div class="o-en-pv-btns">${list.map((p) => html`<span class="o-en-pv-btn"><i style="background:${p.color};color:${p.ink}">${p.mark || ui.icon('lock', 12)}</i>${App.ro(p.label)} 시작하기</span>`)}</div>
        ${d.guest ? html`<span class="o-en-pv-ghost">로그인 없이 주문하기</span>` : ''}`;
    } else {
      body = html`<div class="o-en-pv-top"><span class="o-en-pv-store">${name}</span><b>휴대폰 번호를 알려 주세요</b><span>주문이 준비되면 이 번호로 카카오 알림톡을 보내요</span></div>
        <div class="o-en-pv-input">010-0000-0000</div><span class="o-en-pv-main">주문 시작하기</span>${d.phoneSkip ? html`<span class="o-en-pv-ghost">번호 없이 주문하기</span>` : ''}`;
    }
    return html`<section class="block o-sticky"><header class="block-head"><div class="panel-title"><h2>손님이 처음 보는 화면</h2></div></header><div class="block-body"><div class="o-en-phone">${body}</div></div></section>`;
  }

  App.screens.entry = {
    title: '주문 시작 화면',
    menu: 'entry',
    onEnter() { E.d = saved(); },
    render() {
      const d = E.d;
      const q1 = html`<div class="o-q"><h3>주문하기 전에 손님에게 로그인이나 휴대폰 번호를 받을까요?</h3><div class="o-radios">${MODES.map((m) => radio(m, d.mode === m.value))}</div></div>`;
      let more = '';
      if (d.mode === 'login') {
        more = html`<div class="o-q"><h3>손님이 어떤 계정으로 로그인하게 할까요?</h3>
          <div class="o-en-chips">${PROVIDERS.map((p) => { const on = d.providers.includes(p.key); const full = !on && d.providers.length >= MAX; return html`<button ${attrs({ type: 'button', class: 'o-en-chip' + (on ? ' is-on' : ''), 'aria-pressed': on ? 'true' : 'false', 'data-action': 'en.p', 'data-value': p.key, disabled: full })}>${on ? ui.icon('check', 14) : ''}${p.label}</button>`; })}</div>
          <p class="o-help tnum">${d.providers.length ? `${d.providers.length}개 열었어요. ${MAX}개까지 열 수 있어요` : '하나 이상 골라 주세요'}</p></div>
          <div class="o-q"><h3>로그인하지 않은 손님도 주문할 수 있게 할까요?</h3>
            ${row('로그인 없이 주문하기 버튼 두기', d.guest ? '손님이 로그인을 건너뛰고 바로 주문할 수 있어요' : '로그인한 손님만 주문할 수 있어요', 'guest', d.guest)}
            ${d.guest ? row('건너뛴 손님에게 휴대폰 번호 받기', '주문이 준비되면 이 번호로 카카오 알림톡을 보낼 수 있어요', 'guestPhone', d.guestPhone) : ''}
          </div>`;
      } else if (d.mode === 'phone') {
        more = html`<div class="o-q"><h3>휴대폰 번호를 적지 않은 손님도 주문할 수 있게 할까요?</h3>${row('번호 없이 주문하기 버튼 두기', d.phoneSkip ? '번호를 적지 않아도 주문할 수 있어요' : '번호를 적어야 주문할 수 있어요', 'phoneSkip', d.phoneSkip)}</div>`;
      }
      const isChanged = changed();
      const bad = d.mode === 'login' && !d.providers.length;
      return O.page({
        title: '주문 시작 화면',
        tip: '저장하면 다음에 QR을 찍는 손님부터 바뀐 화면을 봐요',
        actions: html`${isChanged ? html`<span class="o-changed">바꾼 내용이 있어요</span>` : ''}${ui.button({ label: '취소', action: 'en.reset', disabled: !isChanged })}${ui.button({ label: '저장', variant: 'primary', action: 'en.save', disabled: !isChanged || bad })}`,
        lines: false,
        body: html`<div class="two-col o-setup"><div class="stack">${ui.panel({ title: '설정', body: html`${q1}${more}` })}</div>${preview(d)}</div>`,
      });
    },
    actions: {
      'en.mode': (el) => { E.d.mode = el.value; App.render(); },
      'en.p': (el, k) => {
        const l = E.d.providers;
        E.d.providers = l.includes(k) ? l.filter((x) => x !== k) : l.length >= MAX ? l : [...l, k];
        App.render();
      },
      'en.t': (el, k) => { E.d[k] = !E.d[k]; App.render(); },
      'en.reset': () => { E.d = saved(); App.render(); },
      'en.save': () => {
        const d = E.d;
        O.st.settings = { ...(O.st.settings || {}), entry: JSON.parse(JSON.stringify(d)) };
        O.save();
        const txt = d.mode === 'none' ? '바로 주문' : d.mode === 'login' ? `간편 로그인(${PROVIDERS.filter((p) => d.providers.includes(p.key)).map((p) => p.label).join(', ')}${d.guest ? ', 로그인 없이 주문 가능' : ', 로그인 필수'})` : `휴대폰 번호${d.phoneSkip ? '(건너뛰기 가능)' : '(필수)'}`;
        O.log('설정 변경', `사장님이 주문 시작 화면을 ${App.ro(txt)} 바꿨어요`);
        App.toast('저장했어요. 다음 손님부터 바뀐 화면을 봐요');
        App.render();
      },
    },
  };
})();
