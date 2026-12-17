/* 16. 정산 달력 / 17. 정산 내역 / 18. 주문 에러 로그 (2026-12-08, 기존 시스템관리자 화면을 옮김)
   정산 달력은 정산일마다 PG사에서 들어올 돈(입금 예정)과 매장에 내줄 돈(출금 예정)을 보여 준다.
   금액을 누르면 그날 정산 내역으로 간다.
   공휴일은 시스템이 자동으로 반영한다. 달력에서는 임시 공휴일 추가만 한다 (2026-12-17 결정) */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;
  const nameOf = (code) => (App.storeBy(code) || {}).name || code;
  /* 통합결제 줄은 결제 받는 곳 이름으로 부른다 (2026-12-15 결정 88) */
  const payeeName = (x) => { const g = App.group(x.group); const u = g && App.payeeOf(g); return u ? u.name : ''; };
  const rowName = (x) => (x.store ? nameOf(x.store) : `${payeeName(x)} (${App.group(x.group).name} 통합결제)`);
  const sum = (rows, f) => rows.reduce((t, x) => t + f(x), 0);
  const WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  /* ---------- 16. 정산 달력 ---------- */
  const C = { ym: App.TODAY.slice(0, 7), inOn: true, outOn: true, errors: {} };
  const shiftMonth = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

  function calendar() {
    const [y, m] = C.ym.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const start = App.addDays(C.ym + '-01', -first.getDay());
    const weeks = Math.ceil((first.getDay() + new Date(y, m, 0).getDate()) / 7);
    const cells = [];
    for (let i = 0; i < weeks * 7; i++) {
      const d = App.addDays(start, i);
      const rows = D.settlements.filter((x) => x.settleOn === d);
      const inAmt = sum(rows, (x) => x.pg.deposit);
      const outAmt = sum(rows, (x) => x.store_.payout);
      const w = i % 7;
      const hol = App.holidayName(d);
      const href = `#/settlements?settleOn=${d}`;
      cells.push(html`<div class="cal-cell${d.slice(0, 7) !== C.ym ? ' is-out' : ''}${d === App.TODAY ? ' is-today' : ''}">
        <div class="cal-day"><span class="cal-no${w === 0 || hol ? ' is-sun' : w === 6 ? ' is-sat' : ''}">${Number(d.slice(8))}</span>${hol ? html`<span class="cal-hol">${hol}</span>` : ''}</div>
        ${rows.length && C.inOn ? html`<a class="cal-amt is-in" href="${href}" title="입금 예정: PG사에서 들어올 돈"><span>입금</span><b>${fmt.won(inAmt)}</b></a>` : ''}
        ${rows.length && C.outOn ? html`<a class="cal-amt is-out" href="${href}" title="출금 예정: 매장에 내줄 결제대금"><span>출금</span><b>${fmt.won(outAmt)}</b></a>` : ''}
      </div>`);
    }
    return html`<div class="cal" role="grid" aria-label="${y}년 ${m}월 정산 달력">${WEEK.map((x, i) => html`<div class="cal-head${i === 0 ? ' is-sun' : i === 6 ? ' is-sat' : ''}">${x}</div>`)}${cells}</div>`;
  }

  App.screens.settleCal = {
    menu: 'settleCal',
    title: '정산 달력',
    onEnter() { Object.assign(C, { errors: {} }); },
    loading: () => html`<div class="page">${ui.pageHead({ title: '정산 달력' })}<div class="panel">${ui.loading({ rows: 6 })}</div></div>`,
    render() {
      const can = App.canEdit ? App.canEdit('settleCal') : true;
      const [y, m] = C.ym.split('-').map(Number);
      const monthRows = D.settlements.filter((x) => x.settleOn.slice(0, 7) === C.ym);
      return html`<div class="page">
        ${ui.pageHead({ title: '정산 달력', tip: ['정산일은 결제일자에서 영업일 3일 뒤예요', '금액을 누르면 그날 정산 내역을 봐요'], actions: ui.button({ label: '임시 공휴일 추가', action: 'holAdd', disabled: !can, why: can ? null : '정산 달력 수정 권한이 있어야 해요' }) })}
        <div class="cal-wrap">
          <div class="cal-bar">
            <div class="cal-month">${ui.button({ icon: 'chevronLeft', size: 'sm', variant: 'ghost', action: 'calMove', value: '-1', title: '지난달' })}<b>${y}년 ${m}월</b>${ui.button({ icon: 'chevronRight', size: 'sm', variant: 'ghost', action: 'calMove', value: '1', title: '다음 달' })}${C.ym !== App.TODAY.slice(0, 7) ? ui.button({ label: '이번 달', size: 'sm', action: 'calToday' }) : ''}</div>
            <div class="cal-sum"><span>입금 예정 <b class="tnum is-in">${fmt.won(sum(monthRows, (x) => x.pg.deposit))}</b></span><span>출금 예정 <b class="tnum is-out">${fmt.won(sum(monthRows, (x) => x.store_.payout))}</b></span></div>
            <div class="cal-toggle">
              ${ui.checkbox({ id: 'cal-in', checked: C.inOn, label: '입금 예정', on: 'calShow', value: 'in' })}
              ${ui.checkbox({ id: 'cal-out', checked: C.outOn, label: '출금 예정', on: 'calShow', value: 'out' })}
            </div>
          </div>
          <div class="panel cal-card">${calendar()}</div>
        </div>
      </div>`;
    },
    actions: {
      calMove: (el, n) => { C.ym = shiftMonth(C.ym, Number(n)); App.render(); },
      calToday: () => { C.ym = App.TODAY.slice(0, 7); App.render(); },
      /* 임시 공휴일: 정부가 새로 정한 날을 시스템 반영 전에 먼저 넣는다. 넣은 날은 영업일에서 빠져 그날 뒤 정산일이 밀린다 */
      holAdd: async () => {
        const content = html`<div style="text-align:left;display:flex;flex-direction:column;gap:var(--sp-12)">
          <label class="field"><span class="field-label">날짜</span><input id="hol-date" class="input" type="date" min="${App.TODAY}"><span class="field-msg is-bad" id="hol-err" style="display:none"></span></label>
          <label class="field"><span class="field-label">이름</span><input id="hol-name" class="input" maxlength="20"></label>
        </div>`;
        const v = await App.modal({ title: '임시 공휴일을 추가할까요?', content: content.s || content, ok: '추가', onOk: (root) => {
          const d = root.querySelector('#hol-date').value; const n = root.querySelector('#hol-name').value.trim();
          const err = root.querySelector('#hol-err');
          const bad = !d ? '날짜를 골라 주세요' : !n ? '이름을 넣어 주세요' : App.holidayName(d) ? '이미 공휴일인 날이에요' : '';
          if (bad) { err.textContent = bad; err.style.display = 'flex'; return false; }
          return { date: d, name: n };
        } });
        if (!v) return;
        D.holidayList.push(v); D.holidayList.sort((a, b) => a.date.localeCompare(b.date));
        if (!App.holidays.includes(v.date)) App.holidays.push(v.date);
        C.ym = v.date.slice(0, 7);
        App.toast('임시 공휴일을 추가했어요');
        App.render();
      },
      calShow: (el, on) => { if (el.dataset.value === 'in' || el.id === 'cal-in') C.inOn = on; else C.outOn = on; App.render(); },
    },
  };

  /* ---------- 17. 정산 내역 ---------- */
  const T = { sel: new Set() };
  const amt = (v, sub, rate) => html`<span title="${rate != null ? `수수료율 ${rate.toFixed(2)}% (VAT 별도)` : ''}">${fmt.won(v)}</span>${sub != null ? html`<div class="sub">VAT ${fmt.won(sub)}</div>` : ''}`;
  const settleScreen = App.listScreen({
    id: 'se', menu: 'settlements', title: '정산 내역', rowKey: 'id',
    tip: ['수수료는 수수료율을 곱한 값에 VAT 10%를 더한 합계예요', '소프트먼트 매출은 매장 수수료에서 PG사 수수료를 뺀 값이에요'],
    rows: () => D.settlements,
    emptyText: '아직 정산할 거래가 없어요',
    onEnter: (ctx, L) => {
      T.sel.clear();
      if (ctx.query.settleOn) { L.f.settleOnFrom = ctx.query.settleOn; L.f.settleOnTo = ctx.query.settleOn; }
    },
    chips: { items: ['전체', '정산 대기', '정산 완료'], test: (x, c) => c === '전체' || x.status === c },
    filters: [
      { key: 'payee', label: '결제 받는 곳', type: 'text', get: (x) => (x.group ? `${payeeName(x)} ${App.group(x.group).name}` : '매장'), w: 's' },
      ...ui.storeFilters((x) => x.store),
      { key: 'settleOn', label: '정산일', type: 'date', get: (x) => x.settleOn },
      { key: 'paidOn', label: '결제일자', type: 'date', get: (x) => x.paidOn },
    ],
    above: () => {
      const rows = settleScreen.filtered().filter((x) => settleScreen.state.chip === '전체' || x.status === settleScreen.state.chip);
      return html`<div class="summary" style="--cols:5;margin-bottom:var(--sp-16)">${[
        ['거래 금액 (VAT 포함)', fmt.won(sum(rows, (x) => x.amount))], ['주문 건수', `${fmt.num(sum(rows, (x) => x.count))}건`],
        ['PG사 정산 (VAT 포함)', fmt.won(sum(rows, (x) => x.pg.deposit))], ['결제대금 지급 (VAT 포함)', fmt.won(sum(rows, (x) => x.store_.payout))],
        ['소프트먼트 매출 (VAT 제외)', fmt.won(sum(rows, (x) => x.soft.fee))],
      ].map(([k, v]) => html`<div class="summary-item"><span class="summary-label">${k}</span><span class="summary-value">${v}</span></div>`)}</div>`;
    },
    listBarRight: () => {
      const can = App.canEdit ? App.canEdit('settlements') : true;
      return html`<div class="btn-group">${T.sel.size ? (() => { const sel = D.settlements.filter((x) => T.sel.has(x.id)); return html`<span class="sub">${T.sel.size}건 골랐어요 (거래 금액 ${fmt.won(sum(sel, (x) => x.amount))}, 결제대금 지급 ${fmt.won(sum(sel, (x) => x.store_.payout))})</span>`; })() : ''}
        ${ui.button({ label: '정산 완료로 바꾸기', size: 'sm', action: 'stBulk', value: '정산 완료', disabled: !can || !T.sel.size, why: !can ? '편집 권한이 있는 계정만 쓸 수 있어요' : '바꿀 정산을 골라 주세요' })}
        ${ui.button({ label: '정산 대기로 바꾸기', size: 'sm', action: 'stBulk', value: '정산 대기', disabled: !can || !T.sel.size, why: !can ? '편집 권한이 있는 계정만 쓸 수 있어요' : '바꿀 정산을 골라 주세요' })}
        ${ui.button({ label: '엑셀 내려받기', icon: 'download', size: 'sm', action: 'stExcel' })}</div>`;
    },
    select: () => ({ selected: T.sel, action: 'stSel', allAction: 'stSelAll' }),
    sticky: 6,
    columns: () => [
      ui.seqCol(),
      /* 정산처: 매장 정산은 '매장', 통합결제 정산은 결제 받는 곳 이름 및 구분 (2026-12-15 결정 88) */
      { key: 'payee', label: '결제 받는 곳', width: 184, render: (x) => { if (!x.group) return '매장'; const g = App.group(x.group); const u = App.payeeOf(g); return html`<a class="cell-link" href="#/groups/${g.id}" title="${g.name} 통합결제">${u ? u.name : '-'}</a><div class="sub">${u ? u.kind : ''} 결제 받는 곳</div>`; } },
      ...ui.storeCols((x) => x.store, (x) => `#/stores/${x.store}/fee`),
      { key: 'settleOn', label: '정산일', width: 104, tnum: true, render: (x) => fmt.date(x.settleOn) },
      { key: 'paidOn', label: '결제일자', width: 104, tnum: true, render: (x) => fmt.date(x.paidOn) },
      /* 건수를 누르면 그날 그 매장의 건별 거래를 본다 (시스템관리자 정산달력 날짜 상세, 2026-12-14) */
      { key: 'count', label: '건수', width: 72, num: true, render: (x) => html`<button type="button" class="link-btn tnum" data-action="stTx" data-value="${x.id}" title="건별 거래 보기">${x.count}건</button>` },
      { key: 'amount', label: '거래 금액', width: 120, num: true, render: (x) => fmt.won(x.amount) },
      { key: 'pgFee', label: 'PG사 수수료', width: 112, num: true, render: (x) => amt(x.pg.total, x.pg.vat, x.pgRate) },
      { key: 'pgIn', label: 'PG사 입금액', width: 120, num: true, render: (x) => fmt.won(x.pg.deposit) },
      { key: 'mFee', label: '매장 수수료', width: 112, num: true, render: (x) => amt(x.store_.total, x.store_.vat, x.mRate) },
      { key: 'payout', label: '결제대금 지급', width: 120, num: true, render: (x) => fmt.won(x.store_.payout) },
      { key: 'soft', label: '소프트먼트 매출', width: 128, num: true, render: (x) => amt(x.soft.total, x.soft.vat) },
      { key: 'status', label: '정산 상태', width: 96, render: (x) => ui.badge(x.status, x.status === '정산 완료' ? 'ok' : 'warn') },
      /* 정산을 마친 건은 금액이 바뀌면 안 되므로 다시 받지 않는다 */
      { key: 'retry', label: '정산 데이터', width: 112, render: (x) => (x.retried ? html`<span class="sub">${x.retried} 재요청</span>` : ui.button({ label: '재요청', size: 'sm', action: 'stRetry', value: x.id, disabled: x.status === '정산 완료', why: '정산을 마친 건은 다시 받지 않아요' })) },
    ],
    footLeft: (rows) => html`총 <b class="tnum">${fmt.num(rows.length)}</b>건`,
    actions: {
      stSel: (el, on) => { const id = el.dataset.value; if (on) T.sel.add(id); else T.sel.delete(id); App.render(); },
      stSelAll: (el, on) => {
        const L = settleScreen.state;
        const pageRows = App.paginate(settleScreen.filtered().filter((x) => L.chip === '전체' || x.status === L.chip), L.page, App.pageSize('se', 50)).rows;
        pageRows.forEach((x) => (on ? T.sel.add(x.id) : T.sel.delete(x.id)));
        App.render();
      },
      stBulk: async (el, to) => {
        const n = T.sel.size;
        const ok = await App.modal({ title: `${n}건을 ${App.ro(to)} 바꿀까요?`, body: to === '정산 완료' ? '매장에 결제대금을 보낸 건으로 표시해요' : '아직 결제대금을 보내지 않은 건으로 되돌려요', ok: `${App.ro(to)} 바꾸기` });
        if (!ok) return;
        D.settlements.filter((x) => T.sel.has(x.id)).forEach((x) => { x.status = to; });
        T.sel.clear();
        App.toast(`${n}건을 ${App.ro(to)} 바꿨어요`);
        App.render();
      },
      stTx: async (el, id) => {
        const x = D.settlements.find((y) => y.id === id);
        const PAY = ['국내카드', '카카오페이', '네이버페이', '토스페이', '국내카드'];
        const codes = x.parts ? x.parts.map((p) => p.store) : [x.store];
        const tx = D.orders.filter((o) => codes.includes(o.store) && o.at.slice(0, 10) === x.paidOn && o.timing === '주문할 때 결제');
        const table = ui.table({
          rows: tx, rowKey: 'no', label: '건별 거래',
          empty: ui.empty({ text: '건별 거래가 없어요' }),
          columns: [
            { key: 'at', label: '거래일시', width: 168, tnum: true, render: (o) => o.at.replace(/-/g, '.') },
            { key: 'no', label: '주문번호', width: 120, tnum: true, render: (o) => html`<a href="#/orders/${o.no}">${o.no}</a>` },
            ...(x.parts ? [{ key: 'store', label: '매장', width: 160, render: (o) => nameOf(o.store) }] : []),
            { key: 'pay', label: '결제수단', width: 104, render: (o) => PAY[Number(o.no.slice(-1)) % PAY.length] },
            { key: 'amount', label: '금액', width: 104, num: true, render: (o) => fmt.won(o.amount) },
            { key: 'cancel', label: '취소일', width: 120, tnum: true, render: (o) => (o.status === '취소' ? fmt.date(o.at.slice(0, 10)) : html`<span class="muted">-</span>`) },
          ],
        });
        await App.modal({ title: `${rowName(x)} ${fmt.date(x.paidOn)} 건별 거래`, content: `<div class="table-scroll${x.parts ? ' modal-wide' : ''}" style="max-height:420px">${table}</div>` });
      },
      stRetry: async (el, id) => {
        const x = D.settlements.find((y) => y.id === id);
        if (x.status === '정산 완료') return App.toast('정산을 마친 건은 다시 받지 않아요');
        const ok = await App.modal({ title: '정산 데이터를 다시 받을까요?', body: `${rowName(x)} ${fmt.date(x.paidOn)} 결제 건을 PG사에서 다시 받아 금액을 맞춰요`, ok: '재요청' });
        if (!ok) return;
        x.retried = fmt.date(App.TODAY);
        App.toast('정산 데이터를 다시 요청했어요');
        App.render();
      },
      stExcel: () => App.toast('정산 내역을 엑셀로 내려받았어요'),
    },
  });
  App.screens.settlements = settleScreen;

  /* ---------- 18. 주문 에러 로그 ---------- */
  App.screens.orderErrors = App.listScreen({
    id: 'oe', menu: 'orderErrors', title: '주문 에러 로그', rowKey: 'no',
    tip: ['주문 저장이나 결제 연동이 실패한 건을 원문 그대로 남겨요', '상세 보기에서 원문을 복사해 개발팀에 전달할 수 있어요'],
    rows: () => D.orderErrors,
    emptyText: '들어온 에러가 없어요',
    filters: [
      { key: 'at', label: '발생 일시', type: 'date', get: (x) => x.at },
      { key: 'no', label: '주문번호', type: 'text', get: (x) => x.no, w: 'l' },
      ...ui.storeFilters((x) => x.store),
      { key: 'msg', label: '에러 내용', type: 'select', options: () => [...new Set(D.orderErrors.map((x) => x.msg))], get: (x) => x.msg },
    ],
    sticky: 5,
    columns: () => [
      ui.seqCol(), ...ui.storeCols((x) => x.store, (x) => `#/stores/${x.store}`),
      { key: 'no', label: '주문번호', width: 248, tnum: true },
      { key: 'group', label: '그룹관번호', width: 112, tnum: true, render: (x) => (x.group && App.group(x.group) ? App.orgCode('group', App.group(x.group)) : html`<span class="muted">-</span>`) },
      { key: 'msg', label: '에러 내용', width: 200, title: (x) => x.msg, render: (x) => html`<button type="button" class="cell-link" data-action="oeView" data-value="${x.no}">${x.msg}</button>` },
      { key: 'at', label: '발생 일시', width: 184, tnum: true, render: (x) => fmt.dt(x.at) },
    ],
    footLeft: (rows) => html`총 <b class="tnum">${fmt.num(rows.length)}</b>건`,
    actions: {
      oeView: async (el, no) => {
        const x = D.orderErrors.find((y) => y.no === no);
        const kv = [['매장', nameOf(x.store)], ['에러 내용', x.msg], ['발생 일시', fmt.dt(x.at)]].map(([k, v]) => `<div class="err-kv"><span>${App.esc(k)}</span><b>${App.esc(v)}</b></div>`).join('');
        const ok = await App.modal({ title: `주문 ${x.no} 에러 원문`, content: `${kv}<pre class="err-raw">${App.esc(x.raw)}</pre>`, ok: '원문 복사', cancel: '닫기' });
        if (!ok) return;
        try { await navigator.clipboard.writeText(x.raw); App.toast('원문을 복사했어요'); } catch (e) { App.toast('복사하지 못했으니 원문을 직접 골라 복사해 주세요', 'bad'); }
      },
    },
  });
})();
