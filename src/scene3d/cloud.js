// 3D 말풍선: 뭉게구름 모양의 로우폴리 물체를 실제로 3D로 만들어, 말풍선 글씨 뒤에서 매 프레임 살짝 돌려 가며 그린다(빛이 달라져 입체로 보임).
// 앞면은 평평(글씨를 넣을 자리), 가장자리만 몽글몽글, 아래로 연결 공 두 개. 글씨는 3D가 아니라 위에 얹은 HTML이라 또렷하다.
// 말풍선은 상황에 따라 작아졌다가(···) 누르면 커지며 펼쳐진다: 화면을 덜 가리게.
import * as THREE from 'three';
import { sfx } from '../sound.js';

export const TAIL = 0, MARGIN = 30;   // 연결 공은 이제 구름과 따로 움직이는 별도 요소라 구름 그림에는 꼬리 영역이 없음
const BALL = [{ dx: -0.30, gy: 16, size: 14 }, { dx: -0.36, gy: 30, size: 8 }];   // 구름 아래 왼쪽: 구름 폭/높이 대비 기본 위치(구름 가운데 기준)와 크기(px)   // MARGIN: 돌릴 때 구름이 그림 밖으로 잘리지 않게 두는 여백(px)
const camFor = (w, H2, m) => { const fov = 24, hh = H2 + 2 * m, dist = (hh / 2) / Math.tan(fov * Math.PI / 360) * 1.02, c = new THREE.PerspectiveCamera(fov, (w + 2 * m) / hh, 1, dist * 4); c.position.set(0, 0, dist); c.lookAt(0, 0, 0); return c; };   // 말풍선 아래에 달리는 연결 공들이 들어갈 높이(px)
let R = null;
const geoCache = new Map(), imgCache = new Map();
const mat = new THREE.MeshStandardMaterial({ color: '#fffaf6', flatShading: true, roughness: 0.95 });
function renderer(){
  if (R) return R;
  const canvas = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, preserveDrawingBuffer: true });
  r.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  // 입체감: 주변광은 낮추고, 위·왼쪽에서 센 빛 + 반대편 약한 보조광 → 덩어리마다 밝고 어두운 면이 뚜렷하게 나뉨
  scene.add(new THREE.HemisphereLight('#ffffff', '#b99aa8', 0.75));
  const d = new THREE.DirectionalLight('#fffaf0', 2.4); d.position.set(-0.9, 1.2, 1.4); scene.add(d);
  const f = new THREE.DirectionalLight('#cfe4ff', 0.45); f.position.set(1.2, -0.4, 0.8); scene.add(f);
  R = { r, scene, canvas, cur: null };
  return R;
}
// 구름 한 덩이 만들기 (같은 크기의 말풍선은 같은 구름)
function buildCloud(w, h){
  const key = `${Math.round(w / 8)}x${Math.round(h / 8)}`;
  if (geoCache.has(key)) return geoCache.get(key);
  const H2 = h + TAIL, body = new THREE.Group(), g = new THREE.Group(), rad = Math.min(w, h) * 0.2, depth = rad * 1.1;   // 두툼하게
  body.position.y = TAIL / 2; g.add(body);   // 본체는 위쪽 h만큼, 꼬리 공은 아래 TAIL 구역
  body.add(new THREE.Mesh(new THREE.BoxGeometry(w - rad * 1.4, h - rad * 1.4, depth), mat));
  let seed = Math.round(w * 7 + h * 13);
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const bump = (x, y) => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(rad * (0.65 + rnd() * 0.75), 1), mat); m.position.set(x + (rnd() - 0.5) * rad * 0.7, y + (rnd() - 0.5) * rad * 0.7, 0); m.scale.z = 1.0; m.position.z = (rnd() - 0.3) * rad * 0.5; body.add(m); };   // 덩어리를 둥글게(납작하지 않게) + 앞뒤로 어긋나게
  const hw = w / 2 - rad * 0.75, hh = h / 2 - rad * 0.75, step = rad * 1.05;
  for (let x = -hw; x <= hw + 1; x += step){ bump(x, hh); bump(x, -hh); }
  for (let y = -hh + step; y < hh - 1; y += step){ bump(-hw, y); bump(hw, y); }
  // 원근 카메라(좁은 화각): 돌릴 때 앞쪽이 커지고 뒤쪽이 작아져 입체로 보임
  const o = { g, w, h, H2, cam: camFor(w, H2, MARGIN), camStatic: camFor(w, H2, 0) };
  geoCache.set(key, o); return o;
}
function draw(o, ry = 0, rx = 0, m = MARGIN){
  const { r, scene, canvas } = renderer(), pw = Math.max(24, Math.round((o.w + 2 * m) * 0.42)), ph = Math.max(20, Math.round((o.H2 + 2 * m) * 0.42));
  if (r.__pw !== pw || r.__ph !== ph){ r.setSize(pw, ph, false); r.__pw = pw; r.__ph = ph; }   // 크기가 같으면 다시 잡지 않는다(setSize 는 그림판을 매번 새로 할당해 느림)
  if (R.cur !== o.g){ if (R.cur) scene.remove(R.cur); scene.add(o.g); R.cur = o.g; }
  o.g.rotation.set(rx, ry, 0); r.render(scene, m ? o.cam : o.camStatic);
  return canvas;
}
let ballUrl = null;
function ballImage(){
  if (ballUrl) return ballUrl;
  const { r, scene, canvas } = renderer();
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 1), mat), cam = new THREE.OrthographicCamera(-11, 11, 11, -11, -50, 50);
  if (R.cur){ scene.remove(R.cur); R.cur = null; }
  scene.add(m); r.setSize(28, 28, false); r.__pw = r.__ph = 0; m.rotation.set(0.4, 0.6, 0); r.render(scene, cam); ballUrl = canvas.toDataURL('image/png'); scene.remove(m);
  return ballUrl;
}
// 정지 그림(dataURL): 상단 설정 아이콘 구름처럼 움직일 필요 없는 곳용
export function cloudImage(w, h, m = 0){   // m: 사방 여백(px). 0이면 구름에 딱 맞게 잘림, MARGIN 이면 튀어나온 덩어리까지 안 잘림
  const o = buildCloud(w, h), key = `${Math.round(w / 8)}x${Math.round(h / 8)}m${m}`;
  if (imgCache.has(key)) return imgCache.get(key);
  const url = draw(o, 0, 0, m).toDataURL('image/png'); imgCache.set(key, url); return url;
}

