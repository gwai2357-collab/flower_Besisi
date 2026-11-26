// 3D 나비: 꽃다발을 바라보는 내내 둘레를 날아다닌다. 사각 몸통(상자)에 윗날개·아랫날개 네 장이 달린 로우폴리 모델이고, 날개가 몸통 축을 중심으로 위아래로 접혔다 펴진다.
//  사용: const bf = createButterflies(st, out => out.set(x, y, z), { count: 2, radius: 0.3 });  매 프레임 bf.step(tm, on)  끝나면 bf.dispose()
//  size 는 날개 한 장의 길이 기준(월드 단위, 기본 0.055 → 날개를 펴면 폭 약 0.08). life 초가 지나면 위로 날아가 사라진다(기본은 계속).
//
// 비행 모델(위치·속도를 시간에 따라 쌓아 가는 방식):
//  ① 방황(wander): 꽃다발 둘레 타원 안에서 1.5~3.5초마다 새 목표점을 고르고 부드럽게 끌려간다(용수철 + 공기저항).
//  ② 팔랑임(flutter): 0.4~1.2초마다 위쪽으로 치우친 작은 충격이 더해져 나비 특유의 불규칙한 오르내림이 생긴다.
//  ③ 날갯짓: 빈도는 고정(약 4~6Hz). 날갯짓 구간(0.7~1.5초) 사이의 쉬는 때(0.8~1.9초)엔 날개를 V자로 편 채 미끄러지되, 그 중간중간 한두 번씩 날개를 친다. 한 번 칠 때마다 몸이 위로 솟았다가 가라앉는다.
//  ④ 방향과 보는 각도: 코(머리)는 날아가는 쪽을 향하고 화면 위에서 비스듬히 기울어 있다. 몸통 축을 천천히 돌려, 날개가 활짝 보이는 정면과 날개가 좁아 보이는 측면을 오간다.
//  ⑤ 반경 밖으로 나가면 되돌려 끌고, 앞뒤(깊이)로도 천천히 오간다.
import * as THREE from 'three';

// [날개, 몸통] — 모두 흰색 쪽에서 아주 조금씩만 다른 색조(차가운 흰색·따뜻한 흰색·분홍빛·노란빛)
const PALETTES = [['#ffffff', '#b9bccb'], ['#fffaf0', '#c4b8a8'], ['#f4f9ff', '#aab4c8'], ['#fff5f8', '#bfb0b8'], ['#fffff2', '#b8b6a0']];

// 날개 모양(몸통 옆 +x 방향으로 뻗음, 앞쪽이 +z). 윗날개는 크고, 아랫날개는 작게 뒤로.
const poly = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s; };
const wingGeo = shape => { const g = new THREE.ShapeGeometry(shape); g.rotateX(Math.PI / 2); return g; };   // XY 평면 → XZ 평면(날개가 몸통 옆으로 눕고 shape 의 y 가 앞쪽 z 가 됨)
const G = {
  upper: wingGeo(poly([[0.04, 0.12], [0.55, 0.78], [1.0, 0.62], [1.0, 0.1], [0.55, -0.08]])),
  lower: wingGeo(poly([[0.04, -0.04], [0.8, -0.12], [0.82, -0.52], [0.42, -0.68], [0.1, -0.4]])),
  body: new THREE.BoxGeometry(0.2, 0.2, 0.62),   // 몸통: 가로·세로가 같은 사각 상자
};

function makeButterfly(i){
  const [wingC, bodyC] = PALETTES[i % PALETTES.length];
  const root = new THREE.Group(), body = new THREE.Mesh(G.body, new THREE.MeshLambertMaterial({ color: bodyC, emissive: bodyC, emissiveIntensity: 0.35 }));
  const wm = new THREE.MeshLambertMaterial({ color: wingC, emissive: wingC, emissiveIntensity: 0.5, side: THREE.DoubleSide });
  const pivots = [];
  for (const sx of [1, -1]){
    const p = new THREE.Group(); p.scale.x = sx; p.position.x = sx * 0.06;   // 오른쪽·왼쪽(왼쪽은 좌우를 뒤집어 붙임)
    p.add(new THREE.Mesh(G.upper, wm), new THREE.Mesh(G.lower, wm)); root.add(p); pivots.push(p);
  }
  root.add(body); root.visible = false;
  return { root, pivots };
}

