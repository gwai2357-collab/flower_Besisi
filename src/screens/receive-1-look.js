// R1 바라보기: 캐릭터는 옆으로 쏙 빠지고, 다발(카드 꽂힘) 옆에 소포가 처음부터 놓여 있다. 한 장면 안에서 모두 이어진다(새 창 없음).
//  · 카드를 누르면: 다발을 배경으로 주변이 조금 어두워지고(BGM 20%) 카드가 그대로 펼쳐진다. 하단바 없이 카드 아래에 보이스메모 ▶. 카드 밖을 누르면 닫힌다.
//  · 소포를 누르면(카드를 읽은 뒤): 카메라가 소포를 향해 다가간다. 한 번 더 누르면 띠가 뜯기고 선물이 튀어나온다.
//  카드를 열기 전에 소포를 누르면 안내만 나온다.
import { sfx } from '../sound.js';
import * as THREE from 'three';
import { el, copyText, toast } from '../ui.js';
import { t } from '../strings.js';
import { layout } from './_kit.js';
import { bouquetObj, charObj, parcelObj, makeGiftAny } from '../scene3d/previews.js';
import { makeLetter, CW, CH } from '../scene3d/letter.js';
import { GIFTS } from '../data/gifts.js';
import { state, DEFAULT_LETTER } from '../state.js';
import { getData, senderName, rx, decoFor, cardPaper } from './receive-kit.js';

const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
const bounce = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3) * Math.cos(x * 9);   // 튀어나온 뒤 살짝 출렁

// 네 갈래 별(반짝이)
const starTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const c = cv.getContext('2d'); c.fillStyle = '#fff';
  c.beginPath(); c.moveTo(16, 0); c.lineTo(19, 13); c.lineTo(32, 16); c.lineTo(19, 19); c.lineTo(16, 32); c.lineTo(13, 19); c.lineTo(0, 16); c.lineTo(13, 13); c.closePath(); c.fill();
  const tx = new THREE.CanvasTexture(cv); tx.magFilter = THREE.NearestFilter; return tx; })();

