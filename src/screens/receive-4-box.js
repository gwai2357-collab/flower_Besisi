// R4 보관함(회원 전용이라 유리돔 없음): 꽃다발 / 도감 / 포토벽 세 탭. 세 탭 모두 좌우 버튼으로 하나씩 넘겨 본다.
//  · 꽃다발: 내 캐릭터와 받은 다발들(좌우로 넘김), 고른 다발 위에 반짝이·나비. [다시 받아 보기] [답례 보내기]
//  · 도감: 포장 없이 꽃 한 송이가 화면 가득 돌고, 꽃말은 말풍선으로 자동 표시. 아래는 꾸미기 화면과 같은 칩 목록
//  · 포토벽: 포토부스 벽처럼 사진이 빽빽하게 조금씩 기울어 붙어 있고 옆으로 넘겨 본다. 5초 영상으로 저장 가능
import * as THREE from 'three';
import { el, toast } from '../ui.js';
import { t, getLang } from '../strings.js';
import { layout, chip, pixIcon } from './_kit.js';
import { bouquetObj, charObj, flowerObj as exampleObj, DEFAULT_LOOK, DEMO_SINGLE } from '../scene3d/previews.js';
import { together } from './together-kit.js';
import { LOGO_SVG } from '../logo.js';
import { createSparkles } from '../scene3d/sparkle.js';
import { createButterflies } from '../scene3d/butterflies.js';
import { CATALOG, byId } from '../data/flowers.js';
import { newFlowerItem, state, setMode, update } from '../state.js';
import { getData, rx } from './receive-kit.js';
import { loadGroupBig, paint, fitPx } from './group-wall.js';
import { keptSnaps, unkeep } from './snap-keep.js';
import { openPerks } from './perks.js';   // 회원 혜택 팝업
import { savedWhere } from './saved-where.js';   // 저장 위치 안내

const WALL_N = 16;                 // 벽에 붙이는 사진 수
const FRAME_T = Array.from({ length: 13 }, (_, i) => 0.5 + i * 0.225);   // 한 사진에서 뽑는 순간들(초): 움직이는 구간을 촘촘히
let wallCache = null;              // 한 번 만든 벽 사진(화면을 다시 열어도 바로 보이게): [{ imgs:[Image], w, h }]
let wallBusy = null, wallBg = 0;
const WBG = ['#bce1da', '#ffffff', '#1d1c20', '#f1d0d9', '#bcd3ec', '#f6ecc0'];   // 스냅 내보내기 화면과 같은 배경색 6가지

// 사진 하나의 자리를 정한다(높이 H 기준): 두 줄, 더 짧은 줄 끝에 이어 붙이되 서로 겹치고 조금씩 기울어짐(같은 결과가 항상 나오는 난수)
export function layoutWall(items, H){
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const th = H * 0.46, ends = [H * 0.02, H * 0.12], out = [];
  items.forEach(it => {
    const h = th * (0.94 + rnd() * 0.12) * (it.w / it.h > 0.6 ? 0.62 : 1), w = h * it.w / it.h;
    const r = ends[1] < ends[0] ? 1 : 0, x = ends[r] - (ends[r] > H * 0.05 ? -w * 0.06 : 0) + (rnd() - 0.5) * H * 0.02;
    const y = r * (H - th) + (rnd() - 0.5) * H * 0.03;
    ends[r] = x + w; out.push({ x, y: Math.max(0, Math.min(H - h, y)), w, h, rot: (rnd() - 0.5) * 10.5, ph: rnd() * 6, sp: 0.7 + rnd() * 0.6 });
  });
  return { tiles: out, W: Math.max(...ends) + H * 0.04 };
}

const loadImg = url => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });

