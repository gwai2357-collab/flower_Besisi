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
import { makeLetter, CH } from '../scene3d/letter.js';
import { GIFTS } from '../data/gifts.js';
import { state, DEFAULT_LETTER } from '../state.js';
import { setBgmLevel } from '../bgm.js';
import { getData, senderName, rx } from './receive-kit.js';

const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
const bounce = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3) * Math.cos(x * 9);   // 튀어나온 뒤 살짝 출렁

// 땅에 드리우는 부드러운 그림자(검은 원이 가장자리로 갈수록 흐려짐)
function shadowObj(r){
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
  const gr = c.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(40,25,30,.5)'); gr.addColorStop(0.55, 'rgba(40,25,30,.28)'); gr.addColorStop(1, 'rgba(40,25,30,0)');
  c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.004; m.renderOrder = -1; return m;
}
// 네 갈래 별(반짝이)
const starTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const c = cv.getContext('2d'); c.fillStyle = '#fff';
  c.beginPath(); c.moveTo(16, 0); c.lineTo(19, 13); c.lineTo(32, 16); c.lineTo(19, 19); c.lineTo(16, 32); c.lineTo(13, 19); c.lineTo(0, 16); c.lineTo(13, 13); c.closePath(); c.fill();
  const tx = new THREE.CanvasTexture(cv); tx.magFilter = THREE.NearestFilter; return tx; })();

export default {
  id: 'receive-1-look', flow: 'receive', title: '바라보기',
  mount(ctx){
    const d = getData(ctx), st = ctx.stage, name = senderName(d), hasGift = !!d.gift, g = d.gift;
    const L = layout(ctx, hasGift ? t('receive.look') : t('receive.lookNoGift'));
    const scene = new THREE.Group(), bq = bouquetObj(d.items, d.wrap, d.deco); scene.add(bq);
    { const bb = new THREE.Box3().setFromObject(bq); bq.position.y -= bb.min.y; }   // 다발 맨 아래가 땅(소포와 같은 높이)에 닿게
    scene.add(shadowObj(0.42));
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
      ch = charObj({ ...d.from.look, pose: 1 }, { items: d.items, wrap: d.wrap, deco: d.deco, single: d.mode === 'single' }); ch.position.set(-0.1, 0, 0.9); ch.scale.setScalar(1.0); scene.add(ch);
      const t0 = performance.now(); const off0 = st.onFrame(() => { const k = Math.min(1, (performance.now() - t0) / 1600); ch.position.x = -0.1 - 2.2 * k * k; if (k >= 1){ scene.remove(ch); off0(); } });
    }
    const HOME = { target: [0.1, 0.46, 0], camera: [0.15, 0.82, 2.15] };
    st.show(scene, { ...HOME, sway: false, minDistance: 0.5 });
    scene.userData = { noteMesh: bq.userData.noteMesh, tagPivot: bq.userData.tagPivot };   // 카드가 살짝 움직여 눌러 보라고 알려 줌

    // ---------- 카메라 이동(소포로 다가가기 / 돌아오기) ----------
    let camJob = null;
    const flyTo = (tg, cam, ms, done) => {
      const t0 = performance.now(), p0 = st.camera.position.clone(), c0 = st.controls.target.clone(), p1 = new THREE.Vector3(...cam), c1 = new THREE.Vector3(...tg);
      st.controls.enabled = false;
      camJob = () => { const k = ease((performance.now() - t0) / ms); st.camera.position.lerpVectors(p0, p1, k); st.controls.target.lerpVectors(c0, c1, k); if (k >= 1){ camJob = null; st.controls.enabled = true; done && done(); } };
    };
    const offCam = st.onFrame(() => camJob && camJob());

    // ---------- 카드: 다발을 배경으로 펼쳐짐 ----------
    let cardOn = false, cardClose = null;
    const openCard = () => {
      if (cardOn) return; cardOn = true; sfx.play('cardOpen'); setBgmLevel(0.2, false, 0.6);
      const lt = d.letter || {}, paper = lt.paper || 'hsl(340 70% 93%)';
      const letter = makeLetter({ text: lt.text || DEFAULT_LETTER, paper, drawing: null, to: (lt.to || '').trim(), res: 2 });
      if (state.letter.drawing){ const im = new Image(); im.onload = () => letter.setPaper({ text: lt.text || DEFAULT_LETTER, paper, drawing: im }); im.src = state.letter.drawing; }   // 그림 편지는 같은 기기에서만 보임
      letter.group.position.y = -CH / 2;
      const cg = new THREE.Group(); cg.add(letter.group); letter.open(0); st.scene.add(cg);
      const sheet = ctx.root.querySelector('.sheet'); if (sheet) sheet.style.display = 'none';
      L.bubbleEl.style.display = 'none';
      const prevH = st.ps1.height; st.setPS1({ height: Math.max(prevH, 820) });   // 글씨가 또렷하게
      st.controls.enabled = false;
      const dim = el('div', { class: 'rx-dim' }), hint = el('div', { class: 'rx-hint' }, '카드 밖을 누르면 닫혀요');
      const voice = el('button', { class: 'btn big rx-voice', onclick: e => { e.stopPropagation(); toast(t('receive.card.voiceSoon')); } }, '▶ ' + t('receive.card.voice') + '  0:14');
      ctx.root.append(dim, hint, voice); requestAnimationFrame(() => dim.classList.add('on'));
      const t0 = performance.now(), D = 0.52, v = new THREE.Vector3();
      const offF = st.onFrame(() => {
        const e = (performance.now() - t0) / 1000, fly = ease(e / 0.8), open = ease((e - 0.5) / 0.8);
        st.camera.getWorldDirection(v); cg.position.copy(st.camera.position).addScaledVector(v, D); cg.quaternion.copy(st.camera.quaternion);
        cg.scale.setScalar((0.5 + 0.5 * fly) * 1.4); cg.rotateY(Math.PI * 2 * (1 - fly)); cg.translateY(-0.02 * (1 - fly));
        letter.open(open);
      });
      const close = () => {
        if (!cardOn) return; cardOn = false; cardClose = null; offF(); dim.classList.remove('on'); setTimeout(() => { dim.remove(); hint.remove(); voice.remove(); }, 250);
        st.scene.remove(cg); letter.dispose(); st.setPS1({ height: prevH }); st.controls.enabled = true;
        if (sheet) sheet.style.display = ''; L.bubbleEl.style.display = ''; setBgmLevel(0.2, false, 0.6);
        rx.cardRead = true; showKeepIfReady();
      };
      dim.onclick = close; cardClose = close;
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
    return () => { if (cardOn && cardClose) cardClose(); off(); off2(); offCam(); backBtn.remove(); L.dispose(); st.controls.enabled = true; };
  },
};
