// 단체 감사 스냅 엔진 (group-snap-v0/src/main.js 를 앱에 붙인 것, docs: group-snap-v0/handoff-group-snap-v1.md)
//  앱(호스트, src/screens/receive-g-3-snap.js)이 iframe 으로 띄우고(?host=1) 메시지로 조종한다. 혼자 열면(호스트 없이) 시험 페이지처럼 조작판이 보인다.
// 단체 감사 스냅 v0 — 받은 사람 + 참여자. 참여자 4명까지 네 컷, 5명부터 한 장 단체사진.
// 캐릭터·꽃다발은 로컬 besisi(11/22)의 characters.js, 꽃 생성기(flower/bouquet-build.js)와 예시 꽃다발을 그대로 씀.
import '/src/bundle.js';
import * as THREE from 'three';
import { makeCharacter, randomSpec } from '/src/scene3d/characters.js';
import { SNAP } from '/src/scene3d/stage.js';
import { initFlowerBouquet, renderFlowerBouquet } from '/src/flower/bouquet-build.js';
import { EXAMPLES } from './examples.js';

const $ = id => document.getElementById(id);
const clone = o => JSON.parse(JSON.stringify(o));
const ri = n => Math.floor(Math.random() * n);
const MAX_P = 40, FOUR_MAX = 3;   // 받은 사람 포함 4명까지(참여자 3명) 네 컷, 5명부터 한 장 단체

// ---------- 포즈 8개 (네 컷·단체 공통) ----------
const POSES = [
  { id: 'side',   label: '나란히' },
  { id: 'tada',   label: '다 같이 짠' },
  { id: 'give',   label: '꽃 건네기' },
  { id: 'shy',    label: '수줍게 기대기' },
  { id: 'lens',   label: '렌즈로 우르르' },
  { id: 'circle', label: '둘러싸기' },
  { id: 'jump',   label: '폴짝' },
  { id: 'rows',   label: '앞뒤 두 줄' },
  { id: 'free',   label: '각자 따로' },
  { id: 'faces',  label: '얼굴 모으기' },
  { id: 'vall',   label: '다 같이 브이' },     // 바깥쪽 손으로 브이, 다른 손은 꽃다발
  { id: 'chin',   label: '꽃받침' },           // 두 손을 턱 밑에 모으고 꽃다발도 턱 밑으로
  { id: 'wave',   label: '손 흔들기' },        // 캐릭터 코드의 인사 자세(4)
  { id: 'heart',  label: '손가락 하트' },
  { id: 'flowers', label: '꽃 가득' },        // 꽃다발을 앞으로 모아 내밀고 화면을 꽃으로 꽉 채움(얼굴은 잘려도 됨)      // 한 손으로 볼 옆에 하트, 다른 손은 꽃다발   // 얼굴이 꽉 찬 가까운 샷. 몸은 그대로, 고개만 안쪽으로 기울여 모음   // 시험: 사람마다 동작·박자가 다름
];

// ---------- 예시 데이터 ----------
const NICKS = ['지우', '민호', '서연', '하준', '도윤', '수아', '예린', '건우', '유나', '시우', '채원', '준서', '하은', '태오', '다인', '로아', '은찬', '소율', '이안', '나연',
  '재윤', '아린', '현우', '지안', '루나', '서준', '하린', '규리', '도현', '윤슬', '민재', '가온', '세아', '우진', '봄', '단비', '한결', '새롬', '보리', '다온', '하늘'];
// 예시 꽃다발(flower-examples → public/flower/examples). 받은 사람은 큰 다발, 참여자는 송이다발
let FEX = [];   // [{ file, name, data }]
const BIG_DEF = 4, SMALL_ORDER = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 8];
let bqNext = 0;
const bqCache = new Map();
function heldBouquet(i){ if (!bqCache.has(i)) bqCache.set(i, renderFlowerBouquet(FEX[i].data)); return bqCache.get(i).clone(); }
// 브이 손가락(감사 스냅 엔진의 소품을 그대로 옮김): 검지·중지 두 개를 손 위에 V자로
function addVFingers(u, color){
  const mat = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85 });
  u.vf = u.arm.hands.map((hm, i) => {
    const s = i ? 1 : -1, v = new THREE.Group(); hm.add(v);
    for (const a of [-0.36, 0.36]){ const L = 0.085, ang = a + s * 0.06, bx = s * 0.004 - Math.sign(a) * 0.011, by = 0.035;
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, L, 2, 5), mat); m.position.set(bx - Math.sin(ang) * L / 2, by + Math.cos(ang) * L / 2, 0.012); m.rotation.z = ang; v.add(m); }
    v.visible = false; return v;
  });
  // 손가락 하트: 손 위에 작은 빨간 하트(감사 스냅 엔진의 하트 모양)
  u.hf = u.arm.hands.map((hm, i) => { const h = new THREE.Mesh(HEART_GEO, HEART_MAT); h.scale.setScalar(0.07); h.position.set((i ? 1 : -1) * 0.01, 0.075, 0.03); h.visible = false; hm.add(h); return h; });
}
const HEART_GEO = (() => { const s = new THREE.Shape(); s.moveTo(0, -0.5);
  s.bezierCurveTo(-0.2, -0.3, -0.6, -0.05, -0.55, 0.25); s.bezierCurveTo(-0.5, 0.55, -0.1, 0.6, 0, 0.3);
  s.bezierCurveTo(0.1, 0.6, 0.5, 0.55, 0.55, 0.25); s.bezierCurveTo(0.6, -0.05, 0.2, -0.3, 0, -0.5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -0.125); return g; })();
const HEART_MAT = new THREE.MeshStandardMaterial({ color: '#e8476a', flatShading: true, roughness: 0.6 });
// 팔 길이 제한: 손이 어깨에서 maxL 보다 멀면 어깨 쪽으로 당기고(꽃다발도 같이), 팔 조각을 다시 맞춤.
// 단체 사진에서 내밀기 자세(팔이 1.5배로 늘어남)에 몸까지 옆으로 돌면 팔이 옆사람 얼굴을 가로질러 길게 뻗어 보였음
function clampArms(u, maxL){
  const A = u.arm; let mx = 0, my = 0, mz = 0, n = 0;
  A.hands.forEach((m, i) => { _d.copy(m.position).sub(A.sh[i]); const l = _d.length(); if (l > maxL){ const k = maxL / l - 1; mx += _d.x * k; my += _d.y * k; mz += _d.z * k; n++; m.position.copy(A.sh[i]).addScaledVector(_d, maxL / l); } });
  if (!n) return;
  for (const p of A.parts){
    _a.copy(A.sh[p.i]).lerp(A.hands[p.i].position, p.t0); _b.copy(A.sh[p.i]).lerp(A.hands[p.i].position, p.t1);
    p.m.position.copy(_a).add(_b).multiplyScalar(0.5); _d.copy(_b).sub(_a); const len = _d.length();
    p.m.quaternion.setFromUnitVectors(_up, _d.normalize()); p.m.scale.set(1, len / p.len0, 1);
  }
  u.F.position.x += mx / n; u.F.position.y += my / n; u.F.position.z += mz / n;
}
// 두 손 자세를 덧씌움(꽃받침 등): h 두 손 위치, f 꽃다발 위치, fr 꽃다발 기울기
function applyBoth(u, h, f, fr, amt){
  const A = u.arm, hands = A.hands.map((m, i) => m.position.clone().lerp(new V3(...h[i]), amt));
  for (const p of A.parts){
    _a.copy(A.sh[p.i]).lerp(hands[p.i], p.t0); _b.copy(A.sh[p.i]).lerp(hands[p.i], p.t1);
    p.m.position.copy(_a).add(_b).multiplyScalar(0.5); _d.copy(_b).sub(_a); const len = _d.length();
    p.m.quaternion.setFromUnitVectors(_up, _d.normalize()); p.m.scale.set(1, len / p.len0, 1);
  }
  A.hands.forEach((m, i) => m.position.copy(hands[i]));
  u.F.position.lerp(new V3(...f), amt); u.F.rotation.x += fr[0] * amt;
}
// 지금 자세 위에 '한 손 브이'를 덧씌움: side -1 = 왼손, +1 = 오른손. 다른 손이 꽃다발을 한 손으로 쥠
const V3 = THREE.Vector3, _a = new V3(), _b = new V3(), _d = new V3(), _up = new V3(0, 1, 0);
function applyV(u, side, amt, heart = false){
  const A = u.arm, up = side < 0 ? 0 : 1, other = 1 - up;
  const hands = A.hands.map(m => m.position.clone());
  hands[up].lerp(heart ? new V3(side * 0.3, 0.72, 0.36) : new V3(side * 0.36, 0.86, 0.27), amt);   // 하트는 볼 옆, 브이는 머리 옆 위
  hands[other].lerp(new V3(-side * 0.05, 0.46, 0.34), amt);
  for (const p of A.parts){
    _a.copy(A.sh[p.i]).lerp(hands[p.i], p.t0); _b.copy(A.sh[p.i]).lerp(hands[p.i], p.t1);
    p.m.position.copy(_a).add(_b).multiplyScalar(0.5); _d.copy(_b).sub(_a); const len = _d.length();
    p.m.quaternion.setFromUnitVectors(_up, _d.normalize()); p.m.scale.set(1, len / p.len0, 1);
  }
  A.hands.forEach((m, i) => m.position.copy(hands[i]));
  u.F.position.lerp(new V3(-side * 0.05, 0.46, 0.34), amt); u.F.rotation.z += side * 0.2 * amt;
  u.vf.forEach((v, i) => { v.visible = !heart && i === up && amt > 0.5; }); u.hf.forEach((h, i) => { h.visible = heart && i === up && amt > 0.5; });
}

let uid = 0;
const exSpec = i => clone(EXAMPLES[i].spec);
function person(role, exIdx){
  const spec = exIdx >= 0 ? exSpec(exIdx) : randomSpec();
  const bq = role === 'recv' ? BIG_DEF : SMALL_ORDER[(bqNext++) % SMALL_ORDER.length];
  return { id: ++uid, role, ex: exIdx, spec, nick: '', obj: null, bq };
}
const people = [];
people.push(Object.assign(person('recv', 13), { nick: NICKS[0] }));   // 받은 사람: 단발 사람
const order = [2, 9, 0, 11, 25, 5, 16, 30, 24, 21, 3, 18, 7, 27, 12, 31, 1, 22, 26, 19, 8, 29, 4, 23, 17, 6, 10, 20, 14, 15, 28];
let exNext = 0;
function addParticipant(){
  if (people.length - 1 >= MAX_P) return;
  const ex = exNext < order.length ? order[exNext++] : -1;
  const p = person('part', ex); p.nick = NICKS[(people.length) % NICKS.length]; people.push(p);
}
for (let i = 0; i < 3; i++) addParticipant();
let me = 1;   // 링크를 연 사람(기기 토큰이 맞은 참여자). -1 = 참여자가 아님

const look = { sticker: true, vmix: true, bg: '#f2c6cf', frame: '#fffaf6', filter: 0, names: false, mark: true, text: '고마워요, 다들!' };
let cutPoses = [0, 1, 9, 4], cutSeeds = [0, 1, 2, 3].map(k => 7919 + k * 104729 + 17), focusK = 0, groupPose = 10,   // 네 컷: 칸마다 포즈와 자리(seed)를 따로 가짐 → 칸 하나만 떼어 저장·교체 가능
 frozen = false, flash = 0;

// ---------- 렌더러: 칸 하나 크기의 WebGL 캔버스에 그린 뒤 2D 캔버스(사진)에 옮겨 붙임 ----------
const gl = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas: gl, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight('#fff6f2', '#f0d0d8', 1.3));
const fill = new THREE.DirectionalLight('#ffffff', 0.6); fill.position.set(0, 0.4, 2); scene.add(fill);
const sun = new THREE.DirectionalLight('#fff4e6', 2.0); sun.position.set(1.2, 2.6, 1.4); scene.add(sun);
const camera = new THREE.PerspectiveCamera(30, 4 / 3, 0.05, 60);
const castG = new THREE.Group(); scene.add(castG);

