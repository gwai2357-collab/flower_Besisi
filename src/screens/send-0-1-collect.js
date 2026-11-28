// S0-1 함께 모으기 (화면만): 여러 다발과 캐릭터들이 둥글게 모여 저절로 돈다. 받는 사람·마감일(일 단위 ▼▲) → 미리보기 → 확정하면 링크 복사 (팝업 없음)
// 캐릭터는 모두 종류·자세·악세서리·머리·옷이 서로 다르게 정해지고, ◀ ▶(또는 캐릭터를 눌러서)로 한 명씩 가까이 보며 무엇을 했는지 글로 확인할 수 있다.
import { el, copyText, toast } from '../ui.js';
import { t } from '../strings.js';
import { layout, pixIcon } from './_kit.js';
import { WARM } from '../data/warm-texts.js';
import { loadFlowerExamples, loadCharacterExamples, flowerObj, charFlowerObj } from '../scene3d/previews.js';
import { newSpec, SIX, NAMES, PALETTE, HAIR_STYLES, POSE_LABELS, accLabel } from '../scene3d/characters.js';
import { state, update } from '../state.js';
import { bubble } from '../scene3d/cloud.js';
import { sfx } from '../sound.js';
import { CAN_DEV, devQ } from '../devgate.js';
import { openPerks } from './perks.js';

// 캐릭터 머리를 따라다니는 짧고 따뜻한 한마디(메인 화면의 꽃 이름표와 같은 작은 말풍선)
const pad = n => String(n).padStart(2, '0');
const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
const ri = n => Math.floor(Math.random() * n);

