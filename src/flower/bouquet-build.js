// 꽃 생성기(flower-generator-handoff)의 꽃다발 조립 코드를 모듈로 옮긴 것 — tools/sync_flower.py 가 만든다. 손으로 고치지 말 것.
// 꽃 생성기에서 내보낸 '꽃다발 예시 JSON'을 3D 물체로 만든다: renderFlowerBouquet(예시) → THREE.Group (userData.update(dt, t, 카메라방위각)를 매 프레임 불러 주면 리본 꼬리·쪽지가 움직인다)
import * as THREE from 'three';
import * as C from './flower-core.js';
import { LEGACY_TYPES, setCtx as setLegacyCtx } from './legacy-species.js';
import { PS1 as BOUQUET_SNAP } from '../scene3d/bouquet-v0.js';
const { mulberry32, snappable } = C;
const V3 = THREE.Vector3;
const GA = C.GOLDEN_ANGLE;
const CW = 0.11, CH = 0.076;   // 꽃다발 속 카드 크기
const ONTOP = { depthTest:false, depthWrite:false, transparent:true };   // 편지 표지용 재질 옵션(카드 재질 묶음이 같이 만든다)
// 꽃망울 무대의 PS1 꼭짓점 흔들림 값을 코어와 함께 쓴다(무대가 해상도를 바꾸면 꽃에도 그대로 반영)
C.PS1.uSnap = BOUQUET_SNAP.uSnap; C.PS1.uRes = BOUQUET_SNAP.uRes;
// ---------- 재질 ----------
const MAT = C.flowerMaterial();
const PAPER = snappable(new THREE.MeshStandardMaterial({ color:'#f3efe7', flatShading:true, side:THREE.DoubleSide, roughness:0.95 }));
const RIBBON = snappable(new THREE.MeshStandardMaterial({ color:'#9aa98a', flatShading:true, side:THREE.DoubleSide, roughness:0.7 }));
const KRAFT = snappable(new THREE.MeshStandardMaterial({ color:'#b98d5e', flatShading:true, side:THREE.DoubleSide, roughness:0.95 }));
const TWINE = snappable(new THREE.MeshStandardMaterial({ color:'#6e5236', flatShading:true, side:THREE.DoubleSide, roughness:0.9 }));
// 포장 꾸미기(layout.deco): { inner:{kind,color}|null, outer:{kind,color}, ribbon:'#hex' }. deco가 없으면 예전 모습 그대로.
// kind: paper(불투명 종이) / vinyl(반투명 비닐: 투명도 낮고 반들) / cloth(반투명 천: 덜 투명하고 까슬)
const decoMats = new Map();
// 천 표면의 자글자글한 무늬: 작은 밝고 어두운 점을 무작위로 뿌린 32×32를 촘촘히 반복(최근접이라 PS1 픽셀 느낌). 결정적이라 늘 같은 무늬.
let _grain = null;
function grainTex(){
  if (_grain) return _grain;
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#fafafa'; x.fillRect(0, 0, 32, 32);
  const r = mulberry32(5);
  for (let i = 0; i < 260; i++){ const v = 232 + Math.floor(r()*24); x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(Math.floor(r()*32), Math.floor(r()*32), 1 + (r() < 0.25 ? 1 : 0), 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(15, 11); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;   // 아주 잘고 약한 결: 눈에 띄지 않게 질감만 t.colorSpace = THREE.SRGBColorSpace;
  return (_grain = t);
}
function wrapMat(d, side = THREE.DoubleSide){
  const key = d.kind + d.color + side; if (decoMats.has(key)) return decoMats.get(key);
  const vinyl = d.kind === 'vinyl', cloth = d.kind === 'cloth';
  const m = snappable(new THREE.MeshStandardMaterial({ color:d.color, flatShading:true, side, roughness: vinyl ? 0.15 : cloth ? 1 : 0.95,
    transparent: vinyl || cloth, opacity: vinyl ? 0.38 : cloth ? 0.86 : 1, depthWrite: !(vinyl || cloth),
    ...(cloth ? { map: grainTex(), bumpMap: grainTex(), bumpScale: 1.5 } : {}) }));
  decoMats.set(key, m); return m;
}
// 반투명 층(비닐·천)이 겹칠 때 앞뒤가 뒤바뀌던 문제: 물체 중심 거리로 정렬하면 겹친 층의 순서가 프레임마다 달라진다.
// 그래서 층마다 같은 모양을 뒷면 → 앞면 두 번으로 나누어 renderOrder로 '먼 것부터' 고정해서 그린다.
//   겉 뒷면(10) → 속 뒷면(20) → 속 앞면(30) → 겉 앞면(40). 불투명한 종이는 그대로 한 번.
const LAYER = { outer:{ back:10, front:40 }, inner:{ back:20, front:30 } };
function addLayer(group, mesh, d, rank){
  if (!d || d.kind === 'paper'){ group.add(mesh); return; }
  const back = new THREE.Mesh(mesh.geometry, wrapMat(d, THREE.BackSide)), front = new THREE.Mesh(mesh.geometry, wrapMat(d, THREE.FrontSide));
  back.renderOrder = rank.back; front.renderOrder = rank.front; back.castShadow = front.castShadow = true; group.add(back, front);
}
const solidMat = (color, rough = 0.8) => { const key = 's' + color + rough; if (!decoMats.has(key)) decoMats.set(key, snappable(new THREE.MeshStandardMaterial({ color, flatShading:true, side:THREE.DoubleSide, roughness:rough }))); return decoMats.get(key); };

// ---------- 종 목록: species/*.json (코어) + 범위 밖 5종(기존 코드 임시 유지) ----------
let FACE_BIAS = 0, SIZE = 1, CURL = 0;
const FRONT = C.FRONT; let FACE_DIR = FRONT;   // FACE_DIR: 얼굴이 향하려는 방향(볼록한 면이면 송이마다 다름)   // 송이마다 buildBouquet가 정해 주는 값: 얼굴 방향, 크기 배율, 다발 전체의 말림
const TYPES = {}, ROLE = {}, DESIGNS = {}, CUSTOM = new Set(), headRCache = {};
const BAND = { front:[0.0,0.36], middle:[0.3,0.68], back:[0.58,1.0] };   // 깊이 v: 0 = 받는 사람 쪽, 1 = 맨 뒤
const layout = { mode:'facade', variation:0.25, curl:0, sizeVar:0.25, wrap:'paper', mainDepth:0.6, sideGreens:true, avoid:true, bow:0.35, frontRow:0.7 };
const LEGACY = { mainDepth:0, sideGreens:false, avoid:false, bow:0, frontRow:0 };   // 이 값들이 없는 예전 선물은 예전 배치 그대로 열린다

function registerDesign(design){
  DESIGNS[design.id] = design; delete headRCache[design.id]; C.registerSpecies(design);   // 설계가 바뀌면 꽃머리 크기를 다시 잰다
  TYPES[design.id] = { id:design.id, label:design.name || design.id, dot:design.ui?.dot || '#ffffff', len:design.stem?.length ?? 0.36, design,
    build(it, rng, curve){ return C.createFlower(design, it, { curve, rng, size:SIZE, curl:CURL, faceBias:FACE_BIAS, faceDir:FACE_DIR }); } };
  ROLE[design.id] = design.role || 'front';
}
const LEGACY_ROLE = { asclepias:'middle', delphSpray:'middle', delphSpike:'back' };
for (const id in LEGACY_TYPES){
  const T0 = LEGACY_TYPES[id];
  TYPES[id] = { id, label:T0.label, dot:T0.dot, len:T0.len, color:T0.color,
    build(it, rng, curve){ setLegacyCtx(SIZE, CURL, FACE_BIAS, FACE_DIR); return C.bake(T0.make(it, rng, curve), MAT); } };   // 기존 코드: 그룹을 만들고 메시 하나로 합침
  ROLE[id] = LEGACY_ROLE[id];
}
// 꽃머리 크기(가로 반지름): 종마다 한 번, 곧은 줄기에 같은 코드로 만들어서 재고 기억해 둔다 (겹침 피하기에서 씀)
function headRadius(id){
  if (headRCache[id] != null) return headRCache[id];
  const T = TYPES[id], save = [SIZE, CURL, FACE_BIAS, FACE_DIR];
  SIZE = 1; CURL = 0; FACE_BIAS = 0; FACE_DIR = FRONT;
  const L = T.len, curve = new THREE.CatmullRomCurve3([new V3(0,0,0), new V3(0,L*0.5,0), new V3(0,L,0)]);
  const m = T.build({ species:id, ...rollColor(id, 1), seed:1 }, mulberry32(1), curve);
  [SIZE, CURL, FACE_BIAS, FACE_DIR] = save;
  const r = C.measureHeadRadius(m.geometry, L); m.geometry.dispose();
  return headRCache[id] = r;
}
// 옛 이름(type: 'rose')이나 별칭을 현재 id로
function canon(id){ if (TYPES[id]) return id; for (const k in DESIGNS) if (DESIGNS[k].aliases?.includes(id)) return k; return null; }
function rollColor(id, seed){
  const T = TYPES[id]; if (T.design) return C.rollColor(T.design, seed);
  const [h, l] = T.color(mulberry32(seed ^ 0x9e37)); return { hue:Math.round(h), lightness:Math.round(l) };   // 색은 시드에서 따로 뽑음
}

let items = [];
// ---------- 다발 배치 ----------
const TIE = new V3(0, 0.42, 0);
// 리본 꼬리 한 가닥: 매듭 옆에서 시작해 앞쪽·바깥쪽으로 살짝 벌어졌다 아래로 늘어지는 납작한 띠. 끝은 가운데를 위로 판 제비꼬리. 무작위 없음.
const tails = [];
function ribbonTail(side, ty, tieR, len, mat){
  const n = 6, w = 0.026, pts = [];
  for (let i = 0; i <= n; i++){ const t = i/n; pts.push(new V3(side*(0.018 + 0.05*t*t + 0.014*t), ty - len*t, tieR + 0.012 + 0.03*Math.sin(t*Math.PI*0.9))); }
  const pos = [];
  for (let i = 0; i <= n; i++){
    const p = pts[i], tan = pts[Math.min(i+1, n)].clone().sub(pts[Math.max(i-1, 0)]).normalize();
    const wv = new V3().crossVectors(tan, new V3(0, 0, 1)).normalize().multiplyScalar(w/2*(1 + 0.18*i/n));   // 끝으로 갈수록 살짝 넓어짐
    pos.push(p.x - wv.x, p.y - wv.y, p.z - wv.z, p.x + wv.x, p.y + wv.y, p.z + wv.z);
    if (i === n) pos.push(p.x, p.y + w*0.75, p.z);   // 제비꼬리 가운데 홈
  }
  const idx = [];
  for (let i = 0; i < n - 1; i++){ const a = 2*i; idx.push(a, a+1, a+2, a+1, a+3, a+2); }
  const TL = 2*(n-1), TR = TL + 1, L = 2*n, R = L + 1, M = L + 2;
  idx.push(TL, L, M, TL, M, TR, TR, M, R);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.castShadow = true;
  m.userData.tail = { base: Float32Array.from(pos), n, sx: 0, sz: 0, vx: 0, vz: 0, ph: Math.random() * 6.28 };   // 흔들림: 바람(시간) + 드래그(카메라 회전 속도)에 따라 매 프레임 꼭짓점을 휘게 함
  tails.push(m); return m;
}
// 포장 밑부분(layout.bottomWrap): 리본 아래로 줄기를 감싸 둥글게 오므린 종이(사진 속 꽃다발처럼). 묶은 자리에서 주름이 잡히고, 아래로 살짝 불룩했다가 바닥에서 오므라든다
function bottomWrap(yTop, rTop, rng, mat=PAPER){
  const segA=12, rings=6, pos=[], idx=[], uv=[], H=0.25, ph=[0,1,2,3,4].map(()=>rng()*6.28);
  const prof = t => t < 0.35 ? rTop + (rTop*0.7)*Math.sin(t/0.35*Math.PI/2) : t < 0.8 ? rTop*1.7 - (rTop*0.4)*((t-0.35)/0.45) : rTop*1.3*Math.cos((t-0.8)/0.2*Math.PI/2) + 0.006;
  for (let j=0;j<=rings;j++){
    const t=j/rings, r0=prof(t), y=yTop - H*t - (t>0.8 ? (t-0.8)*0.06 : 0);
    for (let s=0;s<=segA;s++){
      const a=s/segA*Math.PI*2, pleat=1 + 0.13*Math.sin(a*5 + ph[0])*(1 - t*0.6) + 0.05*Math.sin(a*9 + ph[1]);   // 묶은 자리의 주름(아래로 갈수록 펴짐)
      const r=r0*pleat*(1 + (rng()-.5)*0.08); pos.push(Math.cos(a)*r, y + (rng()-.5)*0.006, Math.sin(a)*r); uv.push(s/segA, 1-t);
    }
  }
  for (let j=0;j<rings;j++) for (let s=0;s<segA;s++){ const a=j*(segA+1)+s, b=a+1, c=a+segA+1, d=c+1; idx.push(a,b,c, b,d,c); }
  const ci=pos.length/3; pos.push(0, yTop - H - 0.014, 0); uv.push(0.5, 0);   // 바닥 가운데(오므린 끝)
  const last=rings*(segA+1); for (let s=0;s<segA;s++) idx.push(last+s, last+s+1, ci);
  const g=new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx); g.computeVertexNormals();
  const m=new THREE.Mesh(g, mat); m.castShadow=true; return m;
}

function paperSheet(a0, a1, rBot, rTop, yBot, H0, rng, amp=0.07, mat=PAPER){
  const segA=7, segH=3, pos=[], idx=[], uv=[];
  for (let h=0;h<=segH;h++){
    const hh=h/segH;
    for (let s=0;s<=segA;s++){
      uv.push(s/segA, hh);
      const a=a0+(a1-a0)*s/segA, H=H0 + amp*(-Math.sin(a));
      let r=rBot+(rTop-rBot)*Math.pow(hh,1.05), y=yBot+hh*H;
      if (h===segH){ r += (rng()-.5)*0.03; y += (rng()-.5)*0.03; }
      pos.push(Math.cos(a)*r, y, Math.sin(a)*r);
    }
  }
  for (let h=0;h<segH;h++) for (let s=0;s<segA;s++){ const a=h*(segA+1)+s, b=a+1, c=a+segA+1, d=c+1; idx.push(a,c,b, b,c,d); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx);
  const m=new THREE.Mesh(g, mat); m.castShadow=true; return m;
}

const BOUQUET_Y = 0.06;   // 다발을 장면에 놓는 높이. 월드 좌표를 쓰는 클리핑 평면이 이 값을 더해야 가방 바닥과 맞음
let triCount = 0; const clips = []; const heads = [];   // 송이마다 꽃머리 자리(다발 좌표). 꽃망울(besisi)의 꽃 이름 말풍선이 따라다닐 때 씀. 모양에는 영향 없음
function buildBouquet(){
  const group = new THREE.Group(), N = items.length;
  const phiMax = 0.5 + 0.35*Math.min(1, N/45);
  triCount = 0; CURL = layout.curl; tails.length = 0; clips.length = 0; heads.length = 0;
  const grow = Math.min(1, N/45), roleN = {}, roleI = {};
  for (const it of items) roleN[ROLE[it.species]] = (roleN[ROLE[it.species]]||0) + 1;
  // 같은 종 뭉치기(layout.cluster 0~1, 기본 0 = 예전 배치): 역할 띠 안에서 종마다 자기 '터'(중심)를 정해 주고, 그 종의 꽃들을 그 둘레에 작은 나선으로 모은다.
  // 종 터는 원 위에 고르게 놓이고 덩어리 크기는 종 수에 맞춰 줄어서 서로 적당한 거리를 둔다. 무작위를 쓰지 않아 난수 순서는 그대로.
  const spOrder = {}, spCount = {}, spSeen = {};
  for (const it of items){ const rl = ROLE[it.species]; if (!spOrder[rl]) spOrder[rl] = []; if (!spOrder[rl].includes(it.species)) spOrder[rl].push(it.species); const key = rl + '|' + it.species; spCount[key] = (spCount[key] || 0) + 1; }
  const clusterSpot = (rl, sp) => {
    const list = spOrder[rl], G = list.length, g = list.indexOf(sp), key = rl + '|' + sp, k = spSeen[key] || 0, m = spCount[key]; spSeen[key] = k + 1;
    const phi = (g + 0.5) / G * Math.PI * 2 + 0.6, Ra = G > 1 ? 0.5 : 0, rho = G > 1 ? Math.min(0.55, 0.9 / Math.sqrt(G + 1)) : 1;
    const off = Math.sqrt((k + 0.5) / m) * rho, ang = k * GA;
    return [Ra * Math.cos(phi) + off * Math.cos(ang), Ra * Math.sin(phi) + off * Math.sin(ang)];
  };
  const specs = items.map((it, k) => {
    const T = TYPES[it.species], rng = mulberry32(it.seed), role = ROLE[it.species];
    let d, L, face = 0, faceDir = FRONT, vv = 1;
    if (layout.mode === 'facade'){
      // 역할 띠 안에서 해바라기 나선으로 자리 잡기: 먼저 온 꽃이 띠의 가운데
      const i = roleI[role] = (roleI[role]||0), n = roleN[role]; roleI[role]++;
      const r = Math.sqrt((i+0.5)/n), a = i*GA + (rng()-.5)*0.3;
      let u = r*Math.cos(a), w = r*Math.sin(a);
      const cl = layout.cluster || 0; if (cl > 0){ const [uc, wc] = clusterSpot(role, it.species); u += (uc - u)*cl; w += (wc - w)*cl; }
      let [v0,v1] = BAND[role];
      const mainDepth = layout.mainDepth || 0, sideG = !!layout.sideGreens, bow = layout.bow || 0;
      if (role === 'front') v1 += (0.85 - v1) * mainDepth;            // 메인 꽃도 뒤쪽까지 퍼지며 계단식으로 높아짐
      const toSide = sideG && role === 'back' && i % 2 === 0;        // 소재 절반은 좌우로, 나머지는 뒤에서 높이를 만듦
      if (toSide){ u = ((i>>1) % 2 ? 1 : -1) * (0.5 + 0.35*Math.abs(u)); v0 = 0.3; v1 = 0.9; }
      // 구역 크기: 이 역할에 들어간 송이 수에 비례해 넓어짐 (면적 ∝ 송이 수 → 폭 ∝ √n)
      const N0 = { front:6, middle:5, back:12 }[role], zone = Math.sqrt(Math.max(n, N0)/N0);
      const bandW = (v1-v0) * (role==='front' ? Math.min(1.5, Math.pow(zone, 0.35)) : 1);
      let v = v0 + bandW*(w*0.5+0.5);
      v = Math.min(1, Math.max(0, v + (rng()-.5)*layout.variation*0.9));     // 변주: 역할 띠를 벗어나는 정도
      vv = v;
      const spread = (0.45 + 0.4*grow) * (role==='front' ? 0.85 : 1) * Math.min(2.2, Math.pow(zone, 0.85));
      let lean = (0.9 - 1.25*v) * (0.6 + 0.35*grow) * (role==='front' ? Math.min(1.8, Math.pow(zone, 0.45)) : 1);   // 앞은 받는 사람 쪽으로 기울고, 뒤는 곧게
      if (role !== 'back') lean += bow * 0.35 * (1 - u*u);           // 휘어짐: 가운데가 앞으로 나온 볼록한 면
      d = new V3(u*spread, 1, lean).normalize();
      L = T.len * (0.74 + 0.55*v) * (0.92+rng()*0.16);                  // 뒤로 갈수록 계단식으로 높아짐
      face = role==='front' ? 0.35 : 0.1;
      if (bow > 0) faceDir = new V3(u*bow*0.7, 0.3, 1).normalize();   // 볼록한 면을 따라 바깥을 바라봄
      // 맨 앞 줄(받는 사람 쪽 가장 아래): 줄기가 드러나 어색하므로 높이를 낮추고 고개를 앞쪽 아래로 숙인다 (layout.frontRow 0~1, 없으면 0 = 예전 그대로)
      const fr = layout.frontRow || 0;
      if (fr > 0 && role !== 'back'){
        const wF = Math.max(0, Math.min(1, 1 - vv/0.28)) * fr;
        if (wF > 0){ L *= 1 - 0.3*wF; face = Math.min(0.95, face + 0.6*wF); faceDir = new V3(faceDir.x*(1 - 0.5*wF), faceDir.y*(1 - wF) - 0.7*wF, 1).normalize(); }
      }
    } else {
      const rf = Math.sqrt((k+0.5)/N), a = k*GA + (rng()-.5)*0.3, phi = rf*phiMax + (rng()-.5)*0.08;
      d = new V3(Math.sin(phi)*Math.cos(a), Math.cos(phi), Math.sin(phi)*Math.sin(a));
      L = T.len * (1-0.12*rf) * (0.92+rng()*0.16);
    }
    // 크기 랜덤: 시드에서 따로 뽑아서 다른 무작위 값(꽃잎 각도 등)은 그대로 유지
    const sr = mulberry32(it.seed ^ 0x5bd1e995);
    const size = Math.exp((sr()*2-1) * layout.sizeVar * 0.5);
    L *= Math.pow(size, 0.35);
    if (layout.wrap === 'kraft') L *= 0.62;   // 미니 다발: 꽃이 포장 바로 위에 오도록 줄기를 짧게
    return { it, T, rng, role, d, L, size, face, faceDir };
  });
  // 겹침 피하기: 메인 꽃머리마다 보이지 않는 공을 씌우고, 깊이 파고드는 것만 조금씩 밀어냄
  if (layout.avoid && layout.mode === 'facade'){
    const act = specs.filter(s => s.role === 'front');   // 메인 꽃끼리만
    act.forEach(s => { s.d0 = s.d.clone(); s.r = headRadius(s.it.species) * s.size * 0.8; s.p = TIE.clone().addScaledVector(s.d, s.L); });
    const dv = new V3();
    for (let iter=0; iter<8; iter++){
      for (let a=0; a<act.length; a++) for (let b=a+1; b<act.length; b++){
        const A = act[a], B = act[b], minD = A.r + B.r;
        dv.subVectors(B.p, A.p); const dist = dv.length();
        if (dist >= minD) continue;
        if (dist < 1e-5) dv.set(Math.cos(a+b), 0.1, Math.sin(a+b)); dv.normalize();
        const push = (minD - dist) * 0.5;
        A.p.addScaledVector(dv, -push); B.p.addScaledVector(dv, push);
      }
      for (const s of act){
        const nd = s.p.clone().sub(TIE).normalize();
        const ang = nd.angleTo(s.d0); if (ang > 0.3) nd.lerp(s.d0, 1 - 0.3/ang).normalize();   // 너무 멀리 가지 않게
        s.d = nd; s.p = TIE.clone().addScaledVector(nd, s.L);
      }
    }
  }
  const tipYs = [];   // 꽃(소재 제외) 꽃머리의 높이: 종이가방에서 가장 낮은 꽃을 입구 위로 올리는 데 씀
  specs.forEach(({ it, T, rng, role, d, L, size, face, faceDir }) => {
    SIZE = size; FACE_BIAS = face; FACE_DIR = faceDir;
    // 꽃대 말림: +면 바깥으로 휘며 고개를 숙이고, -면 안쪽으로 모임
    const hd = new V3(d.x, 0, d.z);
    if (hd.lengthSq() < 1e-4) hd.set(Math.cos(it.seed), 0, Math.sin(it.seed));
    hd.normalize();
    const tip = TIE.clone().addScaledVector(d, L).addScaledVector(hd, L*0.28*CURL).add(new V3(0, -L*0.18*Math.max(0,CURL)*CURL, 0));
    const bottom = new V3(-d.x*0.04+(rng()-.5)*0.015, TIE.y-0.32, -d.z*0.04+(rng()-.5)*0.015);
    const mid = TIE.clone().addScaledVector(d, L*0.55).addScaledVector(hd, L*0.07*CURL).add(new V3((rng()-.5)*0.03, 0, (rng()-.5)*0.03));
    if (role !== 'back') tipYs.push(tip.y);
    heads.push({ species: it.species, role, pos: tip.clone() });
    const curve = new THREE.CatmullRomCurve3([bottom, TIE.clone().addScaledVector(d,0.012), mid, tip]);
    const m = T.build(it, rng, curve);
    triCount += m.geometry.attributes.position.count/3;
    group.add(m);
  });
  const prng = mulberry32(7);
  let tieY, tieR;
  const deco = layout.deco, dOut = deco && deco.outer, dIn = deco && deco.inner;
  if (layout.wrap === 'bag'){
    // 종이가방: 밝은 크라프트지 쇼핑백에 꽃이 꽂혀 있음 (줄기는 가방 안에 숨고, 꽃은 입구 위로 나옴)
    const bw = 0.36 + 0.12*Math.min(1, N/45), bd = 0.26 + 0.08*Math.min(1, N/45), bh = 0.30, top = TIE.y - 0.03, y0 = top - bh;
    const bagC = layout.bagColor || (dOut ? dOut.color : null), bagM = solidMat(bagC || '#dcc59a', 0.95), edgeM = solidMat(bagC ? (layout.bagColor ? darker(bagC, -0.07) : bagC) : '#c9ad7c', 0.95), cord = solidMat(deco && deco.ribbon ? deco.ribbon : '#a8845a', 0.9);
    // 꽃 전체를 가방 속으로 내리고(bagDrop), 가방 바닥보다 아래로 내려간 줄기는 잘라 냄 → 입구 위로 꽃이 조금만 삐져나옴
    // 내리는 양: 슬라이더 값(bagDrop)이되, 가장 낮은 꽃의 머리가 입구 위로 최소 bagMin(기본 5cm)은 올라와 있도록 줄임
    const minTip = tipYs.length ? Math.min(...tipYs) : TIE.y + 0.2, drop = Math.max(0, Math.min(layout.bagDrop ?? 0.22, minTip - top - (layout.bagMin ?? 0.05)));
    const clip = new THREE.Plane(new V3(0, 1, 0), -(y0 + 0.004)); clips.push({ plane:clip, local:clip.clone() });   // 클리핑 평면은 월드 좌표: 다발이 BOUQUET_Y만큼 올라가 있으니 더해야 가방 바닥과 맞음
    const bagFl = snappable(new THREE.MeshStandardMaterial({ vertexColors:true, flatShading:true, side:THREE.DoubleSide, roughness:0.85, clippingPlanes:[clip] }));
    group.children.slice().forEach(m => { if (m.isMesh){ m.position.y -= drop; m.material = bagFl; } });
    heads.forEach(h => { h.pos.y -= drop; });
    const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; group.add(m); return m; };
    add(new THREE.PlaneGeometry(bw, bh), bagM, 0, y0 + bh/2, bd/2);                    // 앞
    add(new THREE.PlaneGeometry(bw, bh), bagM, 0, y0 + bh/2, -bd/2);                   // 뒤
    add(new THREE.PlaneGeometry(bd, bh), bagM, bw/2, y0 + bh/2, 0, Math.PI/2);        // 오른쪽
    add(new THREE.PlaneGeometry(bd, bh), bagM, -bw/2, y0 + bh/2, 0, Math.PI/2);       // 왼쪽
    add(new THREE.BoxGeometry(bw, 0.006, bd), edgeM, 0, y0, 0);                         // 바닥
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.004, bh*0.85, 0.008), edgeM, sx*bw/2, y0 + bh*0.42, 0.001);   // 옆면 접힌 선
    add(new THREE.BoxGeometry(bw*1.01, 0.012, 0.004), edgeM, 0, top, bd/2); add(new THREE.BoxGeometry(bw*1.01, 0.012, 0.004), edgeM, 0, top, -bd/2);   // 입구 둘레
    for (const sz of [-1, 1]){   // 손잡이(꼬아 만든 끈): 앞·뒤 입구에서 반원으로 올라감
      const h = new THREE.Mesh(new THREE.TorusGeometry(bw*0.2, 0.0035, 5, 10, Math.PI), cord); h.position.set(0, top - 0.015, sz*bd*0.42); h.rotation.x = sz < 0 ? 0.12 : -0.12; h.castShadow = true; group.add(h);
    }
    add(new THREE.BoxGeometry(bw*0.3, bh*0.28, 0.003), solidMat('#f6efe0', 0.9), 0, y0 + bh*0.5, bd/2 + 0.002);   // 앞면 라벨
    add(new THREE.CircleGeometry(bw*0.045, 6), solidMat('#c0283a', 0.8), 0, y0 + bh*0.52, bd/2 + 0.004);          // 라벨의 작은 꽃 도장
    if (dIn){ const ir = mulberry32(13); addLayer(group, paperSheet(0, 6.28, bw*0.28, bw*0.46, top - 0.1, 0.17, ir, 0.04, wrapMat(dIn)), dIn, LAYER.inner); }   // 속 포장지(얇은 종이)가 가방 입구로 삐져나옴
    tieY = top; tieR = bw/2;
    const card = makeCard(); card.position.set(bw*0.22, top - 0.06, bd/2 + 0.02); card.rotation.set(-0.15, 0.1, 0.05); group.add(card);
  } else if (layout.wrap === 'kraft'){
    // 크라프트지 미니 포장: 두 장을 작은 원뿔로 말고 노끈으로 두 번 묶음
    const yBot = TIE.y-0.2, rTop = 0.06 + 0.015*Math.min(1, N/8), kMat = dOut ? wrapMat(dOut) : KRAFT, twMat = deco && deco.ribbon ? solidMat(deco.ribbon, 0.9) : TWINE;
    [[0.6,5.6,0],[3.4,8.6,0.015]].forEach(([a0,a1,dh]) => addLayer(group, paperSheet(a0,a1,0.022,rTop+dh,yBot,0.24+dh,prng,0.05,kMat), dOut, LAYER.outer));
    tieY = TIE.y-0.155; tieR = 0.03;
    for (const dy of [0, 0.008]){
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(tieR+0.0015, tieR+0.0005, 0.0035, 10, 1, true), twMat);
      tw.position.y = tieY+dy; tw.castShadow = true; group.add(tw);
    }
  } else if (layout.wrap === 'none'){   // 포장 없음(보관함 도감: 꽃 한 송이만)
    tieY = TIE.y - 0.235; tieR = 0.07;
  } else {
    // 종이 포장지 3장 + 리본
    const rTop = 0.19 + 0.07*Math.min(1, N/45);
    const outerM = dOut ? wrapMat(dOut) : PAPER;
    [[0,4.6,0.2],[2.1,6.7,0.24],[4.2,8.8,0.22]].forEach(([a0,a1,h]) => addLayer(group, paperSheet(a0,a1,0.045,rTop,TIE.y-0.27,h+0.18+0.04*Math.min(1,N/45),prng, layout.mode==='facade'?0.13:0.07,outerM), dOut, LAYER.outer));
    if (dIn){   // 속 포장지: 겉보다 조금 좁고 높게 두 장 → 겉 포장 위로 살짝 삐져나옴 (별도 난수열이라 겉 포장은 그대로)
      const ir = mulberry32(11), iM = wrapMat(dIn);
      [[0.4,5.0,0.2],[3.3,8.4,0.22]].forEach(([a0,a1,h]) => addLayer(group, paperSheet(a0,a1,0.04,rTop*0.94,TIE.y-0.255,h+0.23+0.04*Math.min(1,N/45),ir, layout.mode==='facade'?0.12:0.07,iM), dIn, LAYER.inner));
    }
    const rbMat = deco && deco.ribbon ? solidMat(deco.ribbon, 0.7) : RIBBON;
    const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.066,0.028,10,1,true), rbMat);
    ribbon.position.y = TIE.y-0.235; ribbon.castShadow = true; group.add(ribbon);
    if (layout.bottomWrap){ const br = mulberry32(17); addLayer(group, bottomWrap(TIE.y-0.222, 0.062, br, outerM), dOut, LAYER.outer); }   // 리본 아래 포장 밑부분(줄기를 감쌈)
    // 리본 꼬리(layout.ribbonTail: 'short' | 'long'): 앞쪽 매듭에서 두 가닥이 늘어지고 끝은 제비꼬리. 없으면 예전 모습 그대로
    if (layout.ribbonTail === 'short' || layout.ribbonTail === 'long'){
      const len = layout.ribbonTail === 'long' ? 0.2 : 0.11, ty = TIE.y - 0.235;
      const knot = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.03, 0.016), rbMat); knot.position.set(0, ty, 0.07 + 0.008); knot.castShadow = true; group.add(knot);
      group.add(ribbonTail(-1, ty, 0.07, len, rbMat)); group.add(ribbonTail(1, ty, 0.07, len * 0.8, rbMat));
    }
    tieY = TIE.y-0.235; tieR = 0.07;
    // 종이 포장: 카드를 포장지 앞쪽 가장자리 위에 꽂아 둠
    const card = makeCard(); card.position.set(0.05, TIE.y+0.03, rTop+0.01); card.rotation.set(-0.28, 0.18, 0.05); group.add(card);
  }
  if (layout.wrap === 'kraft'){
    // 미니 포장: 노끈 앞쪽에 긴 끈으로 매달린 작은 태그
    const tag = makeTag(0.09); tag.position.set(0.01, tieY - 0.003, tieR + 0.004); group.add(tag);
  }
  return group;
}

