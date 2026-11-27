// S0-2 함께 모으기 진행 중 (화면만): 링크를 나눈 뒤, 지금까지 모인 사람들의 꽃다발·캐릭터가 둥글게 돌고
//  빈 자리는 반투명 발판으로 남아 있다. 하단바에는 '남은 시간'(초 단위로 줄어듦)과 '남은 자리'를 크게, 그 아래 자리 칸(채워진 칸·빈 칸).
//  서버가 없어 참여자는 시험용(이 화면을 열 때 몇 명이 들어와 있는 것으로 보여 줌). 실제로는 모임 id 로 서버에서 받아 온다(docs/handoff-server-v1.md).
import { el, copyText, toast } from '../ui.js';
import { t } from '../strings.js';
import { layout, ic, askConfirm } from './_kit.js';
import { loadFlowerExamples, loadCharacterExamples, charFlowerObj, charObj, THREE as T3 } from '../scene3d/previews.js';
import { newSpec, SIX } from '../scene3d/characters.js';
import { createSparkles } from '../scene3d/sparkle.js';
import { state, update } from '../state.js';
import { sfx } from '../sound.js';

const pad = n => String(n).padStart(2, '0');
const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
// 자리 칸에 넣는 작은 얼굴 아이콘: 캐릭터를 따로 작게(32px) 그려 픽셀 느낌 그대로 키워 보여 준다. 그리는 판은 하나를 같이 씀
let PR = null;
function portrait(spec){
  try {
    if (!PR){ const r = new T3.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(32, 32, false);
      const sc = new T3.Scene(); sc.add(new T3.HemisphereLight('#fff6f2', '#d9c6cf', 1.5)); const dl = new T3.DirectionalLight('#ffffff', 1.5); dl.position.set(1, 2, 2.5); sc.add(dl);
      PR = { r, sc, cam: new T3.PerspectiveCamera(30, 1, 0.05, 20) }; }
    const o = charObj({ ...spec, pose: 0, hold: 0 }); PR.sc.add(o); o.updateMatrixWorld(true);
    const box = new T3.Box3().setFromObject(o), hp = o.userData.headPivot, V = new T3.Vector3(); if (hp) hp.getWorldPosition(V); else V.set(0, box.max.y * 0.7, 0);
    const lo = V.y - 0.16, hi = box.max.y + 0.02, cy = (lo + hi) / 2, d = (hi - lo) / 2 / Math.tan(15 * Math.PI / 180) * 1.05;   // 머리~귀끝이 꽉 차게
    PR.cam.position.set(0.08, cy + 0.02, d); PR.cam.lookAt(0, cy, 0); PR.r.render(PR.sc, PR.cam);
    const url = PR.r.domElement.toDataURL('image/png'); PR.sc.remove(o); return url;
  } catch (e){ return ''; }
}
const DOTS = ['#ef7d97', '#f39a6b', '#c79be8', '#8fc7e8', '#f6c344', '#e86f7f', '#9ad18b', '#f1d0d9'];

