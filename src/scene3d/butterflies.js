// 픽셀 나비: 꽃다발을 바라보는 내내 둘레를 날아다닌다. 작은 도트 그림 한 장이 날갯짓하듯 좌우로 오므라들었다 펴지며, 아래 비행 모델을 따라 난다.
//  사용: const bf = createButterflies(st, () => centerVector3, { count: 4, radius: 0.45, life: 9 });  매 프레임 bf.step(tm)  끝나면 bf.dispose()
//  life 초가 지나면 위로 날아가 사라진다(기본은 계속 날아다님. 다시 보이려면 bf.restart(tm)). size 는 날개 폭(월드 단위, 기본 0.055 = 처음 크기의 50%).
import * as THREE from 'three';

// 11×7 도트: 가운데 3×3 사각형 몸통(B)에 큰 날개(W, 바깥 테두리 D)가 좌우로 달린 모양. 날개는 모두 밝은 흰색 계열이라 파리처럼 보이지 않게 몸통도 옅은 회색
const GRID = [
  '.DWW...WWD.',
  'DWWWW.WWWWD',
  'DWWWBBBWWWD',
  'DWWWBBBWWWD',
  'DWWWBBBWWWD',
  '.DWWW.WWWD.',
  '..DW...WD..',
];

// [날개, 날개 테두리, 몸통] — 모두 흰색 쪽에서 아주 조금씩만 다른 색조(차가운 흰색·따뜻한 흰색·분홍빛·노란빛). 몸통도 옅은 회색이라 파리처럼 보이지 않는다.
const PALETTES = [['#ffffff', '#e6ecf8', '#b9bccb'], ['#fffaf0', '#f1e4cf', '#c4b8a8'], ['#f4f9ff', '#d9e6f7', '#aab4c8'], ['#fff5f8', '#f5dbe5', '#bfb0b8'], ['#fffff2', '#efeccf', '#b8b6a0']];

const texCache = new Map();
function texFor(i){
  if (texCache.has(i)) return texCache.get(i);
  const [wing, edge, body] = PALETTES[i % PALETTES.length], cv = document.createElement('canvas'); cv.width = 11; cv.height = 7; const c = cv.getContext('2d');
  GRID.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '.') return; c.fillStyle = ch === 'W' ? wing : ch === 'D' ? edge : body; c.fillRect(x, y, 1, 1); }));
  const t = new THREE.CanvasTexture(cv); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; texCache.set(i, t); return t;
}

