// RG4 단체 감사 스냅 받기: 함께 꽃을 보낸 참여자가 '모두에게 답례' 링크로 받은 단체 사진을 보는 화면.
//  보낸 사람이 고른 컷·꾸미기 그대로 보여 주고(고르기·꾸미기 없음, '나' 표시 없음), 사진·배경 포함 사진·5초 영상을 저장한다.
//  지금은 서버가 없어 같은 기기에서 보낸 쪽이 마지막으로 정한 값(together.snap)으로 보여 준다(없으면 무작위). 서버가 생기면 링크로 받은 값을 together.snap 에 넣으면 된다.
import { t } from '../strings.js';
import { mountGroupSnap } from './receive-g-3-snap.js';

export default {
  id: 'receive-g-4-snap', flow: 'receive', title: t('ui.groupSnapView.title01'),
  mount: ctx => mountGroupSnap(ctx, true),
};
