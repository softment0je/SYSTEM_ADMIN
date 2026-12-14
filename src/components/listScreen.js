/* 목록 화면 틀: 상세 검색 + 상태 칩 + 표 카드(안쪽 스크롤) + 쪽 넘김.
   표의 열 값은 웬만하면 모두 검색 조건으로 쓸 수 있게 filters 에 같이 적는다.

   filters 항목: { key, label, type: text|select|date|num, get(row), options, w, placeholder, span, tip, suffix, test(row, v) }
     text 는 부분 일치, select 는 같은 값, date/num 은 범위(부터~까지)
   chips: { items, test(row, chip) }   rows(): 원본 배열   columns(): 표 열 */
(function () {
  const { html, ui } = App;

  App.listScreen = (cfg) => {
    const id = cfg.id;
    const keysOf = (f) => (f.type === 'date' || f.type === 'num' ? [f.key + 'From', f.key + 'To'] : [f.key]);
    const empty = () => Object.fromEntries(cfg.filters.flatMap(keysOf).map((k) => [k, '']));
    /* d 는 칸에 넣고 있는 조건, f 는 '검색'을 눌러 적용한 조건 */
    const L = { f: empty(), d: empty(), open: cfg.open !== false, chip: cfg.chips ? cfg.chips.items[0] : null, page: 1 };
    const count = () => Object.values(L.f).filter((v) => v !== '').length;
    const dirty = () => JSON.stringify(L.d) !== JSON.stringify(L.f);
    const numOr = (v) => (v === '' || isNaN(Number(v)) ? null : Number(v));

    function pass(row) {
      return cfg.filters.every((f) => {
        if (f.type === 'date' || f.type === 'num') {
          const a = L.f[f.key + 'From'], b = L.f[f.key + 'To'];
          if (a === '' && b === '') return true;
          if (f.test) return f.test(row, [a, b]);
          const v = f.get(row);
          if (v == null || v === '') return false;
          if (f.type === 'num') { const x = Number(v); return (numOr(a) == null || x >= numOr(a)) && (numOr(b) == null || x <= numOr(b)); }
          const d = String(v).slice(0, 10);
          return (!a || d >= a) && (!b || d <= b);
        }
        const v = L.f[f.key];
        if (v === '') return true;
        if (f.test) return f.test(row, v);
        const got = f.get(row);
        if (f.type === 'text') return String(got == null ? '' : got).toLowerCase().replace(/-/g, '').includes(v.trim().toLowerCase().replace(/-/g, ''));
        return String(got) === String(v);
      });
    }

    function field(f) {
      const fid = `${id}-${f.key}`;
      if (f.type === 'date' || f.type === 'num') {
        const a = L.d[f.key + 'From'], b = L.d[f.key + 'To'];
        const bad = f.type === 'date' ? a && b && a > b : numOr(a) != null && numOr(b) != null && numOr(a) > numOr(b);
        return ui.field({ label: f.label, tip: f.tip, control: ui.range({ from: fid + 'From', to: fid + 'To', values: [a, b], type: f.type === 'date' ? 'date' : 'text', w: f.w || (f.type === 'date' ? 's' : 'xs'), suffix: f.suffix, on: 'list.f', max: f.type === 'num' ? 12 : null, error: bad ? (f.type === 'date' ? '시작일이 종료일보다 늦어요' : '최솟값이 최댓값보다 커요') : null }) });
      }
      if (f.type === 'select') {
        const options = typeof f.options === 'function' ? f.options(L.d) : f.options;
        return ui.field({ label: f.label, tip: f.tip, forId: fid, control: ui.select({ id: fid, value: L.d[f.key], w: f.w || 'm', placeholder: '전체', on: 'list.f', options }) });
      }
      return ui.field({ label: f.label, tip: f.tip, forId: fid, control: ui.input({ id: fid, value: L.d[f.key], w: f.w || 'm', max: f.max || 30, placeholder: f.placeholder, on: 'list.f' }) });
    }

    const screen = {
      menu: cfg.menu,
      title: cfg.title,
      state: L,
      filtered: () => ui.sortRows(cfg.rows().filter(pass), cfg.columns(), L.sort),
      onEnter(ctx) { L.page = 1; if (cfg.chips && ctx && ctx.query.chip && cfg.chips.items.includes(ctx.query.chip)) L.chip = ctx.query.chip; if (cfg.onEnter) cfg.onEnter(ctx, L); L.d = { ...L.f }; },
      render(ctx) {
        const base = App.viewRows(ctx, cfg.rows().filter(pass));
        const counts = cfg.chips ? Object.fromEntries(cfg.chips.items.map((c) => [c, base.filter((r) => cfg.chips.test(r, c)).length])) : null;
        const cols = cfg.columns();
        const rows = ui.sortRows(cfg.chips ? base.filter((r) => cfg.chips.test(r, L.chip)) : base, cols, L.sort);
        const size = App.pageSize(id, cfg.pageSize || 50);
        const pg = App.paginate(rows, L.page, size);
        L.page = pg.page;
        const noFilter = count() === 0 && (!cfg.chips || L.chip === cfg.chips.items[0]);
        const emptyState = ctx.view === 'empty' && noFilter
          ? ui.empty({ icon: cfg.emptyIcon || 'inbox', text: cfg.emptyText, action: cfg.emptyAction })
          : ui.empty({ icon: 'search', text: '조건에 맞는 항목이 없어요. 조건을 하나씩 풀어 보세요', action: ui.button({ label: '조건 초기화', action: 'list.reset' }) });
        return html`<div class="page">
          ${ui.pageHead({ title: cfg.title, tip: cfg.tip, actions: cfg.headActions ? cfg.headActions(ctx) : null })}
          ${cfg.above ? cfg.above(ctx) : ''}
          ${cfg.filters.length ? ui.searchPanel({ open: L.open, count: count(), dirty: dirty(), toggle: 'list.toggle', reset: 'list.reset', search: 'list.search', items: cfg.filters.map((f) => ({ field: field(f), span: f.span || (f.type === 'date' ? 2 : null) })) }) : ''}
          ${cfg.chips || cfg.listBarRight || cfg.rowActions ? html`<div class="list-bar">${cfg.chips ? ui.chips({ items: cfg.chips.items, active: L.chip, action: 'list.chip', counts }) : html`<span></span>`}<div class="btn-group">${cfg.listBarRight ? cfg.listBarRight(rows) : ''}${cfg.rowActions ? ui.pickBar({ id, rows, rowKey: cfg.rowKey, actions: cfg.rowActions(ctx) }) : ''}</div></div>` : ''}
          ${ui.tableCard({
            key: id, viewport: cfg.viewport !== false,
            table: ui.table({ columns: cols, sort: { key: L.sort && L.sort.key, dir: L.sort && L.sort.dir, action: 'list.sort' }, rows: pg.rows, rowKey: cfg.rowKey, sticky: cfg.sticky || 1, rowHref: cfg.rowHref, pick: cfg.rowActions ? id : null, seqStart: (pg.page - 1) * (cfg.pageSize || 50), empty: emptyState, label: cfg.title, select: cfg.select ? cfg.select(pg.rows) : null, foot: cfg.foot ? cfg.foot(rows) : null }),
            total: rows.length, page: pg.page, pages: pg.pages, pageAction: 'list.page', size, sizeAction: 'list.size', footLeft: cfg.footLeft ? cfg.footLeft(rows) : null,
          })}
          ${cfg.below ? cfg.below(ctx) : ''}
        </div>`;
      },
      actions: {
        'list.f': (el, v) => { L.d[el.id.slice(id.length + 1)] = v; if (el.tagName === 'SELECT') App.render(); },
        'list.search': () => { L.f = { ...L.d }; L.page = 1; App.render(); },
        'list.toggle': () => { L.open = !L.open; App.render(); },
        'list.reset': () => { L.f = empty(); L.d = empty(); if (cfg.chips) L.chip = cfg.chips.items[0]; L.page = 1; App.render(); },
        'list.chip': (el, v) => { L.chip = v; L.page = 1; App.render(); },
        'list.size': (el) => { App.setPageSize(id, el.value); L.page = 1; App.render(); },
        'list.sort': (el, key) => { L.sort = { key, dir: L.sort && L.sort.key === key && L.sort.dir === 'desc' ? 'asc' : 'desc' }; L.page = 1; App.render(); },
        'list.page': (el, v) => { L.page = Number(v); App.render(); const sc = document.querySelector(`[data-keep-scroll="${id}"]`); if (sc) sc.scrollTop = 0; },
        ...(cfg.actions || {}),
      },
    };
    return screen;
  };
})();
