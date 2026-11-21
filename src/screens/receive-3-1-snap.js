// R3-1 감사 스냅: 감사 스냅 v0(public/snap/index.html, 호스트 모드 ?host=1)의 사진 엔진을 쓰고, 화면은 본 앱이 꾸린다.
//  · 위에는 받은 진짜 꽃다발(+선물)이 크게 있고, 가운데에는 사진이 둥둥 떠 있다(살짝 돌아간 채로). 사진은 끌어서 돌려 볼 수 있다.
//  · 열자마자 네 칸이 모두 채워진 사진이 맨 위에 있고 라이브 재생을 한 번 한다.
//  · 하단바(캐릭터 꾸미기처럼): [사진 바꾸기] 6장 중에서 고르기·다시 찍기 / [꾸미기] 문구·배경·필터·프레임·스티커.
//  · 연인/친구는 받은 편지 정보를 따라가며, 스냅 화면에서는 고르는 옵션이 없다.
import * as THREE from 'three';
import { el } from '../ui.js';
import { t } from '../strings.js';
import { layout, chip } from './_kit.js';
import { bouquetObj, makeGiftAny } from '../scene3d/previews.js';
import { byId } from '../data/flowers.js';
import { state } from '../state.js';
import { DEFAULT_LOOK } from '../scene3d/previews.js';
import { createSparkles } from '../scene3d/sparkle.js';
import { getData, decoFor } from './receive-kit.js';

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

