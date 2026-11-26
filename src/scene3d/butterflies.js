// 픽셀 나비: 꽃다발을 바라보는 내내 둘레를 날아다닌다. 작은 도트 그림 한 장이 날갯짓하듯 좌우로 오므라들었다 펴지며, 아래 비행 모델을 따라 난다.
//  사용: const bf = createButterflies(st, () => centerVector3, { count: 4, radius: 0.45, life: 9 });  매 프레임 bf.step(tm)  끝나면 bf.dispose()
//  life 초가 지나면 위로 날아가 사라진다(기본은 계속 날아다님. 다시 보이려면 bf.restart(tm)). size 는 날개 폭(월드 단위, 기본 0.055 = 처음 크기의 50%).
import * as THREE from 'three';

// 11×5 도트: 가운데 3×3 사각형 몸통(B)에 좌우로 날개(W, 끝은 D)가 달린 모양
const GRID = [
  '.WW.....WW.',
  'DWWWBBBWWWD',
  'DWWWBBBWWWD',
  '.WWWBBBWWW.',
  '..WW...WW..',
];
const PALETTES = [['#ffffff', '#9fa8c8'], ['#ffd45e', '#a8741c'], ['#ff9fc0', '#b24a72'], ['#8fc8ff', '#3d6fb3'], ['#c9a6ff', '#6a4aa8']];

const texCache = new Map();
function texFor(i){
  if (texCache.has(i)) return texCache.get(i);
  const [wing, edge] = PALETTES[i % PALETTES.length], cv = document.createElement('canvas'); cv.width = 11; cv.height = 5; const c = cv.getContext('2d');
  GRID.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '.') return; c.fillStyle = ch === 'W' ? wing : ch === 'D' ? edge : '#2a1d22'; c.fillRect(x, y, 1, 1); }));
  const t = new THREE.CanvasTexture(cv); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; texCache.set(i, t); return t;
}

// 나비 한 마리의 비행 모델(위치·속도를 시간에 따라 쌓아 가는 방식):
//  ① 방황(wander): 꽃다발 둘레의 타원 안에서 1.5~3.5초마다 새 목표점을 고르고, 부드럽게 그쪽으로 끌려간다(용수철 + 공기저항).
//  ② 팔랑임(flutter): 0.4~1.2초마다 위쪽으로 치우친 작은 충격이 더해져 나비 특유의 불규칙한 오르내림이 생긴다.
//  ③ 날갯짓: 속도에 따라 빨라지고(9~15Hz), 2~4초마다 0.3~0.7초쯤 날개를 편 채 미끄러지듯 난다(glide). 아래로 칠 때 몸이 살짝 떠오른다.
//  ④ 몸 기울기: 옆으로 가속할 때 그쪽으로 기울고(banking), 진행 방향 쪽으로 천천히 몸이 돈다.
//  ⑤ 깊이: 앞뒤로도 천천히 오가며(크기 변화는 원근이 맡음), 반경 밖으로 나가면 되돌려 끈다.
export function createButterflies(st, centerFn, { count = 4, radius = 0.45, life = Infinity, size = 0.055, zOff = 0.25 } = {}){
  const list = [], c0 = new THREE.Vector3(), R = a => Math.random() * a;
  for (let i = 0; i < count; i++){
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 5 / 11), new THREE.MeshBasicMaterial({ map: texFor(i + Math.floor(Math.random() * 5)), transparent: true, alphaTest: 0.5, depthWrite: false, side: THREE.DoubleSide }));
    m.renderOrder = 8; m.visible = false; st.scene.add(m);
    list.push({ m, delay: i * 0.5, s: size * (0.85 + R(0.4)), r: radius * (0.75 + R(0.5)), ph: R(6.28), flap: 9 + R(4), pos: null, vel: new THREE.Vector3(), tgt: new THREE.Vector3(), tgtT: 0, kick: 0, glide: 2 + R(2), glideT: 0, wing: 0, bank: 0, yaw: 0 });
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
        if (o.tgtT <= 0){ o.tgtT = 1.5 + R(2); o.tgt.set(c.x + (R(2) - 1) * o.r, c.y + 0.0 + R(0.5), c.z + zOff + (R(2) - 1) * o.r * 0.5); }
        // ② 팔랑임: 위쪽으로 치우친 작은 충격
        o.kick -= dt;
        if (o.kick <= 0){ o.kick = 0.4 + R(0.8); o.vel.x += (R(2) - 1) * 0.05; o.vel.y += 0.02 + R(0.07); o.vel.z += (R(2) - 1) * 0.03; }
        // 목표로 끌림 + 공기저항 + 중력(살짝) + 반경 밖이면 되돌림
        const to = o.tgt.clone().sub(o.pos), k = 2.2, damp = 1.9;
        o.vel.x += (to.x * k - o.vel.x * damp) * dt; o.vel.y += (to.y * k - o.vel.y * damp - 0.04) * dt; o.vel.z += (to.z * k - o.vel.z * damp) * dt;
        const off = o.pos.clone().sub(c); off.z -= zOff; if (off.length() > o.r * 1.5) o.vel.addScaledVector(off.normalize(), -0.4 * dt);
        o.pos.addScaledVector(o.vel, dt);
        // ③ 날갯짓(속도에 따라 빨라짐, 가끔 날개를 펴고 미끄러짐)
        const sp = o.vel.length(); o.glideT -= dt;
        if (o.glideT <= -o.glide){ o.glideT = 0.3 + R(0.4); o.glide = 2 + R(2); }   // glideT > 0 인 동안이 미끄러지는 때
        const gliding = o.glideT > 0, hz = o.flap + Math.min(5, sp * 40); o.wing += dt * hz * (gliding ? 0.15 : 1);
        const flapK = gliding ? 0.92 : 0.28 + 0.72 * Math.abs(Math.sin(o.wing * Math.PI));
        const lift = gliding ? 0 : Math.cos(o.wing * Math.PI) * 0.004;   // 아래로 칠 때 살짝 떠오름
        // ④ 기울기: 옆 가속 쪽으로 기울고, 진행 방향으로 천천히 몸이 돈다
        o.bank += ((-o.vel.x * 6) - o.bank) * Math.min(1, dt * 4); o.yaw += ((Math.atan2(o.vel.x, Math.max(0.02, Math.abs(o.vel.y) + 0.05))) * 0.35 - o.yaw) * Math.min(1, dt * 2);
        o.m.position.set(o.pos.x, o.pos.y + lift, o.pos.z);
        o.m.quaternion.copy(st.camera.quaternion);
        o.m.rotateZ(o.bank + o.yaw * 0.3);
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
