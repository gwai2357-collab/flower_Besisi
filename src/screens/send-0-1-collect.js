// S0-1 함께 모으기 (화면만): 여러 다발과 캐릭터들이 둥글게 모여 저절로 돈다. 받는 사람·마감일(일 단위 ▼▲) → 미리보기 → 확정하면 링크 복사 (팝업 없음)
// 캐릭터는 모두 종류·자세·악세서리·머리·옷이 서로 다르게 정해지고, ◀ ▶(또는 캐릭터를 눌러서)로 한 명씩 가까이 보며 무엇을 했는지 글로 확인할 수 있다.
import { el, copyText, toast } from '../ui.js';
import { t } from '../strings.js';
import { layout } from './_kit.js';
import { loadFlowerExamples, loadCharacterExamples, flowerObj, charFlowerObj } from '../scene3d/previews.js';
import { newSpec, SIX, NAMES, PALETTE, HAIR_STYLES, POSE_LABELS, accLabel } from '../scene3d/characters.js';
import { state, update } from '../state.js';

const pad = n => String(n).padStart(2, '0');
const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
const ri = n => Math.floor(Math.random() * n);

// 캐릭터 생성기에서 내보낸 예시(character-examples/)가 있으면 그것으로 먼저 채우고(자세는 불러오지 않고 여기서 정함), 모자라는 만큼만 무작위로 만든다.
function makeCast(n, examples = []){
  const poses0 = shuffle([0, 1, 2, 3]), picked = shuffle(examples).slice(0, n).map((ex, i) => {
    const s = newSpec(ex.spec.k, { ...JSON.parse(JSON.stringify(ex.spec)), hold: 1, pose: poses0[i % 4] });   // 예시의 자세는 이미 없앴고, 자세는 칸마다 새로 배정
    const accKeys = Object.keys(s.acc || {});
    return { spec: s, label: `${ex.name || NAMES[s.k]} · ${NAMES[s.k]} · ${accKeys.length ? accKeys.map(accLabel).join('·') : '악세서리 없음'} · 자세 ${POSE_LABELS[s.pose]}` };
  });
  if (picked.length >= n) return picked;
  const rest = makeCastRandom(n - picked.length); rest.forEach((r, i) => { r.spec.pose = poses0[(picked.length + i) % 4]; r.label = r.label.replace(/자세 .*$/, '자세 ' + POSE_LABELS[r.spec.pose]); });
  return picked.concat(rest);
}
// 서로 다른 캐릭터 n명: 종류·자세·악세서리는 겹치지 않게, 머리 모양과 옷도 제각각
function makeCastRandom(n){
  const kinds = shuffle(SIX).slice(0, n), poses = shuffle([0, 1, 2, 3]), accs = shuffle(['hp', 'hat', 'cap', 'g1', 'sg', 'ep']), hairs = shuffle([0, 1, 3, 4, 6, 8, 9, 11, 12, 14]);
  return kinds.map((k, i) => {
    const s = newSpec(k, { hold: 1, pose: poses[i % 4], outfit: ri(5), cloth: ri(PALETTE.cloth.length), eye: ri(PALETTE.eye.length) });
    if (k === 'human'){ s.skin = ri(PALETTE.human.skin.length); s.hair = ri(PALETTE.human.hair.length); s.style = hairs[i]; }
    else { s.fur = ri(PALETTE[k].fur.length); s.style = hairs[i]; s.hair = ri(PALETTE.human.hair.length); }   // 동물도 머리(모양·색)를 가질 수 있음
    s.acc = { [accs[i % accs.length]]: 1 };
    const accKey = accs[i % accs.length];
    return { spec: s, label: `${NAMES[k]} · ${accLabel(accKey)} · 머리 ${HAIR_STYLES[s.style] ?? '없음'} · 자세 ${POSE_LABELS[s.pose]}` };
  });
}

// 미리 만들어 두기: 꽃다발 하나 만드는 데 CPU 가 꽤 들어서(몇십~몇백 ms) 들어올 때 만들면 화면이 걸린다. 메인 화면에 머무는 동안 틈틈이(하나씩, 간격을 두고) 만들어 두었다가 들어올 때 그걸 골라 쓴다.
// 꽃다발 모양은 그대로이고, 들어올 때마다 미리 만든 6+6개 중 4+4개를 무작위로 골라 배치한다.
const POOL = 6, warm = { flowers: [], chars: [], started: false };
const idle = () => new Promise(r => { const f = () => r(); (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 300)); });
export function warmCollect(){
  if (warm.started || document.body.classList.contains('storyboard-embed')) return; warm.started = true;
  (async () => {
    try {
      const [exs, charExs] = await Promise.all([loadFlowerExamples(), loadCharacterExamples().catch(() => [])]);
      const pool = shuffle(exs), held = shuffle(exs), cast = makeCast(POOL, charExs);
      for (let i = 0; i < POOL; i++){
        await new Promise(r => setTimeout(r, 500)); await idle();
        const b = flowerObj(pool[i % pool.length]); warm.flowers.push(b);
        await new Promise(r => setTimeout(r, 500)); await idle();
        const c = charFlowerObj(cast[i].spec, held[i % held.length]); warm.chars.push({ obj: c, label: cast[i].label });
      }
    } catch (e){ warm.started = false; }
  })();
}

