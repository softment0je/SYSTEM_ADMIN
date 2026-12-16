/* 서류 처리 공용 함수. 사장님사이트에는 서류를 모아 보관하는 화면을 두지 않는다 (2026-12-14)
   서류는 필요한 화면에서 올리기만 한다: 사업자등록증은 매장 정보, 주문할 때 결제 신청에는 사업자등록증, 통장 사본, 대표자 신분증.
   올린 파일은 관리자사이트에만 보관하고, 사장님사이트에는 올렸는지와 등록일만 보여 준다 */
(function () {
  const O = App.owner;

  const PRE = ['통장 사본', '대표자 신분증'];
  /* 주문할 때 결제(선불)를 쓰려면 사업자등록증, 통장 사본, 대표자 신분증 세 가지가 필요하다. 후불 및 비주문형은 서류가 필요 없다 (2026-12-16 팀 미팅)
     사업자등록증은 매장 정보에 올린 파일과 같은 것을 쓴다 */
  O.PRE_ALL = ['사업자등록증', ...PRE];
  O.preDoc = (k) => (k === '사업자등록증' ? O.st.bizDoc : O.preDocs()[k]);
  O.setPreDoc = (k, name) => {
    if (k === '사업자등록증') {
      O.st.bizDoc = { name, at: App.TODAY }; O.save();
      App.syncPatch(O.code, (p) => { p.fields.bizDocAt = App.TODAY; });
      return;
    }
    O.preDocs()[k] = { name, at: App.TODAY }; O.save();
  };

  /* 주문할 때 결제 서류는 신청 전에도 하나씩 올려 둘 수 있다. 다 올리면 신청 버튼이 열린다 */
  O.preDocs = () => { if (!O.st.prepayDocs) O.st.prepayDocs = {}; return O.st.prepayDocs; };

  /* 운영팀이 보완을 요청한 서류: 관리자사이트에서 보낸 요청을 매장 값(docFix)으로 받는다 (기준서 서류 보완 요청) */
  O.docFix = () => { const f = O.store().docFix; return f && f.docs && f.docs.length ? f : null; };
  O.needFix = (name) => { const f = O.docFix(); return !!(f && f.docs.includes(name)); };
  /* 다시 올리면 그 서류는 요청 목록에서 빠지고, 다 올리면 요청을 마친다 */
  O.fixDone = (name) => {
    const f = O.docFix();
    if (!f || !f.docs.includes(name)) return;
    const docs = f.docs.filter((d) => d !== name);
    O.set({ docFix: docs.length ? { ...f, docs } : null });
    O.log('상태 변경', `사장님이 보완 요청한 ${App.josa(name, '을', '를')} 다시 올렸어요`);
  };

  /* 주문할 때 결제 신청: 이용료 및 결제 화면에서 쓴다 */
  O.applyPrepay = async () => {
    const pd = O.preDocs();
    if (!O.PRE_ALL.every((k) => O.preDoc(k))) return;
    const s = O.store();
    O.st.prepay = { status: '서류 제출', at: App.TODAY, docs: Object.fromEntries(O.PRE_ALL.map((k) => [k, O.preDoc(k).name])) }; O.save();
    const stages = s.stages.slice(); if (stages[5] === 'na') stages[5] = 'wait';
    O.set({ stages, prepayAt: App.TODAY });
    O.log('상태 변경', '사장님이 주문할 때 결제를 신청하고 사업자등록증, 통장 사본, 대표자 신분증을 냈어요');
    App.render();
    const ok = await App.modal({ title: '고객센터 카카오톡 채팅을 열까요?', body: '주문할 때 결제를 신청했어요. 다음 절차를 카카오 알림톡으로 알려드려요', ok: '카카오톡 채팅 열기', cancel: '닫기' });
    if (ok) window.open(App.CS.kakao, '_blank', 'noopener');
  };
})();