const bubbles = new Set(); const ptr = { x: 0, y: 0 };
// 사용자가 3D를 만지거나 스크롤하면 열려 있던 말풍선은 작아져서 화면을 덜 가린다
const shrinkAll = () => bubbles.forEach(b => { if (performance.now() - b.__openedAt > 1500) b.setMini(true); });
if (typeof window !== 'undefined' && !window.__bubbleOn){
  window.__bubbleOn = true;
  addEventListener('pointermove', e => { ptr.x = (e.clientX / innerWidth - 0.5) * 2; ptr.y = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });
  addEventListener('deviceorientation', e => { if (e.gamma == null) return; ptr.x = Math.max(-1, Math.min(1, e.gamma / 25)); ptr.y = Math.max(-1, Math.min(1, (e.beta - 45) / 25)); });
  // 3D 캔버스를 눌러 드래그하기 시작하면 말풍선을 접음
  addEventListener('pointerdown', e => { if (e.target && e.target.tagName === 'CANVAS' && !e.target.classList.contains('bg3d')) shrinkAll(); }, true);
  // 말풍선 움직임은 용수철(감쇠 이동)로 매 프레임 계산해서 은은하게 따라가고, 구름 그림은 약 24fps로 다시 그림.
  // 접힌(···) 말풍선은 3D 물체의 오른쪽 경계 옆으로, 펼치면 원래 자리로 부드럽게 이동. 연결 공 두 개는 각각 앞의 것을 천천히 뒤따라옴.
  let last = 0, tPrev = performance.now();
  const spring = (b, key, target, k, dt) => {   // 임계감쇠 용수철: 넘치거나 튕기지 않고 목표로 다가감
    const c = 2 * Math.sqrt(k), x = b[key], v = b[key + 'v'] || 0, a = k * (target - x) - c * v;
    b[key + 'v'] = v + a * dt; b[key] = x + b[key + 'v'] * dt;
  };
  const loop = t => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (t - tPrev) / 1000); tPrev = t;
    const draw24 = t - last >= 56; if (draw24) last = t;   // 구름 그림은 약 18fps 로 다시 그림(그림판 → 2D 로 옮기는 일이 무거워서 24→18)
    if (document.hidden) return;
    const meas = new Map();   // 읽기 먼저(크기·자리), 쓰기는 그 뒤
    for (const b of bubbles){ if (b.isConnected) meas.set(b, { w: b.offsetWidth, h: b.offsetHeight, r: b.getBoundingClientRect() }); }
    for (const b of bubbles){
      if (!b.isConnected){ if (b.__seen) bubbles.delete(b); continue; }
      const ms = meas.get(b), w = ms.w, h = ms.h; if (!w || !h) continue;
      if (!b.__seen){ b.__seen = true; b.type(); }   // 화면에 처음 나올 때 한 글자씩
      const mini = b.classList.contains('mini') || !!b.__collapsing;   // 접히는 중에도 물체 옆 자리로 이동하기 시작
      // 구름의 원래(펼친) 자리 = 지금 보이는 위치에서 현재 이동량을 뺀 값
      const r = ms.r, hx = r.left + r.width / 2 - b.__tx, hy = r.top + r.height / 2 - b.__ty;
      let gx = 0, gy = 0;
      if (b.__follow){ gx = b.__follow.x - hx; gy = b.__follow.y - hy; }   // 꼬리표 말풍선: 따라갈 꽃의 화면 자리
      else if (mini && anchorFn){ const tg = anchorFor(w, h); gx = tg.x - hx; gy = tg.y - hy; }
      const kb = b.__small ? 10 : 14; spring(b, '__tx', gx, kb, dt); spring(b, '__ty', gy, kb, dt);
      b.style.transform = Math.abs(b.__tx) + Math.abs(b.__ty) < 0.05 ? '' : `translate(${b.__tx.toFixed(2)}px, ${b.__ty.toFixed(2)}px)`;
      // 연결 공: 구름 기본 위치(구름 가운데 + 오프셋)를 목표로, 첫 공은 구름을, 둘째 공은 첫 공을 천천히 뒤따름
      if (b.__small && b.__tip){
        // 꼬리표 말풍선: 공 사슬의 '끝'(작은 공)은 따라갈 꽃 자리에 바로 붙어 있고, 구름은 용수철로 느긋하게 뒤따르며, 가운데 공은 구름 가장자리와 끝 공 사이를 이어 줌
        const cx = hx + b.__tx, cy = hy + b.__ty, ax = cx, ay = cy - b.__vdir * (h / 2 + 2);
        const tip = b.__balls[1], mid = b.__balls[0];
        if (tip.ax == null){ tip.ax = b.__tip.x; tip.ay = b.__tip.y; mid.ax = ax; mid.ay = ay; }
        spring(tip, 'ax', b.__tip.x, 70, dt); spring(tip, 'ay', b.__tip.y, 70, dt);
        spring(mid, 'ax', ax + (tip.ax - ax) * 0.45, 46, dt); spring(mid, 'ay', ay + (tip.ay - ay) * 0.45, 46, dt);
        for (const ball of [mid, tip]) ball.el.style.transform = `translate(${(ball.ax - cx).toFixed(2)}px, ${(ball.ay - cy).toFixed(2)}px)`;
      } else {
      let tgx = b.__tx, tgy = b.__ty;   // 첫 공은 구름의 이동량을, 둘째 공은 첫 공의 이동량을 용수철로 뒤따름 (절대 이동량 기준)
      if (b.__bs == null) b.__bs = 1; spring(b, '__bs', mini || b.__small ? 1 : 1.35, 16, dt);   // 말풍선이 펼쳐지면 공도 조금 커지고, 접히면 다시 줄어듦
      b.__balls.forEach((ball, i) => {
        const base = BALL[i], bx = base.dx * (b.__flip ? -1 : 1) * w, by = h / 2 + base.gy, kk = i ? 34 : 46;
        spring(ball, 'qx', tgx, kk, dt); spring(ball, 'qy', tgy, kk, dt);
        ball.el.style.transform = `translate(${(bx + ball.qx - b.__tx).toFixed(2)}px, ${(by + ball.qy - b.__ty).toFixed(2)}px) scale(${b.__bs.toFixed(3)})`;   // 부모(구름)가 이미 b.__tx 만큼 움직였으니 차이만 더함
        tgx = ball.qx; tgy = ball.qy;
      });
      }
      if (b.__tw && (b.classList.contains('expanding') || b.__collapsing)){   // 크기가 변하는 중: 목표 크기 구름을 딱 한 번 그려 두면(이후엔 CSS 로 늘어남) 매 프레임 구름을 새로 만들지 않는다
        const tk = b.__tw + 'x' + b.__th;
        if (b.__qtk !== tk){ b.__qtk = tk; const o2 = buildCloud(b.__tw + 22, b.__th + 18), src2 = draw(o2, 0, 0), cv2 = b.__cv;
          if (cv2.width !== src2.width || cv2.height !== src2.height){ cv2.width = src2.width; cv2.height = src2.height; }
          const g2 = cv2.getContext('2d'); g2.imageSmoothingEnabled = false; g2.clearRect(0, 0, cv2.width, cv2.height); g2.drawImage(src2, 0, 0); b.__qw = b.__qh = null; }
        continue;
      }
      if (draw24 && b.style.visibility !== 'hidden'){
        const amp = mini ? 1 : 0.35;   // 펼친 상태는 차분하게, 접힌 상태(···)는 살짝 더 출렁
        const cv = b.__cv, o = buildCloud(w + 22, h + 18);
        // 회전 값을 0.03 라디안 단위로 끊어서(눈에 거의 안 보이는 차이) 같은 값이면 다시 그리지 않는다 → 그림판 읽기(GPU→2D)가 크게 줄어듦
        const qy = Math.round((Math.sin(t * 0.0013 + b.__ph) * 0.34 + ptr.x * 0.22) * amp / 0.03), qx = Math.round((Math.sin(t * 0.0009 + b.__ph * 2) * 0.16 - ptr.y * 0.12) * amp / 0.03);
        if (b.__qy === qy && b.__qx === qx && b.__qw === w && b.__qh === h) continue;
        b.__qy = qy; b.__qx = qx; b.__qw = w; b.__qh = h;
        const src = draw(o, qy * 0.03, qx * 0.03);
        if (cv.width !== src.width || cv.height !== src.height){ cv.width = src.width; cv.height = src.height; }
        const c2 = cv.getContext('2d'); c2.imageSmoothingEnabled = false; c2.clearRect(0, 0, cv.width, cv.height); c2.drawImage(src, 0, 0);
      }
    }
  };
  requestAnimationFrame(loop);
}

