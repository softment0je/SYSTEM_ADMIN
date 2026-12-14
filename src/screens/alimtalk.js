/* 알림톡 세트: 유형(매장용, 행사용, 체험용)마다 세트를 여러 개 둔다. 세트마다 카카오톡 채널과 보내는 문구가 다르다
   유형마다 기본 세트가 하나 있고, 브랜드나 매장에 다른 세트를 지정할 수 있다 (2026-12-14 결정)
   세트는 개발자가 비즈고 템플릿과 채널을 연동해 만든다. 운영팀은 여기서 세트를 만들거나 문구를 고치지 않고, 연동된 세트를 브랜드와 매장에 지정만 한다
   일반 형식의 매장용/행사용은 이미 연동돼 있어 지정만 바꾸면 바로 그 세트로 보낸다 (시스템관리자 브랜드 알림톡 설정과 같은 방식) */
(function () {
  const { html, ui } = App;
  const D = App.data;
  const T = { type: '' };
  const users = (t) => D.stores.filter((s) => s.serviceStatus !== '해지' && App.talkSetOf(s).id === t.id);
  const brandsOf = (t) => D.brands.filter((b) => b.talkSetId === t.id);
  const rows = () => D.talkSets.filter((t) => !T.type || t.type === T.type);
  App.screens.alimtalk = {
    title: '알림톡 세트',
    render() {
      return html`<div class="page">
        ${ui.pageHead({ title: '알림톡 세트' })}
        ${ui.panel({
          title: '연동된 알림톡 세트',
          tip: ['매장은 매장에 지정한 세트, 브랜드에 지정한 세트, 매장 분류의 기본 세트 순으로 따라요', '체험용은 브랜드나 매장에 지정해야 써요', '새 채널이나 다른 문구가 필요하면 개발 연동을 요청해요'],
          actions: ui.select({ id: 'ts-filter', value: T.type, w: 's', on: 'tsType', placeholder: '모든 유형', options: App.TALK_TYPES, label: '유형으로 거르기' }),
          flush: true,
          body: ui.table({
            rows: rows(), rowKey: 'id', label: '알림톡 세트',
            empty: ui.empty({ text: '이 유형의 세트가 없어요' }),
            columns: [
              { key: 'name', label: '세트 이름', width: 184, render: (t) => html`${t.name}${t.base ? html` ${ui.badge('기본', 'info')}` : ''}` },
              { key: 'type', label: '유형', width: 96 },
              { key: 'channel', label: '카카오톡 채널', width: 128 },
              { key: 'items', label: '보내는 알림톡', width: 264, render: (t) => t.items.join(', ') },
              { key: 'brands', label: '지정한 브랜드', width: 128, render: (t) => { const b = brandsOf(t); return b.length ? b.map((x) => x.name).join(', ') : html`<span class="muted">-</span>`; } },
              { key: 'users', label: '쓰는 매장 수', width: 112, num: true, render: (t) => `${users(t).length}곳` },
            ],
          }),
        })}
      </div>`;
    },
    actions: {
      tsType: (el, v) => { T.type = v; App.render(); },
    },
  };
})();