// 나비 한 마리의 비행 모델(위치·속도를 시간에 따라 쌓아 가는 방식):
//  ① 방황(wander): 꽃다발 둘레의 타원 안에서 1.5~3.5초마다 새 목표점을 고르고, 부드럽게 그쪽으로 끌려간다(용수철 + 공기저항).
//  ② 팔랑임(flutter): 0.4~1.2초마다 위쪽으로 치우친 작은 충격이 더해져 나비 특유의 불규칙한 오르내림이 생긴다.
//  ③ 날갯짓: 드물게(약 2.5~4Hz, 짧은 구간에만) 치고 나머지는 날개를 편 채 미끄러진다(glide). 한 번 칠 때마다 몸이 크게 위로 솟았다가 다음 칠 때까지 가라앉는다(상하 들썩임).
//  ⑥ 보는 각도: 몸통은 화면 위에서 비스듬히 기울어 있고, 나비가 몸을 돌려 정면(날개가 활짝 보임)과 측면(날개가 좁아 보임)을 천천히 오가며 난다.
//  ④ 몸 기울기: 옆으로 가속할 때 그쪽으로 기울고(banking), 진행 방향 쪽으로 천천히 몸이 돈다.
//  ⑤ 깊이: 앞뒤로도 천천히 오가며(크기 변화는 원근이 맡음), 반경 밖으로 나가면 되돌려 끈다.
export function createButterflies(st, centerFn, { count = 4, radius = 0.45, life = Infinity, size = 0.055, zOff = 0.25 } = {}){
  const list = [], c0 = new THREE.Vector3(), R = a => Math.random() * a;
  for (let i = 0; i < count; i++){
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 7 / 11), new THREE.MeshBasicMaterial({ map: texFor(i + Math.floor(Math.random() * 5)), transparent: true, alphaTest: 0.5, depthWrite: false, side: THREE.DoubleSide }));
    m.renderOrder = 8; m.visible = false; st.scene.add(m);
    list.push({ m, delay: i * 0.5, s: size * (0.85 + R(0.4)), r: radius * (0.75 + R(0.5)), ph: R(6.28), flap: 2.6 + R(1.6), tilt: (Math.random() < 0.5 ? -1 : 1) * (0.35 + R(0.25)), vs: 0.5 + R(0.5), pos: null, vel: new THREE.Vector3(), tgt: new THREE.Vector3(), tgtT: 0, kick: 0, glide: 0.5 + R(0.6), glideT: 0.5 + R(1), wing: 0, bank: 0, yaw: 0 });
  }
  let t0 = null, last = null;
  return {
    restart(tm){ t0 = tm; },
    step(tm, on = true){
      if (t0 == null) t0 = tm;
      const dt = Math.min(0.05, last == null ? 0.016 : tm - last); last = tm;
      const age = tm - t0, c = centerFn(c0);
      for (const o of list){
        const a = age - o.delay;
        if (!on || a < 0 || a > life + 3){ o.m.visible = false; continue; }
        const leave = Math.max(0, a - life) / 3;
        if (!o.pos){ o.pos = new THREE.Vector3(c.x + (R(2) - 1) * o.r, c.y + 0.1 + R(0.3), c.z + zOff); o.tgt.copy(o.pos); }
        // ① 방황: 새 목표점
        o.tgtT -= dt;
        if (o.tgtT <= 0){ o.tgtT = 1.5 + R(2); o.tgt.set(c.x + (R(2) - 1) * o.r, c.y - 0.05 + R(0.4), c.z + zOff + (R(2) - 1) * o.r * 0.5); }
        // ② 팔랑임: 위쪽으로 치우친 작은 충격
        o.kick -= dt;
        if (o.kick <= 0){ o.kick = 0.4 + R(0.8); o.vel.x += (R(2) - 1) * 0.05; o.vel.y += 0.02 + R(0.07); o.vel.z += (R(2) - 1) * 0.03; }
        // 목표로 끌림 + 공기저항 + 중력(살짝) + 반경 밖이면 되돌림
        const to = o.tgt.clone().sub(o.pos), k = 2.2, damp = 1.9;
        o.vel.x += (to.x * k - o.vel.x * damp) * dt; o.vel.y += (to.y * 3.4 - o.vel.y * 2.6 - 0.45) * dt; o.vel.z += (to.z * k - o.vel.z * damp) * dt;
        const off = o.pos.clone().sub(c); off.z -= zOff; if (off.length() > o.r * 1.5) o.vel.addScaledVector(off.normalize(), -0.4 * dt);
        o.pos.addScaledVector(o.vel, dt);
        // ③ 날갯짓(속도에 따라 빨라짐, 가끔 날개를 펴고 미끄러짐)
        const sp = o.vel.length(); o.glideT -= dt;
        if (o.glideT <= -o.glide){ o.glideT = 1.2 + R(1.3); o.glide = 0.5 + R(0.6); }   // 날개를 펴고 미끄러지는 때(1.2~2.5초)가 길고, 날갯짓은 짧게(0.5~1.1초)   // glideT > 0 인 동안이 미끄러지는 때
        const gliding = o.glideT > 0, hz = o.flap + Math.min(1.5, sp * 8), prevBeat = Math.floor(o.wing); o.wing += dt * hz * (gliding ? 0.15 : 1);
        const flapK = gliding ? 0.92 : 0.28 + 0.72 * Math.abs(Math.sin(o.wing * Math.PI));
        if (!gliding && Math.floor(o.wing) !== prevBeat) o.vel.y += 0.16;   // 날개를 한 번 칠 때마다 위로 톡 솟는다(그 사이엔 중력으로 가라앉아 들썩임)
        const lift = gliding ? 0 : Math.sin(o.wing * Math.PI * 2) * 0.02 * (o.s / 0.055);   // 날갯짓 박자에 맞춰 위아래로 흔들림
        // ④ 기울기: 옆 가속 쪽으로 기울고, 진행 방향으로 천천히 몸이 돈다
        o.bank += ((-o.vel.x * 6) - o.bank) * Math.min(1, dt * 4); o.yaw += ((Math.atan2(o.vel.x, Math.max(0.02, Math.abs(o.vel.y) + 0.05))) * 0.35 - o.yaw) * Math.min(1, dt * 2);
        o.m.position.set(o.pos.x, o.pos.y + lift, o.pos.z);
        o.m.quaternion.copy(st.camera.quaternion);
        const view = Math.pow(0.5 + 0.5 * Math.sin(tm * o.vs + o.ph), 1.4) * 1.3;   // 0 = 정면, 약 1.3rad = 거의 옆모습
        o.m.rotateZ(o.tilt + o.bank + o.yaw * 0.3);   // 몸통이 화면 위에서 기울어 있음
        o.m.rotateY(view);
        const sc = o.s * (1 - leave * 0.7);
        o.m.scale.set(sc * flapK, sc, 1);
        // 끝날 때는 위로 날아가며 사라짐
        if (leave > 0){ o.pos.y += leave * leave * 0.05; }
        o.m.visible = leave < 0.99;
      }
    },
    dispose(){ list.forEach(o => { st.scene.remove(o.m); o.m.geometry.dispose(); o.m.material.dispose(); }); },
  };
}
