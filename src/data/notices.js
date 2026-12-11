/* 목 데이터: 공지사항 (2026-12-08 결정)
   관리자/서비스운영이 쓰고, 대리점 사이트와 사장님사이트에서 읽기만 한다
   to: 대리점 | 사장님 | 모두. grades: 대리점 등급 중 받는 등급, 비어 있으면 대리점 전체
   status: 게시 | 임시 저장 | 내림. banner: 받는 화면 맨 위 배너로 띄움(한 번에 하나) */
(function () {
  const p = (t) => `<p>${t}</p>`;
  App.data.noticeCats = ['서비스 장애', '공지사항', '배송 안내', '업데이트'];
  App.data.notices = [
    {
      id: 'N012', cat: '공지사항', to: '대리점', grades: [], banner: true,
      bannerText: '대리점 지급률 기준이 2027년 1월 결제분부터 바뀌어요. 자세한 내용은 공지사항에서 볼 수 있어요',
      title: '2027년 대리점 지급률 기준 변경 안내', status: '게시', postedAt: '2026-12-07', author: '정하늘',
      body: p('안녕하세요, QR오더입니다.') + p('2027년 1월 결제분부터 등급별 기본 지급률이 바뀌어요. 개별 지급률을 받고 있는 대리점은 지금 값을 그대로 써요.')
        + '<h2>바뀌는 내용</h2><ol><li>총판 직접 모집 지급률을 조정해요</li><li>하위 모집 지급률 계산 기준을 결제일자로 맞춰요</li></ol>'
        + '<h3>확인해 주세요</h3><ul><li>바뀐 지급률은 1월 정산서부터 보여요</li><li>문의는 담당 매니저에게 해 주세요</li></ul>',
    },
    {
      id: 'N011', cat: '업데이트', to: '모두', grades: [], banner: false, bannerText: '',
      title: '주문접수앱 2.4 업데이트 안내', status: '게시', postedAt: '2026-12-04', author: '김도윤',
      body: p('주문접수앱에서 준비완료 알림을 손님에게 바로 보낼 수 있어요.') + '<h2>새로 바뀐 점</h2><ol><li>준비완료 버튼을 크게 바꿨어요</li><li>주문 목록에서 결제 시점을 함께 보여요</li></ol>',
    },
    {
      id: 'N010', cat: '배송 안내', to: '대리점', grades: ['총판', '대리점'], banner: false, bannerText: '',
      title: '연말 QR카드 배송 일정 안내', status: '게시', postedAt: '2026-12-02', author: '이서영',
      body: p('12월 24일부터 1월 2일까지 접수한 배송은 1월 5일부터 순서대로 보내요.') + '<ul><li>급한 설치는 12월 23일까지 배송을 등록해 주세요</li></ul>',
    },
    {
      id: 'N009', cat: '서비스 장애', to: '모두', grades: [], banner: false, bannerText: '',
      title: '[해결] 11월 28일 카드 결제 지연 안내', status: '게시', postedAt: '2026-11-28', author: '정하늘',
      body: p('11월 28일 18시 10분부터 18시 42분까지 일부 카드 결제가 늦게 승인됐어요. 지금은 정상으로 돌아왔어요.') + '<h3>영향 받은 범위</h3><ul><li>주문할 때 결제 매장의 카드 결제</li><li>중복 승인 건은 자동으로 취소했어요</li></ul>',
    },
    {
      id: 'N008', cat: '공지사항', to: '사장님', grades: [], banner: false, bannerText: '',
      title: '연말 정산 일정 안내', status: '게시', postedAt: '2026-11-20', author: '박준호',
      body: p('12월 31일 결제분은 공휴일을 제외하고 영업일 3일 뒤에 정산해요.'),
    },
    {
      id: 'N007', cat: '업데이트', to: '대리점', grades: [], banner: false, bannerText: '',
      title: '대리점 사이트 모집 매장 현황 화면 개편', status: '게시', postedAt: '2026-11-12', author: '김도윤',
      body: p('모집한 매장의 운영 단계를 한눈에 볼 수 있어요.'),
    },
    {
      id: 'N006', cat: '공지사항', to: '대리점', grades: ['딜러'], banner: false, bannerText: '',
      title: '딜러 대상 설치 교육 일정 안내', status: '게시', postedAt: '2026-11-05', author: '이서영',
      body: p('11월 셋째 주부터 매주 수요일 오후 2시에 설치 교육을 열어요.'),
    },
    {
      id: 'N005', cat: '배송 안내', to: '대리점', grades: [], banner: false, bannerText: '',
      title: 'QR카드 스탠드형 재고 입고 안내', status: '내림', postedAt: '2026-10-21', author: '이서영',
      body: p('스탠드형 QR카드 재고가 들어왔어요.'),
    },
    {
      id: 'N013', cat: '공지사항', to: '모두', grades: [], banner: false, bannerText: '',
      title: '설 연휴 고객센터 운영 안내', status: '임시 저장', postedAt: null, author: '최유진',
      body: p('설 연휴 동안 고객센터는 오전 10시부터 오후 4시까지 운영해요.'),
    },
  ];
})();
