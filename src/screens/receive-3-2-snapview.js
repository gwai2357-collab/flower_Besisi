// R3-2 답례 스냅 받기: 답례로 감사 스냅을 받은 사람이 보는 화면(단체 감사 스냅 받기와 같은 구성).
//  보낸 사람이 고른 컷·꾸미기 그대로 다시 찍어 보여 주고(고르기·꾸미기 없음), 저장과 포토월 붙이기(회원은 자동)만.
//  지금은 서버가 없어 같은 기기에서 보낸 쪽이 마지막으로 만든 값(snap-keep.js sentSnap.one)으로 보여 준다(없으면 무작위).
import { t } from '../strings.js';
import { mountOneSnap } from './receive-3-1-snap.js';

export default {
  id: 'receive-3-2-snapview', flow: 'receive', title: t('ui.oneSnapView.title01'),
  mount: ctx => mountOneSnap(ctx, true),
};