export function createButterflies(st, centerFn, { count = 2, radius = 0.45, life = Infinity, size = 0.055, zOff = 0.25 } = {}){
  const list = [], c0 = new THREE.Vector3(), R = a => Math.random() * a, L = size * 0.55;
  for (let i = 0; i < count; i++){
    const { root, pivots } = makeButterfly(i + Math.floor(R(5))); root.scale.setScalar(L); st.scene.add(root);
    list.push({ root, pivots, delay: i * 0.5, r: radius * (0.75 + R(0.5)), ph: R(6.28), flap: 4.2 + R(2), tilt: (Math.random() < 0.5 ? -1 : 1) * (0.35 + R(0.3)), vs: 0.5 + R(0.5), pos: null, vel: new THREE.Vector3(), tgt: new THREE.Vector3(), tgtT: 0, kick: 0, glide: 0.7 + R(0.8), glideT: 0.5 + R(0.8), mini: 0, miniT: 0.4, wing: 0, head: new THREE.Vector3(1, 0.3, 0).normalize() });
  }
  let t0 = null, last = null, scaleK = 1;   // scaleK: 보는 크기에 맞춰 나비·활동 반경을 함께 키움
  const toCam = new THREE.Vector3(), h = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), X0 = new THREE.Vector3(), M = new THREE.Matrix4(), off = new THREE.Vector3(), to = new THREE.Vector3();
  return {
    restart(tm){ t0 = tm; },
    setScale(k){ scaleK = k; },
    step(tm, on = true){
      if (t0 == null) t0 = tm;
      const dt = Math.min(0.05, last == null ? 0.016 : tm - last); last = tm;
      const age = tm - t0, c = centerFn(c0);
      for (const o of list){
        const a = age - o.delay;
        if (!on || a < 0 || a > life + 3){ o.root.visible = false; continue; }
        const leave = Math.max(0, a - life) / 3;
        if (!o.pos){ o.pos = new THREE.Vector3(c.x + (R(2) - 1) * o.r, c.y + 0.1 + R(0.3), c.z + zOff); o.tgt.copy(o.pos); }
        // ① 방황: 새 목표점
        o.tgtT -= dt;
        if (o.tgtT <= 0){ o.tgtT = 1.5 + R(2); o.tgt.set(c.x + (R(2) - 1) * o.r * scaleK, c.y - 0.05 + R(0.4) * scaleK, c.z + zOff + (R(2) - 1) * o.r * 0.5); }
        // ② 팔랑임
        o.kick -= dt;
        if (o.kick <= 0){ o.kick = 0.4 + R(0.8); o.vel.x += (R(2) - 1) * 0.05; o.vel.y += 0.02 + R(0.05); o.vel.z += (R(2) - 1) * 0.03; }
        to.copy(o.tgt).sub(o.pos);
        o.vel.x += (to.x * 2.2 - o.vel.x * 1.9) * dt; o.vel.y += (to.y * 3.4 - o.vel.y * 2.6 - 0.45) * dt; o.vel.z += (to.z * 2.2 - o.vel.z * 1.9) * dt;
        off.copy(o.pos).sub(c); off.z -= zOff; if (off.length() > o.r * 1.5) o.vel.addScaledVector(off.normalize(), -0.4 * dt);
        o.pos.addScaledVector(o.vel, dt);
        // ③ 날갯짓(드문 구간에만) + 한 번 칠 때마다 위로 솟음
        o.glideT -= dt;
        if (o.glideT <= -o.glide){ o.glideT = 0.8 + R(1.1); o.glide = 0.7 + R(0.8); o.miniT = 0.3 + R(0.5); }   // glideT > 0 인 동안이 쉬는 때(미끄러짐), 그 뒤 0.7~1.5초가 날갯짓 구간
        // 쉬는 동안 중간중간 날갯짓을 한두 번씩 끼워 넣는다(한 번은 날개 한 바퀴를 온전히 침)
        const resting = o.glideT > 0;
        if (resting){ o.miniT -= dt; if (o.miniT <= 0 && !(o.mini > 0)){ o.mini = Math.random() < 0.5 ? 1 : 2; o.miniT = 0.5 + R(0.9); o.wing = Math.floor(o.wing) + 1; } }   // 새 한 바퀴를 처음 위상에서 시작
        const flapping = !resting || o.mini > 0, hz = o.flap, prevBeat = Math.floor(o.wing);   // 날갯짓 빈도는 고정(속도에 따라 변하지 않음)
        o.wing += dt * hz * (flapping ? 1 : 0.12);
        if (flapping && Math.floor(o.wing) !== prevBeat){ o.vel.y += 0.16; if (o.mini > 0) o.mini--; }   // 한 바퀴를 칠 때마다 위로 솟음
        const gliding = !flapping;
        const ang = gliding ? 0.45 : 0.4 + 0.85 * Math.sin(o.wing * Math.PI * 2);   // 날개가 올라간 각도(rad): 미끄러질 땐 살짝 V자, 칠 땐 크게 위아래
        const lift = gliding ? 0 : Math.sin(o.wing * Math.PI * 2) * 0.02 * (size / 0.055);
        // ④ 방향·자세: 화면 평면에서의 진행 방향(코) + 비스듬한 기울기, 몸통 축 회전(정면↔측면)
        toCam.copy(st.camera.position).sub(o.pos).normalize();
        h.copy(o.vel).addScaledVector(toCam, -o.vel.dot(toCam));
        if (h.lengthSq() < 1e-6) h.copy(o.head); else h.normalize();
        o.head.lerp(h, Math.min(1, dt * 2.5)).normalize();
        Z.copy(o.head).applyAxisAngle(toCam, o.tilt * 0.6);   // 코를 화면 안에서 더 비틀어 몸통이 비스듬히 보이게
        const view = Math.pow(0.5 + 0.5 * Math.sin(tm * o.vs + o.ph), 1.4) * 1.3;   // 0 = 정면(날개 활짝), 약 1.3rad = 거의 옆모습
        X0.copy(toCam).cross(Z).normalize();
        Y.copy(toCam).multiplyScalar(Math.cos(view)).addScaledVector(X0, Math.sin(view)).normalize();   // 등 방향: 카메라 쪽에서 몸통 축 둘레로 view 만큼 돌림
        X.copy(Y).cross(Z).normalize(); Y.copy(Z).cross(X).normalize();
        M.makeBasis(X, Y, Z); o.root.quaternion.setFromRotationMatrix(M);
        o.root.position.set(o.pos.x, o.pos.y + lift, o.pos.z);
        o.pivots[0].rotation.z = ang; o.pivots[1].rotation.z = ang;   // (왼쪽 날개는 좌우를 뒤집어 붙였으니 같은 각도)
        o.root.scale.setScalar(L * scaleK * (1 - leave * 0.7));
        if (leave > 0) o.pos.y += leave * leave * 0.05;   // 끝날 때는 위로 날아가며 작아져 사라짐
        o.root.visible = leave < 0.99;
      }
    },
    dispose(){ list.forEach(o => { st.scene.remove(o.root); o.root.traverse(m => { if (m.material) m.material.dispose(); }); }); },
  };
}
