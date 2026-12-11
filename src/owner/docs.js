/* 서류: 사장님이 낼 서류를 한 목록으로 보여 주고, 올린 서류는 바로 저장한다
   단계형 입력 화면 기준(할 일 목록과 자동 저장): 마친 것은 체크로 구분하고, 남은 것은 언제든 이어서 올린다 */
(function () {
  const { html, ui, fmt } = App;
  const O = App.owner;

  const TIPS = {
    사업자등록증: '올리면 QR카드를 보내 드려요. 모든 글자가 보이게 올려 주세요',
    '통장 사본': '예금주와 계좌번호가 보이게 올려 주세요',
    '대표자 신분증': '주민등록번호 뒷자리는 자동으로 가려서 저장해요',
  };
  const PRE = ['통장 사본', '대표자 신분증'];

  /* 주문할 때 결제 서류는 신청 전에도 하나씩 올려 둘 수 있다. 다 올리면 신청 버튼이 열린다 */
  O.preDocs = () => { if (!O.st.prepayDocs) O.st.prepayDocs = {}; return O.st.prepayDocs; };

  /* 운영팀이 보완을 요청한 서류: 관리자사이트에서 보낸 요청을 매장 값(docFix)으로 받는다 (기준서 서류 보완 요청) */
  O.docFix = () => { const f = O.store().docFix; return f && f.docs && f.docs.length ? f : null; };
  const needFix = (name) => { const f = O.docFix(); return !!(f && f.docs.includes(name)); };
  /* 다시 올리면 그 서류는 요청 목록에서 빠지고, 다 올리면 요청을 마친다 */
  O.fixDone = (name) => {
    const f = O.docFix();
    if (!f || !f.docs.includes(name)) return;
    const docs = f.docs.filter((d) => d !== name);
    O.set({ docFix: docs.length ? { ...f, docs } : null });
    O.log('상태 변경', `사장님이 보완 요청한 ${App.josa(name, '을', '를')} 다시 올렸어요`);
  };

  function row(name, doc, action, locked) {
    const fix = !locked && needFix(name);
    return html`<div class="o-doc-row${doc && !fix ? ' is-done' : ''}${fix ? ' is-fix' : ''}">
      <span class="o-doc-mark">${doc && !fix ? ui.icon('check', 16) : fix ? ui.icon('alert', 16) : ui.icon('file', 16)}</span>
      <div class="o-doc-body"><b>${name}</b><span>${fix ? `다시 올려 주세요${O.docFix().text ? `. ${O.docFix().text}` : ''}` : doc ? `${doc.name}, 등록일 ${fmt.date(doc.at)}` : TIPS[name]}</span></div>
      ${locked ? ui.badge('냈어요') : html`<label class="btn btn-${doc && !fix ? 'secondary' : 'primary'} btn-sm o-file">${ui.icon('upload', 14)}<span>${doc ? '다시 올리기' : '올리기'}</span><input type="file" accept="image/*,.pdf" data-change="${action}" data-value="${name}"></label>`}
    </div>`;
  }

  App.screens.docs = {
    title: '서류',
    render() {
      const s = O.store();
      const st = O.st;
      const p = st.prepay;
      const pd = O.preDocs();
      const prepayOn = s.payTiming === '주문할 때 결제' || !!p;
      const list = [['사업자등록증', O.docFix() && O.docFix().docs.includes('사업자등록증') ? null : st.bizDoc], ...PRE.map((k) => [k, p ? { name: (p.docs && p.docs[k]) || k, at: p.at } : pd[k]])];
      const done = list.filter(([, d]) => d).length;
      const pct = Math.round((done / list.length) * 100);
      const preReady = PRE.every((k) => pd[k]);

      const head = html`<div class="progress-head"><span>${done === list.length ? '서류를 모두 올렸어요' : `${list.length}개 중 ${done}개 올렸어요`}</span><b class="tnum">${done}/${list.length}</b></div><div class="progress"><i style="width:${pct}%"></i></div>
        <p class="o-help">올린 서류는 바로 저장돼요. 남은 서류는 언제든 이어서 올릴 수 있어요</p>`;

      const join = ui.panel({ title: '가입 서류', flush: true, body: html`<div class="o-doc-list">${row('사업자등록증', st.bizDoc, 'dc.biz')}</div>` });

      const preActions = prepayOn ? (p ? ui.badge(p.status, p.status === '계약 완료' ? 'ok' : 'warn') : '')
        : ui.button({ label: '신청하기', size: 'sm', variant: preReady ? 'primary' : 'secondary', action: 'dc.apply', disabled: !preReady });
      const pre = ui.panel({
        title: '손님이 주문할 때 결제(선불) 신청 서류',
        tip: ['손님이 주문할 때 결제하면 미결제나 미방문 걱정이 줄어요', '신청하면 다음 절차를 카카오 알림톡으로 알려드려요'],
        actions: preActions,
        flush: true,
        body: html`<div class="o-doc-list">${PRE.map((k) => row(k, p && p.docs ? { name: p.docs[k], at: p.at } : pd[k], 'dc.pre', !!p))}</div>
          ${!p && !preReady ? html`<p class="o-help o-doc-foot">주문할 때 결제를 쓸 때만 내요. 두 서류를 모두 올리면 신청할 수 있어요</p>` : ''}`,
      });

      const fx = O.docFix();
      const fixLine = fx ? html`<div class="o-line tone-bad">${ui.icon('alert', 16)}<span>${fx.docs.join(', ')}${App.jong(fx.docs[fx.docs.length - 1]) ? '을' : '를'} 다시 올려 주세요</span></div>` : '';
      return O.page({ title: '서류', body: html`${fixLine}<div class="o-docs stack">${ui.panel({ title: '올린 서류', body: head })}${join}${pre}</div>` });
    },
    actions: {
      'dc.biz': (el) => {
        const f = el.files && el.files[0];
        if (!f) return;
        O.st.bizDoc = { name: f.name, at: App.TODAY }; O.save();
        App.syncPatch(O.code, (p) => { p.fields.bizDocAt = App.TODAY; });
        O.log('상태 변경', '사장님이 사업자등록증을 올렸어요');
        O.fixDone('사업자등록증');
        App.toast('사업자등록증을 올렸어요'); App.render();
      },
      'dc.pre': (el) => {
        const f = el.files && el.files[0];
        if (!f) return;
        O.preDocs()[el.dataset.value] = { name: f.name, at: App.TODAY }; O.save();
        O.fixDone(el.dataset.value);
        App.toast(`${App.josa(el.dataset.value, '을', '를')} 올리고 저장했어요`); App.render();
      },
      'dc.apply': () => O.applyPrepay(),
    },
  };

  /* 주문할 때 결제 신청: 서류 화면과 이용료 및 결제 화면이 같이 쓴다 */
  O.applyPrepay = async () => {
    const pd = O.preDocs();
    if (!PRE.every((k) => pd[k])) return;
    const s = O.store();
    O.st.prepay = { status: '서류 제출', at: App.TODAY, docs: Object.fromEntries(PRE.map((k) => [k, pd[k].name])) }; O.save();
    const stages = s.stages.slice(); if (stages[5] === 'na') stages[5] = 'wait';
    O.set({ stages, prepayAt: App.TODAY });
    O.log('상태 변경', '사장님이 주문할 때 결제를 신청하고 통장 사본 및 대표자 신분증을 냈어요');
    App.render();
    const ok = await App.modal({ title: '고객센터 카카오톡 채팅을 열까요?', body: '주문할 때 결제를 신청했어요. 다음 절차를 카카오 알림톡으로 알려드려요', ok: '카카오톡 채팅 열기', cancel: '닫기' });
    if (ok) window.open(App.CS.kakao, '_blank', 'noopener');
  };
})();