export default {
  id: 'receive-3-1-snap', flow: 'receive', title: '감사 스냅',
  mount(ctx){
    const d = getData(ctx), st = ctx.stage, L = layout(ctx, '');
    // ---------- 위: 받은 꽃다발(크게) + 선물 ----------
    const g = new THREE.Group(), bq = bouquetObj(d.items, d.wrap, decoFor(d)); const bb = new THREE.Box3().setFromObject(bq); bq.position.y -= bb.min.y; bq.scale.setScalar(1.9); g.add(bq);   // 사진 뒤 배경: 훨씬 크게(일부만 보임)
    let gift = null;
    if (d.gift){ gift = makeGiftAny(d.gift.kind || 'cake'); gift.scale.setScalar(0.45); gift.position.set(0.7, 0.35, 0.3); g.add(gift); }
    // 꽃다발이 화면 위쪽에 오도록 보는 점을 아래로 둔다
    st.show(g, { target: [0.05, 0.95, 0], camera: [0.1, 1.15, 3.0], sway: false, controls: false });
    // 반짝이: 꽃다발·선물 둘레에 십자 도트
    const sparkle = createSparkles(st, out => { out.set((Math.random() - 0.5) * 1.6, 0.4 + Math.random() * 1.5, 0.5); }, { count: 3, size: [0.05, 0.13] });
    const offBq = st.onFrame((dt, tm) => {
      sparkle.step(tm, true); if (gift){ gift.rotation.y += dt * 0.6; gift.position.y = 0.35 + Math.sin(tm * 1.6) * 0.03; } });

    // ---------- 가운데: 사진 (iframe) ----------
    try { sessionStorage.setItem('besisi.snapReal', JSON.stringify({ items: d.items, wrap: d.wrap, deco: decoFor(d) })); } catch (e) { /* 저장 못 하면 대체 그림 */ }
    const init = { a: d.from.look, b: state.character.look || DEFAULT_LOOK(), bq: snapBouquet(d), rel: d.letter?.relation === 'love' ? 'love' : 'friend', msg: '' };
    const frame = el('iframe', { src: `/snap/index.html?host=1&d=${b64(init)}`, title: 'snap', style: { width: '340px', height: '760px', border: 0, background: 'transparent', pointerEvents: 'none', display: 'block' } });
    frame.setAttribute('allowtransparency', 'true'); frame.setAttribute('scrolling', 'no');
    const back = el('div', { class: 'snap-back' });
    const sheen = el('div', { class: 'snap-sheen' });
    const photo = el('div', { class: 'snap-photo' }, frame, sheen, back);
    const wrap = el('div', { class: 'snap-wrap' }, photo);
    ctx.root.append(wrap);

    const S = { w: 236, h: 720, ui: null }, REST = -14 * Math.PI / 180;
    let ay = REST, vy = 0, ax = 0, vx = 0, drag = null, scale = 0.5, availH = 400;
    const fit = () => {
      const r = ctx.root.getBoundingClientRect(), sh = ctx.root.querySelector('.sheet')?.offsetHeight || 0;
      availH = Math.max(200, r.height - sh * 0.5 - r.height * 0.05);   // 사진이 주인공: 하단바 절반 아래까지 깔려 크게(하단바를 내리면 전체가 보임)
      scale = Math.min(1.7, availH / S.h, (r.width - 16) / S.w);
      wrap.style.cssText = `position:absolute;left:0;right:0;top:${Math.round(r.height * 0.05)}px;height:${Math.round(availH)}px;display:flex;align-items:center;justify-content:center;z-index:1;perspective:1000px;pointer-events:none;`;
      photo.style.cssText = `position:relative;width:${S.w}px;height:${S.h}px;flex:0 0 auto;transform-style:preserve-3d;pointer-events:auto;touch-action:none;`;
      frame.style.width = S.w + 'px'; frame.style.height = S.h + 'px'; frame.style.cssText += 'backface-visibility:hidden;position:absolute;left:0;top:0;pointer-events:none;';
    };
    // 둥둥: 위아래로 살짝 떠 있고, 살짝 돌아간 채로 천천히 흔들림. 끌면 돌아가고, 놓으면 처음 자리로 천천히 돌아온다
    const off = st.onFrame((dt, tm) => {
      if (drag){ /* 끄는 동안은 손을 따라감 */ }
      else {
        const rest = REST + Math.sin(tm * 0.8) * 0.12, tgt = rest + Math.PI * 2 * Math.round((ay - rest) / (Math.PI * 2));   // 가장 가까운 제자리(한 바퀴 돌았으면 그만큼 더해서)
        vy += ((tgt - ay) * 14 - vy * 3.2) * dt; ay += vy * dt; vx += ((Math.sin(tm * 0.6) * 0.05 - ax) * 14 - vx * 3.2) * dt; ax += vx * dt;
      }
      const bob = Math.sin(tm * 1.5) * 6;
      photo.style.transform = `translateY(${bob}px) scale(${scale}) rotateX(${ax}rad) rotateY(${ay}rad)`;
      sheen.style.backgroundPosition = `${50 - Math.sin(ay) * 60}% 0`;   // 돌아가면 빛이 사진 위를 훑고 지나감(휜 인화지 느낌)
    });
    const down = e => { drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }; vy = 0; photo.setPointerCapture(e.pointerId); };
    const move = e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; ay += dx * 0.012; ax = Math.max(-0.5, Math.min(0.5, ax - dy * 0.006)); vy = dx * 0.012 * 30; };
    const up = e => { if (!drag) return; const moved = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0); if (moved < 8 && performance.now() - drag.t < 350) cmd('replay'); drag = null; };
    photo.addEventListener('pointerdown', down); photo.addEventListener('pointermove', move); photo.addEventListener('pointerup', up); photo.addEventListener('pointercancel', up);

    // ---------- 사진 엔진과 주고받기 ----------
    const cmd = (name, o = {}) => frame.contentWindow && frame.contentWindow.postMessage({ type: 'snapCmd', name, ...o }, '*');
    let tab = 'pick';
    const opts = el('div', { class: 'charopts' });
    const msgIn = el('input', { class: 'field', maxlength: 20, placeholder: '예: 고마워, 꽃 잘 키울게!', style: { width: '100%' } });
    msgIn.addEventListener('input', () => cmd('msg', { v: msgIn.value }));
    const draw = () => {
      if (!S.ui){ opts.replaceChildren(el('p', { class: 'note' }, '사진을 찍는 중이에요…')); return; }
      const tabs = el('div', { class: 'seg tabs' }, ...[['pick', '사진 바꾸기'], ['deco', '꾸미기']].map(([k, n]) =>
        el('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; draw(); } }, n)));
      const kids = [tabs];
      if (tab === 'pick'){
        const ready = S.tiles.filter(x => x.url).length;
        kids.push(el('p', { class: 'note', style: { margin: '0 0 8px' } }, ready < S.tiles.length ? `찍는 중… ${ready}/${S.tiles.length}` : `6장 중에서 골라 바꿔 보세요 · ${S.used}/${S.need}칸 (고른 사진을 다시 누르면 빠져요)`));
        kids.push(el('div', { class: 'snap-tiles' }, ...S.tiles.map((x, i) => el('button', { class: 'snap-tile' + (x.on ? ' on' : ''), onclick: () => cmd('pick', { i }) },
          x.url ? el('img', { src: x.url, alt: '' }) : null, x.badge ? el('b', {}, x.badge) : null, x.span ? el('i', {}, '두 칸') : null))));
        kids.push(el('div', { class: 'row', style: { marginTop: '10px' } },
          el('button', { class: 'btn', style: { flex: 1 }, onclick: () => cmd('replay') }, '▶ 다시 재생'),
          el('button', { class: 'btn', style: { flex: 1 }, disabled: S.reshootLeft <= 0, onclick: () => cmd('reshoot') }, `6장 다시 찍기 (${S.reshootLeft}번)`)));
      } else {
        const sec = (label, node) => { kids.push(el('div', { class: 'lbl', style: { margin: '10px 0 4px' } }, label)); kids.push(node); };
        const setK = (k, v) => cmd('set', { k, v });
        sec('사진 구성', el('div', { class: 'chips' }, ...[['strip', '네 컷'], ['single', '한 장']].map(([v, n]) => chip(n, { on: S.ui.style === v, onclick: () => setK('style', v) }))));
        sec(`하단 문구 (20자까지)`, msgIn);
        sec('배경', el('div', { class: 'swrow' }, ...S.opts.bg.map(([n, c], i) => el('button', { class: 'sw' + (S.ui.bg === i ? ' on' : ''), style: { background: c }, 'aria-label': n, onclick: () => setK('bg', i) }))));
        sec('필터', el('div', { class: 'chips' }, ...S.opts.filter.map((n, i) => chip(n, { on: S.ui.filter === i, onclick: () => setK('filter', i) }))));
        sec('프레임 종류', el('div', { class: 'chips' }, ...S.opts.ftype.map((n, i) => chip(n, { on: S.ui.ftype === i, onclick: () => setK('ftype', i) }))));
        sec('프레임 색', el('div', { class: 'swrow' }, ...S.opts.frame.map(([n, c], i) => el('button', { class: 'sw' + (S.ui.frame === i ? ' on' : ''), style: { background: c }, 'aria-label': n, onclick: () => setK('frame', i) }))));
        sec('스티커', el('div', { class: 'chips' }, ...[[true, '붙이기'], [false, '없이']].map(([v, n]) => chip(n, { on: S.ui.sticker === v, onclick: () => setK('sticker', v) }))));
      }
      opts.replaceChildren(...kids);
    };
    const onMsg = e => {
      const m = e.data; if (!m || m.type !== 'snapState') return;
      const sizeChanged = m.w !== S.w || m.h !== S.h;
      Object.assign(S, { w: m.w || S.w, h: m.h || S.h, ui: m.ui, tiles: m.tiles, need: m.need, used: m.used, reshootLeft: m.reshootLeft, opts: m.opts });
      if (document.activeElement !== msgIn){ msgIn.value = m.ui.msg || ''; }
      if (sizeChanged) fit();
      // 입력 중이면 하단바를 다시 그리지 않음(키보드·커서 유지)
      if (document.activeElement !== msgIn) draw();
    };
    addEventListener('message', onMsg);

    const sheet = L.addSheet([opts]);   // 스크롤하면 하단바가 늘어남·화면(꽃다발)을 누르면 내려가 전체화면 등 규칙은 다른 꾸미기 화면과 같다
    draw();
    const ro = new ResizeObserver(fit); ro.observe(sheet); fit();
    return () => { removeEventListener('message', onMsg); off(); offBq(); sparkle.dispose(); ro.disconnect(); wrap.remove(); try { sessionStorage.removeItem('besisi.snapReal'); } catch (e) { /* 무시 */ } L.dispose(); };
  },
};
