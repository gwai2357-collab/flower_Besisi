// 첫 화면 "불쑥": 화면 가장자리에서 예시 캐릭터가 몸을 기울여 불쑥 나왔다가 들어간다. 꽃다발 없이 캐릭터가 있다는 것만 알리는 효과.
// 캐릭터는 카메라에 붙어 있어서(카메라를 돌리거나 당겨도 화면 같은 자리에) 한쪽 옆에서 머리·어깨만 보이고, 몸을 기울여 허리 아래(하반신 경계)는 화면 밖으로 넘어가게 둔다.
// 일정 주기마다 확률로 나오고 동시에 최대 max명(기본 2). 캐릭터는 character-examples 의 예시를 무작위로, 자세는 기본으로.
import * as THREE from 'three';
import { makeCharacter } from './characters.js';

const D = 0.8;                       // 카메라 앞 거리(꽃다발보다 가깝게: 늘 앞에 보이도록)
const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
const easeOut = x => { x = Math.min(1, Math.max(0, x)); return 1 - Math.pow(1 - x, 3); };   // 감속하며 슬그머니 다가옴(넘치지 않음)
const easeIn = x => { x = Math.min(1, Math.max(0, x)); return x * x; };   // 퇴장: 점점 빨라지며 휙

export function createPeeker(st, specs, { period = 10000, chance = 0.5, hold = [1000, 1900], max = 2, topChance = 0.15, pairChance = 0.3, boost = () => 1, onTap = null } = {}){   // boost(): 지금 확률에 곱할 값(예: 송이다발이 나오는 동안 올림)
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
    const s = (vh * 0.25 * 1.3) / H, headY = box.max.y - 0.2 * H;
    obj.position.set(-(box.min.x + box.max.x) / 2, -headY, 0);   // 머리 가운데를 축으로 기울인다
    const pivot = new THREE.Group(); pivot.add(obj); pivot.scale.setScalar(s); root.add(pivot);
    // 머리(얼굴)가 화면 안으로 들어오는 양: 얼굴이 빼꼼 보일 만큼, 몸 높이의 28%(머리 중심이 가장자리에서 그만큼만 안쪽). 몸은 가장자리 쪽으로 뻗으므로 하반신은 늘 화면 밖이다.
    const inset = 0.28 * H * s;
    // 가끔(15%) 화면 위쪽 가장자리에서 아래로 거꾸로 매달려 나온다(동시에 하나만). 나머지는 왼쪽·오른쪽 옆에서 몸을 안쪽으로 기울여 나온다.
    const hasTop = list.some(c => c.top), top = !hasTop && Math.random() < topChance, base = { pivot, obj, t0: performance.now(), in: 1900, stay: hold[0] + Math.random() * (hold[1] - hold[0]), out: 200 };   // 등장은 느리게(1.9초, 감속), 퇴장은 빠르게(0.2초)
    if (top){
      const xh = (Math.random() * 0.6 - 0.3) * vw, tdir = Math.random() < 0.5 ? -1 : 1, tilt = THREE.MathUtils.degToRad(18 + Math.random() * 17);
      const insetTop = 0.62 * H * s;   // 위에서 나올 때는 훨씬 더 내려와서(28% → 62%) 눈이 보이게(거꾸로라 턱이 먼저 보이므로)
      list.push({ ...base, top: true, side: 0, rot: Math.PI + tdir * tilt, xIn: xh, xOut: xh, yIn: vh / 2 - insetTop, yOut: vh / 2 + 0.3 * vh, yh: vh / 2 });
    } else {
      // 이미 나와 있는 쪽의 반대편을 먼저 고른다(두 명이 한쪽에 겹치지 않게)
      const usedSides = list.filter(c => !c.top).map(c => c.side), freeSides = [-1, 1].filter(x => !usedSides.includes(x)), side = (freeSides.length ? freeSides : [-1, 1])[Math.floor(Math.random() * (freeSides.length || 2))];
      const phi = THREE.MathUtils.degToRad(56 + Math.random() * 10);   // 안쪽으로 많이 기울임(오른쪽에서는 왼쪽으로, 왼쪽에서는 오른쪽으로)
      // 높이: 대부분 화면 가운데~아래쪽(가운데 위 약간 ~ 아래 버튼 위). 같은 쪽에 이미 있으면 높이가 겹치지 않게
      let yh = 0; for (let tr = 0; tr < 8; tr++){ yh = (Math.random() * 0.4 - 0.3) * vh; if (list.every(c => c.side !== side || Math.abs(c.yh - yh) > 0.16 * vh)) break; }
      list.push({ ...base, top: false, side, rot: side * phi, xIn: side * (vw / 2 - inset), xOut: side * (vw / 2 + 0.22 * vw), yIn: yh, yOut: yh, yh });
    }
  };
  const dispose1 = c => { root.remove(c.pivot); c.pivot.traverse(o => { if (o.geometry) o.geometry.dispose(); }); };

  const off = st.onFrame(() => {
    for (let q = list.length - 1; q >= 0; q--){
      const c = list[q], t = performance.now() - c.t0, T = c.in + c.stay + c.out;
      if (t >= T){ dispose1(c); list.splice(q, 1); continue; }
      const k = t < c.in ? easeOut(t / c.in) : t < c.in + c.stay ? 1 : 1 - easeIn((t - c.in - c.stay) / c.out);
      c.pivot.position.set(c.xOut + (c.xIn - c.xOut) * k, c.yOut + (c.yIn - c.yOut) * k, -D);
      c.pivot.rotation.z = c.rot + Math.sin(t / 260 + q) * 0.03;   // 가만히 있는 동안 살짝 흔들림
      if (c.obj.userData.charAnim) c.obj.userData.charAnim(t / 1000);   // 숨쉬기·깜빡임·귀
    }
  });
  // 한 번 나올 때 pairChance 확률로 바로 한 명 더(두 명이 같이 나옴)
  // 나와 있는 캐릭터를 '톡' 누르면 onTap(캐릭터 목록 번호). 드래그하다가 손이 캐릭터 위에서 떨어진 것은 무대가 탭으로 치지 않으므로(움직임 8px 이상) 자연히 무시된다.
  const offTap = onTap ? st.onTap(e => {
    const hit = st.pick(e, list.map(c => c.pivot)); if (!hit) return;
    let o = hit.object; while (o && !list.some(c => c.pivot === o)) o = o.parent;
    const c = list.find(x => x.pivot === o); if (!c) return;
    const t = performance.now() - c.t0; if (t > c.in + c.stay) return;   // 들어가는 중이면 무시(나오는 중에는 누를 수 있음)
    onTap(c);
  }) : () => {};
  const timer = setInterval(() => { const b = boost(); if (list.length < max && Math.random() < Math.min(1, chance * b)){ spawn(); if (list.length < max && Math.random() < Math.min(1, pairChance * b)) spawn(); } }, period);
  return { dispose(){ clearInterval(timer); off(); offTap(); while (list.length) dispose1(list.pop()); cam.remove(root); } };
}