// ---------- 쪽지 카드 ----------
const NOTE = { text:'여기에 편지를 적어 주세요.\n\n꽃다발의 쪽지를 누르면\n이 글이 열려요.' };
// 카드 색(layout.cardColor): 없으면 예전 색 그대로. 있으면 그 색을 바탕으로, 테두리는 조금 짙게, 글씨는 바탕이 밝으면 짙은 갈색·어두우면 흰색
const darker = (hex, dl) => '#' + new THREE.Color(hex).offsetHSL(0, 0, dl).getHexString();
const inkFor = hex => new THREE.Color(hex).getHSL({}).l > 0.55 ? '#4a3a30' : '#fffaf2';
function noteTexture(kraft = false, color = null){
  const c=document.createElement('canvas'); c.width=256; c.height=176; const x=c.getContext('2d');
  const bg = color || (kraft ? '#c9a06e' : '#fbf7ee'), line = color ? darker(color, -0.12) : (kraft ? '#a37a4c' : '#d2c3ae'), ink = color ? inkFor(color) : (kraft ? '#4a3424' : '#6b5a4e'), sub = color ? inkFor(color) : (kraft ? '#6e5238' : '#9b8a7c');
  x.fillStyle = bg; x.fillRect(0,0,256,176);
  x.strokeStyle = line; x.lineWidth=5; x.strokeRect(12,12,232,152);
  x.fillStyle = ink; x.textAlign='center';
  x.font='italic 600 44px Georgia, serif'; x.fillText('for you', 128, 92);
  x.font='22px sans-serif'; x.fillStyle = sub; x.globalAlpha = color ? 0.75 : 1; x.fillText('눌러서 열기', 128, 134); x.globalAlpha = 1;
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.magFilter=THREE.NearestFilter; return t;
}
const CARD_FACE = snappable(new THREE.MeshStandardMaterial({ map:noteTexture(), roughness:0.9 }));
const CARD_EDGE = snappable(new THREE.MeshStandardMaterial({ color:'#efe6d6', roughness:0.9 }));
// 색을 바꾼 카드용 재질 묶음(색마다 한 번만 만듦)
const cardSets = new Map();
function cardSet(color){
  if (!color) return { face:CARD_FACE, edge:CARD_EDGE, tag:TAG_MAT, cover:null };
  if (!cardSets.has(color)) cardSets.set(color, {
    face: snappable(new THREE.MeshStandardMaterial({ map:noteTexture(false, color), roughness:0.9 })), edge: snappable(new THREE.MeshStandardMaterial({ color:darker(color, -0.04), roughness:0.9 })),
    tag: snappable(new THREE.MeshStandardMaterial({ map:tagTexture(color), alphaTest:0.5, side:THREE.DoubleSide, roughness:0.95 })),
    cover: snappable(new THREE.MeshBasicMaterial({ map:noteTexture(false, color), ...ONTOP })) });
  return cardSets.get(color);
}
let noteMesh = null, tagPivot = null, noteScale0 = 1;
const TW = 0.05, TH = 0.069;   // 매달린 쪽지 크기
function tagTexture(color = null){
  const c=document.createElement('canvas'); c.width=128; c.height=176; const x=c.getContext('2d');
  x.beginPath(); x.moveTo(28,4); x.lineTo(100,4); x.lineTo(124,28); x.lineTo(124,172); x.lineTo(4,172); x.lineTo(4,28); x.closePath();
  x.fillStyle=color || '#c9a06e'; x.fill(); x.strokeStyle=color ? darker(color, -0.12) : '#a37a4c'; x.lineWidth=4; x.stroke();
  x.globalCompositeOperation='destination-out'; x.beginPath(); x.arc(64,26,9,0,Math.PI*2); x.fill();
  x.globalCompositeOperation='source-over'; x.strokeStyle='#ead9bb'; x.lineWidth=4; x.beginPath(); x.arc(64,26,11,0,Math.PI*2); x.stroke();
  x.fillStyle=color ? inkFor(color) : '#4a3424'; x.textAlign='center'; x.font='italic 600 30px Georgia, serif'; x.fillText('for you', 64, 102);
  x.font='15px sans-serif'; x.fillStyle=color ? inkFor(color) : '#6e5238'; x.fillText('눌러서 열기', 64, 134);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; t.magFilter=THREE.NearestFilter; return t;
}
const TAG_MAT = snappable(new THREE.MeshStandardMaterial({ map:tagTexture(), alphaTest:0.5, side:THREE.DoubleSide, roughness:0.95 }));
function makeTag(len = 0.09){
  const grp = new THREE.Group(), pivot = new THREE.Group(); grp.add(pivot);   // 원점 = 끈에 묶인 지점
  const str = new THREE.Mesh(new THREE.CylinderGeometry(0.0009, 0.0009, len, 3), TWINE); str.position.y = -len/2; pivot.add(str);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(TW, TH), cardSet(layout.cardColor).tag);
  tag.position.y = -len - TH*0.35; tag.rotation.y = 0.15; tag.castShadow = true; pivot.add(tag);
  pivot.rotation.x = -0.12;
  noteMesh = tag; tagPivot = pivot; noteScale0 = TW/CW; return grp;
}
function makeCard(){
  const grp = new THREE.Group();
  const cs = cardSet(layout.cardColor);
  const card = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.076, 0.002), [cs.edge,cs.edge,cs.edge,cs.edge,cs.face,cs.edge]);
  card.position.y = 0.05; card.castShadow = true; grp.add(card);
  const pick = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.12, 4), RIBBON);
  pick.position.set(0, -0.005, -0.035); pick.rotation.x = 0.75; grp.add(pick);
  noteMesh = card; tagPivot = null; noteScale0 = 1; return grp;
}



