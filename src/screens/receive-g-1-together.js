// RG1 함께 받기 (시안): 함께 모으기로 보낸 꽃을 받는 사람이 여는 화면.
//  ① 참여한 사람들이 꽃다발을 들고 한 줄로 걸어 들어와 등을 돌린 채 나란히 선다 → [한 번에 보기] 를 누르면 모두 한꺼번에 돌아서며 꽃다발 공개(반짝)
//  ② 다발 단위로 보기: ◀ ▶ 로 한 사람씩 가까이, 그 사람의 카드와 선물(선물은 그 꽃다발에 딸림)
//  ③ 다음 단계(만드는 중): 여러 다발을 한 유리돔에 → 한 번에 답례 → 보관함엔 다발별로 (docs/together-decisions.md)
//  서버가 없어 참여자·카드·선물은 시험용(예시 캐릭터·꽃다발·따뜻한 한마디).
import { el, toast } from '../ui.js';
import { t } from '../strings.js';
import { layout, pixIcon } from './_kit.js';
import { loadFlowerExamples, loadCharacterExamples, loadGiftExamples, GIFT_EXAMPLES, charFlowerObj, makeGiftAny } from '../scene3d/previews.js';
import { newSpec, SIX } from '../scene3d/characters.js';
import { createSparkles } from '../scene3d/sparkle.js';
import { WARM } from '../data/warm-texts.js';
import { state } from '../state.js';
import { sfx } from '../sound.js';

const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);