const rt = new THREE.WebGLRenderTarget(16, 16, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const post = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postMat = new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: rt.texture }, uSize: { value: new THREE.Vector2(16, 16) }, uLevels: { value: 32 }, uFilter: { value: 0 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSize; uniform float uLevels, uFilter; varying vec2 vUv;
    float bayer(vec2 p){ int x=int(mod(p.x,4.0)), y=int(mod(p.y,4.0)); int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return float(m[x+y*4])/16.0-0.5; }
    void main(){ gl_FragColor=vec4(texture2D(tDiffuse,vUv).rgb,1.0);
      #include <colorspace_fragment>
      vec3 c = gl_FragColor.rgb; float g = dot(c, vec3(0.299,0.587,0.114));
      if (uFilter > 0.5 && uFilter < 1.5) c = vec3(g);
      else if (uFilter > 1.5 && uFilter < 2.5) c = vec3(g*1.07+0.04, g*0.93+0.02, g*0.74);
      else if (uFilter > 2.5 && uFilter < 3.5) c = mix(c, vec3(g), 0.32) * vec3(1.08, 0.97, 0.82) + vec3(0.05, 0.03, 0.0);
      else if (uFilter > 3.5) c = mix(c, vec3(1.0), 0.16) * vec3(1.02, 0.99, 1.0) + 0.02;
      float d=bayer(floor(vUv*uSize))/uLevels; gl_FragColor.rgb=floor((c+d)*uLevels+0.5)/uLevels; }`,
  depthTest: false, depthWrite: false });
post.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));
const PS_H = 160;   // 칸 하나의 PS1 세로 픽셀 수

// ---------- 캐릭터 만들기·크기 재기 ----------
function build(p){
  if (p.obj){ castG.remove(p.obj); }
  const s = clone(p.spec); s.pose = 0;
  // 큰 다발을 들면 캐릭터 코드가 다발을 왼쪽으로 눕히고 고개·몸을 오른쪽으로 빼꼼 기울임 → 모두가 한쪽으로 쏠려 보였음.
  // 참여자는 기울이지 않음(single). 받은 사람도 큰 다발 빼꼼(고개 20도·상체 기울임)을 끔(noTilt) → 다른 포즈 기울기에 더해져 고개가 유난히 꺾이던 것
  const bqD = p.bqData || FEX[p.bq].data;
  const obj = makeCharacter({ ...s, noTilt: true }, { bouquet: { ...bqD, scale: p.role === 'recv' ? 1.0 : 0.85, single: p.role !== 'recv' }, renderBouquet: () => (p.bqData ? renderFlowerBouquet(p.bqData) : heldBouquet(p.bq)) });
  const u = obj.userData;
  obj.updateMatrixWorld(true);
  const tb = new THREE.Box3().setFromObject(u.torso); p.waist = tb.min.y; p.bodyW = tb.max.x - tb.min.x;   // 몸통(상반신) 아래 끝
  const cloth = u.torso.material.color.clone();
  addVFingers(u, u.arm.hands[0].material.color);
  // (네 컷) 몸통 아래를 같은 옷 색 통으로 길게 이어 붙임 → 경계가 안 보임
  const lt = u.torso.worldToLocal(new V3(0, p.waist, 0)).y;
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 1.6, 8, 1, true), u.torso.material);
  skirt.position.y = lt + 0.01 - 0.8; u.torso.add(skirt); u.pillar = skirt;
  // (단체) 임시 하반신: 바지(옷보다 어두운 색) + 짧은 다리 두 개 + 신발. 바닥(y=0)까지
  const legs = new THREE.Group(), dark = cloth.clone().multiplyScalar(0.62), pm = new THREE.MeshStandardMaterial({ color: dark, flatShading: true, roughness: 0.9 });
  const legC = new THREE.MeshStandardMaterial({ color: u.arm.hands[0].material.color, flatShading: true, roughness: 0.9 }), shoe = new THREE.MeshStandardMaterial({ color: '#3a3236', flatShading: true, roughness: 0.8 });
  const groundL = u.torso.worldToLocal(new V3(0, 0, 0)).y, H = Math.max(0.12, lt - groundL);
  const pants = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.27, H * 0.45, 8), pm); pants.position.y = lt - H * 0.225 + 0.01; legs.add(pants);
  for (const sx of [-0.12, 0.12]){
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, H * 0.5, 6), pm); leg.position.set(sx, lt - H * 0.45 - H * 0.25, 0); legs.add(leg);
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.07, 0.19), shoe); sh.position.set(sx, groundL + 0.035, 0.03); legs.add(sh);
  }
  legs.visible = false; u.torso.add(legs); u.legs = legs;
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3());
  p.w = Math.min(size.x, 0.75); p.top = box.max.y;
  // 실제 얼굴 크기 재기: 눈 높이, 머리 상자(귀·모자 포함), 얼굴 폭
  const hb = new THREE.Box3().setFromObject(u.headPivot), hs = hb.getSize(new THREE.Vector3()), ev = new THREE.Vector3();
  p.eye = u.eyes.length ? u.eyes.reduce((a, e) => a + e.getWorldPosition(ev).y, 0) / u.eyes.length : hb.getCenter(ev).y;
  p.headH = Math.min(hs.y, 0.9); p.headW = Math.min(hs.x, 0.9);
  p.faceTop = Math.min(hb.max.y, p.eye + p.headH * 0.45);   // 이마(긴 귀·뿔 끝은 잘려도 됨)
  p.chin = p.eye - p.headH * 0.42;
  p.chinR = hb.min.y; p.topR = Math.min(hb.max.y, p.eye + (p.eye - hb.min.y) * 1.05);   // 실제 머리 아래 끝·위 끝(긴 귀 끝은 뺌): 얼굴 모으기에서 맞닿게 쌓을 때 씀
  p.h = p.faceTop;   // 키(크기 순 정렬용): 꽃다발·하반신은 빼고 얼굴 맨 위까지
  obj.userData.phase0 = obj.userData.phase;
  p.obj = obj; castG.add(obj);
}
// (캐릭터는 꽃 데이터를 불러온 뒤 start()에서 만든다)

// ---------- 배치 ----------
// 사람 순서: 받은 사람이 가운데, 참여자는 좌우로 번갈아.
let curCut = 0, landK = 1;   // landK: '각자 따로' 폴짝 높이 배율(찍힌 사진·라이브 끝에선 0 → 모두 바닥에)
// 단체 한 장은 포즈 네 개만: 각자 따로 · 꽃 건네기 · 얼굴 모으기 · 다 같이 브이
const GROUP_IDS = ['free', 'give', 'faces', 'vall'], GROUP_POSES = GROUP_IDS.map(id => POSES.findIndex(p => p.id === id));
const okGroup = i => GROUP_POSES.includes(i) ? i : GROUP_POSES[3];   // 지금 그리는 칸
function rng(seed){ let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function shuffled(arr, r){ const a = arr.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function centerOrder(n){ const o = []; for (let i = 0; i < n; i++) o.push(i % 2 ? -Math.ceil(i / 2) : Math.ceil(i / 2)); return o; }   // 0, -1, 1, -2, 2 ...
const avgW = () => people.reduce((a, p) => a + p.w, 0) / people.length;
const avgH = () => people.reduce((a, p) => a + p.h, 0) / people.length;

// 반환: 사람마다 { x, y, z, ry, rz, s, pose, sync } + 카메라 { fit 배율, 높이 }
function layout(poseIdx, t, group){
  const id = POSES[poseIdx].id, n = people.length, W = avgW() * (group ? 0.9 : 0.84), out = [];
  let rows;
  if (!group){
    // 소규모(네 컷): 사진 부스처럼 앞줄 + 뒷줄로 붙어 서서 칸을 꽉 채움. 받은 사람은 앞줄 가운데
    // 4명까지 두 줄, 5~6명은 세 줄로 쌓아서 세로 칸을 채움
    // 언제나 두 줄, 앞줄이 더 많거나 같게(앞줄 얼굴이 뒷줄 몸을 가려야 해서). 작은 캐릭터가 앞, 큰 캐릭터(코끼리·기린 등)는 뒤
    const R = 2, all = people.map((p, i) => ({ p, i })), parts = all.slice(1).sort((a, b) => a.p.h - b.p.h), H = avgH();
    // 컷마다 자리를 섞음: 앞·뒷줄을 오가며 무작위로, 단 눈에 띄게 큰 캐릭터(평균 키의 1.15배 넘게)는 언제나 뒷줄
    const nf = Math.ceil(n / 2), R_ = rng(geom && geom.group ? 7936 : cutSeeds[curCut]);   // 칸의 자리 번호(seed)로 섞음(예전 '판 번호×7919 + 칸×104729 + 17'과 같은 값이라 기존 배치가 그대로 나옴)
    const avgFace = people.reduce((a, p) => a + p.faceTop, 0) / n, isBig = e => e.p.faceTop > avgFace * 1.15;
    const small = shuffled(parts.filter(e => !isBig(e)), R_), bigs = parts.filter(isBig).sort((a, b) => a.p.h - b.p.h);
    const pool = [...small, ...bigs];   // 앞줄은 작은 쪽에서 무작위로 채우고, 모자라면 큰 캐릭터 중 작은 순
    let front = pool.slice(0, nf - 1), back = shuffled(pool.slice(nf - 1), R_);
    front = shuffled(front, R_); front.splice(Math.floor(R_() * (front.length + 1)), 0, all[0]);   // 받은 사람은 앞줄 어디든
    rows = [front, back].filter(r => r.length);
    // 얼굴 빼곡히 채우기: 실제 얼굴 폭으로 옆 사람과 볼이 닿게 붙이고,
    // 뒷줄은 앞줄 얼굴 사이 틈에 서서, 바로 아래 앞사람 정수리에 턱이 살짝 걸리는 높이로(사람마다 따로 계산)
    // 네 컷은 얼굴 크기를 비슷하게 맞춤(작은 동물은 키우고 큰 동물은 조금 줄임) → 앞줄 얼굴이 뒷줄 몸을 가려 줌
    const HWa = people.reduce((a, p) => a + p.headW, 0) / n;
    rows.forEach(r => r.forEach(e => { e.sc = id === 'faces' ? Math.min(1.3, Math.max(0.82, Math.pow(HWa / e.p.headW, 0.6))) : Math.min(1.22, Math.max(0.88, Math.pow(HWa / e.p.headW, 0.4))); }));   // 얼굴 모으기는 얼굴 크기를 더 비슷하게   // 맞추는 힘을 약하게(햄스터가 너무 커지고 기린이 너무 작아지던 것)
    const hw_ = e => e.p.headW * e.sc, top_ = e => (FACES ? e.p.topR : e.p.faceTop) * e.sc, chin_ = e => (FACES ? e.p.chinR : e.p.chin) * e.sc, eye_ = e => e.p.eye * e.sc, hh_ = e => e.p.headH * e.sc;
    const FACES = id === 'faces', D0 = 3.2, ap = z => D0 / (D0 - z), TOUCH = FACES ? 0.94 : 0.86;   // 얼굴 모으기: 고개를 안쪽으로 기울이므로 조금 겹쳐도 됨
    rows.forEach((r, k) => {
      const z = FACES ? (k ? -0.4 * k : 0.04) : (k ? -0.22 * k : 0.3); r.forEach((e, j) => e.fz = z + (k ? 0 : (j % 2) * (FACES ? 0.03 : 0.08)));   // 얼굴 모으기: 뒷줄은 몸통이 큰 캐릭터(TV·코끼리 등)도 앞사람 머리를 뚫지 않도록 충분히 뒤에
      if (!k){
        // 이웃끼리 간격은 얼굴 기준(볼이 살짝 겹칠 정도). 몸통은 얼굴보다 좁아서 사이가 뜨면 뒷사람 하반신이 보이므로,
        // 앞줄 몸통을 옆으로 넓혀(최대 1.5배) 이웃 몸통과 맞닿게 함
        const bw_ = e => e.p.bodyW * e.sc, xs = [0], gap = [];
        for (let j = 1; j < r.length; j++){ const a = r[j - 1], b = r[j]; gap.push((hw_(a) + hw_(b)) / 2 * (FACES ? 1.0 : 0.84)); xs.push(xs[j - 1] + gap[j - 1]); }
        const mid = (xs[0] + xs[xs.length - 1]) / 2;
        r.forEach((e, j) => { e.fx = (xs[j] - mid) / ap(e.fz) * ap(r[0].fz); e.fy = -hh_(e) * 0.15;
          const d = Math.max(gap[j - 1] || 0, gap[j] || 0); e.bodyX = r.length > 1 ? Math.min(1.85, Math.max(1.18, d * 1.14 / bw_(e))) : 1.1; });   /* 앞줄 몸통을 넉넉히 넓혀 포즈 중에도 뒷사람 하반신이 덜 보이게 */   // 앞줄은 더 내림(아래가 잘려도 됨)
        return;
      }
      // 앞줄 얼굴들의 틈(사이 + 양 바깥) 중 가운데부터 차례로 자리 잡기
      const prev = rows[k - 1].slice().sort((a, b) => a.fx - b.fx), gaps = [];
      for (let j = 0; j + 1 < prev.length; j++) gaps.push((prev[j].fx + prev[j + 1].fx) / 2);
      const L0 = prev[0], R0 = prev[prev.length - 1];
      gaps.push(L0.fx - hw_(L0) * 0.5, R0.fx + hw_(R0) * 0.5);
      const pick = gaps.map((g, i) => ({ g, i })).sort((a, b) => Math.abs(a.g) - Math.abs(b.g)).slice(0, r.length).map(o => o.g).sort((a, b) => a - b);
      if (r.length > gaps.length){ const sp = r.reduce((a, e) => a + hw_(e), 0) / r.length * TOUCH; r.forEach((e, j) => e.fx = (j - (r.length - 1) / 2) * sp); }
      else if (FACES && r.length <= prev.length){ const off = (prev.length - r.length) / 2; r.forEach((e, j) => e.fx = (prev[Math.floor(j + off)].fx + prev[Math.ceil(j + off)].fx) / 2); }   // 얼굴 모으기: 2×2처럼 바로 위에 쌓아 가로로 넓어지지 않게
      else r.forEach((e, j) => e.fx = pick[j]);
      r.forEach(e => {
        const hw = hw_(e) * 0.5;
        const under = prev.filter(f => Math.abs(f.fx - e.fx) < hw + hw_(f) * 0.5);
        const topUnder = under.length ? Math.max(...under.map(f => f.fy + top_(f))) : Math.max(...prev.map(f => f.fy + eye_(f)));
        e.fy = topUnder - chin_(e) - hh_(e) * (FACES ? 0.35 : 0.05);   // 얼굴 모으기: 뒷줄이 충분히 뒤에 있으니 앞사람 머리 뒤로 턱을 더 내려 몸통이 드러나지 않게   // 턱이 앞사람 머리 위에 살짝 걸침(얼굴 모으기는 겹치지 않게 맞닿기만)
      });
    });
  } else {
    // 앞줄 최대 8명(받은 사람 가운데), 뒷줄은 9, 10, ... 명씩
    // 줄 수는 인원에 맞춰 늘려서 사진이 너무 납작해지지 않게. 앞줄은 최대 8명, 뒷줄로 갈수록 한 명씩 더
    const nR = n <= 8 ? 1 : n <= 16 ? 2 : n <= 27 ? 3 : 4;
    let front = Math.min(8, Math.ceil((n - nR * (nR - 1) / 2) / nR));
    const all = people.map((p, i) => ({ p, i }));
    rows = []; let rest = [all[0], ...all.slice(1).sort((a, b) => a.p.h - b.p.h)], cap = Math.max(3, front);   // 받은 사람 다음은 작은 순 → 큰 캐릭터는 뒷줄
    while (rest.length){ const r = rest.splice(0, cap); rows.push(r); cap++; }
    rows.forEach(r => { const sl = centerOrder(r.length); r.forEach((e, k) => e.col = sl[k]); });
  }
  // 줄 높이: 실제로 잰 눈 높이로 계산. 뒷줄 눈이 앞줄 사람 이마보다 위에 오게(얼굴이 가려지지 않게)
  const rowY = [0], rowS = k => group ? 1 - k * 0.03 : 1;
  for (let k = 1; k < rows.length; k++){
    // 네 컷: 뒷줄은 앞줄 머리 사이 틈에 서므로 눈이 앞줄 눈보다 머리 반쯤 위면 충분
    // 단체: 바로 뒤에 겹쳐 서므로 뒷줄 눈이 앞줄 이마보다 위
    const prev = rows[k - 1].map(e => rowY[k - 1] + (group ? e.p.faceTop : e.p.eye + e.p.headH * 0.5) * rowS(k - 1));
    const minEye = Math.min(...rows[k].map(e => (e.p.eye - e.p.headH * 0.12) * rowS(k)));
    rowY.push(Math.max(...prev) - minEye);
  }

  // 단체: 앞줄이 덮는 가로 범위와 사진 아래 끝(앞줄 가슴께)
  let frontHalf = 0, groupCut = 0;
  const ext = { '-1': 0, '1': 0 }, avgFaceG = people.reduce((a, p) => a + p.faceTop, 0) / n;   // 앞으로 당긴 큰 캐릭터가 차지한 바깥 끝(왼·오)
  if (group){ const f = rows[0]; frontHalf = (Math.max(...f.map(e => Math.abs(e.col))) * W * 0.9) + W * 0.5; ext['1'] = Math.max(0, ...f.map(e => e.col * W * 0.9)) + W * 0.42; ext['-1'] = Math.max(0, ...f.map(e => -e.col * W * 0.9)) + W * 0.42; groupCut = Math.min(...f.map(e => e.p.chin - e.p.headH * 0.55)); }
  rows.forEach((r, ri_) => {
    r.forEach(e => {
      const p = e.p, recv = p.role === 'recv';
      let pulled = false, g = null, headRoll = 0, headPitch = 0, headShift = 0, x = group ? e.col * W : e.fx, y = group ? rowY[ri_] : e.fy, z = group ? 0 : e.fz, ry = 0, rz = 0, s = group ? rowS(ri_) : e.sc, pose = 0, sync = false;
      if (group){ const k = ri_; z = -k * 0.5; x = e.col * W * 0.9 + (r.length % 2 ? 0 : W * 0.45) * (k ? 1 : 0); if (recv) s *= 0.88;   // 받은 사람은 조금 작게
        // 앞에 아무도 없어 하반신이 드러나는 뒷줄 사람은, 허리가 사진 아래 끝보다 내려가도록 낮춤
        const frontX = x > 0 ? Math.max(0, ...rows[0].map(f => f.col * W * 0.9)) : Math.max(0, ...rows[0].map(f => -f.col * W * 0.9));   // 그쪽(왼·오) 앞줄 바깥 사람의 중심
        if (k && p.faceTop > avgFaceG * 1.15 && Math.abs(x) > frontX + W * 0.3){   // 큰 캐릭터 앞이 (거의) 비어 있음
          {   // 큰 캐릭터(코끼리·기린 등)가 앞이 뚫린 자리에 혼자 서면 → 앞줄 옆으로 당겨 나란히 섬
            const sd = Math.sign(x), hw = p.w * 0.45; s = rowS(0); z = 0; y = rowY[0]; pulled = true;
            x = sd * (ext[sd] + hw); ext[sd] = Math.abs(x) + hw;
          }
        } else if (k && Math.abs(x) > frontHalf) y = Math.min(y, groupCut - p.waist * s - 0.03);   // 앞이 빈 작은 캐릭터는 낮춰서 허리가 사진 아래로
      }
      const dir = x === 0 ? 0 : Math.sign(x);
      switch (id){
        case 'side': ry = Math.sin(e.i * 2.3) * 0.12; break;
        case 'tada': pose = 3; sync = true; break;
        case 'give': if (!recv){ pose = 1; ry = -dir * (group ? 0.35 : 0.55); z += group ? 0 : 0.12; } else z += 0.08; break;
        case 'shy':  pose = recv ? 0 : 2; rz = -dir * 0.15; x -= dir * W * (group ? 0.12 : 0.18); break;
        case 'lens': pose = e.i % 3 === 1 ? 3 : 0; z += 0.25 + Math.sin(e.i * 3.7) * 0.2; ry = -x * 0.25; break;
        case 'circle': {
          if (recv){ z += 0.3; break; }
          if (!group){ ry = -dir * 0.35; if (ri_ >= 1) x *= 1.15; }
          else z -= (x * x) * 0.12;
          break;
        }
        case 'jump': y += Math.abs(Math.sin(t * 4.2 + e.i * 1.3)) * 0.14 * (recv ? 0.5 : 1); pose = e.i % 2 ? 3 : 0; break;
        case 'free': {
          const h1 = Math.abs(Math.sin(e.i * 12.9898 + 4.1) * 43758.5) % 1, h2 = Math.abs(Math.sin(e.i * 78.233 + 1.7) * 12543.1) % 1;
          pose = recv ? 0 : [0, 1, 2, 3][Math.floor(h1 * 4)];   // 받은 사람은 큰 다발이 얼굴을 가리지 않게 기본 자세
          const f = 1.6 + h2 * 2.2, ph = e.i * 1.7;
          if (h2 > 0.55) y += Math.max(0, Math.sin(t * f * 1.6 + ph)) * 0.11 * landK;   // 폴짝 뛰는 사람(찍히는 순간엔 모두 바닥에: landK)
          ry = Math.sin(t * f * 0.45 + ph) * (0.25 + h1 * 0.35) * (0.1 + 0.9 * landK);   // 두리번(찍히는 순간엔 카메라 쪽으로, 아주 약간만 비껴)
          rz = Math.sin(t * f * 0.7 + ph * 2) * 0.07;                                    // 흔들흔들
          x += Math.sin(t * 0.9 + ph) * W * 0.06;
          break;
        }
        case 'vall': g = 'v'; break;
        case 'heart': g = 'heart'; ry = -dir * 0.1; break;
        case 'chin': g = 'chin'; headRoll = dir * 0.12 || 0.1; headPitch = 0.05; break;
        case 'wave': pose = recv ? 0 : 4; break;
        case 'flowers': g = 'flowers'; ry = -dir * 0.06; break;
        case 'faces': {   // 바깥 사람일수록 고개를 더 안쪽으로(앞줄은 옆으로, 뒷줄은 살짝 숙이며)
          const k = Math.min(1, Math.abs(x) / (W * 0.9));
          headRoll = dir * (0.12 + 0.12 * k); headPitch = ri_ ? 0.1 : 0.03; headShift = -dir * 0.03 * (0.5 + k); ry = -dir * 0.08; break;
        }   // 고개를 가운데로 모음
        case 'rows':
          if (!group){ if (ri_ >= 1) y += avgH() * 0.08; else z += 0.08; }   // 뒷줄이 어깨 너머로 빼꼼
          else x += (e.i % 2 ? 0.08 : -0.08);
          break;
      }
      // 브이: 단체에서 각자 자세(기본·수줍게)에 한 손 브이를 섞음. 바깥쪽 손을 들어 올림
      let v = (g === 'v' || g === 'heart') ? (x < 0 ? -1 : x > 0 ? 1 : (e.i % 2 ? 1 : -1)) : 0;   // 바깥쪽 손
      if (!g && group && look.vmix && !recv && (pose === 0 || pose === 2)){ const h = Math.abs(Math.sin(e.i * 91.7 + 3.3) * 4375.85) % 1; if (h < 0.55) v = x < 0 ? -1 : 1; }
      out[e.i] = { x, y, z, ry, rz, s, pose, sync, v, g, front: ri_ === 0 || pulled, headRoll, headPitch, headShift, hideBq: id === 'faces' && !group && ri_ > 0, free: id === 'free', bodyX: e.bodyX || 1 };
    });
  });
  const cam = { zoom: id === 'lens' ? 0.8 : 1, lift: id === 'circle' ? 0.35 : 0, faces: id === 'faces' && !group, flowers: id === 'flowers' };
  return { places: out, cam };
}

// ---------- 라이브 포토: 찍힌 장면(끝)으로 모여드는 2.6초 ----------
// 앞부분: 제자리에서 좌우로 움직임 → 가운데: 손(브이·하트·꽃받침·인사)과 고개가 끝 자세로 → 끝 0.15: 그대로 멈춤
const LIVE_DUR_FOUR = 2.6, LIVE_DUR_GROUP = 3.0;
let LIVE_DUR = LIVE_DUR_FOUR;   // 단체 한 장은 3초
const hash = (i, k) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const backOut = x => { x = Math.min(1, Math.max(0, x)); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };   // 살짝 넘쳤다 돌아옴(브이를 '착' 드는 느낌)
function liveAmt(i, lv){
  const h1 = hash(i, lv.seed % 97), h2 = hash(i + 31, lv.seed % 89), s = lv.s;
  const mv = sm((s - 0.25 - h1 * 0.14) / 0.4);              // 좌우 움직임이 잦아드는 정도: 사람마다 조금씩 늦게
  const gs = 0.46 + h2 * 0.16;                               // 손·고개 시작 시점
  return { mv, g: backOut((s - gs) / 0.24), g0: sm((s - gs) / 0.24), h1, h2 };
}
function snapRest(u){
  return { hands: u.arm.hands.map(m => m.position.clone()), F: u.F.position.clone(), Fr: u.F.rotation.clone(),
    hr: u.headPivot.rotation.clone(), hp: u.headPivot.position.clone() };
}
function blendFromRest(u, R, a){
  const A = u.arm, hands = A.hands.map((m, i) => R.hands[i].clone().lerp(m.position, a));
  for (const p of A.parts){
    _a.copy(A.sh[p.i]).lerp(hands[p.i], p.t0); _b.copy(A.sh[p.i]).lerp(hands[p.i], p.t1);
    p.m.position.copy(_a).add(_b).multiplyScalar(0.5); _d.copy(_b).sub(_a); const len = _d.length();
    p.m.quaternion.setFromUnitVectors(_up, _d.normalize()); p.m.scale.set(1, len / p.len0, 1);
  }
  A.hands.forEach((m, i) => m.position.copy(hands[i]));
  u.F.position.lerpVectors(R.F, u.F.position, a);
  for (const k of ['x', 'y', 'z']){ u.F.rotation[k] = R.Fr[k] + (u.F.rotation[k] - R.Fr[k]) * a; u.headPivot.rotation[k] = R.hr[k] + (u.headPivot.rotation[k] - R.hr[k]) * a; }
  u.headPivot.position.lerpVectors(R.hp, u.headPivot.position, a);
  if (a < 0.55){ u.vf.forEach(v => v.visible = false); u.hf.forEach(h => h.visible = false); }
}

function place(L, t, lv){   // L.cam.faces: 얼굴 모으기 → 꽃다발·팔을 숨김 / lv: 라이브 진행 { s: 0~1, seed }
  people.forEach((p, i) => {
    const q = L.places[i], o = p.obj, u = o.userData;
    let x = q.x, y = q.y, z = q.z, ry = q.ry, rz = q.rz, A = null, R = null;
    if (lv){
      A = liveAmt(i, lv); const off = 1 - A.mv, back = !q.front;
      // 몸통 자리는 그대로(뒤쪽 하반신이 흔들려 보이지 않게). 고개만 좌우로 갸웃거리다(사람마다 박자 다름) 포즈를 잡으며 멈춤
      A.sw = Math.sin(lv.s * (lv.group ? 5 + A.h2 * 9 : 9 + A.h2 * 4) + A.h1 * 6.3) * (lv.group ? 0.5 + A.h2 : 1); A.amp = Math.max(off, 1 - A.g0);
      ry = (q.pose === 1 && !q.g ? q.ry * A.g0 : q.ry) + A.sw * 0.08 * A.amp;   // 몸은 제자리에서 아주 살짝만 돌림. 꽃 건네기는 정면에서 받은 사람 쪽으로 돌아섬
      if (lv.group){   // 단체: 몸통을 돌려도 됨 → 포즈마다 '먼저 보고 있던 곳'에서 끝 방향으로 돌아섬
        const S_ = lv.s, d = q.x === 0 ? (A.h1 < 0.5 ? -1 : 1) : Math.sign(q.x), ax = Math.min(1, Math.abs(q.x) / (lv.xmax || 1)), recv = p.role === 'recv';
        // 사람마다 다른 '이야기': 왼쪽/오른쪽 사람 보기, 두리번, 이미 정면, 뒤돌아보기 — 중간에 한 번 시선을 바꿈. 박자·크기도 제각각
        const ii = i + POSES.findIndex(o => o.id === lv.pose) * 3.7;   // 포즈마다 사람별 이야기가 달라지게
        const hA = hash(ii, 11), hB = hash(ii, 23), hC = hash(ii, 37), hD = hash(ii, 41), amp = 0.4 + hC * 0.3;
        const story = k => { const v = hash(ii, 50 + k); return v < 0.28 ? -0.6 : v < 0.56 ? 0.6 : v < 0.72 ? Math.sin(S_ * (5 + hB * 5) + hA * 6) * 0.5 : v < 0.88 ? 0.05 : (hD < 0.5 ? -1 : 1) * 0.6; };   /* 뒤돌아보기 각도를 줄임(1.05 → 0.6): 크게 돌았다 돌아오면 제자리에서 빙글 도는 것처럼 보였음 */
        // 무리 전체의 경향(가운데 보기·바깥 보기·가운데부터 차례로 돌기)은 두지 않음 → 사람마다 따로 움직임
        const bias = lv.pose === 'give' && recv ? Math.sin(S_ * 6.5) * 0.4 : 0;   // 받은 사람만 모두를 둘러봄
        const sw1 = 0.08 + hA * 0.22, sm1 = sm((S_ - sw1) / 0.08);   // 시선 바꾸는 순간
        const pre = (story(0) * (1 - sm1) + story(1) * sm1) * amp + bias + Math.sin(S_ * (4 + hD * 6) + hB * 6) * 0.06;
        const st = hB * 0.24, dur = 0.12 + hD * 0.2;
        const tr = sm((S_ - 0.24 - st) / dur);
        ry = pre + (q.ry - pre) * tr + A.sw * 0.04 * A.amp;
        rz = q.rz + Math.sin(S_ * (6 + hA * 5) + hC * 6) * 0.035 * (1 - tr);
        A.headY = (story(2) - story(0)) * 0.35 * (1 - tr);   // 고개는 몸과 다른 곳을 보기도 함
        if (lv.pose === 'vall' && hC > 0.35) y = q.y + Math.max(0, Math.sin(Math.min(1, Math.max(0, (S_ - 0.24 - st) / 0.16)) * Math.PI)) * 0.05;   // 돌아설 때 콩 뛰기(몇 명만)
      }
      o.position.set(x, y, z); o.rotation.set(0, ry, rz); o.scale.setScalar(q.s);
      if (A.g < 1){ u.poseN = 0; u.phase = q.sync ? 0 : u.phase0; u.charAnim(t); R = snapRest(u); }   // 기본 자세(꽃다발 쥠)를 먼저 재 둠
    }
    o.position.set(x, y, z); o.rotation.set(0, ry, rz); o.scale.setScalar(q.s);
    u.poseN = q.pose; u.phase = q.sync ? 0 : u.phase0;
    if (u.Fs0 == null) u.Fs0 = u.F.scale.x; u.F.scale.setScalar(u.Fs0);
    u.charAnim(t);
    // 꾸벅(내밀기·수줍게·짠)의 몸 앞뒤 기울기는 발을 축으로 몸 전체가 앞으로 넘어가 보여서 없애고, 그만큼 고개만 숙임
    if (u.poseG.rotation.x){ u.headPivot.rotation.x += u.poseG.rotation.x * 0.8; u.poseG.rotation.x = 0; }
    u.pillar.visible = !geom.group; u.legs.visible = geom.group;
    u.hf.forEach(h => h.visible = false);
    if (q.g === 'v' || q.g === 'heart') applyV(u, q.v, 1, q.g === 'heart');   // 브이·하트 포즈: 계속 들고 있음
    else if (q.g === 'flowers'){   // 꽃 가득: 다발을 얼굴 앞·가운데 쪽으로 모아 카메라로 쭉 내밂(이 컷만 다발을 키움). 뒷줄은 어깨 위로 들어 틈을 채움
      const h = hash(i, 5) - 0.5, d = q.x === 0 ? 0 : -Math.sign(q.x), big = p.role === 'recv';
      if (q.front) applyBoth(u, [[-0.09 + d * 0.06, 0.6, 0.56], [0.09 + d * 0.06, 0.6, 0.56]], [d * 0.1, 0.62, 0.62], [0.45, 0, 0], 1);
      else applyBoth(u, [[-0.1 + d * 0.05, 0.76, 0.46], [0.1 + d * 0.05, 0.76, 0.46]], [d * 0.08, 0.8, 0.5], [0.3, 0, 0], 1);
      u.F.rotation.z += h * 0.4 - d * 0.15;   // 가운데로 기울여 다발끼리 모임
      u.F.scale.setScalar(u.Fs0 * (big ? 1.05 : 1.55));
    }
    else if (q.g === 'chin') applyBoth(u, [[-0.08, 0.6, 0.34], [0.08, 0.6, 0.34]], [0, 0.58, 0.36], [0.1, 0, 0], 1);   // 꽃받침(감사 스냅 엔진 값)
    else if (q.v){ const c = (t + u.phase0) % 5, amt = Math.min(1, Math.max(0, Math.min((c - 0.4) / 0.5, (4.6 - c) / 0.5))); applyV(u, q.v, amt); }
    if (!(q.g === 'v') && !q.v) u.vf.forEach(v => v.visible = false);
    // 얼굴 모으기: 몸은 그대로 두고 고개만 가운데로 기울여 머리끼리 모음
    if (q.bodyX > 1) u.torso.scale.x *= q.bodyX;   // 앞줄 몸통 넓히기(이웃과 맞닿게)
    u.F.visible = !q.hideBq && !(geom.group && p.role === 'recv');   // 5인 이상 단체: 받는 사람은 꽃 없이(가운데에서 꽃을 받는 사람으로)   // 얼굴 모으기: 뒷사람 꽃다발은 숨김(빈손이 허공에 뜨지 않게 팔·손도 같이)
    u.arm.parts.forEach(a => a.m.visible = !q.hideBq); u.arm.hands.forEach(h => h.visible = !q.hideBq);
    if (q.headRoll){ u.headPivot.rotation.z += q.headRoll; u.headPivot.rotation.x += q.headPitch; u.headPivot.position.x += q.headShift; }
    if (R) blendFromRest(u, R, A.g);
    if (q.free && landK < 1){   // 각자 따로: 자세마다 고개를 돌리거나(수줍게) 숙이거나(내밀기·꾸벅) 젖히는(짠) 것을 끝에선 카메라 쪽으로
      const hp = u.headPivot.rotation, k_ = landK;
      hp.y *= k_; hp.x = hp.x * k_ + Math.min(0.06, Math.max(-0.04, hp.x)) * (1 - k_);
      hp.z = hp.z * k_ + Math.min(0.14, Math.max(-0.14, hp.z)) * (1 - k_);   // 크게 갸웃(짠·수줍게)도 끝에선 살짝만
      // 몸도 카메라 쪽으로: 화면 가장자리 사람은 가운데(카메라) 쪽으로 살짝 돌림
      o.rotation.y += -Math.atan2(q.x, 7) * 0.8 * (1 - k_);
    }
    if (geom.group) clampArms(u, 0.44);
    if (A && A.headY) u.headPivot.rotation.y += A.headY;
    if (A && A.amp > 0){ u.headPivot.rotation.z += A.sw * 0.22 * A.amp; u.headPivot.rotation.y += A.sw * 0.15 * A.amp; u.headPivot.position.x += A.sw * 0.02 * A.amp; }   // 고개 갸웃   // 기본 자세 → 끝 자세(넘쳤다 돌아오는 값이라 착 들어감)
  });
}

// 카메라: 아래(몸통 끝)는 잘라 내고 머리까지 꽉 차게.
//  네 컷: 높이에 맞추고 옆은 잘려도 됨 / 단체: 사진 비율을 무리에 맞춘 뒤 모두 들어오게
// 얼굴(머리 상자) 기준으로 맞춤: 모든 얼굴이 들어오고, 아래는 앞줄 가슴께에서 자름
function extents(L, group){
  let x0 = 1e9, x1 = -1e9, y1 = -1e9, cut = 1e9, cutZ = 0, zMax = -1e9;
  const pts = people.map((p, i) => {
    const F = L.cam.faces, q = L.places[i], hw = p.headW * (group ? 0.55 : F ? 0.5 : 0.22) * q.s, top = q.y + (F ? p.topR : p.faceTop) * q.s;
    const c = q.y + (F ? p.chinR - p.headH * 0.05 : p.chin - p.headH * (group ? 0.55 : 0.4)) * q.s;   // 얼굴 모으기: 앞줄 턱 바로 아래에서 자름
    x0 = Math.min(x0, q.x - hw); x1 = Math.max(x1, q.x + hw); y1 = Math.max(y1, top);
    if (q.front && c < cut){ cut = c; cutZ = q.z; } zMax = Math.max(zMax, q.z);   // 아래 끝은 앞줄로만 정함(낮춘 뒷줄은 밖으로)
    return { l: q.x - hw, r: q.x + hw, top, z: q.z };
  });
  return { x0, x1, y1, cut, cutZ, zMax, pts };
}
// 원근까지 계산해서 꽉 맞춤: 카메라는 정면을 보고, 화면 아래 끝 = 잘림선, 얼굴들이 위·양옆에 딱 들어오는 가장 가까운 거리
function fitCamera(L, aspect, group, still){
  const E = still || extents(L, group);
  camera.aspect = aspect; camera.fov = 30;
  const tn = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), M = 1.04;
  if (L.cam.flowers && L.box){   // 꽃 가득: 꽃다발들을 감싼 상자가 칸을 꽉 덮도록(넘치는 쪽·얼굴은 잘림). 위로 조금 올려 얼굴이 살짝 걸치게
    const b = L.box, c = b.getCenter(new V3()), sz = b.getSize(new V3());
    const D = b.max.z + Math.min(sz.y / 2 / tn, sz.x / 2 / (tn * aspect)) * 0.62, cy = c.y;   // 꽃 덩어리보다 더 가까이(가장자리 꽃·얼굴은 잘림)
    camera.position.set(c.x, cy, D); camera.lookAt(c.x, cy, D - 1); camera.updateProjectionMatrix(); return;
  }
  if (L.cam.faces){   // 얼굴 모으기: 얼굴 덩어리가 칸을 꽉 덮도록(넘치는 쪽은 잘림), 가운데 맞춤
    const zA = E.pts.reduce((a, p) => a + p.z, 0) / E.pts.length, w = E.x1 - E.x0, h = E.y1 - E.cut;
    const D = zA + Math.min(h / 2 / tn, w / 2 / (tn * aspect)) * 1.0, cx = (E.x0 + E.x1) / 2, cy = (E.y1 + E.cut) / 2;
    camera.position.set(cx, cy, D); camera.lookAt(cx, cy, D - 1); camera.updateProjectionMatrix(); return;
  }
  // 화면 아래 끝 = 앞줄 가슴께(잘림선)로 고정. 그 위에서 모든 얼굴이 위·양옆에 들어오는 가장 가까운 거리.
  //   남는 공간은 위쪽 배경으로 감 → 아래로 뒷줄 몸이나 몸 끝이 내려와 보이지 않음
  const solve = D => {
    const cy = E.cut + (D - E.cutZ) * tn;
    let lo = -1e9, hi = 1e9, ok = true;
    for (const p of E.pts){
      const half = (D - p.z) * tn; if (half <= 0) return null;
      if ((p.top + (group ? 0.12 : 0) - cy) * M > half) ok = false;
      const hx = half * aspect / M; lo = Math.max(lo, p.r - hx); hi = Math.min(hi, p.l + hx);
    }
    return { cy, cx: (lo + hi) / 2, ok: ok && lo <= hi };
  };
  let a = E.zMax + 0.3, b = 60;
  for (let k = 0; k < 40; k++){ const m = (a + b) / 2, r = solve(m); if (r && r.ok) b = m; else a = m; }
  let D = b; if (L.cam.zoom !== 1) D = E.zMax + (D - E.zMax) * L.cam.zoom;
  const r = solve(D) || solve(b);
  camera.position.set(r.cx, r.cy + L.cam.lift * 0.15, D); camera.lookAt(r.cx, r.cy, D - 1);
  camera.updateProjectionMatrix();
}

// ---------- 사진 캔버스 ----------
const out = $('photo'), ctx = out.getContext('2d');
const FONT = '"DOS", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
let geom = null;
function computeGeom(){
  const group = people.length - 1 > FOUR_MAX; LIVE_DUR = group ? LIVE_DUR_GROUP : LIVE_DUR_FOUR;
  if (!group){
    // 2×2 네 컷, 칸은 세로 2:3 (사진 부스 참고 이미지 비율). 위에 문구, 아래에 이름·날짜
    const ft = look.ftype || 'plain', F = { plain: [24, 10, 78, 92], film: [44, 10, 70, 84], pola: [24, 10, 26, 150], thin: [8, 6, 8, 8] }[ft] || [24, 10, 78, 92];
    const W = 600, [m, gap, head, foot] = F, cw = Math.round((W - m * 2 - gap) / 2), ch = Math.round(cw * 1.5);
    const cells = [0, 1, 2, 3].map(k => ({ x: m + (k % 2) * (cw + gap), y: head + Math.floor(k / 2) * (ch + gap), w: cw, h: ch }));
    geom = { group, W, H: head + ch * 2 + gap + foot, cells, head, foot: head + ch * 2 + gap, ft, m };
  } else {
    // 무리 모양(나란히 서기 기준)에 맞춰 사진 비율을 정함: 1:1 ~ 16:9
    const E = extents(layout(0, 0, true), true), asp = Math.min(16 / 9, Math.max(1, (E.x1 - E.x0) * 1.12 / (E.y1 + 0.12 - E.cut)));   // 앞줄이 원근으로 더 넓어 보이는 만큼 조금 넓게
    const ft = look.ftype || 'plain', [m, foot] = { plain: [20, 190], film: [46, 170], pola: [20, 250], thin: [10, 10] }[ft] || [20, 190];
    const W = 1000, cw = W - m * 2, ch = Math.round(cw / asp), head = ft === 'plain' ? 116 : m;   // 기본 프레임: 위에 세리프 'thank you' 제목 자리
    geom = { group, W, H: head + ch + foot, cells: [{ x: m, y: head, w: cw, h: ch }], head, foot: head + ch, ft, m };
  }
  out.width = geom.W; out.height = geom.H; $('stage').classList.toggle('group', group);
  const c = geom.cells[0]; gl.width = c.w; gl.height = c.h; renderer.setSize(c.w, c.h, false);
  const ph = group ? PS_H * 1.3 : 190, pw = Math.round(ph * c.w / c.h);
  rt.setSize(pw, ph); postMat.uniforms.uSize.value.set(pw, ph);
  SNAP.bouquet.uRes.value.set(Math.round(520 * c.w / c.h), 520);
}

function drawFrame(){
  ctx.fillStyle = look.frame; ctx.fillRect(0, 0, geom.W, geom.H);
}
const v3 = new THREE.Vector3();
function project(p, q, cell){
  v3.set(q.x, q.y + p.top * q.s + 0.04, q.z).project(camera);
  return { x: cell.x + (v3.x + 1) / 2 * cell.w, y: cell.y + (1 - v3.y) / 2 * cell.h };
}
function tag(x, y, text, strong){
  ctx.font = `${geom.group ? 15 : 18}px ${FONT}`; const w = ctx.measureText(text).width + 10, h = geom.group ? 20 : 24;
  const bx = Math.round(x - w / 2), by = Math.round(y - h - 6);
  ctx.fillStyle = strong ? '#2c2326' : 'rgba(255,255,255,.86)'; ctx.fillRect(bx, by, w, h);
  ctx.beginPath(); ctx.moveTo(x - 5, by + h); ctx.lineTo(x + 5, by + h); ctx.lineTo(x, by + h + 6); ctx.fill();
  ctx.fillStyle = strong ? '#fff' : '#2c2326'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.fillText(text, x, by + h / 2 + 1);
}

function renderCell(k, t, s){
  if (HOST && !geom.group && Array.isArray(picks) && picks.length === 4 && picks[k] == null){   // 앱에서 사진을 뺀 칸: 비워 두고 번호만
    const c = geom.cells[k], dark = luminance(look.bg) < 0.45; ctx.fillStyle = look.bg; ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.strokeStyle = dark ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.22)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.strokeRect(c.x + 8, c.y + 8, c.w - 16, c.h - 16); ctx.setLineDash([]);
    ctx.fillStyle = dark ? 'rgba(255,255,255,.55)' : 'rgba(0,0,0,.35)'; ctx.font = `40px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+', c.x + c.w / 2, c.y + c.h / 2); return;
  }
  const cell = geom.cells[k], poseIdx = geom.group ? okGroup(groupPose) : cutPoses[k]; curCut = k;
  landK = s != null ? 1 - sm((s - 0.6) / 0.3) : frozen ? 0 : 1;
  const L = layout(poseIdx, t + k * 0.7, geom.group);
  const lv = s == null ? null : { s, seed: geom.group ? 7936 : cutSeeds[k], group: geom.group, pose: POSES[poseIdx].id, xmax: Math.max(...L.places.map(q => Math.abs(q.x))) };
  if (L.cam.flowers){   // 끝 자세의 꽃다발 상자(라이브 중에도 카메라는 끝 구도 기준)
    place(L, t + k * 0.7, null); scene.updateMatrixWorld(true);
    L.box = new THREE.Box3(); people.forEach(p => { const F = p.obj.userData.F; if (F.visible) L.box.expandByObject(F); });
  }
  place(L, t + k * 0.7, lv);
  const still = extents(layout(poseIdx, 0, geom.group), geom.group);   // 뛰거나 움직여도 카메라는 흔들리지 않게
  fitCamera(L, cell.w / cell.h, geom.group, still);
  if (lv){   // 라이브: 조금 넓게 잡았다가 끝 구도로 당겨 옴(아래 끝은 그대로 두고 위로만 넓어짐 → 하반신이 드러나지 않음) + 손떨림
    const pull = 1 - sm(lv.s / 0.8), D = camera.position.z, dD = geom.group ? 0 : D * (L.cam.faces ? 0.12 : 0.06) * pull, tn = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const sh = geom.group ? 0 : (1 - sm((lv.s - 0.7) / 0.25)) * D * 0.004;   // 단체는 손떨림도 없음(화면 전체가 같이 흔들리지 않게)
    camera.position.z += dD; camera.position.y += dD * tn + Math.sin(lv.s * 23 + k) * sh; camera.position.x += Math.sin(lv.s * 17 + k * 2) * sh;
    camera.updateMatrixWorld();
  }
  scene.background = new THREE.Color(look.bg);
  postMat.uniforms.uFilter.value = look.filter;
  renderer.setRenderTarget(rt); renderer.render(scene, camera);
  renderer.setRenderTarget(null); renderer.render(post, postCam);
  ctx.imageSmoothingEnabled = false; ctx.drawImage(gl, cell.x, cell.y, cell.w, cell.h);
  // 이름표(단체 한 컷) / 내 자리 표시(모든 컷)
  people.forEach((p, i) => {
    const q = L.places[i], isMe = i === me, pt = project(p, q, cell);
    pt.y = Math.max(pt.y, cell.y + 32); pt.x = Math.min(Math.max(pt.x, cell.x + 24), cell.x + cell.w - 24);   // 칸 밖으로 나가지 않게
    if (geom.group && look.names) tag(pt.x, pt.y, isMe && look.mark ? `나 · ${p.nick}` : p.nick, isMe && look.mark);
    else if (isMe && look.mark) tag(pt.x, pt.y, '나', true);
  });
}

