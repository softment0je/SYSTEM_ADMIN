/* 주문 받는 방식, 주문 처리 단계, 직원 호출, 테이블 및 QR (기준서 '주문 받는 방식과 QR', '주문 처리 단계 설정')
   주문 받는 방식은 영업중이 아니고 진행 중 주문 0건일 때만 저장한다. 사장님이 직접 바꾼다 (2026-12-08 사용자 결정)
   주문 처리 단계는 여기 한 곳에서 정한다. 사장님은 처리 방식과 호출을 바꾸고, 단계 사용 여부와 호출 횟수는 마스터만 바꾼다 (2026-12-18) */
(function () {
  const { html, ui, fmt, attrs } = App;
  const O = App.owner;
  const D = App.data;

  const MODES = [
    { value: 'table', label: '자리에 앉아서 주문', sub: '테이블에 붙인 QR로 주문하고 자리에서 받아요' },
    { value: 'pickup', label: '주문하고 직접 받기', sub: '매장 QR로 주문하고 호출번호로 불러요' },
    { value: 'menu', label: '메뉴만 보여 주기', sub: '주문 없이 메뉴판만 보여 줘요' },
  ];
  const contracted = () => { const s = O.store(); return s.payTiming === '주문할 때 결제' && s.stages[5] !== 'wait'; };
  /* 후불(나중에 결제)은 결제 흐름 개발 전까지 새 매장에 열지 않는다. 이미 후불로 쓰는 매장(전환 매장 등)만 고를 수 있다 (2026-12-16 결정) */
  const laterOk = () => O.store().payTiming === '나중에 결제';
  const NO_LATER = '나중에 결제는 지금 쓰고 있는 매장만 고를 수 있어요';
  const NO_CONTRACT = '주문할 때 결제를 신청하면 고를 수 있어요. 이용료 및 결제에서 신청할 수 있어요';

  /* 손님 화면 미리 보기: 실제 손님 주문 화면(메뉴판)과 같은 구성으로 휴대폰 비율(약 9:19.5)에 줄여 보여 준다 */
  function custPhone(tab, pv, d) {
    const st = O.st;
    const cats = st.cats.length ? st.cats : [{ id: 'C1', name: '대표 메뉴' }, { id: 'C2', name: '사이드' }];
    const menus = st.menus.filter((m) => !m.hidden);
    const list = menus.length ? menus : [{ id: 'x1', cat: 'C1', name: '메뉴를 등록하면 여기에 보여요', price: 0 }];
    const order = tab !== '비주문형 QR';
    const now = (tab === '포장 QR' ? d.payTake : tab === '픽업 QR' ? (d.take ? d.payTake : d.payEat) : d.payEat) === 'now';
    const sec = (c) => { const ms = list.filter((m) => m.cat === c.id).slice(0, 3); return ms.length ? html`<div class="o-cp-sec">${c.name}</div>${ms.map((m) => html`<div class="o-cp-card"><span class="o-cp-img"></span><span class="o-cp-info"><b>${m.name}</b>${m.price ? html`<span class="tnum">${fmt.won(m.price)}</span>` : ''}</span>${order ? html`<span class="o-cp-plus">+</span>` : ''}</div>`)}` : ''; };
    return html`<div class="o-cp"><div class="o-cp-screen">
      <div class="o-cp-cover"></div>
      <div class="o-cp-head"><b>${st.profile.displayName}</b><span class="o-cp-open"><i></i>영업 중</span>${order ? html`<span class="o-cp-mode">${pv.head}</span>` : ''}${order && App.waitSentence() ? html`<span class="o-cp-wait">${App.waitSentence()}</span>` : ''}</div>
      <div class="o-cp-tabs">${cats.slice(0, 4).map((c, i) => html`<span class="${i === 0 ? 'is-on' : ''}">${c.name}</span>`)}</div>
      <div class="o-cp-list">${cats.map(sec)}</div>
      ${order ? html`<div class="o-cp-bar"><span class="o-cp-cnt tnum">2</span><span>${now ? '주문하고 결제하기' : '주문하기'}</span><span class="tnum">${fmt.won(list.slice(0, 2).reduce((a, m) => a + (m.price || 0), 0))}</span></div>` : ''}
    </div></div>`;
  }

  /* 운영 형태에 맞는 QR만 보여 준다 (US-11) */
  O.qrKinds = (setup) => {
    const s = setup || O.st.setup;
    if (s.mode === 'menu') return ['비주문형 QR'];
    if (s.mode === 'pickup') return ['픽업 QR'];
    return s.take ? ['테이블 QR', '포장 QR'] : ['테이블 QR'];
  };
  const storeKind = (setup) => O.qrKinds(setup).find((k) => k !== '테이블 QR') || null;
  const opFormOf = (s) => (s.mode === 'menu' ? '비주문형' : s.mode === 'pickup' ? (s.take && !s.eat ? '포장하기' : '픽업') : '먹고가기');

  function lockLine(lock) {
    if (!lock) return '';
    const s = O.store();
    return html`<div class="o-line tone-warn">${ui.icon('lock', 16)}<span>${lock.reason} (지금 ${s.bizStatus}, 진행 중 주문 ${lock.n}건)</span>${s.bizStatus === '영업중' && s.installDate && s.serviceStatus !== '해지' ? ui.button({ label: '영업 잠시 멈추기', size: 'sm', action: 'o.biz', value: '일시중지' }) : ''}</div>`;
  }
  const radioCard = ({ name, value, checked, label, sub, disabled, tip, action }) => html`<label class="o-radio${checked ? ' is-on' : ''}${disabled ? ' is-disabled' : ''}"><input ${attrs({ type: 'radio', name, value, checked: !!checked, disabled: !!disabled, 'data-change': action })}><span class="o-radio-mark"></span><span class="o-radio-text"><b>${label}${tip ? ui.tip(tip) : ''}</b>${sub ? html`<span>${sub}</span>` : ''}</span></label>`;

  /* ---------- 주문 받는 방식 ---------- */
  const S = { d: null, err: {}, tab: null };
  const changed = () => JSON.stringify(S.d) !== JSON.stringify(O.st.setup);
  App.screens.orderSetup = {
    title: '주문 설정',
    onEnter() { S.d = JSON.parse(JSON.stringify(O.st.setup)); S.err = {}; S.tab = null; },
    render() {
      const d = S.d;
      const lock = O.flowLock();
      const off = !!lock;
      const c = contracted();
      const q1 = html`<div class="o-q"><h3>손님은 어디에서 주문하고 어떻게 받나요?</h3><div class="o-radios">${MODES.map((m) => radioCard({
        name: 'mode', value: m.value, checked: d.mode === m.value, label: m.label, sub: m.sub, action: 'os.mode',
        disabled: off, tip: null,
      }))}</div></div>`;
      const q2 = d.mode === 'menu' ? '' : html`<div class="o-q"><h3>먹고가기/포장 중 어떤 주문을 받나요?</h3><div class="check-row">
        ${ui.checkbox({ id: 'os-eat', checked: d.eat, label: '먹고가기', on: 'os.chk', disabled: off || d.mode === 'table' })}
        ${ui.checkbox({ id: 'os-take', checked: d.take, label: '포장하기', on: 'os.chk', disabled: off })}
        ${d.mode === 'table' ? ui.tip('자리에 앉아서 주문하면 먹고가기 주문이에요. 포장을 켜면 포장 QR을 함께 써요') : ''}
      </div>${S.err.kind ? ui.msg(S.err.kind) : ''}</div>`;
      const payRow = (key, title, opts) => html`<div class="o-pay"><span class="o-pay-label">${title}</span><div class="o-radios is-row">${opts.map((o) => radioCard({ name: key, value: o.value, checked: d[key] === o.value, label: o.label, disabled: off || o.disabled, tip: o.tip, action: 'os.pay' }))}</div>${key === 'payTake' && d.payTake === 'later' ? html`<span class="o-risk">${ui.icon('alert', 14)}미방문 위험</span>` : ''}</div>`;
      const q3 = d.mode === 'menu' ? '' : html`<div class="o-q"><h3>손님은 언제 결제하나요?</h3>
        ${d.eat ? payRow('payEat', '먹고가기', d.mode === 'pickup'
          ? [{ value: 'now', label: '주문할 때 결제', disabled: !c, tip: !c ? NO_CONTRACT : null }, { value: 'later', label: '나갈 때 계산', disabled: !laterOk(), tip: laterOk() ? null : NO_LATER }]
          : [{ value: 'now', label: '주문할 때 결제', disabled: !c, tip: !c ? NO_CONTRACT : null }, { value: 'later', label: '나갈 때 계산', disabled: !laterOk(), tip: laterOk() ? null : NO_LATER }]) : ''}
        ${d.take ? payRow('payTake', '포장하기', [{ value: 'now', label: '주문할 때 결제', disabled: !c, tip: !c ? NO_CONTRACT : null }, { value: 'later', label: '받아 갈 때 결제', disabled: !laterOk(), tip: laterOk() ? null : NO_LATER }]) : ''}
      </div>`;
      const cn = d.callNo;
      const needCall = d.mode === 'pickup' || (d.mode === 'table' && d.take);
      const q4 = !needCall ? '' : html`<div class="o-q"><h3>호출번호</h3>
        <div class="o-radios is-row">${radioCard({ name: 'cnType', value: 'phone4', checked: cn.type === 'phone4', label: '휴대폰번호 뒤 4자리', sub: '손님이 주문할 때 휴대폰번호를 꼭 넣고, 그 번호 뒤 4자리로 불러요', action: 'os.cnType', disabled: off })}${radioCard({ name: 'cnType', value: 'own', checked: cn.type === 'own', label: '매장이 정한 번호', sub: '주문 순서대로 매긴 번호로 부르고, 휴대폰번호를 받는지는 주문 시작 화면 설정을 따라요', action: 'os.cnType', disabled: off })}</div>
        ${cn.type === 'own' ? html`<div class="inline-fields o-gap">
          ${ui.field({ label: '시작 번호', forId: 'cn-start', control: ui.input({ id: 'cn-start', value: cn.start, w: 'xs', num: true, max: 4, on: 'os.cn', disabled: off, bad: !!S.err.cn }) })}
          ${ui.field({ label: '마지막 번호', forId: 'cn-end', control: ui.input({ id: 'cn-end', value: cn.end, w: 'xs', num: true, max: 4, on: 'os.cn', disabled: off, bad: !!S.err.cn }) })}
          ${ui.field({ label: '자릿수', forId: 'cn-digits', control: ui.select({ id: 'cn-digits', value: cn.digits, options: [2, 3, 4].map((n) => ({ value: n, label: n + '자리' })), w: 'xs', on: 'os.cnSel', disabled: off }) })}
          ${ui.field({ label: '처음으로 돌아가는 시각', forId: 'cn-reset', control: ui.input({ id: 'cn-reset', value: cn.reset, type: 'time', w: 's', on: 'os.cn', disabled: off }) })}
        </div>${S.err.cn ? ui.msg(S.err.cn) : html`<p class="o-help">${String(cn.start).padStart(cn.digits, '0')}번부터 차례로 부르고 ${String(cn.end).padStart(cn.digits, '0')}번 다음은 다시 ${String(cn.start).padStart(cn.digits, '0')}번이며, 매일 ${cn.reset}에 처음 번호로 돌아가요</p>`}` : ''}
      </div>`;

      /* 오른쪽 미리 보기: QR별 손님 화면, 주문 받는 곳 표시, 필요한 QR카드 수 */
      const kinds = O.qrKinds(d);
      const tab = kinds.includes(S.tab) ? S.tab : kinds[0];
      const tables = O.st.tables.length;
      const callTxt = cn.type === 'phone4' ? '5678' : String(cn.start).padStart(cn.digits, '0');
      const pv = {
        '테이블 QR': { head: '테이블 3', lines: [d.payEat === 'now' ? '주문할 때 결제해요' : '주문이 테이블에 쌓이고 나갈 때 카운터에서 계산해요', '주문한 음식은 직원이 테이블로 가져가요'], where: '테이블 3' },
        '포장 QR': { head: '포장하기', lines: [d.payTake === 'now' ? '주문할 때 결제해요' : '받아 갈 때 결제해요', '준비되면 호출번호로 불러요'], where: `포장 ${callTxt}` },
        '픽업 QR': { head: d.eat && d.take ? '먹고가기 / 포장하기 고르기' : d.take ? '포장하기' : '먹고가기', lines: [(d.take ? d.payTake : d.payEat) === 'now' ? '주문할 때 결제해요' : '받아 갈 때 결제해요', '준비되면 호출번호로 불러요'], where: `${d.eat && d.take ? '먹고가기 또는 포장 ' : d.take ? '포장 ' : ''}${callTxt}` },
        '비주문형 QR': { head: O.st.profile.displayName, lines: ['메뉴판만 보여 줘요'], where: '주문 없음' },
      }[tab];
      const cards = d.mode === 'table' ? (tables ? tables : 0) + (d.take ? 1 : 0) : 1;
      const preview = html`<section class="block o-sticky"><header class="block-head"><div class="panel-title"><h2>손님 화면 미리 보기</h2></div></header><div class="block-body">
        ${kinds.length > 1 ? ui.tabs(kinds.map((k) => ({ key: k, label: k, action: 'os.tab' })), tab) : html`<p class="sub-title">${tab}</p>`}
        ${custPhone(tab, pv, d)}
        ${ui.kv([{ label: '주문 받는 곳 표시', value: pv.where, num: true }, { label: '필요한 QR카드', value: d.mode === 'table' ? (tables ? `${cards}장 (테이블 ${tables}개${d.take ? ', 포장 1장' : ''})` : `테이블 수만큼${d.take ? ', 포장 1장' : ''}`) : '매장에 1장' }], 1)}
      </div></section>`;

      const isChanged = changed();
      return O.page({
        title: '주문 설정',
        tip: ['바꾼 설정은 저장한 뒤 들어오는 주문부터 적용해요', '영업중이 아니고 진행 중 주문이 없을 때 바꿀 수 있어요'],
        actions: html`${isChanged ? html`<span class="o-changed">바꾼 내용이 있어요</span>` : ''}${ui.button({ label: '취소', action: 'os.reset', disabled: !isChanged })}${ui.button({ label: '저장', variant: 'primary', action: 'os.save', disabled: !isChanged || off })}`,
        body: html`${O.orderTabs('orderSetup')}${lockLine(lock)}${O.prepayWait() ? html`<div class="o-line tone-warn">${ui.icon('alert', 16)}<span>${O.st.prepay ? '결제사 심사를 마치면 주문할 때 결제로 주문을 받을 수 있어요' : '통장 사본 및 대표자 신분증을 올리면 결제사 심사를 시작해요'}</span><span class="btn-group">${ui.button({ label: O.st.prepay ? '신청 내용 보기' : '서류 올리기', size: 'sm', href: '#/billing?tab=prepay' })}</span></div>` : ''}<div class="two-col o-setup"><div class="stack">${ui.panel({ title: '주문 방식', body: html`${q1}${q2}${q3}${q4}` })}</div>${preview}</div>`,
      });
    },
    actions: {
      'os.tab': (el, v) => { S.tab = v; App.render(); },
      'os.mode': async (el, v) => {
        const d = S.d;
        d.mode = v;
        if (v === 'table') { d.eat = true; }
        if (v === 'pickup') { if (contracted()) d.payEat = d.payEat || 'now'; if (contracted()) d.payTake = d.payTake || 'now'; if (!d.eat && !d.take) d.take = true; }
        if (v === 'menu') { d.eat = false; d.take = false; }
        if (v !== 'menu' && !d.eat && !d.take) d.eat = true;
        delete S.err.kind; App.dirty = changed(); App.render();
      },
      'os.chk': (el, v) => { S.d[el.id === 'os-eat' ? 'eat' : 'take'] = v; delete S.err.kind; App.dirty = changed(); App.render(); },
      'os.pay': async (el, v) => {
        const key = el.name;
        if (key === 'payEat' && v === 'later' && S.d.mode === 'pickup') {
          const ok = await App.modal({ title: '먹고가기를 나갈 때 계산으로 바꿀까요?', body: '주문하고 직접 받는 매장은 보통 주문할 때 바로 결제해요. 나갈 때 계산으로 바꾸면 손님이 계산하지 않고 나갔을 때 결제를 받지 못할 수 있어요', ok: '변경할게요', cancel: '다음에 할게요' });
          if (!ok) return App.render();
        }
        if (key === 'payTake' && v === 'later') {
          const ok = await App.modal({ title: '포장을 받아 갈 때 결제로 바꿀까요?', body: '포장은 보통 주문할 때 바로 결제해요. 받아 갈 때 결제로 바꾸면 손님이 오지 않았을 때 결제를 받지 못할 수 있어요', ok: '변경할게요', cancel: '다음에 할게요' });
          if (!ok) return App.render();
        }
        S.d[key] = v; App.dirty = changed(); App.render();
      },
      'os.cnType': (el, v) => { S.d.callNo.type = v; delete S.err.cn; App.dirty = changed(); App.render(); },
      'os.cn': (el, v) => { const k = { 'cn-start': 'start', 'cn-end': 'end', 'cn-reset': 'reset' }[el.id]; S.d.callNo[k] = k === 'reset' ? v : v.replace(/\D/g, '') === '' ? '' : Number(v.replace(/\D/g, '')); delete S.err.cn; App.dirty = changed(); App.render(); },
      'os.cnSel': (el, v) => { S.d.callNo.digits = Number(v); delete S.err.cn; App.dirty = changed(); App.render(); },
      'os.reset': () => { S.d = JSON.parse(JSON.stringify(O.st.setup)); S.err = {}; App.dirty = false; App.render(); },
      'os.save': async () => {
        const d = S.d;
        S.err = {};
        if (O.flowLock()) return App.render();
        if (d.mode === 'pickup' && !d.eat && !d.take) S.err.kind = '먹고가기/포장 중 하나 이상 골라 주세요';
        const cn = d.callNo;
        if (cn.type === 'own' && (d.mode === 'pickup' || d.take)) {
          if (cn.start === '' || cn.end === '') S.err.cn = '시작/마지막 번호를 넣어 주세요';
          else if (cn.end < cn.start) S.err.cn = '마지막 번호를 시작 번호보다 크게 넣어 주세요';
          else if (String(cn.end).length > cn.digits) S.err.cn = `마지막 번호가 ${cn.digits}자리를 넘어요`;
        }
        if (Object.keys(S.err).length) return App.render();
        const prev = O.st.setup;
        if (prev.mode !== d.mode) {
          const ok = await App.modal({ title: '손님 주문 방식을 바꿀까요?', body: `붙여 둔 QR카드는 '${MODES.find((m) => m.value === d.mode).label}' 방식으로 동작해요`, ok: '바꾸기', cancel: '닫기' });
          if (!ok) return;
        }
        if (O.flowLock()) { App.toast('그사이 주문이 들어와 저장하지 못했고 아무것도 바뀌지 않았어요', 'bad'); return App.render(); }
        O.st.setup = JSON.parse(JSON.stringify(d)); O.save();
        const sk = storeKind(d);
        D.qrs.filter((q) => q.store === O.code && q.target === '매장').forEach((q) => { if (sk) O.qr(q.code, { kind: sk }); });
        if (opFormOf(d) !== O.store().opForm) O.set({ opForm: opFormOf(d) });
        O.log('상태 변경', `사장님이 주문 받는 방식을 바꿨어요 (${MODES.find((m) => m.value === d.mode).label}${d.eat ? ', 먹고가기' : ''}${d.take ? ', 포장' : ''})`);
        App.dirty = false; App.toast('저장했고 지금부터 들어오는 주문에 적용해요'); App.render();
      },
    },
  };

  /* ---------- 주문 처리 단계 (QR-75 확정 기준, 2026-12-18): 관리자사이트와 같은 값을 공유한다
     단계 사용 여부와 호출 횟수는 보기만(회색 잠금), 수락 및 준비완료 처리 방식, 호출 알림톡, 함께 호출은 사장님이 바꾼다
     모든 항목은 매장이 일시중지이고 끝나지 않은 당일 주문이 0건일 때만 저장한다 ---------- */
  const F = { d: null, tab: '먹고가기' };
  /* 기존 매장 이전: 매장 설정의 자동 준비완료를 쓰던 매장은 준비완료 자동(같은 시간)으로 옮긴다 */
  const savedFlow = () => {
    const f = App.flowOf(O.store(), O.st.flow);
    const old = O.st.settings || {};
    if (old.autoDone && !(O.store().orderFlow && O.store().orderFlow.readyMode)) { f.readyMode = 'auto'; f.readyMin = +(old.autoDoneMin || 20); }
    return f;
  };
  const fchanged = () => !App.flowSame(F.d, savedFlow());
  function flowSteps(d, type) {
    const k = type === '먹고가기' ? 'eat' : 'take';
    const setup = O.st.setup;
    const pickupLike = type === '포장하기' || setup.mode === 'pickup';
    const callOn = d[k].talk;
    const withReady = App.flowWithReadyOn(d, k);
    const rows = App.flowStepList(d).map((n) => {
      let btn = '';
      let talk = '';
      if (n === '주문') { btn = '손님이 주문'; talk = pickupLike ? '주문 완료 (호출번호, 영수증 보기 버튼)' : ''; }
      if (n === '수락') { btn = d.accept === 'manual' ? '직원이 수락 누름' : '자동 수락'; talk = d.accept === 'manual' ? '주문 접수' : pickupLike ? '주문 완료 알림톡에 합쳐요' : ''; }
      if (n === '준비완료') { btn = d.readyMode === 'auto' ? `수락하고 ${d.readyMin == null ? '-' : d.readyMin}분 뒤 자동` : '직원이 준비완료 누름'; talk = withReady ? '호출 (호출번호, 받는 곳)' : ''; }
      if (n === '전달완료') { btn = '직원이 전달완료 누름'; talk = ''; }
      return { n, btn, talk };
    });
    /* 호출은 단계가 아니라 별도 동작이다. 준비완료를 쓰면 준비완료 다음(구성 1 포함), 쓰지 않으면 수락(준비중) 다음에 둔다 */
    if (callOn) {
      const at = rows.findIndex((x) => x.n === (d.ready ? '준비완료' : '수락')) + 1;
      rows.splice(at, 0, { n: withReady ? '재호출' : '호출', btn: `직원이 ${withReady ? '재호출' : '호출'} 누름 (한 주문에 ${d.callMax}번까지, 카드에 호출 n/${d.callMax} 표시)`, talk: '호출과 같은 문구' });
    }
    return rows;
  }
  /* 받지 못한 주문 자동취소 시간(비연동 15분, POS 연동 1분)은 운영 기준이라 사장님에게 보이지 않는다. 마스터로 들어오면 '관리자만'으로 보인다 */
  App.screens.flow = {
    title: '주문 설정',
    menu: 'orderSetup',
    onEnter() { F.d = savedFlow(); },
    render() {
      const d = F.d;
      const s = O.store();
      const fixed = App.flowFixed(s);
      const setup = O.st.setup;
      const lock = O.stepLock();
      const types = setup.mode === 'menu' ? [] : [setup.eat ? '먹고가기' : null, setup.take ? '포장하기' : null].filter(Boolean);
      const tab = types.includes(F.tab) ? F.tab : types[0];
      const left = ui.panel({
        title: '설정', tip: ['주문과 수락은 항상 써요', '단계 이름은 바꿀 수 없어요'],
        body: setup.mode === 'menu' ? ui.empty({ text: '메뉴만 보여 주는 매장은 주문을 받지 않아요', action: ui.button({ label: '주문 방식 보기', href: '#/store/order' }) })
          : fixed ? html`<div class="o-q"><h3>단계</h3><p class="o-en-kinds">지금 쓰는 주문 흐름 그대로</p></div>`
          : html`${App.flowEditor({ d, off: !!lock, why: lock ? lock.reason : '', canSteps: O.master(), canCallMax: O.master(), types, errors: F.errors || {}, ownerTips: !O.master() })}${O.master() ? html`<div class="form-grid is-single">${ui.formRow({ label: '받지 못한 주문 자동취소', control: html`<span class="muted tnum">${s.pos === '사용' ? '1분' : '15분'}</span>${O.adminTag()}` })}</div>` : ''}`,
      });
      const right = !types.length || fixed ? '' : html`<section class="block o-sticky"><header class="block-head"><div class="panel-title"><h2>미리 보기</h2></div></header><div class="block-body">
        ${types.length > 1 ? ui.tabs(types.map((t) => ({ key: t, label: t, action: 'fl.tab' })), tab) : html`<p class="sub-title">${tab}</p>`}
        <div class="o-flow">${flowSteps(d, tab).map((x, i) => html`<div class="o-flow-row"><span class="o-flow-no tnum">${i + 1}</span><div><b>${x.n}</b><span>${x.btn}</span></div><div class="o-flow-talk">${x.talk ? html`${ui.badge('알림톡', 'brand')}<span>${x.talk}</span>` : html`<span class="muted">알림톡 없음</span>`}</div></div>`)}</div>
        ${flowSteps(d, tab).some((x) => x.talk) ? html`<p class="o-help">알림톡이 나가면 손님 주문 화면에서 휴대폰번호가 필수예요</p>` : ''}
      </div></section>`;
      const isChanged = !fixed && setup.mode !== 'menu' && fchanged();
      const line = fixed
        ? html`<div class="o-line">${ui.icon('lock', 16)}<span>${fixed === 'POS 연동' ? 'POS 연동 매장은' : '나중에 결제 매장은'} 지금 쓰는 주문 흐름을 그대로 써요</span></div>`
        : setup.mode === 'menu' ? '' : lock ? html`<div class="o-line">${ui.icon('lock', 16)}<span>${lock.reason}</span></div>` : '';
      return O.page({
        title: '주문 설정',
        tip: ['주문접수앱에서 직원이 누르는 버튼과 손님 알림톡이 이 설정대로 바뀌어요', '영업을 일시중지하고 끝나지 않은 주문이 없을 때 바꿀 수 있어요'],
        actions: fixed || setup.mode === 'menu' ? '' : html`${isChanged ? html`<span class="o-changed">바꾼 내용이 있어요</span>` : ''}${ui.button({ label: '취소', action: 'fl.reset', disabled: !isChanged })}${ui.button({ label: '저장', variant: 'primary', action: 'fl.save', disabled: !isChanged || !!lock })}`,
        body: html`${O.orderTabs('flow')}${line}<div class="two-col o-setup">${left}${right}</div>`,
      });
    },
    actions: {
      'fl.tab': (el, v) => { F.tab = v; App.render(); },
      ...App.flowActions(() => F.d, (quiet) => { App.dirty = fchanged(); App.leaveSave = App.dirty ? () => App.screens.flow.save() : null; if (!quiet) App.render(); }),
      'fl.reset': () => { F.d = savedFlow(); F.errors = {}; App.dirty = false; App.leaveSave = null; App.render(); },
      'fl.save': () => { App.screens.flow.save(); },
    },
    /* 저장: 사장님은 단계 사용 여부와 호출 횟수를 바꾸지 못해 저장된 값을 그대로 둔다. 마스터는 모두 바꾼다 */
    save() {
      if (App.flowFixed(O.store()) || O.stepLock()) { App.render(); return false; }
      const cur = savedFlow();
      const next = App.flowOf(null, O.master() ? { ...F.d } : { ...F.d, ready: cur.ready, deliver: cur.deliver, callMax: cur.callMax });
      const errs = App.flowErrors(next);
      if (Object.keys(errs).length) { F.errors = errs; App.render(); App.shake(); return false; }
      O.st.flow = next; O.save();
      O.set({ orderFlow: next });
      O.log('수정', `주문 처리 단계를 바꿨어요 (${App.flowModeText(next)})`);
      F.d = savedFlow(); F.errors = {};
      App.dirty = false; App.leaveSave = null; App.toast('저장했고 새 주문부터 적용해요'); App.render();
      return true;
    },
  };

  /* ---------- 직원 호출: 그 외 설정이라 언제든 바꾼다 ---------- */
  const C = { item: '' };
  App.screens.staffCall = {
    title: '직원 호출',
    render() {
      const c = O.st.staffCall;
      const row = (k, label) => html`<div class="o-toggle-row"><span>${label}</span>${ui.toggle({ checked: c[k], action: 'sc.t', value: k, label, disabled: k !== 'on' && !c.on })}</div>`;
      return O.page({
        title: '직원 호출',
        tip: O.st.setup.mode === 'pickup' ? '주문하고 직접 받는 매장의 직원 호출은 준비 중이에요' : '손님 주문 화면에 직원 호출 버튼이 보여요',
        body: html`<div class="two-col o-even">${ui.panel({ title: '호출 설정', body: html`${row('on', '직원 호출 기능 사용하기')}${row('voice', '호출하면 소리로 알리기')}${row('print', '호출하면 주문서 출력하기')}` })}
          ${ui.panel({ title: '호출 항목', body: html`<div class="o-tags">${c.items.map((x, i) => html`<span class="o-tag">${x}<button type="button" data-action="sc.del" data-value="${i}" aria-label="${x} 삭제">${ui.icon('close', 12)}</button></span>`)}</div>
            <div class="o-inline">${ui.input({ id: 'sc-item', value: C.item, w: 'm', max: 10, on: 'sc.item', enter: 'sc.add', label: '호출 항목', disabled: !c.on || c.items.length >= 8 })}${ui.button({ label: '항목 추가', icon: 'plus', size: 'sm', action: 'sc.add', disabled: !c.on || !C.item.trim() || c.items.length >= 8 })}</div>${c.items.length >= 8 ? html`<p class="o-help">호출 항목은 8개까지 둘 수 있어요</p>` : ''}` })}</div>`,
      });
    },
    actions: {
      'sc.t': (el, k) => { O.st.staffCall[k] = !O.st.staffCall[k]; O.save(); App.render(); },
      'sc.item': (el, v) => { C.item = v; App.render(); },
      'sc.add': () => { const v = C.item.trim(); const c = O.st.staffCall; if (!v || c.items.includes(v) || c.items.length >= 8) return; c.items.push(v); O.save(); C.item = ''; App.render(); },
      'sc.del': (el, i) => { O.st.staffCall.items.splice(Number(i), 1); O.save(); App.render(); },
    },
  };

  /* ---------- 매장 설정: 레거시 매장 설정 항목을 사장님사이트 한 곳에 모은다.
     수락 방식은 주문 처리 단계, 호출번호는 주문 설정 한 곳에서만 정한다 (2026-12-16 A23)
     운영팀은 관리자사이트 '사장님사이트 보기'로 같은 화면을 열어 대신 고친다. 값은 하나라 양쪽이 같은 값을 본다 ---------- */
  const SET_DEF = { sound: '기본', soundRepeat: true, autoPrint: true, receipt: false, copies: '1', multiLang: true, review: true, webPush: false, distance: '제한 없음', locCheck: false, guest: false, enSms: false, talkType: '일반', fReq: true, fCoupon: true, fVisit: false, fPhone: false };
  const SET_LABEL = { sound: '주문 알림음', soundRepeat: '알림음 반복', autoPrint: '주문서 출력', receipt: '영수증 출력', copies: '주문서 출력 매수', multiLang: '외국어 메뉴판', review: '리뷰 받기', webPush: '웹 알림', distance: '주문 받는 거리', locCheck: '손님 위치 확인', guest: '회원 가입 없이 주문하기', enSms: '영문 문자', talkType: '알림톡 유형', fReq: '요청사항 칸', fCoupon: '쿠폰 쓰기', fVisit: '방문 인원 칸', fPhone: '휴대폰 번호 칸' };
  App.SET_DEF = SET_DEF; App.SET_LABEL = SET_LABEL;
  const setOf = () => { const b = App.brand(O.store().brandId); return { ...SET_DEF, ...((b && b.settings) || {}), ...(O.st.settings || {}) }; };
  const show = (v) => (v === true ? '켬' : v === false ? '끔' : v);
  const setSave = (k, v) => {
    const before = setOf()[k];
    O.st.settings = { ...(O.st.settings || {}), [k]: v };
    O.save();
    App.syncPatch(O.code, (p) => { p.logs.push({ id: `SL-${O.code}-${Date.now()}`, kind: '수정', at: App.nowStamp(), text: `매장 설정 ${App.josa(SET_LABEL[k], "을", "를")} ${show(before)}에서 ${App.ro(String(show(v)))} 바꿨어요`, by: O.via === 'admin' ? '운영팀' : '사장님' }); });
    App.render();
  };
  App.screens.storeSettings = {
    title: '매장 설정',
    render() {
      const c = setOf();
      const ops = O.via === 'admin';
      const s = O.store();
      /* 기업과 브랜드가 막아 둔 항목: 회색으로 보이고 막은 곳을 알린다. 운영팀 대신 수정도 같은 제한을 따른다 (기준서 설정 변경 제한) */
      const locks = s.locks || {};
      const lockTxt = (k) => (locks[k] ? html`<small class="o-lock">${ui.icon('lock', 12)}${locks[k].by}에서 정한 값이에요</small>` : '');
      const name = (k, label) => html`<span class="o-toggle-name${locks[k] ? ' is-locked' : ''}">${label}${lockTxt(k)}</span>`;
      const tg = (k, label, opt = {}) => html`<div class="o-toggle-row">${name(k, label)}${ui.toggle({ checked: c[k], action: 'ss.t', value: k, label, disabled: opt.dis || !!locks[k] })}</div>`;
      const sl = (k, label, options, opt = {}) => html`<div class="o-toggle-row">${name(k, label)}${ui.select({ id: 'ss-' + k, value: c[k], w: 's', on: 'ss.v', options, label, disabled: opt.dis || !!locks[k] })}</div>`;
      const lockBy = [...new Set(Object.values(locks).map((l) => l.by))];
      const lockLine = lockBy.length ? html`<div class="o-line">${ui.icon('lock', 16)}<span>${lockBy.join(', ')}에서 정한 설정 ${Object.keys(locks).length}개는 바꿀 수 없으니, 바꾸려면 ${lockBy.join(', ')}에 문의해 주세요</span></div>` : '';
      /* 사장님이 바꿀 수 없는 값은 켜고 끄는 칸 대신 적용 중인 값으로만 보여 준다 (2026-12-14). 관리자사이트에서 열면 바꿀 수 있다 */
      const onOff = (v) => (v ? '사용' : '사용 안 함');
      const formItems = [['fReq', '요청사항'], ['fCoupon', '쿠폰'], ['fVisit', '방문 인원'], ['fPhone', '휴대폰 번호']].filter(([k]) => c[k]).map(([, l]) => l);
      const fixedPanel = ops
        ? html`${ui.panel({ title: '주문 범위 및 알림', body: html`${sl('distance', '주문 받는 거리', ['제한 없음', '100m', '300m', '500m', '1km'])}${tg('locCheck', '주문할 때 손님 위치 확인')}${tg('enSms', '외국어 손님에게 영문 문자 보내기')}${sl('talkType', '알림톡 유형', ['일반', '야외형', '체험형'])}` })}
            ${ui.panel({ title: '손님 주문서 항목', body: html`${tg('fReq', '요청사항 칸')}${tg('fCoupon', '쿠폰 사용 칸')}${tg('fVisit', '방문 인원 칸')}${tg('fPhone', '휴대폰 번호 칸')}` })}`
        : ui.panel({
          title: '적용 중인 값',
          tip: '바꾸려면 고객센터로 문의할 수 있어요',
          body: ui.kv([
            { label: '결제 대행사', value: s.pgKeys ? App.pgSummary(s.pgKeys) : '주문할 때 결제 신청 전' },
            { label: '주문 받는 거리', value: c.distance },
            { label: '손님 위치 확인', value: onOff(c.locCheck) },
            { label: '외국어 손님 영문 문자', value: onOff(c.enSms) },
            { label: '알림톡 세트', value: `${App.talkSetOf(s).name} (${App.talkSetOf(s).channel})` },
            { label: '손님 주문서 항목', value: formItems.length ? formItems.join(', ') : '없음' },
          ], 1),
        });
      return O.page({
        title: '매장 설정',
        tip: '바꾼 값은 주문접수앱 및 손님 주문 화면에 바로 적용해요',
        body: html`${lockLine}<div class="two-col o-even"><div class="stack">
          ${ui.panel({ title: '주문 접수', body: html`${sl('sound', '주문 알림음', ['기본', '짧게', '길게', '끄기'])}${tg('soundRepeat', '수락할 때까지 알림음 반복하기', { dis: c.sound === '끄기' })}` })}
          ${ui.panel({ title: '출력', body: html`${tg('autoPrint', '주문이 들어오면 주문서 출력하기')}${tg('receipt', '결제하면 영수증 출력하기')}${sl('copies', '주문서 출력 매수', ['1', '2', '3'].map((v) => ({ value: v, label: v + '장' })))}` })}
        </div><div class="stack">
          ${ui.panel({ title: '손님 주문 화면', body: html`${tg('multiLang', '외국어 메뉴판 보여 주기')}${tg('review', '주문 후 리뷰 받기')}${tg('webPush', '주문 상태를 웹 알림으로 보내기')}` })}
          ${fixedPanel}
        </div></div>`,
      });
    },
    actions: {
      'ss.t': (el, k) => { if ((O.store().locks || {})[k]) return; setSave(k, !setOf()[k]); },
      'ss.v': (el, v) => setSave(el.id.slice(3), v),
    },
  };

  /* ---------- 테이블 및 QR: 테이블 생성과 배치는 주문접수프로그램에서만. 여기서는 조회와 QR카드 연결만 (기준서 매장 설정) ---------- */
  const Q = { tab: 'link', qty: 9 };
  const myQrs = () => D.qrs.filter((q) => q.store === O.code);
  const unpaid = (target) => O.orders.some((o) => o.where === target && o.status === '계산 전');
  async function connect(target, kind, replace) {
    const free = myQrs().filter((q) => q.status === '배정만 됨');
    if (!free.length) { App.toast('연결할 QR카드가 더 필요하니 추가 제작을 신청할 수 있어요', 'info'); return; }
    let pickVal = free[0].code;
    const content = html`<div class="field"><div class="field-label"><label for="qc-pick">연결할 QR카드</label></div>${ui.select({ id: 'qc-pick', value: pickVal, options: free.map((q) => q.code), w: 'l' })}</div><p class="o-help">휴대폰으로 사장님사이트에 들어오면 카드를 카메라로 찍어 바로 연결할 수 있어요</p>`;
    const code = await App.modal({ title: replace ? `${target} QR카드를 바꿀까요?` : `${target}에 QR카드를 연결할까요?`, body: replace ? '지금 카드는 연결이 풀리고 새 카드를 찍으면 이 자리 주문 화면이 열려요' : null, content: content.s, ok: replace ? '바꾸기' : '연결하기', cancel: '닫기', onOk: (root) => root.querySelector('#qc-pick').value });
    if (!code) return;
    if (replace) O.qr(replace, { status: '배정만 됨', target: null, kind: null });
    O.qr(code, { status: '연결됨', target, kind });
    O.log('상태 변경', `사장님이 ${target}에 QR카드 ${App.josa(code, '을', '를')} ${replace ? '바꿔 ' : ''}연결했어요`);
    App.toast(`${target}에 ${App.josa(code, '을', '를')} 연결했어요`); App.render();
  }
  App.screens.qr = {
    title: '테이블 및 QR',
    render() {
      const s = O.store();
      const st = O.st;
      const kinds = O.qrKinds();
      const cards = myQrs();
      const linked = (t) => cards.find((q) => q.target === t && q.status === '연결됨');
      const rows = [];
      if (kinds.includes('테이블 QR')) st.tables.filter((t) => t.on !== false).forEach((t) => rows.push({ id: t.id, target: t.name, area: t.area, kind: '테이블 QR' }));
      const sk = kinds.find((k) => k !== '테이블 QR');
      if (sk) rows.push({ id: 'store', target: '매장', area: '-', kind: sk });
      const linkTable = ui.table({
        label: '테이블 및 QR 연결',
        columns: [
          { key: 'target', label: '연결할 자리', width: 160 },
          { key: 'area', label: '구역', width: 96 },
          { key: 'kind', label: 'QR', width: 120 },
          { key: 'card', label: '연결한 카드', width: 140, tnum: true, render: (r) => (linked(r.target) || {}).code || '-' },
          { key: 'st', label: '상태', width: 112, render: (r) => ui.badge(linked(r.target) ? '연결됨' : '연결 전', linked(r.target) ? 'ok' : 'neutral') },
          { key: 'act', label: '', width: 200, render: (r) => { const q = linked(r.target); const busy = unpaid(r.target); return q ? html`<div class="btn-group">${ui.button({ label: '바꾸기', size: 'sm', action: 'qc.swap', value: r.target, disabled: busy, title: busy ? '계산 전 주문이 있어 바꿀 수 없어요' : null })}${ui.button({ label: '연결 풀기', size: 'sm', variant: 'ghost', action: 'qc.off', value: r.target, disabled: busy, title: busy ? '계산 전 주문이 있어 풀 수 없어요' : null })}</div>` : ui.button({ label: '연결하기', size: 'sm', variant: 'primary', action: 'qc.on', value: r.target }); } },
        ],
        rows,
        empty: ui.empty({ text: kinds.includes('테이블 QR') ? '주문접수프로그램에서 테이블을 만들면 여기에 보여요' : '연결할 자리가 없어요' }),
      });
      const cardTable = ui.table({
        label: '받은 QR카드',
        columns: [
          { key: 'code', label: 'QR카드 코드', width: 140, tnum: true },
          { key: 'status', label: '상태', width: 112, render: (q) => ui.badge(q.status === '배정만 됨' ? '연결 전' : q.status, q.status === '연결됨' ? 'ok' : 'neutral') },
          { key: 'target', label: '연결한 자리', width: 140, render: (q) => q.target || '-' },
          { key: 'kind', label: 'QR', width: 120, render: (q) => q.kind || '-' },
          { key: 'assignedAt', label: '받은 날', width: 112, tnum: true, render: (q) => fmt.date(q.assignedAt) },
        ],
        rows: cards,
        empty: ui.empty({ text: 'QR카드를 받으면 여기에 보여요' }),
      });
      const dls = D.deliveries.filter((d) => d.store === s.code);
      const shipTable = ui.table({
        label: '배송',
        columns: [
          { key: 'shipDate', label: '보낸 날', width: 112, tnum: true, render: (d) => fmt.date(d.shipDate) },
          { key: 'status', label: '상태', width: 112, render: (d) => ui.badge(d.status) },
          { key: 'courier', label: '택배사', width: 120 },
          { key: 'invoice', label: '송장번호', width: 160, tnum: true },
          { key: 'address', label: '받는 주소', width: 280, grow: true },
        ],
        rows: dls,
        empty: ui.empty({ text: 'QR카드를 보내 드리면 배송 상태가 여기에 보여요' }),
      });
      const usedFree = Math.min(18, cards.length);
      const amount = Q.qty * 2000;
      const req = html`<div class="plan-form"><div class="plan-form-head"><h3>QR카드 추가 제작 신청</h3>${ui.button({ label: '신청하기', variant: 'primary', action: 'qr.req', disabled: !s.installDate || !App.extraCard(s) })}</div>
        <div class="inline-fields">${ui.field({ label: '장수', forId: 'qr-qty', control: ui.select({ id: 'qr-qty', value: Q.qty, options: [9, 18, 27, 36].map((n) => ({ value: n, label: n + '장' })), w: 's', on: 'qr.qty' }) })}${ui.field({ label: '금액', control: html`<b class="o-amount tnum">${fmt.won(amount)}</b>` })}</div>
        <p class="o-help">처음 18장은 무료이고(지금 ${usedFree}장 받음), 추가는 9장 단위로 장당 2,000원이에요</p><p class="o-help">신청을 확인하면 등록한 카드로 결제되지만 확인 전에는 취소할 수 있어요</p>${s.installDate ? '' : html`<p class="o-help">설치를 마친 뒤 신청할 수 있어요</p>`}${s.installDate && !App.extraCard(s) ? html`<div class="o-line">${ui.icon('alert', 16)}<span>${O.corp(s) ? 'QR카드 추가 제작 비용은 매장에서 내니, 결제 카드를 등록하시면 신청할 수 있어요' : '결제 카드를 등록하시면 신청할 수 있어요'}</span>${ui.button({ label: '카드 등록', size: 'sm', href: '#/billing' })}</div>` : ''}</div>`;
      const reqTable = ui.table({
        label: '추가 제작 신청',
        columns: [
          { key: 'at', label: '신청일', width: 112, tnum: true, render: (x) => fmt.date(x.at) },
          { key: 'qty', label: '장수', width: 80, num: true, render: (x) => x.qty + '장' },
          { key: 'amount', label: '금액', width: 112, num: true, render: (x) => fmt.won(x.amount) },
          { key: 'status', label: '상태', width: 112, render: (x) => ui.badge(x.status, x.status === '신청 취소' ? 'neutral' : x.status === '승인' ? 'ok' : x.status === '반려' ? 'bad' : 'warn') },
          /* 승인 전(결제 전)은 사장님이 직접 취소한다. 승인 뒤 제작 전은 운영팀이 결제를 취소한다 (2026-12-15 결정) */
          { key: 'act', label: '', width: 112, render: (x) => (x.status === '승인 대기' ? ui.button({ label: '신청 취소', size: 'sm', variant: 'ghost', action: 'qr.cancel', value: st.qrReq.indexOf(x) }) : '') },
        ],
        rows: st.qrReq,
        empty: ui.empty({ text: '추가 제작을 신청하면 진행 상황이 여기에 보여요' }),
      });
      const linkedN = rows.filter((r) => linked(r.target)).length;
      const usedN = cards.filter((q) => q.status === '연결됨').length;
      const hero = O.hero({
        lead: 'QR 연결',
        big: !rows.length ? '연결할 자리를 기다려요' : linkedN === rows.length ? (rows.length > 1 ? `${rows.length}곳 모두 연결했어요` : '연결을 마쳤어요') : `${rows.length - linkedN}곳이 연결을 기다려요`,
        sub: cards.length ? `받은 QR카드 ${cards.length}장 중 ${usedN}장을 연결했어요` : 'QR카드를 받으면 여기서 연결할 수 있어요',
      });
      const TABS = [['link', '테이블 및 QR 연결'], ['cards', `받은 QR카드 ${cards.length}`], ['ship', '배송'], ['more', '추가 제작']];
      const body = { link: linkTable, cards: cardTable, ship: shipTable, more: html`${req}${reqTable}` }[Q.tab];
      return O.page({
        title: '테이블 및 QR',
        tip: ['테이블은 주문접수프로그램에서 만들어요', `지금 주문 방식에 맞는 QR만 보여요 (${kinds.join(', ')})`],
        body: html`${hero}${ui.tabs(TABS.map(([k, l]) => ({ key: k, label: l, action: 'qr.tab' })), Q.tab)}<div class="table-card"><div class="table-scroll">${body}</div></div>`,
      });
    },
    actions: {
      'qr.tab': (el, v) => { Q.tab = v; App.render(); },
      'qc.on': (el, target) => connect(target, target === '매장' ? O.qrKinds().find((k) => k !== '테이블 QR') : '테이블 QR', null),
      'qc.swap': (el, target) => { const q = myQrs().find((x) => x.target === target && x.status === '연결됨'); connect(target, q.kind, q.code); },
      'qc.off': async (el, target) => {
        const q = myQrs().find((x) => x.target === target && x.status === '연결됨');
        const ok = await App.modal({ title: `${target} QR카드 연결을 풀까요?`, body: `${App.josa(q.code, '을', '를')} 찍어도 ${target} 주문 화면이 열리지 않아요`, ok: '연결 풀기', cancel: '닫기' });
        if (!ok) return;
        O.qr(q.code, { status: '배정만 됨', target: null, kind: null });
        O.log('상태 변경', `사장님이 ${target} QR카드 ${q.code} 연결을 풀었어요`);
        App.toast('연결을 풀었어요'); App.render();
      },
      'qr.qty': (el, v) => { Q.qty = Number(v); App.render(); },
      'qr.req': async () => {
        const ok = await App.modal({ title: `QR카드 ${Q.qty}장을 신청할까요?`, body: `신청을 확인하면 ${App.ro(App.extraCard(O.store()))} ${fmt.won(Q.qty * 2000)}을 결제하고 만들어 보내 드려요`, ok: '신청하기', cancel: '닫기' });
        if (!ok) return;
        O.st.qrReq.unshift({ at: App.TODAY, qty: Q.qty, amount: Q.qty * 2000, status: '승인 대기' }); O.save();
        O.log('상태 변경', `사장님이 QR카드 ${Q.qty}장 추가 제작을 신청했어요`);
        App.toast('추가 제작을 신청했어요'); App.render();
      },
      'qr.cancel': async (el) => {
        const x = O.st.qrReq[Number(el.dataset.value)];
        if (!x || x.status !== '승인 대기') { App.toast('이미 확인한 신청이라 취소할 수 없어요'); return App.render(); }
        const ok = await App.modal({ title: `QR카드 ${x.qty}장 신청을 취소할까요?`, body: '아직 결제하지 않은 신청이라 바로 취소돼요', ok: '신청 취소', cancel: '닫기' });
        if (!ok) return;
        x.status = '신청 취소'; O.save();
        O.log('상태 변경', `사장님이 QR카드 ${x.qty}장 추가 제작 신청을 취소했어요`);
        App.toast('신청을 취소했어요'); App.render();
      },
    },
  };
})();

