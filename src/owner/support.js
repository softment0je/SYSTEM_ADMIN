/* 공지사항(읽기만), 혜택 및 리뷰 자리. 1:1 문의는 없앰 (2026-12-14)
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
        if (!n) return O.page({ title: '공지사항', back, lines: false, body: html`<div class="panel state-panel">${ui.empty({ icon: 'search', text: '목록에서 공지를 골라 주세요' })}</div>` });
        return O.page({
          title: n.title, back, lines: false, badges: ui.badge(n.cat, n.cat === '서비스 장애' ? 'bad' : 'neutral'),
          body: html`<p class="o-meta tnum">${fmt.date(n.postedAt)} 게시</p><article class="o-article">${raw(n.body)}</article>`,
        });
      }
      const all = mine();
      const cats = ['전체'].concat(D.noticeCats);
      const counts = Object.fromEntries(cats.map((c) => [c, c === '전체' ? all.length : all.filter((n) => n.cat === c).length]));
      const list = all.filter((n) => N.cat === '전체' || n.cat === N.cat);
      const pg = App.paginate(App.presort('공지사항', list), N.page, 20);
      const table = ui.table({
        label: '공지사항', rowHref: (n) => '#/notices/' + n.id,
        columns: [
          ui.seqCol(),
          { key: 'cat', label: '분류', width: 120, render: (n) => ui.badge(n.cat, n.cat === '서비스 장애' ? 'bad' : 'neutral') },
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
