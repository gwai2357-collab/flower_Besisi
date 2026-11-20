// legacy-species.js — 범위 밖 3종(델피늄 가지형·꽃대형, 아스클레피아스)의 기존 코드 (임시 보관). 유칼립투스·보리사초는 species/ 의 foliage JSON으로 옮겼다.
// current/bouquet.html 의 해당 부분을 그대로 잘라 온 것이다. 나중에 꽃대형·가지형·산형 템플릿이 생기면 JSON으로 옮기고 이 파일은 지운다.
import * as THREE from 'three';
import { HSL, hashNoise, flowerMaterial } from './flower-core.js';
const V3 = THREE.Vector3;
const MAT = flowerMaterial();
const GA = Math.PI * (3 - Math.sqrt(5));
function paint(geo, colorFn){
  const p = geo.attributes.position, arr = new Float32Array(p.count*3), v = new V3();
  for (let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i); const c=colorFn(v); arr[i*3]=c.r; arr[i*3+1]=c.g; arr[i*3+2]=c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(arr,3)); return geo;
}

// ---------- 형태 부품 ----------
function strip({ L, W, nL, profile, curl=0, crease=0.12, serrate=0, wobble=0, ws=0, colorAt }){
  const nW=2, pos=[], col=[], idx=[];
  for (let i=0;i<=nL;i++){
    const t=i/nL; let w=W*profile(t);
    if (serrate && i>0 && i<nL && i%2===1) w *= (1-serrate);
    const yC = (curl + CURL*0.9)*L*t*t;
    for (let j=0;j<=nW;j++){
      const u=j/nW*2-1;
      let y = yC + Math.abs(u)*w*crease;
      if (wobble) y += (hashNoise(i*1.7+ws, j*2.3, ws*0.37)-0.5) * wobble * t*t;
      pos.push(t*L, y, u*w*0.5);
      const c=colorAt(t,u); col.push(c.r,c.g,c.b);
    }
  }
  for (let i=0;i<nL;i++) for (let j=0;j<nW;j++){ const a=i*(nW+1)+j, b=a+1, c=a+nW+1, d=c+1; idx.push(a,c,b, b,c,d); }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col,3));
  g.setIndex(idx); return g;
}
const roundTip = (base,c) => t => t<c ? base+(1-base)*Math.sin(t/c*Math.PI/2) : Math.sqrt(Math.max(0, 1-((t-c)/(1-c))**2));
const pointed  = t => Math.pow(1-t, 0.8) * (t<0.15 ? 0.55+3*t : 1);
const leafy    = t => Math.max(0.12, Math.sin(Math.PI*Math.pow(t,0.75)));

function mesh(geo){ return new THREE.Mesh(geo, MAT); }
function tube(curve, radius, radial, colorFn, segs=10){
  return mesh(paint(new THREE.TubeGeometry(curve, segs, radius, radial, false), colorFn));
}
function dome(r, sy, colorFn, bump){
  const g = new THREE.SphereGeometry(r, 10, 5, 0, Math.PI*2, 0, Math.PI/2);
  const p=g.attributes.position, v=new V3();
  for (let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i); const n=hashNoise(v.x,v.y,v.z); v.multiplyScalar(1+(n-0.5)*bump); v.y*=sy; p.setXYZ(i,v.x,v.y,v.z); }
  return mesh(paint(g, v => colorFn(hashNoise(v.x*3,v.y*3,v.z*3))));
}
// 피벗(y 회전) + 들림(z 회전)
function place(parent, geo, angle, lift, offset=0, y=0){
  const pv=new THREE.Group(); pv.rotation.y=angle; pv.position.y=y;
  const m=mesh(geo); m.rotation.z=lift; m.position.x=offset; pv.add(m); parent.add(pv); return pv;
}
// 줄기 위 한 점에 부품을 붙이기: 부품의 +x가 dir을 향하고, 부품 평면이 줄기 방향을 품도록
function attach(parent, geo, pos, dir, tan, twist=0){
  const x = dir.clone().normalize();
  let z = tan.clone().addScaledVector(x, -x.dot(tan));
  if (z.lengthSq() < 1e-6) z = new V3(0,0,1); z.normalize();
  const y = new V3().crossVectors(z, x);
  const m = mesh(geo);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
  m.quaternion.copy(q); m.rotateX(twist); m.position.copy(pos); parent.add(m); return m;
}
function sideVec(tan, angle){
  const ref = Math.abs(tan.y) < 0.9 ? new V3(0,1,0) : new V3(1,0,0);
  const a = new V3().crossVectors(tan, ref).normalize(), b = new V3().crossVectors(tan, a).normalize();
  return a.multiplyScalar(Math.cos(angle)).addScaledVector(b, Math.sin(angle));
}
let FACE_BIAS = 0; const FRONT = new V3(0,0.3,1).normalize(); let FACE_DIR = FRONT;
let SIZE = 1, CURL = 0;   // 송이별 크기 배율, 다발 전체의 말림 정도
function headAt(parent, curve, head){
  head.position.copy(curve.getPoint(1));
  head.quaternion.setFromUnitVectors(new V3(0,1,0), curve.getTangent(1).lerp(FACE_DIR, FACE_BIAS).normalize());
  head.scale.setScalar(SIZE);
  parent.add(head);
}
const greenStem = v => HSL(100, 0.4, 0.3);
function stemLeaves(g, curve, rng, n, L, W){
  for (let i=0;i<n;i++){
    const t = 0.5 + rng()*0.25, p = curve.getPoint(t), tan = curve.getTangent(t);
    const geo = strip({ L:L*(0.85+rng()*0.3), W, nL:5, profile:pointed, curl:-0.35, crease:0.2, colorAt:t2 => HSL(102,0.42,0.28+t2*0.08) });
    attach(g, geo, p, sideVec(tan, rng()*6.28).addScaledVector(tan, 0.9), tan, rng()*0.6);
  }
}

