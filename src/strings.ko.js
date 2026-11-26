// 화면에 나오는 문구는 모두 여기에. (나중에 strings.en.js를 만들어 바꿔 끼우면 영어판)
// 쓰는 법: import { t } from '../strings.js'; t('send.intro.bubble')   · {이름} 같은 자리는 t('key', { 이름:'지우' })
export default {
  app: { name: '꽃망울', logo: '(•ᴗ•)@' },
  common: {
    back: '뒤로', settings: '설정', next: '다음', confirm: '확정', undo: '되돌리기', close: '닫기', copy: '복사', copied: '복사했어요!',
    feedback: '개발자에게 의견 보내기', feedbackSoon: '의견 보내기는 곧 열려요 (이번 시안에선 화면만)', fakeAction: '이번 시안에선 화면만 있어요',
  },
  settings: { title: '설정', sfx: '효과음', bgm: 'BGM', vr: '라이브 모드', credits: '크레딧', soon: '준비 중' },
  send: {
    intro: {
      bubble: '꽃을 꾸미고 링크로 전해요',
      previews: ['꽃다발', '한 송이', '선물', '스냅사진'],
      ask: '어떻게 마음을 전할까요?',
      single: '한 송이', singleSub: '소요 3분', bouquet: '꽃다발', bouquetSub: '소요 10분',
      together: '여럿이 함께 준비하나요?', share: '서비스 공유',
    },
    collect: {
      bubble: '여럿이 각자 꽃을 만들어 한 명에게 한꺼번에 전해요',
      left: '{n}일 남음', deadline: '{월}월 {일}일 마감', to: '받는 사람', toPh: '이름', until: '마감일 (최대 7일)', maxPeople: '본인 포함 인원 (최대 20인)',
      previewTitle: '{이름}의 생일 꽃망울', previewTitleEmpty: '받는 사람의 꽃망울', confirm: '확정하고 링크 복사',
    },
    flowers: {
      bubble: '꽃을 고르고 어울리는 소재를 골라 보세요',
      clear: '모두 삭제', shuffle: '위치 섞기', suggest: '추천 조합',
      tabs: { flower1: '꽃1', flower2: '꽃2', flowerAll: '꽃', foliage: '소재', wrap: '포장' },
      today: '오늘의 꽃', lockedNote: '회원가입 후 꽃 도감을 채우면 사용할 수 있어요', soonHint: '곧 열려요', lockedHint: '받으면 열려요', pendingHint: '꽃 생성기에서 만드는 중이에요',
      meaning: '{꽃}의 꽃말은 {뜻}예요', count: '{n}/{max}', full: '꽃은 최대 {max}송이까지예요 (소재 포함)', fullFlowers: '꽃은 최대 {max}송이까지예요',
      wrap: { paper: '종이 포장', kraft: '크라프트 미니', bag: '종이가방' }, wrapLabel: '포장', outer: '겉지', inner: '속지', ribbon: '리본 색', string: '끈 색', bagColor: '가방 색', kindPaper: '종이', kindVinyl: '비닐', kindCloth: '천', kindNone: '없음', kindHave: '있음', miniWrap: '미니 포장', white: '흰색 포장', wrapWord: '포장', tail: '리본(긴 리본)', freeColor: '회원가입 후 색을 자유롭게 고를 수 있어요', more: '더 많은 꽃은 회원가입 후 도감을 채우면 사용할 수 있어요', noMeaning: '꽃말은 준비 중이에요', wrapFixed: '꽃다발을 만들면 더욱 다양한 포장을 할 수 있어요',
      next: '카드 쓰러 가기', empty: '꽃을 하나 이상 골라 주세요', singleBubble: '꽃 최대 2송이와 소재를 골라 보세요 (모두 4개까지)',
    },
    card: {
      bubble: '마음을 적어 보세요', to: 'To', toPh: '받는 사람 (이름은 원하면 적어요)', textPh: '여기에 편지를 적어 주세요', limit: '{n}/300',
      tools: { text: '글자', pen: '그림', color: '색', mic: '보이스' }, micSoon: '보이스메모(최대 15초)는 곧 열려요',
      paper: '편지지 색', relation: { friend: '친구·가족', love: '연인' },
      giftAsk: '함께 준비한 선물이 있나요? (선물코드 등)', yes: '있어요', no: '없어요', next: '다음',
    },
    gift: {
      bubble: '꽃다발과 함께 넣어 드릴게요', kind: '선물 종류', mysteryName: '미스터리 상자 이름 (14자)', mysteryPh: '예: 두근두근 상자',
      code: '선물코드', codePh: '코드를 붙여넣어 주세요', paste: '붙여넣기', ask: '받는 사람에게 확인 질문 (선택)', askPh: '예: 이 상자 안에 뭐가 들었을까요?',
      note1: '보낸 사람이 넣은 코드예요', note2: '꽃망울은 카카오 로그인·결제 정보를 묻지 않아요', confirm: '확정',
    },
    character: {
      bubble: '이제 거의 다 왔어요! 당신은 누구인가요?', tip: 'TIP 캐릭터가 방금 만든 꽃다발의 미니 버전을 들고 있어요',
      cont: '계속 꾸미기', go: '꽃 보내러 가기', ask: '확정하시겠습니까?', yes: '예', no: '아니오', nickname: '닉네임', nicknamePh: '받는 사람에게 보여요', basic: '기본', random: '랜덤', confirm: '확정', confirmed: '이 캐릭터로 정했어요', save: '이미지로 저장', skipHint: '건너뛰면 랜덤 캐릭터가 건네요', next: '다음',
    },
    share: {
      bubble: '짜잔! 다 됐어요!<br>링크로 마음을 전해요', thumb: '카톡 공유 모습', dither: '디더 (픽셀 뭉개기)', pixelate: '픽셀화', thumbA: '빼꼼', thumbB: '얼굴 가까이', thumbNote: '보낼 준비를 완료했어요! 링크를 복사해 보내 보세요',
      copyLink: '링크 복사', share: '공유하기', qr: '깜짝 선물로 QR 만들기', qrSub: '와이파이·상품권처럼 꾸밀 수 있어요!', qrSoon: 'QR 꾸미기는 다음 단계에서 만들어요 (가상의 디자인만 써요)',
    },
  },
  receive: {
    arrive: '<b>{이름}</b>이(가) 보낸 꽃다발이 도착했어요!<br>꽃을 눌러 받아 주세요.', someone: '누군가',
    look: '드래그하거나 확대할 수 있어요!<br>카드와 선물을 같이 보냈네요. 카드부터 열어 보세요!', lookNoGift: '드래그하거나 확대할 수 있어요!<br>꽃다발 앞의 카드를 눌러 보세요.',
    cardFirst: '<b>{이름}</b>의 카드가 함께 도착했어요!<br>카드부터 열어 보세요.',
    card: { voice: '보이스메모', voiceSoon: '보이스메모는 곧 열려요 (이번 시안에선 자리만)', close: '카드 닫기', from: '{이름}이(가)', to: 'To {이름}' },
    parcel: { tap: '소포를 눌러 보세요', tap2: '한 번 더 누르면 열려요', sent: '<b>{이름}</b>이(가) 함께 선물을 보냈어요!', none: '함께 온 선물은 없어요', code: '선물코드', copy: '코드 복사', box: '선물함 열기', boxSoon: '선물함은 곧 열려요', note1: '보낸 사람이 넣은 코드예요', note2: '꽃망울은 카카오 로그인·결제 정보를 묻지 않아요', ask: '{이름}의 질문' },
    keep: '주고받은 마음 보관하기',
    dome: { bubble: '{n}일 동안 이 돔 안에 머물러요.<br>그동안 함께 마음을 나눠 보세요.', last: '오늘이 마지막 날이에요', start: '카카오로 시작하고 꽃 보관하기', perks: '회원이 되면: 꽃 보관 · 도감 채우기 · 포토박스 벽', info: '회원 혜택' },
    thanks: { bubble: '받은 마음에 답해 볼까요?', single: '한 송이 답례하기', snap: '감사 스냅 찍기', box: '보관함 가기', snapSoon: '감사 스냅은 다음 단계에서 가져와요 (감사 스냅 v0)' },
    box: { tabs: { bouquet: '꽃다발', book: '도감', wall: '포토박스 벽' }, again: '다시 받아 보기', detail: '다발 자세히 보기', book: '{total}종 중 {n}종 모았어요!', meaning: '이 꽃의 꽃말은 {뜻}예요', wallEmpty: '아직 찍은 스냅이 없어요', date: '받은 날' },
    soon: '이 화면은 다음 단계에서 만들어요',
  },
  dev: { fs: '글자 크기 배율', remote: '화면 이동 리모콘', send: '보내기', receive: '받기', panel: '조절 패널', title: '개발 패널', bg: '배경색', res: 'PS1 화면 해상도', snapBouquet: '꽃다발 흔들림', snapParcel: '소포 흔들림', snapGift: '선물 흔들림', jump: '화면 건너뛰기' },
  // ───────── 화면 안에 박혀 있던 문구를 모은 곳(화면별, 나온 순서대로). 문구는 여기서만 고치면 된다. 이름의 앞글자: btn 버튼 / toast 알림 / say 말풍선 / note 안내글 / ph 입력칸 안내 / aria 읽어 주는 이름 / title 제목 / txt 그 밖의 글. {p0} 같은 칸은 화면이 끼워 넣는 값이니 그대로 둘 것 ─────────
  ui: {
    // 앱 틀(상단 막대·설정·뒤로가기 팝업·크레딧)
    app: {
      txt01: '뒤로 가면 꽃이 저장되지 않아요',
      txt02: '뒤로',
      toast01: '음악을 켜지 못했어요',
      txt03: 'English / 한국어',
      txt04: '더욱 재미있게 즐길 수 있어요 →',
      txt05: '옛 버전 {p0} → 최신 {p1} · 눌러서 새로고침',
    },
    // 크레딧 카드
    credits: {
      txt01: '제작:',
      txt02: '클로드',
      txt03: '폰트: 도스 샘물',
      txt04: '음원: ',
      txt05: '제작자의 한 마디',
      txt06: '이 이야기가 결국에는 꽃집에 가서',
      txt07: '소중한 사람을 위한 꽃다발을 사는',
      txt08: '것으로 이어지면 좋겠습니다.',
    },
    // 선물 고르기 칸
    giftSection: {
      aria01: '안내',
      toast01: '선택한 선물이 받는 사람에게 꽃과 함께 보여져요. TIP: 찾는 선물이 없을 때는 미스터리 상자를 이용해 보세요',
    },
    // 받기 1 도착
    arrive: {
      title01: '도착',
    },
    // 받기 2 바라보기(카드·소포)
    look: {
      title01: '바라보기',
      txt01: '카드 밖을 누르면 닫혀요',
      btn01: '꽃다발 다시 보기',
      txt02: '선물',
    },
    // 받기 3 유리돔
    dome: {
      title01: '유리돔',
    },
    // 받기 4 답례 메인
    thanks: {
      title01: '답례',
    },
    // 감사 스냅(사진 바꾸기·꾸미기·내보내기)
    snap: {
      title01: '감사 스냅',
      txt01: '화면을 터치해서 크게 볼 수 있어요',
      txt02: '민트',
      txt03: '흰색',
      txt04: '검정',
      txt05: '분홍',
      txt06: '하늘',
      txt07: '연노랑',
      ph01: '예: 고마워, 꽃 잘 키울게!',
      note01: '사진을 찍는 중이에요…',
      txt08: '사진 바꾸기',
      txt09: '꾸미기',
      txt10: '내보내기',
      txt11: '찍는 중… {p0}/{p1}',
      txt12: '6장 중에서 골라 바꿔 보세요 · {p0}/{p1}칸 (고른 사진을 다시 누르면 빠져요)',
      txt13: '두 칸',
      btn01: '▶ 다시 재생',
      btn02: '6장 다시 찍기 ({p0}번)',
      note02: '이미지에는 {p0} 가 자동으로 찍혀요',
      txt14: '꽃다발·선물 함께',
      aria01: '배경 ',
      btn03: '만드는 중… (영상 5초)',
      btn04: '전체 내보내기 (사진 + 5초 영상)',
      btn05: '스냅 사진만 저장 (사진 + 5초 영상)',
      txt15: '사진 구성',
      txt16: '네 컷',
      txt17: '한 장',
      txt18: '하단 문구 (20자까지)',
      txt19: '배경',
      txt20: '필터',
      txt21: '프레임 종류',
      txt22: '프레임 색',
      txt23: '스티커',
      txt24: '붙이기',
      txt25: '없이',
      toast01: '이 브라우저는 영상 저장을 지원하지 않아요',
      txt26: '꽃망울-감사스냅.png',
      toast02: '사진을 저장했어요. 이어서 5초 영상을 만들어요',
      txt27: '꽃망울-감사스냅',
      toast03: '영상을 저장했어요',
      toast04: '내보내기에 실패했어요',
      txt28: '꽃망울-스냅사진.png',
      txt29: '꽃망울-스냅사진',
      toast05: '저장에 실패했어요',
      txt30: '사진을 터치하면 찍는 순간이 재생되어요. 확대해 살펴보세요',
    },
    // 보관함
    box: {
      title01: '보관함',
      txt01: '선물 ',
      txt02: '선물 없음',
    },
    // 받기 공용
    receiveKit: {
      txt01: '이 상자 안에 뭐가 들었을까요?',
      txt02: '하나',
      txt03: '누군가',
    },
    // 함께 모으기
    collect: {
      txt01: '생일 축하해',
      txt02: '고마워',
      txt03: '축하해!',
      txt04: '늘 응원해',
      txt05: '수고했어, 오늘도',
      txt06: '네가 있어 다행이야',
      txt07: '보고 싶었어',
      txt08: '행복하길 바라',
      txt09: '사랑해',
      txt10: '덕분이야',
      txt11: '잘 지내고 있지?',
      txt12: '함께라서 좋아',
      txt13: '정말 고마웠어',
      txt14: '멋지다, 너',
      txt15: '오래오래 건강해',
      txt16: '곁에 있을게',
      txt17: '악세서리 없음',
      txt18: '자세 ',
      txt19: '없음',
      title01: '함께 모으기',
      txt20: '캐릭터를 눌러 자세히 보기',
      txt21: '명',
      txt22: '일',
      txt23: '{p0} · {p1}월 {p2}일 {p3}시{p4}분 마감',
      aria01: '안내',
      toast01: '회원가입 시 최대 40인까지 동시 모집 가능해요',
      btn01: '전체',
      txt24: '본인 포함 {p0}명까지',
      txt25: '링크 다시 복사',
    },
    // 보내기 시작(메인)
    intro: {
      title01: '시작',
    },
    // 꽃 꾸미기
    flowers: {
      title01: '꽃 꾸미기',
      btn01: '확정',
      txt01: '캐릭터 꾸미러 가기',
    },
    // 선물 추가 화면
    giftPage: {
      title01: '선물 추가',
    },
    // 카드와 선물
    card: {
      title01: '카드와 선물',
      txt01: '지우기',
      btn01: '↻ 다시 녹음',
      txt02: '녹음 지우기',
      aria01: '완료',
      aria02: '있어요',
      aria03: '없어요',
      aria04: '안내',
      toast01: '카카오톡 선물코드, 링크 등을 함께 전달할 수 있어요',
      txt03: '나에게 이 사람은....',
      txt04: '캐릭터 꾸미러 가기',
    },
    // 캐릭터 꾸미기
    character: {
      title01: '캐릭터',
      txt01: '익명의 ',
      btn01: '스냅 찍으러 가기',
      txt02: '스냅 찍으러 가기',
      toast01: '🔒 로그인하고 캐릭터 저장',
    },
    // 공유(보내기 완료)
    share: {
      title01: '보내기',
      toast01: '썸네일을 그리지 못했어요: ',
      txt01: '켬',
      txt02: '끔',
      btn01: '이미지로 저장',
      btn02: '전체화면',
      btn03: '기본',
      btn04: '와이파이',
      btn05: '▶ 받는 사람 화면 미리보기',
    },
  },
};
