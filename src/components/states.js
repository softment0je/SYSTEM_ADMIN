/* 빈 상태, 로딩, 권한 없음
   결과가 없을 때는 무엇을 하면 되는지 한 줄로 안내한다 */
(function () {
  const { html } = App;
  const ui = App.ui;

  ui.empty = ({ text, action, icon = 'inbox' }) => html`<div class="empty">${ui.icon(icon, 28)}<p>${String(text).split('. ').map((t, i) => (i ? html`<br>${t}` : t))}</p>${action || ''}</div>`;

  ui.loading = ({ rows = 8 } = {}) => html`<div class="loading" role="status" aria-live="polite"><div class="loading-label"><span class="spinner"></span><span>불러오고 있어요</span></div>${
    Array.from({ length: rows }, () => html`<div class="sk-row"><i class="sk"></i><i class="sk"></i><i class="sk"></i><i class="sk"></i><i class="sk"></i><i class="sk"></i></div>`)
  }</div>`;

  ui.denied = () => ui.empty({ icon: 'lock', text: '이 메뉴를 볼 권한이 없어요. 필요하면 계정 관리 담당자에게 역할 변경을 요청해 주세요' });
})();
