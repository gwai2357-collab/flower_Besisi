// flower-core.js — 로우폴리 생성 코어 (v1)
// 흐름: 종 설계 JSON → ①형태 → ②재질(색) → ③합치기 → ④화면 효과(PS1)
// 꽃에 특화된 코드는 single-head 템플릿 안에만 있다. 나머지(등록 구조, params, 합치기, PS1)는 일반적인 코어다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export { THREE };
const V3 = THREE.Vector3;

// ============================================================
// 1. 작은 도구들
// ============================================================
export function mulberry32(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
export const HSL = (h,s,l) => new THREE.Color().setHSL((((h%360)+360)%360)/360, s, Math.min(Math.max(l,0),1));
export function hashNoise(x,y,z){ const s=Math.sin(Math.round(x*997)*12.9898 + Math.round(y*997)*78.233 + Math.round(z*997)*37.719)*43758.5453; return s - Math.floor(s); }
export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const clamp01 = x => Math.min(1, Math.max(0, x));

// "a.b.0" 같은 경로로 값을 읽고 쓰기 (편집기가 params의 key로 사용)
export function getPath(o, path){ return path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o); }
export function setPath(o, path, v){
  const ks = path.split('.'); let a = o;
  for (let i = 0; i < ks.length - 1; i++){ if (a[ks[i]] == null) a[ks[i]] = /^\d+$/.test(ks[i+1]) ? [] : {}; a = a[ks[i]]; }
  a[ks[ks.length-1]] = v;
}
export function defaultsOf(params){ const o = {}; for (const p of params) if (p.default !== undefined) setPath(o, p.key, structuredCloneSafe(p.default)); return o; }
const structuredCloneSafe = v => (v && typeof v === 'object') ? JSON.parse(JSON.stringify(v)) : v;

// ============================================================
// 2. 등록 구조 — 나중의 기능은 모두 "등록 함수 하나 더하기"
//    params: [{ key, label, type:'range|choice|toggle|color|palette', min,max,step, default, group, options }]
// ============================================================
const TEMPLATES = new Map(), MATERIALS = new Map(), VERTEX_FX = new Map(), POST_FX = new Map();
export const registerTemplate = (id, def) => (TEMPLATES.set(id, { id, ...def }), def);
export const registerMaterial = (kind, def) => (MATERIALS.set(kind, { kind, ...def }), def);
export const registerVertexEffect = (id, def) => (VERTEX_FX.set(id, { id, ...def }), def);
export const registerPostEffect = (id, def) => (POST_FX.set(id, { id, ...def }), def);
export const getTemplate = id => TEMPLATES.get(id);
export const getMaterial = kind => MATERIALS.get(kind);
export const listTemplates = () => [...TEMPLATES.values()];
export const listMaterials = () => [...MATERIALS.values()];
export const listVertexEffects = () => [...VERTEX_FX.values()];
export const listPostEffects = () => [...POST_FX.values()];

// ============================================================
// 3. 색 지정(spec) — 종 설계 JSON 안의 색을 읽는 법
//    "#rrggbb"                      고정색 (sRGB)
//    [h, s, l]                      고정 HSL (h:0~360, s·l:0~1)
//    { dh, s | sm, l | lAbs | lm, lmax }   꽃의 색(hue, 채도, 밝기) 기준 상대색
//        dh: hue에 더함 · s: 채도 고정값 · sm: 종 채도에 곱함 · l: 밝기에 더함 · lAbs: 밝기 고정 · lm: 꽃 밝기에 곱함
//    { mix: [specA, specB, 비율] }  두 색을 섞음
// ============================================================
export function resolveColor(spec, cc, lj = 0){
  if (typeof spec === 'string') return new THREE.Color(spec);
  if (Array.isArray(spec)) return HSL(spec[0], spec[1], spec[2]);
  if (spec && spec.mix){ const [a, b, w] = spec.mix; return resolveColor(a, cc, lj).lerp(resolveColor(b, cc, lj), w); }
  const s = spec || {};
  const sat = s.s != null ? s.s : cc.sat * (s.sm != null ? s.sm : 1);
  let l;
  if (s.lAbs != null) l = s.lAbs; else if (s.lm != null) l = cc.light * s.lm; else l = cc.light + lj + (s.l || 0);
  if (s.lmax != null) l = Math.min(s.lmax, l);
  return HSL(cc.hue + (s.dh || 0), sat, l);
}

// ============================================================
// 4. 형태 부품 — 모든 점에 uv / along / across / part / noise 를 남긴다 (색은 정하지 않음)
// ============================================================
export const PART = { petal:0, center:1, stem:2, leaf:3, sepal:4 };
const ATTRS = ['uv', 'along', 'across', 'part', 'noise'];

function finishGeo(g, part, along, across, noise){
  const n = g.attributes.position.count;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n*2), 2));
  g.setAttribute('along',  new THREE.Float32BufferAttribute(along || new Float32Array(n), 1));
  g.setAttribute('across', new THREE.Float32BufferAttribute(across || new Float32Array(n), 1));
  g.setAttribute('part',   new THREE.Float32BufferAttribute(new Float32Array(n).fill(part), 1));
  g.setAttribute('noise',  new THREE.Float32BufferAttribute(noise || new Float32Array(n), 1));
  return g;
}

// 프로필: 이름(pointed, leafy) 또는 { shape:'round'|'smooth', base, widest, tip }
const PROFILES = {
  pointed: t => Math.pow(1-t, 0.8) * (t<0.15 ? 0.55+3*t : 1),
  leafy:   t => Math.max(0.12, Math.sin(Math.PI*Math.pow(t,0.75))),
};
export function profileFn(p){
  if (typeof p === 'string') return PROFILES[p] || PROFILES.pointed;
  const base = p.base ?? 0.45, c = p.widest ?? 0.6, tip = p.tip ?? 0.45;
  if (p.shape === 'round') return t => t<c ? base+(1-base)*Math.sin(t/c*Math.PI/2) : Math.sqrt(Math.max(0, 1-((t-c)/(1-c))**2));
  return t => t<c ? base+(1-base)*Math.sin(t/c*Math.PI/2) : 1-(1-tip)*((t-c)/(1-c))**2;
}

// 꽃잎 띠: 격자 메시를 폭 곡선으로 자르고 말기·접기·주름(wobble)·톱니. 밑동이 원점, +x로 뻗음
export function strip({ L, W, nL=5, nW=2, profile, curl=0, curlBoost=0, crease=0.12, serrate=0, wobble=0, ws=0, part=PART.petal }){
  const pos=[], uv=[], along=[], across=[], idx=[], pf = profileFn(profile);
  for (let i=0;i<=nL;i++){
    const t=i/nL; let w=W*pf(t);
    if (serrate && i>0 && i<nL && i%2===1) w *= (1-serrate);
    const yC = (curl + curlBoost*0.9)*L*t*t;
    for (let j=0;j<=nW;j++){
      const u=j/nW*2-1;
      let y = yC + Math.abs(u)*w*crease;
      if (wobble) y += (hashNoise(i*1.7+ws, j*2.3, ws*0.37)-0.5) * wobble * t*t;
      pos.push(t*L, y, u*w*0.5); uv.push(t, (u+1)/2); along.push(t); across.push(Math.abs(u));
    }
  }
  for (let i=0;i<nL;i++) for (let j=0;j<nW;j++){ const a=i*(nW+1)+j, b=a+1, c=a+nW+1, d=c+1; idx.push(a,c,b, b,c,d); }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);
  return finishGeo(g, part, new Float32Array(along), new Float32Array(across));
}

