/* 컴포넌트 모음: 토큰과 공용 컴포넌트를 한 화면에서 확인한다. 화면을 만들 때는 여기 있는 것만 쓴다 */
(function () {
  const { html, ui } = App;
  const G = { toggle: true, check: true, seg: '매장용', chip: '전체', tab: 'a', text: '' };

  const COLORS = [
    ['brand-900', '#0E3A96'], ['brand-700', '#1247B8'], ['brand-600', '#1654DC'], ['brand-100', '#E7EEFC'], ['brand-050', '#F4F7FE'], ['surface', '#FFFFFF'],
    ['text-900', '#16181A'], ['text-600', '#5F6670'], ['text-400', '#949AA2'], ['line-200', '#E3E6EA'], ['line-100', '#EEF0F3'], ['canvas', '#F5F6F8'],
    ['ok-600', '#11893E'], ['ok-050', '#E2F5E8'], ['warn-600', '#B05F00'], ['warn-050', '#FFEFD6'], ['bad-600', '#D42F27'], ['bad-050', '#FDE6E4'],
  ];
  const TYPE = [['title', '20px 700', '매장 목록'], ['section', '14px 700', '소속 및 분류'], ['body', '14px 400', '한결국밥 성수점'], ['table', '13px 400', 'QR10042'], ['label', '12px 400', '사업자등록번호'], ['caption', '11px 400', '3/8']];
  const SAMPLE = [
    { id: 1, name: '한결국밥 성수점', code: 'QR10042', status: '영업중', amount: 33000 },
    { id: 2, name: '다온카페 판교점', code: 'QR10077', status: '일시중지', amount: 22000 },
    { id: 3, name: '골목국수', code: 'QR10103', status: '영업종료', amount: 55000 },
  ];

  App.screens.gallery = {
    title: '컴포넌트 모음',
    render() {
      return html`<div class="page">
        ${ui.pageHead({ title: '컴포넌트 모음' })}
        ${ui.panel({ title: '색', body: html`<div class="swatches">${COLORS.map(([n, v]) => html`<div class="swatch"><i style="background:${v}"></i><b>${n}</b><span class="tnum">${v}</span></div>`)}</div>` })}
        ${ui.panel({ title: '글자', body: TYPE.map(([n, s, ex]) => html`<div class="type-row"><b>${n}</b><span>${s}</span><span style="font:${s.split(' ')[1]} ${s.split(' ')[0]}/1.5 var(--font);color:var(--text-900)">${ex}</span></div>`) })}
        ${ui.panel({ title: '버튼', body: html`
          <div class="gallery-row">${ui.button({ label: '승인', variant: 'primary' })}${ui.button({ label: '보완 요청' })}${ui.button({ label: '조건 초기화', variant: 'ghost', icon: 'refresh' })}${ui.button({ label: '해지 접수', variant: 'danger-line' })}${ui.button({ label: '삭제', variant: 'danger' })}${ui.button({ label: '승인', variant: 'primary', disabled: true })}</div>
          <div class="gallery-row">${ui.button({ label: '열 설정', icon: 'columns', size: 'sm' })}${ui.button({ label: '재결제', variant: 'primary', size: 'sm' })}${ui.button({ title: '내려받기', icon: 'download' })}</div>` })}
        ${ui.panel({ title: '입력 칸', tip: ['칸 너비는 넣을 수 있는 글자 수에 맞춰요.', '설명은 칸 아래가 아니라 이 물음표에 둬요.'], body: html`<div class="form-grid">
          ${ui.formRow({ label: '사업자등록번호', tip: ['000-00-00000 형식으로 넣어요'], forId: 'g-biz', control: ui.input({ id: 'g-biz', w: 's', max: 12, placeholder: '000-00-00000' }) })}
          ${ui.formRow({ label: '매장명', forId: 'g-name', control: ui.input({ id: 'g-name', w: 'l', max: 30, value: '한결국밥 성수점' }) })}
          ${ui.formRow({ label: '영업 지급 수수료', forId: 'g-rate', control: ui.input({ id: 'g-rate', w: 'xs', max: 5, num: true, value: '0.20', suffix: '%' }) })}
          ${ui.formRow({ label: '대표자', forId: 'g-owner', control: ui.input({ id: 'g-owner', w: 's', max: 20, value: '' }), error: '대표자 이름을 넣어 주세요' })}
          ${ui.formRow({ label: '소속 브랜드', forId: 'g-brand', control: ui.select({ id: 'g-brand', w: 'm', value: 'b1', options: App.data.brands.map((b) => ({ value: b.id, label: b.name })) }) })}
          ${ui.formRow({ label: '송장번호', forId: 'g-inv', control: ui.input({ id: 'g-inv', w: 'm', max: 20, value: '6012 3345 8890' }), warn: '이 매장에 진행 중인 배송이 있어요' })}
          ${ui.formRow({ label: '비활성 칸', forId: 'g-dis', control: ui.input({ id: 'g-dis', w: 'm', value: '1.90%', disabled: true }) })}
          ${ui.formRow({ label: '메모', forId: 'g-memo', control: ui.textarea({ id: 'g-memo', rows: 3, w: 'l', max: 500, value: G.text, on: 'text' }) })}
        </div>` })}
        ${ui.panel({ title: '선택', body: html`
          <div class="gallery-row">${ui.toggle({ checked: G.toggle, action: 'toggle', label: '통합결제' })}<span>통합결제</span>${ui.toggle({ checked: true, disabled: true, label: '비활성 토글' })}${ui.checkbox({ id: 'g-check', checked: G.check, label: '사업자등록증', on: 'check' })}${ui.checkbox({ id: 'g-check2', checked: false, label: '비활성', disabled: true })}</div>
          <div class="gallery-row">${ui.segmented({ items: [{ value: '매장용', label: '매장용' }, { value: '행사용', label: '행사용' }], value: G.seg, action: 'seg', label: '매장 분류' })}</div>
          <div class="gallery-row">${ui.chips({ items: ['전체', '영업중', '결제 실패'], active: G.chip, action: 'chip', counts: { 전체: 138, 영업중: 112, '결제 실패': 9 } })}</div>
          <div class="gallery-row">${['영업중', '일시중지', '결제 실패', '무료 기간', '영업종료'].map((b) => ui.badge(b))}${ui.stageDots(['done', 'done', 'done', 'wait', 'na', 'wait', 'wait', 'wait'], '#/ui')}</div>` })}
        ${ui.panel({ title: '탭', body: ui.tabs([{ key: 'a', label: '매장 정보', action: 'tab' }, { key: 'b', label: '운영 단계', action: 'tab' }, { key: 'c', label: '이용료 및 결제', action: 'tab' }], G.tab) })}
        ${ui.panel({ title: '표', flush: true, body: html`<div class="gallery-table">${ui.tableCard({
          key: 'gallery', total: SAMPLE.length,
          table: ui.table({ sticky: 1, rows: SAMPLE, columns: [
            { key: 'name', label: '매장명', width: 200 }, { key: 'code', label: '매장식별코드', width: 120, tnum: true },
            { key: 'status', label: '영업 상태', width: 100, render: (r) => ui.badge(r.status) }, { key: 'amount', label: '금액', width: 120, num: true, render: (r) => App.fmt.won(r.amount) },
          ] }),
        })}</div>` })}
        ${ui.panel({ title: '빈 상태, 로딩 및 권한 없음', body: html`<div class="form-grid">${ui.empty({ text: '조건에 맞는 매장이 없어요. 조건을 풀고 매장명만으로 찾아 주세요' })}${ui.denied()}</div>${ui.loading({ rows: 3 })}` })}
        ${ui.panel({ title: '팝업 및 화면 안 메시지', body: html`<div class="gallery-row">${ui.button({ label: '저장 안 하고 나가기 팝업', action: 'leave' })}${ui.button({ label: '삭제 팝업', action: 'del' })}${ui.button({ label: '화면 안 메시지', action: 'toast' })}</div>` })}
      </div>`;
    },
    actions: {
      toggle: () => { G.toggle = !G.toggle; App.render(); },
      check: (el, v) => { G.check = v; App.render(); },
      seg: (el, v) => { G.seg = v; App.render(); },
      chip: (el, v) => { G.chip = v; App.render(); },
      tab: (el, v) => { G.tab = v; App.render(); },
      text: (el, v) => { G.text = v; },
      leave: () => App.modal({ title: '저장하지 않고 나갈까요?', body: '바꾼 내용이 사라져요', ok: '나가기', cancel: '계속 편집', danger: true }),
      del: () => App.modal({ title: '배송을 삭제할까요?', body: '삭제한 배송은 되돌릴 수 없어요', ok: '삭제', danger: true }),
      toast: () => App.toast('매장 정보를 저장했어요'),
    },
  };
})();