function drawFoot(){
  const y0 = geom.foot, W = geom.W, pad = 26 + (geom.ft === 'film' ? geom.m - 24 : 0);
  ctx.fillStyle = look.frame; ctx.fillRect(0, y0, W, geom.H - y0);
  if (geom.ft === 'film'){   // 필름: 양옆에 구멍 줄
    const hc = luminance(look.frame) < 0.45 ? 'rgba(240,236,228,.9)' : 'rgba(40,34,38,.75)', hw = Math.round(geom.m * 0.32), hx = [Math.round(geom.m * 0.34), W - Math.round(geom.m * 0.34) - hw];
    ctx.fillStyle = hc; for (const x of hx) for (let y = 10; y < geom.H - 14; y += 22) ctx.fillRect(x, y, hw, 12);
  }
  if (geom.ft === 'thin') return;   // 얇은 테두리: 글자 없이 꽉
  const dark = luminance(look.frame) < 0.45, ink = dark ? '#fdf6f2' : '#2c2326', sub = dark ? 'rgba(253,246,242,.7)' : 'rgba(44,35,38,.62)';
  const recv = people[0], parts = people.slice(1);
  const line = `${recv.nick}에게 꽃을 보낸 ${parts.length}명 · ` + parts.map((p, i) => (i + 1 === me && look.mark ? `[${p.nick}]` : p.nick)).join(' ');
  ctx.textBaseline = 'alphabetic';
  if (geom.ft === 'pola'){   // 폴라로이드: 아래 넓은 여백에 손글씨 문구·날짜, 이름 줄은 작게
    const HAND = '"Nanum Pen Script", "Apple SD Gothic Neo", cursive', big = geom.group ? 44 : 34;
    if (!geom.group){ ctx.fillStyle = look.frame; ctx.fillRect(0, 0, W, geom.head); }
    ctx.textAlign = 'left'; ctx.fillStyle = ink; ctx.font = `${big}px ${HAND}`; ctx.fillText(look.text || ' ', pad, y0 + big + 18);
    ctx.font = `${geom.group ? 18 : 15}px ${FONT}`; ctx.fillStyle = sub; wrapText(line, pad, y0 + big + 52, W - pad * 2, geom.group ? 24 : 20, geom.group ? 3 : 2);
  } else if (geom.group){
    if (geom.ft === 'plain'){   // 기본 프레임: 네 컷과 같은 세리프 'thank you / FOR THE FLOWERS' 제목(단체 사진 크기에 맞춰 크게)
      const sp = (str, px) => { if ('letterSpacing' in ctx) ctx.letterSpacing = px; return str; };
      ctx.fillStyle = look.frame; ctx.fillRect(0, 0, W, geom.head);
      ctx.textAlign = 'center'; ctx.fillStyle = ink; ctx.font = `italic 600 56px Georgia, "Times New Roman", serif`; ctx.fillText(sp('thank you', '1px'), W / 2, 66);
      ctx.font = `500 19px -apple-system, "Apple SD Gothic Neo", sans-serif`; ctx.globalAlpha = 0.6; ctx.fillText(sp('FOR THE FLOWERS', '4px'), W / 2, 98); ctx.globalAlpha = 1; sp('', '0px');
      ctx.textAlign = 'left';
      if (look.text){ ctx.font = `30px ${FONT}`; ctx.fillStyle = ink; ctx.fillText(look.text, pad, y0 + 50); ctx.font = `18px ${FONT}`; ctx.fillStyle = sub; wrapText(line, pad, y0 + 86, W - pad * 2, 24, 3); }
      else { ctx.font = `18px ${FONT}`; ctx.fillStyle = sub; wrapText(line, pad, y0 + 46, W - pad * 2, 24, 4); }
    } else {
      ctx.textAlign = 'left'; ctx.fillStyle = ink; ctx.font = `34px ${FONT}`; ctx.fillText(look.text || 'thank you', pad, y0 + 52);
      ctx.font = `18px ${FONT}`; ctx.fillStyle = sub; wrapText(line, pad, y0 + 88, W - pad * 2, 24, 3);
    }
  } else {
    ctx.fillStyle = look.frame; ctx.fillRect(0, 0, W, geom.head);
    // 위 제목: 지금 웹 감사 스냅과 같은 'thank you / FOR THE FLOWERS'(필름은 한 줄로 왼쪽에 작게). 사용자 문구는 아래 줄에
    const sp = (str, px) => { if ('letterSpacing' in ctx) ctx.letterSpacing = px; return str; };
    if (geom.ft === 'film'){
      ctx.textAlign = 'left'; ctx.fillStyle = ink; ctx.font = `600 17px -apple-system, "Apple SD Gothic Neo", sans-serif`; ctx.fillText(sp('THANK YOU', '4px'), pad, geom.head - 22);
      const tw = ctx.measureText('THANK YOU').width; ctx.globalAlpha = 0.6; ctx.fillText('FOR THE FLOWERS', pad + tw + 20, geom.head - 22); ctx.globalAlpha = 1; sp('', '0px');
    } else {
      ctx.textAlign = 'center'; ctx.fillStyle = ink; ctx.font = `italic 600 36px Georgia, "Times New Roman", serif`; ctx.fillText(sp('thank you', '1px'), W / 2, 42);
      ctx.font = `500 14px -apple-system, "Apple SD Gothic Neo", sans-serif`; ctx.globalAlpha = 0.6; ctx.fillText(sp('FOR THE FLOWERS', '3px'), W / 2, 64); ctx.globalAlpha = 1; sp('', '0px');
    }
    ctx.textAlign = 'left';
    if (look.text){ ctx.font = `22px ${FONT}`; ctx.fillStyle = ink; ctx.fillText(look.text, pad, y0 + 32); ctx.font = `15px ${FONT}`; ctx.fillStyle = sub; wrapText(line, pad, y0 + 58, W - pad * 2, 19, 1); }
    else { ctx.font = `16px ${FONT}`; ctx.fillStyle = sub; wrapText(line, pad, y0 + 34, W - pad * 2, 21, 2); }
  }
  const d = new Date(), ds = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  ctx.font = geom.ft === 'pola' ? `22px "Nanum Pen Script", cursive` : `16px ${FONT}`; ctx.textAlign = 'right'; ctx.fillStyle = sub; ctx.fillText(ds, W - pad, geom.H - 16);
}
function wrapText(s, x, y, maxW, lh, maxLines){
  let line = '', n = 0;
  for (const ch of s){ const tryL = line + ch; if (ctx.measureText(tryL).width > maxW && line){ ctx.fillText(line, x, y + n * lh); line = ch; if (++n >= maxLines) return; } else line = tryL; }
  if (line) ctx.fillText(line, x, y + n * lh);
}
function luminance(hex){ const c = new THREE.Color(hex); return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b; }


