/* 네이버 플레이스 연결: 사장님이 네이버 아이디로 로그인해 플레이스 매장을 고르면, 손님이 주문 뒤 영수증 없이 네이버 리뷰를 쓸 수 있다
   연결 상태는 O.set으로 관리자사이트 매장 상세와 함께 본다. 네이버 로그인 창은 프로토타입이라 실제로 열지 않고 잠깐 기다린 뒤 다음 단계로 넘어간다
   리뷰가 네이버에 올라가는 시점, 리뷰 보상 방식 및 비용 부담은 아직 정하지 않아 자리만 둔다 */
(function () {
  const { html, ui, fmt } = App;
  const O = App.owner;
  const N = { step: '', pick: '' };

  /* 네이버 계정에 등록된 플레이스 목록(목 데이터). 계정에 따라 여러 매장이 나올 수 있다 */
  const places = (s) => {
    const n = s.code.replace(/\D/g, '');
    return [
      { id: `13${n}0417`, name: s.name, addr: s.address },
      { id: `13${n}0932`, name: `${s.signName || s.name} 2호점`, addr: '서울 성동구 연무장길 41 1층' },
    ];
  };

  O.naver = () => O.store().naver || null;

  function intro() {
    return html`<div class="o-nv-intro">
      <span class="o-nv-logo" aria-hidden="true">N</span>
      <div class="o-nv-intro-body">
        <p class="o-nv-lead">네이버 플레이스를 연결하면 손님이 주문 뒤 영수증 없이 바로 네이버 리뷰를 쓸 수 있어요</p>
        <p class="o-help">네이버 플레이스에 이 매장을 등록한 네이버 아이디로 연결해 주세요</p>
      </div>
    </div>`;
  }

  function connectBody(s) {
    if (N.step === 'wait') {
      return html`<div class="o-nv-wait"><span class="spinner"></span><span>네이버 로그인 화면으로 이동하고 있어요</span></div>`;
    }
    if (N.step === 'pick') {
      const list = places(s);
      return html`<p class="o-nv-q">연결할 매장을 골라 주세요</p>
        <div class="o-nv-places" role="radiogroup" aria-label="연결할 네이버 플레이스">${list.map((p) => html`<button type="button" role="radio" aria-checked="${N.pick === p.id}" class="o-nv-place${N.pick === p.id ? ' is-on' : ''}" data-action="nv.pick" data-value="${p.id}">
          <span class="o-nv-radio" aria-hidden="true"></span>
          <span class="o-nv-place-body"><b>${p.name}</b><span>${p.addr}</span></span>
          ${p.name === s.name ? ui.badge('매장명이 같아요', 'brand') : ''}
        </button>`)}</div>
        <div class="o-nv-actions">${ui.button({ label: '다른 아이디로 로그인', variant: 'ghost', action: 'nv.start' })}${ui.button({ label: '이 매장으로 연결하기', variant: 'primary', action: 'nv.link', disabled: !N.pick })}</div>`;
    }
    return html`${intro()}<div class="o-nv-actions is-one">${ui.button({ label: '네이버 아이디로 연결하기', variant: 'primary', action: 'nv.start' })}</div>`;
  }

  function linkedBody(nv) {
    const again = nv.status === '다시 연결 필요';
    return html`${again ? html`<div class="alert-line">${ui.msg('네이버 로그인이 만료돼 손님이 리뷰를 쓸 수 없어요. 다시 연결해 주세요', 'warn')}${ui.button({ label: '다시 연결하기', size: 'sm', variant: 'primary', action: 'nv.start' })}</div>` : ''}
      ${ui.kv([
        { label: '연결한 매장', value: nv.placeName },
        { label: '플레이스 번호', value: nv.placeId, num: true },
        { label: '네이버 아이디', value: nv.account },
        { label: '연결한 날짜', value: fmt.date(nv.at), num: true },
      ], 2)}`;
  }

  App.screens.naver = {
    title: '네이버 플레이스',
    menu: 'naver',
    onEnter() { N.step = ''; N.pick = ''; },
    render() {
      const s = O.store();
      const nv = O.naver();
      const on = nv && !N.step;
      const badge = !nv ? ui.badge('연결 전', 'neutral') : nv.status === '다시 연결 필요' ? ui.badge('다시 연결 필요', 'warn') : ui.badge('연결 완료', 'good');

      const conn = ui.panel({
        title: '연결',
        actions: on ? ui.button({ label: '연결 끊기', size: 'sm', variant: 'ghost', action: 'nv.unlink' }) : '',
        body: on ? linkedBody(nv) : connectBody(s),
      });

      const guest = ui.panel({
        title: '손님에게 이렇게 보여요',
        body: html`<div class="o-nv-guest">
          <div class="o-nv-phone" aria-hidden="true"><b>주문을 마쳤어요</b><span>주문번호 ${nv ? '27' : '-'}</span><i class="o-nv-phone-btn${nv && nv.status === '연결 완료' ? '' : ' is-off'}">네이버 리뷰 쓰기</i></div>
          <p class="o-help">${nv && nv.status === '연결 완료' ? '주문을 마친 손님에게 네이버 리뷰 쓰기 버튼이 나와요' : '연결하면 주문을 마친 손님에게 네이버 리뷰 쓰기 버튼이 나와요'}</p>
        </div>`,
      });

      const reward = ui.panel({
        title: '리뷰 보상',
        body: html`<div class="o-nv-soon">${ui.badge('준비 중', 'neutral')}<span>리뷰를 쓴 손님에게 줄 보상을 정할 수 있어요. 쿠폰 기획을 정한 뒤 열어요</span></div>`,
      });

      return O.page({ title: '네이버 플레이스', badges: badge, lines: false, body: html`<div class="two-col"><div class="stack">${conn}${reward}</div><div class="stack">${guest}</div></div>` });
    },
    actions: {
      'nv.start': () => {
        N.step = 'wait'; N.pick = ''; App.render();
        setTimeout(() => { if (N.step === 'wait') { N.step = 'pick'; App.render(); } }, 1200);
      },
      'nv.pick': (el, id) => { N.pick = id; App.render(); },
      'nv.link': () => {
        const s = O.store();
        const p = places(s).find((x) => x.id === N.pick);
        if (!p) return;
        const prev = O.naver();
        O.set({ naver: { status: '연결 완료', placeId: p.id, placeName: p.name, account: 'naver_' + s.owner.slice(0, 1) + '****', at: App.TODAY } });
        O.log('설정 변경', `사장님이 네이버 플레이스 ${p.name}${App.ro(p.name)} ${prev ? '다시 ' : ''}연결했어요`);
        N.step = ''; N.pick = '';
        App.toast('네이버 플레이스를 연결했어요');
        App.render();
      },
      'nv.unlink': async () => {
        const nv = O.naver();
        const ok = await App.modal({ title: '네이버 플레이스 연결을 끊을까요?', body: '끊으면 손님에게 네이버 리뷰 쓰기 버튼이 나오지 않아요. 언제든 다시 연결할 수 있어요', ok: '연결 끊기', danger: true });
        if (!ok) return;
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
