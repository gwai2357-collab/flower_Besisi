// R0 도착: 디더링이 풀리며 선명해지고, 캐릭터가 다발을 내민다. 다발(캐릭터)을 눌러야 받는다.
import { sfx } from '../sound.js';
import { t } from '../strings.js';
import { layout } from './_kit.js';
import { charObj } from '../scene3d/previews.js';
import { getData, senderName, decoFor, cardPaper } from './receive-kit.js';

export default {
  id: 'receive-0-arrive', flow: 'receive', title: '도착',
  mount(ctx){
    const d = getData(ctx), st = ctx.stage;
    const L = layout(ctx, t('receive.arrive', { 이름: senderName(d) }));
    const ch = charObj({ ...d.from.look, pose: 1 }, { items: d.items, wrap: d.wrap, deco: decoFor(d), single: d.mode === 'single' });
    st.show(ch, { target: [0, 0.74, 0], camera: [0, 0.78, 2.0], sway: false, minDistance: 1.0 });   // 캐릭터·꽃을 더 크게, 화면 가운데보다 조금 아래로
    st.ditherIn(); sfx.play('reveal');
    const off = st.onTap(e => { if (st.pick(e, [ch])){ sfx.play('receive'); ctx.go('receive-1-look'); } });
    return () => { off(); L.dispose(); };
  },
};