// 접힌 말풍선이 떠 있을 자리: 3D 물체(꽃다발+캐릭터) 화면 영역의 오른쪽 경계 바로 옆, 세로로는 영역의 가운데.
let anchorFn = null;
export const setBubbleAnchor = f => { anchorFn = f; };
function anchorFor(w, h){
  const a = anchorFn() || {}, area = a.area || { left: 0, top: 0, right: innerWidth, bottom: innerHeight }, box = a.box, H = area.bottom - area.top;
  const topMin = area.top + 54 + h / 2;                       // 위 막대(로고·톱니) 바로 아래까지만 올라감
  const x = area.right - w / 2 - 10;                           // 기본 위치: 오른쪽 위
  let y = Math.max(topMin, area.top + H * 0.2);
  // 오브젝트(꽃다발+캐릭터)를 확대해서 영역이 말풍선 쪽으로 올라오면, 말풍선은 그 위쪽 경계 위로 밀려 올라감(더 못 올라가면 가장 위에서 멈춤)
  if (box && box.x1 > x - w / 2 - 6 && box.y0 < y + h / 2 + 10) y = Math.max(topMin, box.y0 - h / 2 - 10);
  return { x, y };
}

// 글자를 한 글자씩 보이게 하는 도우미 (<b>, <br> 같은 태그는 그대로 두고 글자만 차례로)
function typeInto(node, ms = 34){
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), parts = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()){ parts.push([n, n.nodeValue]); n.nodeValue = ''; }
  const total = parts.reduce((s, p) => s + p[1].length, 0); let shown = 0, stop = false;
  const t0 = performance.now();
  const tick = () => {
    if (stop) return;
    const k = Math.min(total, Math.floor((performance.now() - t0) / ms));
    if (k !== shown){ shown = k; let left = k; for (const [n, str] of parts){ const c = Math.min(left, str.length); n.nodeValue = str.slice(0, c); left -= c; } }
    if (shown < total) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return () => { stop = true; for (const [n, str] of parts) n.nodeValue = str; };
}

