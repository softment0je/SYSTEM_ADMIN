/* 팝업과 화면 안 메시지 */
(function () {
  'use strict';
  const { esc } = App;

  /* 팝업: 제목은 하려는 일을 묻고 본문은 결과만. 버튼 두 개까지, 가운데 정렬.
     danger, irreversible 이면 되돌릴 수 없는 동작이라 주요 버튼을 왼쪽에 둔다. irreversible 은 빨간색을 쓰지 않는다 */
  App.modal = ({ title, body, ok, cancel = '닫기', cancelValue = false, danger = false, irreversible = false, content, onOk }) => new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    const okBtn = `<button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-m="ok">${esc(ok)}</button>`;
    const cBtn = `<button type="button" class="btn btn-secondary" data-m="cancel">${esc(cancel)}</button>`;
    root.innerHTML = `<div class="modal-overlay"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="m-title">`
      + `<h2 id="m-title" class="modal-title">${esc(title)}</h2>`
      + (body ? `<p class="modal-body">${esc(body)}</p>` : '')
      + (content ? `<div class="modal-content">${content}</div>` : '')
      + `<div class="modal-actions">${!ok ? cBtn : danger || irreversible ? okBtn + cBtn : cBtn + okBtn}</div></div></div>`;
    const prevFocus = document.activeElement;
    const close = (v) => {
      root.innerHTML = '';
      document.removeEventListener('keydown', key, true);
      if (prevFocus && prevFocus.focus) prevFocus.focus();
      resolve(v);
    };
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(false); } };
    document.addEventListener('keydown', key, true);
    root.querySelector('[data-m="cancel"]').onclick = () => close(cancelValue);
    /* 안의 링크를 누르면 창을 닫고 그 화면으로 간다. 확인 버튼 없는 보기 전용 창도 쓴다 */
    root.querySelectorAll('.modal-content a[href]').forEach((a) => { a.addEventListener('click', () => close(false)); });
    if (ok) root.querySelector('[data-m="ok"]').onclick = () => {
      if (!onOk) return close(true);
      const r = onOk(root);
      if (r !== false) close(r === undefined ? true : r);
    };
    root.querySelector('.modal-overlay').onmousedown = (e) => { if (e.target.classList.contains('modal-overlay')) close(false); };
    (root.querySelector('input,select,textarea') || root.querySelector('[data-m="cancel"]')).focus();
  });

  /* 처리 결과와 단순 안내는 팝업 대신 화면 안 메시지로 */
  App.toast = (msg, tone = 'ok') => {
    const el = document.getElementById('toast-root');
    const icon = tone === 'ok' ? 'check' : 'alert';
    el.innerHTML = `<div class="toast tone-${tone}" role="status">${App.ui.icon(icon, 16).s}<span>${esc(msg)}</span></div>`;
    clearTimeout(App._toastTimer);
    App._toastTimer = setTimeout(() => { el.innerHTML = ''; }, 3200);
  };
})();