// ---------- 스티커(지금 웹 감사 스냅과 같은 모양·색, public/snap/index.html 의 STK·STK_C 를 그대로) ----------
const STK = [
  c => `<svg width="34" height="30" viewBox="0 0 34 30"><path d="M17 27C8 20 2 15 3 8c1-5 7-7 11-3l3 3 3-3c4-4 10-2 11 3 1 7-5 12-14 19z" fill="${c}" stroke="#fff" stroke-width="2.5"/></svg>`,
  c => `<svg width="30" height="30" viewBox="0 0 30 30"><path d="M15 2l3 9 9 1-7 6 2 9-7-5-7 5 2-9-7-6 9-1z" fill="${c}" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
  c => `<svg width="40" height="22" viewBox="0 0 40 22"><path d="M3 15c6-9 11 4 17-3s10-6 17 1" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round"/></svg>`,
  // 꽃 모양: 다섯 꽃잎 꽃, 튤립, 데이지
  c => `<svg width="32" height="32" viewBox="0 0 32 32"><g stroke="#fff" stroke-width="2.2">${[0,72,144,216,288].map(a => `<circle cx="${16 + 7.5*Math.sin(a*Math.PI/180)}" cy="${16 - 7.5*Math.cos(a*Math.PI/180)}" r="6.5" fill="${c}"/>`).join('')}</g><circle cx="16" cy="16" r="4.2" fill="#f6c344" stroke="#fff" stroke-width="1.5"/></svg>`,
  c => `<svg width="26" height="36" viewBox="0 0 26 36"><path d="M13 21v13" stroke="#5c8f45" stroke-width="3" stroke-linecap="round"/><path d="M13 29c-4-1-7-4-8-8 4 0 7 3 8 8z" fill="#7fb069" stroke="#fff" stroke-width="1.5"/><path d="M4 6l4 4 5-7 5 7 4-4v8c0 5-4 9-9 9s-9-4-9-9z" fill="${c}" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
  c => `<svg width="34" height="34" viewBox="0 0 34 34"><g fill="#fff" stroke="${c}" stroke-width="1.6">${Array.from({ length: 10 }, (_, i) => `<ellipse cx="17" cy="7" rx="3.2" ry="6.5" transform="rotate(${i*36} 17 17)"/>`).join('')}</g><circle cx="17" cy="17" r="5" fill="#f6c344" stroke="#fff" stroke-width="1.5"/></svg>`,
];
const STK_C = ['#f6c344', '#ef7d97', '#ffffff', '#8fc7e8', '#c79be8', '#f39a6b'];
const stkImgs = new Map();   // 모양·색 → 그림(처음 한 번 만들어 둠)
function stkImg(si, ci){ const key = si + ':' + ci; if (!stkImgs.has(key)){ const im = new Image(); im.onload = () => { dirty = true; }; im.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(STK[si](STK_C[ci]).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" '));   /* 이미지로 쓰려면 xmlns 가 있어야 함 */ stkImgs.set(key, im); } return stkImgs.get(key); }
// 칸마다 스티커 자리(가장자리 쪽, 칸의 seed 로 정해서 다시 그려도 같은 자리). 네 컷은 칸마다 1개, 단체는 3~4개
function drawStickers(){
  if (!look.sticker) return;
  geom.cells.forEach((c, k) => {
    if (HOST && !geom.group && Array.isArray(picks) && picks[k] == null) return;
    const r = rng((geom.group ? 7936 : cutSeeds[k]) * 13 + k + 5), n = geom.group ? 3 + Math.floor(r() * 2) : 1;
    for (let j = 0; j < n; j++){
      const si = Math.floor(r() * STK.length), ci = Math.floor(r() * STK_C.length), im = stkImg(si, ci); if (!im.complete || !im.naturalWidth) continue;
      const side = Math.floor(r() * 4), sc = (geom.group ? 1.9 : 1.6) * (0.85 + r() * 0.3), w = im.naturalWidth * sc, h = im.naturalHeight * sc;
      const x = side === 0 ? c.x - w * 0.3 : side === 1 ? c.x + c.w - w * 0.7 : c.x + w * 0.4 + r() * (c.w - w * 1.8);
      const y = side < 2 ? c.y + h * 0.3 + r() * (c.h - h * 1.6) : side === 2 ? c.y - h * 0.3 : c.y + c.h - h * 0.7;
      ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate((r() * 50 - 25) * Math.PI / 180); ctx.imageSmoothingEnabled = true; ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore();
    }
  });
}

// ---------- 루프 ----------
const clock = new THREE.Clock(); let tNow = 0;
function frame(){
  requestAnimationFrame(frame);
  if (!frozen) tNow = clock.getElapsedTime();
  let s = null, tt = tNow;
  if (live){ const e = (performance.now() - live.t0) / 1000; s = Math.min(1, e / LIVE_DUR); tt = tNow - (1 - s) * LIVE_DUR;
    if (e >= LIVE_DUR + live.hold){ const f = live.done; live = null; s = null; tt = tNow; flash = 0.9; dirty = true; f && f(); } }
  if (frozen && !dirty && flash <= 0 && !live) return;
  dirty = false;
  drawFrame();
  geom.cells.forEach((_, k) => renderCell(k, tt, s));
  drawFoot(); drawStickers();
  if (flash > 0){ ctx.fillStyle = `rgba(255,255,255,${flash})`; ctx.fillRect(0, 0, geom.W, geom.H); flash = Math.max(0, flash - 0.08); }
}
let dirty = true, live = null;   // live: { t0, hold, done }
const redraw = () => { dirty = true; };

// ---------- 화면 조작 ----------
function exOptions(sel){
  return `<option value="-1"${sel < 0 ? ' selected' : ''}>무작위 캐릭터</option>` + EXAMPLES.map((e, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${esc(e.name)}</option>`).join('');
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function renderPeople(){
  const list = $('people');
  list.innerHTML = people.map((p, i) => `
    <li class="pr${i === me ? ' me' : ''}" data-i="${i}">
      <span class="role">${p.role === 'recv' ? '받은 사람' : '참여 ' + i}</span>
      <select class="ex" aria-label="캐릭터">${exOptions(p.ex)}</select>
      <select class="bq" aria-label="꽃다발">${FEX.map((f, k) => `<option value="${k}"${k === p.bq ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select>
      <input class="nick" maxlength="8" value="${esc(p.nick)}" aria-label="닉네임">
      ${p.role === 'recv' ? '<span class="sp"></span><span class="sp"></span>' :
        `<button class="mebtn" aria-pressed="${i === me}" title="이 링크를 연 사람">나</button><button class="rm" aria-label="빼기">−</button>`}
    </li>`).join('');
  const n = people.length - 1;
  $('count').textContent = `참여자 ${n}명 · ${n > FOUR_MAX ? '한 컷 단체사진' : '네 컷'}`;
  $('addOne').disabled = n >= MAX_P; $('addFive').disabled = n >= MAX_P;
  renderPoseUI();
}
$('people').addEventListener('change', e => {
  const li = e.target.closest('li'); if (!li) return; const p = people[+li.dataset.i];
  if (e.target.classList.contains('ex')){ p.ex = +e.target.value; p.spec = p.ex >= 0 ? exSpec(p.ex) : randomSpec(); build(p); redraw(); }
  if (e.target.classList.contains('bq')){ p.bq = +e.target.value; build(p); redraw(); }
});
$('people').addEventListener('input', e => {
  const li = e.target.closest('li'); if (!li || !e.target.classList.contains('nick')) return;
  people[+li.dataset.i].nick = e.target.value.trim() || '이름'; redraw();
});
$('people').addEventListener('click', e => {
  const li = e.target.closest('li'); if (!li) return; const i = +li.dataset.i;
  if (e.target.classList.contains('rm')){
    const p = people[i]; castG.remove(p.obj); p.obj.traverse(o => o.geometry && o.geometry.dispose()); people.splice(i, 1);
    if (me === i) me = -1; else if (me > i) me--;
    structure();
  } else if (e.target.classList.contains('mebtn')){ me = me === i ? -1 : i; renderPeople(); redraw(); }
});
function structure(){ const was = geom && geom.group; computeGeom(); if (was !== geom.group) frozen = false; renderPeople(); redraw(); }
function add(k){ for (let j = 0; j < k; j++){ if (people.length - 1 >= MAX_P) break; addParticipant(); build(people[people.length - 1]); } structure(); }
$('addOne').onclick = () => add(1);
$('addFive').onclick = () => add(5);
$('reroll').onclick = () => { people.forEach(p => { if (p.ex < 0){ p.spec = randomSpec(); build(p); } }); redraw(); };

// 컷 예시: 칸 하나 단위(포즈 + 자리 번호). 어느 칸에든 넣을 수 있고 따로 저장할 수 있음
// 지금까지 만든 예시 구성 5개의 컷 20개를 그대로(포즈 + 그때의 자리) 컷 예시로 보존
const OLD_STRIPS = [
  ['소규모 단체_01 브이', ['vall', 'faces', 'chin', 'heart'], 3],
  ['소규모 단체_02 꽃받침', ['chin', 'faces', 'jump', 'vall'], 11],
  ['소규모 단체_03 동물원', ['side', 'vall', 'faces', 'wave'], 5],
  ['소규모 단체_04 셋이서', ['heart', 'faces', 'tada', 'vall'], 7],
  ['소규모 단체_05 밤의 로봇들', ['vall', 'faces', 'shy', 'heart'], 9],
];
const ALL_CUTS = OLD_STRIPS.flatMap(([nm, poses, mix]) => poses.map((pose, k) => ({ name: `${nm}_${k + 1}컷 ${POSES.find(p => p.id === pose).label}`, pose, seed: mix * 7919 + k * 104729 + 17 })));
// 컷 예시 목록에는 포즈가 겹치지 않게 포즈마다 처음 나온 컷 하나만(9개). 예시 구성 5개는 원래 컷(ALL_CUTS)을 그대로 씀
const CUTS = ALL_CUTS.filter((c, i) => ALL_CUTS.findIndex(d => d.pose === c.pose) === i);
const cutJson = c => ({ v: 1, kind: 'group-snap-cut', name: c.name, pose: c.pose, seed: c.seed });
function setCut(k, c){ cutPoses[k] = Math.max(0, POSES.findIndex(p => p.id === c.pose)); cutSeeds[k] = c.seed || 1; }
function renderPoseUI(){
  const box = $('poses'), opts = sel => POSES.map((p, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${p.label}</option>`).join('');
  if (geom.group){
    groupPose = okGroup(groupPose);
    box.innerHTML = `<label class="cut">한 컷<select data-k="g">${GROUP_POSES.map(i => `<option value="${i}"${i === groupPose ? ' selected' : ''}>${POSES[i].label}</option>`).join('')}</select></label>`;
    $('poseChips').innerHTML = GROUP_POSES.map(i => `<button class="chip${groupPose === i ? ' on' : ''}" data-p="${i}">${POSES[i].label}</button>`).join('');
    $('cutHint').textContent = '한 장 사진은 포즈 하나만 골라요.';
    return;
  }
  box.innerHTML = cutPoses.map((v, k) => `<div class="cutrow${k === focusK ? ' focus' : ''}" data-k="${k}">
      <button class="slot" data-k="${k}" aria-pressed="${k === focusK}">${k + 1}컷</button>
      <select data-k="${k}" aria-label="${k + 1}컷 포즈">${opts(v)}</select>
      <button class="mini seat" data-k="${k}">자리 섞기</button>
      <button class="mini savecut" data-k="${k}">이 컷 저장</button></div>`).join('');
  $('poseChips').innerHTML = CUTS.map((c, i) => `<button class="chip" data-c="${i}" title="${esc(c.name)}">${esc(c.name.replace(/^소규모 단체_/, '').replace(/_/, ' · '))}</button>`).join('');
  $('cutHint').textContent = `컷 예시를 누르면 ${focusK + 1}컷에 들어가고 다음 칸으로 넘어가요. 칸 번호를 눌러 넣을 칸을 고를 수 있어요.`;
}
$('poses').addEventListener('change', e => { const k = e.target.dataset.k, v = +e.target.value; if (k === 'g') groupPose = v; else { cutPoses[+k] = v; focusK = +k; } renderPoseUI(); redraw(); });
$('poses').addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return; const k = +b.dataset.k;
  if (b.classList.contains('slot')){ focusK = k; renderPoseUI(); }
  else if (b.classList.contains('seat')){ cutSeeds[k] = 1 + Math.floor(Math.random() * 1e6); focusK = k; renderPoseUI(); redraw(); }
  else if (b.classList.contains('savecut')){
    const c = { name: `소규모 단체_컷 ${POSES[cutPoses[k]].label}_${cutSeeds[k]}`, pose: POSES[cutPoses[k]].id, seed: cutSeeds[k] };
    await saveText(c.name + '.json', JSON.stringify(cutJson(c), null, 1));
  }
});
$('poseChips').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  if (geom.group){ groupPose = +b.dataset.p; }
  else { setCut(focusK, CUTS[+b.dataset.c]); focusK = (focusK + 1) % 4; }
  renderPoseUI(); redraw();
});
$('mix').onclick = () => { cutSeeds = cutSeeds.map(() => 1 + Math.floor(Math.random() * 1e6)); redraw(); };
$('vmix').onchange = e => { look.vmix = e.target.checked; redraw(); };
$('shuffle').onclick = () => {
  const a = [...POSES.keys()].sort(() => Math.random() - 0.5);
  if (geom.group) groupPose = GROUP_POSES.filter(i => i !== groupPose)[Math.floor(Math.random() * 3)]; else { cutPoses = a.slice(0, 4); cutSeeds = cutSeeds.map(() => 1 + Math.floor(Math.random() * 1e6)); }
  renderPoseUI(); redraw();
};

