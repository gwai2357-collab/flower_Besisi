// R4 보관함(회원 전용이라 유리돔 없음): 꽃다발 / 도감 / 포토벽 세 탭. 세 탭 모두 좌우 버튼으로 하나씩 넘겨 본다.
//  · 꽃다발: 내 캐릭터와 받은 다발들(좌우로 넘김), 고른 다발 위에 반짝이·나비. [다시 받아 보기] [답례 보내기]
//  · 도감: 포장 없이 꽃 한 송이가 화면 가득 돌고, 꽃말은 말풍선으로 자동 표시. 아래는 꾸미기 화면과 같은 칩 목록
//  · 포토벽: 포토부스 벽처럼 사진이 빽빽하게 조금씩 기울어 붙어 있고 옆으로 넘겨 본다. 5초 영상으로 저장 가능
import * as THREE from 'three';
import { el, toast } from '../ui.js';
import { t, getLang } from '../strings.js';
import { layout, chip, pixIcon } from './_kit.js';
import { bouquetObj, charObj, DEFAULT_LOOK, DEMO_SINGLE } from '../scene3d/previews.js';
import { createSparkles } from '../scene3d/sparkle.js';
import { createButterflies } from '../scene3d/butterflies.js';
import { CATALOG, byId } from '../data/flowers.js';
import { newFlowerItem, state, setMode, update } from '../state.js';
import { getData, rx } from './receive-kit.js';