export default {
  id: 'send-0-1-collect', flow: 'send', title: '함께 모으기',
  mount(ctx){
    const st = ctx.stage, THREE = st.THREE, L = layout(ctx, t('send.collect.bubble'));
    const COUNT = 4, N = COUNT * 2;
    let alive = true;
    const g = new THREE.Group(), slots = [], upd = [];   // upd: 꽃다발마다 매 프레임 불러 줄 함수(리본 꼬리·가방 자르기)
    if (new URLSearchParams(location.search).has('dev')) { window.__slots = slots; window.__st = st; }   // 개발 확인용
    // 꽃 생성기의 꽃다발 예시(public/flower/examples)를 가리지 않고 자유롭게 섞어서 채운다: 바닥의 꽃다발도, 캐릭터가 든 다발도 (예시를 불러온 뒤에 올림). 든 다발은 어떤 예시든 비슷한 크기로 맞춤.
    // 한꺼번에 만들면 진입할 때 화면이 잠시 멈추므로, 꽃다발 하나씩 프레임을 나눠 만든다(만드는 동안 화면은 계속 움직임).
    const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
    const place = (b, c, k, label) => {
      upd.push(b.userData.update);
      const a = (2 * k / N) * Math.PI * 2; b.position.set(Math.sin(a) * 0.95, 0, Math.cos(a) * 0.95); b.rotation.y = a; b.scale.setScalar(0.7); g.add(b);
      const a2 = ((2 * k + 1) / N) * Math.PI * 2; upd.push(c.userData.bouquetUpdate);
      c.position.set(Math.sin(a2) * 0.95, 0, Math.cos(a2) * 0.95); c.rotation.y = a2; c.scale.setScalar(0.6); g.add(c); slots.push({ obj: c, a: a2, label });
    };
    if (warm.flowers.length >= COUNT && warm.chars.length >= COUNT){
      // 미리 만들어 둔 것 중에서 무작위로 골라 바로 올린다(만들 일이 없어 걸리지 않음)
      const fs = shuffle(warm.flowers).slice(0, COUNT), cs = shuffle(warm.chars).slice(0, COUNT);
      for (let k = 0; k < COUNT; k++) place(fs[k], cs[k].obj, k, cs[k].label);
      queueMicrotask(() => setFocus(focus));
    } else Promise.all([loadFlowerExamples(), loadCharacterExamples().catch(() => [])]).then(async ([exs, charExs]) => {
      if (!alive) return;   // 불러오는 동안 다른 화면으로 갔으면 그만
      const pool = shuffle(exs), held = shuffle(exs), cast = makeCast(COUNT, charExs);
      await nextFrame();
      for (let k = 0; k < COUNT; k++){   // 아직 미리 만들어 둔 게 없으면 하나씩 프레임을 나눠 만든다
        if (!alive) return;
        const b = flowerObj(pool[k % pool.length]);
        await nextFrame(); if (!alive) return;
        const c = charFlowerObj(cast[k].spec, held[k % held.length]);
        place(b, c, k, cast[k].label);
        await nextFrame();
      }
      setFocus(focus);   // 안내 글 갱신
    }).catch(e => { console.error(e); window.__showErr && window.__showErr('꽃다발 불러오기 실패: ' + (e && e.message || e)); });
    const RING = { camera: [0, 0.72, 3.05], target: [0, 0.5, 0] };   // 전체 구도: 카메라를 낮춰 거의 수평으로 보고(위에서 내려다보지 않게), 조금 가까이
    st.show(g, { ...RING, sway: false, minDistance: 1.2 });
    if (!document.body.classList.contains('storyboard-embed')) st.ditherIn(2200);   // 들어올 때 디더링에서 선명해지며 등장

    // 한 명씩 보기: 그 캐릭터가 정면에 오도록 전체를 돌리고 카메라를 가까이. focus -1 = 전체(저절로 돎)
    let focus = -1, want = 0;
    const cap = el('div', { class: 'count', style: { textAlign: 'center', flex: 1, minHeight: '1.4em' } });
    const setFocus = f => {
      focus = f;
      if (f >= 0 && slots[f]){ const k = Math.round((-slots[f].a - g.rotation.y) / (Math.PI * 2)); want = -slots[f].a - k * Math.PI * 2; cap.textContent = `${f + 1}/${slots.length}  ${slots[f].label}`; }
      else cap.textContent = '캐릭터를 눌러 자세히 보기';
    };
    const lerp = (a, b, k) => a + (b - a) * k, cam = st.camera, tg = st.controls.target;
    const off = st.onFrame((dt, tt) => {
      const now = performance.now() / 1000, az = st.controls.getAzimuthalAngle();
      for (const s of slots) if (s.obj.userData.charAnim) s.obj.userData.charAnim(now);   // 캐릭터 자세·숨쉬기·눈 깜빡임·귀 (무대는 맨 위 물체의 것만 불러 줘서 여기서 직접)
      for (const f of upd) f(dt, now, az);   // 꽃다발 리본 꼬리·가방 자르기
      if (focus < 0) g.rotation.y += dt * 0.3;
      else g.rotation.y = lerp(g.rotation.y, want, Math.min(1, dt * 4));
      const goal = focus < 0 ? RING : { camera: [0, 0.75, 2.15], target: [0, 0.45, 0.95] }, k = Math.min(1, dt * 3.5);
      st.controls.target.set(lerp(tg.x, goal.target[0], k), lerp(tg.y, goal.target[1], k), lerp(tg.z, goal.target[2], k));
      if (focus >= 0 || cam.position.z < RING.camera[2] - 0.05) cam.position.set(lerp(cam.position.x, goal.camera[0], k), lerp(cam.position.y, goal.camera[1], k), lerp(cam.position.z, goal.camera[2], k));
    });
    const step = d => !slots.length ? null : setFocus(focus < 0 ? (d > 0 ? 0 : slots.length - 1) : (focus + d + slots.length) % slots.length);
    const offTap = st.onTap(e => { const hit = st.pick(e, slots.map(s => s.obj)); if (hit){ const i = slots.findIndex(s => { let o = hit.object; while (o){ if (o === s.obj) return true; o = o.parent; } return false; }); if (i >= 0) setFocus(i === focus ? -1 : i); } });
    setFocus(-1);

    // 마감: 일 단위 ▼▲. 시·분은 만든 시각 기준(지금 + n일)으로 분 단위까지 표시
    const born = new Date();
    const deadline = el('div', { class: 'count', style: { textAlign: 'center' } }), title = el('div', { style: { textAlign: 'center', fontWeight: 600, margin: '8px 0' } });
    const dayOut = el('b', { style: { minWidth: '40px', textAlign: 'center', fontSize: 'calc(16px * var(--fs))' } });
    const paint = () => {
      const end = new Date(born.getTime() + state.collect.days * 864e5);
      dayOut.textContent = state.collect.days + '일';
      deadline.textContent = `${t('send.collect.left', { n: state.collect.days })} · ${end.getMonth() + 1}월 ${end.getDate()}일 ${pad(end.getHours())}시${pad(end.getMinutes())}분 마감`;
      title.textContent = state.collect.to ? t('send.collect.previewTitle', { 이름: state.collect.to }) : t('send.collect.previewTitleEmpty');
    };
    const stepDays = d => { update(s => { s.collect.days = Math.max(1, Math.min(7, s.collect.days + d)); }); paint(); };
    const to = el('input', { class: 'field', placeholder: t('send.collect.toPh'), value: state.collect.to, oninput: e => { update(s => { s.collect.to = e.target.value; }); paint(); } });
    L.addSheet([
      el('div', { class: 'row', style: { marginBottom: '8px' } }, el('button', { class: 'btn', 'aria-label': 'prev', onclick: () => step(-1) }, '◀'), cap, el('button', { class: 'btn', 'aria-label': 'next', onclick: () => step(1) }, '▶'),
        el('button', { class: 'btn', onclick: () => setFocus(-1) }, '전체')),
      el('div', { class: 'kv' }, el('span', {}, t('send.collect.to')), to, el('span', {}, t('send.collect.until')),
        el('div', { class: 'row' }, el('button', { class: 'btn', 'aria-label': '-', onclick: () => stepDays(-1) }, '▼'), dayOut, el('button', { class: 'btn', 'aria-label': '+', onclick: () => stepDays(1) }, '▲'))),   // ▼ 7일 ▲
      deadline, title,
      el('button', { class: 'btn big primary', style: { width: '100%' }, onclick: async () => { await copyText(`${location.origin}${location.pathname}#together=${Math.random().toString(36).slice(2, 8)}`); toast(t('common.copied')); } }, t('send.collect.confirm')),
    ], { grab: false });
    paint();
    return () => { alive = false; off(); offTap(); L.dispose(); };
  },
};
