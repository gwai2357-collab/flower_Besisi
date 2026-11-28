// RG1 함께 받기 (시안): 함께 모으기로 보낸 꽃을 받는 사람이 여는 화면.
//  ① 참여한 사람들이 꽃다발을 들고 한 줄로 걸어 들어와 등을 돌린 채 나란히 선다 → [한 번에 보기] 를 누르면 모두 한꺼번에 돌아서며 공개(반짝)
//     → 돌아선 뒤 화면 쪽으로 쭉 다가오며 간격을 좁힌다
//  ② 다발 단위로 보기: ◀ ▶ 로 한 사람씩 가까이. 선물은 그 사람 바로 앞에. 하단: 카드 열어보기(꽃다발에서 실물 카드가 날아와 펼쳐짐) · 선물코드 복사 · 꽃다발만 보기
//  ③ 다음 단계(만드는 중): 여러 다발을 한 유리돔에 → 한 번에 답례 → 보관함엔 다발별로 (docs/together-decisions.md)
//  서버가 없어 참여자·카드·선물은 시험용(예시 캐릭터·꽃다발·따뜻한 한마디).
import { el, toast, copyText } from '../ui.js';
import { t } from '../strings.js';
import { layout, pixIcon, ic } from './_kit.js';
import { loadFlowerExamples, loadCharacterExamples, loadGiftExamples, GIFT_EXAMPLES, charFlowerObj, flowerObj, makeGiftAny } from '../scene3d/previews.js';
import { makeLetter, CW, CH } from '../scene3d/letter.js';
import { newSpec, SIX } from '../scene3d/characters.js';
import { createSparkles } from '../scene3d/sparkle.js';
import { createButterflies } from '../scene3d/butterflies.js';
import { WARM } from '../data/warm-texts.js';
import { state, PAPER_COLORS } from '../state.js';
import { sfx } from '../sound.js';
import { together } from './together-kit.js';
import { portrait } from '../scene3d/portrait.js';
import { CAN_DEV, devQ } from '../devgate.js';

const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
const code4 = () => Math.random().toString(36).slice(2, 6).toUpperCase();

