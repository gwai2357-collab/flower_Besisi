// R4 보관함(회원 전용이라 유리돔 없음): 꽃다발 선반 / 도감 / 포토벽 세 탭.
//  · 꽃다발: 받은 다발들을 좌우로 넘겨 보고, 고른 다발 위에 반짝이·나비. [다시 받아 보기] [답례 보내기]
//  · 도감: 모은 꽃 진행 바 + 카드 격자(못 모은 꽃은 그림자), 카드를 누르면 한 송이를 크게(나비·꽃말)
//  · 포토벽: 포토부스 벽처럼 사진이 빽빽하게 조금씩 기울어 붙어 있고, 사진마다 천천히 움직인다. 5초 영상으로 저장 가능
import * as THREE from 'three';
import { el, toast } from '../ui.js';
import { t, getLang } from '../strings.js';
import { layout, pixIcon } from './_kit.js';
import { bouquetObj } from '../scene3d/previews.js';
import { createSparkles } from '../scene3d/sparkle.js';
import { createButterflies } from '../scene3d/butterflies.js';
import { CATALOG, byId } from '../data/flowers.js';
import { newFlowerItem, state, setMode, update } from '../state.js';
import { getData, rx } from './receive-kit.js';

const WALL_N = 10;                 // 벽에 붙이는 사진 수
const FRAME_T = [10, 2.3, 2.7, 3.1, 3.5, 3.9];   // 한 사진에서 뽑는 순간들(초): 첫째는 움직임이 끝난 최종 모습
let wallCache = null;              // 한 번 만든 벽 사진(화면을 다시 열어도 바로 보이게): [{ imgs:[Image], w, h }]
let wallBusy = null;

// 사진 하나의 자리를 정한다(폭 W 기준): 4열, 가장 낮은 열에 쌓되 서로 겹치고 조금씩 기울어짐(같은 결과가 항상 나오는 난수)
export function layoutWall(items, W){
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const cols = 4, cw = W * 0.31, heights = new Array(cols).fill(W * 0.02), out = [];
  items.forEach(it => {
    const w = cw * (0.92 + rnd() * 0.16), h = w * it.h / it.w;
    let c = 0; for (let k = 1; k < cols; k++) if (heights[k] < heights[c] - 1) c = k;
    const x = c * (W - cw) / (cols - 1) + (rnd() - 0.5) * W * 0.03, y = heights[c] - (heights[c] > W * 0.05 ? h * 0.1 : 0) + (rnd() - 0.5) * W * 0.02;
    heights[c] = y + h;   // 다음 사진이 10% 가량 겹쳐 올라온다
    out.push({ x, y, w, h, rot: (rnd() - 0.5) * 10.5, ph: rnd() * 6, sp: 0.7 + rnd() * 0.6 });
  });
  return { tiles: out, H: Math.max(...heights) + W * 0.1 };
}

const loadImg = url => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });

