/* 보여 주는 컴포넌트: 상태 표시, 칩, 탭, 패널, 항목과 값, 화면 제목, 운영 단계 점, 팝오버 */
(function () {
  const { html, attrs, fmt } = App;
  const ui = App.ui;

  /* 상태 색은 ok/warn/bad/brand/neutral 다섯 가지만 */
  const TONE = {
    영업중: 'ok', 정상: 'ok', 완료: 'ok', 연결됨: 'ok', 배송완료: 'ok', 결제완료: 'ok', '결제 완료': 'ok', '카드 미등록': 'warn', '결제 전': 'neutral', '결제 중': 'brand',
    일시중지: 'warn', '승인 대기': 'warn', '서류 보완': 'warn', '배정만 됨': 'warn', 배송준비: 'warn', 대기: 'neutral',
    '무료 기간': 'brand', '첫 결제 전': 'brand', '상담 필요': 'brand', 배송중: 'brand', '지금 할 일': 'brand',
    '결제 실패': 'bad', 해지: 'bad', 반려: 'bad',
    영업종료: 'neutral', '작성 중': 'neutral', 재고: 'neutral', '해당 없음': 'neutral', 선택: 'neutral',
    '이용 중': 'ok', '해지 예약': 'bad', 재제출: 'brand', 제출: 'ok', '보완 필요': 'warn', 미제출: 'neutral',
    '진행 중': 'warn', 미요청: 'neutral', 주문접수: 'brand', 취소: 'bad', 활성: 'ok', 중지: 'neutral',
    사용: 'ok', '사용 중지': 'bad', '사용 안 함': 'neutral', 면제: 'neutral', 상담: 'brand', 특이사항: 'warn',
    '연락 기록': 'neutral', '상태 변경': 'neutral', '수정': 'neutral', '보낸 메시지': 'neutral',
  };
  ui.tone = (label) => TONE[label] || 'neutral';
  ui.badge = (label, tone) => (label && label !== '-'
    ? html`<span class="badge tone-${tone || ui.tone(label)}">${label}</span>`
    : html`<span class="muted">-</span>`);

  /* 필터 칩: 상태 이름이면 표의 상태 배지와 같은 색을 쓴다 (2026-12-11) */
  ui.chip = ({ label, count, active, action, value }) => html`<button ${attrs({
    type: 'button', class: 'chip' + (TONE[label] ? ' chip-tone tone-' + TONE[label] : '') + (active ? ' is-active' : ''), 'data-action': action,
    'data-value': value == null ? label : value, 'aria-pressed': active ? 'true' : 'false',
  })}>${label}${count != null ? html`<span class="chip-count">${fmt.num(count)}</span>` : ''}</button>`;
  ui.chips = ({ items, active, action, counts }) => html`<div class="chips" role="group" aria-label="상태로 거르기">${
    items.map((l) => ui.chip({ label: l, count: counts ? counts[l] || 0 : null, active: l === active, action }))
  }</div>`;

  /* 탭: href 가 있으면 주소가 바뀌는 탭, 없으면 화면 안 탭 */
  ui.tabs = (items, active) => html`<nav class="tabs" role="tablist">${items.map((t) => {
    const on = t.key === active;
    return t.href
      ? html`<a ${attrs({ class: 'tab' + (on ? ' is-active' : ''), href: t.href, role: 'tab', 'aria-selected': on ? 'true' : 'false' })}>${t.label}</a>`
      : html`<button ${attrs({ type: 'button', class: 'tab' + (on ? ' is-active' : ''), role: 'tab', 'aria-selected': on ? 'true' : 'false', 'data-action': t.action, 'data-value': t.key })}>${t.label}</button>`;
  })}</nav>`;

  /* 패널: 제목은 상자 밖 위에 두고, 상자에는 내용만 담는다. 상자는 위 선과 아래 선으로만 나눈다 (2026-12-08 결정, 전체 공통)
     flush 는 표처럼 안쪽 여백 없이 꽉 채우는 내용 */
  ui.panel = ({ title, tip, actions, body, flush, id }) => html`<section ${attrs({ class: 'block', id })}>${
    title || actions ? html`<header class="block-head"><div class="panel-title"><h2>${title}</h2>${tip ? ui.tip(tip, 'left') : ''}</div>${actions ? html`<div class="panel-actions">${actions}</div>` : ''}</header>` : ''
  }<div class="block-body${flush ? ' flush' : ''}">${body}</div></section>`;

  /* 정보 묶음: 라벨을 값 바로 왼쪽에 붙여 한 줄로 읽히게 하고, 줄마다 가는 선으로 나눈다. 한 줄에 셋까지 (2026-12-08) */
  ui.kv = (items, cols = 3) => html`<dl class="kv" style="--cols:${Math.min(cols, 3)}">${items.filter(Boolean).map((it) => html`<div class="kv-item${it.span ? ' span-' + it.span : ''}"><dt>${it.label}${it.tip ? ui.tip(it.tip) : ''}</dt><dd class="${it.num ? 'tnum' : ''}">${it.value == null || it.value === '' ? '-' : it.value}</dd></div>`)}</dl>`;

  ui.pageHead = ({ title, tip, back, badges, actions }) => html`<div class="page-head"><div class="page-head-main">${
    back ? html`<a class="back" href="${back.href}">${ui.icon('chevronLeft', 14)}<span>${back.label}</span></a>` : ''
  }<div class="page-title"><h1 title="${typeof title === 'string' ? title : ''}">${title}</h1>${tip ? ui.tip(tip) : ''}${badges || ''}</div></div>${actions ? html`<div class="page-actions">${actions}</div>` : ''}</div>`;

  /* 운영 단계: 점 여덟 개. 채운 점은 완료, 테두리 점은 지금 할 일, 점선은 해당 없음 */
  App.STAGES = ['가입', '매장 정보 및 사업자 확인', '서비스 선택', '메뉴 등록 및 주문 화면 검수', '이용료 결제수단 등록', '선불 결제 신청', 'QR카드 제작/설치', '첫 주문 확인'];
  /* 보여 주는 순서: 가입 화면에서 카드를 메뉴보다 먼저 등록하므로 이용료 결제수단 등록(4)을 메뉴 등록(3) 앞에 둔다 (2026-12-11)
     stages 배열의 자리(데이터 의미)는 그대로 두고 보여 주는 순서와 번호만 바꾼다 */
  /* 서비스 선택(2)은 가입 화면에서 고르는 것이 없어져 단계에서 뺀다. 가입하면 QR오더 후불로 시작 (2026-12-15 결정) */
  App.STAGE_ORDER = [0, 1, 4, 3, 5, 6, 7];
  App.stageNo = (i) => App.STAGE_ORDER.indexOf(i) + 1;
  App.stageList = (stages) => App.STAGE_ORDER.map((i, k) => ({ i, no: k + 1, v: stages[i], name: App.STAGES[i] }));
  App.stageInfo = (stages) => {
    const applicable = App.STAGE_ORDER.map((i) => stages[i]).filter((s) => s !== 'na');
    const done = applicable.filter((s) => s === 'done').length;
    const now = App.STAGE_ORDER.find((i) => stages[i] === 'wait');
    const n = now === undefined ? -1 : now;
    return { done, total: applicable.length, now: n, nowNo: n >= 0 ? App.stageNo(n) : null, nowName: n >= 0 ? App.STAGES[n] : null };
  };
  ui.stageDots = (stages, href) => {
    const info = App.stageInfo(stages);
    const label = info.nowName ? `지금 할 일 ${info.nowName} (${info.done}/${info.total})` : `완료 (${info.done}/${info.total})`;
    return html`<a ${attrs({ class: 'dots', href, title: label, 'aria-label': '운영 단계 ' + label })}>${App.stageList(stages).map(({ v: s, i }) => html`<span class="dot${s === 'done' ? ' is-done' : s === 'na' ? ' is-na' : i === info.now ? ' is-now' : ''}"></span>`)}</a>`;
  };

  /* 운영 단계 한 줄: 지금 할 단계 번호 및 이름. 필터의 번호와 같다. 다 끝나면 완료 */
  ui.stageText = (stages, href) => {
    const info = App.stageInfo(stages);
    const text = info.nowName ? `${info.nowNo}. ${info.nowName}` : '완료';
    const title = `${text} (${info.done}/${info.total})`;
    return html`<a ${attrs({ class: 'stage-text' + (info.nowName ? '' : ' is-done'), href, title, 'aria-label': '운영 단계 ' + title })}>${text}</a>`;
  };

  /* 칸 근처나 버튼 근처에 바로 붙이는 메시지 (배경 상자 없이 글자와 아이콘만) */
  ui.msg = (text, tone = 'bad') => html`<p class="inline-msg is-${tone}">${ui.icon(tone === 'ok' ? 'check' : 'alert', 16)}<span>${text}</span></p>`;

  /* 상세 검색 패널: items 는 [{ field, span }], 라벨이 위에 오는 4열 격자. 접으면 적용 중인 조건 수만 보여 준다 */
  /* 조건을 바꿔도 바로 찾지 않는다. '검색'을 누르거나 입력 칸에서 엔터를 쳐야 찾는다 (2026-12-10) */
  ui.searchPanel = ({ items, open = true, count = 0, dirty = false, toggle = 'toggle', reset = 'reset', search = 'search', collapsible = true }) => {
    const resetBtn = ui.button({ label: '조건 초기화', size: 'sm', icon: 'refresh', action: reset, disabled: count === 0 && !dirty });
    const searchBtn = ui.button({ label: '검색', size: 'sm', variant: 'primary', icon: 'search', action: search });
    const toggleBtn = collapsible ? ui.button({ label: open ? '상세 검색 접기' : '상세 검색 펼치기', variant: 'ghost', size: 'sm', icon: open ? 'chevronUp' : 'chevronDown', action: toggle }) : '';
    if (!open) {
      return html`<section class="search-panel" aria-label="상세 검색"><div class="search-summary"><p class="search-summary-text">${count ? html`검색 조건 <b class="tnum">${count}</b>개 적용 중` : '전체'}</p><div class="btn-group">${resetBtn}${toggleBtn}</div></div></section>`;
    }
    const used = items.reduce((t, it) => t + (it.span || 1), 0);
    /* 버튼 세 개는 한 칸에 다 들어가지 않아 남은 칸이 하나면 다음 줄을 통째로 쓴다 */
    const left = 4 - (used % 4);
    const rest = left === 1 && collapsible ? 4 : left;
    return html`<section class="search-panel" aria-label="상세 검색"><div class="search-grid">${items.map((it) => html`<div class="${it.span ? 'span-' + it.span : ''}">${it.field}</div>`)}<div class="search-actions span-${rest === 4 ? 4 : rest}" style="${rest === 4 ? 'grid-column:1 / -1' : ''}">${resetBtn}${searchBtn}${toggleBtn}</div></div></section>`;
  };
  /* 범위 입력 (기간, 금액, 비율) */
  ui.range = ({ from, to, values, type = 'text', w = 's', suffix, on, error, max }) => html`<div class="range">${ui.input({ id: from, value: values[0], type, w, num: type !== 'date', suffix, on, label: '부터', max })}<span class="range-sep">~</span>${ui.input({ id: to, value: values[1], type, w, num: type !== 'date', suffix, on, label: '까지', max })}</div>${ui.fieldMsg(error)}`;

  /* 팝오버: trigger 버튼은 action 'app.popover', value 에 key 를 넣는다 */
  ui.popover = ({ key, trigger, body, align = 'right' }) => html`<div class="popover">${trigger}${App.state.popover === key ? html`<div class="popover-panel align-${align}">${body}</div>` : ''}</div>`;
  App.actions['app.popover'] = (el, v) => { App.state.popover = App.state.popover === v ? null : v; App.render(); };
})();