export default {
  id: 'receive-g-1-together', flow: 'receive', title: t('ui.together.title01'),
  mount(ctx){
    const st = ctx.stage, THREE = st.THREE, L = layout(ctx, t('ui.together.arrive'));
    let alive = true, phase = 'walk', focus = -1, revealT = 0, solo = null, cardOn = false;
    const hn = +((location.hash.match(/[#&]n=(\d+)/) || [])[1] || 0);   // 시험용: 주소의 #…&n=25 로 인원 지정(최대 30)
    const N = Math.max(2, Math.min(30, hn || (state.collect.max && state.collect.confirmed ? state.collect.max - 1 : 5)));
    const names = t('ui.collectLive.demoNames').split(','), toName = state.collect.to || t('ui.together.you');
    // 자리: 8명까지는 한 줄, 더 많으면 여러 줄(뒷줄은 반 칸 어긋나게, 카메라가 조금 높아져 뒷줄도 보임)
    const rows = Math.ceil(N / 8), perRow = Math.ceil(N / rows), rowOf = k => Math.floor(k / perRow), inRow = r => Math.min(perRow, N - r * perRow);
    const slotX = (k, sp) => { const r = rowOf(k), i = k % perRow; return (i - (inRow(r) - 1) / 2) * sp + (r % 2 ? sp * 0.25 : 0); };
    const SP = 0.42, X = k => slotX(k, SP), Z = k => 0.15 - rowOf(k) * 0.58;   // 처음 선 자리
    const SP2 = 0.34, X2 = k => slotX(k, SP2), RZ2 = 0.56;   // 줄 사이: 뒷줄이 내민 꽃다발이 앞줄 사람을 뚫지 않을 만큼   // 공개 뒤: 화면 쪽으로 다가와 조금 촘촘하게
    let Z2 = 0.7;   // 앞줄이 다가오는 깊이: 공개할 때 앞줄 양 끝 사람이 화면 좌우에 닿는 거리로 정함(reveal)
    const ROW = { c: [0, 0.66 + (rows - 1) * 0.24, 1.4 + perRow * 0.72], t: [0, 0.3 + (rows - 1) * 0.06, 0.35 - (rows - 1) * 0.28] };
    const CS = N > 10 ? 0.42 : 0.45;   // 사람 크기
    const g = new THREE.Group(), people = [];
    st.show(g, { camera: ROW.c, target: ROW.t, sway: false, controls: false });

    // ---------- 사람들(시험용) ----------
    const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
    Promise.all([loadFlowerExamples(), loadCharacterExamples().catch(() => []), loadGiftExamples().catch(() => ({}))]).then(async ([exs, charExs]) => {
      const held = shuffle(exs), cast = shuffle(charExs), warm = shuffle(WARM), gifts = shuffle(Object.keys(GIFT_EXAMPLES));
      const withGift = new Set(shuffle([...Array(N).keys()]).slice(0, Math.ceil(N / 2)));   // 절반 정도는 선물이 딸려 있음(선물은 그 사람의 꽃다발에 귀속)
      for (let k = 0; k < N && alive; k++){
        await nextFrame(); if (!alive) return;
        const ex = cast[k % Math.max(1, cast.length)], spec = ex ? newSpec(ex.spec.k, { ...JSON.parse(JSON.stringify(ex.spec)), hold: 1, pose: k % 4 }) : newSpec(SIX[k % SIX.length], { hold: 1, pose: k % 4 });   // 자세는 시험용으로 돌려 가며(실제로는 참여자가 고른 자세)
        const bq = held[k % held.length], c = charFlowerObj(spec, bq); c.scale.setScalar(CS);
        c.position.set(3.2 + (k % perRow) * 0.55 + rowOf(k) * 0.3, 0, Z(k)); c.rotation.y = -Math.PI / 2; g.add(c);   // 오른쪽 화면 밖에서 줄지어 대기(옆모습)
        const gift = withGift.has(k) && gifts.length ? gifts[k % gifts.length] : null;
        people.push({ spec, face: portrait(spec), c, ex: bq, name: names[k % names.length] + (k >= names.length ? Math.floor(k / names.length) + 1 : ''), card: warm[k % warm.length], paper: PAPER_COLORS[k % PAPER_COLORS.length], gift, code: gift ? `${code4()}-${code4()}-${code4()}` : '', giftObj: null, thumb: '', start: performance.now() + k * (N > 10 ? 120 : 260), ph: Math.random() * 6 });
      }
    }).catch(e => console.warn('함께 받기: 예시 불러오기 실패', e));

    // 반짝이·나비: 다른 받기 화면처럼. 한 사람을 보면 그 사람의 꽃다발 둘레, 전체면 줄 가운데, 꽃다발만 볼 땐 그 다발
    const C0 = new THREE.Vector3();
    const center = out => { const p = focus >= 0 && people[focus]; if (solo) return out.set(0, 0.75, 0.1); if (p) return out.set(p.c.position.x, 0.42, p.c.position.z + 0.1); return out.set(0, 0.45, Z2 * 0.5); };
    const spark = createSparkles(st, out => { center(C0); out.set(C0.x + (Math.random() - 0.5) * (focus >= 0 || solo ? 0.5 : 1.6), C0.y - 0.15 + Math.random() * 0.5, C0.z + 0.2); }, { count: 6, size: [0.025, 0.08] });
    const bf = createButterflies(st, out => center(out), { count: 2, radius: 0.35 });
    // 선물에도 반짝이: 지금 보는 사람의 선물 둘레에서
    const giftOf = () => { const p = focus >= 0 && people[focus]; return p && p.giftObj && p.giftObj.visible ? p.giftObj : null; };
    const gspark = createSparkles(st, out => { const o = giftOf(); if (o) out.set(o.position.x + (Math.random() - 0.5) * 0.16, o.position.y + 0.02 + Math.random() * 0.14, o.position.z + 0.06); }, { count: 3, size: [0.02, 0.05] });
    let burst = 0;
    // 손으로 돌려 보기: 좌우로 끌면 장면이 돈다(놓으면 조금 더 밀려 돎). 꽃다발만 볼 땐 그 다발을 돌린다
    let yaw = 0, vYaw = 0, drag = null, soloZoom = 1, soloPitch = 0.2;   // soloPitch: 꽃다발만 볼 때 위아래 각도(오르빗)
    const ptrs = new Map(); let pinch0 = 0, zoom0 = 1;
    const zoomBy = k => { soloZoom = Math.max(1, Math.min(2.6, soloZoom * k)); };   // 꽃다발만 볼 때의 확대(1~2.6배)
    const cv0 = st.canvas, pdown = e => { if (cardOn) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 2 && solo){ const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom0 = soloZoom; drag = null; return; } drag = { x: e.clientX, y: e.clientY, t: performance.now() }; vYaw = 0; },
      pmove = e => { if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 2 && solo){ const [a, b] = [...ptrs.values()]; soloZoom = zoom0; zoomBy(Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(1, pinch0)); return; } if (!drag) return; const dx = e.clientX - drag.x, t2 = performance.now(), dts = Math.max(0.008, (t2 - drag.t) / 1000); const dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.t = t2;
        if (solo) soloPitch = Math.max(-0.35, Math.min(1.25, soloPitch + dy * 0.008));   // 위아래로 끌면 위·아래에서 보기
        const a = dx * (solo ? 0.014 : 0.01); if (solo) solo.rotation.y += a; else yaw = Math.max(-1.2, Math.min(1.2, yaw - a)); vYaw = vYaw * 0.5 + (a / dts) * 0.5; },
      pup = e => { ptrs.delete(e.pointerId); drag = null; },
      pwheel = e => { if (!solo) return; e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1); };
    cv0.addEventListener('pointerdown', pdown); cv0.addEventListener('wheel', pwheel, { passive: false }); addEventListener('pointermove', pmove); addEventListener('pointerup', pup); addEventListener('pointercancel', pup);
    const cam = st.camera, tg = st.controls.target, lerp = (a, b, k) => a + (b - a) * k;
    const off = st.onFrame((dt, tm) => {
      const now = performance.now();
      let arrived = 0;
      people.forEach((p, k) => {
        if (p.c.userData.charAnim) p.c.userData.charAnim(now / 1000);
        if (p.c.userData.bouquetUpdate) p.c.userData.bouquetUpdate(dt, now / 1000, 0);
        const hop = (sp, amt) => { p.c.position.y = Math.abs(Math.sin(now / 1000 * sp + p.ph)) * amt; p.c.rotation.z = Math.sin(now / 1000 * sp + p.ph) * 0.05; };
        if (phase === 'walk'){
          // ① 걸어 들어오기: 왼쪽으로 걸어 제자리까지(통통 걸음), 도착하면 등을 돌림
          const tx = X(k), wk = now > p.start && p.c.position.x > tx + 0.005;
          if (wk){ p.c.position.x = Math.max(tx, p.c.position.x - dt * 1.1); hop(11, 0.035); }
          else if (now > p.start){ p.c.position.y *= 0.8; p.c.rotation.z *= 0.8; arrived++; }
          p.c.rotation.y += ((wk ? -Math.PI / 2 : Math.PI) - p.c.rotation.y) * Math.min(1, dt * 6);
        } else {
          // ② 공개: 한꺼번에 휙 돌며 폴짝 → 화면 쪽으로 쭉 다가와 간격을 좁힘
          const q = ease((now - revealT - (N > 10 ? (k % perRow) * 30 + rowOf(k) * 60 : k * 40)) / 650); p.c.rotation.y = Math.PI * (1 - q);
          if (q > 0 && q < 1) p.c.position.y = Math.sin(q * Math.PI) * 0.12;
          else if (q >= 1){
            const tx = X2(k), dx = tx - p.c.position.x, dz = Z2 - rowOf(k) * RZ2 - p.c.position.z, moving = Math.abs(dx) > 0.004 || Math.abs(dz) > 0.004;
            if (moving){ const sp = dt * 0.75, d = Math.hypot(dx, dz), m = Math.min(1, sp / Math.max(d, 1e-4)); p.c.position.x += dx * m; p.c.position.z += dz * m; hop(10, 0.03); }
            else { p.c.position.y *= 0.8; p.c.rotation.z *= 0.8; }
          }
        }
        // 뒷줄 사람을 볼 때는 그 앞줄 사람들을 잠깐 감춘다(카메라를 가려서)
        p.c.visible = !solo && !(focus >= 0 && rowOf(k) < rowOf(focus));
        if (p.giftObj){ const on = focus === k && !solo; p.giftObj.visible = on; if (on){ p.giftObj.position.set(p.c.position.x + 0.15, 0.02 + Math.sin(tm * 1.8) * 0.012, p.c.position.z + 0.24); p.giftObj.rotation.y += dt * 0.5; } }   // 선물은 그 사람 바로 앞에
      });
      if (phase === 'walk' && people.length === N && arrived === N && !readyShown){ readyShown = true; L.say(t('ui.together.ready', { n: N })); draw(); }
      if (!drag && Math.abs(vYaw) > 0.01){ if (solo) solo.rotation.y += vYaw * dt; else yaw = Math.max(-1.2, Math.min(1.2, yaw - vYaw * dt)); vYaw *= Math.exp(-dt * 3.5); }
      if (solo){ if (!drag) solo.rotation.y += dt * 0.35; if (solo.userData.update) solo.userData.update(dt, now / 1000, 0); }
      // 카메라: 전체(한 줄) ↔ 한 사람 가까이 ↔ 꽃다발만
      if (!cardOn){
        const fp = focus >= 0 && people[focus], goal = solo ? (() => { const D = 1.75 / soloZoom; return { c: [0.12, 0.7 + D * Math.sin(soloPitch), D * Math.cos(soloPitch)], t: [0, 0.7, 0] }; })() : fp ? { c: [fp.c.position.x + 0.06, 0.42, fp.c.position.z + 1.3], t: [fp.c.position.x + 0.06, 0.27, fp.c.position.z] } : ROW, kk = Math.min(1, dt * 3.5);
        const ox = goal.c[0] - goal.t[0], oz = goal.c[2] - goal.t[2], yw = solo ? 0 : yaw, gx = goal.t[0] + ox * Math.cos(yw) + oz * Math.sin(yw), gz = goal.t[2] - ox * Math.sin(yw) + oz * Math.cos(yw);   // 끌어서 돌린 만큼 카메라를 둘레로
        cam.position.set(lerp(cam.position.x, gx, kk), lerp(cam.position.y, goal.c[1], kk), lerp(cam.position.z, gz, kk));
        tg.set(lerp(tg.x, goal.t[0], kk), lerp(tg.y, goal.t[1], kk), lerp(tg.z, goal.t[2], kk)); cam.lookAt(tg);
      }
      const lively = phase !== 'walk' && (burst > now || focus >= 0 || solo);
      spark.step(tm, !!lively); gspark.step(tm, !!giftOf()); bf.step(tm, phase !== 'walk');
    });
    let readyShown = false, flash = '';   // flash: 다음에 그릴 때 안 본 칩을 깜빡일 방식('once' 처음 한 번 / 'warn' 유리돔을 눌렀을 때 여러 번)

    // ---------- 꽃다발만 보기 ----------
    if (CAN_DEV && devQ.has('tgprobe')) window.__tg = { get solo(){ return solo; }, get yaw(){ return yaw; } };   // 개발 확인용
    const offTapC = st.onTap(e => { if (phase === 'walk' || solo || cardOn) return; const hit = st.pick(e, people.map(p => p.c)); if (!hit) return; const k = people.findIndex(p => { let o = hit.object; while (o){ if (o === p.c) return true; o = o.parent; } return false; }); if (k >= 0 && k !== focus){ sfx.play('tab'); setFocus(k); } });   // 캐릭터를 누르면 그 사람 화면으로
    const toggleSolo = () => {
      const p = people[focus]; if (!p) return;
      if (solo){ g.remove(solo); solo = null; people.forEach(q => { q.c.visible = true; }); draw(); return; }
      solo = flowerObj(p.ex); solo.scale.setScalar(1.25); soloZoom = 1; soloPitch = 0.2; solo.position.set(0, 0, 0); solo.rotation.y = (-78 + Math.random() * 12) * Math.PI / 180; g.add(solo);
      people.forEach(q => { q.c.visible = false; }); sfx.play('twinkle'); draw();
    };

    // ---------- 카드 열어보기: 그 사람의 꽃다발에서 실물 카드가 날아와 펼쳐진다(바라보기 화면과 같은 방식). 밖을 누르면 되돌아감 ----------
    const openCard = () => {
      const p = people[focus]; if (!p || cardOn) return; cardOn = true; sfx.play('cardOpen'); p.cardRead = true;
      const letter = makeLetter({ text: p.card, paper: p.paper, drawing: null, to: toName, res: 2 }), lg = letter.group; letter.open(0); let rk = 1000;
      lg.traverse(o => { if (o.isMesh){ Object.assign(o.material, { depthTest: false, depthWrite: false, transparent: true }); o.renderOrder = rk++; } });
      const p0 = new THREE.Vector3(p.c.position.x + 0.05, 0.3, p.c.position.z + 0.12), s0 = 0.08 / CW; lg.position.copy(p0); lg.scale.setScalar(s0); st.scene.add(lg);
      const sheet = ctx.root.querySelector('.sheet'); if (sheet) sheet.style.display = 'none'; L.bubbleEl.style.display = 'none';
      const dim = el('div', { class: 'rx-dim' }), hint = el('div', { class: 'rx-hint' }, t('ui.look.txt01')); ctx.root.append(dim, hint);
      const DIM = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#2b1d22', transparent: true, opacity: 0, depthTest: false, depthWrite: false })); DIM.renderOrder = 998; st.scene.add(DIM);
      let tt = 0, closing = false; const dir = new THREE.Vector3(), up = new THREE.Vector3(), pos = new THREE.Vector3(), q0 = new THREE.Quaternion();
      const offF = st.onFrame(dt => {
        tt = closing ? Math.max(0, tt - dt / 0.9) : Math.min(1, tt + dt / 1.4);
        const fly = ease(tt / 0.6), open = ease((tt - 0.45) / 0.55), D = 0.6, visH = 2 * D * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), visW = visH * cam.aspect, S = Math.min(0.62 * visH / (2 * CH), 0.86 * visW / CW);
        dir.set(0, 0, -1).applyQuaternion(cam.quaternion); up.set(0, 1, 0).applyQuaternion(cam.quaternion);
        pos.copy(cam.position).addScaledVector(dir, D).addScaledVector(up, -S * CH / 2);
        lg.position.lerpVectors(p0, pos, fly); lg.quaternion.copy(q0).slerp(cam.quaternion, fly); lg.rotateY(Math.PI * 2 * (1 - fly)); lg.scale.setScalar(s0 + (S - s0) * fly);
        letter.open(open);
        DIM.position.copy(cam.position).addScaledVector(dir, 0.9); DIM.quaternion.copy(cam.quaternion); DIM.scale.set(10, 10, 1); DIM.material.opacity = 0.4 * fly;
        if (closing && tt <= 0){ offF(); st.scene.remove(lg); st.scene.remove(DIM); DIM.geometry.dispose(); DIM.material.dispose(); letter.dispose(); dim.remove(); hint.remove(); if (sheet) sheet.style.display = ''; L.bubbleEl.style.display = ''; cardOn = false; draw(); }
      });
      dim.addEventListener('click', () => { if (tt > 0.5) closing = true; });
    };

    // ---------- 하단바 ----------
    const body = el('div');
    const big = (cls, kids, fn, extra = {}) => el('button', { class: 'btn big ' + cls, style: { width: '100%', marginTop: '8px', ...extra }, onclick: fn }, ...[].concat(kids));
    const reveal = () => { if (phase !== 'walk') return;
      { const halfW = (perRow - 1) / 2 * SP2 + 0.13, tanH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.aspect; Z2 = Math.min(ROW.c[2] - 0.9, ROW.c[2] - halfW / tanH); }   // 양 끝 사람 바깥쪽이 화면 끝에 닿게
      phase = 'view'; flash = 'once'; setTimeout(() => { flash = ''; }, 50); revealT = performance.now(); burst = revealT + 3200; sfx.play('twinkle'); L.say(t('ui.together.revealed', { n: N })); draw(); };
    const setFocus = f => {
      if (solo) toggleSolo();
      yaw = 0; vYaw = 0;   // 돌려 본 각도는 화면을 바꿀 때 처음으로
      focus = f; const p = people[f];
      if (p && p.gift && !p.giftObj){ try { const o = makeGiftAny(p.gift); o.scale.setScalar(0.12); g.add(o); p.giftObj = o; } catch (e) { p.gift = null; } }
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
          el('div', { class: 'tg-row' + (flash ? ' ' + flash : '') }, ...people.map((p, k) => el('button', { class: 'chip ' + (p.cardRead ? 'read' : 'unseen'), onclick: () => setFocus(k) }, p.face ? el('img', { class: 'tg-face', src: p.face, alt: '' }) : '', p.name, p.gift ? el('span', { style: { marginLeft: '4px', display: 'inline-flex' } }, pixIcon('gift', 12)) : ''))),
          big('primary' + (people.some(p => !p.cardRead) ? ' locked' : ''), t('ui.together.dome'), () => { const un = people.filter(p => !p.cardRead); if (un.length){ sfx.play('full'); toast(t('ui.together.unseen', { n: un.length })); flash = 'warn'; draw(); flash = ''; return; } together.people = people.map(p => ({ ex: p.ex, name: p.name, card: p.card, gift: p.gift, code: p.code, spec: p.spec })); together.to = toName; sfx.play('twinkle'); ctx.go('receive-g-2-dome'); }));   // 모두 본 뒤: 한 유리돔에
        return;
      }
      const p = people[focus];
      body.append(...[
        el('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'center' } },
          el('button', { class: 'btn', 'aria-label': 'prev', onclick: () => setFocus((focus - 1 + N) % N) }, pixIcon('left', 14)),
          el('b', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px' } }, p.face ? el('img', { class: 'tg-face', src: p.face, alt: '' }) : '', t('ui.together.bouquetOf', { 이름: p.name, i: focus + 1, n: N })),
          el('button', { class: 'btn', 'aria-label': 'next', onclick: () => setFocus((focus + 1) % N) }, pixIcon('right', 14))),
        // 선물(이 꽃다발에 딸림): 픽셀 그림 + 이름 + 선물코드 복사
        p.gift ? el('div', { class: 'tg-gift' }, el('span', { class: 'tg-gi' }, pixIcon('gift', 36)),
          el('div', { style: { flex: 1 } }, el('b', {}, (GIFT_EXAMPLES[p.gift] && GIFT_EXAMPLES[p.gift].name) || t('ui.together.gift')), el('small', {}, p.code)),
          el('button', { class: 'btn', onclick: async () => { await copyText(p.code); sfx.play('twinkle'); toast(t('ui.together.codeCopied')); } }, ...ic('copy', t('ui.together.copyCode')))) : null,
        big('primary', t('ui.together.openCard'), openCard),
        el('div', { class: 'row', style: { gap: '8px', marginTop: '8px' } },
          el('button', { class: 'btn big', style: { flex: 1 }, onclick: toggleSolo }, solo ? t('ui.together.withPeople') : t('ui.together.onlyBouquet')),
          el('button', { class: 'btn big', style: { flex: 1 }, onclick: () => setFocus(-1) }, t('ui.together.all')))].filter(Boolean));
    }
    const style = el('style', {}, `.tg-row{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:6px 0 2px}
.tg-row .chip{display:inline-flex;align-items:center}
.tg-face{width:20px;height:20px;image-rendering:pixelated;margin:0 4px 0 -4px;display:block}
.tg-row .chip.unseen{background:#fff;color:var(--ink);border-color:var(--ink)}
.tg-row .chip.read{background:var(--ink);color:#fff;border-color:var(--ink)}
.tg-row.once .chip.unseen{animation:tgblink .5s steps(1) 1}
.tg-row.warn .chip.unseen{animation:tgblink .36s steps(1) 4}
@keyframes tgblink{0%{background:var(--ink);color:#fff}50%{background:#fff;color:var(--ink)}}
.btn.locked{opacity:.55}
.tg-gift{display:flex;align-items:center;gap:10px;margin-top:8px;padding:6px 8px;border:2px solid var(--ink);border-radius:var(--r-s);background:#fff;box-shadow:0 2px 0 var(--ink)}
.tg-gift .tg-gi{flex:0 0 auto;display:grid;place-items:center;width:44px;height:44px;color:var(--ink)}
.tg-gift b{display:block}.tg-gift small{color:var(--muted);letter-spacing:.06em;font-variant-numeric:tabular-nums}`);
    document.head.append(style);
    L.addSheet([body], { tapCollapse: e => !(phase !== 'walk' && !solo && st.pick(e, people.map(p => p.c))) });   // 캐릭터를 누른 건 그 사람 보기(하단바는 그대로)   // 화면(3D)을 누르면 하단바가 내려가 전체화면, 다시 누르면 올라옴(다른 화면과 같은 규칙)
    draw();
    return () => { alive = false; offTapC(); off(); cv0.removeEventListener('pointerdown', pdown); cv0.removeEventListener('wheel', pwheel); removeEventListener('pointermove', pmove); removeEventListener('pointerup', pup); removeEventListener('pointercancel', pup); spark.dispose(); gspark.dispose(); bf.dispose(); style.remove(); L.dispose(); };
  },
};
