/* 사장님사이트와 관리자사이트가 같은 매장 값을 보게 하는 연결 (서버가 없어 같은 브라우저 localStorage로 주고받는다)
   사장님사이트에서 바꾼 매장 값(영업 상태, 해지 신청, 결제 카드, QR카드 연결, 이력 등)을 qro.ownerSync 에 매장식별코드별로 쌓고,
   두 사이트 모두 목 데이터를 만든 뒤 이 값을 덮어 같은 매장 상태를 보여 준다 */
(function () {
  const D = App.data;
  const KEY = 'qro.ownerSync';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  /* 사업자등록증을 받았는지: 운영팀이 만든 매장은 서류를 받고 만들므로 받은 것으로 본다. 셀프 가입 매장은 가입 때 올렸거나 나중에 올린 경우 */
  App.hasBizDoc = (s) => !s.fromSignup || !!s.signupBizDoc || !!s.bizDocAt;
  const blank = () => ({ fields: {}, logs: [], bills: [], qrs: {}, deliveries: [] });

  /* 사장님 계정 규칙: 아이디 영문 소문자와 숫자 4~20자, 비밀번호 영문과 숫자를 섞어 8~20자. 가입 화면(signup.html)도 같은 기준이다 (2026-12-11 결정) */
  App.idOk = (v) => /^[a-z0-9]{4,20}$/.test(v || '');
  App.pwOk = (v) => !!v && v.length >= 8 && v.length <= 20 && /[A-Za-z]/.test(v) && /\d/.test(v);

  App.OWNER_SYNC_KEY = KEY;
  App.syncAll = read;
  /* fn(patch, store) 안에서 patch 를 고치면 저장하고 바로 그 매장에 다시 덮는다 */
  /* 결제수단마다 받는 PG사 요약. 사장님사이트와 관리자사이트가 같이 쓴다 */
  App.pgSummary = (p) => (!p ? '' : p.methods ? App.data.payMethods.filter((m) => p.methods[m.key]).map((m) => `${m.name} ${p.methods[m.key]}`).join(', ') : p.use);
  App.syncPatch = (code, fn) => {
    const all = read();
    const p = all[code] || blank();
    fn(p, App.storeBy(code));
    all[code] = p;
    localStorage.setItem(KEY, JSON.stringify(all));
    apply(code, p);
  };
  App.syncClear = (code) => { const all = read(); delete all[code]; localStorage.setItem(KEY, JSON.stringify(all)); };

  function apply(code, p) {
    const s = App.storeBy(code);
    if (!s) return;
    Object.assign(s, JSON.parse(JSON.stringify(p.fields || {})));
    const ids = new Set(s.logs.map((l) => l.id));
    (p.logs || []).forEach((l) => { if (!ids.has(l.id)) s.logs.unshift({ ...l }); });
    s.logs.sort((a, b) => (a.at < b.at ? 1 : -1));
    const bids = new Set(s.bills.map((b) => b.id));
    (p.bills || []).forEach((b) => { if (!bids.has(b.id)) s.bills.unshift({ ...b }); else Object.assign(s.bills.find((x) => x.id === b.id), b); });
    s.bills.sort((a, b) => (a.date < b.date ? 1 : -1));
    Object.entries(p.qrs || {}).forEach(([qc, v]) => { const q = D.qrs.find((x) => x.code === qc); if (q) Object.assign(q, v); });
    const dids = new Set(D.deliveries.map((d) => d.id));
    (p.deliveries || []).forEach((d) => { if (!dids.has(d.id)) D.deliveries.unshift({ ...d }); });
  }
  App.syncApplyAll = () => Object.entries(read()).forEach(([code, p]) => apply(code, p));
  App.syncApplyAll();
  /* 관리자사이트에서 바꾼 매장 밖 값: 대리점 추가 및 수정, 주문 결제 취소, 브랜드 기본 설정 */
  const AKEY = 'qro.adminSync';
  const aread = () => { try { return JSON.parse(localStorage.getItem(AKEY) || '{}'); } catch (e) { return {}; } };
  const aapply = () => {
    const a = aread();
    Object.entries(a.agencies || {}).forEach(([id, v]) => { const x = D.agencies.find((g) => g.id === id); if (x) Object.assign(x, v); else D.agencies.push({ id, ...v }); });
    Object.entries(a.orders || {}).forEach(([no, v]) => { const o = (D.orders || []).find((x) => x.no === no); if (o) Object.assign(o, v); });
    Object.entries(a.brands || {}).forEach(([id, v]) => { const b = D.brands.find((x) => x.id === id); if (b) Object.assign(b, v); });
    Object.entries(a.companies || {}).forEach(([id, v]) => { const c = D.companies.find((x) => x.id === id); if (c) Object.assign(c, v); });
    Object.entries(a.groups || {}).forEach(([id, v]) => { const g = D.groups.find((x) => x.id === id); if (g) Object.assign(g, v); });
  };
  App.adminPatch = (fn) => { const a = aread(); a.agencies = a.agencies || {}; a.orders = a.orders || {}; a.brands = a.brands || {}; a.companies = a.companies || {}; a.groups = a.groups || {}; fn(a); localStorage.setItem(AKEY, JSON.stringify(a)); aapply(); };
  aapply();

  /* 비즈사이트에서 바꾼 브랜드 정보와 그룹관(이름, 설명, 이미지, 그룹관 매장 및 노출 순서, 새 그룹관). 관리자사이트도 같은 값을 읽는다 (2026-12-11) */
  const BKEY = 'qro.bizSync';
  const bread = () => { try { return JSON.parse(localStorage.getItem(BKEY) || '{}'); } catch (e) { return {}; } };
  const bapply = () => {
    const b = bread();
    (b.newGroups || []).forEach((g) => { if (!D.groups.find((x) => x.id === g.id)) D.groups.unshift({ ...g }); });
    Object.entries(b.brands || {}).forEach(([id, v]) => { const x = D.brands.find((y) => y.id === id); if (x) Object.assign(x, JSON.parse(JSON.stringify(v))); });
    Object.entries(b.groups || {}).forEach(([id, v]) => {
      const g = D.groups.find((x) => x.id === id);
      if (!g) return;
      const { members, ...rest } = v;
      Object.assign(g, rest);
      if (!members) return;
      /* 그룹관 매장: 목록에 있는 매장만 넣고, 노출 순서는 매장 배열에서 그룹관 매장이 차지한 자리에 새 순서대로 채운다 */
      D.stores.forEach((s) => { const has = s.groupIds.includes(id); const want = members.includes(s.code); if (has && !want) s.groupIds = s.groupIds.filter((x) => x !== id); if (!has && want) s.groupIds = [...s.groupIds, id]; });
      const list = members.map((c) => D.stores.find((s) => s.code === c)).filter(Boolean);
      const slots = list.map((s) => D.stores.indexOf(s)).sort((x, y) => x - y);
      list.forEach((s, i) => { D.stores[slots[i]] = s; });
    });
  };
  App.bizRead = bread;
  App.bizPatch = (fn) => { const b = bread(); b.brands = b.brands || {}; b.groups = b.groups || {}; b.newGroups = b.newGroups || []; fn(b); localStorage.setItem(BKEY, JSON.stringify(b)); bapply(); };
  bapply();

  /* 다른 탭(사장님사이트)에서 바꾸면 이 탭에도 바로 반영한다 */
  window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === AKEY || e.key === BKEY) { App.syncApplyAll(); aapply(); bapply(); if (App.ctx) App.render(); } });
})();
