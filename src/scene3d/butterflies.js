// 픽셀 나비: 꽃을 열어볼 때 꽃다발 둘레를 날아다닌다. 작은 도트 그림(9×7) 한 장이 날갯짓하듯 좌우로 오므라들었다 펴지며, 느린 곡선 길을 따라 떠다닌다.
//  사용: const bf = createButterflies(st, () => centerVector3, { count: 4, radius: 0.45, life: 9 });  매 프레임 bf.step(tm)  끝나면 bf.dispose()
//  life 초가 지나면 위로 날아가 사라진다(기본은 계속 날아다님. 다시 보이려면 bf.restart(tm)). size 는 날개 폭(월드 단위, 기본 0.0275 = 처음 크기의 25%).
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

export function createButterflies(st, centerFn, { count = 4, radius = 0.45, life = Infinity, size = 0.0275, zOff = 0.25 } = {}){
  const list = [], c0 = new THREE.Vector3();
  for (let i = 0; i < count; i++){
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 5 / 11), new THREE.MeshBasicMaterial({ map: texFor(i + Math.floor(Math.random() * 5)), transparent: true, alphaTest: 0.5, depthWrite: false, side: THREE.DoubleSide }));
    m.renderOrder = 8; m.visible = false; st.scene.add(m);
    list.push({ m, ph: Math.random() * 6.28, a: 0.55 + Math.random() * 0.5, b: 0.8 + Math.random() * 0.7, r: radius * (0.7 + Math.random() * 0.6), h: 0.15 + Math.random() * 0.5, s: size * (0.85 + Math.random() * 0.4), flap: 11 + Math.random() * 5, delay: i * 0.5 });
  }
  let t0 = null;
  return {
    restart(tm){ t0 = tm; },
    step(tm, on = true){
      if (t0 == null) t0 = tm;
      const age = tm - t0, c = centerFn(c0);
      for (const o of list){
        const a = age - o.delay;
        if (!on || a < 0 || a > life + 3){ o.m.visible = false; continue; }
        const leave = Math.max(0, a - life) / 3, w = tm * o.a + o.ph;   // 끝날 때(life 이후 3초)는 위로 날아가며 작아져 사라짐
        const x = c.x + Math.cos(w) * o.r + Math.sin(w * 1.7) * o.r * 0.25, y = c.y + o.h + Math.sin(tm * o.b + o.ph) * 0.22 + leave * leave * 1.6, z = c.z + Math.sin(w * 0.9) * o.r * 0.6 + zOff;
        o.m.position.set(x, y, z);
        o.m.quaternion.copy(st.camera.quaternion);
        o.m.rotateZ(Math.sin(w * 2) * 0.35);   // 살짝 기울며 난다
        const fl = 0.28 + 0.72 * Math.abs(Math.sin(tm * o.flap + o.ph));   // 날갯짓(좌우로 오므라들었다 펴짐)
        o.m.scale.set(o.s * fl * (1 - leave * 0.7), o.s * (1 - leave * 0.7), 1);
        o.m.visible = leave < 0.99;
      }
    },
    dispose(){ list.forEach(o => { st.scene.remove(o.m); o.m.geometry.dispose(); o.m.material.dispose(); }); },
  };
}
