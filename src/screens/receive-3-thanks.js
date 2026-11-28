// R3 답례 (가입 없이도 가능): 한 송이 답례하기(꽃 고르기 재사용, 메인 꽃 1개) / 감사 스냅 찍기 / 보관함 가기
// 화면 위에는 메인 화면처럼 예시 꽃다발(송이다발만)이 3~5초마다 바뀌며 계속 돌고, 꽃 이름 미니 말풍선이 같은 규칙으로 뜬다.
import { sfx } from '../sound.js';
import { el } from '../ui.js';
import { t } from '../strings.js';
import { layout } from './_kit.js';
import { loadFlowerExamples, flowerObj } from '../scene3d/previews.js';
import { bubble } from '../scene3d/cloud.js';
import { createSparkles } from '../scene3d/sparkle.js';
import { WARM } from '../data/warm-texts.js';
import { state, setMode, update } from '../state.js';
import { getData } from './receive-kit.js';
import { loadGroupBig, paint, fitPx } from './group-wall.js';
import { startReply } from './reply-guard.js';
import { sentSnap } from './snap-keep.js';
import { together } from './together-kit.js';

export default {
  id: 'receive-3-thanks', flow: 'receive', title: t('ui.thanks.title01'),
  mount(ctx){
    getData(ctx);
    const rd = getData(ctx), isReply = !!(rd && rd.reply);   // 답례 링크로 받은 경우
    const st = ctx.stage, THREE = st.THREE, L = layout(ctx, t(isReply ? 'receive.thanks.replyBubble' : 'receive.thanks.bubble'));
    // "받은 마음에 답해 볼까요?" 말풍선은 작아진 뒤 10초 쉬었다가 다시 나오기를 계속 되풀이한다(메인의 TIP 말풍선과 같은 방식, 눌러서 펼쳐 둔 동안은 기다림)
    let bubbleT = 0;
    const bubbleMo = new MutationObserver(() => {
      clearTimeout(bubbleT);
      if (!L.bubbleEl.classList.contains('mini')) return;
      bubbleT = setTimeout(() => { if (alive){ L.bubbleEl.__autoMs = 4000; L.say(t('receive.thanks.bubble')); } }, 10000);
    });
    bubbleMo.observe(L.bubbleEl, { attributes: true, attributeFilter: ['class'] });
    const BIG = { target: [0, 0.8, 0], camera: [0.1, 0.8, 1.35] }, SMALL_LIFT = -0.04;   // 패널이 낮아져서 메인보다 조금 아래(너무 내려가지 않게)
    let alive = true, cur = null, exs = [], order = [], n = 0, timer = 0, tagTimer = 0, burstTimer = 0;
    let rcCache = null, rcT = 0; const canvasRect = () => { const n = performance.now(); if (!rcCache || n - rcT > 300){ rcCache = st.canvas.getBoundingClientRect(); rcT = n; } return rcCache; };   // 매 프레임 레이아웃을 읽지 않게 0.3초 동안 재사용
    const tags = new Set(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), TAG_MAX = 3;

    // ---- 꽃 이름표 (메인 화면과 같은 규칙: 동시에 최대 3개, 하나씩 시간차로, 흐려지며 사라짐)
    const toScreen = (head, bq) => {
      const r = canvasRect(); V.copy(head.pos); bq.localToWorld(V); const wp = V.clone();
      V.project(st.camera); V2.set(0, 0.5, 0); bq.localToWorld(V2);
      const front = wp.applyMatrix4(st.camera.matrixWorldInverse).z > V2.applyMatrix4(st.camera.matrixWorldInverse).z;
      return { x: r.left + (V.x + 1) / 2 * r.width, y: r.top + (1 - V.y) / 2 * r.height, front, r };
    };
    const clearTags = () => { for (const tg of tags) tg.el.dismiss(); tags.clear(); };
    const spawnTag = () => {
      if (!cur || tags.size >= TAG_MAX) return;
      const bq = cur.userData.bouquet, hs = cur.userData.heads; if (!bq || !hs || !hs.length) return;
      const used = [...tags], cand = [];
      for (const h of hs){
        if (used.some(u => u.h.name === h.name || u.h === h)) continue;
        const p = toScreen(h, bq), r = p.r;
        if (!p.front || p.x < r.left + 30 || p.x > r.right - 30 || p.y < r.top + 110 || p.y > r.bottom - 330) continue;   // 위 막대·아래 패널을 피한 곳
        if (used.some(u => Math.hypot(u.sx - p.x, u.sy - p.y) < 55)) continue;
        cand.push({ h, p });
      }
      if (!cand.length) return;
      const { h, p } = cand[Math.floor(Math.random() * cand.length)];
      const estW = h.name.length * 12 + 24, off = estW * 0.25 + 12, dir = (p.x + off + estW / 2 <= p.r.right - 6) ? 1 : -1;
      const vdir = (p.y > p.r.top + p.r.height * 0.45) ? 1 : -1, voff = 60;
      const b = bubble(h.name, { small: true }); b.classList.add('mini'); b.style.visibility = 'hidden'; ctx.root.append(b);
      requestAnimationFrame(() => { b.snapTo(p.x + dir * off, p.y + vdir * voff, p.x, p.y, vdir); b.style.visibility = ''; b.setMini(false); sfx.play('snapTick', sfx.tickGain); });
      tags.add({ el: b, h, dir, off, vdir, voff, born: performance.now(), life: 7500 + Math.random() * 3500, sx: p.x, sy: p.y });
    };
    const tagStep = () => { if (!alive) return; spawnTag(); tagTimer = setTimeout(tagStep, 1000 + Math.random() * 1200); };
    const followTags = () => {
      if (!cur || !cur.userData.bouquet) return; const now = performance.now();
      for (const tg of [...tags]){
        const p = toScreen(tg.h, cur.userData.bouquet); tg.sx = p.x; tg.sy = p.y;
        if (now - tg.born > tg.life || !p.front || p.x < p.r.left + 20 || p.x > p.r.right - 20 || p.y < p.r.top + 50 || p.y > p.r.bottom - 300){ tg.el.dismiss(); tags.delete(tg); continue; }
        tg.el.setFollow(p.x + tg.dir * tg.off, p.y + tg.vdir * tg.voff, p.x, p.y, tg.vdir);
      }
    };

    // ---- 스냅 사진도 함께 돈다: 꽃다발 두 번에 한 번쯤, 예시 사진(snap-examples/ → public/snap/examples/)이 라이브 포토처럼 움직이며 떠오르고 십자 반짝이가 뜬다
    let sheenI = null, smalls = [], wrapRect = null, shownNow = false, cellRects = [], sheen = null, snapStyle = 'strip', token = 0, photoShown = false, readyTimer = 0, snapList = null, snapFrame = null, snapWrap = null, snapBox = null, spin = 0, snapReady = false, snapW = 236, snapH = 720, photoOn = false, photoK = 0, turn = 0, fitK = 0.5;
    fetch('/public/snap/examples/index.json').then(r => r.json()).then(l => { snapList = l; }).catch(() => {});
    // 단체 감사 스냅(4인 네 컷·단체 한 장)도 섞어 돈다: 미리 구워 둔 장면 묶음(public/group-snap/wall, tools/bake_group_wall.py)을 캔버스로 재생
    const GW = '/public/group-snap/wall/', gImgs = new Map(); let eng = null, gList = null, gOn = false, gCv = null, gCur = null, gT0 = 0, nextGroup = false;
    fetch(GW + 'index.json').then(r => (r.ok ? r.json() : null)).then(d => { if (d && d.items && d.items.length) gList = d; }).catch(() => {});
    const gSheet = e => { if (!gImgs.has(e.id)) gImgs.set(e.id, loadGroupBig(GW, e)); return gImgs.get(e.id); };   // 크게 도는 사진: 원래 크기 바탕 + 칸 장면(src/screens/group-wall.js)
    const gFree = () => { for (const [id, p] of gImgs) if (!gNext || id !== gNext.id){ p.then(o => o && o.release()); gImgs.delete(id); } };   // 다 본 단체 사진은 바로 비움(폰 메모리: 같이 쓰는 1:1 사진 엔진 WebGL 이 꺼지지 않게)
    const gPick = () => gList.items[Math.floor(Math.random() * gList.items.length)];
    let gNext = null;   // 다음에 보여 줄 단체 사진(꽃다발이 보이는 동안 미리 받아 둠)
    const sparkle = createSparkles(st, out => { out.set((Math.random() - 0.5) * 0.6, 0.35 + Math.random() * 0.9, 0.3); }, { count: 6, size: [0.03, 0.09] });
    // 사진은 꽃다발이 보이는 동안 미리 만들어 두고(캐릭터 8명을 만드는 건 무거워서), 차례가 되면 바로 움직이기 시작한다
    let prep = null, nextPhoto = false;   // prep: 만들어 두는 중인 다음 사진 { token, ready }
    const prepareNext = () => {
      if (prep || !snapList || !snapList.length || !snapReady || !snapFrame) return;
      const p = prep = { token: ++token, ready: false };
      fetch('/public/snap/examples/' + snapList[Math.floor(Math.random() * snapList.length)]).then(r => r.json()).then(ex => {
        if (!alive || prep !== p) return; ex.__token = p.token; snapFrame.contentWindow.postMessage({ type: 'snapCmd', name: 'example', ex }, '*'); }).catch(() => { if (prep === p) prep = null; });
    };
    const startPhoto = () => snapFrame.contentWindow.postMessage({ type: 'snapCmd', name: 'start', token: prep.token }, '*');
    const ensureSnap = () => {
      if (snapFrame) return;
      snapFrame = el('iframe', { src: '/snap/index.html?host=1&ex=1', title: 'snap', style: { width: '340px', height: '760px', border: 0, background: 'transparent', display: 'block', pointerEvents: 'none' } }); snapFrame.setAttribute('scrolling', 'no'); snapFrame.setAttribute('allowtransparency', 'true');
      sheenI = el('i'); sheen = el('div', { class: 'snap-sheen' }, sheenI); snapBox = el('div', { class: 'snap-box' }, snapFrame, sheen, el('div', { class: 'snap-back' })); snapWrap = el('div', { class: 'snap-live' }, snapBox); ctx.root.append(snapWrap);
    };
    const onSnapMsg = e => {
      const m = e.data; if (!m) return;
      if (m.type === 'snapReady'){ snapReady = true; }
      else if (m.type === 'snapState' && m.w){ eng = { w: m.w, h: m.h, style: m.ui?.style || 'strip', cells: m.cells || [] }; if (gOn) return; const ch = m.w !== snapW || m.h !== snapH || (m.ui?.style || 'strip') !== snapStyle; snapW = m.w; snapH = m.h; snapStyle = m.ui?.style || 'strip'; cellRects = m.cells || []; if (ch) refit(); }
      else if (m.type === 'snapExReady' && prep && m.token === prep.token){ prep.ready = true; if (photoOn && !photoShown) startPhoto(); }   // 다 만들어졌다: 차례가 이미 왔으면 바로 시작
      else if (m.type === 'snapStarted' && photoOn && prep && m.token === prep.token && !photoShown){   // 첫 장면이 그려진 뒤에야 보인다
        photoShown = true; prep = null; clearTimeout(readyTimer); spin = (-78 + Math.random() * 12) * Math.PI / 180; timer = setTimeout(showNext, 4500); }
    };
    addEventListener('message', onSnapMsg);
    const pauseSnap = () => { if (snapFrame && snapFrame.contentWindow) snapFrame.contentWindow.postMessage({ type: 'snapCmd', name: 'pause' }, '*'); };   // 안 보일 땐 사진 엔진을 멈춘다
    const refit = () => {
      if (!snapWrap) return;
      const r = ctx.root.getBoundingClientRect(), sh = ctx.root.querySelector('.sheet')?.offsetHeight || 0, top = r.height * 0.15, want = (r.height - sh - top) * 1.35;   // 하단바 뒤로 아래쪽이 숨도록 크게
      fitK = Math.min(want / snapH, (r.width - 40) / snapW) * (snapStyle === 'single' ? 0.7 : snapStyle === 'group' ? 0.9 : 1);   // 한 장짜리는 작게
      snapWrap.style.cssText = `position:absolute;left:0;right:0;top:${Math.round(top)}px;height:${Math.round(r.height - top)}px;display:flex;align-items:flex-start;justify-content:center;pointer-events:none;z-index:1;perspective:1000px;visibility:${shownNow ? 'visible' : 'hidden'};`;
      snapBox.style.cssText = `position:relative;width:${snapW}px;height:${snapH}px;flex:0 0 auto;transform-style:preserve-3d;pointer-events:auto;touch-action:none;transform-origin:50% 0;`;
      snapFrame.style.cssText = `width:${snapW}px;height:${snapH}px;border:0;background:transparent;display:${gOn ? 'none' : 'block'};pointer-events:none;position:absolute;left:0;top:0;backface-visibility:hidden;`;
      if (gCv && gOn && gCur){ const [pw, ph] = fitPx(gCur.sh.w, gCur.sh.h, snapW * fitK); if (gCv.width !== pw || gCv.height !== ph){ gCv.width = pw; gCv.height = ph; gCur.k = -1; } }   // 보이는 크기의 해상도로(작게 볼 때 글씨가 깨지지 않게)
      if (gCv) gCv.style.cssText = `width:${snapW}px;height:${snapH}px;display:${gOn ? 'block' : 'none'};position:absolute;left:0;top:0;backface-visibility:hidden;box-shadow:0 6px 18px rgba(0,0,0,.18);`;
      wrapRect = snapWrap.getBoundingClientRect();
    };
    const preT = setTimeout(() => { if (alive){ ensureSnap(); refit(); } }, 2500);   // 사진 엔진을 꽃다발이 도는 동안 미리 띄워 둔다(처음 사진이 나올 때 끊기지 않게)
    // 단체 사진 보이기: 장면 묶음을 받은 뒤 캔버스로 한 번 재생(모여드는 움직임)하고 마지막 장면에서 멈춤
    const showGroup = async () => {
      clearTags(); clearTimeout(burstTimer); cur = null; st.show(new THREE.Group(), { ...BIG, sway: false, minDistance: 0.9 });
      const e = gNext || gPick(); gNext = null; const sh = await gSheet(e); if (!alive) return;
      if (!sh){ showNext(); return; }
      ensureSnap(); if (!gCv){ gCv = el('canvas'); snapBox.insertBefore(gCv, snapFrame); }
      gCur = { e, sh, k: -1 };   /* 화면 자리(snapW·H)는 작은 크기 기준, 캔버스 해상도는 refit 이 보이는 크기에 맞춤 */ gT0 = performance.now(); gOn = true;
      snapW = e.w; snapH = e.h; snapStyle = e.kind === 'group' ? 'group' : 'strip'; cellRects = e.cells || []; refit();
      paint(gCv, sh.draw(0));
      photoOn = true; photoShown = true; spin = (-78 + Math.random() * 12) * Math.PI / 180; timer = setTimeout(showNext, 5500);
    };
    const gEnd = () => {   // 단체 사진이 끝남: 비우고, 크기는 1:1 사진 엔진이 마지막으로 알려 준 것으로
      if (!gOn) return; gOn = false; gCur = null; if (gCv) gCv.width = gCv.height = 0; gFree();
      if (eng){ snapW = eng.w; snapH = eng.h; snapStyle = eng.style; cellRects = eng.cells; }
    };
    const gStep = () => {   // 매 프레임: 라이브 시간에 맞춰 장면을 넘김(끝 장면에서 멈춤)
      if (!gOn || !gCur) return; const { e, sh } = gCur, dur = (gList.dur && gList.dur[e.kind]) || 2.8, k = Math.min(e.n - 1, Math.floor((performance.now() - gT0) / 1000 / dur * (e.n - 1)));
      if (k !== gCur.k){ gCur.k = k; paint(gCv, sh.draw(k)); }
    };
    const showPhoto = () => {
      clearTags(); clearTimeout(burstTimer); cur = null; st.show(new THREE.Group(), { ...BIG, sway: false, minDistance: 0.9 });
      ensureSnap(); refit(); photoOn = true; photoShown = false;
      if (!prep) prepareNext();   // 미리 만들어 둔 게 없으면 지금 만든다
      if (prep && prep.ready) startPhoto();
      readyTimer = setTimeout(() => { if (!photoShown){ photoOn = false; prep = null; showNext(); } }, 9000);   // 사진이 안 뜨면 건너뜀
    };
    // ---- 손으로 돌려 보기: 꽃다발과 같은 규칙(끄는 동안은 다른 장면으로 안 넘어가고, 놓으면 1초쯤 뒤에 넘어간다. 자동으로 도는 건 계속)
    let drag = null;
    const pdown = e => { drag = { x: e.clientX }; clearTimeout(timer); snapBox.setPointerCapture(e.pointerId); };
    const pmove = e => { if (!drag) return; spin += (e.clientX - drag.x) * 0.012; drag.x = e.clientX; };
    const pup = () => { if (!drag) return; drag = null; clearTimeout(timer); timer = setTimeout(showNext, 1000); };
    // ---- 사진 옆 미니 말풍선(함께 모으기와 같은 말풍선): 한 번에 시간차를 두고 최대 2개, 각 칸(네 컷은 1~3번째 칸)의 중심에서 좌우로 떨어진 자리에서 시작. 나올 때 틱 소리
    const warm = new Set(); let warmTimer = 0;
    const project = (lx, ly) => {   // 사진 위 점(사진 왼쪽 위 기준 px) → 화면 좌표(회전·기울기·원근을 CSS 와 같은 순서로 계산)
      const b = spin, a = -0.22, d = 1000, r = wrapRect || snapWrap.getBoundingClientRect();
      const x = lx - snapW / 2, y = ly, x1 = x * Math.cos(b) * fitK, z1 = -x * Math.sin(b) * fitK, y1 = y * fitK;
      const y2 = y1 * Math.cos(a) - z1 * Math.sin(a), z2 = y1 * Math.sin(a) + z1 * Math.cos(a), f = d / (d - z2);
      return { x: r.left + r.width / 2 + x1 * f, y: r.top + r.height / 2 + (y2 - r.height / 2) * f, front: Math.cos(b) > 0.45 };
    };
    const anchorOf = tg => { const [x, y, w, h] = cellRects[tg.ci] || [0, 0, 100, 100]; return project(x + w / 2 + tg.side * w * 0.3, y + h / 2); };
    const spawnWarm = () => {
      warmTimer = setTimeout(spawnWarm, 1100 + Math.random() * 1200);
      if (!alive || !photoOn || !photoShown || !cellRects.length || warm.size >= 2 || Math.cos(spin) < 0.6) return;
      const cand = [0, 1, 2].filter(i => i < cellRects.length && ![...warm].some(u => u.ci === i)); if (!cand.length) return;
      const ci = cand[Math.floor(Math.random() * cand.length)], side = Math.random() < 0.5 ? -1 : 1, taken = [...warm].map(u => u.text), pool = WARM.filter(w => !taken.includes(w)), text = pool[Math.floor(Math.random() * pool.length)];
      const tg = { el: null, ci, side, text, born: performance.now(), life: 3600 + Math.random() * 900, off: (text.length * 12 + 24) * 0.5 + 44 };
      const p = anchorOf(tg), el = bubble(text, { small: true }); el.classList.add('mini'); el.style.visibility = 'hidden'; ctx.root.append(el); tg.el = el;
      requestAnimationFrame(() => { if (!alive) return el.remove(); el.snapTo(p.x + side * tg.off, p.y - 56, p.x, p.y, -1); el.style.visibility = ''; el.setMini(false); sfx.play('snapTick', sfx.tickGain); });
      warm.add(tg);
    };
    spawnWarm();
    const dismissWarm = () => { for (const tg of warm) tg.el.dismiss(); warm.clear(); };   // 사진이 사라지면 말풍선도 바로 접힌다
    const followWarm = () => {
      const now = performance.now();
      for (const tg of [...warm]){
        const p = anchorOf(tg);
        if (!photoOn || !photoShown || now - tg.born > tg.life || !p.front){ tg.el.dismiss(); warm.delete(tg); continue; }
        tg.el.setFollow(p.x + tg.side * tg.off, p.y - 56, p.x, p.y, -1);
      }
    };
    const offSnap = st.onFrame((dt, tm) => {
      const show = photoOn && photoShown;
      if (show !== shownNow){ shownNow = show; if (snapWrap) snapWrap.style.visibility = show ? 'visible' : 'hidden'; }
      sparkle.step(tm, show);
      if (!show && warm.size) dismissWarm();
      if (!snapWrap || !show) return;   // 안 보이는 동안은 아무것도 하지 않는다
      followWarm(); gStep();
      spin += dt * 0.35;   // 꽃다발과 같은 속도로 계속 돈다
      snapBox.style.transform = `rotateX(-0.22rad) scale(${fitK}) rotateY(${spin}rad)`;   // 제자리에서 돈다(스타일은 이 줄만 매 프레임 바뀜)
      sheenI.style.transform = `translateX(${-Math.sin(spin) * 23}%)`;   // 돌면서 빛이 훑고 지나감
      if (!snapBox.__bound){ snapBox.__bound = true; snapBox.addEventListener('pointerdown', pdown); snapBox.addEventListener('pointermove', pmove); snapBox.addEventListener('pointerup', pup); snapBox.addEventListener('pointercancel', pup); }
    });

    // ---- 송이다발(꽃 6송이 이하)만 골라 보여 준다
    const showNext = () => {
      if (!alive || !exs.length) return;
      const wasPhoto = photoOn; if (wasPhoto){ pauseSnap(); dismissWarm(); } photoOn = false; gEnd();
      if (snapList && snapList.length && (nextPhoto || !snapFrame && Math.random() < 0.4)){ nextPhoto = false; if (nextGroup || (!snapFrame && gList && Math.random() < 0.45)){ nextGroup = false; showGroup(); } else showPhoto(); return; }   // 사진 차례: 단체 사진이거나 1:1 사진   // 꽃다발과 사진 사이엔 순서·횟수 규칙 없이 무작위(다음이 사진인지는 꽃다발이 나올 때 미리 정함)
      if (!smalls.length) return;
      if (n >= order.length){ order = smalls.slice().sort(() => Math.random() - 0.5); n = 0; }   // 송이다발(6송이 이하)만 미리 골라 둔 목록에서 한 번에 하나만 만든다
      const s = flowerObj(exs[order[n++]]);
      clearTags(); clearTimeout(burstTimer); let left = 3;
      const step = () => { if (!alive || left-- <= 0) return; spawnTag(); burstTimer = setTimeout(step, 500 + Math.random() * 1000); }; burstTimer = setTimeout(step, 800);
      const sc = 1.1 * (1 + Math.random() * 0.2) * 1.3 * 1.2;   // 메인과 같은 크기 규칙(송이다발 가중)
      s.rotation.y = (-60 + Math.random() * 80) * Math.PI / 180; s.scale.setScalar(sc); cur = s;
      st.show(s, { ...BIG, sway: false, minDistance: 0.9, y: 0.5 * (1 - sc) + SMALL_LIFT });
      timer = setTimeout(showNext, 3000 + Math.random() * 2000);   // 3~5초 간격
      nextPhoto = !!(snapList && snapList.length && Math.random() < 0.4);   // 다음 차례가 사진이면, 이 꽃다발이 보이는 동안 사진을 미리 만들어 둔다
      nextGroup = nextPhoto && !!gList && Math.random() < 0.45;   // 사진 중 절반쯤은 단체 사진(4인 네 컷·단체 한 장)
      if (nextGroup){ gNext = gPick(); gSheet(gNext); }
      else if (nextPhoto) setTimeout(() => { if (alive && !photoOn) prepareNext(); }, 800);
    };
    loadFlowerExamples().then(list => { if (!alive) return; exs = list; smalls = list.map((e, i) => ((e.items || []).length <= 6 ? i : -1)).filter(i => i >= 0); showNext(); tagTimer = setTimeout(tagStep, 1000); }).catch(e => console.warn('꽃다발 예시 불러오기 실패', e));
    const offF = st.onFrame(dt => {
      followTags();
      const c = st.content; if (c) c.rotation.y += dt * 0.35;   // 계속 도는 전체 움직임
      if (cur && cur.userData.update) cur.userData.update(dt, performance.now() / 1000, st.controls.getAzimuthalAngle());
    });

    const sheet = L.addSheet([
      // 답례 링크: 보낸 사람이 찍은 감사 스냅부터(1:1 → 답례 스냅 받기, 단체 → 단체 감사 스냅 받기). 지금은 같은 기기의 값, 서버가 생기면 링크로 받아 옴
      isReply ? el('button', { class: 'btn big primary', style: { width: '100%', marginBottom: '6px' }, onclick: () => { if (rd.snap) sentSnap.one = rd.snap; if (rd.gsnap) together.snap = rd.gsnap; ctx.go(rd.reply === 'group' ? 'receive-g-4-snap' : 'receive-3-2-snapview'); } }, t('receive.thanks.replySnap')) : null,   // 링크에 담긴 스냅으로(없으면 같은 기기 값)
      el('button', { class: 'btn big' + (isReply ? '' : ' primary'), style: { width: '100%' }, onclick: () => startReply(ctx, rd) }, t('receive.thanks.single')),   // 답례로 받은 것이면 막고 안내(reply-guard.js)
      isReply ? null : el('button', { class: 'btn big', style: { width: '100%', marginTop: '6px' }, onclick: () => { if (state.character.confirmed) return ctx.go('receive-3-1-snap'); update(s => { s.afterChar = 'receive-3-1-snap'; }); ctx.go('send-3-character'); } }, t('receive.thanks.snap')),
      el('button', { class: 'btn big', style: { width: '100%', marginTop: '6px' }, onclick: () => ctx.go('receive-4-box') }, t('receive.thanks.box'))].filter(Boolean), { grab: false });
    Object.assign(sheet.style, { height: 'auto', paddingTop: '10px', paddingBottom: 'calc(10px + env(safe-area-inset-bottom))' });   // 여백을 줄여 패널을 낮추고 꽃을 더 보이게
    const roFit = new ResizeObserver(() => refit()); roFit.observe(ctx.root); roFit.observe(sheet);
    return () => { alive = false; clearTimeout(preT); roFit.disconnect(); pauseSnap(); clearTimeout(warmTimer); for (const tg of warm) tg.el.remove(); warm.clear(); clearTimeout(bubbleT); bubbleMo.disconnect(); removeEventListener('message', onSnapMsg); offSnap(); sparkle.dispose(); if (snapWrap) snapWrap.remove(); clearTimeout(timer); clearTimeout(tagTimer); clearTimeout(burstTimer); for (const tg of tags) tg.el.remove(); tags.clear(); offF(); L.dispose(); };
  },
};