export default {
  id: 'receive-1-look', flow: 'receive', title: '바라보기',
  mount(ctx){
    const d = getData(ctx), st = ctx.stage, name = senderName(d), hasGift = !!d.gift, g = d.gift;
    const L = layout(ctx, hasGift ? t('receive.look') : t('receive.lookNoGift'));
    const scene = new THREE.Group(), bq = bouquetObj(d.items, d.wrap, decoFor(d)); scene.add(bq);
    { const bb = new THREE.Box3().setFromObject(bq); bq.position.y += 0.06 - bb.min.y; }   // 꽃 생성기처럼 다발은 땅에서 조금(0.06) 떠 있고, 해 방향의 진짜 그림자가 땅에 진다
    // 소포는 꽃다발 바로 옆(앞 오른쪽)에 가까이
    const PS = 0.22, K = PS / 0.42;   // K: 소포 확대 장면의 비율(예전 소포 화면은 0.42)
    let parcel = null, gift = null, stars = null;
    if (hasGift){
      parcel = parcelObj(PS); parcel.position.set(0.27, 0.0, 0.3); parcel.rotation.set(0, -0.5, 0); scene.add(parcel);
      gift = makeGiftAny(g.kind || 'cake'); gift.scale.setScalar(0.0001); gift.position.set(parcel.position.x, 0.4 * K, parcel.position.z); scene.add(gift);
      // 소포 주위 반짝이: 열기 전까지
      stars = new THREE.Group(); stars.position.copy(parcel.position); stars.position.y = 0.1; scene.add(stars);
      for (let i = 0; i < 7; i++){
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.07), new THREE.MeshBasicMaterial({ map: starTex, color: i % 2 ? '#fff6c4' : '#ffffff', transparent: true, depthWrite: false, depthTest: false }));
        const a = i / 7 * Math.PI * 2 + Math.random(), rr = 0.15 + Math.random() * 0.1; m.position.set(Math.cos(a) * rr, Math.random() * 0.2, Math.sin(a) * rr);
        m.userData = { ph: Math.random() * 6.28, sp: 2 + Math.random() * 2, base: 0.6 + Math.random() * 0.6 }; m.renderOrder = 9; stars.add(m);
      }
    }
    // 캐릭터가 왼쪽으로 빠지는 연출 (처음 들어올 때만)
    let ch = null;
    if (!rx.cardRead){
      // 꽃다발은 장면에 놓였으니 캐릭터는 꽃 없이 손을 흔들며 인사하고 나간다
      ch = charObj({ ...d.from.look, pose: 4, hold: 0 }, null); ch.userData.F.visible = false; ch.position.set(-0.1, 0, 0.9); ch.scale.setScalar(1.0); scene.add(ch);
      const t0 = performance.now(); const off0 = st.onFrame(() => { const e = (performance.now() - t0) / 1000, k = Math.max(0, Math.min(1, (e - 1.0) / 1.6)); ch.position.x = -0.1 - 2.2 * k * k; if (k >= 1){ scene.remove(ch); off0(); } });   // 1초 동안 인사, 이어서 왼쪽으로 퇴장
    }
    const HOME = { target: [0.1, 0.46, 0], camera: [0.15, 0.82, 2.15] };
    st.show(scene, { ...HOME, sway: false, minDistance: 0.5 }); st.setGroundShadow(true);
    scene.userData = { noteMesh: bq.userData.noteMesh, tagPivot: bq.userData.tagPivot };   // 카드가 살짝 움직여 눌러 보라고 알려 줌

    // ---------- 카메라 이동(소포로 다가가기 / 돌아오기) ----------
    let camJob = null;
    const flyTo = (tg, cam, ms, done) => {
      const t0 = performance.now(), p0 = st.camera.position.clone(), c0 = st.controls.target.clone(), p1 = new THREE.Vector3(...cam), c1 = new THREE.Vector3(...tg);
      st.controls.enabled = false;
      camJob = () => { const k = ease((performance.now() - t0) / ms); st.camera.position.lerpVectors(p0, p1, k); st.controls.target.lerpVectors(c0, c1, k); if (k >= 1){ camJob = null; st.controls.enabled = true; done && done(); } };
    };
    const offCam = st.onFrame(() => camJob && camJob());

    // ---------- 카드: 꽃다발에 꽂힌 그 카드가 실제처럼 날아와 펼쳐진다(꽃 생성기의 편지 펼치기와 같은 방식) ----------
    //  꽃다발 속 카드의 자리·방향·크기에서 출발 → 화면 가운데로 날아오며 한 바퀴 돌고 → 표지가 위로 넘어가며 펼쳐짐. 닫으면 거꾸로 되돌아가 제자리에 꽂힌다. 편지는 늘 맨 앞에 그린다.
    let cardOn = false, cardClose = null;
    const openCard = () => {
      const note = bq.userData.noteMesh; if (cardOn || !note) return; cardOn = true; sfx.play('cardOpen'); dispatchEvent(new CustomEvent('cardfocus', { detail: { on: true } }));   // 카드를 펼친 동안 BGM 20%
      const lt = d.letter || {}, paper = cardPaper(d);
      const letter = makeLetter({ text: lt.text || DEFAULT_LETTER, paper, drawing: null, to: (lt.to || '').trim(), res: 2 });
      if (state.letter.drawing){ const im = new Image(); im.onload = () => letter.setPaper({ text: lt.text || DEFAULT_LETTER, paper, drawing: im }); im.src = state.letter.drawing; }   // 그림 편지는 같은 기기에서만 보임
      const g = letter.group; letter.open(0); let rk = 1000;
      g.traverse(o => { if (o.isMesh){ Object.assign(o.material, { depthTest: false, depthWrite: false, transparent: true }); o.renderOrder = rk++; } });   // 꽃에 가려지지 않게 항상 맨 앞
      // 출발점 = 꽃다발 속 카드(월드 좌표). 크기는 카드 가로 / 편지 가로
      note.updateWorldMatrix(true, false);
      const p0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), ws = new THREE.Vector3(); note.getWorldPosition(p0); note.getWorldQuaternion(q0); note.getWorldScale(ws);
      note.geometry.computeBoundingBox(); const bs = note.geometry.boundingBox.getSize(new THREE.Vector3());
      const s0 = Math.max(0.2, (bs.x * ws.x) / CW);
      g.position.copy(p0); g.quaternion.copy(q0); g.scale.setScalar(s0); st.scene.add(g);
      note.visible = false;
      const sheet = ctx.root.querySelector('.sheet'); if (sheet) sheet.style.display = 'none';
      L.bubbleEl.style.display = 'none';
      const prevH = st.ps1.height; st.setPS1({ height: Math.max(prevH, 820) });   // 글씨가 또렷하게
      st.controls.enabled = false;
      const dim = el('div', { class: 'rx-dim' }), hint = el('div', { class: 'rx-hint' }, '카드 밖을 누르면 닫혀요');
      const voice = el('button', { class: 'btn big rx-voice', onclick: e => { e.stopPropagation(); toast(t('receive.card.voiceSoon')); } }, '▶ ' + t('receive.card.voice') + '  0:14');
      voice.style.opacity = 0; voice.style.pointerEvents = 'none'; ctx.root.append(dim, hint, voice); requestAnimationFrame(() => dim.classList.add('on'));
      // 뒤를 어둡게: 편지 바로 뒤(꽃다발 앞)에 어두운 판을 둔다 → 편지는 어두워지지 않는다(화면 위에 덮는 방식이면 편지까지 어두워짐)
      const DIM = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#2b1d22', transparent: true, opacity: 0, depthTest: false, depthWrite: false })); DIM.renderOrder = 998; st.scene.add(DIM);
      let tt = 0, closing = false; const dir = new THREE.Vector3(), up = new THREE.Vector3(), pos = new THREE.Vector3(), tq = new THREE.Quaternion();
      const offF = st.onFrame(dt => {
        tt = closing ? Math.max(0, tt - dt / 0.9) : Math.min(1, tt + dt / 1.4);
        const fly = ease(tt / 0.6), open = ease((tt - 0.45) / 0.55), cam = st.camera;
        // 화면 가운데 목표(펼친 카드 전체가 가운데에 오도록): 카메라 앞 D, 카드 높이는 화면의 62%
        const D = 0.6, visH = 2 * D * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), visW = visH * cam.aspect, S = Math.min(0.62 * visH / (2 * CH), 0.86 * visW / CW);
        dir.set(0, 0, -1).applyQuaternion(cam.quaternion); up.set(0, 1, 0).applyQuaternion(cam.quaternion);
        pos.copy(cam.position).addScaledVector(dir, D).addScaledVector(up, -S * CH / 2); tq.copy(cam.quaternion);
        g.position.lerpVectors(p0, pos, fly); g.quaternion.copy(q0).slerp(tq, fly); g.rotateY(Math.PI * 2 * (1 - fly));   // 날아오면서 한 바퀴
        g.scale.setScalar(s0 + (S - s0) * fly);
        voice.style.opacity = open >= 1 ? 1 : 0; voice.style.pointerEvents = open >= 1 && !closing ? 'auto' : 'none';   // 편지지가 다 펼쳐지면 그 안쪽 아래에 보이스메모
        letter.open(open);   // 표지가 위로 넘어가며 펼쳐짐
        DIM.position.copy(cam.position).addScaledVector(dir, 0.9); DIM.quaternion.copy(cam.quaternion); DIM.scale.set(10, 10, 1); DIM.material.opacity = 0.4 * fly;
        if (closing && tt <= 0) finish();
      });
      const finish = () => {
        offF(); st.scene.remove(g); st.scene.remove(DIM); DIM.geometry.dispose(); DIM.material.dispose(); letter.dispose(); note.visible = true; dim.remove(); hint.remove(); voice.remove();
        st.setPS1({ height: prevH }); st.controls.enabled = true;
        if (sheet) sheet.style.display = ''; L.bubbleEl.style.display = ''; cardOn = false; cardClose = null;
        rx.cardRead = true; showKeepIfReady();
      };
      const close = () => { if (closing || !cardOn) return; closing = true; sfx.play('cardOpen'); dim.classList.remove('on'); dispatchEvent(new CustomEvent('cardfocus', { detail: { on: false } })); };
      dim.onclick = close; cardClose = () => { if (cardOn){ closing = true; tt = 0; dispatchEvent(new CustomEvent('cardfocus', { detail: { on: false } })); finish(); } };
    };

    // ---------- 소포: 다가가기 → 뜯기 → 선물 ----------
    let phase = rx.giftOpened ? 'done' : 'closed', pt0 = 0, zoomed = false;
    const PZ = hasGift ? parcel.position : null;
    const goParcel = done => flyTo([PZ.x, 0.2, PZ.z], [PZ.x + 0.05, 0.5, PZ.z + 1.4], 1000, done);
    const backBtn = el('button', { class: 'btn rx-back', style: { display: 'none' }, onclick: () => zoomOut() }, '꽃다발 다시 보기');
    ctx.root.append(backBtn);
    const zoomIn = () => { zoomed = true; sfx.play('parcelZoom'); L.say(t('receive.parcel.tap')); L.removeSheet(); backBtn.style.display = ''; goParcel(); };
    const zoomOut = () => { zoomed = false; backBtn.style.display = 'none'; L.say(t('receive.look')); flyTo(HOME.target, HOME.camera, 900, showKeepIfReady); };
    const showGiftSheet = () => {
      const gname = GIFTS.find(x => x.id === g.kind)?.name || '선물', code = g.code || 'GF4K-82QT-7735-NX09';
      L.say(t('receive.parcel.sent', { 이름: name })); backBtn.style.display = 'none';
      L.removeSheet();
      L.addSheet([
        g.ask ? el('p', { style: { margin: '0 0 8px' } }, `“${g.ask}”`) : null,
        el('div', { class: 'row' }, el('b', {}, gname), el('span', { class: 'spacer' }), el('span', { class: 'count' }, code),
          el('button', { class: 'btn', onclick: async () => { await copyText(code); toast(t('common.copied')); } }, t('receive.parcel.copy'))),
        el('button', { class: 'btn', style: { width: '100%', marginTop: '8px' }, onclick: () => toast(t('receive.parcel.boxSoon')) }, t('receive.parcel.box')),
        el('p', { class: 'note' }, '• ' + t('receive.parcel.note1')), el('p', { class: 'note', style: { marginTop: '2px' } }, '• ' + t('receive.parcel.note2')),
        el('button', { class: 'btn big primary', style: { width: '100%', marginTop: '10px' }, onclick: () => ctx.go('receive-2-dome') }, t('receive.keep'))], { grab: false });
    };
    function showKeepIfReady(){
      if (rx.cardRead && (!hasGift || rx.giftOpened) && !zoomed && !ctx.root.querySelector('.sheet'))
        L.addSheet([el('button', { class: 'btn big primary', style: { width: '100%' }, onclick: () => ctx.go('receive-2-dome') }, t('receive.keep'))], { grab: false });
    }
    if (hasGift && rx.giftOpened){ parcel.userData.setFlaps(2.2); gift.scale.setScalar(0.4 * K); gift.position.y = 0.55 * K; if (stars) stars.visible = false; }

    const off = st.onTap(e => {
      if (cardOn || camJob) return;
      if (bq.userData.noteMesh && st.pick(e, [bq.userData.noteMesh])){ if (!zoomed) openCard(); return; }
      if (!parcel || !st.pick(e, [parcel, gift])) return;
      if (!rx.cardRead){ sfx.play('blocked'); return L.say(t('receive.cardFirst', { 이름: name })); }
      if (!zoomed){
        if (phase === 'closed') zoomIn();
        else { zoomed = true; L.removeSheet(); goParcel(showGiftSheet); }   // 이미 연 선물: 다시 다가가서 선물 안내
        return;
      }
      if (phase === 'closed'){ phase = 'peel'; pt0 = performance.now(); L.say(''); rx.giftOpened = true; sfx.play('tear'); if (stars) stars.visible = false; backBtn.style.display = 'none'; }
    });
    const off2 = st.onFrame((dt, tm) => {
      if (stars && stars.visible) stars.children.forEach(m => { const k = Math.max(0, Math.sin(tm * m.userData.sp + m.userData.ph)); m.scale.setScalar(0.1 + k * m.userData.base); m.material.opacity = k; m.quaternion.copy(st.camera.quaternion); });
      const e = (performance.now() - pt0) / 1000;
      if (phase === 'peel'){ parcel.userData.setFlaps(Math.min(2.15, ease(e / 1.5) * 2.15)); if (e > 1.5){ phase = 'pop'; pt0 = performance.now(); sfx.play('giftPop'); } }
      else if (phase === 'pop'){ const k = e / 0.9; gift.scale.setScalar(0.0001 + 0.4 * K * bounce(k)); gift.position.y = (0.35 + 0.35 * Math.sin(Math.min(1, k) * Math.PI) * (1 - Math.min(1, k) * 0.3)) * K; gift.rotation.y += 0.04; if (k >= 1){ phase = 'done'; showGiftSheet(); } }
      else if (phase === 'done' && gift) gift.rotation.y += 0.01;
    });
    showKeepIfReady();
    return () => { st.setGroundShadow(false); if (cardOn && cardClose) cardClose(); off(); off2(); offCam(); backBtn.remove(); L.dispose(); st.controls.enabled = true; };
  },
};