const DEFAULT_LAYOUT = { mode:'facade', variation:0.25, curl:0, sizeVar:0.25, wrap:'paper', mainDepth:0.6, sideGreens:true, avoid:true, bow:0.35, frontRow:0.7 };
let ready = null;
// 종·공유 재질을 한 번만 불러온다. base: 'flower/' 폴더의 주소(끝에 /)
export function initFlowerBouquet(base = '/flower/'){
  return ready || (ready = (async () => {
    await C.loadMasters(base + 'materials/');
    const lib = await C.loadSpecies(base + 'species/');
    for (const id in lib) registerDesign(lib[id]);
  })());
}
export const flowerSpeciesIds = () => Object.keys(DESIGNS);
// 예시 JSON(생성기에서 내보낸 것) → 3D 꽃다발. 예시에 들어 있는 종(designs)은 이 한 번만 쓰고 원래대로 되돌린다.
export function renderFlowerBouquet(ex, opts = {}){
  const saved = {};
  for (const id in (ex.designs || {})){ saved[id] = DESIGNS[id] || null; registerDesign(ex.designs[id]); }
  items = (ex.items || []).map(x => { const species = canon(x.species ?? x.type); if (!species) return null; const { type, ...rest } = x; return { ...rest, species }; }).filter(Boolean);
  for (const k of Object.keys(layout)) delete layout[k];
  Object.assign(layout, DEFAULT_LAYOUT, LEGACY, ex.layout || {}); if (opts.wrap) layout.wrap = opts.wrap;
  const g = buildBouquet();
  // 꽃 이름 말풍선용: 송이마다 (이름, 꽃머리 자리). 이름은 색을 뺀 꽃 이름(예: '스카비오사 (와인색)' → '스카비오사'). 소재(잎·풀)는 뺀다.
  const hs = heads.map(h => { const d = DESIGNS[h.species], T = TYPES[h.species];
    const isFlower = d ? (d.category === 'flower' || (d.template === 'single-head' && d.category !== 'foliage')) : h.role !== 'back';
    const name = isFlower ? String((d && d.name) || (T && T.label) || '').replace(/\s*[-(（].*$/, '').trim() : '';
    return name ? { name, pos: h.pos.clone() } : null; }).filter(Boolean);
  for (const id in saved){ if (saved[id]) registerDesign(saved[id]); else { delete DESIGNS[id]; delete TYPES[id]; delete ROLE[id]; delete headRCache[id]; } }
  const tl = tails.slice(), cl = clips.slice(), nm = noteMesh, tp = tagPivot; let lastAz = null; const windK = opts.wind ?? 0.5;
  g.userData = { noteMesh:nm, tagPivot:tp, tris:triCount, heads:hs, update(dt, t, az = 0){
    g.updateWorldMatrix(true, false);
    for (const c of cl) c.plane.copy(c.local).applyMatrix4(g.matrixWorld);   // 가방 아래로 빠진 줄기를 자르는 평면을 다발 좌표에서 월드로
    dt = Math.min(dt, 0.05);
    let dAz = lastAz == null ? 0 : az - lastAz; lastAz = az; if (dAz > Math.PI) dAz -= 2*Math.PI; if (dAz < -Math.PI) dAz += 2*Math.PI;
    const drag = Math.max(-1.5, Math.min(1.5, dAz / Math.max(dt, 1e-3) * 0.3)), rx = Math.cos(az), rz = -Math.sin(az);
    for (const m of tl){   // 리본 꼬리: 바람 + 카메라 돌림에 따른 관성(생성기의 animateTails 와 같은 값)
      const T = m.userData.tail, w = windK, ph = T.ph;
      const windX = (Math.sin(t*1.3 + ph) * 0.04 + Math.sin(t*3.1 + ph*2) * 0.016) * w, windZ = (Math.sin(t*0.9 + ph + 1.3) * 0.03 + Math.sin(t*2.3 + ph) * 0.01) * w;
      const tx = windX - drag * rx * 0.13, tz = windZ - drag * rz * 0.13, k = 30, c = 4.2;
      T.vx += (k*(tx - T.sx) - c*T.vx) * dt; T.sx += T.vx * dt; T.vz += (k*(tz - T.sz) - c*T.vz) * dt; T.sz += T.vz * dt;
      const pos = m.geometry.attributes.position.array, b = T.base, n = T.n;
      for (let i = 0; i < pos.length / 3; i++){ const row = i < 2*n + 2 ? Math.floor(i/2) : n, f = Math.pow(row/n, 1.5); pos[i*3] = b[i*3] + T.sx * f; pos[i*3 + 2] = b[i*3 + 2] + T.sz * f; }
      m.geometry.attributes.position.needsUpdate = true; m.geometry.computeVertexNormals();
    }
    if (tp){ tp.rotation.z = Math.sin(t*1.4)*0.16; tp.rotation.x = -0.1 + Math.sin(t*1.1+0.6)*0.08; }
    else if (nm) nm.scale.setScalar(1 + Math.sin(t*2.6)*0.035);
  } };
  return g;
}
export const FLOWER_Y = 0.06;   // 생성기가 다발을 놓는 높이(무대에 올릴 때 같은 값으로 띄우면 모양이 같다)