// ---------- 델피늄 공용 부품 ----------
// 꽃 한 송이(작은 꽃): 꽃받침 5장 + 가운데 무늬 + 뒤쪽 꿀주머니(spur). 머리의 +y가 dir을 향함
function floret(g, pos, dir, s, it, rng, sat){
  s *= SIZE;
  const head = new THREE.Group(), L0 = it.lightness/100;
  const base = HSL(it.hue, sat, L0 + (rng()-.5)*0.06), tint = HSL(it.hue+42, sat*0.8, L0+0.03), eye = HSL(it.hue+10, 0.3, 0.88);
  for (let i=0;i<5;i++){
    const geo = strip({ L:0.022*s*(0.9+rng()*0.2), W:0.018*s, nL:3, profile:roundTip(0.35,0.55), curl:-0.1, crease:0.1,
      colorAt:(t,u) => base.clone().lerp(tint, Math.max(0,t-0.5)*1.1).lerp(eye, Math.max(0,(0.2-t)/0.2)*0.5) });
    place(head, geo, i/5*Math.PI*2 + (rng()-.5)*0.3, 0.12 + (rng()-.5)*0.2, 0.002*s);
  }
  const dark = rng() < 0.5;
  const c = mesh(paint(new THREE.IcosahedronGeometry(0.0035*s, 0), () => HSL(it.hue+20, 0.25, dark ? 0.22 : 0.86)));
  c.position.y = 0.002*s; head.add(c);
  const spur = mesh(paint(new THREE.ConeGeometry(0.0038*s, 0.016*s, 4, 1), () => base));
  spur.rotation.x = Math.PI; spur.position.y = -0.008*s; head.add(spur);
  head.position.copy(pos); head.quaternion.setFromUnitVectors(new V3(0,1,0), dir.clone().normalize()); g.add(head);
}
// 봉오리: 길쭉한 연두색 알, 가끔 끝이 파랗게 물듦
function bud(g, pos, dir, s, rng, blueTip, it){
  s *= SIZE;
  const geo = new THREE.SphereGeometry(0.0055*s, 6, 4); geo.scale(1, 1.7, 1);
  paint(geo, v => (blueTip && v.y > 0.003*s) ? HSL(it.hue, 0.45, 0.58) : HSL(72, 0.5, 0.66 + Math.max(0, v.y)/(0.01*s)*0.06));
  const m = mesh(geo); m.position.copy(pos).addScaledVector(dir.clone().normalize(), 0.006*s);
  m.quaternion.setFromUnitVectors(new V3(0,1,0), dir.clone().normalize()); g.add(m);
}
function pedicel(g, a, b){ g.add(tube(new THREE.LineCurve3(a, b), 0.0012, 3, greenStem, 1)); }