// 끝이 톱니로 갈라진 꽃잎 띠(카네이션·코스모스): 길이의 (1-depth)까지는 보통 띠, 그 끝에 teeth개의 뾰족한 이빨을 단다. 무작위 없음.
export function toothedStrip({ L, W, nL=5, teeth=5, depth=0.2, profile, curl=0, curlBoost=0, crease=0.12, part=PART.petal }){
  const pos=[], uv=[], along=[], across=[], idx=[], pf = profileFn(profile), nW = Math.max(2, teeth|0), tb = 1 - depth;
  const yAt = t => (curl + curlBoost*0.9)*L*t*t;
  for (let i=0;i<=nL;i++){
    const t = i/nL*tb, w = W*pf(t), yC = yAt(t);
    for (let j=0;j<=nW;j++){ const u=j/nW*2-1; pos.push(t*L, yC + Math.abs(u)*w*crease, u*w*0.5); uv.push(t, (u+1)/2); along.push(t); across.push(Math.abs(u)); }
  }
  for (let i=0;i<nL;i++) for (let j=0;j<nW;j++){ const a=i*(nW+1)+j, b=a+1, c=a+nW+1, d=c+1; idx.push(a,c,b, b,c,d); }
  const last = nL*(nW+1), tip0 = pos.length/3, wl = W*pf(tb);
  for (let j=0;j<nW;j++){ const u=(j+0.5)/nW*2-1; pos.push(L, yAt(1) + Math.abs(u)*wl*crease, u*wl*0.5); uv.push(1, (u+1)/2); along.push(1); across.push(Math.abs(u)); idx.push(last+j, tip0+j, last+j+1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx);
  return finishGeo(g, part, new Float32Array(along), new Float32Array(across));
}
// 깔때기(카라의 불염포): 밑동이 원점, +x로 뻗고 +y쪽으로 열린 컵. wrap 1이면 완전히 말린 통. 무작위 없음.
export function spathe({ L, W, nL=6, nW=6, wrap=0.6, profile, curl=0, curlBoost=0, part=PART.petal }){
  const pos=[], uv=[], along=[], across=[], idx=[], pf = profileFn(profile);
  for (let i=0;i<=nL;i++){
    const t=i/nL, r = W*0.5*Math.max(pf(t), 0.02), yC = (curl + curlBoost*0.9)*L*t*t;
    for (let j=0;j<=nW;j++){ const u=j/nW*2-1, phi=u*wrap*Math.PI; pos.push(t*L, yC + r*(1-Math.cos(phi)), r*Math.sin(phi)); uv.push(t, (u+1)/2); along.push(t); across.push(Math.abs(u)); }
  }
  for (let i=0;i<nL;i++) for (let j=0;j<nW;j++){ const a=i*(nW+1)+j, b=a+1, c=a+nW+1, d=c+1; idx.push(a,c,b, b,c,d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx);
  return finishGeo(g, part, new Float32Array(along), new Float32Array(across));
}

// 하트꼴 납작한 잎(안스리움의 불염포): 밑동이 원점, +x로 뻗는다. 밑동 가운데가 앞쪽으로 파인 하트 + 뾰족한 끝. ruffle은 표면의 오돌토돌함. 무작위 없음.
export function heartSheet({ L, W, nL=6, nW=6, notch=0.18, ruffle=0, curl=0, curlBoost=0, part=PART.petal }){
  const pos=[], uv=[], along=[], across=[], idx=[];
  for (let i=0;i<=nL;i++){
    const t=i/nL, hw = t < 0.3 ? 0.3 + 0.7*Math.sin(t/0.3*Math.PI/2) : Math.pow(Math.max(0, 1 - (t-0.3)/0.7), 0.85), w = W*hw, yC = (curl + curlBoost*0.9)*L*t*t;
    for (let j=0;j<=nW;j++){
      const u=j/nW*2-1, x = L*t + notch*L*(1-Math.abs(u))*Math.pow(1-t, 2), y = yC + ruffle*Math.sin(t*11 + u*3.1)*Math.sin(u*5.3 + t*4)*w*0.6;
      pos.push(x, y, u*w*0.5); uv.push(t, (u+1)/2); along.push(t); across.push(Math.abs(u));
    }
  }
  for (let i=0;i<nL;i++) for (let j=0;j<nW;j++){ const a=i*(nW+1)+j, b=a+1, c=a+nW+1, d=c+1; idx.push(a,c,b, b,c,d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx);
  return finishGeo(g, part, new Float32Array(along), new Float32Array(across));
}
// 닭볏꼴 주름 판(셀로시아): 넓은 띠의 가장자리를 waves번 접어 뇌처럼 주름지게 한다. fold는 접힘 깊이(폭 대비). 무작위 없음.
export function crestSheet({ L, W, nL=6, waves=6, fold=0.25, profile, curl=0, curlBoost=0, part=PART.petal }){
  const pos=[], uv=[], along=[], across=[], idx=[], pf = profileFn(profile), nW = Math.max(8, Math.round(waves*3));
  for (let i=0;i<=nL;i++){
    const t=i/nL, w = W*Math.max(pf(t), 0.05), yC = (curl + curlBoost*0.9)*L*t*t;
    for (let j=0;j<=nW;j++){
      const u=j/nW*2-1, ph = u*waves*Math.PI*0.5, amp = (0.25 + 0.75*t);
      pos.push(L*t + fold*L*0.35*Math.sin(ph*1.0 + t*3.0)*t, yC + fold*w*0.5*Math.sin(ph)*amp, u*w*0.5); uv.push(t, (u+1)/2); along.push(t); across.push(Math.abs(u));
    }
  }
  for (let i=0;i<nL;i++) for (let j=0;j<nW;j++){ const a=i*(nW+1)+j, b=a+1, c=a+nW+1, d=c+1; idx.push(a,c,b, b,c,d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx);
  return finishGeo(g, part, new Float32Array(along), new Float32Array(across));
}

// 줄기: 곡선을 따라가는 다각 튜브
export function tube(curve, radius, radial, segs=10, part=PART.stem){
  const g = new THREE.TubeGeometry(curve, segs, radius, radial, false);
  const uv = g.attributes.uv, n = uv.count, along = new Float32Array(n);
  for (let i=0;i<n;i++) along[i] = uv.getX(i);
  return finishGeo(g, part, along);
}

// 꽃 중심: 낮은 해상도 반구 + 요철. noise 속성에 위치 기반 무늬값을 남김
export function dome(r, sy, bump, part=PART.center){
  const g = new THREE.SphereGeometry(r, 10, 5, 0, Math.PI*2, 0, Math.PI/2);
  const p=g.attributes.position, v=new V3(), n = p.count, along = new Float32Array(n), across = new Float32Array(n), noise = new Float32Array(n);
  for (let i=0;i<n;i++){
    v.fromBufferAttribute(p,i); const k=hashNoise(v.x,v.y,v.z); v.multiplyScalar(1+(k-0.5)*bump); v.y*=sy; p.setXYZ(i,v.x,v.y,v.z);
    noise[i] = hashNoise(v.x*3,v.y*3,v.z*3); along[i] = clamp01(v.y/(r*sy)); across[i] = clamp01(Math.hypot(v.x,v.z)/r);
  }
  return finishGeo(g, part, along, across, noise);
}

// 둥근 잎(유칼립투스 등): 가장자리가 원점에 붙고 +x로 뻗는 오목한 원판.
// 무작위 순서(바꾸지 말 것): 중심 꼭짓점의 색 흔들림 → (조각마다: 반지름 → 가장자리 색 흔들림).
// 색 흔들림 값은 그대로 noise 속성에 남기고, 색은 재질(noiseL)이 정한다.
export function disc({ R, seg=9, cup=0.18, rim=[0.92, 1.04], rng, part=PART.leaf }){
  const pos=[R,0,0], idx=[], along=[0], noise=[rng()];
  for (let s=0;s<seg;s++){
    const a=s/seg*Math.PI*2, rr=R*(rim[0]+rng()*(rim[1]-rim[0]));
    pos.push(R + Math.cos(a)*rr, cup*R, Math.sin(a)*rr); along.push(1); noise.push(rng());
  }
  for (let s=0;s<seg;s++) idx.push(0, 1+s, 1+(s+1)%seg);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  g.setIndex(idx);
  return finishGeo(g, part, new Float32Array(along), null, new Float32Array(noise));
}

// 바늘잎(미리오 등): 삼각형 하나. 밑동 양쪽 두 점과 끝 한 점. +x로 뻗고, curl만큼 끝이 휜다.
export function needle({ L, W, curl=0, part=PART.leaf }){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0,0,-W/2, 0,0,W/2, L,curl*L,0],3));
  g.setIndex([0,2,1]);
  return finishGeo(g, part, new Float32Array([0,0,1]), new Float32Array([1,1,0]));
}

// ---------- 잎 부품 등록 ----------
// registerPart(id, { label, params, build(rule, L, W, rng, ctx) }) — 새 잎 모양은 부품 하나만 더하면 된다.
// rule: 잎 규칙(JSON)에서 그 부품이 읽는 값들 · L: 최종 크기(길이) · W: 최종 폭 · ctx.curl: 다발 전체 말림
const PARTS = new Map();
export const registerPart = (id, def) => (PARTS.set(id, { id, ...def }), def);
export const getPart = id => PARTS.get(id);
export const listParts = () => [...PARTS.values()];
registerPart('blade',    { label:'일반 잎', build:(r, L, W, rng, ctx) => strip({ L, W, nL:r.segments, profile:r.profile, curl:r.curl, curlBoost:ctx.curl, crease:r.crease, serrate:r.serrate, part:PART.leaf }) });
registerPart('spikelet', { label:'이삭 조각', build:(r, L, W, rng, ctx) => strip({ L, W, nL:r.segments, profile:'pointed', curl:r.curl, curlBoost:ctx.curl, crease:r.crease, part:PART.leaf }) });
registerPart('disc',     { label:'둥근 잎', build:(r, L, W, rng) => disc({ R:L, seg:r.sides, cup:r.cup, rim:r.rim, rng }) });
registerPart('berry',    { label:'열매·꽃봉오리', build:(r, L, W) => { const g = bead(L*0.5, Math.max(0.0005, W*0.5), Math.max(4, r.sides|0), 4, PART.leaf); g.translate(L*0.5, 0, 0); return g; } });   // 길이 L·지름 W 타원체, 밑이 줄기에 붙음
// 송이형 꽃(shape:'flower'): 다른 '한 송이형' 종을 가지·줄기 위 그 자리에 통째로 단다(스프레이 장미 등). 실제 모양은 leafRule의 attachFlower가 만든다.
registerPart('flower',   { label:'송이형 꽃(다른 종을 통째로 달기)', build:(r, L, W) => { const g = bead(L*0.5, Math.max(0.0005, W*0.5), 4, 3, PART.leaf); g.translate(L*0.5, 0, 0); return g; } });
registerPart('floret',   { label:'작은 꽃(델피늄 등)', build:(r, L) => floretGeo(L, r.petals) });   // 지름 약 2L. 축이 +x, 꽃잎은 그 둘레로 퍼짐
registerPart('toothed',  { label:'끝 톱니 잎', build:(r, L, W, rng, ctx) => toothedStrip({ L, W, nL:r.segments, teeth:r.teeth, depth:r.toothDepth, profile:r.profile, curl:r.curl, curlBoost:ctx.curl, crease:r.crease, part:PART.leaf }) });
registerPart('needle',   { label:'바늘잎', build:(r, L, W, rng, ctx) => needle({ L, W, curl:r.curl + (ctx.curl ?? 0)*0.9 }) });

// 작은 꽃: 꽃잎 petals장 + 가운데 알갱이 + 뒤쪽 꿀주머니. 머리 +y를 +x로 눕혀서 돌려준다. 무작위 없음.
function floretGeo(R, petals=5){
  const g = new THREE.Group();
  for (let i=0;i<petals;i++){
    const geo = strip({ L:R, W:R*0.8, nL:2, nW:2, profile:{ shape:'round', base:0.35, widest:0.55 }, curl:-0.1, crease:0.1, part:PART.petal });
    place(g, geo, '', 0, i/petals*Math.PI*2, 0.12, R*0.09);
  }
  const eye = mesh(bead(R*0.16, R*0.16, 4, 2), ''); eye.position.y = R*0.09; g.add(eye);
  const spur = mesh(bead(R*0.17, R*0.3, 3, 2, PART.sepal), ''); spur.position.y = -R*0.3; g.add(spur);
  const m = bake(g, null, ATTRS), geo = m.geometry; geo.rotateZ(-Math.PI/2); return geo;
}
// ---------- 배치 도구 ----------
function mesh(geo, slot, tint = 0){ const m = new THREE.Mesh(geo); m.userData.slot = slot; m.userData.tint = tint; return m; }
// 피벗(y 회전) + 들림(z 회전)
function place(parent, geo, slot, tint, angle, lift, offset=0, y=0){
  const pv=new THREE.Group(); pv.rotation.y=angle; pv.position.y=y;
  const m=mesh(geo, slot, tint); m.rotation.z=lift; m.position.x=offset; pv.add(m); parent.add(pv); return pv;
}
// 줄기 위 한 점에 부품을 붙이기: 부품의 +x가 dir을 향하고, 부품 평면이 줄기 방향을 품도록
function attach(parent, geo, slot, pos, dir, tan, twist=0){
  const x = dir.clone().normalize();
  let z = tan.clone().addScaledVector(x, -x.dot(tan));
  if (z.lengthSq() < 1e-6) z = new V3(0,0,1); z.normalize();
  const y = new V3().crossVectors(z, x);
  const m = mesh(geo, slot);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
  m.quaternion.copy(q); m.rotateX(twist); m.position.copy(pos); parent.add(m); return m;
}
export function sideVec(tan, angle){
  const ref = Math.abs(tan.y) < 0.9 ? new V3(0,1,0) : new V3(1,0,0);
  const a = new V3().crossVectors(tan, ref).normalize(), b = new V3().crossVectors(tan, a).normalize();
  return a.multiplyScalar(Math.cos(angle)).addScaledVector(b, Math.sin(angle));
}
export const FRONT = new V3(0,0.3,1).normalize();

// 낮은 해상도 타원체 (꽃밥·암술 끝·열매·꽃봉오리). 중심은 원점, 반지름 rx(+x), ry(y·z). 무작위 없음.
function bead(rx, ry, seg=6, rings=4, part=PART.center){
  const g = new THREE.SphereGeometry(1, seg, rings), p = g.attributes.position, n = p.count, along = new Float32Array(n), across = new Float32Array(n);
  for (let i=0;i<n;i++){ const x = p.getX(i), y = p.getY(i), z = p.getZ(i); along[i] = (x + 1)/2; across[i] = clamp01(Math.hypot(y, z)); p.setXYZ(i, x*rx, y*ry, z*ry); }
  return finishGeo(g, part, along, across);
}
// 수술·암술(양귀비·백합 등 꽃술이 눈에 띄는 꽃): 꽃머리 중심에서 위로 뻗는 가는 튜브 + 끝의 작은 알갱이.
// 무작위를 쓰지 않는다 (위치는 번호에서 정해짐 → 같은 설계는 항상 같은 모양, 기존 난수 순서에 영향 없음).
function addStamens(head, c){
  const st = c.stamens, tipSlot = st.tipMaterial || c.material;
  for (let i=0;i<st.count;i++){
    const a = i*GOLDEN_ANGLE, f = 0.75 + 0.25*hashNoise(i*1.3, 0.5, 2.1), sp = st.spread*f, len = st.length*(0.85 + 0.3*hashNoise(i*0.7, 1.9, 0.3));
    const out = new V3(Math.cos(a), 0, Math.sin(a)), base = out.clone().multiplyScalar(c.radius*0.3);
    const tip = base.clone().addScaledVector(out, Math.sin(sp)*len).add(new V3(0, Math.cos(sp)*len, 0));
    const mid = base.clone().lerp(tip, 0.5).addScaledVector(out, -st.curve*len*0.25);
    head.add(mesh(tube(new THREE.CatmullRomCurve3([base, mid, tip]), st.thick, 3, 3, PART.center), c.material));
    if (st.anther > 0){ const m = mesh(bead(st.anther*1.4, st.anther), tipSlot); m.position.copy(tip); head.add(m); }
  }
  if (st.pistil > 0){
    const top = new V3(0, st.pistil, 0);
    head.add(mesh(tube(new THREE.CatmullRomCurve3([new V3(0,0,0), new V3(0, st.pistil*0.5, 0), top]), st.thick*1.6, 3, 3, PART.center), c.material));
    if (st.pistilTip > 0){ const m = mesh(bead(st.pistilTip, st.pistilTip), tipSlot); m.position.copy(top); head.add(m); }
  }
}

// 편집기 기본 줄기 곡선 (꽃다발은 자기 곡선을 넘겨 줌)
export function defaultStemCurve(stem){
  const L = stem.length ?? 0.36, b = stem.bend ?? 0;
  return new THREE.CatmullRomCurve3([ new V3(0,0,0), new V3(b*L*0.1, L*0.3, 0), new V3(b*L*0.6, L*0.65, 0), new V3(b*L, L, 0) ]);
}

// ============================================================
// 5. 템플릿: single-head (줄기 끝에 꽃머리 하나 — 그 안에 꽃잎 겹들)
// ============================================================
const SLOTS = '@slots';   // 편집기가 종의 materials 키로 선택지를 채움
const R = (key,label,min,max,step,def,group) => ({ key, label, type:'range', min, max, step, default:def, group });

export const SINGLE_HEAD_SECTIONS = [
  { key:'stem', label:'줄기', params:[
    R('length','길이',0.15,0.7,0.005,0.36), R('radius','두께',0.002,0.012,0.0001,0.005), R('sides','단면 각 수',3,8,1,5), R('bend','휘어짐',-1,1,0.01,0.08),
    R('zigzag','지그재그',0,1,0.01,0), R('zigzagSteps','꺾이는 마디 수',2,14,1,6),
    { key:'material', label:'재질 슬롯', type:'choice', options:SLOTS, default:'stem' } ] },
  { key:'center', label:'꽃 중심', params:[
    { key:'shape', label:'모양', type:'choice', options:['none','dome','stamens','spadix'], default:'none' },
    R('radius','반지름',0.004,0.05,0.0005,0.016), R('height','높이 비율',0.2,1.5,0.01,0.8), R('bump','요철',0,0.6,0.01,0.2),
    R('stamens.count','수술 수',0,40,1,10,'수술(모양=stamens)'), R('stamens.length','수술 길이',0.01,0.15,0.001,0.05,'수술(모양=stamens)'), R('stamens.spread','수술 벌어짐',0,1.5,0.01,0.5,'수술(모양=stamens)'),
    R('stamens.curve','수술 휘어짐',-1,1,0.01,0.2,'수술(모양=stamens)'), R('stamens.thick','수술 굵기',0.0003,0.003,0.0001,0.0008,'수술(모양=stamens)'), R('stamens.anther','꽃밥 크기',0,0.01,0.0002,0.003,'수술(모양=stamens)'),
    R('stamens.pistil','암술 길이(0이면 없음)',0,0.15,0.001,0.04,'수술(모양=stamens)'), R('stamens.pistilTip','암술 끝 크기',0,0.01,0.0002,0.0035,'수술(모양=stamens)'),
    R('spadix.height','방망이 길이',0.02,0.2,0.001,0.08,'방망이(모양=spadix, 카라)'), R('spadix.radius','방망이 굵기',0.002,0.03,0.0005,0.008,'방망이(모양=spadix, 카라)'), R('spadix.bend','방망이 휘어짐',-1,1,0.01,0,'방망이(모양=spadix, 카라)'),
    { key:'stamens.tipMaterial', label:'꽃밥·암술 끝 재질 슬롯', type:'choice', options:SLOTS, default:'center', group:'수술(모양=stamens)' },
    { key:'material', label:'재질 슬롯', type:'choice', options:SLOTS, default:'center' } ] },
  { key:'layers', label:'꽃잎 겹', multi:true, params:[
    R('count','꽃잎 수',1,24,1,5), R('length','길이',0.01,0.14,0.001,0.05), R('width','폭',0.004,0.12,0.001,0.05),
    R('lift','들림',-0.5,1.8,0.01,0.5), R('curl','말림',-1,3,0.01,0.5), R('crease','접힘',0,0.4,0.005,0.1),
    R('ruffle','주름',0,0.06,0.001,0), R('serrate','톱니',0,0.6,0.01,0),
    { key:'shape', label:'꽃잎 부품', type:'choice', options:['strip','toothed','spathe','heart','crest'], default:'strip', group:'꽃잎 모양' },
    R('notch','밑 갈라짐(heart)',0,0.4,0.01,0.18,'꽃잎 모양'), R('waves','주름 물결 수(crest)',2,14,1,6,'꽃잎 모양'), R('fold','접힘 깊이(crest)',0,0.6,0.01,0.25,'꽃잎 모양'),
    R('teeth','이빨 수(toothed)',2,9,1,5,'꽃잎 모양'), R('toothDepth','이빨 깊이(toothed)',0.05,0.5,0.01,0.2,'꽃잎 모양'), R('wrap','감싸는 정도(spathe)',0.2,1,0.01,0.6,'꽃잎 모양'),
    { key:'spiral', label:'배열', type:'choice', options:['even','golden'], default:'even' },
    R('phase','어긋남(균등 배열)',0,1,0.05,0), R('offset','중심에서 거리',0,0.04,0.0005,0.004), R('y','높이',-0.02,0.02,0.0005,0), R('yAlt','번갈아 높이',0,0.01,0.0005,0),
    { key:'profile.shape', label:'끝 모양', type:'choice', options:['smooth','round'], default:'smooth', group:'꽃잎 모양' },
    R('profile.base','밑동 폭',0.05,1,0.01,0.45,'꽃잎 모양'), R('profile.widest','가장 넓은 곳',0.1,0.9,0.01,0.6,'꽃잎 모양'), R('profile.tip','끝 폭(smooth)',0,1,0.01,0.45,'꽃잎 모양'),
    R('segments.0','세로 칸 수',2,10,1,5,'분할'), R('segments.1','가로 칸 수',2,6,1,2,'분할'),
    R('jitter.length','길이 흔들림',0,0.4,0.005,0.08,'무작위'), R('jitter.angle','각도 흔들림',0,0.6,0.005,0,'무작위'),
    R('jitter.lift','들림 흔들림',0,0.4,0.005,0,'무작위'), R('jitter.curl','말림 흔들림',0,0.5,0.005,0,'무작위'), R('jitter.color','밝기 흔들림',0,0.2,0.005,0,'무작위'),
    { key:'material', label:'재질 슬롯', type:'choice', options:SLOTS, default:'petal' } ] },
  { key:'sepals', label:'꽃받침', params:[
    R('count','개수',0,10,1,0), R('length','길이',0.005,0.2,0.001,0.03), R('width','폭',0.002,0.06,0.001,0.008), R('lift','젖힘',-1.5,0.5,0.01,-0.5), R('curl','말림',-3,3,0.01,-0.6),
    R('offset','중심에서 거리',0,0.02,0.0005,0.004), R('y','높이',-0.03,0.01,0.0005,-0.008),
    { key:'material', label:'재질 슬롯', type:'choice', options:SLOTS, default:'sepal' } ] },
  { key:'leaves', label:'잎', multi:true, params:[
    R('count','개수',0,6,1,2), R('at.0','붙는 구간 시작',0.1,0.95,0.01,0.5), R('at.1','붙는 구간 끝',0.1,0.95,0.01,0.7),
    R('length','길이',0.02,0.2,0.001,0.07), R('width','폭',0.005,0.08,0.001,0.04), R('serrate','톱니',0,0.6,0.01,0.25),
    { key:'profile', label:'모양', type:'choice', options:['leafy','pointed'], default:'leafy' },
    R('segments','세로 칸 수',3,12,1,8), R('curl','말림',-1,1,0.01,-0.3), R('crease','접힘',0,0.4,0.005,0.15),
    R('tilt','줄기에서 벌어짐',0,2,0.01,0.8), R('twist','비틀림 흔들림',0,1.5,0.01,0.5), R('jitter.length','길이 흔들림',0,0.4,0.005,0),
    { key:'material', label:'재질 슬롯', type:'choice', options:SLOTS, default:'leaf' } ] },
];
export const SINGLE_HEAD_PARAMS = SINGLE_HEAD_SECTIONS.flatMap(s => s.params.map(p => ({ ...p, section:s.key })));

// 어느 값이 비었으면 params의 기본값으로 채운다 (JSON에는 바꾼 값만 써도 됨)
function fill(obj, params){ const d = defaultsOf(params); return deepMerge(d, obj || {}); }
export function deepMerge(a, b){
  if (Array.isArray(b) || b === null || typeof b !== 'object') return b === undefined ? a : structuredCloneSafe(b);
  const o = (a && typeof a === 'object' && !Array.isArray(a)) ? { ...a } : {};
  for (const k of Object.keys(b)) o[k] = deepMerge(o[k], b[k]);
  return o;
}
const sectionParams = key => SINGLE_HEAD_SECTIONS.find(s => s.key === key).params;

// [결정성 규칙 — 바꾸지 말 것]
// 꽃잎 한 장의 무작위 값은 항상 (밝기 → 길이 → 주름시드 → 말림 → 각도 → 들림) 순서로, 흔들림 값이 0보다 클 때만 뽑는다.
// 잎은 (붙는 위치 → 길이 → 방향 → 비틀림). 황금각 배열은 꽃잎 전에 시작 각도를 한 번 뽑는다.
// 이 순서 덕분에 이미 보낸 다발의 꽃이 같은 시드에서 똑같이 재현된다.
// 나중에 무작위 값을 더할 때는 위 순서에 끼워 넣지 말고, `mulberry32(seed ^ 상수)` 처럼 별도 난수열에서만 뽑는다.
const jit = (rng, j) => j > 0 ? (rng()*2 - 1) * j : 0;
const jitL = (rng, j) => j > 0 ? 1 + (rng()*2 - 1) * j : 1;

registerTemplate('single-head', {
  label: '한 송이형', sections: SINGLE_HEAD_SECTIONS, params: SINGLE_HEAD_PARAMS,
  // ctx: { size, curl, faceBias, faceDir }  ·  반환: THREE.Group (메시마다 userData.slot / tint)
  build(d, item, rng, curve, ctx){
    const size = ctx.size ?? 1, curlBoost = ctx.curl ?? 0, faceBias = ctx.faceBias ?? 0, faceDir = ctx.faceDir ?? FRONT;
    const g = new THREE.Group();
    const stem = fill(d.stem, sectionParams('stem'));
    if (stem.zigzag > 0) curve = zigzagCurve(curve, stem.zigzagSteps, stem.zigzag*0.012);   // 끝점은 그대로, 중간 마디만 좌우로 꺾음
    g.add(mesh(tube(curve, stem.radius, stem.sides), stem.material));

    const head = new THREE.Group();
    const center = fill(d.center, sectionParams('center'));
    if (center.shape === 'dome') head.add(mesh(dome(center.radius, center.height, center.bump), center.material));
    else if (center.shape === 'stamens') addStamens(head, center);
    else if (center.shape === 'spadix'){   // 수상 꽃차례(카라의 방망이): 곧거나 살짝 휜 굵은 막대 + 둥근 끝
      const sp = center.spadix, b = sp.bend*sp.height;
      head.add(mesh(tube(new THREE.CatmullRomCurve3([new V3(0,0,0), new V3(b*0.2, sp.height*0.5, 0), new V3(b*0.5, sp.height, 0)]), sp.radius, 6, 4, PART.center), center.material));
      const cap = mesh(bead(sp.radius, sp.radius, 6, 4), center.material); cap.position.set(b*0.5, sp.height, 0); head.add(cap);
    }

    const layers = (d.layers || []).map(l => fill(l, sectionParams('layers')));
    let ang = 0;
    if (layers.some(l => l.spiral === 'golden')) ang = rng()*6.28;   // 황금각 배열은 시작 각도를 한 번 뽑음
    layers.forEach(ly => {
      for (let i=0;i<ly.count;i++){
        const jt = ly.jitter;
        const tint = jit(rng, jt.color);
        const L = ly.length * jitL(rng, jt.length);
        const ws = ly.ruffle > 0 ? rng()*100 : 0;
        const curl = ly.curl + jit(rng, jt.curl);
        let a;
        if (ly.spiral === 'golden'){ ang += GOLDEN_ANGLE; a = ang; }
        else a = (i + ly.phase) / ly.count * Math.PI*2;
        a += jit(rng, jt.angle);
        const lift = ly.lift + jit(rng, jt.lift);
        const geo = ly.shape === 'toothed' ? toothedStrip({ L, W:ly.width, nL:ly.segments[0], teeth:ly.teeth, depth:ly.toothDepth, profile:ly.profile, curl, curlBoost, crease:ly.crease })
          : ly.shape === 'heart' ? heartSheet({ L, W:ly.width, nL:ly.segments[0], nW:Math.max(4, ly.segments[1]), notch:ly.notch, ruffle:ly.ruffle, curl, curlBoost })
          : ly.shape === 'crest' ? crestSheet({ L, W:ly.width, nL:ly.segments[0], waves:ly.waves, fold:ly.fold, profile:ly.profile, curl, curlBoost })
          : ly.shape === 'spathe' ? spathe({ L, W:ly.width, nL:ly.segments[0], nW:Math.max(4, ly.segments[1]), wrap:ly.wrap, profile:ly.profile, curl, curlBoost })
          : strip({ L, W:ly.width, nL:ly.segments[0], nW:ly.segments[1], profile:ly.profile, curl, curlBoost, crease:ly.crease, serrate:ly.serrate, wobble:ly.ruffle, ws });
        place(head, geo, ly.material, tint, a, lift, ly.offset, ly.y + (i%2)*ly.yAlt);
      }
    });

    const sp = fill(d.sepals, sectionParams('sepals'));
    for (let i=0;i<sp.count;i++){
      const geo = strip({ L:sp.length, W:sp.width, nL:3, profile:'pointed', curl:sp.curl, curlBoost, crease:0.2, part:PART.sepal });
      place(head, geo, sp.material, 0, i/sp.count*Math.PI*2, sp.lift, sp.offset, sp.y);
    }

    // 꽃머리를 줄기 끝에 올림: 얼굴을 faceBias만큼 앞(보는 사람 쪽)으로
    head.position.copy(curve.getPoint(1));
    head.quaternion.setFromUnitVectors(new V3(0,1,0), curve.getTangent(1).lerp(faceDir, faceBias).normalize());
    head.scale.setScalar(size);
    g.add(head);

    for (const raw of (d.leaves || [])){
      const lf = fill(raw, sectionParams('leaves'));
      for (let i=0;i<lf.count;i++){
        const t = lf.at[0] + rng()*(lf.at[1]-lf.at[0]), p = curve.getPoint(t), tan = curve.getTangent(t);
        const geo = strip({ L:lf.length*jitL(rng, lf.jitter.length), W:lf.width, nL:lf.segments, profile:lf.profile, serrate:lf.serrate, curl:lf.curl, curlBoost, crease:lf.crease, part:PART.leaf });
        attach(g, geo, lf.material, p, sideVec(tan, rng()*6.28).addScaledVector(tan, lf.tilt), tan, rng()*lf.twist);
      }
    }
    return g;
  },
});

// ============================================================
// 5-2. 템플릿: foliage (잎 소재형 — 축(줄기·가지) 위에 잎 규칙을 적용)
//   축: 주 줄기(꽃다발이 넘겨 주는 곡선, zigzag로 마디마다 꺾을 수 있음) + 가지 branches[] (깊이 1단계만)
//   잎 규칙 leaves[]: 구간 at 안에서 간격 spacing마다 마디를 만들고, 마디마다 배열(arrangement)대로 잎을 붙인다.
//
// [결정성 규칙 — 바꾸지 말 것] 무작위 값을 뽑는 순서
//   한 잎 규칙: (randomPhase면 시작 각도 1회) → 마디마다
//       sizeJitterPer='node'면 마디 크기 흔들림 1회 →
//       잎마다 [sizeJitterPer='leaf'면 크기 흔들림 → 부품의 무작위(원판: 중심 색, 조각마다 반지름·색) →
//               opposite가 아니고 jitter.angle>0이면 각도 흔들림 → twist>0이면 비틀림] →
//       opposite이고 jitter.angle>0이면 다음 마디로 넘어갈 때 회전 흔들림 1회(누적됨)
//   흔들림 값이 0이면 뽑지 않는다.
//   가지 하나: (붙는 위치 → 뻗는 방향 → 길이) → 그 가지의 잎 규칙들 → (곁가지 count>0이면: 곁가지마다 위치 → 방향 → 길이 → 그 잎 규칙). 주 줄기 잎 규칙들이 먼저, 가지는 그 다음.
//   새 무작위 값은 이 순서에 끼우지 말고 `seed ^ 상수`의 별도 난수열에서 뽑는다.
//   메시 추가 순서도 결과(꼭짓점 순서)에 포함된다: 줄기 → 주 줄기 잎 규칙들 → (가지 줄기 → 그 가지의 잎)들.
// ============================================================
const LEAF_PARAMS = [
  R('at.0','붙는 구간 시작',0,1,0.005,0.4,'위치'), R('at.1','붙는 구간 끝',0,1,0.005,1,'위치'), R('spacing','마디 간격',0.01,0.5,0.005,0.1,'위치'), R('count','마디 수(0이면 간격대로)',0,12,1,0,'위치'),
  { key:'arrangement', label:'배열', type:'choice', options:['alternate','opposite','spiral','whorl'], default:'alternate', group:'위치' },
  R('whorl','돌려나기: 마디당 개수',3,8,1,3,'위치'),
  R('spread','줄기에서 벌어짐(옆 성분)',0,3,0.01,1,'각도'), R('lean','줄기에서 벌어짐(줄기 방향 성분)',0,3,0.01,0.6,'각도'),
  R('angleBias','각도 치우침',-1,1,0.01,0,'각도'), R('twist','비틀림',0,1.5,0.01,0.3,'각도'), R('twistBias','비틀림 치우침',-1,1,0.01,0,'각도'),
  { key:'randomPhase', label:'시작 각도를 무작위로', type:'toggle', default:false, group:'각도' },
  { key:'shape', label:'잎 모양', type:'choice', options:'@parts', default:'blade', group:'크기와 모양' },
  R('size','크기(길이/반지름)',0.003,0.15,0.0005,0.04,'크기와 모양'), R('width','폭',0.001,0.08,0.0005,0.02,'크기와 모양'),
  R('scale.0','밑의 크기 배율',0.1,2,0.005,1,'크기와 모양'), R('scale.1','끝의 크기 배율',0.1,2,0.005,1,'크기와 모양'),
  R('curl','말림',-1,1,0.01,0,'크기와 모양'),
  { key:'profile', label:'폭 모양', type:'choice', options:['leafy','pointed'], default:'leafy', group:'일반 잎' },
  R('segments','세로 칸 수',2,12,1,5,'일반 잎'), R('crease','접힘',0,0.4,0.005,0.12,'일반 잎'), R('serrate','톱니',0,0.6,0.01,0,'일반 잎'),
  R('teeth','이빨 수',2,9,1,5,'끝 톱니 잎(toothed)'), R('toothDepth','이빨 깊이',0.05,0.5,0.01,0.2,'끝 톱니 잎(toothed)'), R('petals','꽃잎 수',3,8,1,5,'작은 꽃(floret)'),
  { key:'shape2', label:'섞어 쓸 두 번째 모양(봉오리 등)', type:'choice', options:'@parts+none', default:'none', group:'섞기' },
  R('shape2Ratio','두 번째 모양 비율',0,1,0.01,0,'섞기'), R('shape2Scale','두 번째 모양 크기 배율',0.2,2,0.01,0.7,'섞기'),
  { key:'flower', label:'달 종(shape=flower일 때)', type:'choice', options:'@species', default:'', group:'송이형 꽃(flower)' },
  R('flowerStem','꽃자루 길이',0.003,0.12,0.001,0.02,'송이형 꽃(flower)'), R('flowerSize','꽃 크기 배율',0.1,1.5,0.01,0.55,'송이형 꽃(flower)'),
  { key:'flowerColor', label:'색', type:'choice', options:['own','parent'], default:'own', group:'송이형 꽃(flower)' },
  R('budRatio','봉오리 비율(0이면 모두 핀 꽃)',0,1,0.01,0,'송이형 꽃(flower)'), R('budSize','봉오리 크기 배율',0.3,2,0.01,1,'송이형 꽃(flower)'),
  R('sides','둘레 조각 수',4,12,1,9,'둥근 잎'), R('cup','오목함',0,0.5,0.005,0.18,'둥근 잎'), R('rim.0','가장자리 최소',0.5,1.2,0.005,0.92,'둥근 잎'), R('rim.1','가장자리 최대',0.5,1.5,0.005,1.04,'둥근 잎'),
  R('jitter.size','크기 흔들림',0,0.5,0.005,0.1,'무작위'), R('jitter.angle','각도 흔들림',0,1,0.005,0,'무작위'),
  { key:'sizeJitterPer', label:'크기 흔들림 단위', type:'choice', options:['leaf','node'], default:'leaf', group:'무작위' },
  { key:'material', label:'재질 슬롯', type:'choice', options:SLOTS, default:'leaf' },
];
const BRANCH_PARAMS = [
  R('count','개수',0,8,1,2,'가지'), R('at.0','붙는 구간 시작',0.1,0.95,0.005,0.6,'가지'), R('at.1','붙는 구간 끝',0.1,0.95,0.005,0.75,'가지'),
  R('spread','벌어짐',0,3,0.01,0.7,'가지'), R('length.0','길이 최소',0.02,0.4,0.001,0.1,'가지'), R('length.1','길이 최대',0.02,0.4,0.001,0.16,'가지'),
  R('lift','위로 들림',-0.05,0.08,0.001,0.01,'가지'), R('flat','한 평면에 펼치기(고사리)',0,1,0.01,0,'가지'),
  R('radius','두께',0.0005,0.006,0.0001,0.0016,'가지'), R('sides','단면 각 수',3,6,1,3,'가지'), R('segs','길이 칸 수',1,10,1,4,'가지'),
  { key:'material', label:'가지 재질 슬롯', type:'choice', options:SLOTS, default:'stem', group:'가지' },
  { key:'leafMode', label:'가지의 잎', type:'choice', options:['own','inherit','none'], default:'own', group:'가지의 잎' },
  ...LEAF_PARAMS.map(p => ({ ...p, key:'leaf.' + p.key, group:'가지 잎 · ' + (p.group || '재질') })),
  // 곁가지(가지의 가지, 깊이 2단계까지): 개수 0이면 만들지 않는다
  R('sub.count','곁가지 수',0,10,1,0,'곁가지(2단계)'), R('sub.at.0','붙는 구간 시작',0.05,0.95,0.005,0.25,'곁가지(2단계)'), R('sub.at.1','붙는 구간 끝',0.05,0.98,0.005,0.9,'곁가지(2단계)'),
  R('sub.spread','벌어짐',0,3,0.01,1.2,'곁가지(2단계)'), R('sub.flat','한 평면에 펼치기',0,1,0.01,0,'곁가지(2단계)'), R('sub.length.0','길이 최소',0.01,0.3,0.001,0.04,'곁가지(2단계)'), R('sub.length.1','길이 최대',0.01,0.3,0.001,0.06,'곁가지(2단계)'),
  R('sub.lift','위로 들림',-0.05,0.08,0.001,0,'곁가지(2단계)'), R('sub.radius','두께',0.0003,0.004,0.0001,0.0009,'곁가지(2단계)'), R('sub.sides','단면 각 수',3,6,1,3,'곁가지(2단계)'), R('sub.segs','길이 칸 수',1,8,1,3,'곁가지(2단계)'),
  { key:'sub.leafMode', label:'곁가지의 잎', type:'choice', options:['own','none'], default:'own', group:'곁가지(2단계)' },
  ...LEAF_PARAMS.map(p => ({ ...p, key:'sub.leaf.' + p.key, group:'곁가지 잎 · ' + (p.group || '재질') })),
];
export const FOLIAGE_SECTIONS = [
  { key:'stem', label:'줄기', params:[
    R('length','길이',0.15,0.7,0.005,0.4), R('radius','두께',0.001,0.012,0.0001,0.0035), R('sides','단면 각 수',3,8,1,4), R('segs','길이 칸 수',2,16,1,10), R('bend','휘어짐',-1,1,0.01,0.08),
    R('zigzag','지그재그',0,1,0.01,0), R('zigzagSteps','꺾이는 마디 수',2,14,1,6),
    R('droop','처짐(0이면 없음, 덩굴·아마란서스)',0,1.5,0.01,0), R('droopStart','처지기 시작하는 위치',0.1,0.9,0.01,0.5),
    { key:'material', label:'재질 슬롯', type:'choice', options:SLOTS, default:'stem' } ] },
  { key:'leaves', label:'잎 규칙', multi:true, title:(it, i) => `${i + 1}번째 · ${it.shape || 'blade'} · ${it.arrangement || 'alternate'}`, params:LEAF_PARAMS },
  { key:'branches', label:'가지', multi:true, title:(it, i) => `${i + 1}번째 · ${it.count ?? '?'}개`, params:BRANCH_PARAMS },
];
export const FOLIAGE_PARAMS = FOLIAGE_SECTIONS.flatMap(s => s.params.map(p => ({ ...p, section:s.key })));
const fsec = key => FOLIAGE_SECTIONS.find(s => s.key === key).params;

// 줄기 처짐: droopStart 위로는 곧게, 그 뒤로는 옆으로 휘면서 아래로 늘어진다. 줄기 길이 안에서 끝점이 바뀌며 무작위 없음.
// 처지는 쪽은 줄기가 원래 기울어진 쪽(수평 방향)이고, 거의 수직이면 +x.
function droopCurve(curve, amount, start){
  const n = 14, len = curve.getLength(), p0 = curve.getPoint(0), p1 = curve.getPoint(1);
  let h = new V3(p1.x - p0.x, 0, p1.z - p0.z); if (h.lengthSq() < 1e-6) h = new V3(1, 0, 0); h.normalize();
  const pts = [];
  for (let k=0;k<=n;k++){
    const t = k/n, p = curve.getPoint(t), u = Math.max(0, (t - start)/Math.max(1e-3, 1 - start));
    pts.push(p.addScaledVector(h, amount*len*0.3*u*u).add(new V3(0, -amount*len*0.8*u*u, 0)));
  }
  return new THREE.CatmullRomCurve3(pts);
}
function zigzagCurve(curve, n, amp){
  const pts = [];
  for (let k=0;k<=n;k++){
    const t = k/n, p = curve.getPoint(t);
    if (k > 0 && k < n) p.addScaledVector(sideVec(curve.getTangent(t), 0), (k%2 ? 1 : -1)*amp);
    pts.push(p);
  }
  return new THREE.CatmullRomCurve3(pts);
}

// 송이형 꽃 달기: 다른 종(한 송이형)을 짧은 꽃자루째 만들어 p에 붙이고, 꽃 얼굴(+y)이 dir 쪽을 보게 한다.
// 난수는 주 난수열이 아니라 (item.seed ^ 상수 + 순번)의 별도 열에서 뽑아서 다른 규칙의 난수 순서에 영향이 없다.
const SPECIES = new Map(); let _subSeed = 0, _subItem = null;
export const registerSpecies = d => d && d.id && SPECIES.set(d.id, d);
function attachFlower(g, r, p, dir, size, curlBoost){
  const sd = SPECIES.get(r.flower), tpl = getTemplate('single-head');
  if (!sd || sd.template !== 'single-head'){ if (r.flower && !warnedFlower.has(r.flower)){ warnedFlower.add(r.flower); console.warn(`달 종 '${r.flower}'을 찾을 수 없어 건너뜁니다(한 송이형 종만 달 수 있어요).`); } return; }
  const seed = (_subSeed = (_subSeed + 1) | 0), L = Math.max(0.003, r.flowerStem);
  const rngS = mulberry32(seed), it = r.flowerColor === 'parent' && _subItem ? { ..._subItem, species:sd.id, seed } : { species:sd.id, seed, ...rollColor(sd, seed) };
  const curve = new THREE.CatmullRomCurve3([new V3(0,0,0), new V3(0,L/2,0), new V3(0,L,0)]);
  // 봉오리: 비율 budRatio만큼은 핀 꽃 대신 닫힌 봉오리(꽃잎색 타원체 + 받침). 뽑기는 별도 난수열(seed ^ 0xb0d)이라 다른 값에 영향 없음
  if (r.budRatio > 0 && mulberry32(seed ^ 0xb0d)() < r.budRatio){
    const lay = (sd.layers || []).reduce((m, l) => Math.max(m, l.length || 0), 0) || 0.05, a = lay*0.7*r.flowerSize*size*r.budSize, bw = a*0.75;
    const sub = new THREE.Group(), sl = (sd.layers && sd.layers[0] && sd.layers[0].material) || 'petal';
    const stalk = mesh(tube(curve, Math.max(0.0008, (sd.stem?.radius ?? 0.004)*0.4), 4), sd.stem?.material || 'stem'); sub.add(stalk);
    const bg = bead(a, bw, 7, 4, PART.petal); bg.rotateZ(Math.PI/2); bg.translate(0, L + a*0.8, 0); sub.add(mesh(bg, sl));
    const cg = bead(a*0.28, bw*0.8, 6, 3, PART.sepal); cg.rotateZ(Math.PI/2); cg.translate(0, L + a*0.12, 0); sub.add(mesh(cg, sd.sepals?.material || 'sepal'));
    sub.traverse(o => { if (o.isMesh){ o.userData.design = sd; o.userData.item = it; } });
    sub.quaternion.setFromUnitVectors(new V3(0,1,0), dir.clone().normalize()); sub.position.copy(p); g.add(sub); return;
  }
  const sub = tpl.build({ ...sd, leaves:[] }, it, rngS, curve, { size:r.flowerSize*size, curl:curlBoost, faceBias:0 });
  sub.traverse(o => { if (o.isMesh){ o.userData.design = sd; o.userData.item = it; } });
  sub.quaternion.setFromUnitVectors(new V3(0,1,0), dir.clone().normalize()); sub.position.copy(p); g.add(sub);
}
const warnedFlower = new Set();
function leafRule(g, curve, r, rng, size, curlBoost){
  const part = getPart(r.shape) || getPart('blade'), ctx = { curl:curlBoost };
  const per = r.arrangement === 'opposite' ? 2 : r.arrangement === 'whorl' ? Math.max(1, r.whorl|0) : 1;
  const [t0, t1] = r.at, sp = Math.max(0.005, r.spacing), js = r.jitter.size, ja = r.jitter.angle;
  let ang = r.randomPhase ? rng()*6.28 : 0;
  const fixedN = r.count|0;   // count>0이면 구간 [t0,t1]에 마디를 그 수만큼 고르게 놓는다 (1이면 t1 한 곳 = 가지 끝 잎 한두 장)
  for (let k=0; k<(fixedN > 0 ? fixedN : 400); k++){
    const t = fixedN > 0 ? (fixedN === 1 ? t1 : t0 + k*(t1 - t0)/(fixedN - 1)) : t0 + k*sp; if (fixedN === 0 && t > t1 + 1e-4) break;
    const tt = Math.min(t, 1), p = curve.getPoint(tt), tan = curve.getTangent(tt);
    const f = t1 > t0 ? (t - t0)/(t1 - t0) : 0, sc = r.scale[0] + (r.scale[1] - r.scale[0])*f;
    const nodeJ = r.sizeJitterPer === 'node' ? jitL(rng, js) : 1;
    for (let j=0;j<per;j++){
      const s = size*sc*(r.sizeJitterPer === 'node' ? nodeJ : jitL(rng, js));
      const useB = r.shape2 !== 'none' && r.shape2Ratio > 0 && !!getPart(r.shape2) && hashNoise(k*1.7 + j*0.31, t*13.1, r.size*977 + r.shape2Ratio*31) < r.shape2Ratio;   // 무작위 대신 위치 해시: 난수 순서에 영향 없음
      const pt = useB ? getPart(r.shape2) : part, sc2 = useB ? r.shape2Scale : 1;
      const isFlower = pt.id === 'flower';
      const geo = isFlower ? null : pt.build(r, r.size*s*sc2, r.width*size*sc2, rng, ctx);
      let a;
      if (r.arrangement === 'opposite') a = ang + j*Math.PI;
      else {
        if (r.arrangement === 'spiral') { ang += GOLDEN_ANGLE; a = ang; }
        else if (r.arrangement === 'whorl') a = j/per*Math.PI*2 + k*Math.PI/per;
        else a = k*Math.PI;
        a += r.angleBias + jit(rng, ja);
      }
      const dir = sideVec(tan, a).multiplyScalar(r.spread).addScaledVector(tan, r.lean);
      const tw = r.twistBias + jit(rng, r.twist);
      if (isFlower) attachFlower(g, r, p, dir, size*sc*sc2, curlBoost); else attach(g, geo, r.material, p, dir, tan, tw);
    }
    if (r.arrangement === 'opposite') ang += Math.PI/2 + jit(rng, ja);
  }
}

registerTemplate('foliage', {
  label: '줄기·가지·잎형 (소재, 델피늄 등 작은 꽃이 줄지은 꽃)', sections: FOLIAGE_SECTIONS, params: FOLIAGE_PARAMS, budget: 1500,   // budget: 한 줄기 삼각형 목표(편집기가 넘으면 표시)
  build(d, item, rng, curve, ctx){
    const size = ctx.size ?? 1, curlBoost = ctx.curl ?? 0;
    _subSeed = (item.seed ^ 0x51ed27) | 0; _subItem = item;   // 송이형 꽃(attachFlower)용 별도 난수열
    const g = new THREE.Group();
    const stem = fill(d.stem, fsec('stem'));
    let axis = stem.zigzag > 0 ? zigzagCurve(curve, stem.zigzagSteps, stem.zigzag*0.012) : curve;
    if (stem.droop > 0) axis = droopCurve(axis, stem.droop, stem.droopStart);
    g.add(mesh(tube(axis, stem.radius, stem.sides, stem.segs), stem.material));
    const rules = (d.leaves || []).map(l => fill(l, fsec('leaves')));
    for (const r of rules) leafRule(g, axis, r, rng, size, curlBoost);
    for (const raw of (d.branches || [])){
      const b = fill(raw, fsec('branches'));
      for (let i=0;i<b.count;i++){
        const t = b.at[0] + rng()*(b.at[1] - b.at[0]), p0 = axis.getPoint(t), tan = axis.getTangent(t);
        const ra = rng()*6.28, dir = sideVec(tan, b.flat > 0 ? (i%2 ? 0 : Math.PI) + (ra - Math.PI)*(1 - b.flat) : ra).multiplyScalar(b.spread).add(tan).normalize();   // flat>0이면 좌우 번갈아 한 평면 (난수는 항상 한 번 뽑음)
        const len = b.length[0] + rng()*(b.length[1] - b.length[0]);
        const bc = new THREE.CatmullRomCurve3([p0, p0.clone().addScaledVector(dir, len*0.5).add(new V3(0, b.lift, 0)), p0.clone().addScaledVector(dir, len)]);
        g.add(mesh(tube(bc, b.radius, b.sides, b.segs), b.material));
        const brules = b.leafMode === 'inherit' ? rules : b.leafMode === 'own' ? [fill(b.leaf, fsec('leaves'))] : [];
        for (const r of brules) leafRule(g, bc, r, rng, size, curlBoost);
        const sb = b.sub;   // 곁가지: 가지 위에서 다시 한 번만 갈라진다 (깊이 2단계가 끝)
        if (sb && sb.count > 0) for (let k=0;k<sb.count;k++){
          const t2 = sb.at[0] + rng()*(sb.at[1] - sb.at[0]), q0 = bc.getPoint(t2), tn = bc.getTangent(t2), ra2 = rng()*6.28;
          const d2 = sideVec(tn, sb.flat > 0 ? (k%2 ? 0 : Math.PI) + (ra2 - Math.PI)*(1 - sb.flat) : ra2).multiplyScalar(sb.spread).add(tn).normalize();
          const l2 = sb.length[0] + rng()*(sb.length[1] - sb.length[0]);
          const sc = new THREE.CatmullRomCurve3([q0, q0.clone().addScaledVector(d2, l2*0.5).add(new V3(0, sb.lift, 0)), q0.clone().addScaledVector(d2, l2)]);
          g.add(mesh(tube(sc, sb.radius, sb.sides, sb.segs), b.material));
          if (sb.leafMode !== 'none') leafRule(g, sc, fill(sb.leaf, fsec('leaves')), rng, size, curlBoost);
        }
      }
    }
    return g;
  },
});

// ============================================================
// 6. 재질 (②단계: 모양이 남긴 속성만 읽어서 꼭짓점 색을 정한다)
//    make(def, cc, tint) → shade({ along, across, noise, uv, part }) → THREE.Color
// ============================================================
registerMaterial('vertex-solid', {
  label:'단색', params:[ { key:'color', label:'색', type:'color', default:[100,0.4,0.3] } ],
  make(def, cc, tint){ const c = resolveColor(def.color, cc, tint); return () => c; },
});
registerMaterial('vertex-gradient', {
  label:'그라데이션', params:[
    { key:'axis', label:'기준', type:'choice', options:['along','across','noise'], default:'along' },
    { key:'space', label:'섞는 방식', type:'choice', options:['rgb','hsl'], default:'rgb' },
    { key:'acrossDarken', label:'가장자리 어둡게', type:'range', min:0, max:0.4, step:0.005, default:0 },
    { key:'noiseL', label:'점마다 밝기 흔들림', type:'range', min:0, max:0.2, step:0.005, default:0 },
    { key:'stops', label:'색 지점', type:'stops', default:[ { at:0, color:{ l:-0.1 } }, { at:1, color:{} } ] } ],
  make(def, cc, tint){
    const stopsAt = lj => (def.stops || []).map(s => ({ at:s.at, c:resolveColor(s.color, cc, lj) })).sort((a,b) => a.at - b.at);
    let stops = stopsAt(tint);
    const axis = def.axis || 'along', dk = def.acrossDarken || 0, out = new THREE.Color(), hsl = def.space === 'hsl', nl = def.noiseL || 0;
    if (hsl) for (const s of stops) s.h = s.c.getHSL({});
    const h0 = {}, h1 = {};
    return a => {
      if (nl){ stops = stopsAt(tint + (a.noise - 0.5)*nl); if (hsl) for (const s of stops) s.h = s.c.getHSL({}); }   // noise 속성(0~1)으로 점마다 밝기를 흔든다
      const x = a[axis];
      if (x <= stops[0].at) out.copy(stops[0].c);
      else if (x >= stops[stops.length-1].at) out.copy(stops[stops.length-1].c);
      else {
        let k = 1; while (stops[k].at < x) k++; const s0 = stops[k-1], s1 = stops[k], w = (x - s0.at)/(s1.at - s0.at || 1);
        if (hsl){ out.setHSL(s0.h.h + (s1.h.h - s0.h.h)*w, s0.h.s + (s1.h.s - s0.h.s)*w, s0.h.l + (s1.h.l - s0.h.l)*w); }
        else out.lerpColors(s0.c, s1.c, w);
      }
      if (dk) out.multiplyScalar(1 - dk*a.across);
      return out;
    };
  },
});

// ------------------------------------------------------------
// 공유 재질 라이브러리(마스터 재질): 여러 꽃이 함께 쓰는 재질. materials/*.json 한 파일 = 마스터 하나.
//   마스터: { id, name, kind, ...그 재질의 값 }
//   슬롯에서 쓰기: "stem": { "ref": "stem-green", "override": { "color": [100, 0.4, 0.33] } }   (override에는 바꿀 값만)
//   ref를 못 찾으면 경고하고 회색으로 칠한다. 마스터를 고치면 그것을 쓰는 모든 꽃이 바뀐다.
//   → 이미 보낸 선물이 달라지지 않도록, 공유용 코드에는 inlineMaterials()로 값을 펼쳐서 담는다.
// ------------------------------------------------------------
const MASTERS = new Map(), warnedRef = new Set();
export const registerMaster = (id, def) => (MASTERS.set(id, { ...structuredCloneSafe(def), id }), MASTERS.get(id));
export const unregisterMaster = id => MASTERS.delete(id);
export const getMaster = id => MASTERS.get(id);
export const listMasters = () => [...MASTERS.values()];
export const clearMasters = () => MASTERS.clear();
const FALLBACK_MAT = { kind:'vertex-solid', color:[0,0,0.5] };
export function resolveMaterialDef(def){
  if (!def || !def.ref) return def || FALLBACK_MAT;
  const m = MASTERS.get(def.ref);
  if (!m){ if (!warnedRef.has(def.ref)){ warnedRef.add(def.ref); console.warn(`공유 재질 '${def.ref}'를 찾을 수 없어 회색으로 칠합니다.`); } return FALLBACK_MAT; }
  const { id, name, ...body } = m;
  return deepMerge(body, def.override || {});
}
// 설계의 모든 재질 슬롯에서 ref를 값으로 풀어 낸 복사본 (공유 코드용)
export function inlineMaterials(design){
  const d = structuredCloneSafe(design);
  for (const k of Object.keys(d.materials || {})) if (d.materials[k]?.ref) d.materials[k] = structuredCloneSafe(resolveMaterialDef(d.materials[k]));
  return d;
}
// materials/index.json 의 목록을 읽어 등록한다 (없으면 조용히 건너뜀). 돌려주는 값: 불러온 마스터 id 목록
export async function loadMasters(baseUrl = './materials/'){
  let list; try { const r = await fetch(baseUrl + 'index.json'); if (!r.ok) return []; list = await r.json(); } catch (e) { return []; }
  const files = await Promise.all(list.map(async f => (await fetch(baseUrl + f)).json()));
  for (const j of files) registerMaster(j.id, j);
  return files.map(j => j.id);
}

// 종 설계의 materials 슬롯에 따라 각 메시 geometry에 color 속성을 쓴다
function paintGroup(group, design, item){
  const cc = { hue:item.hue, sat:design.color?.saturation ?? 0.7, light:item.lightness/100 };
  const cache = new Map(), a = { along:0, across:0, noise:0, uv:0, part:0 };
  group.traverse(o => {
    if (!o.isMesh) return;
    const dz = o.userData.design || design, iz = o.userData.item || item;   // 달아 둔 송이형 꽃은 그 종의 재질·색을 쓴다
    const ccz = iz === item ? cc : { hue:iz.hue, sat:dz.color?.saturation ?? 0.7, light:iz.lightness/100 };
    const def = resolveMaterialDef(dz.materials?.[o.userData.slot]);
    const kind = getMaterial(def.kind) || getMaterial('vertex-solid');
    const key = dz.id + '|' + iz.seed + '|' + o.userData.slot + '|' + o.userData.tint;
    let shade = cache.get(key); if (!shade){ shade = kind.make(def, ccz, o.userData.tint || 0); cache.set(key, shade); }
    const g = o.geometry, n = g.attributes.position.count, col = new Float32Array(n*3);
    const al = g.attributes.along, ac = g.attributes.across, no = g.attributes.noise, pa = g.attributes.part;
    for (let i=0;i<n;i++){
      a.along = al.getX(i); a.across = ac.getX(i); a.noise = no.getX(i); a.part = pa.getX(i);
      const c = shade(a); col[i*3] = c.r; col[i*3+1] = c.g; col[i*3+2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  });
}

// ============================================================
// 7. 합치기 (③단계): 재질 슬롯별로 합친다. 지금은 모든 슬롯이 꼭짓점 색 재질이라 한 송이 = 메시 하나.
//    keep: 합친 뒤에도 남길 속성 이름들 (uv·along·across·part·noise). 기본은 성능 기준선과 같은 position+color만.
// ============================================================
export function bake(group, material, keep = []){
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), geos = [], keepSet = new Set(['position', 'color', ...keep]);
  group.traverse(o => {
    if (!o.isMesh) return;
    let g = o.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    for (const k of Object.keys(g.attributes)) if (!keepSet.has(k)) g.deleteAttribute(k);
    if (g.index) g = g.toNonIndexed();
    geos.push(g); o.geometry.dispose();
  });
  const merged = mergeGeometries(geos); geos.forEach(g => g.dispose());
  const m = new THREE.Mesh(merged, material); m.castShadow = true; return m;
}

let _flowerMat = null;
export function flowerMaterial(){
  return _flowerMat || (_flowerMat = snappable(new THREE.MeshStandardMaterial({ vertexColors:true, flatShading:true, side:THREE.DoubleSide, roughness:0.85 })));
}

// 종 설계 + 송이 데이터 → 메시 하나.  item: { species, hue, lightness, seed }
// opts: { curve, size, curl, faceBias, faceDir(얼굴이 향하려는 방향), rng(미리 일부 소비한 난수열), keep }
// 송이 데이터 { species, hue, lightness, seed, v? } 의 v는 "이 꽃이 만들어질 때의 종 설계 버전". 없으면 1.
// (옛 버전 종 파일을 보관하는 구조는 종의 모양이 처음 바뀌는 수정이 생길 때 만든다. 지금은 읽기 규칙만 있다.)
export const itemVersion = item => item.v ?? 1;
const warnedVersion = new Set();

export function createFlower(design, item, opts = {}){
  const dv = design.version ?? 1;
  if (itemVersion(item) !== dv){
    const k = design.id + ':' + itemVersion(item) + ':' + dv;
    if (!warnedVersion.has(k)){ warnedVersion.add(k); console.warn(`'${design.id}' 종 설계 버전(${dv})이 송이의 버전(${itemVersion(item)})과 달라요. 보관된 옛 버전이 아직 없어서 현재 설계로 만듭니다.`); }
  }
  const tpl = getTemplate(design.template);
  if (!tpl) throw new Error('등록되지 않은 템플릿: ' + design.template);
  const rng = opts.rng || mulberry32(item.seed);
  const curve = opts.curve || defaultStemCurve(design.stem || {});
  const group = tpl.build(design, item, rng, curve, { size:opts.size, curl:opts.curl, faceBias:opts.faceBias, faceDir:opts.faceDir });
  paintGroup(group, design, item);
  return bake(group, opts.material || flowerMaterial(), opts.keep);
}

// 꽃머리의 가로 반지름: 줄기 끝에서 stemLength - 0.06 보다 높은 꼭짓점들의 줄기축에서 가장 먼 거리.
// 곧은 줄기(x=0, z=0)로 만든 꽃의 geometry를 받는다. 꽃다발의 '겹침 피하기'가 쓴다.
export function measureHeadRadius(geometry, stemLength){
  const p = geometry.attributes.position; let r = 0.01;
  for (let i=0;i<p.count;i++) if (p.getY(i) > stemLength - 0.06) r = Math.max(r, Math.hypot(p.getX(i), p.getZ(i)));
  return r;
}

// ============================================================
// 8. 종 설계 불러오기 (extends 처리, 색 뽑기)
// ============================================================
export function resolveSpecies(raw, all){
  if (!raw.extends) return structuredCloneSafe(raw);
  const base = all[raw.extends];
  if (!base) throw new Error(`extends 대상이 없음: ${raw.extends} (${raw.id})`);
  const { extends: _, ...rest } = raw;
  return deepMerge(resolveSpecies(base, all), rest);
}
// species/index.json 의 목록을 읽어 { id: 설계 } 로 돌려준다 (base는 이 파일이 있는 폴더 기준 URL)
export async function loadSpecies(baseUrl = './species/'){
  const list = await (await fetch(baseUrl + 'index.json')).json();
  const files = await Promise.all(list.map(async f => (await fetch(baseUrl + f)).json()));   // index.json의 순서를 지킨다
  const raws = {}; for (const j of files) raws[j.id] = j;
  const out = {};
  for (const j of files) out[j.id] = resolveSpecies(j, raws);
  for (const id in out) registerSpecies(out[id]);
  return out;
}
// 옛 이름(type: 'rose')도 찾을 수 있게
export function findSpecies(lib, id){
  if (lib[id]) return lib[id];
  for (const k in lib) if (lib[k].aliases?.includes(id)) return lib[k];
  return null;
}
// 새 송이의 색을 뽑는다. 난수는 (시드 ^ 0x9e37) 별도 열에서, 색 범위가 넓을 때만 뽑는다.
export function rollColor(design, seed){
  const rng = mulberry32(seed ^ 0x9e37), c = design.color || {};
  if (c.choices){ const [h, l] = c.choices[Math.floor(rng()*c.choices.length)]; return { hue:Math.round(h), lightness:Math.round(l) }; }
  const [h0, h1] = c.hue || [0, 0], [l0, l1] = c.lightness || [0.5, 0.5];
  const hue = h1 > h0 ? h0 + rng()*(h1-h0) : h0, lit = l1 > l0 ? l0 + rng()*(l1-l0) : l0;
  return { hue:Math.round(hue), lightness:Math.round(lit <= 1 ? lit*100 : lit) };
}
export function newItem(design, seed){ return { species:design.id, ...rollColor(design, seed), seed }; }

// ============================================================
// 9. 정점 효과 / 화면 효과 — PS1
// ============================================================
export const PS1 = { uSnap:{ value:1 }, uRes:{ value:new THREE.Vector2(320,240) } };

registerVertexEffect('ps1-snap', {
  label:'PS1 꼭짓점 스냅', params:[], uniforms: PS1,
  header: 'uniform float uSnap;\nuniform vec2 uRes;\n',
  inject: `if (uSnap > 0.5) { vec4 sp = gl_Position; sp.xyz /= sp.w;
        sp.xy = floor(sp.xy * uRes * 0.5 + 0.5) / (uRes * 0.5); sp.xyz *= sp.w; gl_Position = sp; }`,
});

// 어떤 재질이든 등록된 정점 효과를 #include <project_vertex> 뒤에 끼워 넣는다
export function snappable(mat){
  mat.onBeforeCompile = sh => {
    let header = '', body = '';
    for (const fx of VERTEX_FX.values()){ Object.assign(sh.uniforms, fx.uniforms || {}); header += fx.header || ''; body += fx.inject || ''; }
    sh.vertexShader = header + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + body);
  };
  return mat;
}

registerPostEffect('ps1-dither', {
  label:'PS1 저해상도 · 4×4 디더', params:[
    { key:'height', label:'해상도(세로)', type:'range', min:120, max:480, step:10, default:350 },
    { key:'levels', label:'색 단계', type:'range', min:8, max:64, step:1, default:32 } ],
  pass(texture){
    return new THREE.ShaderMaterial({
      uniforms:{ tDiffuse:{ value:texture }, uSize:{ value:new THREE.Vector2(320,240) }, uLevels:{ value:32 } },
      vertexShader:`varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
      fragmentShader:`uniform sampler2D tDiffuse; uniform vec2 uSize; uniform float uLevels; varying vec2 vUv;
        float bayer(vec2 p){ int x=int(mod(p.x,4.0)), y=int(mod(p.y,4.0)); int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return float(m[x+y*4])/16.0-0.5; }
        void main(){ gl_FragColor=vec4(texture2D(tDiffuse,vUv).rgb,1.0);
          #include <colorspace_fragment>
          float d=bayer(floor(vUv*uSize))/uLevels; gl_FragColor.rgb=floor((gl_FragColor.rgb+d)*uLevels+0.5)/uLevels; }`,
      depthTest:false, depthWrite:false });
  },
});

// 저해상도로 그린 뒤 화면 효과를 입혀 캔버스에 올리는 도우미
export class PS1Renderer {
  constructor(renderer, { on = true, height = 350 } = {}){
    this.renderer = renderer; this.on = on; this.height = height; this.calls = 0;
    this.rt = new THREE.WebGLRenderTarget(320, 240, { minFilter:THREE.NearestFilter, magFilter:THREE.NearestFilter });
    this.postScene = new THREE.Scene(); this.postCam = new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    this.mat = POST_FX.get('ps1-dither').pass(this.rt.texture);
    this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2), this.mat));
    PS1.uSnap.value = on ? 1 : 0;
  }
  setOn(v){ this.on = v; PS1.uSnap.value = v ? 1 : 0; }
  resize(aspect, height = this.height){
    this.height = height;
    const h = height, w = Math.max(16, Math.round(h*aspect));
    this.rt.setSize(w, h); this.mat.uniforms.uSize.value.set(w, h); PS1.uRes.value.set(w, h);
  }
  render(scene, camera){
    const r = this.renderer;
    if (this.on){ r.setRenderTarget(this.rt); r.render(scene, camera); this.calls = r.info.render.calls; r.setRenderTarget(null); r.render(this.postScene, this.postCam); }
    else { r.render(scene, camera); this.calls = r.info.render.calls; }
  }
}