export default {
  id: 'send-0-2-collect-live', flow: 'send', title: t('ui.collectLive.title01'),
  mount(ctx){
    const st = ctx.stage, THREE = st.THREE, L = layout(ctx, t('ui.collectLive.bubble', { 이름: state.collect.to || t('ui.collectLive.someone') }));
    let alive = true;
    const max = state.collect.max || 5, days = state.collect.days || 7;
    if (!state.collect.at) update(s => { s.collect.at = Date.now() - 37 * 60 * 1000; });   // 시험용: 링크를 만든 지 조금 지난 것으로
    const end = state.collect.at + days * 864e5;
    // 시험용 참여자: 나 + 몇 명(빈 자리가 꼭 남도록). 이름은 문구 파일에서
    const names = t('ui.collectLive.demoNames').split(',');
    const guest = /together=/.test(location.hash);   // 함께 모으기 링크로 들어온 사람(만든 사람이 아님)
    if (state.joinCollect && state.character.confirmed && state.collect.claim != null){ update(s => { s.collect.mine = s.collect.claim; s.joinCollect = false; s.afterChar = null; }); setTimeout(() => { sfx.play('twinkle'); toast(t('ui.collectLive.placed')); }, 600); }   // 꽃을 놓고 돌아옴
    const others = Math.max(1, Math.min(max - 1, Math.round(max * 0.55)) - (guest ? 0 : 1));   // 시험용: 이미 모인 다른 사람 수
    const mine = guest ? state.collect.mine : 0;   // 내 자리(만든 사람은 0번, 링크로 온 사람은 자리를 잡은 뒤에만)
    const joined = new Array(max).fill(null);
    if (mine != null && mine < max) joined[mine] = { me: true };
    for (let k = 0, n = 0; k < max && n < others; k++) if (!joined[k]){ joined[k] = { me: false }; n++; }
    joined.forEach((p, i) => { if (p) Object.assign(p, { img: null, name: p.me ? (state.character.nickname || t('ui.collectLive.me')) : names[i % names.length] }); });
    // 동시 접속: 다른 사람이 자리를 잡고 꾸미는 중이면 그 자리는 잠긴다(누를 수 없음, '꾸미는 중' + 움직이는 …). 서버가 생기면 자리 잡기 = 잠금, 완료·시간 초과 = 풀림
    const closed = !!state.collect.closed || Date.now() >= end;   // 마감됨(시간 끝 또는 만든 사람이 마감)
    const free0 = joined.map((p, k) => (p ? -1 : k)).filter(k => k >= 0), busy = new Set(!closed && free0.length >= 2 ? [free0[0]] : []);   // 시험용
    const joinedN = joined.filter(Boolean).length, left = max - joinedN - busy.size, canClaim = !closed && guest && mine == null;   // 한 기기에 한 자리(이미 놓았으면 더 못 잡음)

    // ---------- 3D: 모인 사람들(꽃다발을 든 캐릭터)과 빈 자리(반투명 발판)가 둥글게 돈다 ----------
    const g = new THREE.Group(), R = Math.max(0.42, 0.52 * max / (Math.PI * 2)), upd = [], chars = [];   // 원 둘레 = 자리 수 × 사람 간격(0.52). 인원이 적으면 작은 원
    const ang = k => (k / max) * Math.PI * 2;
    const ghostM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false });
    const ghosts = [];
    for (let k = 0; k < max; k++){   // 빈 자리: 얇은 원판 + 위에 떠 있는 작은 십자(+)
      if (joined[k]) continue;
      const a = ang(k), m = new THREE.Group(); m.userData.slot = k; const isBusy = busy.has(k);
      m.add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.012, 10), ghostM));
      const plus = new THREE.Group(), dots = [];
      if (isBusy) for (let d = 0; d < 3; d++){ const q = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), ghostM); q.position.x = (d - 1) * 0.06; plus.add(q); dots.push(q); }   // 꾸미는 중: 점 세 개가 차례로 통통
      else if (!closed) plus.add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.03, 0.03), ghostM), new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 0.03), ghostM));
      plus.position.y = 0.32; m.add(plus);
      m.position.set(Math.sin(a) * R, 0.01, Math.cos(a) * R); g.add(m); ghosts.push({ m, plus, dots, busy: isBusy, ph: Math.random() * 6 });
    }
    const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
    Promise.all([loadFlowerExamples(), loadCharacterExamples().catch(() => [])]).then(async ([exs, charExs]) => {
      const held = shuffle(exs), cast = shuffle(charExs);
      for (let k = 0; k < max && alive; k++){   // 한 명씩 프레임을 나눠 만든다(화면이 멈추지 않게)
        if (!joined[k]) continue;
        await nextFrame(); if (!alive) return;
        const ex = cast[k % Math.max(1, cast.length)], spec = joined[k].me && state.character.look ? { ...state.character.look, hold: 1, pose: 1 } : ex ? newSpec(ex.spec.k, { ...JSON.parse(JSON.stringify(ex.spec)), hold: 1, pose: k % 4 }) : newSpec(SIX[k % SIX.length], { hold: 1, pose: k % 4 });
        const c = joined[k].me && state.items.length ? charObj(spec, { items: state.items, wrap: state.wrap, deco: state.deco }) : charFlowerObj(spec, held[k % held.length]), a = ang(k);   // 나는 내가 만든 꽃을 들고
        const url = portrait(spec), im = joined[k] && joined[k].img; if (url && im){ im.src = url; im.style.visibility = ''; }
        c.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); c.rotation.y = a; c.scale.setScalar(0.5); g.add(c); chars.push(c); upd.push(c.userData.bouquetUpdate);
        c.scale.setScalar(0.0001); c.userData.popT = performance.now();   // 톡 하고 나타남
      }
    }).catch(e => console.warn('함께 모으기 진행 화면: 예시 불러오기 실패', e));
    const RING = { camera: [0, 0.58 + R * 0.12, 1.65 + R * 1.2], target: [0, 0.36, 0] };   // 원 크기에 맞춰 카메라 거리
    st.show(g, { ...RING, sway: false, minDistance: 1.2 });
    const offTap = st.onTap(e => { const hit = st.pick(e, ghosts.map(gh => gh.m)); if (!hit) return; let o = hit.object; while (o && o.userData.slot == null) o = o.parent; if (o) tapEmpty(o.userData.slot); });
    const spark = createSparkles(st, out => out.set((Math.random() - 0.5) * 2.2, 0.2 + Math.random() * 1.1, 0.4), { count: 4, size: [0.03, 0.08] });
    const off = st.onFrame((dt, tm) => {
      g.rotation.y += dt * 0.25;
      const now = performance.now() / 1000, az = st.controls.getAzimuthalAngle();
      for (const c of chars){ if (c.userData.charAnim) c.userData.charAnim(now); if (c.userData.popT){ const k = Math.min(1, (performance.now() - c.userData.popT) / 450); c.scale.setScalar(0.5 * (k < 1 ? 1 - Math.pow(1 - k, 3) * (1 - 0.15 * Math.sin(k * 9)) : 1)); if (k >= 1) c.userData.popT = 0; } }
      for (const f of upd) f && f(dt, now, az);
      for (const gh of ghosts){ gh.plus.position.y = 0.32 + Math.sin(tm * 1.6 + gh.ph) * 0.03; if (gh.busy){ gh.plus.quaternion.copy(st.camera.quaternion); gh.dots.forEach((q, d) => { q.position.y = Math.max(0, Math.sin(tm * 6 - d * 0.9)) * 0.04; }); } else gh.plus.rotation.y += dt * 0.8; }
      spark.step(tm, true);
    });

    // ---------- 하단바: 남은 시간 · 남은 자리 ----------
    const timeV = el('b', { class: 'cl-big' }), timeS = el('span', { class: 'cl-sub' });
    const slotV = el('b', { class: 'cl-big' }, String(left)), slotS = el('span', { class: 'cl-sub' }, t('ui.collectLive.ofMax', { n: max }));
    const tiles = el('div', { class: 'cl-tiles' },
      el('div', { class: 'cl-tile' }, el('span', { class: 'cl-lbl' }, ...ic('clock', t('ui.collectLive.timeLeft'))), timeV, timeS),
      el('div', { class: 'cl-tile' }, el('span', { class: 'cl-lbl' }, ...ic('people', t('ui.collectLive.slotsLeft'))), slotV, slotS));
    const tick = () => {
      if (closed || Date.now() >= end){ timeV.textContent = t('ui.collectLive.closed'); timeS.textContent = ''; if (!closed){ clearInterval(timer); ctx.go('send-0-2-collect-live'); } return; }   // 시간이 다 되면 마감 화면으로
      const ms = Math.max(0, end - Date.now()), d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1000) % 60;
      timeV.textContent = d > 0 ? t('ui.collectLive.dLeft', { n: d }) : `${pad(h)}:${pad(m)}:${pad(s)}`;
      timeS.textContent = d > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : t('ui.collectLive.today');
      const e = new Date(end); timeS.title = t('ui.collectLive.until', { p1: e.getMonth() + 1, p2: e.getDate(), p3: pad(e.getHours()), p4: pad(e.getMinutes()) });
    };
    let timer = 0; tick(); timer = setInterval(tick, 1000);
    // 빈 자리 누르기: 링크로 온 사람은 '이 자리에 꽃 놓기' → 꽃 꾸미기 → 캐릭터 → 돌아오면 그 자리에. 이미 참여한 사람은 초대 링크 복사
    const emptyBtns = [];
    const copyInvite = async () => { await copyText(`${location.origin}${location.pathname}#together=${Math.random().toString(36).slice(2, 8)}`); sfx.play('twinkle'); toast(t('ui.collectLive.invited')); };
    const tapEmpty = (i, anchor) => {
      if (busy.has(i)){ sfx.play('full'); return toast(t('ui.collectLive.busy')); }   // 누가 꾸미는 중인 자리는 누를 수 없음
      if (!canClaim) return copyInvite();
      askConfirm(ctx, anchor || emptyBtns[i], () => { update(s => { s.collect.claim = i; s.joinCollect = true; s.afterChar = 'send-0-2-collect-live'; s.character.confirmed = false; s.bouquetConfirmed = false; }); ctx.go('send-1-flowers'); }, { text: t('ui.collectLive.askPlace') });
    };
    // 자리 칸: 참여한 칸은 평평하게(얼굴 + 이름), 빈 칸은 누를 수 있는 버튼
    const grid = el('div', { class: 'cl-grid' }, ...Array.from({ length: max }, (_, i) => {
      const p = joined[i];
      if (p){ const c = el('div', { class: 'cl-slot on' + (p.me ? ' me' : '') }); p.img = el('img', { alt: '', style: { visibility: 'hidden' } }); c.append(p.img, el('span', {}, p.name)); return c; }
      if (busy.has(i)) return el('div', { class: 'cl-slot busy', role: 'status', 'aria-label': t('ui.collectLive.busy'), onclick: () => tapEmpty(i) }, el('b', { class: 'cl-dots' }, el('i'), el('i'), el('i')), el('span', {}, t('ui.collectLive.busyShort')));
      if (closed) return el('div', { class: 'cl-slot busy' }, el('span', {}, t('ui.collectLive.empty')));   // 마감 뒤 빈 자리는 그냥 비어 있음
      const b = el('button', { class: 'btn cl-slot open', onclick: () => tapEmpty(i, b) }, el('i', {}, '+'), el('span', {}, canClaim ? t('ui.collectLive.claim') : t('ui.collectLive.invite')));
      emptyBtns[i] = b; return b;
    }));
    const title = el('div', { style: { textAlign: 'center', fontWeight: 600, margin: '0 0 8px' } }, state.collect.to ? t('send.collect.previewTitle', { 이름: state.collect.to }) : t('send.collect.previewTitleEmpty'));
    const note = el('p', { class: 'note', style: { textAlign: 'center', margin: '8px 0 0' } }, closed ? t('ui.collectLive.closedNote') : left > 0 ? t('ui.collectLive.note', { n: left }) : t('ui.collectLive.full'));
    // 마감 전: 초대 링크 복사. 마감 뒤: 받는 사람에게 보낼 링크(한꺼번에 열어 보는 '함께 받기')로 바뀐다
    const copyBtn = el('button', { class: 'btn big primary', style: { width: '100%', marginTop: '10px' }, onclick: async () => {
      await copyText(`${location.origin}${location.pathname}#${closed ? 'togetherGift' : 'together'}=${Math.random().toString(36).slice(2, 8)}`); sfx.play('twinkle'); toast(t('common.copied')); } }, ...ic('copy', closed ? t('ui.collectLive.copyGift') : t('ui.collectLive.copy')));
    // 지금 마감하고 보내기: 만든 사람만(링크로 들어온 사람에게는 없음)
    const closeBtn = el('button', { class: 'btn big', style: { width: '100%', marginTop: '8px', display: guest || closed ? 'none' : '' }, onclick: () => askConfirm(ctx, closeBtn, () => { update(s => { s.collect.closed = true; }); sfx.play('twinkle'); ctx.go('send-0-2-collect-live'); }, { text: t('ui.collectLive.askClose') }) }, t('ui.collectLive.closeNow'));
    const style = el('style', {}, `.cl-tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.cl-tile{border:2px solid var(--ink);border-radius:var(--r-s);background:#fff;padding:8px 6px 6px;text-align:center;box-shadow:0 2px 0 var(--ink);display:flex;flex-direction:column;align-items:center;gap:2px}
.cl-lbl{display:inline-flex;align-items:center;gap:4px;font-size:calc(var(--t-xs) * var(--fs));color:var(--muted)}
.cl-big{font-size:calc(26px * var(--fs));line-height:1.1;letter-spacing:.02em;font-variant-numeric:tabular-nums}
.cl-sub{font-size:calc(var(--t-xs) * var(--fs));color:var(--muted);font-variant-numeric:tabular-nums}
.cl-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-top:10px}
.cl-slot{aspect-ratio:5/4;border-radius:var(--r-s);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:10px;overflow:hidden;padding:0;min-height:0}
.cl-slot.open{color:var(--ink);font-size:11px}
.cl-slot i{font-style:normal;font-size:16px;line-height:1;opacity:.55}
.cl-slot img{width:30px;height:30px;image-rendering:pixelated;display:block}
.cl-slot span{max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 2px}
.cl-slot.on{border:0;background:rgba(255,255,255,.55);color:var(--ink);box-shadow:none}
.cl-slot.me{background:#fff3c4}
.cl-slot.busy{border:2px dashed rgba(0,0,0,.25);color:var(--muted);cursor:not-allowed}
.cl-dots{display:flex;gap:3px;height:14px;align-items:flex-end}.cl-dots i{width:4px;height:4px;background:currentColor;animation:cldot 1s steps(2) infinite}.cl-dots i:nth-child(2){animation-delay:.17s}.cl-dots i:nth-child(3){animation-delay:.34s}
@keyframes cldot{0%{transform:translateY(0)}50%{transform:translateY(-5px)}}`);
    document.head.append(style);
    L.addSheet([title, tiles, grid, note, copyBtn, closeBtn]);
    return () => { alive = false; clearInterval(timer); off(); offTap(); spark.dispose(); style.remove(); ghostM.dispose(); L.dispose(); };
  },
};