// 캐릭터 생성기에서 내보낸 예시(character-examples/)가 있으면 그것으로 먼저 채우고(자세는 불러오지 않고 여기서 정함), 모자라는 만큼만 무작위로 만든다.
function makeCast(n, examples = []){
  const poses0 = shuffle([0, 1, 2, 3]), picked = shuffle(examples).slice(0, n).map((ex, i) => {
    const s = newSpec(ex.spec.k, { ...JSON.parse(JSON.stringify(ex.spec)), hold: 1, pose: poses0[i % 4] });   // 예시의 자세는 이미 없앴고, 자세는 칸마다 새로 배정
    const accKeys = Object.keys(s.acc || {});
    return { spec: s, label: t('ui.collect.castLabelA', { 이름: ex.name || NAMES[s.k], 종: NAMES[s.k], 소품: accKeys.length ? accKeys.map(accLabel).join('·') : t('ui.collect.txt17'), 자세: POSE_LABELS[s.pose] }) };
  });
  if (picked.length >= n) return picked;
  const rest = makeCastRandom(n - picked.length); rest.forEach((r, i) => { r.spec.pose = poses0[(picked.length + i) % 4]; r.label = r.label.replace(/자세 .*$/, t('ui.collect.txt18') + POSE_LABELS[r.spec.pose]); });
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
    return { spec: s, label: t('ui.collect.castLabelB', { 종: NAMES[k], 소품: accLabel(accKey), 머리: HAIR_STYLES[s.style] ?? t('ui.collect.txt19'), 자세: POSE_LABELS[s.pose] }) };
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
  id: 'send-0-1-collect', flow: 'send', title: t('ui.collect.title01'),
  mount(ctx){
    const st = ctx.stage, THREE = st.THREE, L = layout(ctx, t('send.collect.bubble'));
    const COUNT = 4, N = COUNT * 2;
    let alive = true;
    const g = new THREE.Group(), slots = [], upd = [];   // upd: 꽃다발마다 매 프레임 불러 줄 함수(리본 꼬리·가방 자르기)
    if (CAN_DEV && devQ.has('probe')) { window.__slots = slots; window.__st = st; }   // 확인용(개발 모드에서만)   // 개발 확인용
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
    st.show(g, { ...RING, sway: false, minDistance: 1.2, fitable: true });
    if (!document.body.classList.contains('storyboard-embed')) st.ditherIn(2200);   // 들어올 때 디더링에서 선명해지며 등장

    // 한 명씩 보기: 그 캐릭터가 정면에 오도록 전체를 돌리고 카메라를 가까이. focus -1 = 전체(저절로 돎)
    let focus = -1, want = 0;
    const cap = el('div', { class: 'count', style: { textAlign: 'center', flex: 1, minHeight: '1.4em' } });
    let focusAt = 0;
    const setFocus = f => {
      if (f !== focus){ focusAt = performance.now(); if (f >= 0) setTimeout(() => spawnTag(), 200); }   // 단독샷에 멈추면 0.2초 안에 말풍선
      focus = f;
      if (f >= 0 && slots[f]){ const k = Math.round((-slots[f].a - g.rotation.y) / (Math.PI * 2)); want = -slots[f].a - k * Math.PI * 2; }   // 캐릭터 정보 글(개발 확인용)은 더 이상 띄우지 않음: 안내 글은 늘 같음
      cap.textContent = t('ui.collect.txt20');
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
    const maxOut = el('b', { style: { minWidth: '40px', textAlign: 'center', fontSize: 'calc(16px * var(--fs))' } });
    const paint = () => {
      maxOut.textContent = (state.collect.max || 5) + t('ui.collect.txt21');
      const end = new Date(born.getTime() + state.collect.days * 864e5);
      dayOut.textContent = state.collect.days + t('ui.collect.txt22');
      deadline.textContent = t('ui.collect.txt23', { p0: t('send.collect.left', { n: state.collect.days }), p1: end.getMonth() + 1, p2: end.getDate(), p3: pad(end.getHours()), p4: pad(end.getMinutes()) });
      title.textContent = state.collect.to ? t('send.collect.previewTitle', { 이름: state.collect.to }) : t('send.collect.previewTitleEmpty');
    };
    const stepDays = d => { if (d > 0 && state.collect.days >= 7) sfx.play('full'); update(s => { s.collect.days = Math.max(1, Math.min(7, s.collect.days + d)); }); paint(); };
    const stepMax = d => { if (d > 0 && (state.collect.max || 5) >= 20) sfx.play('full'); update(s => { s.collect.max = Math.max(2, Math.min(20, (s.collect.max || 5) + d)); }); paint(); };   // 본인 포함 2~20명
    // i 버튼: 사각 버튼 없이 와인색(안내 글과 같은 색) 픽셀 i. 누르면 아래쪽에 짙은 알약 팝업(다른 화면의 안내 팝업과 같은 스타일)이 잠시 뜬다.
    const closeInfo = () => {};
    const infoBtn = el('button', { 'aria-label': t('ui.collect.aria01'), style: { width: '30px', height: '30px', padding: 0, border: 0, background: 'none', color: 'var(--muted)', display: 'grid', placeItems: 'center' }, onclick: () => { sfx.play('snapTick'); openPerks({ start: 'shelf', note: t('ui.collect.toast01') }); } });   // 회원가입 시 40인 → 회원 혜택 팝업
    infoBtn.innerHTML = '<svg viewBox="0 0 12 12" width="22" height="22" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path fill-rule="evenodd" d="M4 0h4l4 4v4l-4 4H4L0 8V4zM4 1 1 4v4l3 3h4l3-3V4L8 1z"/><path d="M5 2h2v2H5zM4 5h3v4h1v1H4V9h1V6H4z"/></svg>';
    const to = el('input', { autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'data-lpignore': 'true', 'data-form-type': 'other', name: 'x-' + Math.random().toString(36).slice(2), class: 'field', placeholder: t('send.collect.toPh'), value: state.collect.to, oninput: e => { update(s => { s.collect.to = e.target.value; }); paint(); } });
    // 확정하고 링크 복사를 누르면: 정해진 정보(받는 사람·마감·인원)만 보이고 나머지는 바꿀 수 없다
    const navRow = el('div', { class: 'row', style: { marginBottom: '8px' } }, el('button', { class: 'btn', 'aria-label': 'prev', onclick: () => step(-1) }, pixIcon('left', 14)), cap, el('button', { class: 'btn', 'aria-label': 'next', onclick: () => step(1) }, pixIcon('right', 14)),
        el('button', { class: 'btn', onclick: () => setFocus(-1) }, t('ui.collect.btn01')));
    const kv = el('div', { class: 'kv' }, el('span', {}, t('send.collect.to')), to, el('span', {}, t('send.collect.until')),
        el('div', { class: 'row', style: { justifyContent: 'flex-end' } }, el('button', { class: 'btn', 'aria-label': '-', onclick: () => stepDays(-1) }, pixIcon('down', 14)), dayOut, el('button', { class: 'btn', 'aria-label': '+', onclick: () => stepDays(1) }, pixIcon('up', 14))),
        el('span', {}, t('send.collect.maxPeople')),
        el('div', { class: 'row', style: { justifyContent: 'flex-end' } }, infoBtn, el('button', { class: 'btn', 'aria-label': '-', onclick: () => stepMax(-1) }, pixIcon('down', 14)), maxOut, el('button', { class: 'btn', 'aria-label': '+', onclick: () => stepMax(1) }, pixIcon('up', 14))));   // ▼ 7일 ▲ / ▼ 5명 ▲
    const maxLine = el('div', { class: 'count', style: { textAlign: 'center', display: 'none' } });
    const confirmBtn = el('button', { class: 'btn big primary', style: { width: '100%' }, onclick: async () => {
      await copyText(`${location.origin}${location.pathname}#together=${Math.random().toString(36).slice(2, 8)}`); toast(t('common.copied'));
      if (!state.collect.confirmed){ update(s => { s.collect.confirmed = true; s.collect.at = Date.now(); }); lockCollect(); }
    } }, t('send.collect.confirm'));
    const liveBtn = el('button', { class: 'btn big', style: { width: '100%', marginTop: '8px', display: 'none' }, onclick: () => ctx.go('send-0-2-collect-live') }, t('ui.collectLive.go'));   // 확정 뒤: 남은 시간·자리를 보는 진행 화면으로
    const lockCollect = () => {
      navRow.style.display = kv.style.display = 'none'; setFocus(-1); liveBtn.style.display = '';
      maxLine.textContent = t('ui.collect.txt24', { p0: state.collect.max || 5 }); maxLine.style.display = '';
      confirmBtn.textContent = t('ui.collect.txt25'); paint();
    };
    L.addSheet([navRow, kv, deadline, maxLine, title, confirmBtn, liveBtn], { tapCollapse: e => !st.pick(e, slots.map(x => x.obj)) });   // 손잡이·빈 곳 탭으로 패널 내리기(캐릭터를 누르는 건 자세히 보기)
    paint();
    if (state.collect.confirmed) lockCollect();
    // ---- 머리 따라다니는 말풍선: 캐릭터들이 저절로 도는 동안 일정 확률로 하나씩(최대 3개) 나타나 머리를 따라다니다 흐려지며 사라진다. 나올 때마다 틱 소리.
    const V = new THREE.Vector3(), V2 = new THREE.Vector3(), tags = new Set();
    const headPos = o => {   // 캐릭터 머리 위쪽의 화면 좌표(뷰포트 px) + 다발들의 가운데보다 앞쪽인지
      const r = st.canvas.getBoundingClientRect(), hp = o.userData.headPivot;
      const tr = o.userData.torso;   // 말풍선 꼬리가 닿는 기준점: 단독샷은 몸 중앙, 단체샷(돌아가는 중)은 머리 끝
      if (focus < 0 && hp){ V.set(0, 0.62, 0); hp.localToWorld(V); } else if (tr){ new THREE.Box3().setFromObject(tr).getCenter(V); } else if (hp){ V.set(0, 0.1, 0); hp.localToWorld(V); } else { V.set(0, 0.6, 0); o.localToWorld(V); }
      const wp = V.clone(); V.project(st.camera); V2.set(0, 0.5, 0); g.localToWorld(V2);
      const front = wp.applyMatrix4(st.camera.matrixWorldInverse).z > V2.applyMatrix4(st.camera.matrixWorldInverse).z;
      return { x: r.left + (V.x + 1) / 2 * r.width, y: r.top + (1 - V.y) / 2 * r.height, front, r };
    };
    const okPos = p => p.x > p.r.left + 24 && p.x < p.r.right - 24 && p.y > p.r.top + 90 && p.y < p.r.bottom - 250;
    const panelTop = () => { const sh = ctx.root.querySelector('.sheet'); return sh ? sh.getBoundingClientRect().top : innerHeight; };   // 하단바 윗선
    const spawnTag = () => {
      if (!alive || !slots.length) return;
      const used = [...tags];
      let sl, p;
      if (focus >= 0){
        // 한 명씩 자세히 볼 때: 단독샷에 잡히면(카메라가 도착한 뒤) 그 캐릭터에게 말풍선이 나온다
        sl = slots[focus]; if (!sl || performance.now() - focusAt < 150 || used.some(u => u.sl === sl)) return;
        p = headPos(sl.obj); if (p.x < p.r.left + 24 || p.x > p.r.right - 24 || p.y < p.r.top + 50 || p.y > p.r.bottom - 120) return;
        p.front = true;
      } else {
        if (tags.size >= 2) return;
        const free = [];
        for (const c of slots){ if (used.some(u => u.sl === c)) continue; const q = headPos(c.obj); if (!okPos(q) || used.some(u => Math.hypot(u.sx - q.x, u.sy - q.y) < 70)) continue; free.push({ sl: c, p: q }); }
        if (!free.length) return;
        // 앞쪽 캐릭터 하나 + 뒤(위쪽)에서 돌아가는 캐릭터 하나, 이렇게 최대 2개. 이미 앞쪽에 있으면 뒤쪽을 먼저 고른다.
        const wantFront = !used.some(u => u.front), side = free.filter(f => f.p.front === wantFront), pickFrom = side.length ? side : free;
        ({ sl, p } = pickFrom[Math.floor(Math.random() * pickFrom.length)]);
      }
      const taken = used.map(u => u.text), pool = WARM.filter(w => !taken.includes(w)), text = pool[Math.floor(Math.random() * pool.length)];
      const sc = p.front ? 1 : 0.72;   // 뒤에서 도는(작게 보이는) 캐릭터에게는 조그만 말풍선
      const estW = (text.length * 12 + 24) * sc;
      // 말풍선은 하단바 위쪽에서 멈추고, 옆으로 비켜 앉는다(시작 자리도 캐릭터에서 좌우로 일정 거리). 오른쪽에 자리가 모자라면 왼쪽으로.
      let off = estW * 0.5 + 40 * sc, dir = (p.x + off + estW / 2 <= p.r.right - 6) ? 1 : -1, vdir = -1, voff = 56 * sc;
      if (focus >= 0){   // 단독샷: 말풍선 본체는 캐릭터 아래쪽의 왼쪽·가운데·오른쪽 중 한 곳(꼬리는 머리로)
        const gap = estW / 2 + 70, spots = [-1, 1].filter(k => p.x + k * gap - estW / 2 > p.r.left + 6 && p.x + k * gap + estW / 2 < p.r.right - 6), k = spots.length ? spots[Math.floor(Math.random() * spots.length)] : (p.x > innerWidth / 2 ? -1 : 1);   // 가운데 대신 좌우 중 한 곳
        dir = k < 0 ? -1 : 1; off = gap; vdir = 1; voff = 90;
      }   // 구름은 머리 위쪽에, 공 사슬 끝이 머리에 닿음
      const el = bubble(text, { small: true }); if (!p.front) el.style.fontSize = '0.72em'; el.classList.add('mini'); el.style.visibility = 'hidden'; ctx.root.append(el);
      requestAnimationFrame(() => { if (!alive) return el.remove(); el.snapTo(p.x + dir * off, Math.min(p.y + vdir * voff, panelTop() - 30), p.x, p.y, (p.y + vdir * voff > panelTop() - 30 && panelTop() - 30 < p.y) ? -1 : vdir); el.style.visibility = ''; el.setMini(false); sfx.play('snapTick', sfx.tickGain); });
      tags.add({ el, sl, text, front: p.front, dir, off, vdir, voff, born: performance.now(), life: focus >= 0 ? 5500 + Math.random() * 2500 : 6000 + Math.random() * 3000, sx: p.x, sy: p.y });
    };
    const dropTag = tg => { tg.el.dismiss(); tags.delete(tg); };
    const followTags = () => {
      const now = performance.now();
      for (const tg of [...tags]){
        const p = headPos(tg.sl.obj); tg.sx = p.x; tg.sy = p.y;
        if ((focus >= 0 ? tg.sl !== slots[focus] : p.front !== tg.front) || now - tg.born > tg.life || p.x < p.r.left + 6 || p.x > p.r.right - 6 || p.y < p.r.top + 40 || p.y > p.r.bottom - (focus >= 0 ? 100 : 220)){ dropTag(tg); continue; }
        // 단독샷: 구름이 아래 패널 뒤로 들어가지 않게 패널 위에서 멈춘다(그러면 꼬리는 아래에서 몸으로 올라감)
        let cy = p.y + tg.vdir * tg.voff, vd = tg.vdir; const lim = panelTop() - 30; if (cy > lim){ cy = lim; vd = cy < p.y ? -1 : 1; }   // 하단바를 침범하지 않게
        tg.el.setFollow(p.x + tg.dir * tg.off, cy, p.x, p.y, vd);
      }
    };
    let tagTimer = 0;
    const tagStep = () => { if (!alive) return; if (focus >= 0 || Math.random() < 0.7) spawnTag(); tagTimer = setTimeout(tagStep, 1100 + Math.random() * 1300); };   // 1.1~2.4초마다 70% 확률
    tagTimer = setTimeout(tagStep, 2200);
    const offTags = st.onFrame(followTags);
    return () => { alive = false; closeInfo(); off(); offTap(); offTags(); clearTimeout(tagTimer); for (const tg of tags) tg.el.remove(); tags.clear(); L.dispose(); };
  },
};