// 꾸미기
const BGS = ['#ffffff', '#f2c6cf', '#bfd8ef', '#f5e3b5', '#cfe5c8', '#d9cff2', '#2d2a35'], FRAMES = ['#fffaf6', '#2c2326', '#f7d9de', '#e8eef7'];
$('bgs').innerHTML = BGS.map(c => `<button class="sw" data-c="${c}" style="--c:${c}" aria-label="${c}"></button>`).join('');
$('frames').innerHTML = FRAMES.map(c => `<button class="sw" data-c="${c}" style="--c:${c}" aria-label="${c}"></button>`).join('');
const markSw = () => { document.querySelectorAll('#bgs .sw').forEach(b => b.classList.toggle('on', b.dataset.c === look.bg)); document.querySelectorAll('#frames .sw').forEach(b => b.classList.toggle('on', b.dataset.c === look.frame)); };
$('bgs').onclick = e => { const b = e.target.closest('.sw'); if (b){ look.bg = b.dataset.c; markSw(); redraw(); } };
$('frames').onclick = e => { const b = e.target.closest('.sw'); if (b){ look.frame = b.dataset.c; markSw(); redraw(); } };
$('filter').onchange = e => { look.filter = +e.target.value; redraw(); };
$('names').onchange = e => { look.names = e.target.checked; redraw(); };
$('mark').onchange = e => { look.mark = e.target.checked; redraw(); };
$('text').oninput = e => { look.text = e.target.value; redraw(); };
markSw();

