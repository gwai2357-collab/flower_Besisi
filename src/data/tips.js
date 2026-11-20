// 메인 화면 말풍선에 주기적으로 나오는 한 줄 팁들. 문구는 여기만 고치면 된다.
// 각 팁은 (ctx) → 글 한 줄. ctx = { date, flowers(지금 화면에 올라온 꽃다발에 들어 있는 꽃 이름들) }

// 꽃말(널리 알려진 것만). 오늘의 꽃은 날짜로 하나를 고른다.
export const MEANINGS = [
  ['장미', '사랑'], ['빨간 장미', '열렬한 사랑'], ['데이지', '순수, 평화'], ['해바라기', '기다림, 숭배'], ['카네이션', '감사, 사랑'],
  ['안개꽃', '맑은 마음'], ['코스모스', '소녀의 순정'], ['튤립', '사랑의 고백'], ['수국', '진심'], ['거베라', '희망'],
  ['리시안셔스', '변치 않는 사랑'], ['백합', '순결'], ['프리지아', '천진난만'], ['라넌큘러스', '매력'], ['아네모네', '기대'],
];

// 오늘의 탄생화: 'MM-DD': ['이름', '꽃말'] 로 채워 두면 그 날짜에는 "오늘의 탄생화"로 나온다.
// (비어 있는 날짜는 위 꽃말 목록에서 날짜에 따라 하나를 골라 "오늘의 꽃"으로 보여 준다. 탄생화 목록은 출처마다 달라서 직접 정해 주세요.)
export const BIRTH_FLOWERS = {
  // '11-20': ['예시꽃', '꽃말'],
};

const dayOfYear = d => Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1) - 0xAC00; return (c >= 0 && c % 28 !== 0) ? a : b; };   // 받침 있으면 a, 없으면 b

export const TIPS = [
  ({ date }) => {
    const key = String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0'), b = BIRTH_FLOWERS[key];
    if (b) return `TIP: 오늘의 탄생화는 ${b[0]}${josa(b[0], '이에요', '예요')}. 꽃말은 “${b[1]}”`;
    const [n, m] = MEANINGS[dayOfYear(date) % MEANINGS.length];
    return `TIP: 오늘의 꽃은 ${n}${josa(n, '이에요', '예요')}. 꽃말은 “${m}”`;
  },
  ({ flowers }) => flowers && flowers.length ? `TIP: 지금 꽃다발에는 ${flowers.slice(0, 3).join(', ')}${flowers.length > 3 ? ' 등' : ''}이 들어 있어요` : null,
  () => 'TIP: 꽃의 효능 = 바라만 봐도 마음이 평안해져요',
  () => 'TIP: 꽃의 효능 = 받는 사람의 하루가 조금 더 환해져요',
  () => 'TIP: 꽃의 효능 = 집 안 분위기가 부드러워져요',
  () => 'TIP: 같은 꽃도 색에 따라 꽃말이 달라지기도 해요',
  () => 'TIP: 한 송이만 골라도 마음은 충분히 전해져요',
  () => 'TIP: 꽃다발을 손가락으로 돌려서 뒤쪽도 구경해 보세요',
];
// 처음 한 번은 이 팁
export const FIRST_TIP = 'TIP: 다음 꽃다발들을 만들어 볼 수 있어요! 터치해서 돌려보세요';
