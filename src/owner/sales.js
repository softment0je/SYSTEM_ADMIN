/* 주문 내역, 매출 한눈에 보기, 매출 상세, 정산 달력, 정산 내역
   정산은 주문할 때 결제 주문만 대상이다. 결제일에서 영업일 3일 뒤 입금(D+3). 수수료는 결제수단별 합산 한 줄로 보여 준다 */
(function () {
  const { html, ui, fmt } = App;
  const O = App.owner;

  const PERIODS = [['today', '오늘'], ['7', '최근 7일'], ['30', '최근 30일'], ['month', '이번 달'], ['prev', '지난 달']];
  const rangeOf = (p) => {
    const t = App.TODAY;
    if (p === 'today') return [t, t];
    if (p === '7') return [App.addDays(t, -6), t];
    if (p === '30') return [App.addDays(t, -29), t];
    if (p === 'month') return [t.slice(0, 8) + '01', t];
    const first = App.addMonths(t.slice(0, 8) + '01', -1);
    return [first, App.addDays(t.slice(0, 8) + '01', -1)];
  };
  const inRange = (o, [a, b]) => o.date >= a && o.date <= b;
  const notInstalled = () => ui.empty({ icon: 'chart', text: '설치를 마치고 주문을 받으면 여기에 보여요' });
  const periodSeg = (value, action) => ui.segmented({ label: '기간', value, action, items: PERIODS.map(([v, l]) => ({ value: v, label: l })) });

  /* ---------- 주문 내역 ---------- */
  const OS = { period: '7', status: '전체', type: '전체', q: '', page: 1 };
  const STATUS = ['전체', '진행 중', '전달 완료', '취소'];
  App.screens.orders = {
    title: '주문 내역',
    render() {
      const s = O.store();
      if (!s.installDate) return O.page({ title: '주문 내역', body: html`<div class="panel state-panel">${notInstalled()}</div>` });
      const r = rangeOf(OS.period);
      const base = O.orders.filter((o) => inRange(o, r) && (OS.type === '전체' || o.type === OS.type) && (!OS.q || o.id.includes(OS.q) || o.items.some((x) => x.name.includes(OS.q))));
      const st = (o) => (O.IN_PROGRESS.includes(o.status) ? '진행 중' : o.status);
      const counts = Object.fromEntries(STATUS.map((k) => [k, k === '전체' ? base.length : base.filter((o) => st(o) === k).length]));
      const list = base.filter((o) => OS.status === '전체' || st(o) === OS.status);
      const pg = App.paginate(App.presort('주문 내역', list), OS.page, 50);
      const types = [...new Set(O.orders.map((o) => o.type))];
      const doneN = base.filter((o) => o.status !== '취소').length;
      const progN = counts['진행 중'] || 0;
      const pLabel = (PERIODS.find(([v]) => v === OS.period) || [, ''])[1];
      const hero = O.hero({ lead: `${pLabel} 받은 주문`, big: `${fmt.num(doneN)}건`, sub: !base.length ? '주문이 들어오면 여기에 바로 쌓여요' : progN ? `지금 ${fmt.num(progN)}건을 준비하고 있어요` : '들어온 주문을 모두 처리했어요' });
      const table = ui.table({
        label: '주문 내역', rowHref: (o) => '#/orders/' + o.id,
        columns: [
          ui.seqCol(),
          { key: 'id', label: '주문번호', width: 136, tnum: true },
          { key: 'at', label: '주문 일시', width: 160, tnum: true, sortVal: (o) => `${o.date} ${o.time}`, render: (o) => `${fmt.date(o.date)} ${o.time}` },
          { key: 'type', label: '유형', width: 88 },
          { key: 'where', label: '받는 곳', width: 104 },
          { key: 'items', label: '메뉴', width: 220, grow: true, render: (o) => o.items.map((x) => `${x.name} ${x.qty}`).join(', ') },
          { key: 'amount', label: '금액', width: 104, num: true, render: (o) => fmt.won(o.amount) },
          { key: 'pay', label: '결제', width: 120, render: (o) => o.pay },
          { key: 'method', label: '결제수단', width: 144, render: (o) => O.methodName(o.method) },
          { key: 'status', label: '상태', width: 112, render: (o) => ui.badge(o.status, o.status === '취소' ? 'bad' : o.status === '전달 완료' ? 'ok' : 'warn') },
        ],
        rows: pg.rows, seqStart: (pg.page - 1) * 50,
        empty: ui.empty({ text: '기간이나 상태를 바꾸면 다른 주문을 볼 수 있어요' }),
      });
      return O.page({
        title: '주문 내역',
        tip: ['주문 취소/처리는 주문접수앱에서 해요', '주문을 누르면 자세히 볼 수 있어요'],
        body: html`${hero}<div class="o-filter">${periodSeg(OS.period, 'or.period')}${ui.select({ id: 'or-type', value: OS.type, options: ['전체'].concat(types).map((t) => ({ value: t, label: t === '전체' ? '유형 전체' : t })), w: 's', on: 'or.type', label: '유형' })}${ui.search({ id: 'or-q', value: OS.q, w: 'l', on: 'or.q', label: '주문번호 또는 메뉴 이름' })}</div>
          ${ui.tableCard({ toolbar: ui.chips({ items: STATUS, active: OS.status, action: 'or.st', counts }), table, total: list.length, page: pg.page, pages: pg.pages, pageAction: 'or.page', key: 'orders', footLeft: html`총 <b class="tnum">${fmt.num(list.length)}</b>건, 취소 빼고 <b class="tnum">${fmt.won(list.filter((o) => o.status !== '취소').reduce((t, o) => t + o.amount, 0))}</b>` })}`,
      });
    },
    actions: {
      'or.period': (el, v) => { OS.period = v; OS.page = 1; App.render(); },
      'or.type': (el, v) => { OS.type = v; OS.page = 1; App.render(); },
      'or.q': (el, v) => { OS.q = v.trim(); OS.page = 1; App.render(); },
      'or.st': (el, v) => { OS.status = v; OS.page = 1; App.render(); },
      'or.page': (el, v) => { OS.page = Number(v); App.render(); },
    },
  };
  App.screens.orderDetail = {
    title: '주문 상세',
    menu: 'orders',
    render(ctx) {
      const o = O.orders.find((x) => x.id === ctx.params.id);
      const back = { href: '#/orders', label: '주문 내역' };
      if (!o) return O.page({ title: '주문 상세', back, body: html`<div class="panel state-panel">${ui.empty({ icon: 'search', text: '없는 주문이에요' })}</div>` });
      const rate = o.method ? O.feeRate(o.method) || O.fee().total : null;
      const fee = rate != null && o.status !== '취소' ? Math.floor((o.amount * rate) / 100) : null;
      const vat = fee != null ? Math.floor(fee * 0.1) : null;
      return O.page({
        title: `주문 ${o.id}`, back, badges: ui.badge(o.status, o.status === '취소' ? 'bad' : o.status === '전달 완료' ? 'ok' : 'warn'),
        body: html`<div class="two-col o-even">${ui.panel({ title: '주문', body: ui.kv([
          { label: '주문 일시', value: `${fmt.date(o.date)} ${o.time}`, num: true }, { label: '유형', value: o.type }, { label: '받는 곳', value: o.where },
          { label: '결제', value: o.pay }, { label: '결제수단', value: O.methodName(o.method) },
        ], 1) })}${ui.panel({ title: '메뉴', flush: true, body: html`<div class="table-scroll">${ui.table({
          label: '주문 메뉴',
          columns: [{ key: 'name', label: '메뉴', width: 200, grow: true }, { key: 'qty', label: '수량', width: 72, num: true }, { key: 'price', label: '금액', width: 120, num: true, render: (x) => fmt.won(x.price * x.qty) }],
          rows: o.items,
          foot: html`<tr><td>합계</td><td class="num tnum">${o.items.reduce((t, x) => t + x.qty, 0)}</td><td class="num tnum">${fmt.won(o.amount)}</td></tr>`,
        })}</div>` })}</div>
        ${o.method ? ui.panel({ title: '정산', tip: '결제 수수료/VAT를 빼고 결제일에서 영업일 3일 뒤 입금해 드려요', body: ui.kv([
          { label: '결제 금액', value: fmt.won(o.status === '취소' ? 0 : o.amount), num: true }, { label: `결제 수수료 (${fmt.pct(rate)})`, value: fee != null ? fmt.won(fee) : '-', num: true }, { label: 'VAT', value: vat != null ? fmt.won(vat) : '-', num: true },
          { label: '정산 금액', value: o.status === '취소' ? fmt.won(0) : html`<b>${fmt.won(o.amount - fee - vat)}</b>`, num: true }, { label: '입금 예정일', value: fmt.date(App.settleDate(o.date)), num: true },
        ]) }) : ''}`,
      });
    },
  };

  /* ---------- 매출 한눈에 보기 ---------- */
  const SS = { period: '7' };
  const sum = (list) => list.reduce((t, o) => t + o.amount, 0);
  function bars(items, valueFmt) {
    const max = Math.max(1, ...items.map((x) => x.v));
    return html`<div class="o-bars">${items.map((x) => html`<div class="o-bar" title="${x.k} ${valueFmt(x.v)}"><span class="o-bar-v tnum">${x.v ? valueFmt(x.v) : ''}</span><i style="height:${Math.round((x.v / max) * 100)}%"></i><span class="o-bar-k tnum">${x.k}</span></div>`)}</div>`;
  }
  function hbars(items, valueFmt) {
    const max = Math.max(1, ...items.map((x) => x.v));
    return html`<div class="o-hbars">${items.map((x) => html`<div class="o-hbar"><span class="o-hbar-k">${x.k}</span><span class="o-hbar-track"><i style="width:${Math.round((x.v / max) * 100)}%"></i></span><span class="o-hbar-v tnum">${valueFmt(x.v)}</span></div>`)}</div>`;
  }
  /* 홈 아래에 붙여 보여 준다. 따로 메뉴를 두지 않는다 (2026-12-14) */
  O.salesActions = { 'sl.period': (el, v) => { SS.period = v; App.render(); } };
  O.salesOverview = () => {
      const s = O.store();
      if (!s.installDate) return '';
      const r = rangeOf(SS.period);
      const all = O.orders.filter((o) => inRange(o, r));
      const ok = all.filter((o) => o.status !== '취소');
      const cancel = all.filter((o) => o.status === '취소');
      const total = sum(ok);
      const days = [];
      for (let d = r[0]; d <= r[1]; d = App.addDays(d, 1)) days.push(d);
      const byDay = days.map((d) => ({ k: d.slice(5).replace('-', '.'), v: sum(ok.filter((o) => o.date === d)) }));
      const byHour = Array.from({ length: 11 }, (_, i) => i + 10).map((h) => ({ k: h + '시', v: ok.filter((o) => Number(o.time.slice(0, 2)) === h).length }));
      const menuMap = {};
      ok.forEach((o) => o.items.forEach((x) => { menuMap[x.name] = (menuMap[x.name] || 0) + x.price * x.qty; }));
      const top = Object.entries(menuMap).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => ({ k, v }));
      const byType = [...new Set(ok.map((o) => o.type))].map((t) => ({ k: t, v: sum(ok.filter((o) => o.type === t)) }));
      const byPay = [...new Set(ok.map((o) => O.methodName(o.method)))].map((m) => ({ k: m, v: sum(ok.filter((o) => O.methodName(o.method) === m)) })).sort((a, b) => b.v - a.v);
      /* 바로 앞 같은 길이 기간과 견준다. 앞 기간에 주문이 없으면 하루 평균을 알려 준다 */
      const len = days.length;
      const pr = [App.addDays(r[0], -len), App.addDays(r[0], -1)];
      const prevOk = O.orders.filter((o) => inRange(o, pr) && o.status !== '취소');
      const diff = total - sum(prevOk);
      const prevName = SS.period === 'today' ? '어제' : SS.period === 'month' || SS.period === 'prev' ? '그 전 같은 기간' : `그 전 ${len}일`;
      const sub = !ok.length ? '이 기간에는 주문이 없었어요' : prevOk.length
        ? (diff === 0 ? `${App.josa(prevName, '과', '와')} 매출이 같아요` : html`${prevName}보다 <b class="${diff > 0 ? 'is-up' : 'is-down'}">${fmt.won(Math.abs(diff))} ${diff > 0 ? '늘었어요' : '줄었어요'}</b>`)
        : `하루 평균 ${fmt.won(Math.round(total / len))}씩 팔았어요`;
      const label = (PERIODS.find(([v]) => v === SS.period) || [, ''])[1];
      const hero = O.hero({ lead: `${label} 매출`, big: fmt.won(total), sub });
      const stats = [['주문', fmt.num(ok.length) + '건'], ['객단가', fmt.won(ok.length ? Math.round(total / ok.length) : 0)], ['취소 금액', fmt.won(sum(cancel))]];
      return html`<section class="o-home-sales" style="margin-top:var(--sp-32)">${ui.pageHead({ title: '매출 한눈에 보기', tip: '매출은 취소한 주문을 제외한 메뉴 금액 합계예요', actions: ui.button({ label: '매출 상세', href: '#/sales/detail' }) })}
          <div class="o-filter">${periodSeg(SS.period, 'sl.period')}<span class="o-range tnum">${fmt.date(r[0])} ~ ${fmt.date(r[1])}</span></div>
          ${hero}<div class="o-stats">${stats.map(([k, v]) => html`<div class="o-stat"><span>${k}</span><b class="tnum">${v}</b></div>`)}</div>
          ${days.length > 1 ? ui.panel({ title: '날짜별 매출', body: bars(byDay, (v) => (v >= 10000 ? Math.round(v / 10000) + '만' : fmt.num(v))) }) : ''}
          <div class="two-col o-even">${ui.panel({ title: '시간대별 주문', body: bars(byHour, (v) => v + '건') })}${ui.panel({ title: '많이 팔린 메뉴', body: top.length ? hbars(top, fmt.won) : ui.empty({ text: '이 기간에 메뉴가 팔리면 여기에 보여요' }) })}</div>
          <div class="two-col o-even">${ui.panel({ title: '유형별 매출', body: byType.length ? hbars(byType, fmt.won) : ui.empty({ text: '이 기간에 주문이 들어오면 여기에 보여요' }) })}${ui.panel({ title: '결제수단별 매출', body: byPay.length ? hbars(byPay, fmt.won) : ui.empty({ text: '이 기간에 주문이 들어오면 여기에 보여요' }) })}</div></section>`;
  };

  /* ---------- 매출 상세: 날짜별 ---------- */
  const SD = { period: '30' };
  App.screens.salesDetail = {
    title: '매출 상세',
    render() {
      const s = O.store();
      if (!s.installDate) return O.page({ title: '매출 상세', body: html`<div class="panel state-panel">${notInstalled()}</div>` });
      const r = rangeOf(SD.period);
      const rows = [];
      for (let d = r[1]; d >= r[0]; d = App.addDays(d, -1)) {
        const all = O.orders.filter((o) => o.date === d);
        if (!all.length) continue;
        const ok = all.filter((o) => o.status !== '취소');
        rows.push({ id: d, date: d, n: ok.length, total: sum(ok), cancel: all.length - ok.length, eat: sum(ok.filter((o) => o.type === '먹고가기')), take: sum(ok.filter((o) => o.type === '포장')), now: sum(ok.filter((o) => o.method)), later: sum(ok.filter((o) => !o.method)) });
      }
      const tot = (k) => rows.reduce((t, x) => t + x[k], 0);
      const table = ui.table({
        label: '날짜별 매출',
        columns: [
          { key: 'date', label: '날짜', width: 112, tnum: true, render: (x) => fmt.date(x.date) },
          { key: 'n', label: '주문', width: 80, num: true, render: (x) => fmt.num(x.n) },
          { key: 'total', label: '매출', width: 120, num: true, render: (x) => html`<b>${fmt.won(x.total)}</b>` },
          { key: 'eat', label: '먹고가기', width: 120, num: true, render: (x) => fmt.won(x.eat) },
          { key: 'take', label: '포장', width: 120, num: true, render: (x) => fmt.won(x.take) },
          { key: 'now', label: '주문할 때 결제', width: 128, num: true, render: (x) => fmt.won(x.now) },
          { key: 'later', label: '카운터 결제', width: 120, num: true, render: (x) => fmt.won(x.later) },
          { key: 'cancel', label: '취소', width: 72, num: true, render: (x) => fmt.num(x.cancel) },
        ],
        rows,
        foot: html`<tr><td>합계</td><td class="num tnum">${fmt.num(tot('n'))}</td><td class="num tnum"><b>${fmt.won(tot('total'))}</b></td><td class="num tnum">${fmt.won(tot('eat'))}</td><td class="num tnum">${fmt.won(tot('take'))}</td><td class="num tnum">${fmt.won(tot('now'))}</td><td class="num tnum">${fmt.won(tot('later'))}</td><td class="num tnum">${fmt.num(tot('cancel'))}</td><td class="filler"></td></tr>`,
        empty: ui.empty({ text: '이 기간에 주문이 들어오면 여기에 보여요' }),
      });
      return O.page({
        title: '매출 상세',
        tip: '카운터 결제는 나갈 때 계산 및 받아 갈 때 결제로 매장에서 직접 받은 금액이에요',
        actions: ui.button({ label: '엑셀로 받기', icon: 'download', action: 'sd.xls', disabled: !rows.length }),
        body: html`<div class="o-filter">${periodSeg(SD.period, 'sd.period')}<span class="o-range tnum">${fmt.date(r[0])} ~ ${fmt.date(r[1])}</span></div>${ui.tableCard({ table, total: rows.length, key: 'sd', footLeft: html`<b class="tnum">${rows.length}</b>일` })}`,
      });
    },
    actions: { 'sd.period': (el, v) => { SD.period = v; App.render(); }, 'sd.xls': () => App.toast('엑셀 파일을 내려받았어요') },
  };

  /* ---------- 정산 ---------- */
  function settlements() {
    const map = {};
    O.orders.filter((o) => o.method).forEach((o) => {
      const m = (map[o.date] = map[o.date] || { id: o.date, date: o.date, n: 0, gross: 0, cancel: 0, fee: 0 });
      if (o.status === '취소') { m.cancel += 1; return; }
      const rate = O.feeRate(o.method) || O.fee().total;
      m.n += 1; m.gross += o.amount; m.fee += Math.floor((o.amount * rate) / 100);
    });
    /* 결제 받는 곳 매장: 통합결제 그룹관 다른 매장의 선불 결제도 이 매장 정산으로 들어온다. 수수료는 그 매장 수수료율로 계산한다 (결정 88) */
    const s = O.store(); const up = upOf(s);
    if (up && up.u.store === s) {
      const others = App.data.stores.filter((x) => x !== s && x.groupIds.includes(up.g.id));
      App.data.orders.filter((o) => others.some((x) => x.code === o.store) && o.timing === '주문할 때 결제' && o.at.slice(0, 10) >= App.addDays(App.TODAY, -62)).forEach((o) => {
        const d = o.at.slice(0, 10);
        const m = (map[d] = map[d] || { id: d, date: d, n: 0, gross: 0, cancel: 0, fee: 0 });
        if (o.status === '취소') { m.cancel += 1; return; }
        const rate = App.feeOf(App.storeBy(o.store)).total;
        m.n += 1; m.gross += o.amount; m.fee += Math.floor((o.amount * rate) / 100);
      });
    }
    return Object.values(map).map((m) => {
      const vat = Math.floor(m.fee * 0.1);
      const pay = App.settleDate(m.date);
      return { ...m, vat, net: m.gross - m.fee - vat, pay, status: pay <= App.TODAY ? '입금 완료' : '입금 예정' };
    }).sort((a, b) => (a.date < b.date ? 1 : -1));
  }
  /* 통합결제 그룹관 매장 (2026-12-15 결정 88): 결제 및 정산은 결제 받는 곳이 받는다. 결제 받는 곳이 아닌 매장에는 정산이 생기지 않는다 */
  const upOf = (s) => { const g = App.data.groups.find((x) => x.unified && (s.groupIds || []).includes(x.id)); const u = g && App.payeeOf(g); return g && u ? { g, u } : null; };
  function noSettle() {
    const s = O.store();
    const up = upOf(s);
    if (up && up.u.store !== s) return null;
    if (s.payTiming !== '주문할 때 결제') return ui.empty({ icon: 'card', text: '주문할 때 결제를 쓰면 정산 내역을 볼 수 있어요. 지금은 손님이 매장에서 직접 계산하고 있어요', action: ui.button({ label: '신청하기', href: '#/billing?tab=prepay' }) });
    if (!s.installDate) return notInstalled();
    return null;
  }
  /* 결제 받는 곳이 아닌 통합결제 그룹관 매장 (2026-12-16 기준서 '통합결제'): 정산 예정액은 숨기고 기간 동안 자기 매장 몫 매출 내역만 보여 준다
     매장 몫 수수료는 결제수단별 수수료율로 계산하고 원 미만은 버린다 */
  const UP = { period: 'month' };
  const upMember = () => { const s = O.store(); const up = upOf(s); return up && up.u.store !== s ? up : null; };
  function upShare(title) {
    const up = upMember();
    const r = rangeOf(UP.period);
    const list = O.orders.filter((o) => o.method && o.date >= r[0] && o.date <= r[1]);
    const ok = list.filter((o) => o.status !== '취소');
    const fee = ok.reduce((t, o) => t + Math.floor((o.amount * (O.feeRate(o.method) || O.fee().total)) / 100), 0);
    const stats = [['주문 수', fmt.num(ok.length) + '건'], ['결제 금액', fmt.won(sum(ok))], ['취소 금액', fmt.won(sum(list.filter((o) => o.status === '취소')))], ['매장 몫 수수료', fmt.won(fee)]];
    return O.page({
      title,
      tip: ['결제 금액은 주문할 때 결제한 금액이에요', '매장 몫 수수료는 VAT 별도예요'],
      body: html`<div class="o-line">${ui.icon('alert', 16)}<span>${up.g.name} 통합결제에 들어가 있어서 결제 및 정산은 ${up.u.name}에서 받아요</span></div>
        <div class="o-filter">${periodSeg(UP.period, 'up.period')}<span class="o-range tnum">${fmt.date(r[0])} ~ ${fmt.date(r[1])}</span></div>
        <div class="o-stats is-4">${stats.map(([k, v]) => html`<div class="o-stat"><span>${k}</span><b class="tnum">${v}</b></div>`)}</div>`,
    });
  }
  App.actions['up.period'] = (el, v) => { UP.period = v; App.render(); };
  /* 결제 받는 곳인 매장: 그룹관 매장의 결제가 함께 들어온다는 것을 먼저 알린다 */
  const payeeLine = () => { const s = O.store(); const up = upOf(s); if (!up || up.u.store !== s) return ''; const n = App.data.stores.filter((x) => x.groupIds.includes(up.g.id)).length; return html`<div class="o-line">${ui.icon('alert', 16)}<span>${up.g.name} 통합결제의 결제 받는 곳이라 그룹관 매장 ${n}곳의 결제가 이 계좌로 함께 들어와요</span></div>`; };
  const accLine = () => {
    const a = O.st.settleAcc;
    return a ? html`<span class="o-acc">${a.bank} ****${a.last4} ${a.holder}</span>` : html`<span class="o-acc">정산 계좌를 등록해 주세요</span>`;
  };

  /* 정산 화면 맨 위: 다음에 들어올 돈을 먼저 알려 준다 */
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const dayName = (d) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일 ${WD[new Date(d + 'T00:00:00').getDay()]}요일`;
  function nextHero(rows) {
    const due = rows.filter((x) => x.status === '입금 예정').sort((a, b) => (a.pay < b.pay ? -1 : 1));
    if (!due.length) return O.hero({ lead: '다음 입금', big: '들어올 정산이 없어요', sub: '결제가 생기면 영업일 3일 뒤에 들어와요' });
    const d = due[0].pay;
    const amt = due.filter((x) => x.pay === d).reduce((t, x) => t + x.net, 0);
    const rest = due.filter((x) => x.pay !== d).reduce((t, x) => t + x.net, 0);
    return O.hero({ lead: `${dayName(d)}에 들어와요`, big: fmt.won(amt), sub: rest ? `그 뒤로 ${fmt.won(rest)}이 더 들어올 예정이에요` : '' });
  }

  const SL = { page: 1 };
  App.screens.settleList = {
    title: '정산 내역',
    render() {
      if (upMember()) return upShare('정산 내역');
      const empty = noSettle();
      if (empty) return O.page({ title: '정산 내역', body: html`<div class="panel state-panel">${empty}</div>` });
      const rows = settlements();
      const pg = App.paginate(App.presort('정산 내역', rows), SL.page, 30);
      const due = rows.filter((x) => x.status === '입금 예정');
      const month = rows.filter((x) => x.status === '입금 완료' && x.pay.slice(0, 7) === App.TODAY.slice(0, 7));
      const table = ui.table({
        label: '정산 내역',
        columns: [
          { key: 'date', label: '결제일', width: 112, tnum: true, render: (x) => fmt.date(x.date) },
          { key: 'pay', label: '입금일', width: 112, tnum: true, render: (x) => fmt.date(x.pay) },
          { key: 'n', label: '결제 건수', width: 96, num: true, render: (x) => fmt.num(x.n) },
          { key: 'gross', label: '결제 금액', width: 128, num: true, render: (x) => fmt.won(x.gross) },
          { key: 'fee', label: '결제 수수료', width: 120, num: true, render: (x) => fmt.won(x.fee) },
          { key: 'vat', label: 'VAT', width: 96, num: true, render: (x) => fmt.won(x.vat) },
          { key: 'net', label: '정산 금액', width: 128, num: true, render: (x) => html`<b>${fmt.won(x.net)}</b>` },
          { key: 'status', label: '상태', width: 112, render: (x) => ui.badge(x.status, x.status === '입금 완료' ? 'ok' : 'brand') },
        ],
        rows: pg.rows,
      });
      return O.page({
        title: '정산 내역',
        tip: ['결제일에서 영업일 3일 뒤 정산 계좌로 입금해 드려요', '결제 수수료는 결제수단별 수수료를 합한 금액이고 VAT는 별도예요'],
        actions: ui.button({ label: '엑셀로 받기', icon: 'download', action: 'st.xls' }),
        body: html`${payeeLine()}${nextHero(rows)}<div class="o-stats is-3">${[['입금 예정', fmt.won(due.reduce((t, x) => t + x.net, 0))], ['이번 달 입금', fmt.won(month.reduce((t, x) => t + x.net, 0))], ['입금 계좌', accLine()]].map(([k, v]) => html`<div class="o-stat"><span>${k}</span><b class="tnum">${v}</b></div>`)}</div>
          ${ui.tableCard({ table, total: rows.length, page: pg.page, pages: pg.pages, pageAction: 'st.page', key: 'settle' })}`,
      });
    },
    actions: { 'st.page': (el, v) => { SL.page = Number(v); App.render(); }, 'st.xls': () => App.toast('엑셀 파일을 내려받았어요') },
  };

  const SC = { ym: App.TODAY.slice(0, 7) };
  App.screens.settleCal = {
    title: '정산 달력',
    render() {
      if (upMember()) return upShare('정산 달력');
      const empty = noSettle();
      if (empty) return O.page({ title: '정산 달력', body: html`<div class="panel state-panel">${empty}</div>` });
      const rows = settlements();
      const byPay = {};
      rows.forEach((x) => { byPay[x.pay] = (byPay[x.pay] || 0) + x.net; });
      const first = SC.ym + '-01';
      const start = App.addDays(first, -new Date(first + 'T00:00:00').getDay());
      const cells = Array.from({ length: 42 }, (_, i) => App.addDays(start, i));
      const weeks = cells.slice(35)[0].slice(0, 7) === SC.ym ? cells : cells.slice(0, 35);
      const monthSum = Object.entries(byPay).filter(([d]) => d.slice(0, 7) === SC.ym).reduce((t, [, v]) => t + v, 0);
      const [y, m] = SC.ym.split('-');
      return O.page({
        title: '정산 달력',
        tip: '입금일에 들어오는 정산 금액이에요. 주말/공휴일은 다음 영업일에 입금해 드려요',
        body: html`${payeeLine()}${nextHero(rows)}<div class="cal-bar"><div class="cal-month">${ui.button({ title: '이전 달', icon: 'chevronLeft', size: 'sm', variant: 'ghost', action: 'sc.move', value: -1 })}<b class="tnum">${y}년 ${Number(m)}월</b>${ui.button({ title: '다음 달', icon: 'chevronRight', size: 'sm', variant: 'ghost', action: 'sc.move', value: 1 })}${ui.button({ label: '이번 달', size: 'sm', action: 'sc.today' })}</div><div class="cal-sum"><span>이 달 입금 <b class="tnum is-out">${fmt.won(monthSum)}</b></span></div></div>
          <div class="table-card cal-card"><div class="cal">${['일', '월', '화', '수', '목', '금', '토'].map((d, i) => html`<div class="cal-head${i === 0 ? ' is-sun' : i === 6 ? ' is-sat' : ''}">${d}</div>`)}${weeks.map((d) => {
            const w = new Date(d + 'T00:00:00').getDay();
            const hol = App.holidayName ? App.holidayName(d) : '';
            return html`<div class="cal-cell${d.slice(0, 7) !== SC.ym ? ' is-out' : ''}${d === App.TODAY ? ' is-today' : ''}"><div class="cal-day"><span class="cal-no${w === 0 || hol ? ' is-sun' : w === 6 ? ' is-sat' : ''}">${Number(d.slice(8))}</span>${hol ? html`<span class="cal-hol">${hol}</span>` : ''}</div>${byPay[d] ? html`<div class="cal-amt is-out"><span>${d <= App.TODAY ? '입금' : '예정'}</span><b>${fmt.won(byPay[d])}</b></div>` : ''}</div>`;
          })}</div></div>`,
      });
    },
    actions: {
      'sc.move': (el, v) => { SC.ym = App.addMonths(SC.ym + '-01', Number(v)).slice(0, 7); App.render(); },
      'sc.today': () => { SC.ym = App.TODAY.slice(0, 7); App.render(); },
    },
  };

  /* ---------- 정산 계좌: 뒤 4자리만 보여 주고 바꾼 이력을 남긴다 ---------- */
  const BANKS = ['KB국민은행', '신한은행', '우리은행', '하나은행', 'NH농협은행', 'IBK기업은행', '카카오뱅크', '토스뱅크', '케이뱅크', '새마을금고', '우체국'];
  const A = { open: false, bank: '', no: '', holder: '', doc: null, err: {} };
  /* 내 정보 화면에서 쓴다 (2026-12-14 정산 메뉴에서 옮김) */
  O.settleAccReset = () => { A.open = false; A.err = {}; };
  O.settleAccPanels = () => {
      const s = O.store();
      const a = O.st.settleAcc;
      const cur = ui.panel({
        title: '정산 계좌', tip: ['계좌번호는 뒤 4자리만 보여 드려요', '바꾼 계좌는 다음 입금부터 써요'],
        actions: A.open ? '' : ui.button({ label: a ? '계좌 바꾸기' : '계좌 등록', size: 'sm', variant: a ? 'secondary' : 'primary', action: 'ac.open' }),
        body: a ? ui.kv([{ label: '은행', value: a.bank }, { label: '계좌번호', value: `****${a.last4}`, num: true }, { label: '예금주', value: a.holder }, { label: '등록일', value: fmt.date(a.at), num: true }, { label: '확인', value: ui.badge(a.verified ? '예금주 확인 완료' : '확인 중', a.verified ? 'ok' : 'warn') }], 1)
          : ui.empty({ icon: 'card', text: s.payTiming === '주문할 때 결제' ? '정산 받을 계좌를 등록해 주세요' : '주문할 때 결제를 쓰면 정산 받을 계좌가 필요해요. 미리 등록해 둘 수 있어요' }),
      });
      const form = !A.open ? '' : ui.panel({
        title: a ? '새 정산 계좌' : '정산 계좌 등록',
        actions: html`${ui.button({ label: '닫기', size: 'sm', action: 'ac.close' })}${ui.button({ label: '저장', size: 'sm', variant: 'primary', action: 'ac.save' })}`,
        body: html`<div class="o-form">
          ${ui.field({ label: '은행', forId: 'ac-bank', control: ui.select({ id: 'ac-bank', value: A.bank, options: BANKS, placeholder: '은행 선택', w: 'm', on: 'ac.f', bad: !!A.err.bank }), error: A.err.bank })}
          ${ui.field({ label: '계좌번호', forId: 'ac-no', control: ui.input({ id: 'ac-no', value: A.no, w: 'l', num: true, max: 20, on: 'ac.f', bad: !!A.err.no }), error: A.err.no })}
          ${ui.field({ label: '예금주', forId: 'ac-holder', control: ui.input({ id: 'ac-holder', value: A.holder, w: 'm', max: 20, on: 'ac.f', bad: !!A.err.holder }), error: A.err.holder })}
          ${ui.field({ label: '통장 사본', control: html`<div class="o-doc">${A.doc ? html`<span class="o-doc-text" title="${A.doc}">${ui.icon('file', 16)}<span class="o-doc-name">${A.doc}</span></span>` : ''}<label class="btn btn-secondary btn-sm o-file">${ui.icon('upload', 14)}<span>${A.doc ? '다시 올리기' : '파일 올리기'}</span><input type="file" accept="image/*,.pdf" data-change="ac.doc"></label></div>`, error: A.err.doc })}
        </div>`,
      });
      const log = ui.panel({
        title: '정산 계좌 바꾼 이력', flush: true,
        body: html`<div class="table-scroll">${ui.table({
          label: '정산 계좌 변경 이력',
          columns: [
            { key: 'at', label: '일시', width: 184, tnum: true, render: (x) => fmt.dt(x.at) },
            { key: 'from', label: '이전 계좌', width: 200, render: (x) => x.from || '-' },
            { key: 'to', label: '새 계좌', width: 200 },
            { key: 'by', label: '바꾼 사람', width: 120 },
          ],
          rows: O.st.settleAccLog,
          empty: ui.empty({ text: '계좌를 등록하거나 바꾸면 여기에 남아요' }),
        })}</div>`,
      });
      return html`${cur}${form}${log}`;
  };
  O.settleAccActions = {
      'ac.open': () => { Object.assign(A, { open: true, bank: '', no: '', holder: O.store().owner, doc: null, err: {} }); App.dirty = true; App.render(); },
      'ac.close': () => { A.open = false; App.dirty = false; App.render(); },
      'ac.f': (el, v) => { const k = el.id.slice(3); A[k] = k === 'no' ? v.replace(/[^\d-]/g, '') : v; delete A.err[k]; if (k === 'bank') App.render(); },
      'ac.doc': (el) => { if (el.files && el.files[0]) { A.doc = el.files[0].name; delete A.err.doc; App.render(); } },
      'ac.save': async () => {
        A.err = {};
        if (!A.bank) A.err.bank = '은행을 골라 주세요';
        const digits = A.no.replace(/\D/g, '');
        if (!digits) A.err.no = '계좌번호를 넣어 주세요';
        else if (digits.length < 10) A.err.no = '계좌번호가 짧아요. 다시 확인해 주세요';
        if (!A.holder.trim()) A.err.holder = '예금주를 넣어 주세요';
        if (!A.doc) A.err.doc = '통장 사본을 올려 주세요';
        if (Object.keys(A.err).length) return App.render();
        const prev = O.st.settleAcc;
        const next = { bank: A.bank, last4: digits.slice(-4), holder: A.holder.trim(), at: App.TODAY, verified: true, doc: A.doc };
        if (prev) {
          const ok = await App.modal({ title: '정산 계좌를 바꿀까요?', body: `다음 입금부터 ${App.ro(`${next.bank} ****${next.last4}`)} 보내 드려요`, ok: '바꾸기', cancel: '닫기' });
          if (!ok) return;
        }
        O.st.settleAccLog.unshift({ id: 'AL' + Date.now(), at: App.nowStamp(), from: prev ? `${prev.bank} ****${prev.last4}` : null, to: `${next.bank} ****${next.last4}`, by: `${O.store().owner} 사장님` });
        O.st.settleAcc = next; O.save();
        O.set({ settleAcc: `${next.bank} ****${next.last4}` });
        O.log('상태 변경', `사장님이 정산 계좌를 ${prev ? '바꿨어요' : '등록했어요'} (${next.bank} ****${next.last4})`);
        A.open = false; App.dirty = false; App.toast(prev ? '정산 계좌를 바꿨어요' : '정산 계좌를 등록했어요'); App.render();
      },
  };
})();