// 찰칵 · 다시 · 저장
function setFrozen(v){ frozen = v; $('shoot').hidden = v; $('again').hidden = !v; $('save').disabled = !v; $('livePlay').hidden = !v; $('liveSave').hidden = !v || !downloads;
  if (v){ playLive(); } else { live = null; clock.start(); } redraw(); }
// 찰칵 → 라이브(그 장면으로 모여드는 2.6초)를 한 번 보여 주고 사진에서 멈춤. 다시 보기·영상 저장 가능
function playLive(hold = 0, done){ live = { t0: performance.now(), hold, done }; }
$('livePlay').onclick = () => { if (!live) playLive(); };
$('liveSave').onclick = async () => {
  if (!downloads || live || !window.MediaRecorder) return;
  const btn = $('liveSave'); btn.disabled = true; btn.textContent = '녹화 중…';
  try {
    const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'], type = types.find(m => MediaRecorder.isTypeSupported(m)) || '';
    const rec = new MediaRecorder(out.captureStream(30), { mimeType: type, videoBitsPerSecond: 6e6 }), chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    const stopped = new Promise(r => rec.onstop = r);
    rec.start(); await new Promise(r => playLive(0.9, r)); await new Promise(r => setTimeout(r, 120)); rec.stop(); await stopped;
    const ext = type.includes('mp4') ? 'mp4' : 'webm', blob = new Blob(chunks, { type: type || 'video/webm' });
    const d = new Date(), name = `kkotmangul-live-${d.getMonth() + 1}${String(d.getDate()).padStart(2, '0')}-${people.length - 1}.${ext}`;
    await downloads.save({ filename: name, data: blob });
  } catch (err) { $('saveNote').hidden = false; $('saveNote').textContent = '영상을 저장하지 않았어요. 다시 눌러 주세요.'; }
  btn.disabled = false; btn.textContent = '라이브 영상 저장';
};
$('shoot').onclick = () => setFrozen(true);
$('again').onclick = () => setFrozen(false);
let downloads = null;
(async () => { try { downloads = window.claude ? await window.claude.use('downloads') : null; } catch { downloads = null; } $('save').hidden = !downloads; $('saveNote').hidden = !!downloads; })();
$('save').onclick = async () => {
  if (!downloads) return;
  try {
    const blob = await new Promise(r => out.toBlob(r, 'image/png'));
    const d = new Date(), name = `kkotmangul-snap-${d.getMonth() + 1}${String(d.getDate()).padStart(2, '0')}-${people.length - 1}.png`;
    await downloads.save({ filename: name, data: blob });
  } catch (err) { $('saveNote').hidden = false; $('saveNote').textContent = '저장하지 않았어요. 다시 눌러 주세요.'; }
};

