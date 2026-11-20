// S0 진입: 3D 미리보기(꽃 생성기에서 만든 잘 만든 꽃다발 예시들)가 3~5초 간격으로 저절로 넘어가고 계속 천천히 돈다.
// 드래그하면 눈앞의 꽃다발을 돌려 볼 수 있지만, 전체가 도는 움직임은 멈추지 않는다. 하단은 박스 없이 버튼이 3D 위에 바로 떠 있다(글씨는 밝은 색).
import { el, copyText, toast } from '../ui.js';
import { t } from '../strings.js';
import { layout } from './_kit.js';
import { loadFlowerExamples, flowerObj } from '../scene3d/previews.js';
import { setMode } from '../state.js';
import { TIPS, FIRST_TIP } from '../data/tips.js';

export default {
  id: 'send-0-intro', flow: 'send', title: '시작',
  mount(ctx){
    const st = ctx.stage, THREE = st.THREE, L = layout(ctx, t('send.intro.bubble'));
    // 꽃을 훨씬 크게, 조금 아래로: 위아래가 조금 잘려도 꽃 머리가 크게 보이게 가까이서 비춤
    const BIG = { target: [0, 0.8, 0], camera: [0.1, 0.8, 1.35] };
    // 미리보기 목록: 꽃 생성기에서 내보낸 잘 만든 꽃다발 예시(public/flower/examples)로만 채운다. 만들 때마다 새로 짓는 함수들.
    let scenes = [], i = 0, timer = 0, cur = null, alive = true, dragging = false;
    // 새 꽃다발: 정면(0도) 기준 -60°~+20° 사이 무작위 각도로 출발(그 뒤로 천천히 돎). 크기는 기본 110%에 다시 1~1.2배 무작위로 키움(가운데 높이는 그대로)
    // 말풍선: 소개 글(4초)이 나왔다가 작아지면(···) 3초 뒤에 TIP 이 한 글자씩 나오고, 그 TIP 이 접히면 5초 뒤에 다음 TIP 이 나오는 식으로 계속 돈다 (메인 화면에서만).
    // 만들 수 없는 팁(null)은 건너뜀. 말풍선을 눌러 펼쳐 둔 동안은 기다린다.
    // 순서: ① '터치해서 돌려보세요'(링크 이야기 다음 첫 TIP) → ② 이달의 탄생화 → 그다음부터 나머지를 진입할 때 섞은 순서대로 되풀이
    let tipTimer = 0, tipN = 0;
    const rest = TIPS.map((_, k) => k).slice(1).sort(() => Math.random() - 0.5);
    const ctxNow = () => ({ date: new Date(), flowers: cur && cur.userData.flowers });
    const nextTip = () => {
      const n = tipN++;
      if (n === 0) return FIRST_TIP;
      if (n === 1) return TIPS[0](ctxNow());
      for (let k = 0; k < rest.length; k++){ const txt = TIPS[rest[(n - 2 + k) % rest.length]](ctxNow()); if (txt) return txt; }
      return FIRST_TIP;
    };
    L.bubbleEl.__autoMs = 4000; L.bubbleEl.setMini(false);   // 맨 처음 말풍선은 4초 뒤에 작아짐(이미 펼쳐 있어서 타이머만 다시 맞춤)
    let firstDone = false;
    const mo = new MutationObserver(() => {
      if (!L.bubbleEl.classList.contains('mini')){ clearTimeout(tipTimer); return; }   // 사용자가 펼쳤으면 대기 취소(다시 접히면 그때부터 센다)
      clearTimeout(tipTimer);
      tipTimer = setTimeout(() => { if (alive){ L.bubbleEl.__autoMs = 7000; L.say(nextTip()); } }, firstDone ? 5000 : 3000); firstDone = true;
    });
    mo.observe(L.bubbleEl, { attributes: true, attributeFilter: ['class'] });
    const BASE_SCALE = 1.1;
    let order = [];   // 진입할 때 한 번 짠 무작위 순서를 그대로 되풀이해서 재생
    const showAt = n => {
      i = n % scenes.length; const s = scenes[order[i]](), sc = BASE_SCALE * (1 + Math.random() * 0.2);
      s.obj.rotation.y = (-60 + Math.random() * 80) * Math.PI / 180;   // -60°~+20°: 계속 +방향으로 돌아서, 앞(풍성한 쪽)을 지나가는 시간이 길어지게 s.obj.scale.setScalar(sc); cur = s.obj;
      // 작게 보이는 꽃다발(키·폭이 기준보다 작은 것, 특히 종이가방)은 그만큼 화면 위쪽으로 올린다
      s.obj.position.y = 0; s.obj.updateMatrixWorld(true);
      const bx = new THREE.Box3().setFromObject(s.obj), h = bx.max.y - bx.min.y, w = bx.max.x - bx.min.x;
      const lift = 0.6 * (Math.max(0, 1.08 - h) + 0.8 * Math.max(0, 0.7 - w));
      st.show(s.obj, { ...s.cam, sway: false, minDistance: 0.9, y: 0.5 * (1 - sc) + lift });
    };
    const next = () => { if (dragging) return; showAt(i + 1); timer = setTimeout(next, 3000 + Math.random() * 2000); };   // 3~5초 간격
    // 꽃다발을 드래그하는 동안은 시간이 지나도 다른 꽃다발로 넘어가지 않고, 손을 떼면 1초쯤 뒤에 넘어간다
    const hold = () => { dragging = true; clearTimeout(timer); };
    const release = () => { if (!dragging) return; dragging = false; clearTimeout(timer); timer = setTimeout(next, 1000); };
    st.canvas.addEventListener('pointerdown', hold); addEventListener('pointerup', release); addEventListener('pointercancel', release);
    loadFlowerExamples().then(exs => {
      if (!alive || !exs.length) return;
      scenes = exs.map(ex => () => ({ obj: flowerObj(ex), cam: BIG }));
      order = exs.map((_, k) => k); for (let k = order.length - 1; k > 0; k--){ const r = Math.floor(Math.random() * (k + 1)); [order[k], order[r]] = [order[r], order[k]]; }   // 피셔-예이츠 섞기
      const only = new URLSearchParams(location.search).get('ex');   // ?ex=3 → 개발 확인용: 그 예시 하나만 고정해서 보여 줌
      if (only != null){ order = exs.map((_, k) => k); showAt(+only || 0); return; }
      showAt(0); timer = setTimeout(next, 4000);
    }).catch(e => { console.error(e); window.__showErr && window.__showErr('꽃다발 불러오기 실패: ' + (e && e.message || e)); });
    const offSpin = st.onFrame(dt => {
      const c = st.content; if (c) c.rotation.y += dt * 0.35;   // 드래그와 상관없이 계속 도는 전체 움직임
      if (cur && cur.userData.update) cur.userData.update(dt, performance.now() / 1000, st.controls.getAzimuthalAngle());   // 리본 꼬리·쪽지 움직임
    });

    // 하단: 박스 없이 버튼만 (밝은 글씨)
    const start = mode => { setMode(mode); ctx.go('send-1-flowers'); };
    const bottom = el('div', { class: 'onbg', style: { padding: '0 var(--gutter) calc(18px + env(safe-area-inset-bottom))', pointerEvents: 'auto' } },
      el('h2', { style: { textAlign: 'center', margin: '0 0 8px' } }, t('send.intro.ask')),
      el('div', { class: 'row' },
        el('button', { class: 'btn big', style: { flex: 1 }, onclick: () => start('single') }, t('send.intro.single'), el('small', { style: { display: 'block', fontWeight: 400, opacity: .7 } }, t('send.intro.singleSub'))),
        el('button', { class: 'btn big primary', style: { flex: 1 }, onclick: () => start('bouquet') }, t('send.intro.bouquet'), el('small', { style: { display: 'block', fontWeight: 400, opacity: .75 } }, t('send.intro.bouquetSub')))),
      el('div', { class: 'row', style: { justifyContent: 'space-between', marginTop: '8px' } },
        el('button', { class: 'btn ghost', onclick: () => ctx.go('send-0-1-collect') }, t('send.intro.together')),
        el('button', { class: 'btn', style: { padding: '4px 10px' }, onclick: async () => { await copyText(location.href); toast(t('common.copied')); } }, '⇪ ' + t('send.intro.share'))));
    ctx.root.append(bottom);
    const ro = new ResizeObserver(() => st.setInset(bottom.offsetHeight)); ro.observe(bottom);
    return () => { alive = false; mo.disconnect(); clearTimeout(tipTimer); clearTimeout(timer); st.canvas.removeEventListener('pointerdown', hold); removeEventListener('pointerup', release); removeEventListener('pointercancel', release); offSpin(); ro.disconnect(); st.setInset(0); };
  },
};
