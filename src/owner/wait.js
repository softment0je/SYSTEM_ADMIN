/* 주문 설정 4. 손님 대기 안내: 손님에게 예상 시간 또는 대기 주문 수를 보여 준다 (2026-12-16 결정)
   야외형 기획 때 만든 '손님 안내 설정' 명세(Projects/야외형QR오더/조리시간-예상-기능명세.md)를 옮겼다.
   예상 시간은 매장 평균 기준(1개 만들 때, 1개 더 늘어날 때, 한 번에 만드는 개수, 조리 인원, 여유 시간)으로 계산한다.
   메뉴마다 넣던 조리시간 1개/10개는 같은 일을 두 곳에서 하게 되어 뺐다 */
(function () {
  const { html, ui, attrs } = App;
  const O = App.owner;

  const DEF = App.WAIT_DEF;
  const MODES = [
    { value: 'time', label: '예상 시간', sub: '주문하면 언제쯤 나오는지 범위로 보여 줘요' },
    { value: 'queue', label: '대기 주문 수', sub: '지금 만들고 있는 주문이 몇 건인지 보여 줘요' },
    { value: 'off', label: '보여 주지 않기', sub: '손님 화면에 대기 안내를 띄우지 않아요' },
  ];
  const STEP = { base: [0, 1], marginal: [0, 1], batch: [1, 1], helpers: [0.5, 0.5], buffer: [0, 1], qty: [1, 1] };
  const W = { d: null, qty: 1 };
  const saved = () => ({ ...DEF, ...(O.store().waitGuide || {}) });
  const changed = () => JSON.stringify(W.d) !== JSON.stringify(saved());

  /* 계산: 한 판의 첫 개는 기준 시간, 나머지는 추가 시간을 더한다. 인원으로 나누되 첫 1개 기준 시간 밑으로는 내려가지 않는다 */
  App.waitCalc = (w, qty) => {
    let acc = 0;
    for (let i = 0; i < qty; i++) acc += i % w.batch === 0 ? w.base : w.marginal;
    const people = w.hasHelper ? 1 + w.helpers : 1;
    const min = Math.round(Math.max(Math.min(w.base, acc), acc / people));
    const plates = Math.ceil(qty / w.batch);
    return { min, plates, people, text: w.buffer ? `${min}~${min + w.buffer}분` : `${min}분` };
  };

  /* 손님 화면 메뉴판 위 한 줄. 손님 휴대폰 번호 없이도 보여 줄 수 있다 */
  App.waitSentence = () => {
    const w = saved();
    if (w.display === 'off') return '';
    return w.display === 'queue' ? html`지금 앞에 <b class="tnum">3건</b>을 만들고 있어요` : html`지금 주문하면 <b class="tnum">${App.waitCalc(w, 1).text}</b> 정도 걸려요`;
  };
  /* 준비 알림톡은 두 조건이 모두 맞을 때만 보낸다 (QR-75 호출 설정 연결, 2026-12-17)
     1. 손님 휴대폰 번호를 받는다: 주문 시작 화면(관리자사이트에서 정함) 또는 호출번호 휴대폰번호 뒤 4자리
     2. 받는 주문 유형 중 호출 알림톡이 켜진 것이 있다. 준비완료만 쓰는 매장은 호출이 없다 */
  const notify = () => {
    const L = App.loginOf(O.store());
    const s = O.st.setup;
    const f = App.flowOf(O.store(), O.st.flow);
    const noCall = App.flowNoCall(f);
    const needCall = !noCall && (s.mode === 'pickup' || (s.mode === 'table' && s.take));
    const phone = (needCall && s.callNo.type === 'phone4') || (L.ask === 'phone' && !L.phoneSkip) || (L.ask === 'login' && !L.guest);
    const talk = !noCall && ((s.eat && f.eat.talk) || (s.take && f.take.talk));
    const why = noCall ? '준비완료만 쓰는 매장이라 호출 알림톡이 없지만 대기 안내는 그대로 보여 줘요'
      : !phone ? '손님 휴대폰 번호를 받지 않는 매장이라 준비 알림톡은 보내지 않지만 대기 안내는 번호 없이도 보여 줘요'
      : !talk ? '호출 알림톡을 쓰지 않는 매장이라 준비 알림톡은 보내지 않지만 대기 안내는 그대로 보여 줘요' : '';
    return { send: phone && talk, why, line: phone && talk ? '준비되면 알림톡으로 알려 드려요' : needCall ? '준비되면 호출번호로 불러요' : '준비되면 자리로 가져다 드려요' };
  };

  const radio = (m, on) => html`<label class="o-radio${on ? ' is-on' : ''}"><input ${attrs({ type: 'radio', name: 'wg-mode', value: m.value, checked: on, 'data-change': 'wg.mode' })}><span class="o-radio-mark"></span><span class="o-radio-text"><b>${m.label}</b><span>${m.sub}</span></span></label>`;
  const stepper = (key, value, unit) => {
    const [lo] = STEP[key];
    return html`<div class="o-stp"><button type="button" class="o-stp-btn" data-action="wg.step" data-value="${key}:-1" aria-label="줄이기" ${value <= lo ? 'disabled' : ''}>-</button><b class="tnum">${value}${unit}</b><button type="button" class="o-stp-btn" data-action="wg.step" data-value="${key}:1" aria-label="늘리기">+</button></div>`;
  };
  const row = (label, help, control) => html`<div class="o-stp-row"><div><b>${label}</b>${help ? html`<span>${help}</span>` : ''}</div>${control}</div>`;

  function phone(d, calc) {
    const name = O.st.profile.displayName;
    const nt = notify().line;
    const body = d.display === 'off'
      ? html`<div class="o-wg-card"><p class="o-wg-k">주문을 받았어요</p><p class="o-wg-sub">${nt}</p></div>`
      : d.display === 'queue'
        ? html`<div class="o-wg-card"><p class="o-wg-k">주문을 받았어요</p><p class="o-wg-big">지금 앞에 <b class="tnum">3건</b>을 만들고 있어요</p><p class="o-wg-sub">${nt}</p></div>`
        : html`<div class="o-wg-card"><p class="o-wg-k">주문을 받았어요</p><p class="o-wg-big">약 <b class="tnum">${calc.text}</b> 걸려요</p><div class="o-wg-bar"><i></i></div><div class="o-wg-steps"><span class="is-done">접수 완료</span><span class="is-on">조리 중</span><span>준비완료</span></div><p class="o-wg-sub">${nt}</p></div>`;
    return html`<div class="o-cp"><div class="o-cp-screen"><div class="o-wg-top"><b>${name}</b><span>주문 내역</span></div>${body}</div></div>`;
  }

  App.screens.waitGuide = {
    title: '주문 설정',
    menu: 'orderSetup',
    onEnter() { W.d = saved(); W.qty = 1; },
    render() {
      const d = W.d;
      const calc = App.waitCalc(d, W.qty);
      const time = d.display === 'time';
      const left = html`<div class="stack">${ui.panel({ title: '손님에게 보여 줄 것', body: html`<div class="o-radios">${MODES.map((m) => radio(m, d.display === m.value))}</div>` })}
        ${time ? ui.panel({ title: '얼마나 걸리나요?', tip: ['메뉴 평균으로 넣어 주세요'], body: html`
          ${row('1개 만들 때', '만들고 있는 주문이 없을 때 첫 1개', stepper('base', d.base, '분'))}
          ${row('1개 더 늘어날 때', '1개가 더해질 때 늘어나는 시간', stepper('marginal', d.marginal, '분'))}
          ${row('한 번에 만드는 개수', '이보다 많으면 판을 나눠 다시 만들어요', stepper('batch', d.batch, '개'))}` }) : ''}
        ${time ? ui.panel({ title: '같이 만드는 사람이 있나요?', body: html`<div class="o-radios is-row">${[['solo', '혼자 해요'], ['team', '같이 해요']].map(([v, l]) => html`<label class="o-radio${(v === 'team') === d.hasHelper ? ' is-on' : ''}"><input ${attrs({ type: 'radio', name: 'wg-team', value: v, checked: (v === 'team') === d.hasHelper, 'data-change': 'wg.team' })}><span class="o-radio-mark"></span><span class="o-radio-text"><b>${l}</b></span></label>`)}</div>
          ${d.hasHelper ? row('돕는 사람', '잠깐 돕는 분은 0.5명으로 넣어요', stepper('helpers', d.helpers, '명')) : ''}
          <p class="o-help">총 ${calc.people}명이 함께 만드는 것으로 계산해요</p>` }) : ''}
        ${time ? ui.panel({ title: '얼마나 넉넉하게 보여 줄까요?', body: html`${row('여유 시간', '계산한 시간에 더해 범위로 보여 줘요', stepper('buffer', d.buffer, '분'))}` }) : ''}</div>`;
      const right = html`<section class="block o-sticky"><header class="block-head"><div class="panel-title"><h2>손님에게 이렇게 보여요</h2></div></header><div class="block-body">
        ${time ? html`<p class="o-help">실제로는 만들고 있는 주문을 함께 계산하지만 아래는 주문 하나만 있을 때의 예시예요</p>${row('예시 주문 수량', '', stepper('qty', W.qty, '개'))}` : d.display === 'queue' ? html`<p class="o-help">건수는 주문접수앱에서 만들고 있는 주문 수를 그대로 보여 줘요</p>` : ''}
        ${phone(d, calc)}
        ${notify().why ? html`<p class="o-help">${notify().why}</p>` : ''}
        ${time ? ui.kv([
          { label: '판 나눔', value: calc.plates === 1 ? '한 판에 다 만들어요' : `${calc.plates}판에 나눠 만들어요` },
          { label: '조리 시간', value: `${calc.min}분`, num: true },
          { label: '여유 시간', value: `${d.buffer}분`, num: true },
          { label: '손님에게 보이는 시간', value: calc.text, num: true },
        ], 1) : ''}
      </div></section>`;
      const isChanged = changed();
      return O.page({
        title: '주문 설정',
        tip: '손님 주문 화면과 주문 완료 화면에 보여요. 저장하면 바로 적용해요',
        lines: false,
        actions: html`${isChanged ? html`<span class="o-changed">바꾼 내용이 있어요</span>` : ''}${ui.button({ label: '취소', action: 'wg.reset', disabled: !isChanged })}${ui.button({ label: '저장', variant: 'primary', action: 'wg.save', disabled: !isChanged })}`,
        body: html`${O.orderTabs('waitGuide')}<div class="two-col o-setup">${left}${right}</div>`,
      });
    },
    actions: {
      'wg.mode': (el, v) => { W.d.display = el.value; App.dirty = changed(); App.render(); },
      'wg.team': (el) => { W.d.hasHelper = el.value === 'team'; App.dirty = changed(); App.render(); },
      'wg.step': (el, v) => {
        const [key, dir] = String(v).split(':');
        const [lo, unit] = STEP[key];
        if (key === 'qty') { W.qty = Math.max(lo, W.qty + Number(dir) * unit); return App.render(); }
        W.d[key] = Math.max(lo, Math.round((W.d[key] + Number(dir) * unit) * 10) / 10);
        App.dirty = changed(); App.render();
      },
      'wg.reset': () => { W.d = saved(); App.dirty = false; App.render(); },
      'wg.save': () => {
        O.set({ waitGuide: { ...W.d } }); /* 관리자사이트 매장 상세에서도 보도록 매장 값으로 저장 */
        const m = MODES.find((x) => x.value === W.d.display).label;
        O.log('수정', `사장님이 손님 대기 안내를 ${App.ro(m)} 저장했어요`);
        App.dirty = false; App.toast('저장했고 지금부터 손님 화면에 적용해요'); App.render();
      },
    },
  };
})();