export default {
  id: 'receive-4-box', flow: 'receive', title: t('ui.box.title01'),
  mount(ctx){
    const d = getData(ctx), st = ctx.stage, L = layout(ctx, '');
    let tab = 'bouquet', cur = null, alive = true;
    const owned = new Set(d.items.map(i => i.flower));   // 받은 다발에 들어 있던 꽃 = 모은 꽃
    const list = CATALOG.filter(f => f.tab !== 'foliage').slice(0, 24);
    const tabs = el('div', { class: 'tabs' }), body = el('div');
    const style = el('style', {}, `.bx-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:10px}
.bx-card{aspect-ratio:1/1;border:2px solid #000;border-radius:var(--r-s);background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font:inherit;font-size:11px;padding:2px;box-shadow:0 2px 0 #000}
.bx-card i{width:46%;aspect-ratio:1/1;border-radius:50%;border:2px solid #000;display:block}
.bx-card.lock{background:#d9dcdc;color:#777}.bx-card.lock i{background:#9aa !important;border-color:#777}
.bx-bar{height:12px;border:2px solid #000;border-radius:3px;background:#fff;margin:6px 0 2px;overflow:hidden}.bx-bar b{display:block;height:100%;background:#2f3a3a}
.bx-wall{position:absolute;left:0;right:0;z-index:1;overflow-y:auto;overflow-x:hidden;pointer-events:auto;background:#eceae4 radial-gradient(rgba(0,0,0,.07) 1px,transparent 1.4px) 0 0/6px 6px;box-shadow:inset 0 8px 14px -10px rgba(0,0,0,.4)}
.bx-wall .tile{position:absolute;display:block;background:#fff;box-shadow:0 3px 8px rgba(0,0,0,.35);overflow:hidden}
.bx-wall .tile img{width:100%;height:100%;display:block}
.bx-wall .tile.wait{background:#f6f6f2;opacity:.55}
.bx-zoom{position:absolute;inset:0;z-index:50;background:rgba(20,22,22,.78);display:flex;align-items:center;justify-content:center}
.bx-zoom img{max-width:84%;max-height:86%;box-shadow:0 6px 22px rgba(0,0,0,.6)}`);
    document.head.append(style);
    const offs = [];

    // ---------- 꽃다발 탭 ----------
    const bqs = [0, 1, 2].map(k => { const b = bouquetObj(d.items.map((x, j) => ({ ...x, seed: x.seed + k * 13 + j })), d.wrap); b.scale.setScalar(0.95); b.position.set(k * 1.5, 0, 0); return b; });
    const shelfG = new THREE.Group(); bqs.forEach(b => shelfG.add(b));
    let bi = 0, shelfX = 0; const SP = 1.5;
    const spark = createSparkles(st, out => out.set(-shelfX + (Math.random() - 0.5) * 0.9, 0.2 + Math.random() * 1.2, 0.35), { count: 5, size: [0.03, 0.09] });
    const bf = createButterflies(st, out => out.set(-shelfX, 0.9, 0), { count: 2, radius: 0.5 });
    offs.push(st.onFrame((dt, tm) => {
      if (tab !== 'bouquet' && !(tab === 'book' && cur)){ spark.step(tm, false); bf.step(tm, false); return; }
      if (tab === 'bouquet'){ shelfX += ((-bi * SP) - shelfX) * Math.min(1, dt * 8); shelfG.position.x = shelfX; bqs.forEach((b, k) => { b.scale.setScalar(b.scale.x + (0.95 * (k === bi ? 1 : 0.8) - b.scale.x) * Math.min(1, dt * 8)); }); }
      spark.step(tm, true); bf.step(tm, true);
    }));
    const flowerObj = id => { const b = bouquetObj([newFlowerItem(byId[id].id)], 'kraft'); b.scale.setScalar(1.3); return b; };

    // ---------- 포토벽 ----------
    const wall = el('div', { class: 'bx-wall' }), wallIn = el('div', { style: { position: 'relative', width: '100%' } }); wall.append(wallIn); wall.style.display = 'none';
    ctx.root.append(wall);
    let items = wallCache ? wallCache.slice() : [], making = '', fT = 0, lay = null;
    const WW = () => Math.max(200, wall.clientWidth || ctx.root.clientWidth);
    const buildWall = () => {
      const W = WW(), pad = new Array(Math.max(0, WALL_N - items.length)).fill({ w: 236, h: 520 });
      lay = layoutWall(items.concat(pad), W); wallIn.style.height = Math.round(lay.H) + 'px';
      wallIn.replaceChildren(...lay.tiles.map((p, i) => {
        const has = i < items.length, tile = el('button', { class: 'tile' + (has ? '' : ' wait'), style: { left: p.x + 'px', top: p.y + 'px', width: p.w + 'px', height: p.h + 'px', transform: `rotate(${p.rot}deg)`, border: 0, padding: 0, zIndex: String(i % 3) }, onclick: () => has && zoomIn(i) });
        if (has){ const im = el('img', { src: items[i].imgs[0].src, alt: '' }); tile.append(im); tile._im = im; }
        return tile;
      }));
    };
    const zoomIn = i => { const z = el('div', { class: 'bx-zoom', onclick: () => z.remove() }, el('img', { src: items[i].imgs[0].src, alt: '' })); ctx.root.append(z); };
    // 사진마다 시간차를 두고 천천히 프레임을 넘긴다(왕복)
    const fiTimer = setInterval(() => { if (tab !== 'wall' || !alive) return; fT++; wallIn.childNodes.forEach((tile, i) => { const it = items[i]; if (!it || !tile._im) return; const n = it.imgs.length, m = 2 * n - 2 || 1, k = Math.floor((fT + i * 2) / 2) % m; tile._im.src = it.imgs[k < n ? k : m - k].src; }); }, 450);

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
        const lay2 = layoutWall(items, W), y0 = Math.min(Math.max(0, lay2.H - H), lay ? wall.scrollTop / Math.max(1, lay.H) * lay2.H : 0);   // 지금 보고 있는 위치부터 담는다
        rec.start(200); const t0 = performance.now();
        await new Promise(res => { const loop = () => {
          const e0 = (performance.now() - t0) / 1000, tf = Math.floor(e0 * 2.2);
          g.fillStyle = '#eceae4'; g.fillRect(0, 0, W, H);
          lay2.tiles.forEach((p, i) => { const it = items[i], n = it.imgs.length, m = 2 * n - 2 || 1, kk = Math.floor((tf + i * 2) / 2) % m, im = it.imgs[kk < n ? kk : m - kk];
            g.save(); g.translate(p.x + p.w / 2, p.y - y0 + p.h / 2); g.rotate((p.rot + Math.sin(e0 * p.sp * 1.4 + p.ph) * 0.35) * Math.PI / 180);
            g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 4; g.drawImage(im, -p.w / 2, -p.h / 2, p.w, p.h); g.restore(); });
          if (e0 < 5) requestAnimationFrame(loop); else res(); }; loop(); });
        rec.stop(); await stopped;
        saveBlob(new Blob(chunks, { type: mime || 'video/webm' }), `photowall.${(mime || 'webm').includes('mp4') ? 'mp4' : 'webm'}`); toast(t('ui.box.videoDone'));
      } catch (e) { console.error(e); toast(t('ui.box.videoFail')); }
      recording = false; if (alive) draw();
    };

    const fitWall = () => { const r = ctx.root.getBoundingClientRect(), sh = ctx.root.querySelector('.sheet')?.offsetHeight || 0; wall.style.top = Math.round(r.height * 0.07) + 'px'; wall.style.height = Math.max(120, r.height - sh - r.height * 0.07) + 'px'; };

    function draw(){
      tabs.replaceChildren(...['bouquet', 'book', 'wall'].map(k => el('button', { class: k === tab ? 'on' : '', onclick: () => { if (tab === k) return; tab = k; cur = null; draw(); L.resetCompact(); } }, t('receive.box.tabs.' + k))));
      body.replaceChildren(); wall.style.display = tab === 'wall' ? '' : 'none';
      const big = (cls, txt, fn, dis) => el('button', { class: 'btn big ' + cls, style: { width: '100%', marginTop: '8px' }, disabled: !!dis, onclick: fn }, txt);
      if (tab === 'bouquet'){
        shelfG.position.x = shelfX; st.show(shelfG, { target: [0, 0.6, 0], camera: [0, 0.75, 2.7], sway: false, minDistance: 1, controls: false });
        body.append(el('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'center' } },
          el('button', { class: 'btn', disabled: bi === 0, onclick: () => { bi = Math.max(0, bi - 1); draw(); } }, pixIcon('left', 14)),
          el('div', { style: { textAlign: 'center' } }, el('b', {}, t('ui.box.bouquetOf', { n: bi + 1 })), el('p', { class: 'note', style: { margin: '4px 0 0' } }, t('ui.box.detailLine', { 받은날: t('receive.box.date'), 날짜: new Date().toLocaleDateString(getLang() === 'ko' ? 'ko-KR' : 'en-US'), 선물: d.gift ? t('ui.box.txt01') : t('ui.box.txt02') }))),
          el('button', { class: 'btn', disabled: bi === bqs.length - 1, onclick: () => { bi = Math.min(bqs.length - 1, bi + 1); draw(); } }, pixIcon('right', 14))));
        body.append(big('primary', t('receive.box.again'), () => { rx.cardRead = false; rx.giftOpened = false; ctx.go('receive-1-look'); }));
        if (!state.replySent) body.append(big('', t('ui.box.sendThanks'), () => { setMode('single'); update(s2 => { s2.reply = true; }); ctx.go('send-1-flowers'); }));
      } else if (tab === 'book'){
        if (cur){
          const f = byId[cur], i = list.findIndex(x => x.id === cur), pick = id => { cur = id; draw(); };
          st.show(flowerObj(cur), { target: [0, 0.35, 0], camera: [0.1, 0.55, 1.5], sway: true, minDistance: 0.6 });
          L.say(t('receive.box.meaning', { 뜻: `${f.meaning}` }));
          body.append(el('div', { class: 'row', style: { justifyContent: 'space-between', alignItems: 'center' } },
            el('button', { class: 'btn', onclick: () => pick(list[(i - 1 + list.length) % list.length].id) }, pixIcon('left', 14)), el('b', {}, f.name),
            el('button', { class: 'btn', onclick: () => pick(list[(i + 1) % list.length].id) }, pixIcon('right', 14))),
            big('', t('common.close'), () => { cur = null; draw(); }));
        } else {
          st.show(new THREE.Group(), { target: [0, 0.5, 0], camera: [0, 0.6, 2.8], sway: false, controls: false });
          const n = list.filter(f => owned.has(f.id)).length;
          body.append(el('b', {}, t('receive.box.book', { total: list.length, n })), el('div', { class: 'bx-bar' }, el('b', { style: { width: Math.round(n / list.length * 100) + '%' } })),
            el('div', { class: 'bx-grid' }, ...list.map(f => { const own = owned.has(f.id);
              return el('button', { class: 'bx-card' + (own ? '' : ' lock'), onclick: () => own ? (cur = f.id, draw()) : toast(t('ui.box.lockedPic')) }, el('i', { style: { background: f.dot || '#ccc' } }), el('span', {}, own ? f.name : t('ui.box.locked'))); })));
        }
      } else {
        st.show(new THREE.Group(), { target: [0, 0.5, 0], camera: [0, 0.6, 2.8], sway: false, controls: false });
        fitWall(); if (!lay || !wallIn.childNodes.length) buildWall();
        body.append(el('p', { class: 'note', style: { margin: '0 0 6px' } }, making || t('ui.box.wallNote')),
          big('primary', recording ? t('ui.box.savingVideo') : t('ui.box.saveVideo'), exportVideo, recording || !items.length));
        makeWall();
      }
    }
    const sheet = L.addSheet([tabs, body], { grab: false });
    const ro = new ResizeObserver(() => { if (tab === 'wall') fitWall(); }); ro.observe(sheet);
    draw();
    return () => { alive = false; clearInterval(fiTimer); ro.disconnect(); offs.forEach(f => f && f()); spark.dispose(); bf.dispose(); wall.remove(); style.remove(); ctx.root.querySelectorAll('.bx-zoom').forEach(x => x.remove()); L.dispose(); };
  },
};
