// 선물 예시 JSON(gift-examples/, 선물 생성기에서 내보낸 v2)의 geometry.tree(노드 트리)로 선물 3D 를 직접 만든다.
//  - 노드: pos/rot/scale(부모 기준, 회전 순서 XYZ, 라디안), geo(도형), material(색·거칠기·투명), children
//  - material.slot 이 main/acc 인 메시는 그 자리 색(× material.shade)으로 칠한다. 색은 colors({main, acc}) 로 받고, 없으면 JSON 의 resolved → palette[번호] 순으로 쓴다.
//  - 도형: Box/Sphere/Cylinder/Cone/Torus 와 'buffer'(점 목록, 선택적으로 면마다 팔레트 색)
//  - 꼭짓점 흔들림(PS1)은 다른 선물과 같이 SNAP.gift 를 따른다. 원본 단위(키 약 1)라서 쓰는 쪽에서 크기를 맞춘다.
import * as THREE from 'three';
import { snappable } from './bouquet-v0.js';
import { SNAP } from './stage.js';

function makeGeometry(g){
  const a = g.args || {};
  switch (g.type){
    case 'BoxGeometry': return new THREE.BoxGeometry(a.width, a.height, a.depth, a.widthSegments, a.heightSegments, a.depthSegments);
    case 'SphereGeometry': return new THREE.SphereGeometry(a.radius, a.widthSegments, a.heightSegments, a.phiStart, a.phiLength, a.thetaStart, a.thetaLength);
    case 'CylinderGeometry': return new THREE.CylinderGeometry(a.radiusTop, a.radiusBottom, a.height, a.radialSegments, a.heightSegments, a.openEnded, a.thetaStart, a.thetaLength);
    case 'ConeGeometry': return new THREE.ConeGeometry(a.radius, a.height, a.radialSegments, a.heightSegments, a.openEnded, a.thetaStart, a.thetaLength);
    case 'TorusGeometry': return new THREE.TorusGeometry(a.radius, a.tube, a.radialSegments, a.tubularSegments, a.arc);
    case 'buffer': {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(g.position, 3));
      if (g.index) geo.setIndex(g.index);
      if (g.palette && g.faceColor){   // 면마다 팔레트 색: 점 3개가 한 면(index 가 없을 때)
        const cols = g.palette.map(c => new THREE.Color(c)), n = geo.attributes.position.count, arr = new Float32Array(n * 3), idx = geo.index;
        for (let f = 0; f < g.faceColor.length; f++){
          const c = cols[g.faceColor[f]] || cols[0];
          for (let k = 0; k < 3; k++){ const vi = idx ? idx.getX(f * 3 + k) : f * 3 + k; arr[vi * 3] = c.r; arr[vi * 3 + 1] = c.g; arr[vi * 3 + 2] = c.b; }
        }
        geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      }
      geo.computeVertexNormals(); return geo;
    }
    default: return null;
  }
}

export function buildGiftFromJson(ex, colors = null){
  const pal = ex.palette || {}, gi = ex.gift || {}, res = ex.resolved || {};
  const col = { main: (colors && colors.main) || res.main || (pal.main && pal.main[gi.main || 0]) || '#cccccc', acc: (colors && colors.acc) || res.acc || (pal.acc && pal.acc[gi.acc || 0]) || '#999999' };
  const flames = [];
  const walk = n => {
    const g = new THREE.Group();
    g.position.set(...(n.pos || [0, 0, 0])); g.rotation.set(...(n.rot || [0, 0, 0]), 'XYZ'); g.scale.set(...(n.scale || [1, 1, 1]));
    if (n.geo){
      const geo = makeGeometry(n.geo);
      if (geo){
        const m = n.material || {};
        const c = new THREE.Color(m.slot ? col[m.slot] : (m.color || '#ffffff')); if (m.slot && m.shade != null) c.multiplyScalar(m.shade);
        const mat = snappable(new THREE.MeshStandardMaterial({ color: c, flatShading: m.flatShading !== false, roughness: m.roughness ?? 0.85, transparent: !!m.transparent, opacity: m.opacity ?? 1, vertexColors: !!m.vertexColors, depthWrite: !m.transparent }), SNAP.gift);
        const mesh = new THREE.Mesh(geo, mat); g.add(mesh);
        if (n.anim === 'flame' || (n.anim && n.anim.includes && n.anim.includes('flame')) || (Array.isArray(n.anim) && n.anim[0] === 'flame')){ mesh.userData.flame = true; flames.push(mesh); }
      }
    }
    for (const ch of (n.children || [])) g.add(walk(ch));
    return g;
  };
  const w = new THREE.Group(); w.add(walk(ex.geometry.tree)); w.userData = { template: gi.template, flames };
  return w;
}
