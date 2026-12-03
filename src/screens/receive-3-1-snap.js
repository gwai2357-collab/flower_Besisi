// R3-1 감사 스냅: 감사 스냅 v0(public/snap/index.html, 호스트 모드 ?host=1)의 사진 엔진을 쓰고, 화면은 본 앱이 꾸린다.
//  · 위에는 받은 진짜 꽃다발(+선물)이 크게 있고, 가운데에는 사진이 둥둥 떠 있다(살짝 돌아간 채로). 사진은 끌어서 돌려 볼 수 있다.
//  · 열자마자 네 칸이 모두 채워진 사진이 맨 위에 있고 라이브 재생을 한 번 한다.
//  · 하단바(캐릭터 꾸미기처럼): [사진 바꾸기] 6장 중에서 고르기·다시 찍기 / [꾸미기] 문구·배경·필터·프레임·스티커.
//  · 연인/친구는 받은 편지 정보를 따라가며, 스냅 화면에서는 고르는 옵션이 없다.
import * as THREE from 'three';
import { el, toast } from '../ui.js';
import { sfx } from '../sound.js';
import { t } from '../strings.js';
import { layout, chip, ic } from './_kit.js';
import { byId } from '../data/flowers.js';
import { PROMO_HANDLE } from '../data/promo.js';
import { state, setMode, update } from '../state.js';
import { DEFAULT_LOOK, bouquetObj, makeGiftAny } from '../scene3d/previews.js';
import { createSparkles } from '../scene3d/sparkle.js';
import { getData, decoFor } from './receive-kit.js';
import { sentSnap, keepUi, stillToItem } from './snap-keep.js';
import { startReply } from './reply-guard.js';
import { encodeData } from '../state.js';
import { serverOn, saveGift } from '../server/api.js';
import { copyText, copyLater } from '../ui.js';
import { giftRef } from './reply-guard.js';
import { savedWhere } from './saved-where.js';   // 저장 위치 안내
import { liveTilt } from '../live.js';

const b64 = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// 받은 다발 → 사진 엔진의 요약(진짜 꽃다발을 못 불러올 때의 대체용 그림에도 씀) { n, pal, kinds, wrap, seed }
export function snapBouquet(d){
  const flowers = d.items.filter(i => byId[i.flower]?.tab !== 'foliage');
  const pal = [...new Set(flowers.map(i => '#' + new THREE.Color().setHSL(i.hue / 360, 0.7, i.lightness / 100).getHexString()))].slice(0, 3);
  const kinds = [...new Set(d.items.map(i => ({ flower1: 'rose', flower2: 'filler', foliage: 'filler' })[byId[i.flower]?.tab] || 'rose'))];
  if (flowers.some(i => i.flower === 'daisy')) kinds.push('daisy');
  return { n: Math.min(12, Math.max(3, d.items.length)), pal: pal.length ? pal : ['#c0283a', '#e88aa0'], kinds, wrap: d.wrap === 'kraft' ? '#caa27a' : '#f3efe7', seed: (d.items[0]?.seed || 1) % 1000 };
}

const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);

