/* 미주문 매장 (QR-108, 2026-12-14 결정)
   설치일을 개통일로 본다. 설치일 포함 7일(D+0~D+6) 또는 30일(D+0~D+29) 동안 주문이 0건이고 그 기간이 다 지난 매장을 보여 준다
   운영팀이 전화(아웃콜)로 쓰지 않는 이유를 듣고 사용 방법을 안내한 뒤 결과를 기록한다. 기록은 매장 이력에도 연락 기록으로 남는다 */
(function () {
  const { html, ui, fmt } = App;
  const D = App.data;
  const RESULTS = ['부재중', '재통화 예정', '안내 완료', '사용 거부'];
  const REASONS = ['사용 방법을 모름', '손님 이용 적음', '설치·기기 문제', '매장 사정(휴업 등)', '기타'];
  const TONE = { 미진행: 'warn', 부재중: 'neutral', '재통화 예정': 'brand', '안내 완료': 'ok', '사용 거부': 'bad' };

  const age = (s) => App.diffDays(s.installDate, App.TODAY);
  /* 설치일부터 n일 동안 주문이 없었고 그 n일이 다 지났는지 */
  const none = (s, n) => !!s.installDate && s.serviceStatus !== '해지' && s.stages[7] !== 'na' && age(s) >= n && (!s.firstOrderAt || App.diffDays(s.installDate, s.firstOrderAt) >= n);
  App.noOrder = { d7: (s) => none(s, 7), d30: (s) => none(s, 30), wait: (s) => !!s.installDate && s.serviceStatus !== '해지' && s.stages[7] !== 'na' && age(s) < 7 && !s.firstOrderAt };
  const callState = (s) => ((s.outcalls || []).length ? s.outcalls[s.outcalls.length - 1].result : '미진행');
  /* 메뉴 NEW: 7일/30일 미주문인데 아직 전화하지 않은 매장이 있을 때만 */
  App.noOrderNew = () => D.stores.some((s) => App.noOrder.d7(s) && callState(s) === '미진행');

  const CHIPS = ['7일 미주문', '30일 미주문', '설치 7일 이내'];
  const test = { '7일 미주문': App.noOrder.d7, '30일 미주문': App.noOrder.d30, '설치 7일 이내': App.noOrder.wait };

  App.screens.noOrders = App.listScreen({
    id: 'no', menu: 'noOrders', title: '미주문 매장', rowKey: 'code',
    tip: ['설치일 포함 7일 또는 30일 동안 주문이 없고 그 기간이 지난 매장이에요', '설치 7일 이내는 아직 기간이 지나지 않아 확인을 기다리는 매장이에요', '아웃콜 기록은 매장 이력에도 연락 기록으로 남아요'],
    rows: () => D.stores.filter((s) => App.noOrder.d7(s) || App.noOrder.wait(s)).sort((a, b) => (a.installDate < b.installDate ? 1 : -1)),
    emptyText: '이 조건의 미주문 매장이 없어요',
    chips: { items: CHIPS, test: (s, c) => test[c](s) },
    filters: [
      { key: 'name', label: '매장명', type: 'text', get: (s) => s.name + s.code },
      { key: 'call', label: '아웃콜 상태', type: 'select', options: ['미진행', ...RESULTS], get: callState, w: 's' },
      { key: 'install', label: '설치일', type: 'date', get: (s) => s.installDate },
    ],
    listBarRight: () => ui.button({ label: '엑셀 내려받기', icon: 'download', action: 'noExcel' }),
    rowActions: () => [{ label: '아웃콜 기록', variant: 'primary', action: 'noCall' }],
    sticky: 3,
    columns: () => [
      ui.seqCol(), ...ui.storeCols((s) => s.code, (s) => `#/stores/${s.code}/history`),
      { key: 'installDate', label: '설치일', width: 112, tnum: true, render: (s) => fmt.date(s.installDate) },
      { key: 'age', label: '경과일', width: 88, tnum: true, render: (s) => `D+${age(s)}` },
      { key: 'first', label: '첫 주문일', width: 112, tnum: true, render: (s) => (s.firstOrderAt ? fmt.date(s.firstOrderAt) : '-') },
      { key: 'call', label: '아웃콜 상태', width: 200, render: (s) => { const l = (s.outcalls || []).slice(-1)[0]; return html`${ui.badge(callState(s), TONE[callState(s)])}${l ? html` <span class="sub tnum">${fmt.dt(l.at)}</span>` : ''}`; } },
      { key: 'calls', label: '아웃콜 횟수', width: 104, num: true, render: (s) => `${(s.outcalls || []).length}회` },
    ],
    actions: {
      noExcel: () => App.toast('미주문 매장 목록을 엑셀로 내려받았어요'),
      noCall: async (el, code) => {
        const s = App.storeBy(code);
        const past = (s.outcalls || []).slice().reverse();
        const sel = (id, opts, first) => `<select id="${id}" class="select" style="width:100%">${first ? `<option value="">${first}</option>` : ''}${opts.map((o) => `<option>${o}</option>`).join('')}</select>`;
        const content = `<div class="o-form" style="text-align:left;display:flex;flex-direction:column;gap:var(--sp-12)">
          <label class="field"><span class="field-label">통화 결과</span>${sel('oc-result', RESULTS, '골라 주세요')}<span class="field-msg is-bad" id="oc-err" style="display:none">통화 결과를 골라 주세요</span></label>
          <label class="field"><span class="field-label">쓰지 않는 이유</span>${sel('oc-reason', REASONS, '고르지 않음')}</label>
          <label class="field"><span class="field-label">통화 내용</span><textarea id="oc-text" class="textarea" rows="3" maxlength="300"></textarea></label>
          ${past.length ? `<div><div class="field-label">지난 기록</div>${past.map((c, i) => `<p class="sub" style="margin:var(--sp-4) 0 0">${past.length - i}회차 ${fmt.dt(c.at)} ${c.result}${c.reason ? `, ${c.reason}` : ''} (${c.by})</p>`).join('')}</div>` : ''}
        </div>`;
        const v = await App.modal({ title: `${s.name} 아웃콜을 기록할까요?`, content, ok: '기록', onOk: (root) => {
          const result = root.querySelector('#oc-result').value;
          if (!result) { root.querySelector('#oc-err').style.display = 'flex'; return false; }
          return { result, reason: root.querySelector('#oc-reason').value, text: root.querySelector('#oc-text').value.trim() };
        } });
        if (!v) return;
        s.outcalls = s.outcalls || [];
        s.outcalls.push({ at: App.nowStamp(), ...v, by: App.me().name });
        App.addLog(s, '연락 기록', `아웃콜 ${s.outcalls.length}회차: ${v.result}${v.reason ? `, 쓰지 않는 이유 ${v.reason}` : ''}${v.text ? `. ${v.text}` : ''}`);
        App.toast(`아웃콜을 기록했어요 (${s.outcalls.length}회차)`);
        App.render();
      },
    },
  });
})();
