/* 공지사항(읽기만), 1:1 문의, 혜택 및 리뷰 자리
   공지는 관리자사이트에서 사장님 또는 모두에게 게시한 것만 보인다
   쿠폰, 스탬프 및 포인트, 멤버십, 리뷰는 기준서에서 '세부 기획에서 정함'이라 자리만 둔다 */
(function () {
  const { html, ui, fmt, raw } = App;
  const O = App.owner;
  const D = App.data;

  const mine = () => D.notices.filter((n) => n.status === '게시' && (n.to === '사장님' || n.to === '모두')).sort((a, b) => (a.postedAt < b.postedAt ? 1 : -1));
  const N = { cat: '전체', page: 1 };
  App.screens.notices = {
    title: '공지사항',
    render(ctx) {
      if (ctx.params.id) {
        const n = mine().find((x) => x.id === ctx.params.id);
        const back = { href: '#/notices', label: '공지사항' };
        if (!n) return O.page({ title: '공지사항', back, lines: false, body: html`<div class="panel state-panel">${ui.empty({ icon: 'search', text: '이 공지는 지금 볼 수 없어요. 목록에서 다른 공지를 골라 주세요' })}</div>` });
        return O.page({
          title: n.title, back, lines: false, badges: ui.badge(n.cat, n.cat === '서비스 장애' ? 'bad' : 'neutral'),
          body: html`<p class="o-meta tnum">${fmt.date(n.postedAt)} 게시</p><article class="o-article">${raw(n.body)}</article>`,
        });
      }
      const all = mine();
      const cats = ['전체'].concat(D.noticeCats);
      const counts = Object.fromEntries(cats.map((c) => [c, c === '전체' ? all.length : all.filter((n) => n.cat === c).length]));
      const list = all.filter((n) => N.cat === '전체' || n.cat === N.cat);
      const pg = App.paginate(list, N.page, 20);
      const table = ui.table({
        label: '공지사항', rowHref: (n) => '#/notices/' + n.id,
        columns: [
          ui.seqCol(),
          { key: 'cat', label: '분류', width: 112, render: (n) => ui.badge(n.cat, n.cat === '서비스 장애' ? 'bad' : 'neutral') },
          { key: 'title', label: '제목', width: 320, grow: true, render: (n) => html`<a class="cell-link" href="#/notices/${n.id}">${n.title}</a>` },
          { key: 'postedAt', label: '게시일', width: 112, tnum: true, render: (n) => fmt.date(n.postedAt) },
        ],
        rows: pg.rows, seqStart: (pg.page - 1) * 20,
        empty: ui.empty({ text: '이 분류에 공지가 올라오면 여기에 보여요' }),
      });
      return O.page({ title: '공지사항', lines: false, body: ui.tableCard({ toolbar: ui.chips({ items: cats, active: N.cat, action: 'nt.cat', counts }), table, total: list.length, page: pg.page, pages: pg.pages, pageAction: 'nt.page', key: 'notices' }) });
    },
    actions: { 'nt.cat': (el, v) => { N.cat = v; N.page = 1; App.render(); }, 'nt.page': (el, v) => { N.page = Number(v); App.render(); } },
  };

  /* ---------- 1:1 문의 ---------- */
  const KINDS = ['이용료 및 결제', '주문 및 매출', '정산', '메뉴 및 주문 화면', 'QR카드', '주문접수앱', '해지', '기타'];
  const Q = { form: null, open: null };
  App.screens.inquiry = {
    title: '1:1 문의',
    onEnter() { Q.form = null; Q.open = null; },
    render() {
      const list = O.st.inquiries;
      const table = ui.table({
        label: '1:1 문의',
        columns: [
          { key: 'at', label: '문의일', width: 144, tnum: true, render: (x) => fmt.dt(x.at) },
          { key: 'kind', label: '분류', width: 144 },
          { key: 'title', label: '제목', width: 280, grow: true, render: (x) => html`<button type="button" class="cell-link" data-action="iq.open" data-value="${x.id}">${x.title}</button>` },
          { key: 'status', label: '상태', width: 112, render: (x) => ui.badge(x.status, x.status === '답변 완료' ? 'ok' : 'warn') },
        ],
        rows: list,
        empty: ui.empty({ text: '궁금한 점을 남기면 답변을 여기서 볼 수 있어요. 급한 일은 고객센터 카카오톡으로 바로 물어볼 수 있어요' }),
      });
      const f = Q.form;
      const form = !f ? '' : ui.panel({
        title: '문의 남기기',
        actions: html`${ui.button({ label: '닫기', size: 'sm', action: 'iq.close' })}${ui.button({ label: '문의 남기기', size: 'sm', variant: 'primary', action: 'iq.save' })}`,
        body: html`<div class="o-form">
          ${ui.field({ label: '분류', forId: 'iq-kind', control: ui.select({ id: 'iq-kind', value: f.kind, options: KINDS, placeholder: '분류 고르기', w: 'm', on: 'iq.f', bad: !!f.err.kind }), error: f.err.kind })}
          ${ui.field({ label: '제목', forId: 'iq-title', control: ui.input({ id: 'iq-title', value: f.title, w: 'xl', max: 50, on: 'iq.f', bad: !!f.err.title }), error: f.err.title })}
          ${ui.field({ label: '내용', forId: 'iq-body', control: ui.textarea({ id: 'iq-body', value: f.body, rows: 6, w: 'xl', max: 1000, on: 'iq.f', label: '내용' }), error: f.err.body })}
          <p class="o-help">답변은 이 화면과 알림톡으로 알려 드려요</p>
        </div>`,
      });
      const o = Q.open && list.find((x) => x.id === Q.open);
      const view = !o ? '' : ui.panel({
        title: o.title, actions: ui.button({ label: '닫기', size: 'sm', action: 'iq.hide' }),
        body: html`${ui.kv([{ label: '분류', value: o.kind }, { label: '문의일', value: fmt.dt(o.at), num: true }, { label: '상태', value: ui.badge(o.status, o.status === '답변 완료' ? 'ok' : 'warn') }], 3)}<p class="o-pre">${o.body}</p>${o.answer ? html`<h3 class="sub-title">답변</h3><p class="o-pre">${o.answer}</p>` : html`<p class="o-help">운영팀이 확인하고 답변을 남겨요</p>`}`,
      });
      return O.page({
        title: '1:1 문의',
        actions: f ? '' : ui.button({ label: '문의 남기기', icon: 'plus', variant: 'primary', action: 'iq.new' }),
        body: html`${form}${view}${ui.tableCard({ table, total: list.length, key: 'inq' })}`,
      });
    },
    actions: {
      'iq.new': () => { Q.form = { kind: '', title: '', body: '', err: {} }; Q.open = null; App.dirty = true; App.render(); },
      'iq.close': () => { Q.form = null; App.dirty = false; App.render(); },
      'iq.f': (el, v) => { const k = el.id.slice(3); Q.form[k] = v; delete Q.form.err[k]; if (k === 'kind') App.render(); },
      'iq.save': () => {
        const f = Q.form;
        f.err = {};
        if (!f.kind) f.err.kind = '분류를 골라 주세요';
        if (!f.title.trim()) f.err.title = '제목을 넣어 주세요';
        if (!f.body.trim()) f.err.body = '내용을 넣어 주세요';
        if (Object.keys(f.err).length) return App.render();
        O.st.inquiries.unshift({ id: 'IQ' + Date.now(), at: App.nowStamp(), kind: f.kind, title: f.title.trim(), body: f.body.trim(), status: '답변 대기', answer: null });
        O.save();
        O.log('상담', `사장님이 1:1 문의를 남겼어요 (${f.kind}: ${f.title.trim()})`);
        Q.form = null; App.dirty = false; App.toast('문의를 남겼어요. 답변이 오면 알림톡으로 알려 드려요'); App.render();
      },
      'iq.open': (el, id) => { Q.open = id; Q.form = null; App.render(); },
      'iq.hide': () => { Q.open = null; App.render(); },
    },
  };

  /* ---------- 혜택 및 리뷰: 세부 기획 전 ---------- */
  const SOON = {
    coupon: ['쿠폰', '손님에게 줄 할인 쿠폰을 만들고 쓴 내역을 볼 수 있어요'],
    stamp: ['스탬프 및 포인트', '주문할 때마다 스탬프나 포인트를 쌓아 주고 혜택으로 바꿔 줄 수 있어요'],
    membership: ['멤버십', '단골 손님을 회원으로 모으고 등급별 혜택을 줄 수 있어요'],
    review: ['리뷰', '손님이 남긴 리뷰를 보고 답글을 달 수 있어요'],
  };
  Object.entries(SOON).forEach(([k, [title, text]]) => {
    App.screens[k] = {
      title,
      render() {
        /* 꺼 둔 기능은 주소로 들어와도 홈으로 돌려보낸다 */
        if (!App.ownerOn(k)) { setTimeout(() => { location.hash = '#/home'; }); return ''; }
        return O.page({ title, lines: false, badges: ui.badge('준비 중', 'neutral'), body: html`<div class="panel state-panel">${ui.empty({ icon: 'megaphone', text: `${text}. 세부 기획을 정한 뒤 열어요` })}</div>` });
      },
    };
  });
})();
