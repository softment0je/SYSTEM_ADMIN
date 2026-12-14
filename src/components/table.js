/* 표, 표 카드, 페이지 번호
   기본 열은 좌우 스크롤 없이 들어오게 너비를 잡고, 열을 더 켜면 좌우 스크롤을 허용한다.
   제목 행과 식별 열(sticky 개수만큼 앞 열)은 고정한다. 금액과 수량(num)은 오른쪽 정렬 */
(function () {
  const { html, attrs, fmt } = App;
  const ui = App.ui;

  /* 매장이 나오는 표의 공통 앞 열: 순번, 매장식별코드, 기업, 브랜드명, 매장명 (2026-12-08 결정. 매장 목록과 같은 순서) */
  ui.seqCol = () => ({ key: 'seq', label: '순번', width: 56, num: true, seq: true });
  ui.storeCols = (codeOf, hrefOf) => {
    const st = (r) => { const c = codeOf(r); return c ? App.storeBy(c) : null; };
    return [
      { key: 'storeCode', label: '매장식별코드', width: 112, tnum: true, render: (r) => codeOf(r) || '-' },
      { key: 'storeCompany', label: '기업', width: 128, render: (r) => { const s = st(r); return s ? App.company(App.brand(s.brandId).companyId).name : '-'; } },
      { key: 'storeBrand', label: '브랜드명', width: 112, render: (r) => { const s = st(r); return s ? App.brand(s.brandId).name : '-'; } },
      { key: 'storeName', label: '매장명', width: 176, title: (r) => { const s = st(r); return s ? s.name : null; },
        render: (r) => { const s = st(r); if (!s) return codeOf(r) ? codeOf(r) : '-'; const h = hrefOf ? hrefOf(r) : null; return h ? html`<a class="cell-link" href="${h}">${s.name}</a>` : s.name; } },
    ];
  };

  /* 매장 열(매장식별코드, 기업, 브랜드명, 매장명)을 보여 주는 목록은 같은 항목으로 검색할 수 있게 한다 (2026-12-11) */
  ui.storeFilters = (codeOf) => {
    const st = (r) => { const c = codeOf(r); return c ? App.storeBy(c) : null; };
    const brandOf = (r) => { const s = st(r); return s ? App.brand(s.brandId) : null; };
    return [
      { key: 'storeCode', label: '매장식별코드', type: 'text', get: (r) => codeOf(r) || '', w: 's' },
      { key: 'storeCompany', label: '기업', type: 'select', options: () => [...new Set(App.data.companies.map((c) => c.name))], get: (r) => { const b = brandOf(r); return b ? App.company(b.companyId).name : ''; }, w: 's' },
      { key: 'storeBrand', label: '브랜드', type: 'select', options: () => [...new Set(App.data.brands.map((b) => b.name))], get: (r) => { const b = brandOf(r); return b ? b.name : ''; }, w: 's' },
      { key: 'store', label: '매장명', type: 'text', get: (r) => { const s = st(r); return s ? s.name : ''; } },
    ];
  };

  /* 날짜 열 정렬: 제목을 누르면 최신순과 오래된순을 오간다 (2026-12-11)
     열에 sortVal이 있거나, 값이 2026-12-11 꼴 날짜면 정렬할 수 있다 */
  const DATE_RE = /^\d{4}[-.]\d{2}[-.]\d{2}/;
  const rawOf = (c, r) => (c.sortVal ? c.sortVal(r) : r[c.key]);
  ui.sortableCols = (cols, rows) => cols.filter((c) => c && !c.seq && c.sortable !== false && (c.sortVal || rows.some((r) => DATE_RE.test(String(rawOf(c, r) || '')))));
  ui.sortRows = (rows, cols, sort) => {
    const c = sort && cols.find((x) => x && x.key === sort.key);
    if (!c) return rows;
    const v = (r) => String(rawOf(c, r) || '').replace(/\./g, '-');
    return [...rows].sort((a, b) => (v(a) < v(b) ? 1 : v(a) > v(b) ? -1 : 0) * (sort.dir === 'asc' ? -1 : 1));
  };
  App.state.tsort = App.state.tsort || {};
  /* 페이지를 나누는 표는 나누기 전에 App.presort로 전체를 정렬한다. 열 정의는 직전에 그린 표에서 가져온다 */
  const tcols = {};
  App.presort = (label, rows) => { const s = App.state.tsort[label]; return s && tcols[label] ? ui.sortRows(rows, tcols[label], s) : rows; };
  App.actions['tbl.sort'] = (el, v) => {
    const [label, key] = v.split('|');
    const cur = App.state.tsort[label];
    App.state.tsort[label] = { key, dir: cur && cur.key === key && cur.dir === 'desc' ? 'asc' : 'desc' };
    if (App.ctx && App.screens[App.ctx.screen] && App.screens[App.ctx.screen].onSort) App.screens[App.ctx.screen].onSort();
    App.render();
  };

  /* 행 고르기 (2026-12-14): 모든 행에 같은 버튼을 반복해 달지 않는다. 행을 하나 고르고 표 위 버튼으로 그 행을 바꾼다.
     ui.table({ pick: '표 이름' }) 으로 고르는 칸을 켜고, ui.pickBar 로 표 위 버튼을 그린다. 버튼 값은 고른 행의 키 */
  App.state.pick = App.state.pick || {};
  App.actions['tbl.pick'] = (el) => { const v = el.dataset.pick || el.dataset.value; const i = v.indexOf('|'); App.state.pick[v.slice(0, i)] = v.slice(i + 1); App.render(); };
  ui.picked = (id, rows, rowKey = 'id') => { const k = App.state.pick[id]; return k == null ? null : rows.find((r) => String(r[rowKey]) === String(k)) || null; };
  ui.pickBar = ({ id, rows, rowKey = 'id', actions }) => {
    const r = ui.picked(id, rows, rowKey);
    return html`<div class="btn-group pick-bar">${actions.filter(Boolean).map((a) => {
      const off = !r || (a.disabled ? a.disabled(r) : false);
      const why = !r ? '표에서 행을 먼저 골라 주세요' : a.why ? a.why(r) : null;
      return ui.button({ label: a.label, variant: a.variant, icon: a.icon, action: a.action, value: r ? String(r[rowKey]) : null, disabled: off, why });
    })}</div>`;
  };

  ui.table = ({ columns, rows, rowHref, rowKey = 'id', sticky = 0, empty, select, foot, rowClass, label, seqStart = 0, sort, pick, noSeq }) => {
    let cols = columns.filter(Boolean);
    /* 조회한 결과 안 순번은 모든 표의 맨 앞에 둔다 (2026-12-14). 식별 열 고정은 순번까지 함께 */
    let lead = 0;
    if (!noSeq && !cols.some((c) => c.seq)) { cols = [ui.seqCol(), ...cols]; if (sticky) sticky += 1; lead += 1; }
    if (pick) { cols = [{ key: '_pick', label: '', width: 44, pick: true, sortable: false }, ...cols]; if (sticky) sticky += 1; lead += 1; }
    /* 합계 줄은 앞에 더한 칸만큼 빈 칸을 채워 열을 맞춘다 */
    if (foot && lead) foot = App.raw(String(foot.s != null ? foot.s : foot).replace(/<tr([^>]*)>/g, `<tr$1>${'<td></td>'.repeat(lead)}`));
    const pickKey = pick ? App.state.pick[pick] : null;
    /* 정렬: 목록 화면은 페이지를 나누기 전에 정렬해서 sort를 넘기고, 나머지 표는 여기서 바로 정렬한다 */
    const sortCols = new Set(ui.sortableCols(cols, rows).map((c) => c.key));
    const own = !sort && label && sortCols.size;
    if (label) tcols[label] = cols;
    const cur = sort || (own ? App.state.tsort[label] : null);
    if (own && cur) rows = ui.sortRows(rows, cols, cur);
    const sortBtn = (c) => {
      const on = cur && cur.key === c.key;
      const dir = on ? cur.dir : null;
      return html`<button type="button" class="th-sort${on ? ' is-on' : ''}" data-action="${sort ? sort.action : 'tbl.sort'}" data-value="${sort ? c.key : `${label}|${c.key}`}" title="${dir === 'desc' ? '최신순으로 보고 있어요. 누르면 오래된순' : dir === 'asc' ? '오래된순으로 보고 있어요. 누르면 최신순' : '누르면 최신순으로 정렬해요'}">${c.label}${ui.icon(dir === 'asc' ? 'chevronUp' : 'chevronDown', 14)}${on ? html`<span class="th-sort-dir">${dir === 'asc' ? '오래된순' : '최신순'}</span>` : ''}</button>`;
    };
    const hasSel = !!select;
    const minWidth = cols.reduce((s, c) => s + (c.width || 120), 0) + (hasSel ? 44 : 0);
    const stickyN = sticky + (hasSel ? 1 : 0);
    /* 열은 정한 너비를 지켜 항목과 값이 멀어지지 않게 한다 (2026-12-11). 남는 너비는 맨 끝 글자 열(grow)이 받고,
       맨 끝이 grow 글자 열이 아니면 맨 끝 빈 열이 받는다. 숫자가 화면 오른쪽 끝으로 밀려나지 않는다 */
    const last = cols[cols.length - 1];
    const growCol = last && last.grow && !last.num ? last : null;
    const filler = !growCol;
    const colW = (c) => (c === growCol ? null : `width:${c.width || 120}px`);
    const cls = (c, idx) => [
      c.num ? 'num' : '', c.align === 'center' ? 'center' : '', c.tnum ? 'tnum' : '',
      idx < stickyN ? 'sticky' : '', idx === stickyN - 1 ? 'sticky-last' : '',
    ].filter(Boolean).join(' ') || null;
    const off = hasSel ? 1 : 0;
    const allOn = hasSel && rows.length > 0 && rows.every((r) => select.selected.has(r[rowKey]));

    const head = html`<thead><tr>${hasSel ? html`<th ${attrs({ class: cls({}, 0), style: 'width:44px' })}>${ui.checkbox({ checked: allOn, on: select.allAction, ariaLabel: '이 페이지 모두 고르기' })}</th>` : ''}${
      cols.map((c, i) => html`<th ${attrs({ class: cls(c, i + off), style: colW(c), scope: 'col', 'aria-sort': cur && cur.key === c.key ? (cur.dir === 'asc' ? 'ascending' : 'descending') : null })}>${sortCols.has(c.key) ? sortBtn(c) : c.label}${c.tip ? ui.tip(c.tip) : ''}</th>`)
    }${filler ? html`<th class="filler" aria-hidden="true"></th>` : ''}</tr></thead>`;

    const body = rows.length
      ? rows.map((r, ri) => {
        const key = r[rowKey];
        const selected = (hasSel && select.selected.has(key)) || (pick && pickKey != null && String(pickKey) === String(key));
        const rc = [selected ? 'is-selected' : '', rowClass ? rowClass(r) : ''].filter(Boolean).join(' ') || null;
        return html`<tr ${attrs({ 'data-href': rowHref ? rowHref(r) : null, 'data-pick': pick && !rowHref ? `${pick}|${key}` : null, class: rc })}>${
          hasSel ? html`<td ${attrs({ class: cls({}, 0) })}>${ui.checkbox({ checked: selected, on: select.action, value: key, ariaLabel: '고르기' })}</td>` : ''
        }${cols.map((c, i) => {
          const v = c.pick ? html`<label class="pick"><input ${attrs({ type: 'radio', name: `pick-${pick}`, checked: !!selected, 'data-change': 'tbl.pick', 'data-value': `${pick}|${key}`, 'aria-label': '이 행 고르기' })}></label>` : c.seq && !c.render ? seqStart + ri + 1 : c.render ? c.render(r) : r[c.key];
          return html`<td ${attrs({ class: cls(c, i + off), title: c.title ? c.title(r) : null })}>${v == null || v === '' ? '-' : v}</td>`;
        })}${filler ? html`<td class="filler"></td>` : ''}</tr>`;
      })
      : html`<tr class="empty-row"><td colspan="${cols.length + off + (filler ? 1 : 0)}">${empty || ui.empty({ text: '보여 줄 내용이 없어요' })}</td></tr>`;

    return html`<table ${attrs({ class: 'table', style: `min-width:${minWidth}px`, 'aria-label': label })}>${head}<tbody>${body}</tbody>${foot && rows.length ? html`<tfoot>${foot}</tfoot>` : ''}</table>`;
  };

  /* 그린 뒤 표 칸이 잘리는지 재서 열을 넓힌다 (2026-12-11). 정한 너비는 최소값으로만 쓴다
     배지, 버튼, 입력 칸, 링크 같은 요소와 제목 칸은 절대 자르지 않고, 글자는 1.6배까지 넓혀 본다.
     그보다 긴 글자(긴 매장명, 에러 원문 등)만 말줄임으로 두고 마우스를 올리면 전체를 보여 준다 */
  const KEEP = '.badge, .btn, button, input, select, .seg, .check, .dots, .tip, a';
  App.fitTables = (root) => {
    root.querySelectorAll('table.table').forEach((t) => {
      const ths = [...t.querySelectorAll('thead th')];
      if (!ths.length) return;
      const rows = [...t.querySelectorAll('tbody tr:not(.empty-row)')];
      let grew = 0;
      ths.forEach((th, i) => {
        if (th.classList.contains('filler') || !th.style.width) return;
        const cur = th.getBoundingClientRect().width;
        let need = th.scrollWidth;
        let keep = need > th.clientWidth + 1;
        rows.forEach((tr) => {
          const td = tr.children[i];
          if (!td || td.colSpan > 1 || td.scrollWidth <= td.clientWidth + 1) return;
          const hard = !!td.querySelector(KEEP);
          if (hard || td.scrollWidth <= cur * 1.6) { need = Math.max(need, td.scrollWidth); keep = true; } else if (!td.title) td.title = td.textContent.trim();
        });
        if (keep && need > cur) { th.style.width = Math.ceil(need + 2) + 'px'; grew += need + 2 - cur; }
      });
      if (grew) t.style.minWidth = (parseFloat(t.style.minWidth) || 0) + Math.ceil(grew) + 'px';
    });
    /* 표 밖에서 말줄임으로 잘린 글자도 마우스를 올리면 전체를 보여 준다 */
    root.querySelectorAll('.o-list-title, .cell-link, [class*="-name"], [class*="-title"]').forEach((e) => {
      if (!e.title && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).textOverflow === 'ellipsis') e.title = e.textContent.trim();
    });
  };

  /* 표 카드: 남은 높이를 채우고 표 안에서 스크롤. 아래 줄에 건수와 페이지 번호 */
  /* viewport: 페이지는 스크롤되고, 표 카드는 화면 한 장 높이를 갖고 안쪽에서 스크롤한다 (위에 검색 조건이 많은 화면용) */
  /* size: 한 페이지 줄 수를 고르는 칸. sizeAction을 넘기면 건수 옆에 'N개씩 보기'가 붙는다 */
  ui.tableCard = ({ toolbar, table, total, page, pages, pageAction, footLeft, key = 'list', viewport, size, sizeAction }) => html`<div class="table-card${viewport ? ' table-card-viewport' : ''}">${
    toolbar ? html`<div class="table-toolbar">${toolbar}</div>` : ''
  }<div class="table-scroll" data-keep-scroll="${key}">${table}</div><div class="table-foot"><div>${
    footLeft || html`총 <b class="tnum">${fmt.num(total)}</b>건${size && total ? html`<span class="foot-range tnum">${fmt.num((page - 1) * size + 1)}~${fmt.num(Math.min(total, page * size))}</span>` : ''}`
  }${sizeAction ? ui.select({ id: 'ps-' + key, value: size, w: 's', on: sizeAction, label: '한 페이지에 보여 줄 줄 수', options: App.PAGE_SIZES.map((n) => ({ value: n, label: `${n}개씩 보기` })) }) : ''}</div>${pageAction ? ui.pagination({ page, pages, action: pageAction }) : ''}</div></div>`;

  ui.pagination = ({ page, pages, action }) => {
    if (pages <= 1) return '';
    let s = Math.max(1, page - 2);
    const e = Math.min(pages, s + 4);
    s = Math.max(1, e - 4);
    const nums = [];
    for (let i = s; i <= e; i++) nums.push(i);
    return html`<nav class="pager" aria-label="페이지">
      <button ${attrs({ type: 'button', 'data-action': action, 'data-value': 1, disabled: page <= 1, 'aria-label': '첫 페이지', title: '첫 페이지' })}>${ui.icon('chevronLeft', 16)}${ui.icon('chevronLeft', 16)}</button>
      <button ${attrs({ type: 'button', 'data-action': action, 'data-value': page - 1, disabled: page <= 1, 'aria-label': '이전 페이지' })}>${ui.icon('chevronLeft', 16)}</button>
      ${nums.map((n) => html`<button ${attrs({ type: 'button', class: n === page ? 'is-active' : null, 'data-action': action, 'data-value': n, 'aria-current': n === page ? 'page' : null })}>${n}</button>`)}
      <button ${attrs({ type: 'button', 'data-action': action, 'data-value': page + 1, disabled: page >= pages, 'aria-label': '다음 페이지' })}>${ui.icon('chevronRight', 16)}</button>
      <button ${attrs({ type: 'button', 'data-action': action, 'data-value': pages, disabled: page >= pages, 'aria-label': '마지막 페이지', title: `마지막 페이지 ${pages}` })}>${ui.icon('chevronRight', 16)}${ui.icon('chevronRight', 16)}</button>
    </nav>`;
  };
})();
