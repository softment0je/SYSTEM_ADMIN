/* 버튼과 입력 컴포넌트 */
(function () {
  const { html, raw, attrs } = App;
  const ui = App.ui;
  const dataAttrs = (d) => Object.fromEntries(Object.entries(d || {}).map(([k, v]) => ['data-' + k, v]));

  /* 버튼: primary(주요) / secondary(보조) / ghost / danger(되돌릴 수 없는 확정) / danger-line(해지 같은 중단 동작)
     비활성은 회색만 바꾸고 문구는 그대로 둔다 */
  ui.button = ({ label, variant = 'secondary', action, value, data, disabled, icon, href, size, id, title, target, why }) => {
    const cls = ['btn', 'btn-' + variant, size && 'btn-' + size, !label && 'btn-icon'].filter(Boolean).join(' ');
    const inner = html`${icon ? ui.icon(icon, size === 'sm' ? 14 : 16) : ''}${label ? html`<span>${label}</span>` : ''}`;
    if (href && !disabled) return html`<a ${attrs({ class: cls, href, id, title, target })}>${inner}</a>`;
    const btn = html`<button ${attrs({ type: 'button', class: cls, id, title: disabled && why ? why : title, 'aria-label': label ? null : title, 'data-action': action, 'data-value': value, disabled: !!disabled, ...dataAttrs(data) })}>${inner}</button>`;
    /* 꺼진 버튼은 마우스를 올리면 왜 누를 수 없는지 보여 준다. 꺼진 버튼은 마우스 동작을 받지 않으므로 바깥 칸에 설명을 단다 (2026-12-11) */
    return disabled && why ? html`<span class="btn-why" title="${why}">${btn}</span>` : btn;
  };

  /* 입력 칸: 너비(w)는 넣을 수 있는 글자 수에 맞춰 xs/s/m/l/xl 중에서 고른다 */
  ui.input = ({ id, value = '', w = 'm', max, min, placeholder, disabled, readonly, on, enter, type = 'text', num, suffix, bad, label }) => {
    const el = html`<input ${attrs({
      id, class: `input w-${w}${num ? ' num' : ''}${bad ? ' is-bad' : ''}`, type, value: value == null ? '' : value,
      maxlength: max, min, placeholder, disabled: !!disabled, readonly: !!readonly, 'aria-label': label,
      'data-input': on, 'data-enter': enter, autocomplete: 'off', 'aria-invalid': bad ? 'true' : null,
    })}>`;
    return suffix ? html`<span class="input-wrap">${el}<span class="input-suffix">${suffix}</span></span>` : el;
  };
  ui.search = (o) => html`<span class="input-search">${ui.icon('search', 16)}${ui.input(o)}</span>`;

  ui.select = ({ id, value, options, w = 'm', disabled, on, placeholder, label, bad }) => html`<select ${attrs({ id, class: `select w-${w}${bad ? ' is-bad' : ''}${placeholder != null && (value == null || value === '') ? ' is-empty' : ''}`, disabled: !!disabled, 'data-change': on, 'aria-label': label })}>${
    placeholder != null ? html`<option value="">${placeholder}</option>` : ''
  }${options.map((o) => {
    const v = typeof o === 'object' ? o.value : o;
    const l = typeof o === 'object' ? o.label : o;
    return html`<option ${attrs({ value: v, selected: String(v) === String(value == null ? '' : value) })}>${l}</option>`;
  })}</select>`;

  /* 여러 줄 칸: 내용이 늘어도 칸 크기는 그대로, 칸 안에서 스크롤 */
  ui.textarea = ({ id, value = '', rows = 4, w = 'l', max, on, placeholder, disabled, label }) => html`<textarea ${attrs({ id, class: `textarea w-${w}`, rows, maxlength: max, placeholder, disabled: !!disabled, 'data-input': on, 'aria-label': label })}>${value}</textarea>`;

  /* 토글: 하위 항목의 활성/비활성만 정한다. 문구는 상태와 관계없이 고정 */
  ui.toggle = ({ id, checked, action, value, disabled, label }) => html`<button ${attrs({
    id, type: 'button', class: 'toggle' + (checked ? ' is-on' : ''), role: 'switch', 'aria-checked': checked ? 'true' : 'false',
    'aria-label': label, 'data-action': action, 'data-value': value, disabled: !!disabled,
  })}><span class="toggle-knob"></span></button>`;

  ui.checkbox = ({ id, checked, label, on, value, disabled, ariaLabel }) => html`<label class="check${disabled ? ' is-disabled' : ''}"><input ${attrs({
    id, type: 'checkbox', checked: !!checked, disabled: !!disabled, 'data-change': on, 'data-value': value, 'aria-label': ariaLabel,
  })}><span class="check-box">${ui.icon('check', 12)}</span>${label ? html`<span>${label}</span>` : ''}</label>`;

  ui.segmented = ({ items, value, action, disabled, label }) => html`<div class="seg" role="radiogroup" ${attrs({ 'aria-label': label })}>${items.map((it) => html`<button ${attrs({
    type: 'button', class: 'seg-item' + (it.value === value ? ' is-active' : ''), role: 'radio',
    'aria-checked': it.value === value ? 'true' : 'false', 'data-action': action, 'data-value': it.value, disabled: !!disabled,
  })}>${it.label}</button>`)}</div>`;

  /* 툴팁: 물음표에 올리면 손가락 커서. 문장마다 한 줄씩 */
  ui.tip = (lines, pos) => html`<span class="tip${pos ? ' tip-' + pos : ''}" tabindex="0" role="button" aria-label="도움말">${ui.icon('help', 15)}<span class="tip-bubble" role="tooltip">${
    [].concat(lines).map((l, i) => html`${i ? raw('<br>') : ''}${l}`)
  }</span></span>`;

  /* 오류와 경고는 툴팁이 아니라 칸 바로 아래에 */
  ui.fieldMsg = (error, warn) => (error
    ? html`<p class="field-msg is-bad">${ui.icon('alert', 14)}<span>${error}</span></p>`
    : warn ? html`<p class="field-msg is-warn">${ui.icon('alert', 14)}<span>${warn}</span></p>` : '');

  /* 라벨이 위에 오는 칸 */
  ui.field = ({ label, tip, control, error, warn, forId }) => html`<div class="field"><div class="field-label"><label ${attrs({ for: forId })}>${label}</label>${tip ? ui.tip(tip) : ''}</div>${control}${ui.fieldMsg(error, warn)}</div>`;

  /* 라벨이 왼쪽에 오는 상세 화면용 줄 */
  ui.formRow = ({ label, tip, control, error, warn, forId }) => html`<div class="form-row"><div class="form-label"><label ${attrs({ for: forId })}>${label}</label>${tip ? ui.tip(tip) : ''}</div><div class="form-control">${control}${ui.fieldMsg(error, warn)}</div></div>`;
})();