const WALL_N = 16;                 // 벽에 붙이는 사진 수
const FRAME_T = Array.from({ length: 13 }, (_, i) => 0.7 + i * 0.17);   // 한 사진에서 뽑는 순간들(초): 움직이는 구간을 촘촘히
let wallCache = null;              // 한 번 만든 벽 사진(화면을 다시 열어도 바로 보이게): [{ imgs:[Image], w, h }]
let wallBusy = null;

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
    let tab = 'bouquet', alive = true;
    const owned = new Set(d.items.map(i => i.flower));   // 받은 다발에 들어 있던 꽃 = 모은 꽃
    const list = CATALOG.filter(f => f.tab !== 'foliage').slice(0, 24);
    let ci = Math.max(0, list.findIndex(f => owned.has(f.id)));
    const tabs = el('div', { class: 'tabs' }), body = el('div');
    const style = el('style', {}, `.bx-bar{height:12px;border:2px solid #000;border-radius:3px;background:#fff;margin:6px 0 8px;overflow:hidden}.bx-bar b{display:block;height:100%;background:#2f3a3a}
.bx-wall{position:absolute;left:0;right:0;z-index:1;overflow-x:auto;overflow-y:hidden;pointer-events:auto;scrollbar-width:none;background:#eceae4 radial-gradient(rgba(0,0,0,.07) 1px,transparent 1.4px) 0 0/6px 6px;box-shadow:inset 0 8px 14px -10px rgba(0,0,0,.4)}
.bx-wall::-webkit-scrollbar{display:none}
.bx-wall .tile{position:absolute;display:block;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.35);overflow:hidden}
.bx-wall .tile canvas{width:100%;height:100%;display:block}
@keyframes bxsway{from{transform:rotate(calc(var(--r) - .9deg)) translateY(-1px)}to{transform:rotate(calc(var(--r) + .9deg)) translateY(2px)}}
.bx-wall .tile{animation:bxsway var(--d) ease-in-out infinite alternate}
.bx-wall .tile.wait{background:#f6f6f2;opacity:.55}
.bx-zoom{position:absolute;inset:0;z-index:50;background:rgba(20,22,22,.78);display:flex;align-items:center;justify-content:center}
.bx-zoom img{max-width:84%;max-height:86%;box-shadow:0 6px 22px rgba(0,0,0,.6)}`);
    document.head.append(style);
    const offs = [];

    // ---------- 꽃다발 탭: 내 캐릭터(왼쪽 고정) + 받은 다발들(좌우로 넘김) ----------
    const me = charObj(state.character.look || DEFAULT_LOOK(), { items: DEMO_SINGLE, wrap: 'kraft' }); me.position.set(-0.36, 0, 0.05); me.scale.setScalar(0.56);
    const bqs = [0, 1, 2].map(k => { const b = bouquetObj(d.items.map((x, j) => ({ ...x, seed: x.seed + k * 13 + j })), d.wrap); b.position.set(k * 1.5, 0, 0); b.scale.setScalar(0.7); return b; });
    const shelfG = new THREE.Group(), bqG = new THREE.Group(); bqG.position.x = 0.32; bqs.forEach(b => bqG.add(b)); shelfG.add(me, bqG);
    let bi = 0, shelfX = 0; const SP = 1.5;
    const spark = createSparkles(st, out => out.set(0.32 - shelfX + (Math.random() - 0.5) * 0.9, 0.2 + Math.random() * 1.2, 0.35), { count: 5, size: [0.03, 0.09] });
    const bf = createButterflies(st, out => out.set(0.32 - shelfX, 0.9, 0), { count: 2, radius: 0.5 });
    offs.push(st.onFrame((dt, tm) => {
      if (tab !== 'bouquet'){ spark.step(tm, false); bf.step(tm, false); return; }
      const k = Math.min(1, dt * 8); shelfX += ((-bi * SP) - shelfX) * k; bqG.position.x = 0.32 + shelfX;
      bqs.forEach((b, j) => { const want = j === bi ? 0.95 : 0.7; b.scale.setScalar(b.scale.x + (want - b.scale.x) * k); });
      spark.step(tm, true); bf.step(tm, true);
    }));

    // ---------- 도감: 포장 없이 꽃 한 송이 ----------
    const silhouette = o => { const dark = new THREE.MeshBasicMaterial({ color: 0x2b3030 }); o.traverse(m => { if (m.isMesh) m.material = dark; }); return o; };
    const flowerObj = f => { const it = newFlowerItem(f.id), g = bouquetObj([it], 'none'); const bb = new THREE.Box3().setFromObject(g); g.position.y -= bb.min.y; const w = new THREE.Group(); w.add(g); const h = Math.max(0.2, bb.max.y - bb.min.y); w.scale.setScalar(Math.min(1.9, 0.8 / h)); return owned.has(f.id) ? w : silhouette(w); };

    // ---------- 포토벽 ----------
    const wall = el('div', { class: 'bx-wall' }), wallIn = el('div', { style: { position: 'relative', height: '100%' } }); wall.append(wallIn); wall.style.display = 'none';
    ctx.root.append(wall);
    let items = wallCache ? wallCache.slice() : [], making = '', fT = 0, lay = null;
    const buildWall = () => {
      const H = Math.max(120, wall.clientHeight), pad = new Array(Math.max(0, WALL_N - items.length)).fill({ w: 236, h: 520 });
      lay = layoutWall(items.concat(pad), H); lay.H = H; wallIn.style.width = Math.round(lay.W) + 'px';
      wallIn.replaceChildren(...lay.tiles.map((p, i) => {
        const has = i < items.length, tile = el('button', { class: 'tile' + (has ? '' : ' wait'), style: { left: p.x + 'px', top: p.y + 'px', width: p.w + 'px', height: p.h + 'px', '--r': p.rot + 'deg', '--d': (2.4 + (i % 5) * 0.45) + 's', border: 0, padding: 0, zIndex: String(i % 3) }, onclick: () => has && zoomIn(i) });
        if (has){ const im = items[i].imgs[0], cv = el('canvas', { width: im.width, height: im.height }); cv.getContext('2d').drawImage(im, 0, 0); tile.append(cv); tile._cv = cv; tile._k = 0; }
        return tile;
      }));
    };
    const zoomIn = i => { const z = el('div', { class: 'bx-zoom', onclick: () => z.remove() }, el('img', { src: items[i].imgs[0].src, alt: '' })); ctx.root.append(z); };
    // 사진마다 시간차·속도를 달리해 프레임을 왕복 재생한다(캔버스에 미리 받아 둔 장면을 덧그림: 가볍고 끊기지 않음)
    const fiTimer = setInterval(() => { if (tab !== 'wall' || !alive || document.hidden) return; fT++; const box = wall.getBoundingClientRect();
      wallIn.childNodes.forEach((tile, i) => { const it = items[i]; if (!it || !tile._cv) return; const r = tile.getBoundingClientRect(); if (r.right < box.left || r.left > box.right) return;   // 화면 밖은 건너뜀
        const n = it.imgs.length, m = 2 * n - 2 || 1, k0 = Math.floor(fT * (0.7 + (i % 3) * 0.2) + i * 3) % m, k = k0 < n ? k0 : m - k0; if (k === tile._k) return; tile._k = k; tile._cv.getContext('2d').drawImage(it.imgs[k], 0, 0); }); }, 110);
    const scrollWall = dir => wall.scrollBy({ left: dir * wall.clientWidth * 0.6, behavior: 'smooth' });

    // 벽 사진 만들기: 보이지 않는 사진 엔진 하나에 예시 사진을 차례로 올려 여러 순간을 뽑는다
    const makeWall = async () => {
      if (wallCache || wallBusy) return;
      wallBusy = true; making = t('ui.box.wallMaking', { n: 0, total: WALL_N }); draw();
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
          out.push({ imgs, w: r.w, h: r.h }); items = out.slice(); making = t('ui.box.wallMaking', { n: out.length, total: WALL_N }); if (alive){ buildWall(); draw(); }
        }
        if (out.length === Math.min(WALL_N, idx.length)) wallCache = out.slice();
      } catch (e) { console.warn('포토벽 만들기 실패', e); }
      removeEventListener('message', onM); frame.remove(); wallBusy = null; making = ''; if (alive) draw();
    };

    // ---------- 5초 영상 ----------
    let recording = false;
    const saveBlob = (blob, name) => { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 8000); };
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
          g.fillStyle = '#eceae4'; g.fillRect(0, 0, W, H);
          lay2.tiles.forEach((p, i) => { const it = items[i], n = it.imgs.length, m = 2 * n - 2 || 1, kk = Math.floor(tf * 9 * (0.7 + (i % 3) * 0.2) + i * 3) % m, im = it.imgs[kk < n ? kk : m - kk];
            if (p.x - x > W || p.x + p.w - x < 0) return;
            g.save(); g.translate(p.x - x + p.w / 2, p.y + p.h / 2); g.rotate((p.rot + Math.sin(e0 * p.sp * 1.4 + p.ph) * 0.35) * Math.PI / 180);
            g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 4; g.drawImage(im, -p.w / 2, -p.h / 2, p.w, p.h); g.restore(); });
          if (e0 < 5) requestAnimationFrame(loop); else res(); }; loop(); });
        rec.stop(); await stopped;
        saveBlob(new Blob(chunks, { type: mime || 'video/webm' }), `photowall.${(mime || 'webm').includes('mp4') ? 'mp4' : 'webm'}`); toast(t('ui.box.videoDone'));
      } catch (e) { console.error(e); toast(t('ui.box.videoFail')); }
      recording = false; if (alive) draw();
    };

    const fitWall = () => { const r = ctx.root.getBoundingClientRect(), sh = ctx.root.querySelector('.sheet')?.offsetHeight || 0, top = Math.round(r.height * 0.1); wall.style.top = top + 'px'; wall.style.height = Math.max(120, r.height - sh - top) + 'px'; };

    const arrows = (mid, onL, onR, disL, disR) => el('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'center', gap: '8px' } },
      el('button', { class: 'btn', disabled: !!disL, 'aria-label': 'prev', onclick: onL }, pixIcon('left', 14)), mid, el('button', { class: 'btn', disabled: !!disR, 'aria-label': 'next', onclick: onR }, pixIcon('right', 14)));

    function draw(){
      tabs.replaceChildren(...['bouquet', 'book', 'wall'].map(k => el('button', { class: k === tab ? 'on' : '', onclick: () => { if (tab === k) return; tab = k; draw(); L.resetCompact(); } }, t('receive.box.tabs.' + k))));
      body.replaceChildren(); wall.style.display = tab === 'wall' ? '' : 'none';
      const big = (cls, txt, fn, dis) => el('button', { class: 'btn big ' + cls, style: { width: '100%', marginTop: '8px' }, disabled: !!dis, onclick: fn }, txt);
      if (tab === 'bouquet'){
        st.show(shelfG, { target: [0, 0.62, 0], camera: [0, 0.72, 2.4], sway: false, minDistance: 1, controls: false });
        body.append(arrows(el('div', { style: { textAlign: 'center' } }, el('b', {}, t('ui.box.bouquetOf', { n: bi + 1 })), el('p', { class: 'note', style: { margin: '4px 0 0' } }, t('ui.box.detailLine', { 받은날: t('receive.box.date'), 날짜: new Date().toLocaleDateString(getLang() === 'ko' ? 'ko-KR' : 'en-US'), 선물: d.gift ? t('ui.box.txt01') : t('ui.box.txt02') }))),
          () => { bi = Math.max(0, bi - 1); draw(); }, () => { bi = Math.min(bqs.length - 1, bi + 1); draw(); }, bi === 0, bi === bqs.length - 1));
        body.append(big('primary', t('receive.box.again'), () => { rx.cardRead = false; rx.giftOpened = false; ctx.go('receive-1-look'); }));
        if (!state.replySent) body.append(big('', t('ui.box.sendThanks'), () => { setMode('single'); update(s2 => { s2.reply = true; }); ctx.go('send-1-flowers'); }));
      } else if (tab === 'book'){
        const f = list[ci], own = owned.has(f.id), go = k => { ci = (ci + k + list.length) % list.length; draw(); };
        st.show(flowerObj(f), { target: [0, 0.6, 0], camera: [0.1, 0.62, 1.5], sway: false, minDistance: 0.6, autoRotate: 2.2 });
        L.say(own ? t('receive.box.meaning', { 뜻: `${f.meaning}` }) : t('ui.box.lockedPic'));
        const n = list.filter(x => owned.has(x.id)).length;
        body.append(arrows(el('div', { style: { textAlign: 'center' } }, el('b', {}, own ? f.name : t('ui.box.locked')), el('p', { class: 'note', style: { margin: '2px 0 0' } }, t('receive.box.book', { total: list.length, n }))), () => go(-1), () => go(1)),
          el('div', { class: 'bx-bar' }, el('b', { style: { width: Math.round(n / list.length * 100) + '%' } })),
          el('div', { class: 'chips' }, ...list.map((x, i) => chip(owned.has(x.id) ? x.name : t('ui.box.locked'), { dot: owned.has(x.id) ? x.dot : '#9aa', cls: (i === ci ? 'sel ' : '') + (owned.has(x.id) ? '' : 'locked'), onclick: () => { ci = i; draw(); } }))));
      } else {
        st.show(new THREE.Group(), { target: [0, 0.5, 0], camera: [0, 0.6, 2.8], sway: false, controls: false });
        fitWall(); if (!lay || !wallIn.childNodes.length) buildWall();
        body.append(arrows(el('p', { class: 'note', style: { margin: 0, textAlign: 'center', flex: 1 } }, making || t('ui.box.wallNote')), () => scrollWall(-1), () => scrollWall(1)),
          big('primary', recording ? t('ui.box.savingVideo') : t('ui.box.saveVideo'), exportVideo, recording || !items.length));
        makeWall();
      }
    }
    const sheet = L.addSheet([tabs, body], { grab: false });
    const ro = new ResizeObserver(() => { if (tab === 'wall'){ fitWall(); if (lay && Math.abs(lay.H - wall.clientHeight) > 8) buildWall(); } }); ro.observe(sheet);
    draw();
    return () => { alive = false; clearInterval(fiTimer); ro.disconnect(); offs.forEach(f => f && f()); spark.dispose(); bf.dispose(); wall.remove(); style.remove(); ctx.root.querySelectorAll('.bx-zoom').forEach(x => x.remove()); L.dispose(); };
  },
};
