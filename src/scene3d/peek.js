// 첫 화면 "불쑥": 화면 가장자리에서 예시 캐릭터가 몸을 기울여 불쑥 나왔다가 들어간다. 꽃다발 없이 캐릭터가 있다는 것만 알리는 효과.
// 캐릭터는 카메라에 붙어 있어서(카메라를 돌리거나 당겨도 화면 같은 자리에) 한쪽 옆에서 머리·어깨만 보이고, 몸을 기울여 허리 아래(하반신 경계)는 화면 밖으로 넘어가게 둔다.
// 일정 주기마다 확률로 나오고 동시에 최대 max명(기본 2). 캐릭터는 character-examples 의 예시를 무작위로, 자세는 기본으로.
import * as THREE from 'three';
import { makeCharacter } from './characters.js';

const D = 0.8;                       // 카메라 앞 거리(꽃다발보다 가깝게: 늘 앞에 보이도록)
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
const backOut = x => { const c = 1.35; x = Math.min(1, Math.max(0, x)) - 1; return 1 + (c + 1) * x * x * x + c * x * x; };   // 살짝 넘쳤다 자리잡는 등장

export function createPeeker(st, specs, { period = 6000, chance = 0.7, hold = [2200, 3800], max = 2 } = {}){
  if (!specs.length) return { dispose(){} };
  const cam = st.camera; if (!cam.parent) st.scene.add(cam);   // 카메라 아래에 달린 물체도 그려지게
  const root = new THREE.Group(); cam.add(root);
  const list = []; let last = -1;

  const spawn = () => {
    let k = Math.floor(Math.random() * specs.length); if (specs.length > 1 && k === last) k = (k + 1) % specs.length; last = k;
    const spec = { ...JSON.parse(JSON.stringify(specs[k].spec)), pose: 0, hold: 0 };
    let obj; try { obj = makeCharacter(spec); } catch (e) { console.warn('peek 캐릭터 실패', e); return; }
    const FG = obj.userData.F && obj.userData.F.children[0]; if (FG && FG.children.length) FG.children[FG.children.length - 1].visible = false;   // 손에 든 꽃은 숨김
    obj.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(obj), H = box.max.y - box.min.y;
    const vh = 2 * D * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), vw = vh * cam.aspect;   // 그 거리에서 보이는 화면 크기
    // 이미 나와 있는 쪽의 반대편을 먼저 고른다(두 명이 한쪽에 겹치지 않게)
    const usedSides = list.map(c => c.side), freeSides = [-1, 1].filter(x => !usedSides.includes(x)), side = (freeSides.length ? freeSides : [-1, 1])[Math.floor(Math.random() * (freeSides.length || 2))];
    const phi = THREE.MathUtils.degToRad(56 + Math.random() * 10);   // 안쪽으로 많이 기울임
    const s = (vh * 0.25) / H, headY = box.max.y - 0.2 * H, waist = box.min.y + 0.5 * H;
    obj.position.set(-(box.min.x + box.max.x) / 2, -headY, 0);   // 머리 가운데를 축으로 기울인다
    const pivot = new THREE.Group(); pivot.add(obj); pivot.scale.setScalar(s); pivot.rotation.z = side * phi;   // 오른쪽에서는 왼쪽으로, 왼쪽에서는 오른쪽으로 기울임
    root.add(pivot);
    // 머리(얼굴)가 화면 안으로 들어오는 양 = 몸 끝(발)이 화면 가장자리를 막 넘어가는 만큼: 기울기가 클수록 몸이 옆으로 많이 뻗어서 얼굴을 더 안쪽까지 보여도 하반신이 화면 밖에 있다.
    const feetOut = (headY - box.min.y) * s * Math.sin(phi);
    const inset = Math.max(0.06, Math.min(0.13, feetOut - 0.01));
    // 높이: 가운데보다 약간 아래부터 화면 맨 위까지(위쪽 말풍선은 이 위에 그려짐). 같은 쪽에 이미 있으면 높이가 겹치지 않게
    let yh = 0; for (let tr = 0; tr < 8; tr++){ yh = (Math.random() * 0.52 - 0.1) * vh; if (list.every(c => c.side !== side || Math.abs(c.yh - yh) > 0.18 * vh)) break; }
    list.push({ pivot, obj, side, t0: performance.now(), in: 520, stay: hold[0] + Math.random() * (hold[1] - hold[0]), out: 420, xIn: side * (vw / 2 - inset), xOut: side * (vw / 2 + 0.22 * vw), yh, phi });
  };
  const dispose1 = c => { root.remove(c.pivot); c.pivot.traverse(o => { if (o.geometry) o.geometry.dispose(); }); };

  const off = st.onFrame(() => {
    for (let q = list.length - 1; q >= 0; q--){
      const c = list[q], t = performance.now() - c.t0, ph = c.phi, T = c.in + c.stay + c.out;
      if (t >= T){ dispose1(c); list.splice(q, 1); continue; }
      const k = t < c.in ? backOut(t / c.in) : t < c.in + c.stay ? 1 : 1 - ease((t - c.in - c.stay) / c.out);
      c.pivot.position.set(c.xOut + (c.xIn - c.xOut) * k, c.yh, -D);
      c.pivot.rotation.z = c.side * (ph + Math.sin(t / 260 + q) * 0.03);   // 가만히 있는 동안 살짝 흔들림
      if (c.obj.userData.charAnim) c.obj.userData.charAnim(t / 1000);   // 숨쉬기·깜빡임·귀
    }
  });
  const timer = setInterval(() => { if (list.length < max && Math.random() < chance) spawn(); }, period);
  return { dispose(){ clearInterval(timer); off(); while (list.length) dispose1(list.pop()); cam.remove(root); } };
}
