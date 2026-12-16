/* 매장 정보(기본 정보, 영업시간, 휴무일, 사업자등록증), 직원 계정, 내 정보 */
(function () {
  const { html, ui, fmt } = App;
  const O = App.owner;
  const DAYS = ['월', '화', '수', '목', '금', '토', '일'];

  /* ---------- 매장 정보 ---------- */
  const S = { edit: null, err: {}, hours: null, hol: '' };
  const dirty = () => { App.dirty = true; };
  /* 브랜드 소속 동의: 관리자가 연결을 요청하면 사장님이 여기서 동의한다. 소속을 옮겨도 매장식별코드와 이력은 그대로 (기준서 브랜드 소속 변경) */
  function invitePanel(s) {
    const v = s.brandInvite;
    if (!v) return '';
    return ui.panel({
      title: '브랜드 소속 요청',
      actions: html`${ui.button({ label: '동의하지 않기', action: 'bi.no' })}${ui.button({ label: '동의하기', variant: 'primary', action: 'bi.ok' })}`,
      body: ui.kv([
        { label: '요청한 브랜드', value: `${v.brandName} (${v.companyName})` },
        { label: '요청일', value: fmt.date(v.at), num: true },
        { label: '지금 소속', value: (App.brand(s.brandId) || {}).name || '-' },
      ], 3),
    });
  }

  App.screens.storeInfo = {
    title: '매장 정보',
    onEnter() { S.edit = null; S.hours = null; S.err = {}; },
    render() {
      const s = O.store();
      const st = O.st;
      const p = st.profile;
      const e = S.edit;
      const basic = e
        ? html`<div class="form-grid">
            ${ui.formRow({ label: '손님이 보는 매장 이름', forId: 'pf-name', control: ui.input({ id: 'pf-name', value: e.displayName, w: 'l', max: 30, on: 'pf.f' }), error: S.err.displayName })}
            ${ui.formRow({ label: '매장 전화', forId: 'pf-tel', control: ui.input({ id: 'pf-tel', value: e.storePhone, w: 'm', max: 13, on: 'pf.f', num: true, bad: !!S.err.storePhone }), error: S.err.storePhone })}
            ${ui.formRow({ label: '주소', forId: 'pf-addr', control: ui.input({ id: 'pf-addr', value: e.address, w: 'xl', max: 60, on: 'pf.f' }), error: S.err.address })}
            ${ui.formRow({ label: '매장 소개 링크', forId: 'pf-link', control: ui.input({ id: 'pf-link', value: e.link, w: 'xl', max: 120, on: 'pf.f' }), error: S.err.link })}
          </div>${ui.formRow({ label: '매장 소개', forId: 'pf-intro', control: ui.textarea({ id: 'pf-intro', value: e.intro, rows: 3, w: 'xl', max: 200, on: 'pf.f' }) })}`
        : ui.kv([
          { label: '손님이 보는 매장 이름', value: p.displayName },
          { label: '매장 전화', value: O.store().tel || '-', num: true },
          { label: '주소', value: p.address },
          { label: '매장 소개 링크', value: p.link ? html`<a href="${p.link}" target="_blank" rel="noopener">${p.link}</a>` : '' },
          { label: '매장 소개', value: p.intro, span: 2 },
        ], 2);

      const fixed = ui.kv([
        { label: '매장식별코드', value: s.code, num: true },
        { label: '등록한 매장명', value: s.name },
        { label: '사업자등록번호', value: s.bizNo, num: true, tip: '사업자등록번호/대표자는 고객센터에 요청해 바꿀 수 있어요' },
        ...(s.subBizNo ? [{ label: '종사업장번호', value: s.subBizNo, num: true }] : []),
        { label: '대표자', value: s.owner },
        { label: '소속 브랜드', value: App.brand(s.brandId).name },
        { label: '가입일', value: fmt.date(s.createdAt), num: true },
      ], 3);

      const h = S.hours;
      const hoursBody = h
        ? html`<div class="o-hours">${h.map((x, i) => html`<div class="o-hour-row">
            <div class="o-days">${DAYS.map((d) => html`<button type="button" class="o-day${x.days.includes(d) ? ' is-on' : ''}" data-action="hr.day" data-value="${i}:${d}" aria-pressed="${x.days.includes(d) ? 'true' : 'false'}">${d}</button>`)}</div>
            <label class="o-hlabel">열기</label>${ui.input({ id: `hr-open-${i}`, value: x.open, type: 'time', w: 's', on: 'hr.t' })}
            <label class="o-hlabel">닫기</label>${ui.input({ id: `hr-close-${i}`, value: x.close, type: 'time', w: 's', on: 'hr.t' })}
            <label class="o-hlabel">주문 마감</label>${ui.input({ id: `hr-last-${i}`, value: x.last, type: 'time', w: 's', on: 'hr.t' })}
            ${ui.button({ label: '삭제', size: 'sm', variant: 'ghost', action: 'hr.del', value: i, disabled: h.length <= 1 })}
          </div>`)}${S.err.hours ? ui.msg(S.err.hours) : ''}<div>${ui.button({ label: '영업시간 추가', icon: 'plus', size: 'sm', action: 'hr.add' })}</div></div>`
        : html`<div class="o-list">${p.hours.map((x) => html`<div class="o-list-row"><span class="o-list-title">${x.days.join(', ')}</span><span class="tnum">${x.open} ~ ${x.close}</span><span class="o-list-date tnum">주문 마감 ${x.last || '-'}</span></div>`)}</div>`;

      const hol = html`<div class="o-list">${p.holidays.length ? p.holidays.map((d, i) => html`<div class="o-list-row"><span class="o-list-title tnum">${fmt.date(d)}</span>${ui.button({ label: '삭제', size: 'sm', variant: 'ghost', action: 'hol.del', value: i })}</div>`) : html`<p class="o-muted-row">휴무일을 등록할 수 있어요</p>`}</div>
        <div class="o-inline">${ui.input({ id: 'hol-d', type: 'date', value: S.hol, w: 'm', on: 'hol.d', label: '휴무일' })}${ui.button({ label: '휴무일 추가', size: 'sm', icon: 'plus', action: 'hol.add', disabled: !S.hol })}</div>`;

      const doc = st.bizDoc;
      const docBody = html`<div class="o-doc">${ui.icon('file', 20)}<div class="o-doc-text">${O.needFix('사업자등록증') ? html`<b>다시 올려 주세요</b><span>${O.docFix().text || '글자가 모두 보이게 다시 올려 주세요'}</span>` : doc ? html`<b>올렸어요</b><span>등록일 ${fmt.date(doc.at)}</span>` : html`<b>아직 올리지 않았어요</b><span>주문할 때 결제(선불)를 쓰려면 필요해요</span>`}</div>
        <label class="btn btn-${doc && !O.needFix('사업자등록증') ? 'secondary' : 'primary'} o-file">${ui.icon('upload', 16)}<span>${doc ? '다시 올리기' : '올리기'}</span><input type="file" accept="image/*,.pdf" data-change="doc.up"></label></div>`;

      return O.page({
        title: '매장 정보',
        body: html`<div class="stack">
          ${invitePanel(s)}
          ${ui.panel({ title: '기본 정보', actions: e ? html`${ui.button({ label: '취소', action: 'pf.cancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'pf.save' })}` : ui.button({ label: '수정', action: 'pf.edit' }), body: basic })}
          ${ui.panel({ title: '사업자 정보', body: fixed })}
          ${ui.panel({ title: '사업자등록증', body: docBody })}
          <div class="two-col o-even">
            ${ui.panel({ title: '영업시간', actions: h ? html`${ui.button({ label: '취소', action: 'hr.cancel' })}${ui.button({ label: '저장', variant: 'primary', action: 'hr.save' })}` : ui.button({ label: '수정', action: 'hr.edit' }), body: hoursBody })}
            ${ui.panel({ title: '휴무일', body: hol })}
          </div>
        </div>`,
      });
    },
    actions: {
      'bi.ok': async () => {
        const v = O.store().brandInvite;
        const ok = await App.modal({ title: `${v.brandName} 브랜드 소속이 될까요?`, body: `동의하면 ${v.brandName}에서 정한 기본 설정과 설정 제한을 따라요. 매장식별코드/주문/정산 이력은 그대로예요`, ok: '동의하기', cancel: '닫기' });
        if (!ok) return;
        O.set({ brandId: v.brandId, brandInvite: null });
        O.log('상태 변경', `사장님이 ${v.brandName} 브랜드 소속에 동의했어요`);
        App.toast(`${v.brandName} 브랜드 소속이 됐어요`); App.render();
      },
      'bi.no': async () => {
        const v = O.store().brandInvite;
        const ok = await App.modal({ title: `${v.brandName} 브랜드 소속에 동의하지 않을까요?`, body: '지금 소속 그대로 써요. 요청한 곳에 동의하지 않았다고 알려요', ok: '동의하지 않기', cancel: '닫기', danger: true });
        if (!ok) return;
        O.set({ brandInvite: null });
        O.log('상태 변경', `사장님이 ${v.brandName} 브랜드 소속에 동의하지 않았어요`);
        App.toast('지금 소속 그대로 써요'); App.render();
      },
      'pf.edit': () => { const p = O.st.profile; S.edit = { displayName: p.displayName, storePhone: O.store().tel || '', address: p.address, link: p.link, intro: p.intro }; S.err = {}; App.render(); },
      'pf.cancel': () => { S.edit = null; S.err = {}; App.dirty = false; App.render(); },
      'pf.f': (el, v) => { const k = { 'pf-name': 'displayName', 'pf-tel': 'storePhone', 'pf-addr': 'address', 'pf-link': 'link', 'pf-intro': 'intro' }[el.id]; S.edit[k] = v; delete S.err[k]; dirty(); },
      'pf.save': () => {
        const e = S.edit;
        S.err = {};
        if (!e.displayName.trim()) S.err.displayName = '손님이 보는 매장 이름을 넣어 주세요';
        if (!e.address.trim()) S.err.address = '주소를 넣어 주세요';
        if (e.storePhone.trim() && !/^0\d{1,2}-\d{3,4}-\d{4}$/.test(e.storePhone.trim())) S.err.storePhone = '02-000-0000 형식으로 넣어 주세요';
        if (e.link && !/^https?:\/\//.test(e.link)) S.err.link = 'http:// 또는 https:// 로 시작하는 주소를 넣어 주세요';
        if (Object.keys(S.err).length) return App.render();
        const before = { ...O.st.profile };
        const tel = e.storePhone.trim();
        const { storePhone, ...prof } = e;
        Object.assign(O.st.profile, prof); O.save();
        /* 매장 전화는 관리자사이트 매장 상세의 일반전화와 같은 값이다 (2026-12-16 A24) */
        if ((O.store().tel || '') !== tel) O.set({ tel });
        /* 손님이 보는 매장 이름과 주소는 관리자사이트 매장 상세의 간판명, 주소와 같은 값이다 */
        if (before.address !== e.address || before.displayName !== e.displayName) O.set({ address: e.address, signName: e.displayName });
        O.log('수정', '사장님이 매장 기본 정보를 고쳤어요');
        S.edit = null; App.dirty = false; App.toast('매장 정보를 저장했어요'); App.render();
      },
      'hr.edit': () => { S.hours = JSON.parse(JSON.stringify(O.st.profile.hours)); S.err = {}; App.render(); },
      'hr.cancel': () => { S.hours = null; S.err = {}; App.dirty = false; App.render(); },
      'hr.add': () => { S.hours.push({ id: Date.now(), days: [], open: '10:00', close: '21:00', last: '' }); dirty(); App.render(); },
      'hr.del': (el, i) => { S.hours.splice(Number(i), 1); dirty(); App.render(); },
      'hr.day': (el, v) => { const [i, d] = v.split(':'); const x = S.hours[i]; x.days = x.days.includes(d) ? x.days.filter((y) => y !== d) : DAYS.filter((y) => y === d || x.days.includes(y)); delete S.err.hours; dirty(); App.render(); },
      'hr.t': (el, v) => { const [, k, i] = el.id.split('-'); S.hours[i][k] = v; dirty(); },
      'hr.save': () => {
        const used = S.hours.flatMap((x) => x.days);
        if (S.hours.some((x) => !x.days.length)) S.err.hours = '요일을 하나 이상 골라 주세요';
        else if (new Set(used).size !== used.length) S.err.hours = '요일은 한 번씩만 골라 주세요';
        else if (S.hours.some((x) => !x.open || !x.close)) S.err.hours = '여는/닫는 시간을 넣어 주세요';
        if (S.err.hours) return App.render();
        O.st.profile.hours = S.hours; O.save();
        S.hours = null; App.dirty = false; App.toast('영업시간을 저장했어요. 손님 화면에 바로 보여요'); App.render();
      },
      'hol.d': (el, v) => { S.hol = v; App.render(); },
      'hol.add': () => { const p = O.st.profile; if (!p.holidays.includes(S.hol)) p.holidays.push(S.hol); p.holidays.sort(); O.save(); S.hol = ''; App.toast('휴무일을 추가했어요'); App.render(); },
      'hol.del': (el, i) => { O.st.profile.holidays.splice(Number(i), 1); O.save(); App.render(); },
      'doc.up': (el) => {
        const f = el.files && el.files[0];
        if (!f) return;
        O.st.bizDoc = { name: f.name, at: App.TODAY }; O.save();
        /* 올리면 운영 단계 '매장 정보 및 사업자 확인'을 완료로 바꾼다 (2026-12-16 A17) */
        const stages = O.store().stages.slice(); if (stages[1] === 'wait') stages[1] = 'done';
        App.syncPatch(O.code, (p) => { p.fields.bizDocAt = App.TODAY; p.fields.stages = stages; });
        O.fixDone('사업자등록증');
        O.log('상태 변경', '사장님이 사업자등록증을 올렸어요');
        App.toast('사업자등록증을 올렸어요'); App.render();
      },
    },
  };

  /* ---------- 직원 계정: 역할은 사장님과 직원 둘뿐이다. 매니저는 두지 않는다. 직원 계정은 사장님이 발급한다 (2026-12-14 결정) ---------- */
  const T = { form: null, err: {} };
  function staffHero(st) {
    const others = st.staff.filter((r) => r.role !== '사장님');
    const on = others.filter((r) => r.on);
    const off = others.length - on.length;
    if (!others.length) return O.hero({ lead: '주문접수앱을 함께 쓰는 사람', big: '혼자 쓰고 있어요', sub: '직원 계정을 만들면 직원도 주문을 받을 수 있어요' });
    return O.hero({ lead: '주문접수앱을 함께 쓰는 사람', big: `${on.length}명`, sub: `직원 ${on.length}명이 쓰고 있어요${off ? `. 사용을 끈 계정이 ${off}개 있어요` : ''}` });
  }
  App.screens.staff = {
    title: '직원 계정',
    onEnter() { T.form = null; T.err = {}; },
    render() {
      const st = O.st;
      const f = T.form;
      const form = f ? html`<div class="plan-form"><div class="plan-form-head"><h3>직원 계정 만들기</h3><div class="btn-group">${ui.button({ label: '취소', action: 'sf.cancel' })}${ui.button({ label: '만들기', variant: 'primary', action: 'sf.save' })}</div></div>
        <div class="inline-fields">
          ${ui.field({ label: '이름', forId: 'sf-name', control: ui.input({ id: 'sf-name', value: f.name, w: 's', max: 10, on: 'sf.f', bad: !!T.err.name }), error: T.err.name })}
          ${ui.field({ label: '아이디', forId: 'sf-id', control: ui.input({ id: 'sf-id', value: f.loginId, w: 'm', max: 20, on: 'sf.f', bad: !!T.err.loginId }), error: T.err.loginId })}
          ${ui.field({ label: '휴대폰', forId: 'sf-phone', control: ui.input({ id: 'sf-phone', value: f.phone, w: 'm', max: 13, num: true, on: 'sf.f', bad: !!T.err.phone }), error: T.err.phone })}
          ${ui.field({ label: '처음 비밀번호', forId: 'sf-pw', control: ui.input({ id: 'sf-pw', value: f.pw, w: 'm', type: 'password', max: 20, on: 'sf.f', bad: !!T.err.pw }), error: T.err.pw })}
        </div></div>` : '';
      const table = ui.table({
        label: '직원 계정',
        columns: [
          { key: 'role', label: '역할', width: 96, render: (r) => ui.badge(r.role, r.role === '사장님' ? 'brand' : 'neutral') },
          { key: 'name', label: '이름', width: 120 },
          { key: 'loginId', label: '아이디', width: 144, tnum: true },
          { key: 'phone', label: '휴대폰', width: 140, tnum: true },
          { key: 'at', label: '만든 날', width: 112, tnum: true, render: (r) => fmt.date(r.at) },
          { key: 'on', label: '사용', width: 80, render: (r) => (r.role === '사장님' ? '-' : ui.toggle({ checked: r.on, action: 'sf.on', value: r.id, label: `${r.name} 계정 사용` })) },
        ],
        rows: st.staff, pick: 'staff',
      });
      return O.page({
        title: '직원 계정', tip: ['사용을 끄면 그 계정으로 로그인할 수 없어요'],
        actions: html`${ui.pickBar({ id: 'staff', rows: st.staff, actions: [{ label: '지우기', action: 'sf.del', disabled: (r) => r.role === '사장님', why: (r) => (r.role === '사장님' ? '사장님 계정은 지울 수 없어요' : null) }] })}${ui.button({ label: '직원 계정 만들기', icon: 'plus', variant: 'primary', action: 'sf.open', disabled: !!f })}`,
        body: html`${staffHero(st)}<div class="table-card">${form}<div class="table-scroll">${table}</div><div class="table-foot"><div>총 <b class="tnum">${st.staff.length}</b>명</div></div></div>`,
      });
    },
    actions: {
      'sf.open': () => { T.form = { role: '직원', name: '', loginId: '', phone: '', pw: '' }; T.err = {}; App.render(); },
      'sf.cancel': () => { T.form = null; App.dirty = false; App.render(); },
      'sf.f': (el, v) => { const k = { 'sf-role': 'role', 'sf-name': 'name', 'sf-id': 'loginId', 'sf-phone': 'phone', 'sf-pw': 'pw' }[el.id]; T.form[k] = v; delete T.err[k]; App.dirty = true; if (k === 'role') App.render(); },
      'sf.save': () => {
        const f = T.form;
        T.err = {};
        if (!f.name.trim()) T.err.name = '이름을 넣어 주세요';
        if (!App.idOk(f.loginId)) T.err.loginId = '영문 소문자와 숫자로 4~20자를 넣어 주세요';
        else if (O.st.staff.some((x) => x.loginId === f.loginId) || O.loginIds().some((x) => x.id === f.loginId)) T.err.loginId = '이미 쓰고 있는 아이디예요';
        if (!f.phone.trim()) T.err.phone = '휴대폰 번호를 넣어 주세요';
        else if (!/^01\d-?\d{3,4}-?\d{4}$/.test(f.phone)) T.err.phone = '휴대폰 번호를 다시 확인해 주세요';
        if (!App.pwOk(f.pw)) T.err.pw = '영문과 숫자를 섞어 8~20자로 넣어 주세요';
        if (Object.keys(T.err).length) return App.render();
        O.st.staff.push({ id: 'S' + Date.now(), role: f.role, name: f.name.trim(), loginId: f.loginId, phone: f.phone, on: true, at: App.TODAY }); O.save();
        T.form = null; App.dirty = false; App.toast(`${f.name.trim()} ${f.role} 계정을 만들었어요`); App.render();
      },
      'sf.on': (el, id) => { const x = O.st.staff.find((y) => y.id === id); x.on = !x.on; O.save(); App.toast(x.on ? `${x.name} 계정을 다시 쓸 수 있어요` : `${x.name} 계정으로 로그인할 수 없게 했어요`); App.render(); },
      'sf.del': async (el, id) => {
        const x = O.st.staff.find((y) => y.id === id);
        const ok = await App.modal({ title: `${x.name} 계정을 지울까요?`, body: '이 계정으로 더는 로그인할 수 없어요', ok: '지우기', danger: true });
        if (!ok) return;
        O.st.staff = O.st.staff.filter((y) => y.id !== id); O.save(); App.toast('계정을 지웠어요'); App.render();
      },
    },
  };

  /* ---------- 내 정보 ---------- */
  const M = { pw: null, err: {} };
  App.screens.me = {
    title: '내 정보',
    onEnter() { M.pw = null; M.err = {}; O.settleAccReset(); },
    render() {
      const s = O.store();
      const pw = M.pw;
      return O.page({
        title: '내 정보', lines: false,
        body: html`<div class="stack">
          ${ui.panel({ title: '사장님 계정', body: ui.kv([{ label: '아이디', value: s.loginId || '-', num: true }, { label: '이름', value: s.owner }, { label: '휴대폰', value: s.phone, num: true }], 3) })}
          ${ui.panel({ title: '비밀번호', actions: pw ? html`${ui.button({ label: '취소', action: 'pw.cancel' })}${ui.button({ label: '바꾸기', variant: 'primary', action: 'pw.save' })}` : ui.button({ label: '비밀번호 바꾸기', action: 'pw.open' }),
            body: pw ? html`<div class="inline-fields">
              ${ui.field({ label: '지금 비밀번호', forId: 'pw-now', control: ui.input({ id: 'pw-now', type: 'password', value: pw.now, w: 'm', on: 'pw.f', bad: !!M.err.now }), error: M.err.now })}
              ${ui.field({ label: '새 비밀번호', forId: 'pw-new', control: ui.input({ id: 'pw-new', type: 'password', value: pw.next, w: 'm', on: 'pw.f', bad: !!M.err.next }), error: M.err.next })}
              ${ui.field({ label: '새 비밀번호 한 번 더', forId: 'pw-again', control: ui.input({ id: 'pw-again', type: 'password', value: pw.again, w: 'm', on: 'pw.f', bad: !!M.err.again }), error: M.err.again })}
            </div>` : ui.kv([{ label: '비밀번호', value: '********' }], 1) })}
          ${O.settleAccPanels()}
        </div>`,
      });
    },
    actions: {
      ...O.settleAccActions,
      'pw.open': () => { M.pw = { now: '', next: '', again: '' }; M.err = {}; App.render(); },
      'pw.cancel': () => { M.pw = null; App.dirty = false; App.render(); },
      'pw.f': (el, v) => { const k = { 'pw-now': 'now', 'pw-new': 'next', 'pw-again': 'again' }[el.id]; M.pw[k] = v; delete M.err[k]; App.dirty = true; },
      'pw.save': () => {
        const p = M.pw;
        M.err = {};
        if (!p.now) M.err.now = '지금 비밀번호를 넣어 주세요';
        if (!App.pwOk(p.next)) M.err.next = '영문과 숫자를 섞어 8~20자로 넣어 주세요';
        if (p.next !== p.again) M.err.again = '위 비밀번호와 똑같이 넣어 주세요';
        if (Object.keys(M.err).length) return App.render();
        M.pw = null; App.dirty = false; App.toast('비밀번호를 바꿨어요'); App.render();
      },
    },
  };
})();
