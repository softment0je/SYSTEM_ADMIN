/* 네이버 플레이스: 주문한 손님이 영수증 없이 바로 네이버 리뷰를 남기게 한다
   한 화면에 한 가지만 묻고, 연결한 뒤에는 리뷰가 쌓이는 모습과 손님에게 보일 한마디를 바로 고칠 수 있게 한다
   연결 상태와 버튼 노출 여부는 O.set으로 관리자사이트 매장 상세와 함께 본다
   네이버 로그인 창은 프로토타입이라 실제로 열지 않는다. 리뷰 반영 시점, 보상 방식 및 비용은 아직 정하지 않아 자리만 둔다 */
(function () {
  const { html, ui, fmt } = App;
  const O = App.owner;
  const N = { step: '', pick: '', msg: null, done: false };
  const DEFAULT_MSG = '맛있게 드셨다면 리뷰로 알려 주세요';

  /* 네이버 계정에 등록된 매장(목 데이터). 계정에 따라 여러 곳이 나올 수 있다 */
  const places = (s) => {
    const n = s.code.replace(/\D/g, '');
    return [
      { id: `13${n}0417`, name: s.name, addr: s.address },
      { id: `13${n}0932`, name: `${s.signName || s.name} 2호점`, addr: '서울 성동구 연무장길 41 1층' },
    ];
  };

  O.naver = () => O.store().naver || null;

  /* 이번 달 주문으로 리뷰 수를 흉내 낸다. 주문 손님 열 명 중 한두 명이 남기는 정도 */
  function stats() {
    const m = App.TODAY.slice(0, 7);
    const orders = (O.orders || []).filter((o) => o.date && o.date.slice(0, 7) === m && o.status !== '취소');
    const reviews = Math.round(orders.length * 0.14);
    return { orders: orders.length, reviews, rate: orders.length ? Math.round((reviews / orders.length) * 100) : 0 };
  }

  const nLogo = (size = 40) => html`<span class="o-nv-logo" style="--s:${size}px" aria-hidden="true">N</span>`;

  /* ---------- 연결 전: 무엇이 좋아지는지 먼저 ---------- */
  function intro() {
    const perks = [
      ['check', '주문한 손님만 남길 수 있어요', '영수증을 찍지 않아도 방문자 리뷰로 올라가요'],
      ['chat', '주문을 마치면 바로 리뷰 버튼이 떠요', '손님이 매장을 나서기 전에 남길 수 있어요'],
      ['chart', '리뷰가 쌓이는 모습을 여기서 볼 수 있어요', '이번 달 몇 명이 남겼는지 바로 알려 드려요'],
    ];
    return html`<div class="o-nv-hero">
      <h2 class="o-nv-h">주문한 손님이<br>바로 네이버 리뷰를 남길 수 있어요</h2>
      <ul class="o-nv-perks">${perks.map(([ic, t, d]) => html`<li><span class="o-nv-perk-ic">${ui.icon(ic, 18)}</span><span><b>${t}</b><span>${d}</span></span></li>`)}</ul>
      <div class="o-nv-cta">${ui.button({ label: '네이버 아이디로 연결하기', variant: 'primary', action: 'nv.start' })}<p class="o-help">네이버 플레이스에 매장을 등록한 아이디가 필요해요</p></div>
    </div>`;
  }

  function waiting() {
    return html`<div class="o-nv-wait">${nLogo(48)}<b>네이버로 이동하고 있어요</b><span class="o-help">로그인하면 바로 돌아와요</span></div>`;
  }

  function picker(s) {
    const list = places(s);
    return html`<div class="o-nv-hero">
      <h2 class="o-nv-h">어떤 매장을 연결할까요?</h2>
      <p class="o-help">이 아이디에 매장이 ${list.length}곳 있어요</p>
      <div class="o-nv-places" role="radiogroup" aria-label="연결할 매장">${list.map((p) => html`<button type="button" role="radio" aria-checked="${N.pick === p.id}" class="o-nv-place${N.pick === p.id ? ' is-on' : ''}" data-action="nv.pick" data-value="${p.id}">
        <span class="o-nv-radio" aria-hidden="true"></span>
        <span class="o-nv-place-body"><b>${p.name}</b><span>${p.addr}</span></span>
        ${p.name === s.name ? html`<span class="o-nv-match">이 매장과 이름이 같아요</span>` : ''}
      </button>`)}</div>
      <div class="o-nv-cta is-row">${ui.button({ label: '다른 아이디로 할게요', variant: 'ghost', action: 'nv.start' })}${ui.button({ label: '연결하기', variant: 'primary', action: 'nv.link', disabled: !N.pick })}</div>
    </div>`;
  }

  /* ---------- 연결한 순간 ---------- */
  function success(nv) {
    return html`<div class="o-nv-done">
      <span class="o-nv-done-mark">${ui.icon('check', 28)}</span>
      <h2 class="o-nv-h">연결했어요!</h2>
      <p class="o-nv-sub">이제 ${nv.placeName}에서 주문한 손님이<br>바로 네이버 리뷰를 남길 수 있어요</p>
      <div class="o-nv-cta">${ui.button({ label: '좋아요', variant: 'primary', action: 'nv.ok' })}</div>
    </div>`;
  }

  /* ---------- 연결한 뒤 ---------- */
  function dashboard(nv) {
    const t = stats();
    const again = nv.status === '다시 연결 필요';
    const shown = nv.show !== false && !again;
    const msg = N.msg == null ? (nv.msg || DEFAULT_MSG) : N.msg;
    const changed = msg !== (nv.msg || DEFAULT_MSG);

    const head = html`<div class="o-nv-head">${nLogo(40)}<div class="o-nv-head-body"><b>${nv.placeName}</b><span class="tnum">${nv.account}로 ${fmt.date(nv.at)}에 연결했어요</span></div>
      ${ui.popover({ key: 'nv', align: 'right', trigger: ui.button({ title: '연결 관리', icon: 'sliders', size: 'sm', variant: 'ghost', action: 'app.popover', value: 'nv' }),
        body: html`<button type="button" class="menu-item" data-action="nv.start">다른 매장으로 바꾸기</button><button type="button" class="menu-item" data-action="nv.unlink">연결 끊기</button>` })}</div>`;

    const alert = again ? html`<div class="o-nv-again"><div><b>네이버 로그인이 만료됐어요</b><span>다시 연결하면 리뷰 버튼이 바로 다시 떠요</span></div>${ui.button({ label: '다시 연결하기', variant: 'primary', action: 'nv.start' })}</div>` : '';

    const nums = !t.orders ? html`<div class="o-nv-empty"><b>첫 리뷰를 기다리고 있어요</b><span>주문이 들어오면 리뷰가 얼마나 쌓이는지 여기서 보여 드려요</span></div>` : html`<div class="o-nv-stats">
      <div><span>이번 달 리뷰</span><b class="tnum">${t.reviews}<small>개</small></b></div>
      <div><span>리뷰를 남긴 손님</span><b class="tnum">${t.rate}<small>%</small></b></div>
      <div><span>이번 달 주문</span><b class="tnum">${fmt.num(t.orders)}<small>건</small></b></div>
    </div>`;

    const setting = html`<div class="o-nv-set">
      <div class="o-nv-set-row"><div><b>리뷰 버튼 보이기</b><span>${shown ? '주문을 마친 손님에게 보이고 있어요' : again ? '다시 연결하면 보여요' : '지금은 손님에게 보이지 않아요'}</span></div>${ui.toggle({ checked: nv.show !== false, action: 'nv.show', label: '리뷰 버튼 보이기', disabled: again })}</div>
      <div class="o-nv-set-msg">${ui.field({ label: '손님에게 건넬 한마디', forId: 'nv-msg', control: ui.input({ id: 'nv-msg', value: msg, w: 'xl', max: 30, on: 'nv.msg', enter: 'nv.save' }) })}
        <div class="o-nv-set-act"><span class="o-help tnum">${msg.length}/30</span>${ui.button({ label: '저장', size: 'sm', variant: changed ? 'primary' : 'secondary', action: 'nv.save', disabled: !changed || !msg.trim() })}</div></div>
    </div>`;

    return html`${head}${alert}${nums}${setting}`;
  }

  function phone(nv) {
    const on = nv && nv.status === '연결 완료' && nv.show !== false;
    const msg = (N.msg == null ? (nv && nv.msg) || DEFAULT_MSG : N.msg) || DEFAULT_MSG;
    return html`<div class="o-nv-guest">
      <div class="o-nv-phone" aria-hidden="true">
        <span class="o-nv-phone-check">${ui.icon('check', 20)}</span>
        <b>주문을 마쳤어요</b><span class="o-nv-phone-no">주문번호 27</span>
        <div class="o-nv-phone-card${on ? '' : ' is-off'}"><p>${msg}</p><i>네이버 리뷰 남기기</i></div>
      </div>
      <p class="o-help">${on ? '주문을 마친 손님에게 이렇게 보여요' : '연결하면 주문을 마친 손님에게 이렇게 보여요'}</p>
    </div>`;
  }

  App.screens.naver = {
    title: '네이버 플레이스',
    menu: 'naver',
    onEnter() { N.step = ''; N.pick = ''; N.msg = null; N.done = false; },
    render() {
      const s = O.store();
      const nv = O.naver();
      const badge = !nv ? '' : nv.status === '다시 연결 필요' ? ui.badge('다시 연결 필요', 'warn') : ui.badge('연결됨', 'good');
      let main;
      if (N.step === 'wait') main = waiting();
      else if (N.step === 'pick') main = picker(s);
      else if (N.done && nv) main = success(nv);
      else main = nv ? dashboard(nv) : intro();

      const reward = html`<div class="o-nv-soon"><span class="o-nv-perk-ic">${ui.icon('gift', 18)}</span><div><b>리뷰를 남긴 손님에게 혜택을 줄 수 있어요</b><span>쿠폰 기능과 함께 열어요</span></div>${ui.badge('준비 중', 'neutral')}</div>`;

      return O.page({ title: '네이버 플레이스', badges: badge, lines: false, body: html`<div class="o-nv">
        <div class="stack"><section class="block"><div class="block-body o-nv-main">${main}</div></section>${nv && !N.step && !N.done && App.ownerOn('nvReward') ? html`<section class="block"><div class="block-body">${reward}</div></section>` : ''}</div>
        <div class="stack">${phone(nv)}</div>
      </div>` });
    },
    actions: {
      'nv.start': () => {
        App.state.popover = null;
        N.step = 'wait'; N.pick = ''; App.render();
        setTimeout(() => { if (N.step === 'wait') { N.step = 'pick'; App.render(); } }, 1200);
      },
      'nv.pick': (el, id) => { N.pick = id; App.render(); },
      'nv.link': () => {
        const s = O.store();
        const p = places(s).find((x) => x.id === N.pick);
        if (!p) return;
        const prev = O.naver();
        O.set({ naver: { status: '연결 완료', placeId: p.id, placeName: p.name, account: 'naver_' + s.owner.slice(0, 1) + '****', at: App.TODAY, show: prev ? prev.show !== false : true, msg: prev ? prev.msg : '' } });
        O.log('설정 변경', `사장님이 네이버 플레이스 ${p.name}${App.ro(p.name)} ${prev ? '다시 ' : ''}연결했어요`);
        N.step = ''; N.pick = ''; N.done = true;
        App.render();
      },
      'nv.ok': () => { N.done = false; App.render(); },
      'nv.show': () => {
        const nv = O.naver();
        const show = nv.show === false;
        O.set({ naver: { ...nv, show } });
        O.log('설정 변경', `사장님이 네이버 리뷰 버튼을 ${show ? '보이게' : '숨기게'} 바꿨어요`);
        App.toast(show ? '이제 손님에게 리뷰 버튼이 보여요' : '리뷰 버튼을 숨겼어요');
        App.render();
      },
      'nv.msg': (el) => { N.msg = el.value; App.render(); },
      'nv.save': () => {
        const nv = O.naver();
        const msg = (N.msg == null ? nv.msg || DEFAULT_MSG : N.msg).trim();
        if (!msg) return;
        O.set({ naver: { ...nv, msg } });
        N.msg = null;
        App.toast('한마디를 바꿨어요');
        App.render();
      },
      'nv.unlink': async () => {
        App.state.popover = null;
        const nv = O.naver();
        const ok = await App.modal({ title: '연결을 끊을까요?', body: '손님 화면에서 리뷰 버튼이 사라져요. 언제든 다시 연결할 수 있어요', ok: '연결 끊기', cancel: '그대로 둘게요', danger: true });
        if (!ok) { App.render(); return; }
        O.set({ naver: null });
        O.log('설정 변경', `사장님이 네이버 플레이스 ${nv.placeName} 연결을 끊었어요`);
        App.toast('연결을 끊었어요');
        App.render();
      },
    },
  };

  /* 검토용: 네이버 로그인 만료를 흉내 낸다 */
  App.actions['o.rvNaver'] = () => {
    const nv = O.naver();
    O.set({ naver: { ...nv, status: '다시 연결 필요' } });
    App.state.popover = null; App.toast('네이버 로그인 만료로 바꿨어요'); App.render();
  };
})();