// 시작
new FontFace('DOS', 'url(/src/fonts/DOSSaemmul.woff2)').load().then(f => { document.fonts.add(f); redraw(); }).catch(() => {});
async function start(){
  $('count').textContent = '꽃다발 불러오는 중…';
  const names = await (await fetch('/public/flower/examples/index.json')).json();
  FEX = await Promise.all(names.map(async f => { const d = await (await fetch('/public/flower/examples/' + f)).json(); return { file: f, name: d.name || f, data: d }; }));
  await initFlowerBouquet('/public/flower/');
  if (HOST) applyInit();
  people.forEach(build);
  computeGeom(); renderPeople(); frame();
  if (HOST) hostReady();
}
// ---------- 구성 저장·불러오기, 예시 구성 ----------
// 저장 형식(클로드 코드용): 사람마다 캐릭터 spec 전체 + 꽃다발 예시 파일 이름. 포즈는 이름(id)으로.
function snapJson(name){
  const group = people.length - 1 > FOUR_MAX;
  return { v: 1, kind: 'group-snap', name, savedAt: new Date().toISOString(), mode: group ? 'group' : 'four',
    people: people.map(p => ({ role: p.role, nick: p.nick, char: p.ex >= 0 ? EXAMPLES[p.ex].name : '무작위', spec: clone(p.spec), bouquet: { file: FEX[p.bq].file, name: FEX[p.bq].name } })),
    me, cuts: group ? [{ pose: POSES[groupPose].id, seed: 1 }] : cutPoses.map((i, k) => ({ pose: POSES[i].id, seed: cutSeeds[k] })), look: { ...look } };
}
function loadSnap(d){
  people.forEach(p => castG.remove(p.obj)); people.length = 0;
  for (const q of d.people){
    const ex = EXAMPLES.findIndex(e => e.name === q.char), bq = Math.max(0, FEX.findIndex(f => f.file === (q.bouquet && q.bouquet.file)));
    const p = { id: ++uid, role: q.role, ex, spec: clone(q.spec), nick: q.nick || '이름', obj: null, bq }; people.push(p); build(p);
  }
  me = d.me ?? -1; Object.assign(look, d.look || {});
  const cuts = d.cuts || (d.poses || []).map((pose, k) => ({ pose, seed: (d.mixSeed || 1) * 31 + k }));   // 예전 형식(poses + mixSeed)도 읽음
  if (d.mode === 'group'){ if (cuts[0]) groupPose = Math.max(0, POSES.findIndex(p => p.id === cuts[0].pose)); }
  else cuts.slice(0, 4).forEach((c, k) => setCut(k, c));
  $('text').value = look.text; $('filter').value = look.filter; $('names').checked = look.names; $('mark').checked = look.mark; $('vmix').checked = look.vmix; markSw();
  frozen = false; structure();
}
const P = id => POSES.findIndex(p => p.id === id);
const PERSON = (role, ex, nick, bqFile) => ({ role, nick, char: EXAMPLES[ex].name, spec: clone(EXAMPLES[ex].spec), bouquet: { file: bqFile } });
const PRESETS = [
  { name: '소규모 단체_01 브이', people: [PERSON('recv', 13, '지우', 'e05.json'), PERSON('part', 2, '민호', 'e13.json'), PERSON('part', 9, '서연', 'e16.json'), PERSON('part', 0, '하준', 'e11.json')],
    me: 1, cuts: [0, 1, 2, 3], look: { bg: '#f2c6cf', frame: '#fffaf6', text: '고마워, 다들!' } },
  { name: '소규모 단체_02 꽃받침', people: [PERSON('recv', 21, '수아', 'e01.json'), PERSON('part', 25, '도윤', 'e14.json'), PERSON('part', 7, '예린', 'e17.json'), PERSON('part', 11, '건우', 'e10.json')],
    me: 2, cuts: [4, 5, 6, 7], look: { bg: '#bfd8ef', frame: '#fffaf6', text: '생일 축하 고마워' } },
  { name: '소규모 단체_03 동물원', people: [PERSON('recv', 9, '유나', 'e07.json'), PERSON('part', 5, '시우', 'e19.json'), PERSON('part', 3, '채원', 'e12.json'), PERSON('part', 24, '준서', 'e15.json')],
    me: 3, cuts: [8, 9, 10, 11], look: { bg: '#f5e3b5', frame: '#fffaf6', text: '우리 동물원 단체 사진' } },
  { name: '소규모 단체_04 셋이서', people: [PERSON('recv', 22, '하은', 'e02.json'), PERSON('part', 30, '태오', 'e20.json'), PERSON('part', 31, '다인', 'e18.json')],
    me: 1, cuts: [12, 13, 14, 15], look: { bg: '#cfe5c8', frame: '#fffaf6', text: '셋이라 더 좋아' } },
  { name: '소규모 단체_05 밤의 로봇들', people: [PERSON('recv', 26, '로아', 'e06.json'), PERSON('part', 18, '은찬', 'e16.json'), PERSON('part', 19, '소율', 'e13.json'), PERSON('part', 16, '이안', 'e11.json')],
    me: 2, cuts: [16, 17, 18, 19], look: { bg: '#2d2a35', frame: '#2c2326', text: '오늘 밤도 고마워' } },
];
const presetJson = i => { const d = PRESETS[i]; return { v: 1, kind: 'group-snap', name: d.name, mode: 'four', people: d.people.map(q => ({ ...q, bouquet: { file: q.bouquet.file, name: (FEX.find(f => f.file === q.bouquet.file) || {}).name } })), me: d.me, cuts: d.cuts.map(i => ({ name: ALL_CUTS[i].name, pose: ALL_CUTS[i].pose, seed: ALL_CUTS[i].seed })), look: { ...look, filter: 0, names: true, mark: true, vmix: true, ...d.look } }; };
function renderPresets(){ $('presets').innerHTML = PRESETS.map((d, i) => `<button class="btn" data-i="${i}">${esc(d.name)}</button>`).join(''); }
$('presets').addEventListener('click', e => { const b = e.target.closest('button'); if (b) loadSnap(presetJson(+b.dataset.i)); });
async function saveText(filename, txt){
  try { if (downloads){ await downloads.save({ filename: filename.replace(/[\\/:*?"<>|]/g, '_'), data: new Blob([txt], { type: 'application/json' }) }); $('jsonNote').textContent = ''; return; } } catch (err) {}
  try { await navigator.clipboard.writeText(txt); $('jsonNote').textContent = '저장 대신 클립보드에 복사했어요.'; } catch (err) { $('jsonNote').textContent = '저장하지 못했어요.'; }
}
$('saveJson').onclick = () => { const name = ($('jsonName').value.trim() || '소규모 단체_새 구성'); saveText(name + '.json', JSON.stringify(snapJson(name), null, 1)); };
$('loadJson').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if (d.kind === 'group-snap-cut'){ setCut(focusK, d); renderPoseUI(); redraw(); } else loadSnap(d); $('jsonNote').textContent = ''; } catch (err) { $('jsonNote').textContent = '이 파일은 읽지 못했어요.'; } e.target.value = ''; };
window.__presetJson = presetJson; window.__CUTS = CUTS; window.__cutJson = cutJson; window.__snapJson = snapJson; window.__loadSnap = loadSnap;

start().then(renderPresets).catch(e => { $('count').textContent = '불러오지 못했어요: ' + e.message; console.error(e); });
window.__snap = { bq: (i, k) => { people[i].bq = k; build(people[i]); redraw(); }, setEx: (i, ex) => { const p = people[i]; p.ex = ex; p.spec = exSpec(ex); build(p); renderPeople(); redraw(); }, people, layout, POSES, get geom(){ return geom; }, setFrozen, add, cut: (a) => { cutPoses = a; renderPoseUI(); redraw(); }, seeds: a => { cutSeeds = a; redraw(); }, group: g => { groupPose = g; renderPoseUI(); redraw(); } };
// 시험용: 라이브 진행도 s에서 한 장 그리기
window.__liveFrame = (s, poses) => { if (poses){ cutPoses = poses.map(id => POSES.findIndex(p => p.id === id)); groupPose = cutPoses[0]; } frozen = true; drawFrame(); geom.cells.forEach((_, k) => renderCell(k, tNow - (1 - s) * LIVE_DUR, s)); drawFoot(); drawStickers(); };   /* 스티커까지(tools/bake_group_wall.py 가 이걸로 장면을 굽는다) */


// ================= 앱(호스트)과 주고받기 =================
//  처음 값: sessionStorage 'besisi.groupSnap' = { people:[{ role:'recv'|'part', nick, spec, bq(꽃다발 JSON, 없으면 예시) }], count(사람이 없을 때 시험용 참여자 수), look:{ bg, frame, filter, text } }
//  받는 명령(parent → 여기): { type:'gsCmd', name, ... }
//   pick {i}            후보 i 를 칸에 넣기/빼기(네 컷: 4칸, 단체: 1칸)
//   reshoot             후보를 새로 뽑기(다시 찍기)
//   replay              라이브 다시 재생
//   look {k, v}         꾸미기(bg·frame·filter·text)
//   still {id}          지금 사진 PNG → { type:'gsStill', id, url, w, h }
//   record {id, sec}    라이브를 sec 초 영상으로 → { type:'gsVideo', id, blob, mime }
//  보내는 상태(여기 → parent): { type:'gsState', w, h, group, cands:[{ label, url, on, badge }], need, used, reshootLeft, look }
function HOST_FLAG(){ return new URLSearchParams(location.search).has('host'); }
var HOST = HOST_FLAG();
if (HOST) document.documentElement.classList.add('host');
const RESHOOT_MAX = 3;
let cands = [], picks = [], reshootLeft = RESHOOT_MAX, candThumbs = [], VIEW = null;   // VIEW: 받는 쪽 보기 모드의 컷 목록(sel)
function applyInit(){
  let d = null; try { d = JSON.parse(sessionStorage.getItem('besisi.groupSnap') || 'null'); } catch (e) { d = null; }
  me = -1; look.vmix = true; look.names = false; look.mark = true; Object.assign(look, { bg: '#bcd3ec', frame: '#fbfaf7', text: '', ftype: 'plain' });   // 앱 안 기본: 지금 웹 감사 스냅 색
  if (!d) return;
  if (d.people && d.people.length){
    people.length = 0;
    d.people.forEach(q => { const p = person(q.role, -1); p.spec = clone(q.spec); p.nick = q.nick || '이름'; if (q.bq) p.bqData = q.bq; people.push(p); });
  } else if (d.count){ while (people.length - 1 < Math.min(MAX_P, d.count)) addParticipant(); }
  me = -1;   // '나' 표시 없음(보내는 쪽·받는 쪽 모두)
  if (Array.isArray(d.view) && d.view.some(Boolean)) VIEW = d.view;
  look.vmix = true; look.names = false; look.mark = true;   // 브이 섞기는 항상 켬(결정), 이름표는 기본 끔
  Object.assign(look, d.look || {});
}
// 후보 고르기(1:1 감사 스냅처럼 6장 중에서): 네 컷은 컷 예시 9개 + 꽃 가득 중 6개를 무작위로, 처음 네 칸도 무작위. 단체는 포즈 4개
const FLOWERS_CUT = { name: '꽃 가득', pose: 'flowers', seed: 4049 };
function newCands(){
  if (geom.group){ cands = GROUP_POSES.map(i => ({ pose: POSES[i].id, seed: 1 })); picks = [GROUP_POSES.indexOf(okGroup(groupPose))]; if (picks[0] < 0) picks = [3]; }
  else {
    const pool = CUTS.concat([FLOWERS_CUT]).map(c => ({ pose: c.pose, seed: 1 + Math.floor(Math.random() * 1e6) }));
    cands = pool.sort(() => Math.random() - 0.5).slice(0, 6); picks = [0, 1, 2, 3];
  }
  applyPicks(); makeThumbs();
}
function applyPicks(){
  if (geom.group){ const c = cands[picks[0]]; if (c) groupPose = POSES.findIndex(p => p.id === c.pose); }
  else picks.forEach((ci, k) => { const c = ci == null ? null : cands[ci]; if (c){ cutPoses[k] = POSES.findIndex(p => p.id === c.pose); cutSeeds[k] = c.seed; } });
}
// 후보마다 작은 그림: 칸 하나를 끝 장면으로 그려 잘라 낸다
function makeThumbs(){
  const keepP = cutPoses.slice(), keepS = cutSeeds.slice(), keepG = groupPose, keepF = frozen;
  frozen = true; candThumbs = cands.map(c => {
    if (geom.group) groupPose = POSES.findIndex(p => p.id === c.pose); else { cutPoses[0] = POSES.findIndex(p => p.id === c.pose); cutSeeds[0] = c.seed; }
    drawFrame(); renderCell(0, tNow, 1);
    const cell = geom.cells[0], sc = geom.group ? 0.22 : 0.4, cv = document.createElement('canvas'); cv.width = Math.round(cell.w * sc); cv.height = Math.round(cell.h * sc);
    const g2 = cv.getContext('2d'); g2.imageSmoothingEnabled = false; g2.drawImage(out, cell.x, cell.y, cell.w, cell.h, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.8);
  });
  cutPoses = keepP; cutSeeds = keepS; groupPose = keepG; frozen = keepF; dirty = true;
}
function hostPost(){
  if (!HOST) return;
  const need = geom.group ? 1 : 4;
  parent.postMessage({ type: 'gsState', w: geom.W, h: geom.H, group: geom.group, need, used: picks.filter(v => v != null).length, sel: picks.map(i => (i == null || !cands[i] ? null : { pose: cands[i].pose, seed: cands[i].seed })), reshootLeft, look: { ...look },
    cands: cands.map((c, i) => { const at = picks.indexOf(i); return { label: POSES.find(p => p.id === c.pose).label, url: candThumbs[i] || '', on: at >= 0, badge: at >= 0 ? String(at + 1) : '' }; }) }, '*');
}
function hostReady(){
  out.style.width = geom.W + 'px'; out.style.height = geom.H + 'px';
  if (VIEW){ cands = VIEW.filter(Boolean).map(c => ({ pose: c.pose, seed: c.seed })); picks = geom.group ? [0] : VIEW.map((c, k) => (c ? VIEW.slice(0, k).filter(Boolean).length : null)); applyPicks(); }   // 받는 쪽: 보낸 사람이 고른 그대로
  else newCands();
  setFrozen(true); hostPost();   // 처음 열면 라이브를 한 번 재생하고 사진에서 멈춤
}
if (HOST) addEventListener('message', async e => {
  const m = e.data; if (!m || m.type !== 'gsCmd' || !geom) return;
  if (m.name === 'pick'){
    const i = +m.i, at = picks.indexOf(i);
    if (geom.group){ picks = [i]; applyPicks(); frozen = true; playLive(); }
    else {
      if (at >= 0) picks[at] = null;   // 빼기: 그 칸이 바로 빈다
      else { let k = picks.indexOf(null); if (k < 0) k = 3; picks[k] = i; }   // 넣기: 첫 빈 칸에(꽉 찼으면 마지막 칸을 바꿈)
      applyPicks(); frozen = true;
      if (picks.every(v => v != null)) playLive(); else { live = null; dirty = true; }
    }
    hostPost();
  } else if (m.name === 'reshoot'){
    if (reshootLeft > 0){ reshootLeft--; newCands(); frozen = true; playLive(); hostPost(); }
  } else if (m.name === 'replay'){ if (!live) playLive(); }
  else if (m.name === 'look'){
    if (m.k in look || m.k === 'ftype'){ look[m.k] = m.v; if (m.k === 'ftype'){ computeGeom(); out.style.width = geom.W + 'px'; out.style.height = geom.H + 'px'; } dirty = true; if (m.k !== 'text') makeThumbs(); hostPost(); }
  } else if (m.name === 'still'){
    live = null; frozen = true; dirty = true; frame();   // 끝 장면으로
    parent.postMessage({ type: 'gsStill', id: m.id, url: out.toDataURL('image/png'), w: out.width, h: out.height }, '*');
  } else if (m.name === 'record'){
    try {
      const types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'], type = types.find(x => MediaRecorder.isTypeSupported(x)) || '';
      const rec = new MediaRecorder(out.captureStream(30), type ? { mimeType: type, videoBitsPerSecond: 6e6 } : {}), chunks = [];
      rec.ondataavailable = ev => ev.data.size && chunks.push(ev.data);
      const stopped = new Promise(r => { rec.onstop = r; });
      const total = Math.max(LIVE_DUR + 0.5, +m.sec || 5);
      rec.start(200); await new Promise(r => playLive(total - LIVE_DUR, r)); rec.stop(); await stopped;   // 라이브를 재생하고 남는 시간은 사진에서 멈춰 있음
      parent.postMessage({ type: 'gsVideo', id: m.id, blob: new Blob(chunks, { type: type || 'video/webm' }), mime: type || 'video/webm' }, '*');
    } catch (err){ parent.postMessage({ type: 'gsVideo', id: m.id, error: String(err) }, '*'); }
  }
});

if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__gs = { look, get picks(){ return picks; }, stkImgs };   // 확인·굽기 도구용(내 컴퓨터에서만)   // 확인용