export default {
  id: 'receive-g-1-together', flow: 'receive', title: t('ui.together.title01'),
  mount(ctx){
    const st = ctx.stage, THREE = st.THREE, L = layout(ctx, t('ui.together.arrive'));
    let alive = true, phase = 'walk', focus = -1, revealT = 0;
    const N = Math.max(2, Math.min(8, state.collect.max && state.collect.confirmed ? state.collect.max - 1 : 5));
    const names = t('ui.collectLive.demoNames').split(','), toName = state.collect.to || t('ui.together.you');
    const SP = 0.42, X = k => (k - (N - 1) / 2) * SP;   // 한 줄로 선 자리
    const g = new THREE.Group(), people = [];
    st.show(g, { camera: [0, 0.7, 1.0 + N * 0.8], target: [0, 0.28, 0], sway: false, controls: false });

    // ---------- 사람들(시험용) ----------
    const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
    Promise.all([loadFlowerExamples(), loadCharacterExamples().catch(() => []), loadGiftExamples().catch(() => ({}))]).then(async ([exs, charExs]) => {
      const held = shuffle(exs), cast = shuffle(charExs), warm = shuffle(WARM), gifts = shuffle(Object.keys(GIFT_EXAMPLES));
      const withGift = new Set(shuffle([...Array(N).keys()]).slice(0, Math.ceil(N / 2)));   // 절반 정도는 선물이 딸려 있음
      for (let k = 0; k < N && alive; k++){
        await nextFrame(); if (!alive) return;
        const ex = cast[k % Math.max(1, cast.length)], spec = ex ? newSpec(ex.spec.k, { ...JSON.parse(JSON.stringify(ex.spec)), hold: 1, pose: 1 }) : newSpec(SIX[k % SIX.length], { hold: 1, pose: 1 });
        const c = charFlowerObj(spec, held[k % held.length]); c.scale.setScalar(0.45);
        c.position.set(3.2 + k * 0.55, 0, 0.15); c.rotation.y = -Math.PI / 2; g.add(c);   // 오른쪽 화면 밖에서 줄지어 대기(옆모습)
        people.push({ c, name: names[k % names.length], card: warm[k % warm.length], gift: withGift.has(k) && gifts.length ? gifts[k % gifts.length] : null, giftObj: null, start: performance.now() + k * 260, ph: Math.random() * 6 });
      }
    }).catch(e => console.warn('함께 받기: 예시 불러오기 실패', e));

    const spark = createSparkles(st, out => { const p = people[Math.floor(Math.random() * Math.max(1, people.length))]; out.set(p ? p.c.position.x + (Math.random() - 0.5) * 0.4 : 0, 0.3 + Math.random() * 0.7, 0.4); }, { count: 6, size: [0.03, 0.09] });
    let burst = 0;
    const cam = st.camera, tg = st.controls.target, lerp = (a, b, k) => a + (b - a) * k;
    const off = st.onFrame((dt, tm) => {
      const now = performance.now();
      let arrived = 0;
      people.forEach((p, k) => {
        if (p.c.userData.charAnim) p.c.userData.charAnim(now / 1000);
        if (p.c.userData.bouquetUpdate) p.c.userData.bouquetUpdate(dt, now / 1000, 0);
        // ① 걸어 들어오기: 왼쪽으로 걸어 제자리까지(통통 걸음), 도착하면 등을 돌림
        const tx = X(k), wk = now > p.start && p.c.position.x > tx + 0.005;
        if (wk){ p.c.position.x = Math.max(tx, p.c.position.x - dt * 1.1); p.c.position.y = Math.abs(Math.sin(now / 1000 * 11 + p.ph)) * 0.035; p.c.rotation.z = Math.sin(now / 1000 * 11 + p.ph) * 0.05; }
        else if (now > p.start){ p.c.position.y *= 0.8; p.c.rotation.z *= 0.8; arrived++; }
        const want = phase === 'walk' ? (wk ? -Math.PI / 2 : Math.PI) : 0;   // 도착하면 등을 돌리고(꽃다발이 안 보이게), 공개하면 앞으로
        if (phase !== 'walk' && revealT){ const q = ease((now - revealT - k * 40) / 650); p.c.rotation.y = Math.PI * (1 - q) + (q >= 1 ? 0 : 0); if (q > 0 && q < 1) p.c.position.y = Math.sin(q * Math.PI) * 0.12; }   // 공개: 한꺼번에 휙 돌며 폴짝
        else p.c.rotation.y += (want - p.c.rotation.y) * Math.min(1, dt * 6);
        if (p.giftObj){ p.giftObj.visible = focus === k; if (focus === k){ p.giftObj.position.set(p.c.position.x + 0.3, 0.06 + Math.sin(tm * 1.8) * 0.02, 0.3); p.giftObj.rotation.y += dt * 0.6; } }
      });
      if (phase === 'walk' && people.length === N && arrived === N && !readyShown){ readyShown = true; L.say(t('ui.together.ready', { n: N })); draw(); }
      // 카메라: 전체(한 줄) ↔ 한 사람 가까이
      const fp = focus >= 0 && people[focus], goal = fp ? { c: [fp.c.position.x + 0.1, 0.5, 2.1], t: [fp.c.position.x + 0.1, 0.3, 0] } : { c: [0, 0.7, 1.0 + N * 0.8], t: [0, 0.28, 0] }, kk = Math.min(1, dt * 3.5);
      cam.position.set(lerp(cam.position.x, goal.c[0], kk), lerp(cam.position.y, goal.c[1], kk), lerp(cam.position.z, goal.c[2], kk));
      tg.set(lerp(tg.x, goal.t[0], kk), lerp(tg.y, goal.t[1], kk), lerp(tg.z, goal.t[2], kk)); cam.lookAt(tg);
      spark.step(tm, phase !== 'walk' && (burst > now || focus >= 0));
    });
    let readyShown = false;

    // ---------- 하단바 ----------
    const body = el('div');
    const big = (cls, txt, fn) => el('button', { class: 'btn big ' + cls, style: { width: '100%', marginTop: '8px' }, onclick: fn }, txt);
    const reveal = () => { if (phase !== 'walk') return; phase = 'view'; revealT = performance.now(); burst = revealT + 2600; sfx.play('twinkle'); L.say(t('ui.together.revealed', { n: N })); draw(); };
    const setFocus = f => {
      focus = f; const p = people[f];
      if (p && p.gift && !p.giftObj){ try { const o = makeGiftAny(p.gift); o.scale.setScalar(0.13); g.add(o); p.giftObj = o; } catch (e) { p.gift = null; } }
      L.say(p ? t('ui.together.from', { 이름: p.name }) : t('ui.together.revealed', { n: N })); draw();
    };
    function draw(){
      body.replaceChildren();
      if (phase === 'walk'){
        body.append(el('p', { class: 'note', style: { textAlign: 'center', margin: '0 0 4px' } }, t('ui.together.walkNote', { 이름: toName })),
          el('button', { class: 'btn big primary', style: { width: '100%' }, disabled: !readyShown, onclick: reveal }, t('ui.together.reveal')));
        return;
      }
      if (focus < 0){
        body.append(el('p', { class: 'note', style: { textAlign: 'center', margin: '0 0 4px' } }, t('ui.together.pick', { n: N })),
          el('div', { class: 'tg-row' }, ...people.map((p, k) => el('button', { class: 'chip', onclick: () => setFocus(k) }, p.name + (p.gift ? ' 🎁' : '')))),
          big('primary', t('ui.together.dome'), () => toast(t('ui.together.soon'))));
        return;
      }
      const p = people[focus];
      body.append(
        el('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'center' } },
          el('button', { class: 'btn', 'aria-label': 'prev', onclick: () => setFocus((focus - 1 + N) % N) }, pixIcon('left', 14)),
          el('b', {}, t('ui.together.bouquetOf', { 이름: p.name, i: focus + 1, n: N })),
          el('button', { class: 'btn', 'aria-label': 'next', onclick: () => setFocus((focus + 1) % N) }, pixIcon('right', 14))),
        el('div', { class: 'tg-card' }, el('small', {}, t('ui.together.cardTo', { 이름: toName })), el('p', {}, p.card), el('small', { style: { textAlign: 'right' } }, t('ui.together.cardFrom', { 이름: p.name }))),
        p.gift ? el('p', { class: 'note', style: { margin: '6px 0 0' } }, t('ui.together.withGift', { 선물: (GIFT_EXAMPLES[p.gift] && GIFT_EXAMPLES[p.gift].name) || t('ui.together.gift') })) : null,
        big('', t('ui.together.all'), () => setFocus(-1)));
    }
    const style = el('style', {}, `.tg-row{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:6px 0 2px}
.tg-card{margin-top:8px;padding:10px 12px;border:2px solid var(--ink);border-radius:var(--r-s);background:#fffaf0;box-shadow:0 2px 0 var(--ink);display:flex;flex-direction:column;gap:4px}
.tg-card p{margin:0;line-height:1.5}.tg-card small{color:var(--muted)}`);
    document.head.append(style);
    L.addSheet([body], { tapCollapse: false });
    draw();
    return () => { alive = false; off(); spark.dispose(); style.remove(); L.dispose(); };
  },
};
