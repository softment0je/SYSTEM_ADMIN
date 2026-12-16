/* 홈: 사용까지 남은 단계(둘러보기), 오늘 주문 및 매출, 이용료, 공지 */
(function () {
  const { html, ui, fmt } = App;
  const O = App.owner;
  const D = App.data;

  /* 사장님에게 보이는 운영 단계. 단계 이름은 관리자사이트와 같고, 단계마다 사장님이 할 일을 붙인다 */
  function stepRows(s) {
    const st = O.st;
    const dl = D.deliveries.find((d) => d.store === s.code);
    const first = O.orders.length ? O.orders[O.orders.length - 1] : null;
    const info = [
      { sub: `가입일 ${fmt.date(s.createdAt)}` },
      { sub: st.bizDoc ? '사업자등록증을 올렸어요' : '사업자등록증을 올리면 QR카드를 보내 드려요', link: st.bizDoc ? null : { label: '올리기', href: '#/store' } },
      { sub: s.payTiming === '주문할 때 결제' ? '주문할 때 결제 및 나중에 결제' : '나중에 결제' },
      { sub: st.menus.length ? `메뉴 ${st.menus.length}개를 등록했어요` : '메뉴를 등록해 주세요', link: st.menus.length ? null : { label: '메뉴판 만들기', href: '#/menu' } },
      O.corp(s) ? { sub: `${O.corp(s).name}에서 이용료를 한꺼번에 내요` } : { sub: s.payMethod ? `${App.josa(s.payMethod, '을', '를')} 등록했어요` : '이용료를 낼 카드를 등록해 주세요', link: s.payMethod ? null : { label: '카드 등록', href: '#/billing' } },
      /* 신청하지 않은 매장에 '확인하고 있어요'를 보이지 않는다. 포장 및 픽업 매장은 신청해야 할 단계로 보여 준다 (2026-12-16 A16) */
      { sub: s.stages[5] === 'na' ? '손님이 주문할 때 결제받으려면 신청할 수 있어요' : st.prepay && st.prepay.status === '계약 완료' ? '손님이 주문할 때 결제할 수 있어요' : st.prepay ? '신청을 확인하고 있어요' : '포장 및 픽업 주문은 주문할 때 결제를 신청하면 받을 수 있어요', link: s.stages[5] === 'na' || !st.prepay ? { label: '신청하기', href: '#/billing?tab=prepay' } : null },
      { sub: s.installDate ? `설치일 ${fmt.date(s.installDate)}` : dl ? `QR카드 ${dl.status}${dl.invoice ? ` (${dl.courier} ${dl.invoice})` : ''}` : s.visit ? `${fmt.date(s.visit.date)} ${s.visit.time}에 설치 및 사용 교육을 해요` : 'QR카드를 준비하고 있어요. 배송과 사용 교육 일정이 정해지면 여기에 보여요' },
      { sub: first ? `첫 주문일 ${fmt.date(first.date)}` : s.installDate ? '첫 주문을 기다리고 있어요' : '설치를 마치면 첫 주문을 받을 수 있어요' },
    ];
    const now = App.stageInfo(s.stages).now;
    /* 5번 단계: 가입 때 먼저/나중에 결제를 고르지 않으므로 '해당 없음'으로 정하지 않고 '선택'으로 둔다. 진행률에는 세지 않는다. 주문을 받지 않는 매장만 해당 없음 (2026-12-11) */
    const opt = (v, i) => i === 5 && v !== 'done' && s.opForm !== '비주문형' && s.payTiming !== '주문할 때 결제';
    /* 6단계는 사장님이 이름만 보고 무엇을 신청하는지 알게 풀어 쓰고, 나중에 결제만 쓰는 매장에는 하지 않아도 되는 단계임을 함께 적는다 (2026-12-11) */
    const NAME = { 5: '주문할 때 결제(선불) 기능 신청' };
    return App.stageList(s.stages).map(({ i, no, v }) => ({ i, no, name: NAME[i] || App.STAGES[i], v, now: i === now, opt: opt(v, i), note: opt(v, i) ? '손님이 매장에서 계산하는 후불 전용 매장은 신청하지 않아도 돼요' : '', ...info[i] }));
  }

  /* 단계 번호 자리에 상태를 그림으로: 마침은 채운 원에 체크, 지금 할 일은 파란 테두리 번호, 남은 단계는 회색 번호, 해당 없음은 점선 원에 가로줄 */
  const mark = (r) => {
    const label = r.opt ? '고를 수 있는 단계' : r.v === 'done' ? '마친 단계' : r.v === 'na' ? '해당 없는 단계' : r.now ? '지금 할 단계' : '남은 단계';
    const inner = r.opt ? r.no : r.v === 'done' ? ui.icon('check', 14) : r.v === 'na' ? App.raw('<i class="o-mark-dash"></i>') : r.no;
    return html`<span class="o-mark is-${r.opt ? 'wait' : r.v === 'done' ? 'done' : r.v === 'na' ? 'na' : r.now ? 'now' : 'wait'}" style="--i:${r.no - 1}" role="img" aria-label="${r.no}단계 ${label}">${inner}</span>`;
  };

  /* 진행률 요약: 마친 단계 비율과 응원 문구로 다음 단계를 북돋운다. 해당 없는 단계는 세지 않는다 */
  const cheer = (info) => {
    const pct = Math.round((info.done / info.total) * 100);
    const msg = pct >= 100 ? '모든 준비를 마쳤어요. 이제 주문을 받을 수 있어요!'
      : pct >= 75 ? '거의 다 왔어요. 조금만 더 하면 주문을 받을 수 있어요!'
        : pct >= 50 ? '절반을 넘었어요. 이대로 이어 가 보세요!'
          : pct >= 25 ? '잘하고 있어요. 하나씩 채워 가 보세요!'
            : '좋은 출발이에요. 하나씩 함께 채워 가요!';
    return html`<div class="o-cheer${H.anim ? ' is-anim' : ''}${pct >= 100 ? ' is-full' : ''}"><b class="o-cheer-pct tnum"><i class="o-num" data-to="${pct}">${H.anim ? 0 : pct}</i><span>%</span></b><div class="o-cheer-body"><p class="o-cheer-msg">${msg}</p><div class="progress"><i style="width:${pct}%"></i></div><p class="o-cheer-sub tnum">${info.total}단계 중 ${info.done}단계 완료</p></div></div>`;
  };

  /* 홈에 들어올 때 한 번만 움직인다. 다른 동작으로 화면을 다시 그릴 때는 움직이지 않는다 */
  const H = { anim: false };
  const reduce = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function countUp() {
    const el = document.querySelector('.o-cheer .o-num');
    if (!el) return;
    const to = Number(el.dataset.to);
    const t0 = performance.now();
    const dur = 1200;
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* 단계를 누르면 그 단계를 처리하는 화면으로 간다. 줄 안의 버튼은 버튼 주소로 간다 */
  const GO = ['#/me', '#/store', '#/billing?tab=prepay', '#/menu', '#/billing', '#/billing', '#/store/qr', '#/orders'];
  App.actions['hm.go'] = (el, v, ev) => {
    const btn = ev && ev.target.closest && ev.target.closest('a[href]');
    App.go(btn && el.contains(btn) ? btn.getAttribute('href') : el.dataset.href);
  };

  App.screens.home = {
    title: '홈',
    onEnter() { H.anim = !reduce(); H.played = false; },
    render() {
      if (H.played) H.anim = false;
      else if (H.anim) { H.played = true; setTimeout(countUp, 0); }
      const s = O.store();
      const st = O.st;
      const info = App.stageInfo(s.stages);
      const steps = ui.panel({
        title: info.nowName ? '사용까지 남은 단계' : '운영 단계',
        body: html`${cheer(info)}<div class="steps o-steps${H.anim ? ' is-anim' : ''}">${stepRows(s).map((r) => html`<div class="step o-step is-link${r.now && !r.opt ? ' is-now' : ''}${r.v === 'na' && !r.opt ? ' is-na' : ''}" role="link" tabindex="0" data-action="hm.go" data-enter="hm.go" data-href="${GO[r.i]}" aria-label="${r.name} 화면으로 가기">${mark(r)}<div class="o-step-text"><span class="step-name">${r.name}</span>${r.note ? html`<span class="o-step-note">${r.note}</span>` : ''}</div><span class="o-step-badge">${r.v === 'done' ? ui.badge('완료') : r.opt ? ui.badge('선택 사항') : r.v === 'na' ? ui.badge('안 해도 돼요', 'neutral') : r.now ? ui.badge('지금 할 일') : ''}</span><span class="o-step-act">${r.link && (r.v !== 'na' || r.opt) ? ui.button({ label: r.link.label, size: 'sm', variant: r.now && !r.link.ghost ? 'primary' : 'secondary', href: r.link.href }) : ''}</span><span class="o-step-go">${ui.icon('chevronRight', 16)}</span></div>`)}</div>`,
      });

      const today = O.orders.filter((o) => o.date === App.TODAY && o.status !== '취소');
      const prog = O.inProgress();
      const todayBody = s.installDate
        ? html`<div class="o-stats">${[
          ['오늘 주문', fmt.num(today.length) + '건'], ['오늘 매출', fmt.won(today.reduce((t, o) => t + o.amount, 0))], ['진행 중 주문', fmt.num(prog.length) + '건'],
        ].map(([k, v]) => html`<div class="o-stat"><span>${k}</span><b class="tnum">${v}</b></div>`)}</div>`
        : (() => {
          /* 설치 전: 운영팀이 정한 배송 및 사용 교육 일정을 보여 준다 (기준서 설치 단계) */
          const dl = D.deliveries.find((d) => d.store === s.code);
          const v = s.visit;
          const wd = (d) => `${fmt.date(d)} (${'일월화수목금토'[new Date(d).getDay()]})`;
          return ui.kv([
            { label: 'QR카드 배송', value: dl ? `${dl.status}${dl.invoice ? `, ${dl.courier} ${dl.invoice}` : ''}` : '준비하고 있어요' },
            { label: '설치 및 사용 교육', value: v ? html`<b class="tnum">${wd(v.date)} ${v.time}</b>` : '날짜가 정해지면 여기에 보여요' },
            { label: '방문 장소', value: v ? (O.st.profile && O.st.profile.address) || s.address || '매장' : '-' },
          ], 1);
        })();

      const free = s.payStatus === '무료 기간';
      const fee = ui.panel({
        title: '이용료', actions: ui.button({ label: '이용료 및 결제', size: 'sm', href: '#/billing' }),
        body: O.corp(s) ? ui.kv([
          { label: '요금제', value: s.plan ? `${s.plan.name} 월 ${fmt.won(s.plan.price)}` : s.billingType },
          { label: '이용료 내는 곳', value: `${O.corp(s).name}에서 한꺼번에 내요` },
        ], 1) : ui.kv([
          { label: '요금제', value: s.plan ? `${s.plan.name} 월 ${fmt.won(s.plan.price)}` : s.billingType },
          { label: '이용료 상태', value: s.installDate ? ui.badge(s.payStatus) : html`<span>${App.freeLine(s)}</span>` },
          { label: s.installDate && App.stopOf(s) ? '이용료 결제' : free ? '무료 기간 끝' : '다음 결제일', value: !s.installDate ? '설치 후 정해져요' : App.stopOf(s) ? '사용이 중지된 동안에는 결제되지 않아요' : s.conv && !s.conv.signedAt ? '이용 계약을 마친 날' : fmt.date(free ? App.addDays(s.freeEnd, -1) : s.nextPay), num: true },
        ], 1),
      });

      const notices = D.notices.filter((n) => n.status === '게시' && (n.to === '사장님' || n.to === '모두')).slice(0, 4);
      const nt = ui.panel({
        title: '공지사항', actions: ui.button({ label: '전체 보기', size: 'sm', href: '#/notices' }), flush: true,
        body: html`<div class="o-list">${notices.map((n) => html`<a class="o-list-row" href="#/notices/${n.id}">${ui.badge(n.cat, n.cat === '서비스 장애' ? 'bad' : 'neutral')}<span class="o-list-title">${n.title}</span><span class="o-list-date tnum">${fmt.date(n.postedAt)}</span></a>`)}</div>`,
      });

      const todos = [];
      if (s.brandInvite) todos.push([`${s.brandInvite.brandName} 브랜드에서 소속 동의를 요청했어요`, '#/store', '확인하기']);
      const fx = O.docFix();
      if (fx) todos.push([`${fx.docs.join(', ')} 다시 올려 주세요`, fx.docs.includes('사업자등록증') ? '#/store' : '#/billing?tab=prepay', '다시 올리기']);
      if (!st.bizDoc) todos.push(['사업자등록증을 올리면 QR카드를 보내 드려요', '#/store', '올리기']);
      if (!st.settleAcc && s.payTiming === '주문할 때 결제') todos.push(['정산 받을 계좌를 등록해 주세요', '#/me', '계좌 등록']);
      if (!s.naver) todos.push(['네이버 플레이스를 연결하면 손님이 영수증 없이 리뷰를 쓸 수 있어요', '#/store/naver', '연결하기']);
      else if (s.naver.status !== '연결 완료') todos.push(['네이버 플레이스를 다시 연결해 주세요', '#/store/naver', '다시 연결']);
      if (s.installDate && !D.qrs.some((q) => q.store === s.code && q.status === '연결됨')) todos.push(['받은 QR카드를 테이블이나 매장에 연결해 주세요', '#/store/qr', '연결하기']);

      return O.page({
        title: `${s.owner} 사장님, 안녕하세요`,
        body: html`<div class="two-col o-home"><div class="stack">${steps}</div><div class="stack">${ui.panel({ title: s.installDate ? '오늘' : '설치 일정', actions: s.installDate ? ui.button({ label: '주문 내역', size: 'sm', href: '#/orders' }) : '', body: todayBody })}${todos.length ? ui.panel({ title: '챙겨 주세요', flush: true, body: html`<div class="o-list">${todos.map(([t, h, l]) => html`<div class="o-list-row"><span class="o-list-title">${t}</span>${ui.button({ label: l, size: 'sm', href: h })}</div>`)}</div>` }) : ''}${fee}${nt}</div></div>${O.salesOverview()}`,
      });
    },
  };
})();