/* 손님 결제수단: 손님 결제 화면에 보일 결제수단 10가지를 매장마다 켜고 끈다. 마스터에게만 보이는 메뉴다 (2026-12-18 매장 설정 한 곳 결정)
   받는 PG사가 없는 결제수단은 켤 수 없다. PG 연결은 관리자사이트 매장 상세 '결제 연동 및 수수료'에서 한다 */
(function () {
  const { html, ui } = App;
  const O = App.owner;
  App.screens.payMethods = {
    title: '손님 결제수단',
    render() {
      if (!O.master()) return App.screens.notFound.render();
      const s = O.store();
      const st = App.checkoutStates(s);
      const avail = st.filter((x) => !x.why);
      const n = st.filter((x) => x.on).length;
      const allOn = avail.length > 0 && avail.every((x) => x.on);
      const tile = ({ m, why, on }) => html`<label class="cm-item${why ? ' is-off' : ''}">
        ${ui.toggle({ id: 'cm-' + m.key, checked: on, action: 'pm.t', value: m.key, disabled: !!why, label: `${m.name} 사용` })}
        <span class="cm-text"><b>${m.name}</b><span class="sub">${why || m.group}</span></span>
      </label>`;
      return O.page({
        title: '손님 결제수단',
        badges: O.adminTag(),
        tip: ['손님 결제 화면의 결제수단을 매장마다 켜고 꺼요', '받는 PG사가 없는 결제수단은 켤 수 없어요'],
        body: ui.panel({
          title: '결제수단',
          actions: html`<span class="sub">${n}개 사용 중</span>${ui.button({ label: allOn ? '전체 끄기' : '전체 켜기', action: 'pm.all', value: allOn ? 'off' : 'on', size: 'sm', disabled: !avail.length, why: !avail.length ? '켤 수 있는 결제수단이 없어요' : null })}`,
          body: html`<div class="cm-grid">${st.map(tile)}</div>`,
        }),
      });
    },
    actions: {
      'pm.t': (el, key) => {
        const s = O.store();
        const cur = App.checkoutStates(s).find((x) => x.m.key === key);
        const on = !cur.on;
        O.set(App.checkoutApply(s, [key], on));
        O.log('결제 설정', `손님 결제수단 ${App.josa(cur.m.name, '을', '를')} ${on ? '켰어요' : '껐어요'}`);
        App.toast(`${App.josa(cur.m.name, '을', '를')} ${on ? '켰어요' : '껐어요'}`); App.render();
      },
      'pm.all': (el, v) => {
        const s = O.store();
        const on = v === 'on';
        const ids = App.checkoutStates(s).filter((x) => !x.why).map((x) => x.m.key);
        O.set(App.checkoutApply(s, ids, on));
        O.log('결제 설정', `손님 결제수단 ${ids.length}개를 모두 ${on ? '켰어요' : '껐어요'}`);
        App.toast(`결제수단 ${ids.length}개를 모두 ${on ? '켰어요' : '껐어요'}`); App.render();
      },
    },
  };
})();