export default {
  id: 'receive-4-box', flow: 'receive', title: t('ui.box.title01'),
  mount(ctx){
    const d = getData(ctx), st = ctx.stage, L = layout(ctx, '');
    let tab = ['bouquet', 'book', 'wall'].includes(ctx.params?.tab) ? ctx.params.tab : 'bouquet', alive = true;
    // 비회원이 보관함에 처음 들어오면 회원 혜택 팝업을 한 번(이 기기에 기억)
    let perkT = 0; try { if (!state.member && !localStorage.getItem('besisi.perksBox')){ localStorage.setItem('besisi.perksBox', '1'); perkT = setTimeout(() => { if (alive) openPerks({ start: tab === 'wall' ? 'wall' : tab === 'book' ? 'book' : 'shelf' }); }, 1400); } } catch (e) { /* 무시 */ }   // 받은 스냅 화면의 '포토월 보러 가기'는 포토월 탭으로
    const owned = new Set(d.items.map(i => i.flower));   // 받은 다발에 들어 있던 꽃 = 모은 꽃
    const list = CATALOG.filter(f => f.tab !== 'foliage' && !/부품|한 송이/.test(f.name) && !(f.design && (f.design.part || (f.design.ui && f.design.ui.part)))).slice(0, 24);
    let ci = Math.max(0, list.findIndex(f => owned.has(f.id)));
    const tabs = el('div', { class: 'tabs' }), body = el('div');
    const style = el('style', {}, `.bx-bar{height:12px;border:2px solid #000;border-radius:3px;background:#fff;margin:6px 0 8px;overflow:hidden}.bx-bar b{display:block;height:100%;background:#2f3a3a}
.bx-wall{position:absolute;left:0;right:0;z-index:1;overflow-x:auto;overflow-y:hidden;pointer-events:auto;scrollbar-width:none;background:none}
.bx-wall::-webkit-scrollbar{display:none}
.bx-wall .tile{position:absolute;display:block;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.35);overflow:hidden}
.bx-wall .tile canvas{width:100%;height:100%;display:block}
@keyframes bxsway{from{transform:rotate(calc(var(--r) - .9deg)) translateY(-1px)}to{transform:rotate(calc(var(--r) + .9deg)) translateY(2px)}}
.bx-wall .frozen .tile{animation-play-state:paused}
.bx-wall .tile.live{animation:bxsway var(--d) ease-in-out infinite alternate}
.bx-wall .tile.wait{background:#f6f6f2;opacity:.55}
.bx-view{pointer-events:auto;position:absolute;left:0;right:0;top:0;z-index:3;display:flex;align-items:center;justify-content:center;perspective:1000px;box-sizing:border-box;overflow:hidden}
.bx-dim{position:fixed;z-index:2;background:rgba(0,0,0,.45);pointer-events:none}
.bx-spin{position:relative;transform-style:preserve-3d;pointer-events:auto}
.bx-face{position:absolute;inset:0;backface-visibility:hidden}
.bx-face canvas{position:relative;width:100%;height:100%;display:block;box-shadow:0 6px 18px rgba(0,0,0,.45)}
.bx-back{position:absolute;inset:0;transform:rotateY(180deg);backface-visibility:hidden;background:#fff;box-shadow:0 6px 18px rgba(0,0,0,.45)}`);
    document.head.append(style);
    const offs = [];
    const DEF_BG = '#bce1da'; let bgCur = null;   // 포토벽에서는 화면 전체 배경색이 바뀐다(스냅 내보내기와 같음)
    const applyBg = () => { const c = tab === 'wall' ? WBG[wallBg] : DEF_BG; if (c === bgCur) return; bgCur = c; document.documentElement.style.setProperty('--bg', c); st.refreshBackground(); st.setLogoColor(c === '#ffffff' ? '#cfcfcf' : '#ffffff'); };

    // ---------- 꽃다발 탭: 내 캐릭터(왼쪽 고정) + 받은 다발들(좌우로 넘김) ----------
    const me = charObj(state.character.look || DEFAULT_LOOK(), { items: DEMO_SINGLE, wrap: 'kraft' }); me.position.set(-0.32, 0, 0.05); me.scale.setScalar(0.66);
    // 받은 꽃다발들. 함께 받은 꽃이 있으면 다발별로 따로 보관(보낸 사람 이름과 함께). 없으면 시험용으로 받은 다발을 3개로 보여 줌
    const own = [0, 1, 2].slice(0, together.people.length ? 1 : 3).map(k => { const b = bouquetObj(d.items.map((x, j) => ({ ...x, seed: x.seed + k * 13 + j })), d.wrap); b.userData.meta = {}; return b; });
    const refH = (() => { own[0].updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(own[0]); return Math.max(0.2, bb.max.y - bb.min.y); })();
    const group = together.people.map(p => { const b = exampleObj(p.ex); b.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(b); b.userData.k = refH / Math.max(0.2, bb.max.y - bb.min.y); b.userData.meta = { name: p.name, gift: !!p.gift }; return b; });
    const bqs = [...own, ...group]; bqs.forEach((b, k) => { b.position.set(k * 1.5, 0, 0); b.scale.setScalar(0.7 * (b.userData.k || 1)); });
    const CX0 = 0.32;
    // 함께 받은 다발 같이 보기: 다발별로 보관하되, 버튼을 누르면 함께 받은 다발들을 한자리에 줄지어 모아 본다(앞줄부터 뒤로, 가운데 정렬)
    let allG = false, allCam = null; const allGG = new THREE.Group();
    const showAll = on => {
      allG = on; st.controls.maxDistance = on ? 40 : 5;   // 다발이 많으면 카메라를 멀리 둬야 해서, 모아 보는 동안만 거리 제한을 풂
      if (on){ const n = group.length, cols = n <= 3 ? n : Math.min(4, Math.ceil(Math.sqrt(n * 0.9))), rows = Math.ceil(n / cols), GX = 0.42, GZ = 0.5;   // 세로 화면이라 한 줄은 좁게, 줄을 여러 개로
        group.forEach((b, j) => { const r = Math.floor(j / cols), c = j % cols, inRow = Math.min(cols, n - r * cols); b.position.set((c - (inRow - 1) / 2) * GX + (r % 2 ? GX * 0.25 : -GX * 0.05), 0, -r * GZ); b.scale.setScalar(0.55 * (b.userData.k || 1)); b.rotation.y = (-40 + Math.random() * 80) * Math.PI / 180; allGG.add(b); });
        // 카메라 거리: 화면 비율(세로 화면은 가로로 보이는 폭이 좁음)로 모두 들어오게
        const cam = st.camera, vf = cam.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect), W = cols * GX + 1.1, H = 1.0 + rows * 0.42;
        const dist = Math.max(W / 2 / Math.tan(hf / 2), H / 2 / Math.tan(vf / 2)) * 0.85, zc = -(rows - 1) * GZ / 2;
        const ty = 0.38 - dist * 0.1; allCam = { target: [0, ty, zc], camera: [0, ty + dist * 0.62, zc + dist * 0.85] };   /* 위에서 내려다봐서 뒷줄도 앞줄 위로 보이게. 아래 하단바에 가리지 않게 무리를 화면 위쪽으로 */   // 위에서 내려다봐서 뒷줄도 앞줄 위로 보이게
      } else bqs.forEach((b, k) => { b.position.set(k * 1.5, 0, 0); b.rotation.y = 0; bqG.add(b); });
    };
    const shelfG = new THREE.Group(), bqG = new THREE.Group(); bqG.position.x = CX0; bqs.forEach(b => bqG.add(b)); shelfG.add(me, bqG);
    let bi = 0, shelfX = 0, focus = false, fk = 0, snapNow = false, bqSpin = 0, bqVis = 0;   // 고른 다발이 도는 각도(메인 화면과 같은 속도 0.35rad/s). 넘기면 일정 각도 돌아간 채로 나타남
    const entry = () => { bqSpin = bqVis = (-78 + Math.random() * 12) * Math.PI / 180; }; const SP = 1.5, CX = 0.32;   // focus: 꽃다발만 가운데로 와서 크게(캐릭터는 사라짐)
    const spark = createSparkles(st, out => out.set(CX * (1 - fk) + (Math.random() - 0.5) * 0.9 * (1 + 1.1 * fk), (0.2 + Math.random() * 1.2) * (1 + 0.5 * fk) - 0.5 * fk, 0.35), { count: 5, size: [0.03, 0.09] });
    const bf = createButterflies(st, out => out.set(CX * (1 - fk), 0.9 - 0.5 * fk, 0), { count: 2, radius: 0.5 });
    const redo = el('button', { class: 'btn', style: { position: 'absolute', zIndex: 5, transform: 'translateX(-50%)', whiteSpace: 'nowrap', display: 'none' }, onclick: () => { update(s2 => { s2.afterChar = 'receive-4-box'; }); ctx.go('send-3-character'); } }, t('ui.box.charRedo'));
    ctx.root.append(redo);
    const V = new THREE.Vector3();
    let meOff = 0, dragB = null, vB = 0;   // 끌어서 돌린 각도(캐릭터는 따로 누적)
    const cv0 = st.canvas, bdown = e => { if (tab === 'bouquet'){ dragB = { x: e.clientX }; vB = 0; } }, bmove = e => { if (!dragB) return; const dx = e.clientX - dragB.x, t2 = performance.now(), dts = Math.max(0.008, (t2 - (dragB.t || t2 - 16)) / 1000); dragB.x = e.clientX; dragB.t = t2; vB = vB * 0.5 + (dx * 0.014 / dts) * 0.5; bqSpin += dx * 0.014; meOff += dx * 0.014; }, bup = () => { dragB = null; };
    cv0.addEventListener('pointerdown', bdown); addEventListener('pointermove', bmove); addEventListener('pointerup', bup); addEventListener('pointercancel', bup);
    offs.push(() => { cv0.removeEventListener('pointerdown', bdown); removeEventListener('pointermove', bmove); removeEventListener('pointerup', bup); removeEventListener('pointercancel', bup); });
    offs.push(st.onFrame((dt, tm) => {
      if (tab !== 'bouquet'){ spark.step(tm, false); bf.step(tm, false); redo.style.display = 'none'; return; }
      if (allG){ group.forEach(b => { b.rotation.y += dt * 0.35; if (b.userData.update) b.userData.update(dt, tm, 0); }); spark.step(tm, false); bf.step(tm, false); redo.style.display = 'none'; return; }   // 같이 보기: 다발마다 천천히 돈다
      const k = snapNow ? 1 : Math.min(1, dt * 8); snapNow = false; shelfX += ((-bi * SP) - shelfX) * k; fk += ((focus ? 1 : 0) - fk) * Math.min(1, dt * 6); if (Math.abs(fk - (focus ? 1 : 0)) < 0.003) fk = focus ? 1 : 0;
      bqG.position.x = CX * (1 - fk) + shelfX; bqG.position.y = -0.1 - 1.0 * fk; me.scale.setScalar(0.66 * (1 - fk)); me.rotation.y = tm * 0.35 + meOff; bqSpin += dt * 0.35; if (!dragB && Math.abs(vB) > 0.01){ bqSpin += vB * dt; meOff += vB * dt; vB *= Math.exp(-dt * 3.5); } bqVis += (bqSpin - bqVis) * Math.min(1, dt * 5); me.visible = fk < 0.99;
      bqs.forEach((b, j) => { const want = (j === bi ? 1.08 + 0.95 * fk : 0.75) * (b.userData.k || 1); b.scale.setScalar(b.scale.x + (want - b.scale.x) * k); if (b.userData.update) b.userData.update(dt, tm, 0); b.rotation.y = j === bi ? bqVis : 0; });   // 고른 다발은 천천히 돈다
      spark.setScale(1 + 1.1 * fk); bf.setScale(1 + 1.1 * fk); spark.step(tm, true); bf.step(tm, true);
      if (fk < 0.5){ me.getWorldPosition(V); V.project(st.camera); const r = ctx.root.getBoundingClientRect(), cr = st.canvas.getBoundingClientRect(); redo.style.display = ''; redo.style.left = Math.max(70, Math.round(cr.left - r.left + (V.x + 1) / 2 * cr.width)) + "px"; redo.style.top = Math.round(cr.top - r.top + (1 - V.y) / 2 * cr.height + 6) + 'px'; redo.style.opacity = String(1 - fk * 2); }
      else redo.style.display = 'none';
    }));

    // ---------- 도감: 포장 없이 꽃 한 송이 ----------
    const silhouette = o => { const dark = new THREE.MeshBasicMaterial({ color: 0x2b3030, side: THREE.DoubleSide }); o.traverse(m => { if (m.isMesh) m.material = dark; }); return o; };
    const flowerObj = f => { const it = newFlowerItem(f.id), g = bouquetObj([it], 'none'); const bb = new THREE.Box3().setFromObject(g); g.position.y -= bb.min.y; const w = new THREE.Group(); w.add(g); w.rotation.y = (-78 + Math.random() * 12) * Math.PI / 180; const h = Math.max(0.2, bb.max.y - bb.min.y); w.scale.setScalar(Math.min(2.6, 1.45 / h)); return owned.has(f.id) ? w : silhouette(w); };

    // ---------- 포토벽 ----------
    const wall = el('div', { class: 'bx-wall' }), wallIn = el('div', { style: { position: 'relative', height: '100%' } }); wall.append(wallIn); wall.style.display = 'none';
    ctx.root.append(wall);
    let dragMoved = false;
    let items = wallCache ? wallCache.slice() : [];
    // 내가 받아서 붙인 스냅(snap-keep.js, 지금은 이 기기에 정지 사진으로)을 벽 맨 앞에. 예시 사진 캐시(wallCache)에는 넣지 않는다
    const mergeKept = async () => {
      const l = keptSnaps(), ims = await Promise.all(l.map(k => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = k.img; })));
      const mine = l.map((k, i) => ims[i] && (() => { const c = document.createElement('canvas'); c.width = k.w; c.height = k.h; c.getContext('2d').drawImage(ims[i], 0, 0); return { imgs: [c], w: k.w, h: k.h, flower: null, ex: null, ready: true, hq: null, n: 1, kept: k.id }; })()).filter(Boolean);
      items = mine.concat(items.filter(x => !x.kept));
    };
    if (items.length) mergeKept().then(() => { if (alive) refreshWall(); });
    items.forEach(it => { it._t0 = null; });   // 재생 시각은 이 화면의 시계 기준이라 새로 연 화면에서는 다시 정함
    let making = '', fT = 0, lay = null;
    // 가벼운 벽: 모든 사진은 먼저 완성본 흑백 정지 사진으로 깔고, 몇 장씩만 차례로 컬러로 움직이게 한다(폰에서 느려서)
    const grayOf = it => { if (it.gray) return it.gray; const im = it.imgs[it.imgs.length - 1], c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height), a = d.data; for (let i = 0; i < a.length; i += 4){ const y = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11; a[i] = a[i + 1] = a[i + 2] = y; } g.putImageData(d, 0, 0); return (it.gray = c); };
    const live = [];
    const buildWall = () => {
      live.length = 0;
      const H = Math.max(120, wall.clientHeight), pad = new Array(Math.max(0, WALL_N - items.length)).fill({ w: 236, h: 520 });
      const pv = Math.round(H * 0.05); lay = layoutWall(items.concat(pad), H - pv * 2); lay.tiles.forEach(p2 => { p2.y += pv; }); lay.H = H; wallIn.style.width = Math.round(lay.W) + 'px';
      wallIn.replaceChildren(...lay.tiles.map((p, i) => {
        const has = i < items.length, tile = el('button', { class: 'tile' + (has ? '' : ' wait'), style: { left: p.x + 'px', top: p.y + 'px', width: p.w + 'px', height: p.h + 'px', '--r': p.rot + 'deg', '--d': (2.4 + (i % 5) * 0.45) + 's', border: 0, padding: 0, zIndex: String(i % 3) }, onclick: () => { if (has && !dragMoved) openView(i); } });
        if (has){ const g = grayOf(items[i]), [cw, ch] = fitPx(g.width, g.height, p.w), cv = el('canvas', { width: cw, height: ch }); paint(cv, g); tile.append(cv); tile._cv = cv; tile._k = -1; tile._i = i; }
        return tile;
      }));
      wallIn.childNodes.forEach(t2 => { if (t2._cv && items[t2._i] && items[t2._i].live){ live.push(t2); t2.classList.add('live'); t2._k = -2; } });   // 다시 그려도(탭을 다녀와도) 이미 컬러가 된 사진은 그대로
    };
    // 사진 크게 보기: 위쪽 화면 전체(로고·버튼 빼고)를 벽 사진을 픽셀화해 어둡게 깔고, 그 위에서 사진이 앞면부터 빙글 돈다. 화질은 내보내기와 같은 큰 사진을 따로 만들어 바꿔 끼운다
    let cAy = 0, cAx = 0, vAy = 0, zoomK = 1, panX = 0, panY = 0;
    const tri = k => { const NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg'); sv.setAttribute('viewBox', '0 0 5 9'); sv.setAttribute('width', '20'); sv.setAttribute('height', '36'); sv.setAttribute('shape-rendering', 'crispEdges');
      for (let c = 0; c < 5; c++){ const r = document.createElementNS(NS, 'rect'); r.setAttribute('x', k < 0 ? c : 4 - c); r.setAttribute('y', 4 - c); r.setAttribute('width', 1); r.setAttribute('height', 2 * c + 1); r.setAttribute('fill', '#fff'); sv.append(r); } return sv; };   // 하얀 픽셀 삼각형
    let logoEl = null, dimEl = null, topPrev = '', arrEls = [];
    let vi = null, spin = 0, viewEl = null, viewCv = null, viewK = -1, viewImgs = null, raf = 0, last = 0;
    const hqDone = new Map(), hqC = new Map(), hqWaits = new Map(); let hqFrame = null, hqChain = Promise.resolve(), hqReady = false, hqId = 0;
    const hqMsg = e => { const m = e.data; if (!m) return; if (m.type === 'snapReady') hqReady = true; else if (m.type === 'snapExReady' && hqWaits.has('ex' + m.token)){ hqWaits.get('ex' + m.token)(m); hqWaits.delete('ex' + m.token); } else if (m.type === 'snapFrames' && hqWaits.has(m.id)){ hqWaits.get(m.id)(m); hqWaits.delete(m.id); } };
    const hqSend = o => hqFrame.contentWindow.postMessage({ type: 'snapCmd', ...o }, '*');
    const hqWait = (key, ms) => new Promise(res => { hqWaits.set(key, res); setTimeout(() => { if (hqWaits.has(key)){ hqWaits.delete(key); res(null); } }, ms); });
    const hqGet = i => {
      if (hqC.has(i)) return hqC.get(i);
      const p = hqChain = hqChain.then(async () => {
        if (!alive || !items[i]) return null;
        if (items[i].big){ const g = await loadGroupBig(items[i].dir, items[i]); return g ? { imgs: g.frames, w: g.w, h: g.h } : null; }   // 단체 사진: 원래 크기 바탕 + 칸 장면(src/screens/group-wall.js)
        const hb = items[i].hq;   // 미리 구워 둔 큰 장면 묶음이 있으면 그것(빠르고 작게 볼 때와 똑같음)
        if (hb){ const sh = await loadImg((items[i].dir || '/public/snap/wall/') + hb.sheet); if (sh){ const n = items[i].n || Math.round(sh.width / hb.w); return { imgs: Array.from({ length: n }, (_, k) => cut(sh, k * hb.w, 0, hb.w, hb.h)), w: hb.w, h: hb.h }; } }
        if (!items[i].ex) return null;
        if (!hqFrame){ hqFrame = el('iframe', { src: '/snap/index.html?host=1&ex=1', title: 'snap', style: { position: 'fixed', left: '-2000px', top: '0', width: '340px', height: '760px', border: 0 } }); hqFrame.setAttribute('scrolling', 'no'); document.body.append(hqFrame); addEventListener('message', hqMsg); }
        for (let k = 0; k < 40 && !hqReady; k++) await new Promise(r => setTimeout(r, 250));
        const ex = { ...items[i].ex, __token: 7000 + i }, w1 = hqWait('ex' + ex.__token, 25000); hqSend({ name: 'example', ex }); if (!(await w1)) return null;
        const id = ++hqId, w2 = hqWait(id, 25000); hqSend({ name: 'frames', id, times: FRAME_T, scale: 1.5, q: 0.88 }); const r = await w2; if (!r) return null;
        const imgs = (await Promise.all(r.frames.map(loadImg))).filter(Boolean); return imgs.length ? { imgs, w: imgs[0].width, h: imgs[0].height } : null;
      }).catch(() => null);
      hqC.set(i, p); p.then(r => { if (r) hqDone.set(i, r); else hqC.delete(i); }); return p;
    };
    const closeView = () => { cancelAnimationFrame(raf); raf = 0; if (viewEl) viewEl.remove(); if (logoEl) logoEl.remove(); if (dimEl) dimEl.remove(); arrEls.forEach(a => a.remove()); arrEls = []; const tb = document.querySelector('.topbar'); if (tb && dimEl) tb.style.zIndex = topPrev; viewEl = viewCv = logoEl = dimEl = null; };
    const resetView = () => { cAy = cAx = vAy = 0; zoomK = 1; panX = panY = 0; };
    const openView = i => { vi = i; spin = 0; resetView(); draw(); };
    const goView = k => { vi = (vi + k + items.length) % items.length; spin = 0; resetView(); draw(); };   // 넘기면 사진이 앞면에서 다시 시작
    const nearest = () => { const c = wall.scrollLeft + wall.clientWidth / 2; let b = 0, bd = 1e9; items.forEach((_, i) => { const p = lay.tiles[i], dd = Math.abs(p.x + p.w / 2 - c); if (dd < bd){ bd = dd; b = i; } }); return b; };
    const toggleSheet = () => { const g = ctx.root.querySelector('.sheet .grab'); if (g) g.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); };
    const buildView = () => {
      closeView(); if (vi == null || !items[vi]) return;
      const it = items[vi], idx = vi, geo = () => { const r = ctx.root.getBoundingClientRect(), sh = ctx.root.querySelector('.sheet')?.offsetHeight || 0, availH = Math.max(160, r.height - sh), padTop = Math.round(r.height * 0.09); let ph = (availH - padTop) * 0.84, pw = ph * it.w / it.h; if (pw > r.width * 0.78){ pw = r.width * 0.78; ph = pw * it.h / it.w; } return { r, availH, padTop, pw, ph }; };
      const { r, availH, padTop } = geo();
      viewImgs = hqDone.has(idx) ? hqDone.get(idx).imgs : it.imgs;
      const { pw, ph } = geo();
      const vsz = im => it.big ? fitPx(im.width, im.height, pw * 2) : [im.width, im.height];   // 단체 사진은 원본이 커서 보이는 크기(확대 여유 2배)로 줄여 그림
      const [vw, vh] = vsz(viewImgs[0]), cv = el('canvas', { width: vw, height: vh }); paint(cv, viewImgs[viewImgs.length - 1]); viewCv = cv; viewK = viewImgs.length - 1; viewCv._sz = vsz;
      const sp = el('div', { class: 'bx-spin', style: { width: pw + 'px', height: ph + 'px' } }, el('div', { class: 'bx-face' }, cv), el('div', { class: 'bx-back' }));
      viewEl = el('div', { class: 'bx-view', style: { position: 'fixed', left: r.left + 'px', width: r.width + 'px', top: '0', height: (r.top + availH) + 'px', paddingTop: (r.top + padTop) + 'px' } }, sp);   // 맨 위(로고·버튼 줄)까지 덮는다
      // 끌면 사진이 돌고(놓으면 앞면으로 돌아옴), 두 손가락·휠로 확대, 확대한 뒤엔 끌어서 옮겨 본다. 움직임 없이 짧게 누르면 하단바가 내려가 전체화면
      let dn = null; const ptrs = new Map(); let pinch0 = 0, zoom0 = 1;
      const clampZ = () => { zoomK = Math.max(1, Math.min(3, zoomK)); if (zoomK <= 1.001){ zoomK = 1; panX = panY = 0; } };
      viewEl.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 2){ const [p1, p2] = [...ptrs.values()]; pinch0 = Math.hypot(p1[0] - p2[0], p1[1] - p2[1]); zoom0 = zoomK; dn = null; return; }
        dn = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), mv: 0, on: !!(e.target.closest && e.target.closest('.bx-spin')) }; try { viewEl.setPointerCapture(e.pointerId); } catch (e2) { /* 무시 */ } });
      viewEl.addEventListener('pointermove', e => { if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]);
        if (ptrs.size === 2){ const [p1, p2] = [...ptrs.values()]; zoomK = zoom0 * Math.hypot(p1[0] - p2[0], p1[1] - p2[1]) / Math.max(1, pinch0); clampZ(); return; }
        if (!dn) return; const dx = e.clientX - dn.x, dy = e.clientY - dn.y; dn.x = e.clientX; dn.y = e.clientY; dn.mv = Math.max(dn.mv, Math.hypot(e.clientX - dn.x0, e.clientY - dn.y0));
        if (!dn.on) return; if (zoomK > 1.02){ panX += dx; panY += dy; return; } const now2 = performance.now(), dts = Math.max(0.008, (now2 - (dn.lt || now2 - 16)) / 1000); dn.lt = now2; vAy = vAy * 0.5 + (dx * 0.014 / dts) * 0.5; cAy += dx * 0.014; cAx = Math.max(-0.5, Math.min(0.5, cAx - dy * 0.006)); });
      const up = e => { ptrs.delete(e.pointerId); if (dn && e.type === 'pointerup' && dn.mv < 10 && performance.now() - dn.t < 300){ if (dn.on) toggleSheet(); else { vi = null; draw(); } } /* 사진을 짧게 누르면 전체화면 토글, 주변(배경)을 누르면 큰 사진 닫기 */ dn = null; };
      viewEl.addEventListener('pointerup', up); viewEl.addEventListener('pointercancel', up);
      viewEl.addEventListener('wheel', e => { e.preventDefault(); zoomK *= e.deltaY < 0 ? 1.1 : 1 / 1.1; clampZ(); }, { passive: false });
      viewEl._drag = () => !!dn || ptrs.size > 0;
      viewEl.style.touchAction = 'none';
      const lg = document.querySelector('.logo')?.getBoundingClientRect();   // 로고는 3D 무대가 그려 사각형 밑에 깔리므로, 같은 자리에 같은 모양을 위에 한 번 더 얹는다(버튼은 원래 위에 있음)
      if (lg && lg.width){ const u = `url("data:image/svg+xml;utf8,${encodeURIComponent(LOGO_SVG)}")`; logoEl = el('div', { style: { position: 'fixed', left: lg.left + 'px', top: lg.top + 'px', width: lg.width + 'px', height: lg.height + 'px', zIndex: '60', pointerEvents: 'none', background: WBG[wallBg] === '#ffffff' ? '#cfcfcf' : '#ffffff', webkitMaskImage: u, maskImage: u, webkitMaskSize: '100% 100%', maskSize: '100% 100%', webkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat' } }); document.body.append(logoEl); }
      dimEl = el('div', { class: 'bx-dim', style: { left: r.left + 'px', width: r.width + 'px', top: '0', height: (r.top + availH) + 'px' } });   // 로고·버튼 줄까지 덮는 어두운 사각형(로고·버튼은 그 위에)
      const host = ctx.root.parentElement || document.body, tb = document.querySelector('.topbar'); if (tb){ topPrev = tb.style.zIndex; tb.style.zIndex = '4'; }
      host.append(dimEl, viewEl);
      // 전체보기에서는 넘기는 화살표가 하단바가 아니라 화면 가운데 양옆으로 올라온다
      const midY = r.top + padTop + (availH - padTop) / 2;
      arrEls = [[-1, 'left', { left: Math.max(2, r.left + 2) + 'px' }], [1, 'right', { left: Math.min(innerWidth - 50, r.left + r.width - 50) + 'px' }]].map(([k, ic2, pos]) => { const b = el('button', { 'aria-label': k < 0 ? 'prev' : 'next', style: { position: 'fixed', top: Math.round(midY - 24) + 'px', width: '48px', height: '48px', zIndex: '5', pointerEvents: 'auto', background: 'none', border: 0, padding: 0, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', filter: 'drop-shadow(0 1px 3px rgba(0,0,0,.6))', ...pos }, onclick: e => { e.stopPropagation(); goView(k); } }, tri(k)); host.append(b); return b; });
      last = performance.now(); const loop = now => { if (!viewEl) return; const dt = Math.min(0.05, (now - last) / 1000); last = now;
        if (!viewEl._drag()){ cAy += vAy * dt; vAy *= Math.exp(-dt * 4); const tgt = Math.PI * 2 * Math.round(cAy / (Math.PI * 2)); if (Math.abs(vAy) < 1.2) cAy += (tgt - cAy) * Math.min(1, dt * 5); cAx += (0 - cAx) * Math.min(1, dt * 6); }
        sp.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomK}) rotateY(${cAy + Math.sin(now / 1000 * 0.8) * 0.03}rad) rotateX(${cAx + Math.sin(now / 1000 * 0.6 + 1) * 0.02}rad)`; raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
      viewEl._place = () => {   // 하단바가 내려가거나 올라올 때: 다시 만들지 않고 자리·크기만 맞춘다(재생이 끊기지 않게)
        const g2 = geo(), mid = g2.r.top + g2.padTop + (g2.availH - g2.padTop) / 2;
        Object.assign(viewEl.style, { height: (g2.r.top + g2.availH) + 'px', paddingTop: (g2.r.top + g2.padTop) + 'px' }); Object.assign(sp.style, { width: g2.pw + 'px', height: g2.ph + 'px' });
        if (dimEl) dimEl.style.height = (g2.r.top + g2.availH) + 'px'; arrEls.forEach(a => { a.style.top = Math.round(mid - 24) + 'px'; }); };
      if (!hqDone.has(idx)) hqGet(idx).then(res => { if (res && vi === idx && alive && viewEl && viewCv && viewImgs !== res.imgs){ viewImgs = res.imgs; [viewCv.width, viewCv.height] = viewCv._sz(res.imgs[0]); viewK = -1; } });
    };
        const setLive = (tile, on) => { tile.classList.toggle('live', on); if (items[tile._i]) items[tile._i].live = on; if (on){ tile._k = -2; const it = items[tile._i]; if (it && it._t0 == null){ it._t0 = fT; it._hold = 3 + Math.random() * 12; } } else { tile._k = -1; paint(tile._cv, grayOf(items[tile._i])); } };
    let frozen = false;
    const freezeWall = on => { if (on === frozen) return; frozen = on; wallIn.classList.toggle('frozen', on);
      live.forEach(tile => { if (on) paint(tile._cv, grayOf(items[tile._i])); else tile._k = -2; }); };   // 한 장을 크게 보는 동안 나머지는 흑백 정지, 닫으면 다시 움직임
    const fiTimer = setInterval(() => { if (!alive || document.hidden) return; fT++; viewTick(); if (tab !== 'wall' || vi != null) return;   // 크게 보는 동안엔 벽을 멈춘다(freezeWall)
      const box = wall.getBoundingClientRect(), vis = tile => { const r = tile.getBoundingClientRect(); return r.right > box.left && r.left < box.right; };
      if (fT % 4 === 1){ const t2 = [...wallIn.childNodes].find(x => x._cv && !items[x._i].live); if (t2 && items[t2._i].ready !== false){ live.push(t2); setLive(t2, true); } }   // 앞 순서 사진부터 1초쯤마다 한 장씩 컬러+움직임을 덧붙임(한 번 컬러가 되면 계속 컬러)
      live.forEach(tile => { const it = items[tile._i]; if (!it) return; if (it._t0 == null){ it._t0 = fT - Math.random() * 10; it._hold = 3 + Math.random() * 12; } const n = it.imgs.length, ph = fT - it._t0;
        const k0s = Math.min(3, n - 1);   /* 첫 몇 장면은 아직 사람이 들어오기 전이라(빈 화면) 건너뛰고 재생 */
        if (ph > (n - k0s) / 0.9 + (it._hold ?? 6)){ it._t0 = fT; it._hold = 3 + Math.random() * 12; return; }   // 한 번 재생하고 랜덤한 시간 멈춰 있다가 다시 재생(벽 전체가 끊임없이 움직이는 것처럼)
        const k = Math.min(n - 1, k0s + Math.max(0, Math.floor(ph * 0.9))); if (k === tile._k) return; tile._k = k; paint(tile._cv, it.imgs[k]); }); }, 110);
    const viewTick = () => { if (!viewCv || vi == null) return; const it = { imgs: viewImgs }, n = it.imgs.length, m = 2 * n - 2 || 1, k0 = Math.floor(fT * 0.9) % m, k = k0 < n ? k0 : m - k0; if (k !== viewK){ viewK = k; paint(viewCv, it.imgs[k]); } };
    wall.addEventListener('click', e => { if (!dragMoved && (e.target === wall || e.target === wallIn)) toggleSheet(); });   // 빈 곳을 누르면 하단바가 내려가 벽이 전체 화면으로
    const scrollWall = dir => wall.scrollBy({ left: dir * wall.clientWidth * 0.6, behavior: 'smooth' });

    let dr = null;   // 마우스로 끌어서 옆으로 넘기기(터치는 브라우저가 알아서 스크롤)
    let wv = 0, wRaf = 0;
    const glide = () => { cancelAnimationFrame(wRaf); let last2 = performance.now(); const f = now => { const d = Math.min(0.05, (now - last2) / 1000); last2 = now; wall.scrollLeft -= wv * d; wv *= Math.exp(-d * 4); if (Math.abs(wv) > 20) wRaf = requestAnimationFrame(f); }; wRaf = requestAnimationFrame(f); };   // 놓으면 조금 밀려 가다 멈춤
    wall.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; cancelAnimationFrame(wRaf); dr = { x: e.clientX, l: wall.scrollLeft, px: e.clientX, t: performance.now() }; wv = 0; dragMoved = false; });
    wall.addEventListener('pointermove', e => { if (!dr) return; const dx = e.clientX - dr.x; if (Math.abs(dx) > 6){ dragMoved = true; wall.style.scrollBehavior = 'auto'; } if (!dragMoved) return; const t2 = performance.now(), dts = Math.max(0.008, (t2 - dr.t) / 1000); wv = wv * 0.5 + ((e.clientX - dr.px) * 1.25 / dts) * 0.5; dr.px = e.clientX; dr.t = t2; wall.scrollLeft = dr.l - dx * 1.25; });   // 손보다 살짝 더 빨리(가속)
    const endDrag = () => { if (dr){ dr = null; if (dragMoved && Math.abs(wv) > 60) glide(); setTimeout(() => { dragMoved = false; }, 0); } };
    wall.addEventListener('pointerup', endDrag); wall.addEventListener('pointercancel', endDrag); wall.addEventListener('pointerleave', endDrag);

    // 벽 사진 만들기: 보이지 않는 사진 엔진 하나에 예시 사진을 차례로 올려 여러 순간을 뽑는다
    const refreshWall = () => { if (!alive) return; if (tab === 'wall'){ buildWall(); draw(); } else lay = null; };
    // 미리 구워 둔 포토월(public/snap/wall, tools/bake_wall.py): 완성 장면 한 장(stills.jpg)으로 흑백 벽을 먼저 쫙 깔고, 사진마다 움직임 장면 묶음을 받는 대로 앞쪽부터 컬러로
    //  같은 형식을 나중에 회원이 찍은 스냅 저장에도 쓴다(docs/handoff-server-v1.md 할 일)
    const cut = (img, x, y, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, x, y, w, h, 0, 0, w, h); return c; };
    const loadBaked = async () => {
      const idx = await fetch('/public/snap/wall/index.json').then(r => (r.ok ? r.json() : null)).catch(() => null);
      if (!idx || !idx.items || !idx.items.length) return false;
      const D1 = '/public/snap/wall/', D2 = '/public/group-snap/wall/';
      // 단체 감사 스냅(4인 네 컷·단체 한 장, tools/bake_group_wall.py)도 섞는다: 벽 전체에 고르게
      const [stills, gIdx] = await Promise.all([loadImg(D1 + idx.stills), fetch(D2 + 'index.json').then(r => (r.ok ? r.json() : null)).catch(() => null)]); if (!stills || !alive) return false;
      const gSt = gIdx && gIdx.items && gIdx.items.length ? await loadImg(D2 + gIdx.stills) : null; if (!alive) return false;
      const one = idx.items.slice(0, WALL_N).map(e => ({ e, st: stills, dir: D1 })), grp = gSt ? gIdx.items.map(e => ({ e, st: gSt, dir: D2 })) : [], list = [];
      const fo = grp.filter(g => g.e.kind === 'four'), gr = grp.filter(g => g.e.kind !== 'four'), mix = []; while (fo.length || gr.length){ if (fo.length) mix.push(fo.shift()); if (gr.length) mix.push(gr.shift()); }   // 네 컷·단체 한 장 번갈아
      const at = mix.map((_, j) => Math.round((j + 1) * one.length / (mix.length + 1)));   // 벽 전체에 고르게
      one.forEach((o, i) => { list.push(o); mix.forEach((g, j) => { if (at[j] === i + 1) list.push(g); }); }); if (!one.length) list.push(...mix);
      items = list.map(({ e, st, dir }) => ({ imgs: [cut(st, e.still[0], e.still[1], e.w, e.h)], w: e.w, h: e.h, flower: e.flower ?? null, ex: e.ex || null, ready: false, hq: e.hq || null, big: e.big || null, n: e.n, dir }));
      wallCache = items.slice(); await mergeKept(); refreshWall();
      list.forEach(({ e, dir }, i) => loadImg(dir + e.sheet).then(sh => {   // 브라우저가 요청한 순서(앞쪽)부터 받아 온다
        if (!sh) return; items[i].imgs = Array.from({ length: e.n }, (_, k) => cut(sh, k * e.w, 0, e.w, e.h)); items[i].ready = true; }));
      return true;
    };
    const makeWall = async () => {
      if (wallCache || wallBusy) return;
      wallBusy = true;
      if (await loadBaked()){ wallBusy = null; return; }
      making = t('ui.box.wallMaking', { n: 0, total: WALL_N }); if (tab === 'wall') draw();
      const frame = el('iframe', { src: '/snap/index.html?host=1&ex=1', title: 'snap', style: { position: 'fixed', left: '-2000px', top: '0', width: '340px', height: '760px', border: 0 } }); frame.setAttribute('scrolling', 'no'); document.body.append(frame);
      const waits = new Map(); let rid = 0, ready = false;
      const onM = e => { const m = e.data; if (!m) return; if (m.type === 'snapReady') ready = true; else if (m.type === 'snapExReady' && waits.has('ex' + m.token)){ waits.get('ex' + m.token)(m); waits.delete('ex' + m.token); } else if (m.type === 'snapFrames' && waits.has(m.id)){ waits.get(m.id)(m); waits.delete(m.id); } };
      addEventListener('message', onM);
      const send = o => frame.contentWindow.postMessage({ type: 'snapCmd', ...o }, '*');
      const wait = (key, ms) => new Promise(res => { waits.set(key, res); setTimeout(() => { if (waits.has(key)){ waits.delete(key); res(null); } }, ms); });
      try {
        for (let k = 0; k < 40 && !ready; k++) await new Promise(r => setTimeout(r, 250));
        const idx = await fetch('/public/snap/examples/index.json').then(r => r.json()), out = [];
        for (let i = 0; i < Math.min(WALL_N, idx.length) && alive; i++){
          const ex = await fetch('/public/snap/examples/' + idx[i]).then(r => r.json()); ex.__token = 9000 + i;
          const pr = wait('ex' + ex.__token, 25000); send({ name: 'example', ex }); if (!(await pr)) continue;
          const id = ++rid, fr = wait(id, 15000); send({ name: 'frames', id, times: FRAME_T, scale: 0.55, q: 0.82 }); const r = await fr; if (!r) continue;
          const imgs = (await Promise.all(r.frames.map(loadImg))).filter(Boolean); if (!imgs.length) continue;
          if (r.stickers) ex.ui = { ...(ex.ui || {}), stickers: r.stickers };   // 스티커도 사진 값으로 저장
          out.push({ imgs, w: imgs[0].width, h: imgs[0].height, flower: ex.flower, ex }); items = out.slice(); making = t('ui.box.wallMaking', { n: out.length, total: WALL_N }); refreshWall();
        }
        if (out.length === Math.min(WALL_N, idx.length)) wallCache = out.slice();
      } catch (e) { console.warn('포토벽 만들기 실패', e); }
      removeEventListener('message', onM); frame.remove(); wallBusy = null; making = ''; if (alive && tab === 'wall') draw();
    };

    // ---------- 5초 영상 ----------
    let recording = false;
    const saveBlob = (blob, name) => { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 8000); };
    // 한 장 보기에서: 그 사진만 5초 영상으로(움직임을 한 번 재생 → 잠깐 멈춤 → 다시, 를 5초 동안). 크게 보기용 고화질 장면이 있으면 그것으로
    const exportOne = async i => {
      if (recording || !items[i]) return;
      if (!window.MediaRecorder){ toast(t('ui.box.videoNoRec')); return; }
      recording = true; draw();
      try {
        const big = hqDone.get(i) || (await hqGet(i)) || null, fr = big ? big.imgs : items[i].imgs, n = fr.length, k0s = Math.min(3, n - 1);
        let W = fr[0].width, H = fr[0].height; const up = Math.max(1, Math.round(720 / W)); W = W * up; H = H * up; W -= W % 2; H -= H % 2;   // 너무 작으면 정수배로 키움(픽셀 또렷하게)
        const types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'], mime = types.find(x => MediaRecorder.isTypeSupported(x)) || '';
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
        const rec = new MediaRecorder(cv.captureStream(30), mime ? { mimeType: mime, videoBitsPerSecond: 5000000 } : {}), chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
        const stopped = new Promise(r => { rec.onstop = r; }), fps = 8, play = (n - k0s) / fps, cycle = play + 0.7;   // 한 번 재생 + 0.7초 멈춤
        rec.start(200); const t0 = performance.now();
        await new Promise(res => { const loop = () => { const e0 = (performance.now() - t0) / 1000, c = e0 % cycle, k = Math.min(n - 1, k0s + Math.floor(c * fps));
          g.drawImage(fr[k], 0, 0, W, H); if (e0 < 5) requestAnimationFrame(loop); else res(); }; loop(); });
        rec.stop(); await stopped;
        saveBlob(new Blob(chunks, { type: mime || 'video/webm' }), `snap-${String(i + 1).padStart(2, '0')}.${(mime || 'webm').includes('mp4') ? 'mp4' : 'webm'}`); toast(t('ui.box.videoDone1')); savedWhere('video');
      } catch (e) { console.error(e); toast(t('ui.box.videoFail')); }
      recording = false; if (alive) draw();
    };
    const exportVideo = async () => {
      if (recording || !items.length) return;
      if (!window.MediaRecorder){ toast(t('ui.box.videoNoRec')); return; }
      recording = true; draw();
      try {
        const W = 720, H = 1280, types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'], mime = types.find(x => MediaRecorder.isTypeSupported(x)) || '';
        const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
        const rec = new MediaRecorder(cv.captureStream(30), mime ? { mimeType: mime, videoBitsPerSecond: 4000000 } : {}), chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
        const stopped = new Promise(r => { rec.onstop = r; });
        const lay2 = layoutWall(items, H), maxX = Math.max(0, lay2.W - W), x0 = Math.min(maxX, lay ? wall.scrollLeft / Math.max(1, lay.W) * lay2.W : 0), pan = Math.min(W * 0.35, maxX - x0 > 0 ? maxX - x0 : -Math.min(W * 0.35, x0));   // 지금 보던 자리에서 시작해 천천히 옆으로 훑는다
        rec.start(200); const t0 = performance.now();
        await new Promise(res => { const loop = () => {
          const e0 = (performance.now() - t0) / 1000, tf = e0, x = x0 + pan * Math.min(1, e0 / 5);
          g.fillStyle = WBG[wallBg]; g.fillRect(0, 0, W, H);
          lay2.tiles.forEach((p, i) => { const it = items[i], n = it.imgs.length, m = 2 * n - 2 || 1, kk = Math.floor(tf * 9 * (0.7 + (i % 3) * 0.2) + i * 3) % m, im = it.imgs[kk < n ? kk : m - kk];
            if (p.x - x > W || p.x + p.w - x < 0) return;
            g.save(); g.translate(p.x - x + p.w / 2, p.y + p.h / 2); g.rotate((p.rot + Math.sin(e0 * p.sp * 1.4 + p.ph) * 0.35) * Math.PI / 180);
            g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 4; g.drawImage(im, -p.w / 2, -p.h / 2, p.w, p.h); g.restore(); });
          if (e0 < 5) requestAnimationFrame(loop); else res(); }; loop(); });
        rec.stop(); await stopped;
        saveBlob(new Blob(chunks, { type: mime || 'video/webm' }), `photowall.${(mime || 'webm').includes('mp4') ? 'mp4' : 'webm'}`); toast(t('ui.box.videoDone')); savedWhere('video');
      } catch (e) { console.error(e); toast(t('ui.box.videoFail')); }
      recording = false; if (alive) draw();
    };

    const fitWall = () => { const r = ctx.root.getBoundingClientRect(), sh = ctx.root.querySelector('.sheet')?.offsetHeight || 0, top = Math.round(r.height * 0.1); wall.style.top = top + 'px'; wall.style.height = Math.max(120, r.height - sh - top) + 'px'; };

    const arrows = (mid, onL, onR, disL, disR) => el('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'center', gap: '8px' } },
      el('button', { class: 'btn', disabled: !!disL, 'aria-label': 'prev', onclick: onL }, pixIcon('left', 14)), mid, el('button', { class: 'btn', disabled: !!disR, 'aria-label': 'next', onclick: onR }, pixIcon('right', 14)));

    function draw(){
      tabs.replaceChildren(...['bouquet', 'book', 'wall'].map(k => el('button', { class: k === tab ? 'on' : '', onclick: () => { if (tab === k) return; tab = k; vi = null; if (allG) showAll(false); draw(); L.resetCompact(); } }, t('receive.box.tabs.' + k))));
      applyBg(); if (L.bubbleEl && L.bubbleEl.setMini) L.bubbleEl.setMini(tab !== 'book');   // 도감 말풍선은 다른 탭으로 가면 작아졌다가, 돌아오면 커짐
      if (tab !== 'wall'){ closeView(); vi = null; } freezeWall(tab === 'wall' && vi != null); body.replaceChildren(); wall.style.display = tab === 'wall' ? '' : 'none';
      const big = (cls, txt, fn, dis) => el('button', { class: 'btn big ' + cls, style: { width: '100%', marginTop: '8px' }, disabled: !!dis, onclick: fn }, txt);
      if (tab === 'bouquet' && allG){
        st.show(allGG, { ...allCam, sway: false, minDistance: 1, controls: false });
        body.append(el('div', { style: { textAlign: 'center', margin: '2px 0 2px' } }, el('b', {}, t('ui.box.allTitle', { n: group.length })), el('p', { class: 'note', style: { margin: '4px 0 0' } }, t('ui.box.allNote'))));
        body.append(big('primary', t('ui.box.allBack'), () => { showAll(false); draw(); }));
      } else if (tab === 'bouquet'){
        st.show(shelfG, { target: [0, 0.46, 0], camera: [0, 0.6, 2.4], sway: false, minDistance: 1, controls: false });
        body.append(arrows(el('div', { style: { textAlign: 'center' } }, el('b', {}, bqs[bi].userData.meta.name ? t('ui.box.groupOf', { 이름: bqs[bi].userData.meta.name }) : t('ui.box.bouquetOf', { n: bi + 1 })), el('p', { class: 'note', style: { margin: '4px 0 0' } }, t('ui.box.detailLine', { 받은날: t('receive.box.date'), 날짜: new Date().toLocaleDateString(getLang() === 'ko' ? 'ko-KR' : 'en-US'), 선물: (bqs[bi].userData.meta.name ? bqs[bi].userData.meta.gift : d.gift) ? t('ui.box.txt01') : t('ui.box.txt02') }))),
          () => { bi = Math.max(0, bi - 1); snapNow = true; entry(); draw(); }, () => { bi = Math.min(bqs.length - 1, bi + 1); snapNow = true; entry(); draw(); }, bi === 0, bi === bqs.length - 1));
        body.append(el('button', { class: 'btn', style: { width: '100%', marginTop: '8px' }, onclick: () => { focus = !focus; bqVis -= 1.6; draw(); } }, pixIcon(focus ? 'left' : 'right', 14), ' ', focus ? t('ui.box.focusOff') : t('ui.box.focusOn')));
        body.append(big('primary', t('receive.box.again'), () => { if (bqs[bi].userData.meta.name) return ctx.go('receive-g-1-together');   // 함께 받은 다발은 함께 받기 화면부터 다시
          rx.cardRead = false; rx.giftOpened = false; ctx.go('receive-1-look'); }));
        if (group.length > 1) body.append(big('', t('ui.box.allTogether'), () => { focus = false; showAll(true); draw(); }));   // 함께 받은 다발이 있으면: 모아 보기
        if (!state.replySent) body.append(big('', t('ui.box.sendThanks'), () => { setMode('single'); update(s2 => { s2.reply = true; }); ctx.go('send-1-flowers'); }));
      } else if (tab === 'book'){
        const f = list[ci], own = owned.has(f.id), go = k => { ci = (ci + k + list.length) % list.length; draw(); };
        st.show(flowerObj(f), { target: [0, 1.26, 0], camera: [0.1, 1.28, 1.5], sway: false, minDistance: 0.6, autoRotate: 2.2 });
        L.say(own ? t('receive.box.meaning', { 뜻: `${f.meaning}` }) : t('ui.box.lockedPic'));
        const n = list.filter(x => owned.has(x.id)).length;
        body.append(arrows(el('div', { style: { textAlign: 'center' } }, el('b', {}, own ? f.name : t('ui.box.locked')), el('p', { class: 'note', style: { margin: '2px 0 0' } }, t('receive.box.book', { total: list.length, n }))), () => go(-1), () => go(1)),
          el('div', { class: 'bx-bar' }, el('b', { style: { width: Math.round(n / list.length * 100) + '%' } })),
          el('div', { class: 'chips' }, ...list.map((x, i) => chip(owned.has(x.id) ? x.name : t('ui.box.locked'), { dot: owned.has(x.id) ? x.dot : '#9aa', cls: (i === ci ? 'sel ' : '') + (owned.has(x.id) ? '' : 'locked'), onclick: () => { ci = i; draw(); } }))));
      } else {
        st.show(new THREE.Group(), { target: [0, 0.5, 0], camera: [0, 0.6, 2.8], sway: false, controls: false });
        fitWall(); if (!lay || !wallIn.childNodes.length || Math.abs(lay.H - wall.clientHeight) > 8) buildWall();
        if (vi != null && items[vi]){
          body.append(el('p', { class: 'note', style: { margin: '0 0 4px', textAlign: 'center' } }, `${vi + 1} / ${items.length}`),
            big('primary', recording ? t('ui.box.savingVideo') : t('ui.box.saveOne'), () => exportOne(vi), recording),
            ...(items[vi].flower != null ? [big('', t('ui.box.seeFlower'), () => { vi = null; tab = 'bouquet'; draw(); })] : []),
            ...(items[vi].kept ? [big('', t('ui.snapKeep.remove'), () => { unkeep(items[vi].kept); items.splice(vi, 1); vi = null; toast(t('ui.snapKeep.removed')); buildWall(); draw(); })] : []),   // 내가 붙인 스냅만 뗄 수 있음
            big('', t('common.close'), () => { vi = null; draw(); }));
          buildView();
        } else {
          closeView();
          const BGN = [t('ui.snap.txt02'), t('ui.snap.txt03'), t('ui.snap.txt04'), t('ui.snap.txt05'), t('ui.snap.txt06'), t('ui.snap.txt07')];
          body.append(arrows(el('p', { class: 'note', style: { margin: 0, textAlign: 'center', flex: 1 } }, making || t('ui.box.wallNote')), () => scrollWall(-1), () => scrollWall(1)),
            el('div', { class: 'swrow', style: { justifyContent: 'center', margin: '8px 0' } }, ...WBG.map((c, i) => el('button', { class: 'sw' + (wallBg === i ? ' on' : ''), style: { background: c }, 'aria-label': t('ui.snap.aria01') + BGN[i], onclick: () => { wallBg = i; draw(); } }))),
            el('div', { class: 'row', style: { gap: '8px' } }, el('button', { class: 'btn big', style: { flex: 1 }, disabled: !items.length, onclick: () => items.length && openView(nearest()) }, pixIcon('right', 14), ' ', t('ui.box.viewBig')),
              el('button', { class: 'btn big primary', style: { flex: 2 }, disabled: recording || !items.length, onclick: exportVideo }, recording ? t('ui.box.savingVideo') : t('ui.box.saveVideo'))));
        }
        makeWall();
      }
    }
    const sheet = L.addSheet([tabs, body], {});
    const ro = new ResizeObserver(() => { if (tab === 'wall'){ fitWall(); if (lay && Math.abs(lay.H - wall.clientHeight) > 8) buildWall(); if (vi != null && viewEl && viewEl._place) viewEl._place(); } }); ro.observe(sheet);
    draw();
    const preT = setTimeout(makeWall, 400);
    return () => { clearTimeout(perkT); st.controls.maxDistance = 5; clearTimeout(preT); alive = false; clearInterval(fiTimer); closeView(); redo.remove(); removeEventListener('message', hqMsg); if (hqFrame) hqFrame.remove(); tab = 'bouquet'; applyBg(); ro.disconnect(); offs.forEach(f => f && f()); spark.dispose(); bf.dispose(); wall.remove(); style.remove(); L.dispose(); };
  },
};
