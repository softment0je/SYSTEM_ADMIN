/* 테이블 목록 (QR-107, 2026-12-14 결정)
   관리자사이트 매장 상세와 사장님사이트 '테이블 및 QR'이 같은 목록을 보고 고친다. 어느 쪽에서 바꿔도 양쪽에 같게 보인다
   항목: 번호, 테이블명, 층, 사용 여부. 사용 안 함 테이블은 손님이 QR로 주문할 수 없다
   POS 연동 매장도 여기서 테이블을 추가할 수 있다. POS의 테이블 번호와 같은 번호로 넣는다
   [변경]을 누르면 표가 입력 칸으로 바뀌고, [+ 테이블 추가]로 줄을 더한 뒤 [저장] 또는 [취소] */
(function () {
  const { html, ui } = App;
  const T = { code: null, d: null, err: '' };
  /* 매장의 테이블 목록. 저장한 목록이 없으면 테이블 주문 매장의 처음 값(설치 뒤 6개)을 쓴다 */
  App.tablesOf = (s) => (s.tables ? s.tables : s.installDate && s.opForm === '먹고가기' ? Array.from({ length: 6 }, (_, i) => ({ id: 'T' + (i + 1), no: i + 1, name: `테이블 ${i + 1}`, area: i < 4 ? '1층' : '2층', on: true })) : []);

  App.tablePanel = (s, { qrOf, by } = {}) => {
    const list = App.tablesOf(s);
    const edit = T.code === s.code && T.d;
    const pos = s.pos === '사용';
    const body = edit
      ? html`<div class="table-scroll"><table class="table"><thead><tr><th style="width:96px">번호</th><th>테이블명</th><th style="width:136px">층</th><th style="width:104px">사용 여부</th><th style="width:72px"></th></tr></thead><tbody>${T.d.map((t, i) => html`<tr>
          <td>${ui.input({ id: `tb-no-${i}`, value: t.no, w: 'xs', num: true, max: 4, on: 'tb.f', label: '번호' })}</td>
          <td>${ui.input({ id: `tb-name-${i}`, value: t.name, w: 'm', max: 20, on: 'tb.f', label: '테이블명' })}</td>
          <td>${ui.input({ id: `tb-area-${i}`, value: t.area, w: 's', max: 10, on: 'tb.f', label: '층' })}</td>
          <td class="center">${ui.toggle({ checked: t.on, action: 'tb.on', value: String(i), label: `${t.name} 사용` })}</td>
          <td class="center">${t.isNew ? ui.button({ label: '빼기', size: 'sm', variant: 'ghost', action: 'tb.del', value: String(i) }) : ''}</td>
        </tr>`)}</tbody></table></div>
        <div style="padding:var(--sp-12) var(--sp-24) var(--sp-16)">${ui.button({ label: '테이블 추가', icon: 'plus', size: 'sm', action: 'tb.add' })}${T.err ? ui.msg(T.err) : ''}</div>`
      : ui.table({
        label: '테이블', rows: list, rowKey: 'id',
        empty: ui.empty({ text: '등록한 테이블이 없어요. 변경을 눌러 테이블을 추가할 수 있어요' }),
        columns: [
          { key: 'no', label: '번호', width: 72, num: true },
          { key: 'name', label: '테이블명', width: 160, grow: true },
          { key: 'area', label: '층', width: 96 },
          { key: 'on', label: '사용 여부', width: 96, render: (t) => ui.badge(t.on === false ? '사용 안 함' : '사용', t.on === false ? 'neutral' : 'ok') },
          ...(qrOf ? [{ key: 'qr', label: '연결한 QR카드', width: 144, render: (t) => qrOf(t) || '-' }] : []),
        ],
      });
    return ui.panel({
      title: '테이블',
      tip: ['사장님사이트 테이블 및 QR과 같은 목록이에요', '사용 안 함 테이블은 손님이 QR로 주문할 수 없어요', ...(pos ? ['POS 연동 매장이라 POS의 테이블 번호와 같은 번호로 넣어 주세요'] : [])],
      actions: html`${pos ? ui.badge('POS 연동', 'brand') : ''}${edit ? html`${ui.button({ label: '취소', size: 'sm', action: 'tb.cancel' })}${ui.button({ label: '저장', size: 'sm', variant: 'primary', action: 'tb.save', value: by || '' })}` : ui.button({ label: '변경', size: 'sm', action: 'tb.open', value: s.code })}`,
      flush: true,
      body,
    });
  };

  const store = () => App.storeBy(T.code);
  Object.assign(App.actions, {
    'tb.open': (el, code) => { T.code = code; T.d = JSON.parse(JSON.stringify(App.tablesOf(store()))); T.err = ''; App.dirty = true; App.render(); },
    'tb.cancel': () => { T.code = null; T.d = null; T.err = ''; App.dirty = false; App.render(); },
    'tb.f': (el, v) => { const [, k, i] = el.id.split('-'); T.d[i][k] = k === 'no' ? v.replace(/\D/g, '') : v; T.err = ''; App.dirty = true; },
    'tb.on': (el, i) => { T.d[i].on = T.d[i].on === false; App.render(); },
    'tb.add': () => { const no = Math.max(0, ...T.d.map((t) => Number(t.no) || 0)) + 1; T.d.push({ id: 'T' + Date.now() + T.d.length, no, name: `테이블 ${no}`, area: T.d.length ? T.d[T.d.length - 1].area : '1층', on: true, isNew: true }); App.render(); },
    'tb.del': (el, i) => { T.d.splice(Number(i), 1); App.render(); },
    'tb.save': (el, by) => {
      const nos = T.d.map((t) => String(t.no).trim());
      if (T.d.some((t) => !String(t.no).trim() || !t.name.trim())) { T.err = '번호와 테이블명을 모두 넣어 주세요'; return App.render(); }
      if (new Set(nos).size !== nos.length) { T.err = '같은 번호가 있어요. 번호를 다르게 넣어 주세요'; return App.render(); }
      if (new Set(T.d.map((t) => t.name.trim())).size !== T.d.length) { T.err = '같은 테이블명이 있어요. 이름을 다르게 넣어 주세요'; return App.render(); }
      const s = store();
      const before = App.tablesOf(s).length;
      const tables = T.d.map((t) => ({ id: t.id, no: Number(t.no), name: t.name.trim(), area: t.area.trim(), on: t.on !== false })).sort((a, b) => a.no - b.no);
      App.syncPatch(s.code, (p) => { p.fields.tables = tables; p.logs.push({ id: 'TL-' + s.code + '-' + Date.now(), kind: '수정', at: App.nowStamp(), text: `테이블 목록을 고쳤어요 (${before}개에서 ${tables.length}개)`, by: by === 'owner' ? '사장님' : App.me().name }); });
      if (App.onTablesSaved) App.onTablesSaved(s, tables);
      T.code = null; T.d = null; App.dirty = false;
      App.toast(by === 'owner' ? '테이블을 저장했어요' : '테이블을 저장했어요. 사장님사이트에도 같게 보여요'); App.render();
    },
  });
})();
