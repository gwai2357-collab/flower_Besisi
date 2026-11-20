// 첫 화면 "불쑥": 화면 가장자리에서 예시 캐릭터가 몸을 기울여 불쑥 나왔다가 들어간다. 꽃다발 없이 캐릭터가 있다는 것만 알리는 효과.
// 캐릭터는 카메라에 붙어 있어서(카메라를 돌리거나 당겨도 화면 같은 자리에) 한쪽 옆에서 머리·어깨만 보이고, 몸을 기울여 허리 아래(하반신 경계)는 화면 밖으로 넘어가게 둔다.
// 일정 주기마다 확률로 한 명씩(동시에 한 명). 캐릭터는 character-examples 의 예시를 무작위로, 자세는 기본으로.
import * as THREE from 'three';
import { makeCharacter } from './characters.js';

const D = 0.8;                       // 카메라 앞 거리(꽃다발보다 가깝게: 늘 앞에 보이도록)
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
const backOut = x => { const c = 1.35; x = Math.min(1, Math.max(0, x)) - 1; return 1 + (c + 1) * x * x * x + c * x * x; };   // 살짝 넘쳤다 자리잡는 등장

export function createPeeker(st, specs, { period = 6000, chance = 0.55, hold = [2200, 3800] } = {}){
  if (!specs.length) return { dispose(){} };
  const cam = st.camera; if (!cam.parent) st.scene.add(cam);   // 카메라 아래에 달린 물체도 그려지게
  const root = new THREE.Group(); cam.add(root);
  let cur = null, last = -1;

  const spawn = () => {
    let k = Math.floor(Math.random() * specs.length); if (specs.length > 1 && k === last) k = (k + 1) % specs.length; last = k;
    const spec = { ...JSON.parse(JSON.stringify(specs[k].spec)), pose: 0, hold: 0 };
    let obj; try { obj = makeCharacter(spec); } catch (e) { console.warn('peek 캐릭터 실패', e); return; }
    const FG = obj.userData.F && obj.userData.F.children[0]; if (FG && FG.children.length) FG.children[FG.children.length - 1].visible = false;   // 손에 든 꽃은 숨김
    obj.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(obj), H = box.max.y - box.min.y;
    const vh = 2 * D * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), vw = vh * cam.aspect;   // 그 거리에서 보이는 화면 크기
    const side = Math.random() < 0.5 ? -1 : 1, phi = THREE.MathUtils.degToRad(34 + Math.random() * 10);
    const s = (vh * 0.5) / H, headY = box.max.y - 0.2 * H, waist = box.min.y + 0.5 * H;
    obj.position.set(-(box.min.x + box.max.x) / 2, -headY, 0);   // 머리 가운데를 축으로 기울인다
    const pivot = new THREE.Group(); pivot.add(obj); pivot.scale.setScalar(s); pivot.rotation.z = side * phi;   // 오른쪽에서는 왼쪽으로, 왼쪽에서는 오른쪽으로 기울임
    root.add(pivot);
    const below = (headY - waist) * s;                                  // 머리에서 허리까지의 거리
    const inset = Math.max(0.05, Math.min(0.13, below * Math.sin(phi) - 0.05));   // 머리가 화면 안으로 들어오는 양: 허리가 화면 밖에 있도록 작게
    const yh = (Math.random() * 0.34 - 0.08) * vh;                      // 가운데 약간 위쪽(아래 버튼·위 막대 피함)
    cur = { pivot, obj, side, t0: performance.now(), in: 520, stay: hold[0] + Math.random() * (hold[1] - hold[0]), out: 420, xIn: side * (vw / 2 - inset), xOut: side * (vw / 2 + 0.22 * vw), yh, phi };
  };
  const dispose1 = c => { root.remove(c.pivot); c.pivot.traverse(o => { if (o.geometry) o.geometry.dispose(); }); };

  const off = st.onFrame(() => {
    if (!cur) return;
    const t = performance.now() - cur.t0, ph = cur.phi, T = cur.in + cur.stay + cur.out;
    if (t >= T){ dispose1(cur); cur = null; return; }
    const k = t < cur.in ? backOut(t / cur.in) : t < cur.in + cur.stay ? 1 : 1 - ease((t - cur.in - cur.stay) / cur.out);
    cur.pivot.position.set(cur.xOut + (cur.xIn - cur.xOut) * k, cur.yh, -D);
    cur.pivot.rotation.z = cur.side * (ph + Math.sin(t / 260) * 0.03);   // 가만히 있는 동안 살짝 흔들림
    if (cur.obj.userData.charAnim) cur.obj.userData.charAnim(t / 1000);   // 숨쉬기·깜빡임·귀
  });
  const timer = setInterval(() => { if (!cur && Math.random() < chance) spawn(); }, period);
  return { dispose(){ clearInterval(timer); off(); if (cur){ dispose1(cur); cur = null; } cam.remove(root); } };
}
