/* 앱 뼈대: 템플릿, 포맷, 라우팅, 렌더링, 이벤트 연결 */
(function () {
  'use strict';
  const App = (window.App = {
    screens: {}, data: {}, ui: {}, actions: {},
    state: { accountId: 'u1', gq: '', gopen: false, popover: null },
    dirty: false,
    HOME: '/dashboard', /* 주소가 비었을 때 여는 화면. 사장님사이트는 /home */
  });

  /* 템플릿: 값은 자동으로 이스케이프하고 컴포넌트 결과(Raw)만 그대로 넣는다 */
  class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const val = (v) => (v == null || v === false || v === true ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(val).join('') : esc(v));
  App.html = (strings, ...vals) => { let o = strings[0]; for (let i = 0; i < vals.length; i++) o += val(vals[i]) + strings[i + 1]; return new Raw(o); };
  App.raw = (s) => new Raw(s);
  App.esc = esc;
  App.attrs = (o) => new Raw(Object.entries(o || {}).filter(([, v]) => v != null && v !== false).map(([k, v]) => (v === true ? k : `${k}="${esc(v)}"`)).join(' '));

  /* 포맷 */
  const pad = (n) => String(n).padStart(2, '0');
  App.fmt = {
    num: (n) => (n == null ? '-' : Number(n).toLocaleString('ko-KR')),
    won: (n) => (n == null ? '-' : Number(n).toLocaleString('ko-KR') + '원'),
    pct: (n) => (n == null ? '-' : Number(n).toFixed(2) + '%'),
    date: (d) => (d ? d.slice(0, 10).replace(/-/g, '.') : '-'),
    dt: (d) => (d ? d.slice(0, 16).replace(/-/g, '.').replace('T', ' ') : '-'),
  };
  App.TODAY = '2026-12-07';
  App.iso = (t) => `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
  /* 조사: 끝 글자 받침으로 을/를, 이/가, 으로/로를 고른다. 숫자로 끝나면 읽는 소리로 본다 */
  App.jong = (w) => { w = String(w); const last = w[w.length - 1]; if (/\d/.test(last)) return [21, 8, 0, 16, 0, 0, 1, 8, 8, 0][last]; const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c <= 11171 ? c % 28 : 0; };
  App.josa = (w, a, b) => w + (App.jong(w) ? a : b);
  App.ro = (w) => w + (App.jong(w) && App.jong(w) !== 8 ? '으로' : '로');
  /* 무료 기간: 설치일 다음 날부터 기본 1개월(첫 결제일 전날까지. 30일이 아니라 달력 기준. 2026-12-23 결정). 브랜드나 매장에 일수를 따로 정하면 그 일수를 따른다. 조정은 사유 필수
     days 가 null 이면 기본값 1개월이다 (2026-12-10 사용자 결정) */
  App.FREE_LABEL = '1개월';
  App.freeDaysOf = (s) => {
    if (s.freeDaysOwn) return { days: s.freeDaysOwn.days, label: s.freeDaysOwn.days + '일', src: '매장 직접' };
    const b = App.data.brands.find((x) => x.id === s.brandId);
    /* 1개월 무료는 사업자등록번호마다 처음 연 매장 하나에만 준다. 두 번째 매장부터(종사업장 포함)는 무료 기간 없음 (2026-12-14 결정 52) */
    const first = App.firstOfBiz ? App.firstOfBiz(s) : null;
    if (first) return { days: 0, label: '없음', src: '같은 사업자 매장 있음', first };
    /* 브랜드 무료 일수를 바꾸면 새로 만드는 매장에만 적용한다. 이미 있던 매장은 바꾸기 전 값을 그대로 쓴다 (2026-12-17 결정) */
    if (s.freeDaysKeep) return { days: s.freeDaysKeep.days, label: s.freeDaysKeep.days == null ? App.FREE_LABEL : s.freeDaysKeep.days + '일', src: '브랜드 값' };
    if (b && b.freeDays != null) return { days: b.freeDays, label: b.freeDays + '일', src: '브랜드 값' };
    return { days: null, label: App.FREE_LABEL, src: '기본값' };
  };
  /* 무료 기간 시작 조건: B2C는 카드를 등록해야 무료 기간을 쓴다. B2B는 브랜드 설정을 따르고 기본은 카드 없이 시작. 기업 일괄 청구 매장은 카드가 없어 늘 카드 없이 시작 (2026-12-17 결정) */
  App.FREE_START = ['카드 없이 시작', '카드 등록 뒤 시작'];
  App.freeStartOf = (b) => (b && b.id === 'b0' ? '카드 등록 뒤 시작' : (b && b.freeStart) || '카드 없이 시작');
  App.freeNeedCard = (s) => App.freeStartOf(App.data.brands.find((x) => x.id === s.brandId)) === '카드 등록 뒤 시작' && !(App.corpBill && App.corpBill(s));
  /* 설치 전 안내 문구: 무료 기간이 없으면 설치일 다음 날 첫 결제 (2026-12-23 결정) */
  App.freeLine = (s) => { const f = App.freeDaysOf(s); return f.days === 0 ? '무료 기간 없이 설치일 다음 날 첫 결제' : `설치일 다음 날부터 ${f.label} 무료`; };
  /* 무료 기간이 끝나고 첫 결제하는 날. 무료 기간은 설치일 다음 날부터 센다. 무료 기간이 없으면 설치일 다음 날 */
  App.freeStartDay = (installDate) => App.addDays(installDate, 1);
  App.freeEndOf = (s, installDate) => { const f = App.freeDaysOf(s); const start = App.freeStartDay(installDate); return f.days == null ? App.addMonths(start, 1) : App.addDays(start, f.days); };
  App.addDays = (d, n) => { const t = new Date(d + 'T00:00:00'); t.setDate(t.getDate() + n); return App.iso(t); };
  /* 정산 예정일: 실제 결제일에서 영업일 3일 뒤(D+3). 주말 및 공휴일은 세지 않는다 (2026-12-08 사용자 확인)
     공휴일은 개발팀이 시스템에서 처리한다. 관리자사이트에는 정산 달력에서 임시 공휴일을 더하는 기능만 둔다 (2026-12-17 결정 28). 아래 목록은 화면 확인용 목 데이터다 */
  App.holidays = ['2026-12-25', '2027-01-01', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-03-01'];
  App.isBizDay = (d) => { const w = new Date(d + 'T00:00:00').getDay(); return w !== 0 && w !== 6 && !App.holidays.includes(d); };
  App.settleDate = (d, n = 3) => { let x = d; let k = 0; while (k < n) { x = App.addDays(x, 1); if (App.isBizDay(x)) k += 1; } return x; };
  App.addMonths = (d, n) => {
    const t = new Date(d + 'T00:00:00'); const day = t.getDate();
    t.setDate(1); t.setMonth(t.getMonth() + n);
    t.setDate(Math.min(day, new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
    return App.iso(t);
  };
  /* 결제 실패 뒤 결제하면 다음 결제일은 결제한 날 뒤 첫 기준일. B2C 차단 매장은 막힌 동안 청구 건을 만들지 않는다 (2026-12-23 결정) */
  App.nextAfterPay = (failedOn) => { if (!failedOn) return App.addMonths(App.TODAY, 1); let k = 1; let d = App.addMonths(failedOn, k); while (d <= App.TODAY) { k += 1; d = App.addMonths(failedOn, k); } return d; };
  App.blockedB2C = (s) => s.payStatus === '결제 실패' && App.isB2C(s) && !App.convGrace(s);
  App.diffDays = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
  App.nowStamp = () => { const t = new Date(); return `${App.TODAY} ${pad(t.getHours())}:${pad(t.getMinutes())}`; };
  App.rng = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /* 한 페이지에 보여 줄 줄 수: 표마다 고를 수 있고, 고른 값은 브라우저에 남긴다 (2026-12-11) */
  App.PAGE_SIZES = [20, 50, 100, 200];
  App.pageSize = (key, def = 50) => {
    try { const v = Number(JSON.parse(localStorage.getItem('qa.pageSize') || '{}')[key]); return App.PAGE_SIZES.includes(v) ? v : def; } catch (e) { return def; }
  };
  App.setPageSize = (key, v) => {
    let m = {}; try { m = JSON.parse(localStorage.getItem('qa.pageSize') || '{}'); } catch (e) { m = {}; }
    m[key] = Number(v); localStorage.setItem('qa.pageSize', JSON.stringify(m));
  };
  App.paginate = (rows, page, size) => {
    const pages = Math.max(1, Math.ceil(rows.length / size));
    const p = Math.min(Math.max(1, page), pages);
    return { rows: rows.slice((p - 1) * size, p * size), page: p, pages };
  };
  /* 검토용 빈 상태: ?view=empty 이면 목록을 비운다 */
  App.viewRows = (ctx, rows) => (ctx.view === 'empty' ? [] : rows);

  /* 라우팅: 주소창의 #/경로 가 곧 화면. 새로고침해도 같은 화면이 나온다 */
  const routes = [];
  App.route = (pattern, screen) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/\/:(\w+)(\?)?/g, (_, k, opt) => { keys.push(k); return opt ? '(?:/([^/]+))?' : '/([^/]+)'; }) + '/?$');
    routes.push({ re, keys, screen });
  };
  function parse(hash) {
    const h = (hash || '').replace(/^#/, '') || App.HOME;
    const [path, qs] = h.split('?');
    const query = Object.fromEntries(new URLSearchParams(qs || ''));
    for (const r of routes) {
      const m = path.match(r.re);
      if (m) {
        const params = {};
        r.keys.forEach((k, i) => { params[k] = m[i + 1] ? decodeURIComponent(m[i + 1]) : undefined; });
        return { path, query, params, screen: r.screen };
      }
    }
    return { path, query, params: {}, screen: 'notFound' };
  }
  const keyOf = (ctx) => {
    const scr = App.screens[ctx.screen];
    if (scr && scr.key) return ctx.screen + ':' + scr.key(ctx);
    const q = Object.entries(ctx.query).filter(([k]) => k !== 'view').map(([k, v]) => k + '=' + v).join('&');
    return ctx.path + '?' + q;
  };

  App.ctx = null;
  let current = '';
  let suppress = false;
  let loadTimer;
  function navigate(hash) {
    const prev = App.ctx;
    const ctx = parse(hash);
    ctx.view = ctx.query.view || 'normal';
    ctx.key = keyOf(ctx);
    const changed = !prev || prev.key !== ctx.key;
    ctx.loading = changed || ctx.view === 'loading';
    App.ctx = ctx;
    current = location.hash;
    App.state.popover = null;
    App.state.gopen = false;
    const scr = App.screens[ctx.screen];
    if (changed && scr && scr.onEnter && (!App.canEnter || App.canEnter(ctx))) scr.onEnter(ctx);
    App.render({ resetScroll: changed });
    if (changed && ctx.view !== 'loading') {
      clearTimeout(loadTimer);
      loadTimer = setTimeout(() => { if (App.ctx === ctx) { ctx.loading = false; App.render(); } }, 380);
    }
  }
  async function onHash() {
    if (suppress) { suppress = false; return; }
    const next = location.hash;
    if (App.dirty && next !== current) {
      suppress = true;
      location.hash = current;
      /* 저장 함수를 둔 편집(주문 처리 단계, QR-75)은 [나가기] [저장하고 나가기]. 나머지는 [나가기] [계속 편집] */
      const saver = App.leaveSave;
      const leave = await App.modal(saver
        ? { title: '저장하지 않고 나갈까요?', body: '바꾼 내용이 사라져요', ok: '나가기', cancel: '저장하고 나가기', cancelValue: 'save', danger: true }
        : { title: '저장하지 않고 나갈까요?', body: '바꾼 내용이 사라져요', ok: '나가기', cancel: '계속 편집', danger: true });
      if (!leave) return;
      if (leave === 'save' && !saver()) return;
      App.dirty = false; App.leaveSave = null;
      location.hash = next;
      return;
    }
    navigate(next);
  }
  App.go = (hash) => { location.hash = hash; };
  App.withQuery = (patch) => {
    const q = { ...App.ctx.query, ...patch };
    Object.keys(q).forEach((k) => { if (q[k] == null || q[k] === '') delete q[k]; });
    const s = new URLSearchParams(q).toString();
    return '#' + App.ctx.path + (s ? '?' + s : '');
  };
  window.addEventListener('beforeunload', (e) => { if (App.dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* 렌더링: 화면 전체를 다시 그리고 포커스와 스크롤을 되살린다 */
  /* 오류 난 칸 흔들기: 빨간 테두리 칸과 오류 문구를 짧게 좌우로 흔들고, 첫 칸이 화면 밖이면 보이게 옮긴다 */
  App.shake = (root = document) => {
    const bad = [...root.querySelectorAll('.input.is-bad, .select.is-bad, .is-bad .input, .is-bad .select, .seg.is-bad, .check.is-bad, .f.bad, textarea.is-bad')];
    if (!bad.length) return;
    const r = bad[0].getBoundingClientRect();
    if (r.top < 64 || r.bottom > window.innerHeight) bad[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
    bad.forEach((el) => { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); el.addEventListener('animationend', () => el.classList.remove('shake'), { once: true }); });
  };
  App.render = (opts = {}) => {
    const root = document.getElementById('app');
    const ae = document.activeElement;
    let focus = null;
    if (ae && ae.id && root.contains(ae)) {
      focus = { id: ae.id };
      try { focus.s = ae.selectionStart; focus.e = ae.selectionEnd; } catch (e) { /* 선택 범위가 없는 칸 */ }
    }
    const scrolls = opts.resetScroll ? [] : [...root.querySelectorAll('[data-keep-scroll]')].map((el) => [el.dataset.keepScroll, el.scrollTop, el.scrollLeft]);
    root.innerHTML = App.shell().s;
    scrolls.forEach(([k, t, l]) => { const el = root.querySelector(`[data-keep-scroll="${k}"]`); if (el) { el.scrollTop = t; el.scrollLeft = l; } });
    if (focus) {
      const el = document.getElementById(focus.id);
      if (el) { el.focus(); try { if (focus.s != null) el.setSelectionRange(focus.s, focus.e); } catch (e) { /* 날짜 칸 등 */ } }
    }
    if (App.shakeNext) { App.shakeNext = false; App.shake(root); }
    if (App.fitTables) App.fitTables(root);
    stickyOffsets(root);
    lockReadOnly(root);
    fitPopovers(root);
  };
  /* 팝오버가 화면 아래로 넘치면 남은 높이만큼만 보이고 안에서 스크롤한다 */
  function fitPopovers(root) {
    root.querySelectorAll('.popover-panel').forEach((p) => {
      const room = window.innerHeight - p.getBoundingClientRect().top - 16;
      if (p.scrollHeight > room) { p.style.maxHeight = Math.max(160, room) + 'px'; p.style.overflowY = 'auto'; }
    });
  }
  /* 고정 열의 왼쪽 위치를 실제 너비로 맞춘다 */
  function stickyOffsets(root) {
    root.querySelectorAll('table.table').forEach((t) => {
      const ths = [...t.querySelectorAll('thead th.sticky')];
      let left = 0;
      const lefts = ths.map((th) => { const l = left; left += th.getBoundingClientRect().width; return l; });
      t.querySelectorAll('tr').forEach((tr) => {
        [...tr.children].filter((c) => c.classList.contains('sticky')).forEach((c, i) => { c.style.left = (lefts[i] || 0) + 'px'; });
      });
    });
  }

  /* 이벤트: data-action(클릭), data-input(입력), data-change(선택), data-enter(엔터) */
  const handler = (name) => {
    const scr = App.ctx && App.screens[App.ctx.screen];
    return (scr && scr.actions && scr.actions[name]) || App.actions[name];
  };
  document.addEventListener('click', (ev) => {
    if (ev.target.closest('#modal-root')) return;
    const inPopover = ev.target.closest('.popover');
    if (App.state.popover && !inPopover) { App.state.popover = null; if (!ev.target.closest('[data-action]')) App.render(); }
    if (App.state.gopen && !ev.target.closest('.gsearch')) { App.state.gopen = false; if (!ev.target.closest('[data-action]')) App.render(); }
    const a = ev.target.closest('[data-action]');
    if (a && !a.disabled) {
      if (blocked(a.dataset.action)) { ev.preventDefault(); App.toast('보기만 할 수 있는 메뉴예요', 'info'); return; }
      const fn = handler(a.dataset.action);
      /* 저장처럼 확정하는 버튼(주 버튼)을 누른 뒤 오류가 남으면 그 칸을 흔든다 (2026-12-11) */
      if (fn && a.classList.contains('btn-primary')) App.shakeNext = true;
      if (fn) { ev.preventDefault(); fn(a, a.dataset.value, ev); }
      return;
    }
    const pr = ev.target.closest('tr[data-pick]');
    if (pr && !ev.target.closest('a,button,input,select,label,textarea')) { App.actions['tbl.pick'](pr, pr.dataset.pick); return; }
    const row = ev.target.closest('tr[data-href]');
    if (row && !ev.target.closest('a,button,input,select,label,textarea')) location.hash = row.dataset.href;
  });
  /* 한글 조합 중에는 화면을 다시 그리지 않는다. 다시 그리면 입력 칸이 바뀌어 자모가 갈라진다. 조합이 끝나면 한 번 반영한다 */
  const onInput = (ev) => {
    const el = ev.target.closest('[data-input]');
    if (el && !blocked(el.dataset.input)) { const fn = handler(el.dataset.input); if (fn) fn(el, el.value, ev); }
  };
  /* 한글은 다음 글자를 치는 순간 앞 글자 조합이 끝나고 새 조합이 바로 시작된다. 조합이 끝나자마자 다시 그리면 새로 시작한 조합이 끊겨
     글자가 사라지거나 갈라진다. 조합이 끝나고 잠깐 새 조합이 없을 때만 반영한다 (2026-12-11) */
  let composeTimer = null;
  let composing = false;
  document.addEventListener('compositionstart', () => { composing = true; clearTimeout(composeTimer); });
  document.addEventListener('compositionend', (ev) => {
    composing = false;
    clearTimeout(composeTimer);
    composeTimer = setTimeout(() => { if (!composing) onInput(ev); }, 250);
  });
  document.addEventListener('input', (ev) => { if (ev.isComposing || composing) return; clearTimeout(composeTimer); onInput(ev); });
  document.addEventListener('change', (ev) => {
    const el = ev.target.closest('[data-change]');
    if (el && !blocked(el.dataset.change)) { const fn = handler(el.dataset.change); if (fn) fn(el, el.type === 'checkbox' ? el.checked : el.value, ev); }
  });
  /* 툴팁은 화면 기준으로 띄운다. 아이콘 아래에 두고, 화면 밖으로 나가면 안쪽으로 당기고, 아래가 모자라면 위로 올린다 */
  const placeTip = (ev) => {
    const tip = ev.target.closest && ev.target.closest('.tip'); if (!tip) return;
    const b = tip.querySelector('.tip-bubble'); if (!b) return;
    const r = tip.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight, m = 8;
    const left = Math.min(Math.max(m, r.left + r.width / 2 - w / 2), window.innerWidth - w - m);
    const top = r.bottom + m + h > window.innerHeight - m ? r.top - m - h : r.bottom + m;
    b.style.left = left + 'px'; b.style.top = top + 'px';
  };
  document.addEventListener('mouseover', placeTip);
  document.addEventListener('focusin', placeTip);
  document.addEventListener('keydown', (ev) => {
    /* Esc 로 열린 팝오버와 통합 검색 목록을 닫는다 */
    if (ev.key === 'Escape' && (App.state.popover || App.state.gopen)) { App.state.popover = null; App.state.gopen = false; App.render(); return; }
    if (ev.key !== 'Enter') return;
    const el = ev.target.closest('[data-enter]');
    if (el) { const fn = handler(el.dataset.enter); if (fn) { ev.preventDefault(); fn(el, el.value, ev); } return; }
    /* 상세 검색 칸에서 엔터를 치면 '검색'을 누른 것과 같다 */
    const panel = ev.target.closest('.search-panel');
    if (panel && ev.target.matches('input')) { const btn = panel.querySelector('[data-action="search"], [data-action="list.search"]'); if (btn) { ev.preventDefault(); ev.target.dispatchEvent(new Event('change', { bubbles: true })); btn.click(); } }
  });

  /* 권한: 관리자사이트는 권한 하나다. 화면 권한 판단 구조(menus)는 내부 값으로만 둔다 */
  /* 결제 시점은 데이터 값(주문할 때 결제/나중에 결제)을 그대로 두고, 관리자사이트 화면에는 선불 결제/후불 결제로 보여 준다 (2026-12-11) */
  App.payLabel = (v) => ({ '주문할 때 결제': '선불 결제', '나중에 결제': '후불 결제' }[v] || v);
  App.me = () => App.data.accounts.find((a) => a.id === App.state.accountId);
  App.roleOf = (acc) => App.data.roles.find((r) => r.id === acc.role);
  /* 대시보드는 모든 계정이 본다 */
  App.can = (menu) => !menu || menu === 'dashboard' || !!App.roleOf(App.me()).menus[menu];
  App.canEdit = (menu) => !menu || menu === 'dashboard' || App.roleOf(App.me()).menus[menu] === 'edit';
  App.canDocs = () => !!App.roleOf(App.me()).docs;
  /* 관리자 표시: 계정마다 관리자 표시 하나로 관리자만 하는 일을 가른다 (2026-12-17 결정) */
  App.isAdmin = () => !!(App.me() && App.me().admin);
  /* 보기만인 화면에서도 쓰는 조회용 동작: 검색, 칩, 쪽 넘김, 탭, 정렬, 서류 열람(사유 입력) */
  const READ_ACTIONS = /^(app\.|list\.)|^(f|chip|page|toggle|reset|tab|polPick|cePg|logKind|showHidden|docOpen|docClose|docDown|docView|docEtc|ntMode|colEye|colQ|qk|calMove|calToday|calShow|holOpen|holClose|oeView|stExcel|stSel|stSelAll|reason|contract|copy|ownerSite|leave|stay)$/;
  App.readOnlyNow = () => { const scr = App.ctx && App.screens[App.ctx.screen]; return !!(scr && scr.menu && App.can(scr.menu) && !App.canEdit(scr.menu)); };
  const blocked = (name) => App.readOnlyNow() && !READ_ACTIONS.test(name);
  function lockReadOnly(root) {
    if (!App.readOnlyNow()) return;
    root.querySelectorAll('#main [data-action], #main [data-input], #main [data-change]').forEach((el) => {
      const name = el.dataset.action || el.dataset.input || el.dataset.change;
      if (!READ_ACTIONS.test(name)) { el.disabled = true; el.title = '보기만 할 수 있는 메뉴예요'; }
    });
  }

  /* 고객센터: 전화번호는 받으면 채운다. 비어 있으면 카카오톡 채팅만 안내한다 (2026-12-08 결정) */
  App.CS = { kakao: 'https://pf.kakao.com/_xfLdXX', phone: null };
  /* 주문할 때 결제를 고르면 신청 안내를 띄운다. 계약서 작성 및 제출 팝업은 나중에 붙인다 (2026-12-08 결정) */
  App.csGuide = async () => {
    const ok = await App.modal({ title: '선불 결제 신청 안내 링크를 열까요?', body: `선불 결제는 신청을 마쳐야 주문을 받을 수 있어요. 사장님께 고객센터 카카오톡 채팅(${App.CS.kakao})을 안내해 계약을 진행해요${App.CS.phone ? `. 고객센터 전화 ${App.CS.phone}` : ''}`, ok: '카카오톡 채팅 열기', cancel: '닫기' });
    if (ok) window.open(App.CS.kakao, '_blank', 'noopener');
  };
  /* 계약 만료: 단기 계약, 무상, 수수료형의 계약 종료일이 지나면 새 주문만 막는다. 사장님 로그인 및 매출 보기는 그대로 둔다 (2026-12-08 결정) */
  App.contractExpired = (s) => !!(s.contract && s.contract.end && s.contract.end < App.TODAY && s.billingType !== '구독형' && s.serviceStatus !== '해지');
  /* 선납 금액: 비워 둘 수 있고 0도 받는다 (2026-12-08 결정) */
  App.prepaidErr = (v) => (v === '' || v == null || /^\d+$/.test(String(v).replace(/,/g, '')) ? null : '0 이상 숫자로 넣어 주세요');
  App.prepaidVal = (v) => (v === '' || v == null ? null : Number(String(v).replace(/,/g, '')));
  /* 예약한 변경이 있는데 다시 저장하면 덮어쓰기 전에 묻는다 (2026-12-08 결정) */
  App.confirmOverwrite = async (p) => !p || App.modal({ title: '예약한 변경을 덮어쓸까요?', body: `${App.fmt.date(p.from)}부터 바꾸도록 예약한 값을 지우고 새로 저장해요`, ok: '덮어쓰기', irreversible: true });
  /* 예약한 변경은 적용 시작일이 되면 저절로 적용한다 (2026-12-08 결정) */
  App.applyDue = () => {
    const D = App.data;
    const due = (p) => p && p.from <= App.TODAY;
    D.stores.forEach((s) => {
      if (due(s.pendingChange) && App.applyContract) {
        const p = s.pendingChange; const dr = p.draft;
        App.applyContract(s, dr);
        if (dr.opForm && dr.opForm !== s.opForm) s.opForm = dr.opForm;
        s.pendingChange = null;
        App.addLog(s, '수정', `예약한 대로 ${p.text} 바꿨어요`);
      }
      if (due(s.feePending)) { const p = s.feePending; s.policyId = p.policyId; s.overrides = p.overrides; s.overrideLog = p.log; s.feePending = null; App.addLog(s, '수정', '예약한 대로 수수료를 바꿨어요'); }
      if (due(s.planPending)) { s.plan = { ...s.plan, price: s.planPending.price }; s.planPending = null; }
    });
    D.plans.forEach((p) => { if (due(p.pending)) { p.price = p.pending.price; p.pending = null; } });
    D.feePolicies.forEach((p) => { if (due(p.pending)) { p.rows = p.pending.rows; if (p.pending.pgRows) p.pgRows = p.pending.pgRows; p.pending = null; } });
    Object.values(D.pgCost || {}).forEach((pg) => Object.values(pg).forEach((x) => { if (due(x.pending)) { x.rate = x.pending.rate; x.pending = null; } }));
    [...D.agencies, ...D.brands, ...D.stores].forEach((t) => { if (due(t.policyPending)) { t.policyId = t.policyPending.policyId; t.policyPending = null; } });
    D.brands.forEach((b) => { if (due(b.ratePending)) { b.salesRate = b.ratePending.rate; b.ratePending = null; } });
    D.agencies.forEach((a) => { if (due(a.ratePending)) { a.rate = a.ratePending.custom.rate; a.subRate = a.ratePending.custom.subRate; a.ratePending = null; } });
    if (due(D.gradePending)) { D.gradeRates = D.gradePending.rates; D.gradePending = null; }
  };

  App.start = () => {
    App.applyDue();
    window.addEventListener('hashchange', onHash);
    if (!location.hash) location.replace('#' + App.HOME);
    navigate(location.hash);
  };
})();
