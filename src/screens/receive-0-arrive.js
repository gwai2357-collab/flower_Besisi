// R0 도착: 디더링이 풀리며 선명해지고, 캐릭터가 다발을 내민다. 다발(캐릭터)을 눌러야 받는다.
import { sfx } from '../sound.js';
import { t } from '../strings.js';
import { layout } from './_kit.js';
import { charObj } from '../scene3d/previews.js';
import { createSparkles } from '../scene3d/sparkle.js';
import { getData, senderName, decoFor, cardPaper } from './receive-kit.js';

export default {
  id: 'receive-0-arrive', flow: 'receive', title: t('ui.arrive.title01'),
  mount(ctx){
    const d = getData(ctx), st = ctx.stage;
    const L = layout(ctx, t(d.reply ? 'receive.arriveReply' : 'receive.arrive', { 이름: senderName(d) }));   // 답례 링크는 '답례 꽃이 도착했어요'
    const ch = charObj({ ...d.from.look, pose: 1 }, { items: d.items, wrap: d.wrap, deco: decoFor(d), single: d.mode === 'single' });
    ch.userData.bowK = 0.5;   // 내밀며 꾸벅: 몸 기울기는 절반만(나머지는 고개로)
    st.show(ch, { target: [0, 0.74, 0], camera: [0, 0.78, 2.0], sway: false, minDistance: 1.0 });   // 캐릭터·꽃을 더 크게, 화면 가운데보다 조금 아래로
    st.ditherIn(); sfx.play('reveal');
    // 받으라고 꽃다발 둘레에서 십자 반짝이가 톡톡 뜬다
    const spark = createSparkles(st, out => { out.set((Math.random() - 0.5) * 0.7, 0.45 + Math.random() * 0.7, 0.5); }, { count: 5, size: [0.04, 0.11] });
    const offSp = st.onFrame((dt, tm) => spark.step(tm, true));
    const off = st.onTap(e => { if (st.pick(e, [ch])){ sfx.play('receive'); ctx.go('receive-1-look'); } });
    return () => { off(); offSp(); spark.dispose(); L.dispose(); };
  },
};
