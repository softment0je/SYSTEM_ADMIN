/* 이용료 및 결제, 청구 이력 (기준서 이용료/과금, 청구/결제 실패/해지)
   요금제는 베이직과 프리미엄이고 지금은 베이직만 판다. 결제 카드를 바꾸면 실패한 결제를 바로 다시 시도한다
   해지는 예약 방식: 사유를 고르면 이미 결제한 기간 끝까지 쓰고 끝난다. 결제가 시작된 매장만 접수하고 결제 실패 중에는 받지 않는다
   해지 사유 선택지는 2026-12-08 사용자 결정 */
(function () {
  const { html, ui, fmt } = App;
  const O = App.owner;
  const D = App.data;

  const REASONS = ['폐업/휴업', '이용료 부담', '기능 불편', '기타(직접 입력)'];
  const B = { card: null, cancel: null, pre: null };
  const subs = (s) => s.billingType === '구독형';
  const paidStarted = (s) => s.bills.some((b) => (b.status === '결제완료' || b.status === '재결제 완료') && /이용료/.test(b.item));
  /* 기업 일괄 청구 매장: 이용료는 기업이 소속 매장 몫을 한꺼번에 결제한다 (기준서 결제 주체) */
  const corpOf = (s) => O.corp(s);
  const inFree = (s) => subs(s) && !paidStarted(s);
  const endLine = (s) => (inFree(s) ? `무료 기간이 끝나는 ${fmt.date(periodEnd(s))}까지 쓰고 끝나요. 이용료는 결제되지 않고, 등록하신 카드는 신청하실 때 삭제돼요` : `${fmt.date(periodEnd(s))}까지 쓰고 끝나요`);
  const periodEnd = (s) => (s.nextPay ? App.addDays(s.nextPay, -1) : s.contract ? s.contract.end : App.TODAY);

  /* 해지를 받을 수 있는지: 매장 상태별 제한 표 */
  function cancelBlock(s) {
    if (s.serviceStatus === '해지') return '해지한 매장이에요';
    /* 기업 일괄 청구 매장: 요금제 변경과 해지는 기업 요청으로 운영팀이 처리한다 (2026-12-11 결정) */
    if (corpOf(s) && s.serviceStatus !== '해지 예약') return `해지는 ${corpOf(s).name} 담당자에게 문의할 수 있어요`;
    if (s.serviceStatus === '해지 예약') return null;
    if (App.contractExpired(s)) return '계약 기간이 끝난 매장이에요';
    if (!s.installDate) return '설치를 마친 뒤 신청할 수 있어요';
    if (s.payStatus === '결제 실패') return '밀린 이용료를 결제하면 해지를 신청할 수 있어요';
    /* 무료 기간에도 해지를 받는다. 무료 기간 끝까지 쓰고 결제하지 않으며, 등록한 카드는 신청할 때 삭제한다 (2026-12-15 결정 76) */
    if (subs(s) && !s.nextPay) return '첫 결제일이 정해지면 신청할 수 있어요';
    return null;
  }

  /* 결제 실패 건 다시 결제: 성공하면 바로 새 주문을 다시 받는다 */
  function repay(s, method) {
    const failed = s.bills.filter((b) => b.status === '결제 실패');
    failed.forEach((b) => O.bill({ ...b, status: '재결제 완료', method }));
    const next = App.addMonths(s.failedOn || App.TODAY, 1);
    O.set({ payStatus: '정상', failedOn: null, nextPay: next, payMethod: method, payLink: null });
    O.log('상태 변경', `사장님이 밀린 이용료를 결제해 새 주문을 다시 받아요 (${method}). 남은 재시도와 보낸 결제 링크는 닫았어요`);
    return failed.length;
  }

  function planPanel(s) {
    if (!subs(s)) {
      const c = s.contract || {};
      return ui.panel({ title: '계약', body: ui.kv([
        { label: '계약 유형', value: s.billingType }, { label: '계약 기간', value: c.start ? `${fmt.date(c.start)} ~ ${fmt.date(c.end)}` : '-', num: true },
        { label: '선납 금액', value: c.prepaid != null ? fmt.won(c.prepaid) : '-', num: true },
      ], 1) });
    }
    const pend = O.st.planChange;
    const cur = s.plan;
    /* 연동형 요금제(캐치 연동형, 브랜드 연동형)는 연동 계약으로 정해져 사장님이 바꾸지 않고 조회만 한다 (2026-12-16 A8) */
    const linked = /연동형$/.test(cur.name);
    const card = (p) => {
      const on = cur.name === p.name;
      const sale = p.name === '베이직';
      return html`<div class="o-plan${on ? ' is-on' : ''}${!sale && !on ? ' is-disabled' : ''}"><div class="o-plan-head"><b>${p.name}</b>${on ? ui.badge('쓰는 중', 'brand') : !sale ? ui.badge('판매 준비 중', 'neutral') : ''}</div><span class="o-plan-price tnum">월 ${fmt.won(on ? cur.price : p.price)}</span><span class="o-help">VAT 별도</span>${!on && sale && !corpOf(s) && !linked ? ui.button({ label: pend ? '바꾸기 예약함' : `${App.ro(p.name)} 바꾸기`, size: 'sm', action: 'bl.plan', value: p.id, disabled: !!pend }) : ''}</div>`;
    };
    const shown = D.plans.filter((p) => p.name === '베이직' || p.name === '프리미엄' || p.name === cur.name);
    return ui.panel({
      title: '요금제', tip: ['지금은 베이직만 가입할 수 있어요', '낮은 요금제로 바꾸면 다음 결제일부터 바뀌어요', '무료 기간에는 바로 바뀌어요'],
      body: html`<div class="o-plans">${shown.map(card)}</div>${corpOf(s) ? html`<div class="o-line">${ui.icon('building', 16)}<span>요금제 변경은 ${corpOf(s).name} 담당자에게 문의할 수 있어요</span></div>` : linked ? html`<div class="o-line">${ui.icon('help', 16)}<span>${cur.name} 요금제는 연동 계약으로 정해져 있어요. 요금제 변경은 고객센터에 문의할 수 있어요</span></div>` : ''}${pend ? html`<div class="o-line tone-brand">${ui.icon('calendar', 16)}<span>${fmt.date(pend.from)}부터 ${pend.name} 요금제(월 ${fmt.won(pend.price)})로 바뀌어요</span>${ui.button({ label: '예약 취소', size: 'sm', action: 'bl.planCancel' })}</div>` : ''}`,
    });
  }

  function payPanel(s) {
    const free = s.payStatus === '무료 기간';
    const fail = s.payStatus === '결제 실패';
    const corp = corpOf(s);
    const c = B.card;
    const feeL = App.feeLater(s);
    const cardNow = corp ? s.qrCard : feeL ? s.feeCard : s.payMethod;
    const form = !c ? '' : html`<div class="o-form o-gap">
      <div class="o-radios is-row">${['개인카드', '법인카드'].map((k) => html`<label class="o-radio${c.kind === k ? ' is-on' : ''}"><input type="radio" name="cardKind" value="${k}" ${c.kind === k ? 'checked' : ''} data-change="cd.kind"><span class="o-radio-mark"></span><span class="o-radio-text"><b>${k}</b></span></label>`)}</div>
      ${c.wait ? html`<p class="o-help o-pg-wait"><span class="spinner"></span>결제사 인증창에서 카드를 확인하고 있어요</p>` : html`<p class="o-help">카드번호는 결제사 인증창에만 넣어요. QR오더에는 카드 뒤 4자리만 남아요</p>`}
      <div class="btn-group">${ui.button({ label: '닫기', action: 'cd.close', disabled: !!c.wait })}${ui.button({ label: fail && !corp ? (s.payMethod ? '바꾸고 결제' : '등록하고 결제') : cardNow ? '카드 바꾸기' : '카드 등록', variant: 'primary', action: 'cd.save', disabled: !!c.wait })}</div>
    </div>`;
    /* 기업 일괄 청구는 카드 정기결제 대상이 아니다. 세금계산서와 입금 확인으로 처리 (2026-12-15 결정)
       QR카드 추가 제작 비용은 매장이 내므로 추가 제작용 카드만 따로 등록한다 (2026-12-15 결정 84) */
    if (corp && subs(s)) return ui.panel({
      title: '결제', actions: c ? '' : ui.button({ label: s.qrCard ? '카드 바꾸기' : '카드 등록', size: 'sm', variant: s.qrCard ? 'secondary' : 'primary', action: 'cd.open' }),
      body: html`${ui.kv([
        { label: '이용료 상태', value: s.installDate ? ui.badge(s.payStatus) : '설치 전' },
        { label: '이용료 내는 곳', value: corp.name },
        { label: '결제 방식', value: '기업이 세금계산서로 한꺼번에 내요' },
        { label: 'QR카드 추가 제작 결제 카드', value: s.qrCard || '등록 전', tip: ['QR카드 추가 제작 비용은 매장에서 내요', '이 카드로 이용료가 결제되지는 않아요'] },
      ], 1)}${form}`,
    });
    /* 수수료형 후불: 사장님이 직접 받은 결제분 수수료를 청구할 카드를 등록한다. 매월 1일에 지난달분, 계약이 끝나면 다음 날 마지막 분을 청구한다 (2026-12-16 결정) */
    if (feeL) return ui.panel({
      title: '결제', actions: c ? '' : ui.button({ label: s.feeCard ? '카드 바꾸기' : '카드 등록', size: 'sm', variant: s.feeCard ? 'secondary' : 'primary', action: 'cd.open' }),
      body: html`${ui.kv([
        { label: '이용료', value: '계약한 내용대로 내요' },
        { label: '직접 받은 결제분 수수료', value: '매월 1일에 지난달분을 청구해요', tip: ['손님이 QR오더로 결제한 부분은 정산에서 떼요', '입금, 현금, POS로 직접 받은 부분은 주문 금액에 수수료율을 곱해 청구해요', '취소한 주문은 빼고 계산해요', '계약이 끝나면 다음 날 마지막 분을 청구해요'] },
        { label: '청구 카드', value: s.feeCard || '등록 전' },
      ], 1)}${form}`,
    });
    return ui.panel({
      title: '결제', actions: subs(s) && !c && !fail ? ui.button({ label: s.payMethod ? '카드 바꾸기' : '카드 등록', size: 'sm', variant: s.payMethod ? 'secondary' : 'primary', action: 'cd.open' }) : '',
      body: html`${subs(s) ? ui.kv([
        { label: '이용료 상태', value: s.installDate ? ui.badge(s.payStatus) : '설치 전' },
        { label: free ? '무료 기간 끝' : '다음 결제일', value: !s.installDate ? App.freeLine(s) : s.serviceStatus === '해지 예약' ? '결제되지 않아요' : s.conv && !s.conv.signedAt ? '이용 계약을 마친 날' : fmt.date(free ? App.addDays(s.freeEnd, -1) : s.nextPay), num: true },
        { label: '결제 카드', value: s.payMethod || '등록 전' },
      ], 1) : ui.kv([{ label: '이용료', value: '계약한 내용대로 내요' }], 1)}
      ${s.conv && !fail && (!s.conv.signedAt || App.TODAY <= s.conv.graceEnd) && !App.lastPaid(s) ? html`<div class="o-line">${ui.icon('alert', 16)}<span>${!s.conv.signedAt ? '이용 계약을 마친 날 등록한 카드로 첫 이용료가 결제돼요. 계약 전에는 결제되지 않아요' : s.payMethod ? `${fmt.date(s.conv.firstPay)}에 등록한 카드로 첫 이용료가 결제돼요` : `${fmt.date(s.conv.firstPay)}에 첫 이용료가 결제돼요. 카드를 등록해 주세요. ${fmt.date(s.conv.graceEnd)}까지는 결제 전이어도 주문을 받아요`}</span></div>` : ''}
      ${s.gov && !fail ? html`<div class="o-line${App.govState(s).soon && !App.govState(s).ready ? ' tone-bad' : ''}">${ui.icon('alert', 16)}<span>${App.govState(s).ready ? `${fmt.date(App.addDays(s.gov.to, 1))}부터 이용료가 결제돼요` : `지자체 사업으로 ${fmt.date(s.gov.to)}까지 이용료 없이 쓰고, 계속 쓰려면 그 전에 서비스 계약서 작성 및 카드 등록을 마쳐 주세요`}</span></div>` : ''}
      ${fail && !c ? html`<div class="o-line tone-bad">${ui.icon('alert', 16)}<span>${fmt.date(s.failedOn)} 결제하지 못한 ${fmt.won(s.bills.filter((b) => b.status === '결제 실패').reduce((t, b) => t + b.amount + Math.floor(b.amount * 0.1), 0))}이 있어요</span><span class="btn-group">${s.payMethod ? ui.button({ label: '카드 바꾸고 결제', size: 'sm', action: 'cd.open' }) : ''}${ui.button({ label: s.payMethod ? '다시 결제' : '카드 등록하고 결제', size: 'sm', variant: 'primary', action: 'bl.repay' })}</span></div>` : ''}${form}`,
    });
  }

  /* 결제 수수료: 결제수단별로 합산한 한 줄만. 구독형은 주문할 때 결제일 때만 낸다 */
  function feePanel(s) {
    const f = O.fee();
    if (!f.applies) return '';
    /* 손님 결제수단 선택 항목 10가지로 보여 준다. 간편결제는 카드/머니 수수료가 다르면 둘 다 적는다. 준비 중 항목은 수수료 없이 이름만
       표현은 B2C 매장형 수수료 안내 표를 따른다: 머니/포인트, 정산주기 D+3(해외 간편결제 D+4) (2026-12-11) */
    const byKey = Object.fromEntries(f.rows.map((r) => [r.key, r]));
    const rows = App.data.checkoutMethods.map((m) => {
      const parts = m.soon ? [] : m.fee.map((k) => byKey[k]).filter((r) => r && r.on && r.total != null);
      const same = parts.every((r) => r.total === parts[0].total);
      const text = !parts.length ? '-' : same ? fmt.pct(parts[0].total) : parts.map((r) => `${r.key.endsWith('_m') ? '머니/포인트' : '카드'} ${fmt.pct(r.total)}`).join(', ');
      const settle = m.soon || !parts.length ? '-' : m.group === '해외' && m.key !== 'intlcard' && m.key !== 'paypal' ? 'D+4' : 'D+3';
      return { key: m.key, group: m.group, name: App.checkoutName(m), soon: m.soon, text, settle };
    });
    return ui.panel({
      title: '결제 수수료', tip: ['손님이 주문할 때 결제한 금액에만 붙어요', 'VAT 별도, VAT는 수수료의 10%예요', '정산주기는 영업일 기준이에요'], flush: true,
      body: html`<div class="table-scroll">${ui.table({ label: '결제 수수료', rowKey: 'key', columns: [{ key: 'group', label: '구분', width: 80 }, { key: 'name', label: '결제수단', width: 168, grow: true, render: (r) => r.soon ? html`<span class="sub">${r.name}</span>` : r.name }, { key: 'text', label: '수수료', width: 240, num: true }, { key: 'settle', label: '정산주기', width: 96 }], rows })}</div>`,
    });
  }

  function prepayPanel(s) {
    const p = O.st.prepay;
    const f = B.pre;
    if (s.payTiming === '주문할 때 결제' && (p ? p.status === '계약 완료' : s.stages[5] !== 'wait')) return ui.panel({ title: '손님이 주문할 때 결제(선불)', body: html`<p class="inline-msg is-ok">${ui.icon('check', 16)}<span>신청을 마쳐 손님이 주문할 때 결제할 수 있어요</span></p>` });
    if (p) {
      return ui.panel({ title: '주문할 때 결제(선불) 기능 신청', body: ui.kv([{ label: '신청일', value: fmt.date(p.at), num: true }, { label: '상태', value: ui.badge(p.status, 'warn') }, { label: '제출 서류', value: '통장 사본, 대표자 신분증' }, { label: '다음 단계', value: '서류를 확인한 뒤 전자계약서를 보내 드려요' }, { label: '문의', value: '계약 진행이 궁금하면 화면 위 고객센터 문의를 눌러 주세요' }], 1) });
    }
    return ui.panel({
      title: '주문할 때 결제(선불) 기능 신청',
      tip: ['손님이 주문할 때 결제하면 미결제나 미방문 걱정이 줄어요', '서류를 내고 신청을 마치면 쓸 수 있어요'],
      actions: f ? '' : ui.button({ label: '신청하기', size: 'sm', variant: 'primary', action: 'pr.open' }),
      body: f ? html`<div class="o-form">
        ${['통장 사본', '대표자 신분증'].map((k) => { const d = O.preDocs()[k]; return ui.field({ label: k, tip: k === '대표자 신분증' ? '주민등록번호 뒷자리는 저장할 때 저절로 가려요' : null, control: html`<div class="o-doc">${d && !O.needFix(k) ? html`<span class="o-doc-text">${ui.icon('check', 16)}올렸어요</span>` : O.needFix(k) ? html`<span class="o-doc-text">${ui.icon('alert', 16)}다시 올려 주세요</span>` : ''}<label class="btn btn-secondary btn-sm o-file">${ui.icon('upload', 14)}<span>${d ? '다시 올리기' : '파일 올리기'}</span><input type="file" accept="image/*,.pdf" data-change="pr.doc" data-value="${k}"></label></div>`, error: f.err && !d ? `${App.josa(k, '을', '를')} 올려 주세요` : null }); })}
        <p class="o-help">올린 서류는 바로 저장돼요. 닫았다가 이어서 올릴 수 있어요</p>
        <div class="btn-group">${ui.button({ label: '닫기', action: 'pr.close' })}${ui.button({ label: '서류 내기', variant: 'primary', action: 'pr.save' })}</div>
      </div>` : ui.kv([{ label: '지금 결제 방식', value: s.payTiming === '주문할 때 결제' ? '결제사 심사 전이라 아직 주문을 받지 않아요' : '손님이 매장에서 직접 계산' }, { label: '필요한 서류', value: '통장 사본, 대표자 신분증' }], 1),
    });
  }

  function cancelPanel(s) {
    const why = cancelBlock(s);
    const c = B.cancel;
    if (s.serviceStatus === '해지 예약') {
      return ui.panel({ title: '해지', body: html`<div class="o-line tone-warn">${ui.icon('alert', 16)}<span>${fmt.date(s.cancelAt)}까지 쓰고 이용을 마쳐요. 그 뒤로는 이용료가 결제되지 않아요</span>${ui.button({ label: '해지 철회', size: 'sm', action: 'cn.undo' })}</div>${ui.kv([{ label: '신청일', value: fmt.date(s.cancelReq), num: true }, { label: '사유', value: s.cancelReason }, ...(s.cancelCardDel ? [{ label: '결제 카드', value: '삭제했어요' }] : [])], 1)}` });
    }
    return ui.panel({
      title: '해지',
      tip: ['위약금 없이 해지할 수 있어요', '이미 결제한 기간 끝까지 쓰고 끝나요. 매장 기록/지난 매출은 남아요', '무료 기간에 신청하시면 무료 기간 끝까지 쓰고 이용료는 결제되지 않아요'],
      actions: c ? '' : ui.button({ label: '해지 신청', size: 'sm', variant: 'danger-line', action: 'cn.open', disabled: !!why }),
      body: c ? html`<div class="o-form">
        <div class="o-q"><h3>해지 이유를 골라 주세요</h3><div class="o-radios">${REASONS.map((r) => html`<label class="o-radio${c.reason === r ? ' is-on' : ''}"><input type="radio" name="cnReason" value="${r}" ${c.reason === r ? 'checked' : ''} data-change="cn.reason"><span class="o-radio-mark"></span><span class="o-radio-text"><b>${r}</b></span></label>`)}</div></div>
        ${c.reason === '기타(직접 입력)' ? ui.field({ label: '이유', forId: 'cn-etc', control: ui.textarea({ id: 'cn-etc', value: c.etc, rows: 3, max: 200, on: 'cn.etc', label: '해지 이유' }) }) : ''}
        ${c.err ? ui.msg(c.err) : html`<p class="o-help">${endLine(s)}</p>`}
        <div class="btn-group">${ui.button({ label: '해지 신청', variant: 'danger-line', action: 'cn.save' })}${ui.button({ label: '닫기', action: 'cn.close' })}</div>
      </div>` : ui.kv([{ label: '해지 신청', value: why || (inFree(s) ? `지금 신청하시면 무료 기간이 끝나는 ${fmt.date(periodEnd(s))}까지 쓰고 끝나요. 이용료는 결제되지 않아요` : `지금 신청하면 ${fmt.date(periodEnd(s))}까지 쓰고 끝나요`) }], 1),
    });
  }

  /* 맨 위 한 문장: 다음에 언제 얼마를 내는지 먼저 알려 준다 */
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const dayName = (d) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일 ${WD[new Date(d + 'T00:00:00').getDay()]}요일`;
  function billHero(s) {
    if (!subs(s)) return '';
    const corp = corpOf(s);
    if (corp) return O.hero({ lead: '이용료', big: `${corp.name}에서 소속 매장 이용료를 한꺼번에 결제해요`, sub: '결제 카드도 기업이 관리해요' });
    const price = (s.plan && s.plan.price) || 0;
    const vat = Math.floor(price * 0.1);
    /* 사용 중지한 동안에는 이용료를 청구하지 않는다 (2026-12-15 결정 79) */
    if (App.stopOf(s) && s.payStatus !== '결제 실패') return O.hero({ lead: '이용료', big: '사용이 중지된 동안에는 결제되지 않아요', sub: '사용 중지가 풀리면 다시 결제돼요' });
    if (s.serviceStatus === '해지 예약') return O.hero({ lead: '이용료', big: '더 내지 않아요', sub: '해지를 예약해서 다음 결제일부터 결제되지 않아요' });
    if (!s.installDate) return O.hero({ lead: '이용료', big: App.freeDaysOf(s).days === 0 ? '설치한 날 첫 이용료를 내요' : `설치한 날부터 ${App.josa(App.freeDaysOf(s).label, '은', '는')} 무료예요`, sub: `그 뒤로 매달 ${fmt.won(price + vat)}(VAT 포함)을 내요` });
    if (s.payStatus === '결제 실패') return O.hero({ tone: App.failOpen(s) ? 'warn' : 'bad', lead: `${dayName(s.failedOn)}에 결제하지 못했어요`, big: fmt.won(s.bills.filter((b) => b.status === '결제 실패').reduce((t, b) => t + b.amount + Math.floor(b.amount * 0.1), 0)), sub: App.tempOpen(s) ? '오늘 자정까지 주문을 받을 수 있어요. 이용료를 결제하시면 계속 받을 수 있어요' : App.convGrace(s) ? `${fmt.date(s.conv.graceEnd)}까지 결제하면 계속 주문을 받아요` : !App.isB2C(s) ? `새 주문은 계속 받아요. ${s.payMethod ? '카드를 확인한 뒤 다시 결제하거나, 카드를 바꿔 결제할 수 있어요' : '카드를 등록하면 바로 결제돼요'}` : `${s.payMethod ? '카드를 확인한 뒤 다시 결제하거나, 카드를 바꿔 결제할 수 있어요. ' : ''}결제하면 새 주문을 바로 다시 받아요`, side: ui.button({ label: s.payMethod ? '다시 결제' : '카드 등록하고 결제', variant: 'primary', action: 'bl.repay' }) });
    if (s.conv && !s.conv.signedAt) return O.hero({ lead: '첫 결제는 이용 계약을 마친 날이에요', big: fmt.won(price + vat), sub: `${s.plan.name} 요금제 ${fmt.won(price)}에 VAT ${fmt.won(vat)}을 더한 금액이에요. 계약 전에는 결제되지 않아요` });
    if (s.payStatus === '무료 기간') return O.hero({ lead: `${dayName(App.addDays(s.freeEnd, -1))}까지 무료예요`, big: `${Math.max(0, Math.round((new Date(s.freeEnd) - new Date(App.TODAY)) / 86400000))}일 남았어요`, sub: `그 뒤로 매달 ${fmt.won(price + vat)}(VAT 포함)을 내요` });
    return O.hero({ lead: `다음 결제는 ${App.josa(dayName(s.nextPay), '이에요', '예요')}`, big: fmt.won(price + vat), sub: `${s.plan.name} 요금제 ${fmt.won(price)}에 VAT ${fmt.won(vat)}을 더한 금액이에요${s.payMethod ? `. ${App.ro(s.payMethod)} 결제돼요` : ''}` });
  }

  const BH = { rows: [] };
  App.screens.billing = {
    title: '이용료 및 결제',
    onEnter(ctx) { B.card = null; B.cancel = null; B.pre = null; },
    render(ctx) {
      const s = O.store();
      const pre = s.payTiming === '주문할 때 결제' || O.fee().applies ? feePanel(s) : '';
      return O.page({
        title: '이용료 및 결제',
        actions: ui.button({ label: '결제 내역', href: '#/billing/history' }),
        body: html`${billHero(s)}<div class="two-col o-even"><div class="stack">${planPanel(s)}${payPanel(s)}${pre}</div><div class="stack">${prepayPanel(s)}${cancelPanel(s)}</div></div>`,
      });
    },
    actions: {
      'bl.plan': async (el, id) => {
        if (/연동형$/.test(O.store().plan.name)) return;
        const s = O.store();
        const p = D.plans.find((x) => x.id === id);
        const now = s.payStatus === '무료 기간' || !s.installDate;
        const ok = await App.modal({ title: `${p.name} 요금제로 바꿀까요?`, body: now ? `지금 바로 ${p.name} 요금제(월 ${fmt.won(p.price)})로 바꿔요` : `${fmt.date(s.nextPay)} 결제부터 월 ${fmt.won(p.price)}으로 바꿔요. 그 전까지 예약을 취소할 수 있어요`, ok: '바꾸기', cancel: '닫기' });
        if (!ok) return;
        if (now) { O.set({ plan: { ...p } }); O.log('상태 변경', `사장님이 요금제를 ${App.ro(p.name)} 바꿨어요`); App.toast(`${p.name} 요금제로 바꿨어요`); }
        else { O.st.planChange = { id: p.id, name: p.name, price: p.price, from: s.nextPay }; O.save(); O.log('상태 변경', `사장님이 ${fmt.date(s.nextPay)}부터 ${p.name} 요금제로 바꾸도록 예약했어요`); App.toast('요금제 변경을 예약했어요'); }
        App.render();
      },
      'bl.planCancel': () => { O.st.planChange = null; O.save(); O.log('상태 변경', '사장님이 요금제 변경 예약을 취소했어요'); App.toast('요금제 변경 예약을 취소했어요'); App.render(); },
      'bl.repay': async () => {
        const s = O.store();
        /* 결제 카드가 없으면 카드 등록 칸을 연다. 등록하면서 바로 결제한다 */
        if (!s.payMethod) { B.card = { kind: '개인카드', no: '', err: '' }; App.render(); requestAnimationFrame(() => document.querySelector('.o-form.o-gap')?.scrollIntoView({ block: 'center', behavior: 'smooth' })); return; }
        const amt = s.bills.filter((b) => b.status === '결제 실패').reduce((t, b) => t + b.amount + Math.floor(b.amount * 0.1), 0);
        /* 같은 청구 건은 한 번만 결제한다 (이중 결제 방지) */
        if (!amt || s.payStatus !== '결제 실패') { App.toast('이미 결제했어요'); return App.render(); }
        const ok = await App.modal({ title: `${fmt.won(amt)}을 결제할까요?`, body: App.failOpen(s) ? `${App.ro(s.payMethod)} 결제해요` : `${App.ro(s.payMethod)} 결제하고 바로 새 주문을 다시 받아요`, ok: '결제하기', cancel: '닫기' });
        if (!ok) return;
        const grace = App.failOpen(s); repay(s, s.payMethod); App.toast(grace ? '결제했어요' : '결제했어요. 새 주문을 다시 받아요'); App.render();
      },
      'cd.open': () => { B.card = { kind: '개인카드', no: '', err: '' }; App.render(); },
      'cd.close': () => { B.card = null; App.render(); },
      'cd.kind': (el, v) => { B.card.kind = v; App.render(); },
      'cd.save': () => {
        const c = B.card;
        c.wait = true; App.render();
        setTimeout(() => {
          if (B.card !== c) return;
          const d = String(1000 + Math.floor(Math.random() * 9000));
          const s = O.store();
          const m = `${c.kind} ****${d.slice(-4)}`;
          if (App.feeLater(s)) {
            const hadF = !!s.feeCard;
            O.set({ feeCard: m });
            O.log('상태 변경', `사장님이 수수료 청구 카드를 ${App.ro(m)} ${hadF ? '바꿨어요' : '등록했어요'}`);
            B.card = null; App.toast(hadF ? '결제 카드를 바꿨어요' : '결제 카드를 등록했어요'); App.render();
            return;
          }
          if (corpOf(s)) {
            const hadQ = !!s.qrCard;
            O.set({ qrCard: m });
            O.log('상태 변경', `사장님이 QR카드 추가 제작 결제 카드를 ${App.ro(m)} ${hadQ ? '바꿨어요' : '등록했어요'}`);
            B.card = null; App.toast(hadQ ? '결제 카드를 바꿨어요' : '결제 카드를 등록했어요'); App.render();
            return;
          }
          const fail = s.payStatus === '결제 실패';
          const had = !!s.payMethod;
          const stages = s.stages.slice(); if (stages[4] === 'wait') stages[4] = 'done';
          O.set({ payMethod: m, stages });
          /* 카드 변경은 빌링 등록창에서 새 빌링키를 받아 교체한다. 결제 실패 중이면 새 빌링키로 바로 결제한다.
             새 카드로도 거절되면 카드는 바뀐 채로 두고 결제 실패만 다시 알린다 (2026-12-15 결정) */
          O.log('상태 변경', `사장님이 결제 카드를 ${App.ro(m)} ${had ? '바꿨어요' : '등록했어요'}`);
          const grace = App.failOpen(O.store());
          if (fail) repay(O.store(), m);
          B.card = null; App.toast(!fail ? (had ? '결제 카드를 바꿨어요. 다음 결제부터 바꾼 카드로 결제돼요' : '결제 카드를 등록했어요') : `카드를 ${had ? '바꾸고' : '등록하고'} 밀린 이용료를 결제했어요. ${grace ? '다음 결제부터 이 카드로 결제돼요' : '새 주문을 다시 받아요'}`); App.render();
        }, 1200);
      },
      'pr.open': () => { B.pre = { docs: {}, err: false }; App.render(); },
      'pr.close': () => { B.pre = null; App.render(); },
      'pr.doc': (el) => { if (el.files && el.files[0]) { O.preDocs()[el.dataset.value] = { name: el.files[0].name, at: App.TODAY }; O.save(); O.fixDone(el.dataset.value); App.toast(`${App.josa(el.dataset.value, '을', '를')} 올리고 저장했어요`); App.render(); } },
      'pr.save': () => {
        const pd = O.preDocs();
        if (!pd['통장 사본'] || !pd['대표자 신분증']) { B.pre.err = true; return App.render(); }
        B.pre = null; O.applyPrepay();
      },
      'cn.open': () => { B.cancel = { reason: '', etc: '', err: '' }; App.render(); },
      'cn.close': () => { B.cancel = null; App.render(); },
      'cn.reason': (el, v) => { B.cancel.reason = v; B.cancel.err = ''; App.render(); },
      'cn.etc': (el, v) => { B.cancel.etc = v; B.cancel.err = ''; },
      'cn.save': async () => {
        const c = B.cancel;
        if (!c.reason) c.err = '해지 이유를 골라 주세요';
        else if (c.reason === '기타(직접 입력)' && !c.etc.trim()) c.err = '이유를 적어 주세요';
        if (c.err) return App.render();
        const s = O.store();
        const end = periodEnd(s);
        const free = inFree(s);
        const delCard = free && !!s.payMethod;
        const ok = await App.modal({ title: '해지를 신청할까요?', body: free ? `무료 기간이 끝나는 ${fmt.date(end)}까지 쓰고 이용을 마쳐요. 이용료는 결제되지 않아요${delCard ? '. 등록하신 카드는 바로 삭제돼요' : ''}` : `${fmt.date(end)}까지 쓰고 이용을 마쳐요. 그 전까지 철회할 수 있어요`, ok: '해지 신청', cancel: '닫기', irreversible: true });
        if (!ok) return;
        const reason = c.reason === '기타(직접 입력)' ? `기타: ${c.etc.trim()}` : c.reason;
        O.set({ serviceStatus: '해지 예약', cancelAt: end, cancelReq: App.TODAY, cancelReason: reason, cancelCardDel: delCard, ...(delCard ? { payMethod: null } : {}) });
        O.log('상태 변경', `사장님이 ${free ? '무료 기간에 ' : ''}해지를 신청했어요 (${reason}). ${fmt.date(end)}까지 써요${delCard ? '. 등록한 카드를 삭제했어요' : ''}`);
        B.cancel = null; App.toast(`해지를 신청했어요. ${fmt.date(end)}까지 쓸 수 있어요`); App.render();
      },
      'cn.undo': async () => {
        const del = O.store().cancelCardDel && !O.store().payMethod;
        const ok = await App.modal({ title: '해지 신청을 철회할까요?', body: del ? '지금처럼 계속 쓰실 수 있어요. 삭제된 카드는 다시 등록하셔야 해요' : '지금처럼 계속 쓰고 다음 결제일에 이용료가 결제돼요', ok: '철회하기', cancel: '닫기' });
        if (!ok) return;
        O.set({ serviceStatus: '이용 중', cancelAt: null, cancelReq: null, cancelReason: null, cancelCardDel: false });
        O.log('상태 변경', '사장님이 해지 신청을 철회했어요');
        App.toast('해지 신청을 철회했어요'); App.render();
      },
    },
  };

  /* ---------- 청구 이력: 결제 실패 건에만 다시 결제 ---------- */
  App.screens.bills = {
    title: '결제 내역',
    render() {
      const s = O.store();
      const extra = O.st.qrReq.filter((x) => x.status === '승인 대기').map((x, i) => ({ id: 'QQ' + i, date: x.at, item: `QR카드 추가 제작 ${x.qty}장`, amount: x.amount, method: s.payMethod, status: '승인 대기' }));
      const rows = extra.concat(s.bills);
      BH.rows = rows;
      const table = ui.table({
        label: '결제 내역',
        columns: [
          { key: 'date', label: '결제일', width: 112, tnum: true, render: (b) => fmt.date(b.date) },
          { key: 'item', label: '항목', width: 240, grow: true },
          { key: 'amount', label: '금액', width: 120, num: true, render: (b) => fmt.won(b.amount) },
          { key: 'method', label: '결제수단', width: 168, render: (b) => b.method || '-' },
          { key: 'status', label: '상태', width: 112, render: (b) => ui.badge(b.status) },
          { key: 'act', label: '', width: 120, render: (b) => (b.status === '결제 실패' ? ui.button({ label: '다시 결제', size: 'sm', variant: 'primary', action: 'bl.repay' }) : b.status === '결제완료' || b.status === '재결제 완료' ? ui.button({ label: '매출전표', size: 'sm', variant: 'ghost', action: 'bh.rcpt', value: rows.indexOf(b) }) : '') },
        ],
        rows,
        empty: ui.empty({ text: subs(s) ? '무료 기간이 끝나고 첫 이용료가 결제되면 여기에 보여요' : '결제한 내역이 없어요' }),
      });
      return O.page({
        title: '결제 내역', back: { href: '#/billing', label: '이용료 및 결제' },
        tip: '금액은 VAT 별도예요',
        body: ui.tableCard({ table, total: rows.length, key: 'bills' }),
      });
    },
    actions: {
      'bl.repay': (...a) => App.screens.billing.actions['bl.repay'](...a),
      /* 이용료 매출전표: 사장님사이트의 이용료 증빙 (기준서 증빙, 세금계산서 대신) */
      'bh.rcpt': async (el, v) => {
        const b = BH.rows[Number(v)];
        if (!b) return;
        const s = O.store();
        const vat = Math.floor(b.amount * 0.1);
        const body = html`<div class="o-slip">${ui.kv([
          { label: '판매자', value: '(주)소프트먼트' },
          { label: '판매자 사업자등록번호', value: '220-88-12345', num: true },
          { label: '구매자', value: `${s.name}, ${s.bizNo}` },
          { label: '항목', value: b.item },
          { label: '결제일', value: fmt.date(b.date), num: true },
          { label: '결제수단', value: b.method || '-' },
          { label: '공급가액', value: fmt.won(b.amount), num: true },
          { label: 'VAT', value: fmt.won(vat), num: true },
          { label: '합계', value: html`<b>${fmt.won(b.amount + vat)}</b>`, num: true },
        ], 1)}</div>`;
        const ok = await App.modal({ title: '이 매출전표를 내려받을까요?', content: body.s, ok: '내려받기', cancel: '닫기' });
        if (ok) App.toast('매출전표를 PDF로 내려받았어요');
      },
    },
  };
})();