// view = true: 답례 스냅을 받은 사람이 보는 화면(receive-3-2-snapview). 보낸 사람이 고른 컷·꾸미기 그대로 다시 찍어 보여 주고, 저장·포토월만
export function mountOneSnap(ctx, view = false){
    const sv = view ? sentSnap.one : null;   // 보낸 쪽이 마지막으로 만든 스냅(서버가 생기면 링크로 받아 옴). 없으면 무작위로
    const d = getData(ctx), st = ctx.stage, L = layout(ctx, view ? t('ui.oneSnapView.bubble', { 이름: (d.from && d.from.nick) || t('receive.someone') }) : t('ui.snap.txt01'));   // 받는 쪽: 보낸 사람 이름
    // ---------- 배경 ----------
    // 배경 꽃다발·선물은 없앴다: 사진이 주인공이고 위에는 반짝이만 떠 있다
    const g = new THREE.Group();
    st.show(g, { target: [0, 0.95, 0], camera: [0, 1.0, 3.0], sway: false, controls: false });
    // 내보내기 탭에서만 사진 옆에 나오는 받은 꽃다발과 선물(처음엔 숨김)
    const bqBox = new THREE.Group(); bqBox.visible = false; g.add(bqBox); let giftObj = null, built = false;
    const buildBq = () => {   // 내보내기 탭을 처음 열 때 한 번만 만든다(무거운 꽃다발)
      if (built) return; built = true;
      const bq = bouquetObj(d.items, d.wrap, decoFor(d)); { const bb = new THREE.Box3().setFromObject(bq); bq.position.y -= bb.min.y; } bqBox.add(bq); bqBox.position.set(0.3, -1.45, 0); bqBox.scale.setScalar(0.0001);
      if (d.gift){ giftObj = makeGiftAny(d.gift.kind || 'cake'); giftObj.position.set(0.12, 0.5, 0.9); giftObj.scale.setScalar(0.0001); giftObj.visible = false; g.add(giftObj); }
    };
    let exportOn = false, withBq = true, bqK = 0, bgI = 0;
    const BG6 = [[t('ui.snap.txt02'), '#bce1da'], [t('ui.snap.txt03'), '#ffffff'], [t('ui.snap.txt04'), '#1d1c20'], [t('ui.snap.txt05'), '#f1d0d9'], [t('ui.snap.txt06'), '#bcd3ec'], [t('ui.snap.txt07'), '#f6ecc0']];
    const setBg = i => { bgI = i; document.documentElement.style.setProperty('--bg', BG6[i][1]); st.refreshBackground(); st.setLogoColor(BG6[i][1] === '#ffffff' ? '#cfcfcf' : '#ffffff'); };   // 흰 배경에선 로고를 연한 회색으로   // exportOn: 내보내기 탭이 열려 있음 / withBq: 꽃다발·선물 함께 보이기 / bqK: 등장 정도(0~1)
    // 반짝이: 십자 도트
    const sparkle = createSparkles(st, out => { out.set((Math.random() - 0.5) * 2.2, 0.2 + Math.random() * 1.6, 0.5); }, { count: 6, size: [0.05, 0.14] });
    let shiftX = 0, sizeK = 1;   // 내보내기에서 꽃다발이 나오면 사진은 왼쪽으로 비켜 조금 작아진다
    const offBq = st.onFrame((dt, tm) => {
      sparkle.step(tm, true);
      const want = exportOn && withBq ? 1 : 0;
      if (built || want){   // 꽃다발·선물은 내보내기에서 쓸 때만 계산하고 그린다
        bqK += (want - bqK) * Math.min(1, dt * 7); if (bqK < 0.004 && !want) bqK = 0;
        const k = Math.max(0.0001, ease(bqK)); bqBox.visible = bqK > 0; if (giftObj) giftObj.visible = bqK > 0;
        if (bqK > 0){
          bqBox.scale.setScalar(3.5 * k); bqBox.position.y = -1.45 + Math.sin(tm * 1.2) * 0.05;   // 정면 고정, 제자리에서 조금씩 둥둥
          if (giftObj){ giftObj.scale.setScalar(0.34 * k); giftObj.position.y = 0.5 + Math.sin(tm * 1.6) * 0.04; }
        }
      }
      sizeK += ((want ? 0.78 : 1) - sizeK) * Math.min(1, dt * 7); shiftX += ((want ? -ctx.root.clientWidth * 0.19 : 0) - shiftX) * Math.min(1, dt * 7);
    });

    // ---------- 가운데: 사진 (iframe) ----------
    const real = sv ? sv.real : { items: d.items, wrap: d.wrap, deco: decoFor(d) };
    try { sessionStorage.setItem('besisi.snapReal', JSON.stringify(real)); } catch (e) { /* 저장 못 하면 대체 그림 */ }
    const init = sv ? sv.init : { a: d.from.look, b: state.character.look || DEFAULT_LOOK(), bq: snapBouquet(d), rel: d.letter?.relation === 'love' ? 'love' : 'friend', msg: '' };
    const frame = el('iframe', { src: `/snap/index.html?host=1&d=${b64(init)}`, title: 'snap', style: { width: '340px', height: '760px', border: 0, background: 'transparent', pointerEvents: 'none', display: 'block' } });
    frame.setAttribute('allowtransparency', 'true'); frame.setAttribute('scrolling', 'no');
    const back = el('div', { class: 'snap-back' });
    const sheenI = el('i'), sheen = el('div', { class: 'snap-sheen' }, sheenI);
    const photo = el('div', { class: 'snap-photo' }, frame, sheen, back);
    const wrap = el('div', { class: 'snap-wrap' }, photo);
    ctx.root.append(wrap);

    const S = { w: 236, h: 720, ui: null }, REST = -6 * Math.PI / 180;   // 거의 정면(살짝만 돌아가 있음)
    let ay = REST, vy = 0, ax = 0, vx = 0, drag = null, scale = 0.5, availH = 400, zoomK = 1, offX = 0, offY = 0;   // 확대는 핀치 한가운데를 기준으로(offX·offY: 확대하며 옮겨진 화면 위치)
    const ptrs = new Map(); let pinch0 = 0, zoom0 = 1;
    // 확대 배율을 바꾸되, 화면의 (mx,my) 지점이 제자리에 있도록 위치를 같이 옮긴다
    const zoomAt = (nk, mx, my) => { nk = Math.max(1, Math.min(3, nk)); const r = wrap.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, q = nk / zoomK;
      offX = (mx - cx) - ((mx - cx) - offX) * q; offY = (my - cy) - ((my - cy) - offY) * q; zoomK = nk; if (zoomK <= 1.001){ zoomK = 1; offX = offY = 0; } };
    const fit = () => {
      const r = ctx.root.getBoundingClientRect(), sh = ctx.root.querySelector('.sheet')?.offsetHeight || 0;
      availH = Math.max(160, r.height - sh - r.height * 0.05 - 8);   // 사진 아래쪽이 하단바 바로 위에 오게. 하단바가 늘어나면(스크롤) 사진도 줄고, 내려가면 커진다
      scale = Math.min(1.7, availH / S.h, (r.width - 16) / S.w) * 0.9;
      wrap.style.cssText = `position:absolute;left:0;right:0;top:${Math.round(r.height * 0.05)}px;height:${Math.round(availH)}px;display:flex;align-items:center;justify-content:center;z-index:1;perspective:1000px;pointer-events:none;`;
      photo.style.cssText = `position:relative;width:${S.w}px;height:${S.h}px;flex:0 0 auto;transform-style:preserve-3d;pointer-events:auto;touch-action:none;`;
      frame.style.width = S.w + 'px'; frame.style.height = S.h + 'px'; frame.style.cssText += 'backface-visibility:hidden;position:absolute;left:0;top:0;pointer-events:none;';
    };
    // 둥둥: 위아래로 살짝 떠 있고, 살짝 돌아간 채로 천천히 흔들림. 끌면 돌아가고, 놓으면 처음 자리로 천천히 돌아온다
    const off = st.onFrame((dt, tm) => {
      if (drag){ /* 끄는 동안은 손을 따라감 */ }
      else {
        const rest = REST + Math.sin(tm * 0.8) * 0.07 + liveTilt().x * 0.45,   /* 라이브 모드: 기울인 만큼 사진이 돌아감 */ tgt = rest + Math.PI * 2 * Math.round((ay - rest) / (Math.PI * 2));   // 가장 가까운 제자리(한 바퀴 돌았으면 그만큼 더해서)
        vy += ((tgt - ay) * 14 - vy * 3.2) * dt; ay += vy * dt; vx += ((Math.sin(tm * 0.6) * 0.05 - liveTilt().y * 0.3 - ax) * 14 - vx * 3.2) * dt; ax += vx * dt;   /* 라이브 모드: 앞뒤로 기울인 만큼 */
      }
      const bob = Math.sin(tm * 1.5) * 6;
      photo.style.transform = `translate(${offX + shiftX}px, ${offY + bob}px) scale(${scale * sizeK * zoomK}) rotateX(${ax}rad) rotateY(${ay}rad)`;
      sheenI.style.transform = `translateX(${-Math.sin(ay) * 20}%)`;   // 돌아가면 빛이 사진 위를 훑고 지나감(휜 인화지 느낌)
    });
    const down = e => { ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 2){ const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom0 = zoomK; drag = null; return; }
      drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }; vy = 0; photo.setPointerCapture(e.pointerId); };
    const move = e => { if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (ptrs.size === 2){ const [a, b] = [...ptrs.values()]; zoomAt(zoom0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(1, pinch0), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); return; }
      if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      if (zoomK > 1.02){ offX += dx; offY += dy; return; }   // 확대해 둔 동안 한 손가락은 사진을 옮겨 살펴본다
      ay += dx * 0.012; ax = Math.max(-0.5, Math.min(0.5, ax - dy * 0.006)); vy = dx * 0.012 * 30; };
    const up = e => { ptrs.delete(e.pointerId); if (!drag) return; const moved = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0); if (moved < 8 && performance.now() - drag.t < 350) cmd('replay'); drag = null; };
    photo.addEventListener('wheel', e => { e.preventDefault(); zoomAt(zoomK * (e.deltaY < 0 ? 1.1 : 1 / 1.1), e.clientX, e.clientY); }, { passive: false });
    photo.addEventListener('pointerdown', down); photo.addEventListener('pointermove', move); photo.addEventListener('pointerup', up); photo.addEventListener('pointercancel', up);

    // ---------- 사진 엔진과 주고받기 ----------
    const cmd = (name, o = {}) => frame.contentWindow && frame.contentWindow.postMessage({ type: 'snapCmd', name, ...o }, '*');
    let tab = 'pick';
    const opts = el('div', { class: 'charopts' });
    const msgIn = el('input', { class: 'field', maxlength: 20, placeholder: t('ui.snap.ph01'), style: { width: '100%' } });
    msgIn.addEventListener('input', () => cmd('msg', { v: msgIn.value }));
    const draw = () => {
      if (!S.ui){ opts.replaceChildren(el('p', { class: 'note' }, t('ui.snap.note01'))); return; }
      if (view){   // 받는 쪽: 고르기·꾸미기 없이 내보내기와 포토월만
        opts.replaceChildren(ku.el, el('p', { class: 'note', style: { margin: '0 0 8px', textAlign: 'center' } }, t('ui.groupSnapView.note')),   // 포토월에 붙이기가 맨 위(진한 버튼)
          el('div', { class: 'swrow', style: { marginBottom: '10px', justifyContent: 'center' } }, ...BG6.map(([n, c], i) => el('button', { class: 'sw' + (bgI === i ? ' on' : ''), style: { background: c }, 'aria-label': t('ui.snap.aria01') + n, onclick: () => { setBg(i); draw(); } }))),
          el('button', { class: 'btn big', style: { width: '100%' }, disabled: !!busy, onclick: saveFull }, busy === 'all' ? t('ui.snap.btn03') : t('ui.snap.btn04')),
          el('button', { class: 'btn big', style: { width: '100%', marginTop: '8px' }, disabled: !!busy, onclick: savePhotoOnly }, busy === 'photo' ? t('ui.snap.btn03') : t('ui.snap.btn05')));
        return;
      }
      const tabs = el('div', { class: 'seg tabs' }, ...[['pick', t('ui.snap.txt08')], ['deco', t('ui.snap.txt09')], ['export', t('ui.snap.txt10')]].map(([k, n]) =>
        el('button', { class: tab === k ? 'on' : '', onclick: () => { if (tab === k) return; tab = k; enterTab(k); draw(); L.resetCompact(); } }, n)));
      const kids = [tabs];
      if (tab === 'pick'){
        const ready = S.tiles.filter(x => x.url).length;
        kids.push(el('p', { class: 'note', style: { margin: '0 0 8px' } }, ready < S.tiles.length ? t('ui.snap.txt11', { p0: ready, p1: S.tiles.length }) : t('ui.snap.txt12', { p0: S.used, p1: S.need })));
        kids.push(el('div', { class: 'snap-tiles' }, ...S.tiles.map((x, i) => el('button', { class: 'snap-tile' + (x.on ? ' on' : ''), onclick: () => cmd('pick', { i }) },
          x.url ? el('img', { src: x.url, alt: '' }) : null, x.badge ? el('b', {}, x.badge) : null, x.span ? el('i', {}, t('ui.snap.txt13')) : null))));
        kids.push(el('div', { class: 'row', style: { marginTop: '10px' } },
          el('button', { class: 'btn', style: { flex: 1 }, onclick: () => cmd('replay') }, ...ic('play', t('ui.snap.btn01'))),
          el('button', { class: 'btn', style: { flex: 1 }, disabled: S.reshootLeft <= 0, onclick: () => cmd('reshoot') }, t('ui.snap.btn02', { p0: S.reshootLeft }))));
      } else if (tab === 'export'){
        // 답례에 담으러 왔으면: 이 사진을 답례 링크에 담고 보내기 화면으로 / 그냥 받은 사람이면: 스냅만 보내는 답례 링크 복사
        if (state.snapForReply) kids.push(el('button', { class: 'btn big primary', style: { width: '100%', marginBottom: '10px' }, onclick: () => { if (!sentSnap.one) return; update(s2 => { s2.replySnap = sentSnap.one; s2.snapForReply = false; }); toast(t('ui.replySnap.added')); ctx.go('send-4-share'); } }, t('ui.replySnap.add')));
        else if (!state.reply) kids.push(el('button', { class: 'btn big primary', style: { width: '100%', marginBottom: '10px' }, disabled: !!busy, onclick: snapOnlyLink }, busy === 'link' ? t('ui.snap.btn03') : t('ui.replySnap.linkOnly')));
        kids.push(el('p', { class: 'note', style: { margin: '0 0 8px' } }, t('ui.snap.note02', { p0: PROMO_HANDLE })));
        kids.push(el('div', { class: 'row', style: { marginBottom: '10px', alignItems: 'center', gap: '10px', flexWrap: 'wrap' } },
          chip(t('ui.snap.txt14'), { cls: withBq ? 'sel' : '', onclick: () => { withBq = !withBq; draw(); } }),
          el('div', { class: 'swrow', style: { marginTop: 0 } }, ...BG6.map(([n, c], i) => el('button', { class: 'sw' + (bgI === i ? ' on' : ''), style: { background: c }, 'aria-label': t('ui.snap.aria01') + n, onclick: () => { setBg(i); draw(); } })))));
        kids.push(el('button', { class: 'btn big primary', style: { width: '100%' }, disabled: !!busy, onclick: saveFull }, busy === 'all' ? t('ui.snap.btn03') : t('ui.snap.btn04')));
        kids.push(el('button', { class: 'btn big', style: { width: '100%', marginTop: '8px' }, disabled: !!busy, onclick: savePhotoOnly }, busy === 'photo' ? t('ui.snap.btn03') : t('ui.snap.btn05')));
        // 답례 링크를 아직 안 보냈다면, 스냅을 마친 뒤 이어서 한 송이 답례를 보낼 수 있다(이미 링크를 복사해 온 경우엔 나오지 않음)
        if (!state.replySent) kids.push(el('button', { class: 'btn big', style: { width: '100%', marginTop: '8px' }, onclick: () => startReply(ctx, d) }, t('receive.thanks.single')));
      } else {
        const sec = (label, node) => { kids.push(el('div', { class: 'lbl', style: { margin: '10px 0 4px' } }, label)); kids.push(node); };
        const setK = (k, v) => cmd('set', { k, v });
        sec(t('ui.snap.txt15'), el('div', { class: 'chips' }, ...[['strip', t('ui.snap.txt16')], ['single', t('ui.snap.txt17')]].map(([v, n]) => chip(n, { cls: (S.ui.style === v) ? 'sel' : '', onclick: () => setK('style', v) }))));
        sec(t('ui.snap.txt18'), msgIn);
        sec(t('ui.snap.txt19'), el('div', { class: 'swrow' }, ...S.opts.bg.map(([n, c], i) => el('button', { class: 'sw' + (S.ui.bg === i ? ' on' : ''), style: { background: c }, 'aria-label': n, onclick: () => setK('bg', i) }))));
        sec(t('ui.snap.txt20'), el('div', { class: 'chips' }, ...S.opts.filter.map((n, i) => chip(n, { cls: (S.ui.filter === i) ? 'sel' : '', onclick: () => setK('filter', i) }))));
        sec(t('ui.snap.txt21'), el('div', { class: 'chips' }, ...S.opts.ftype.map((n, i) => chip(n, { cls: (S.ui.ftype === i) ? 'sel' : '', onclick: () => setK('ftype', i) }))));
        sec(t('ui.snap.txt22'), el('div', { class: 'swrow' }, ...S.opts.frame.map(([n, c], i) => el('button', { class: 'sw' + (S.ui.frame === i ? ' on' : ''), style: { background: c }, 'aria-label': n, onclick: () => setK('frame', i) }))));
        sec(t('ui.snap.txt23'), el('div', { class: 'chips' }, ...[[true, t('ui.snap.txt24')], [false, t('ui.snap.txt25')]].map(([v, n]) => chip(n, { cls: (S.ui.sticker === v) ? 'sel' : '', onclick: () => setK('sticker', v) }))));
      }
      opts.replaceChildren(...kids);
    };
    const onMsg = e => {
      const m = e.data; if (!m || m.type !== 'snapState') return;
      const sizeChanged = m.w !== S.w || m.h !== S.h;
      Object.assign(S, { w: m.w || S.w, h: m.h || S.h, ui: m.ui, tiles: m.tiles, need: m.need, used: m.used, reshootLeft: m.reshootLeft, opts: m.opts });
      if (!view && m.poses && m.poses.length) sentSnap.one = { init, real, poses: m.poses, ui: { ...m.ui } };   // 보내는 쪽: 고른 컷·꾸미기를 기억(받는 쪽 화면·나중에 링크로)
      if (view && sv && !S.applied && frame.contentWindow && frame.contentWindow.__snap){   // 받는 쪽: 보낸 사람이 고른 포즈·꾸미기를 한 번 적용
        S.applied = true; const u = sv.ui || {};
        if (u.style) cmd('set', { k: 'style', v: u.style });
        try { if (sv.poses.length) frame.contentWindow.__snap.setPoses(sv.poses); } catch (e) { /* 그대로 */ }
        for (const k of ['bg', 'filter', 'ftype', 'frame', 'sticker']) if (k in u) cmd('set', { k, v: u[k] });
        cmd('msg', { v: u.msg || '' }); setTimeout(() => cmd('replay'), 300);
      }
      if (view && !S.autoKept){ S.autoKept = true; setTimeout(() => ku.auto(), 4500); }   // 회원: 라이브가 끝난 뒤 자동으로 포토월에
      if (document.activeElement !== msgIn){ msgIn.value = m.ui.msg || ''; }
      if (sizeChanged) fit();
      // 입력 중이면 하단바를 다시 그리지 않음(키보드·커서 유지)
      if (document.activeElement !== msgIn) draw();
    };
    addEventListener('message', onMsg);

    // ---------- 내보내기 ----------
    let busy = '', reqId = 0; const waits = new Map();
    const ask = (name, extra = {}) => new Promise(res => { const id = ++reqId; waits.set(id, res); cmd(name, { id, ...extra }); });
    const flash = () => { const f = el('div', { class: 'snap-flash' }); ctx.root.append(f); setTimeout(() => f.remove(), 600); };   // 사진 찍는 것처럼 순간 반짝
    const enterTab = k => {
      const was = exportOn; exportOn = k === 'export';
      if (exportOn && !was){ buildBq(); sfx.play('twinkle'); flash(); }   // 뾰로롱 + 반짝임, 그리고 사진 옆에 꽃다발·선물이 등장
    };
    const saveBlob = async (blob, name) => {
      const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 8000);
    };
    const nextFrames = n => new Promise(res => { const f = () => (--n <= 0 ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); });
    const loadImg = url => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
    // 9:16 화면에 장면(무대)과 사진을 얹는다. 무대는 높이를 꽉 채우고 양옆은 배경색으로 채움
    const compose = (g2, W, H, photo) => {
      const sw = st.canvas.width, sh = st.canvas.height, k = H / sh, dw = sw * k;
      g2.fillStyle = BG6[bgI][1]; g2.fillRect(0, 0, W, H); g2.imageSmoothingEnabled = false; g2.drawImage(st.canvas, (W - dw) / 2, 0, dw, H);
      const show = exportOn && withBq && bqK > 0.5;
      let ph = H * 0.72, pw = ph * photo.width / photo.height; const maxW = dw * (show ? 0.5 : 0.8); if (pw > maxW){ pw = maxW; ph = pw * photo.height / photo.width; }
      const cx = W / 2 + (show ? -dw * 0.19 : 0), cy = H / 2;
      g2.save(); g2.translate(cx, cy); g2.shadowColor = 'rgba(30,15,20,.45)'; g2.shadowBlur = W * 0.03; g2.shadowOffsetY = W * 0.012; g2.drawImage(photo, -pw / 2, -ph / 2, pw, ph); g2.restore();
      const fs = Math.round(H * 0.026); g2.font = `${fs}px DOSSaemmul, sans-serif`; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillStyle = '#fff'; g2.shadowColor = 'rgba(0,0,0,.5)'; g2.shadowBlur = fs * 0.3; g2.fillText(PROMO_HANDLE, W / 2, H - fs * 2);   // 홍보용 계정(자동)
      g2.shadowBlur = 0;
    };
    // 5초 영상: draw(g2, W, H, 사진 캔버스) 가 매 프레임 그린다
    const recordVideo = async (W, H, draw2, name) => {
      if (!window.MediaRecorder){ toast(t('ui.snap.toast01')); return; }
      const types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'], mime = types.find(x => MediaRecorder.isTypeSupported(x)) || '';
      W -= W % 2; H -= H % 2; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g2 = cv.getContext('2d');
      const rec = new MediaRecorder(cv.captureStream(30), mime ? { mimeType: mime, videoBitsPerSecond: 4000000 } : {}), chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      const fw = frame.contentWindow, stopped = new Promise(r => { rec.onstop = r; }); await fw.__snap.recStart();
      rec.start(200); const t0 = performance.now();
      await new Promise(res => { const loop = () => { const ph = fw.__snapLatest; if (ph) draw2(g2, W, H, ph); if (performance.now() - t0 < 5000) requestAnimationFrame(loop); else res(); }; loop(); });
      rec.stop(); fw.__snap.recStop(); await stopped;
      const blob = new Blob(chunks, { type: mime || 'video/webm' }); await saveBlob(blob, `${name}.${(mime || 'webm').includes('mp4') ? 'mp4' : 'webm'}`);
    };
    // 전체 내보내기: 9:16 사진(최종 결과물) 한 장 + 5초 영상. 로고는 오른쪽으로 조금 옮겨서 찍는다
    const saveFull = async () => {
      if (busy) return; busy = 'all'; draw();
      const sh = ctx.root.querySelector('.sheet'), prevInset = sh ? Math.max(0, sh.offsetHeight - 24) : 0, lg = document.querySelector('.logo'), lgPrev = lg ? lg.style.transform : '';
      try {
        if (lg) lg.style.transform = 'translateX(26px)';
        st.setInset(0); await nextFrames(4);   // 하단바에 가리지 않은 전체 화면 장면
        const still = await ask('still'), img = await loadImg(still.url);
        const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1920; compose(cv.getContext('2d'), 1080, 1920, img);
        await saveBlob(await new Promise(r => cv.toBlob(r, 'image/png')), t('ui.snap.txt26'));
        toast(t('ui.snap.toast02'));
        await recordVideo(720, 1280, compose, t('ui.snap.txt27')); toast(t('ui.snap.toast03')); savedWhere('both');
      } catch (e) { console.error(e); toast(t('ui.snap.toast04')); }
      if (lg) lg.style.transform = lgPrev; st.setInset(prevInset);
      busy = ''; draw();
    };
    // 스냅 사진만 저장: 최종 결과물 PNG + 사진이 움직이는 5초 영상
    const savePhotoOnly = async () => {
      if (busy) return; busy = 'photo'; draw();
      try {
        const still = await ask('still'), img = await loadImg(still.url), cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; cv.getContext('2d').drawImage(img, 0, 0);
        await saveBlob(await new Promise(r => cv.toBlob(r, 'image/png')), t('ui.snap.txt28'));
        toast(t('ui.snap.toast02'));
        await recordVideo(img.width, img.height, (g2, W, H, ph) => { g2.drawImage(ph, 0, 0, W, H); }, t('ui.snap.txt29')); toast(t('ui.snap.toast03')); savedWhere('both');
      } catch (e) { console.error(e); toast(t('ui.snap.toast05')); }
      busy = ''; draw();
    };
    // 스냅만 보내는 답례: 이 사진(포즈·꾸미기)을 담은 링크. 서버가 있으면 짧은 링크 + 미리보기는 이 사진
    const snapOnlyLink = async () => {
      if (busy || !sentSnap.one) return; busy = 'link'; draw();
      let done; const later = new Promise(r => { done = r; }), copied = copyLater(later);   // 누른 순간 클립보드를 잡아 둠
      try {
        const code = encodeData({ v: 2, lv: 2, snapOnly: true, reply: 'one', re: giftRef(d), from: { nick: state.character.nickname, look: state.character.look }, snap: sentSnap.one });
        let url = `${location.origin}/#r=${code}`;
        if (serverOn){ try { const r = await ask('still'), blob = await (await fetch(r.url)).blob(), id = await saveGift(code, 'reply', blob); url = `${location.origin}/g/${id}`; } catch (e) { /* 긴 링크로 */ } }
        done(url); toast(t(await copied ? 'common.copied' : 'send.share.copyFail'));
      } catch (e) { done(''); toast(t('ui.snap.toast05')); }
      busy = ''; draw();
    };
    const onMsg2 = e => {
      const m = e.data; if (!m) return;
      if (m.type === 'snapStill'){ const r = waits.get(m.id); if (r){ waits.delete(m.id); r(m); } }
    };
    addEventListener('message', onMsg2);

    const keepId = '1-' + Math.abs([...JSON.stringify(sv ? [sv.poses, sv.ui && sv.ui.msg, sv.init && sv.init.rel] : 'demo')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)).toString(36);
    const ku = view ? keepUi(ctx, async () => { const r = await ask('still'); return r && r.url ? stillToItem(r.url, 'one', keepId) : null; }, keepId) : null;
    const hint = el('div', { class: 'snap-hint' }, t('ui.snap.txt30'));
    L.float(hint); hint.dataset.gap = 4;
    const sheet = L.addSheet([opts]);   // 스크롤하면 하단바가 늘어남·화면(꽃다발)을 누르면 내려가 전체화면 등 규칙은 다른 꾸미기 화면과 같다
    draw();
    const ro = new ResizeObserver(fit); ro.observe(sheet); fit();
    return () => { if (bgI) setBg(0); removeEventListener('message', onMsg); removeEventListener('message', onMsg2); off(); offBq(); sparkle.dispose(); ro.disconnect(); wrap.remove(); try { sessionStorage.removeItem('besisi.snapReal'); } catch (e) { /* 무시 */ } L.dispose(); };
}

export default {
  id: 'receive-3-1-snap', flow: 'receive', title: t('ui.snap.title01'),
  mount: ctx => mountOneSnap(ctx, false),
};
