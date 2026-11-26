// 메인 화면 말풍선에 주기적으로 나오는 한 줄 팁들. 문구는 src/strings.ko.js 의 tips 섹션(영어판은 strings.en.js)에서 고친다. 이 파일은 "어떤 팁을 언제 보여 줄지"만 정한다.
// 각 팁은 (ctx) → 글 한 줄. ctx = { date, flowers(지금 화면에 올라온 꽃다발에 들어 있는 꽃 이름들) }
import { t, getLang } from '../strings.js';

// 날짜별 탄생화를 따로 정하고 싶으면 'MM-DD': ['이름', …] 로 채운다. 그 날짜에는 월별 대신 "오늘의 탄생화"로 나온다.
export const BIRTH_FLOWERS = {
  // '11-20': ['예시꽃'],
};

// 한국어 받침 처리(받침 있으면 a, 없으면 b). 영어판에서는 쓰이지 않는다.
const josa = (w, a, b) => { if (getLang() !== 'ko') return ''; const c = w.charCodeAt(w.length - 1) - 0xAC00; return (c >= 0 && c % 28 !== 0) ? a : b; };
const join = names => names.reduce((acc, n, k) => k === 0 ? n : acc + (getLang() === 'ko' ? josa(acc, t('tips.andA'), t('tips.andB')) : t('tips.andA')) + n, '');

export const TIPS = [
  ({ date }) => {
    const m = date.getMonth() + 1, key = String(m).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0'), day = BIRTH_FLOWERS[key];
    const names = day || t('tips.birthMonth.m' + m), w = join(names);
    return t('tips.birth', { 때: day ? t('tips.today') : t('tips.monthOf', { n: m }), 꽃: w, 이에요: josa(w, t('tips.isA'), t('tips.isB')) });
  },
  ({ flowers }) => flowers && flowers.length ? t('tips.nowBouquet', { 꽃: flowers.slice(0, 3).join(', '), 등: flowers.length > 3 ? t('tips.etc') : '' }) : null,
  ...t('tips.main').map(txt => () => txt),
];
// 처음 한 번은 이 팁
export const FIRST_TIP = t('tips.first');