// typeInto 의 반대: 글자를 뒤에서부터 한 글자씩 지운다 (ms 동안 전부). 취소하면 글자를 되돌려 놓는다.
function eraseInto(node, totalMs = 500){
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), parts = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) parts.push([n, n.nodeValue]);
  const total = parts.reduce((s, p) => s + p[1].length, 0); let stop = false; const t0 = performance.now();
  const tick = () => {
    if (stop) return;
    const keep = Math.max(0, total - Math.floor((performance.now() - t0) / totalMs * total)); let left = keep;
    for (const [n, str] of parts){ const c = Math.min(left, str.length); n.nodeValue = str.slice(0, c); left -= c; }
    if (keep > 0) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return () => { stop = true; for (const [n, str] of parts) n.nodeValue = str; };
}

// ---------- 말풍선 요소 ----------
// bubble(html): 펼쳐 있으면 글씨가 보이고, 작아지면(mini) "···"만 남아 3D 물체 옆을 떠다닌다.
// 누르면: 떠 있던 자리에서 원래 자리로 슉 움직이며 좌우로 넓어지고, 글씨가 한 글자씩 나온다. 처음엔 펼쳐 있다가 7초 뒤 또는 3D를 만지면 접힘.
// opts.small: 작은 꼬리표 말풍선(꽃 이름 등). 큰 말풍선과 같은 움직임: ···에서 넓어지며 글씨가 한 글자씩 나오고, 사라질 땐(dismiss) 글씨가 뒤에서부터 지워지며 줄어들어 ···이 된 뒤 없어진다. 스스로 접히지 않고 누를 수 없다. 위치는 setFollow(x, y)로 정한 자리(화면 좌표)를 용수철로 따라다니고, 공은 그 뒤를 따라옴.
export function bubble(html, opts = {}){
  const el = document.createElement('div'); el.className = 'bubble' + (opts.small ? ' small' : ''); el.__small = !!opts.small; el.__flip = !!opts.flip;   // flip: 공이 오른쪽 아래로(꽃이 말풍선의 오른쪽에 있을 때)
  const cv = document.createElement('canvas'); cv.className = 'bg3d';
  const text = document.createElement('div'); text.className = 'btext'; text.innerHTML = html;
  const dots = document.createElement('div'); dots.className = 'bdots'; dots.textContent = '···';
  el.append(cv, text, dots);
  // 연결 공 두 개(구름과 따로, 각각 앞의 것을 뒤따라옴). 위치는 loop가 정함
  el.__balls = BALL.map(bb => { const i = document.createElement('img'); i.className = 'tball'; i.src = ballImage(); i.style.width = i.style.height = bb.size + 'px'; i.style.margin = (-bb.size / 2) + 'px 0 0 ' + (-bb.size / 2) + 'px'; el.append(i); return { el: i, qx: 0, qy: 0 }; });
  el.__cv = cv; el.__ph = Math.random() * 6; el.__openedAt = performance.now(); el.__tx = el.__ty = 0;
  let timer = 0, cancelType = null, html0 = html;
  const arm = () => { if (el.__small) return; clearTimeout(timer); timer = setTimeout(() => el.setMini(true), el.__autoMs ?? 7000); };   // 펼쳐 있는 시간(ms): 기본 7초, 화면이 el.__autoMs 로 바꿀 수 있음
  el.type = () => { cancelType && cancelType(); cancelType = typeInto(text); };
  // m=true: 접기. m=false: 펼치기(작은 크기 → 자연 크기로 넓어지며 글씨가 나옴)
  el.setMini = m => {
    const was = el.classList.contains('mini');
    if (m === was){ if (!m) arm(); return; }
    if (m && el.__collapsing) return;   // 이미 접히는 중
    if (!el.__small) sfx.play('snapTick', sfx.tickGain);   // 메인 말풍선이 켜지고 꺼질 때 틱(이름표는 나타날 때 따로 냄)
    cancelType && cancelType(); cancelType = null; clearTimeout(timer);
    if (m){ collapse(); return; }
    endCollapse();   // 접히는 도중에 다시 펼치면 거기서 멈추고 현재 크기에서 다시 넓어짐
    const wm = el.offsetWidth, hm = el.offsetHeight;   // 접힌 크기 기록 → 펼친 자연 크기 측정 → 접힌 크기에서 시작해 자연 크기로 transition
    el.classList.remove('mini'); el.style.width = el.style.height = ''; text.innerHTML = html0;
    const wn = el.offsetWidth, hn = el.offsetHeight;
    el.style.width = wm + 'px'; el.style.height = hm + 'px'; el.classList.add('expanding'); void el.offsetWidth;
    el.style.width = wn + 'px'; el.style.height = hn + 'px'; el.__tw = wn; el.__th = hn; el.__qtk = null;
    el.type();
    setTimeout(() => { el.style.width = el.style.height = ''; el.classList.remove('expanding'); el.__tw = null; }, 520);
    el.__openedAt = performance.now(); arm();
  };
  // 접기: 펼치기의 거꾸로. 글자가 뒤에서부터 한 글자씩 지워지면서, 말풍선 덩어리가 천천히 작아지다가 ··· 이 된다. (공도 같이 줄어듦: 아래 loop)
  let collapseTimer = 0, eraseCancel = null;
  const endCollapse = () => { clearTimeout(collapseTimer); eraseCancel && eraseCancel(); eraseCancel = null; el.__collapsing = false; el.__tw = null; el.style.transition = ''; el.style.width = el.style.height = ''; };
  const collapse = () => {
    const w0 = el.offsetWidth, h0 = el.offsetHeight;
    el.classList.add('mini'); el.style.width = el.style.height = ''; const wm = el.offsetWidth, hm = el.offsetHeight; el.classList.remove('mini');   // 접힌 크기를 미리 잼
    const D = Math.min(900, Math.max(520, (text.textContent || '').length * 24)); el.__collapseMs = D;
    el.__collapsing = true; el.__tw = wm; el.__th = hm; el.__qtk = null; el.style.width = w0 + 'px'; el.style.height = h0 + 'px'; void el.offsetWidth;
    el.style.transition = `width ${D}ms ease-in, height ${D}ms ease-in`; el.style.width = wm + 'px'; el.style.height = hm + 'px';
    eraseCancel = eraseInto(text, D * 0.92);
    collapseTimer = setTimeout(() => { endCollapse(); text.innerHTML = html0; el.classList.add('mini'); }, D + 30);
  };
  el.say = h => { html0 = h; text.innerHTML = h; if (el.classList.contains('mini')) el.setMini(false); else { el.type(); arm(); } };
  if (el.__small){
    // (x, y): 구름이 있을 자리, (tx, ty): 공 사슬의 끝이 닿아야 할 자리(따라갈 꽃), vdir: -1이면 구름이 꽃 위에(공은 구름 아래로 늘어짐), +1이면 구름이 꽃 아래에(공은 구름 위로)
    el.setFollow = (x, y, tx, ty, vdir) => { el.__follow = { x, y }; el.__tip = { x: tx, y: ty }; el.__vdir = vdir || -1; };
    // 지금 자리에서 가만히 있다가 목표로 가는 게 아니라, 처음부터 목표 자리에 나타나게 함(떠오르듯 흐리게 나타남)
    el.snapTo = (x, y, tx, ty, vdir) => {
      el.__tx = el.__ty = 0; el.style.transform = ''; const r = el.getBoundingClientRect(); el.__tx = x - (r.left + r.width / 2); el.__ty = y - (r.top + r.height / 2);
      el.__balls.forEach(b => { b.qx = el.__tx; b.qy = el.__ty; b.ax = tx; b.ay = ty; }); el.setFollow(x, y, tx, ty, vdir);
    };
    el.dismiss = () => { if (el.__dismissed) return; el.__dismissed = true; el.setMini(true); setTimeout(() => { el.remove(); bubbles.delete(el); }, (el.__collapseMs || 0) + 120); };
  } else el.addEventListener('click', () => el.setMini(!el.classList.contains('mini')));   // 눌러서 켜고 끄기(틱은 setMini 안에서)
  bubbles.add(el);
  if (!el.__small) arm();
  return el;
}