// ---------- 종류별 꽃 ----------
const TYPES = {
  delphSpray: { label:'델피늄 가지형', dot:'#3f63d8', len:0.42, sat:0.78,
    color: rng => [218+rng()*14, 50+rng()*8],
    make(it, rng, curve){
      const g=new THREE.Group(); g.add(tube(curve, 0.0035, 5, greenStem)); const s=1.15;
      const tipT = curve.getTangent(1);
      floret(g, curve.getPoint(0.96), sideVec(tipT, rng()*6.28).multiplyScalar(0.6).add(tipT), s, it, rng, this.sat);
      bud(g, curve.getPoint(1), tipT, s, rng, false, it);
      const nb = 3 + Math.floor(rng()*3);
      for (let b=0;b<nb;b++){
        const t0 = 0.5 + b/nb*0.38 + rng()*0.04, p0 = curve.getPoint(t0), tan = curve.getTangent(t0);
        const dir = sideVec(tan, b*2.4 + rng()*0.8).multiplyScalar(0.75).add(tan).normalize(), len = 0.07 + rng()*0.07;
        const p2 = p0.clone().addScaledVector(dir, len).addScaledVector(tan, len*0.4);
        const br = new THREE.CatmullRomCurve3([p0, p0.clone().addScaledVector(dir, len*0.5), p2]);
        g.add(tube(br, 0.0022, 4, greenStem, 4));
        const nf = 2 + Math.floor(rng()*3);
        for (let k=0;k<nf;k++){
          const tt = 0.35 + k/nf*0.6, pp = br.getPoint(tt), bt = br.getTangent(tt);
          const fdir = sideVec(bt, k*Math.PI + rng()).multiplyScalar(0.9).add(bt).normalize();
          const fp = pp.clone().addScaledVector(fdir, 0.012); pedicel(g, pp, fp);
          if (rng() < 0.62) floret(g, fp, fdir.clone().lerp(FRONT, 0.2), s, it, rng, this.sat);
          else bud(g, fp, fdir, s, rng, rng() < 0.4, it);
        }
        bud(g, p2, br.getTangent(1), s, rng, false, it);
      }
      for (let i=0;i<4;i++){   // 가는 바늘 잎
        const t=0.42+rng()*0.25, p=curve.getPoint(t), tan=curve.getTangent(t);
        const geo=strip({ L:0.06+rng()*0.03, W:0.006, nL:3, profile:pointed, curl:-0.2, crease:0.2, colorAt:t2 => HSL(105,0.5,0.32+t2*0.08) });
        attach(g, geo, p, sideVec(tan, rng()*6.28).addScaledVector(tan, 0.8), tan, rng());
      }
      return g;
    } },
  delphSpike: { label:'델피늄 꽃대형', dot:'#6f9be8', len:0.5, sat:0.72,
    color: rng => [205+rng()*25, 52+rng()*12],
    make(it, rng, curve){
      const g=new THREE.Group(); g.add(tube(curve, 0.0045, 5, greenStem, 12));
      const n = 38 + Math.floor(rng()*8), t0 = 0.48;
      for (let i=0;i<n;i++){
        const f = i/(n-1), t = t0 + (1-t0)*f, p = curve.getPoint(t), tan = curve.getTangent(t);
        const radial = sideVec(tan, i*GA + rng()*0.3), taper = 1 - f*0.6;
        const dir = radial.clone().addScaledVector(tan, 0.35).normalize();
        const pos = p.clone().addScaledVector(radial, 0.022*taper);
        if (f > 0.85) bud(g, pos, dir.clone().lerp(tan, 0.5), 0.9*taper+0.3, rng, rng() < 0.7, it);
        else floret(g, pos, dir, 1.35*taper + 0.3, it, rng, this.sat);
      }
      bud(g, curve.getPoint(1), curve.getTangent(1), 0.8, rng, true, it);
      for (let i=0;i<2;i++){   // 아래쪽 갈라진 잎
        const t=0.42+rng()*0.06, p=curve.getPoint(t), tan=curve.getTangent(t);
        const geo=strip({ L:0.08, W:0.035, nL:8, profile:leafy, serrate:0.45, curl:-0.3, crease:0.2, colorAt:t2 => HSL(108,0.45,0.27+t2*0.08) });
        attach(g, geo, p, sideVec(tan, rng()*6.28).addScaledVector(tan, 0.6), tan, rng()*0.5);
      }
      return g;
    } },
  asclepias: { label:'아스클레피아스', dot:'#c9d39a', len:0.34, sat:0.45,
    color: rng => [68+rng()*10, 68+rng()*8],
    make(it, rng, curve){
      const g=new THREE.Group(); g.add(tube(curve, 0.004, 5, greenStem));
      const umbel = (c, axis, R, n) => {
        R *= SIZE;
        for (let j=0;j<n;j++){
          let v; do { v=new V3(rng()*2-1, rng()*2-1, rng()*2-1); } while (v.lengthSq()>1 || v.dot(axis) < 0.15);
          v.normalize();
          const geo = paint(new THREE.IcosahedronGeometry(0.0062*SIZE*(0.8+rng()*0.4), 0),
            () => HSL(it.hue + (rng()-.5)*10, this.sat, it.lightness/100 + (rng()-.5)*0.08));
          const m = mesh(geo); m.position.copy(c).addScaledVector(v, R*(0.75+rng()*0.25)); g.add(m);
        }
      };
      const tipT = curve.getTangent(1);
      umbel(curve.getPoint(1), tipT, 0.024, 22);
      for (let k=0;k<2;k++){
        const t=0.72+k*0.1, p=curve.getPoint(t), tan=curve.getTangent(t);
        const dir=sideVec(tan, rng()*6.28).multiplyScalar(0.8).add(tan).normalize();
        const end=p.clone().addScaledVector(dir, 0.05);
        g.add(tube(new THREE.LineCurve3(p, end), 0.0025, 4, greenStem, 1));
        umbel(end, dir, 0.017, 13);
      }
      stemLeaves(g, curve, rng, 3, 0.1, 0.026); return g;
    } },
};

// 꽃다발이 송이마다 정해 주는 값(크기·말림·얼굴 방향)을 이 모듈의 전역에 넣는다
export const setCtx = (size, curl, faceBias, faceDir = FRONT) => { SIZE = size; CURL = curl; FACE_BIAS = faceBias; FACE_DIR = faceDir; };
export const LEGACY_TYPES = TYPES;
