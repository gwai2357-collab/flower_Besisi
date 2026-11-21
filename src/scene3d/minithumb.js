// 꽃 한 종의 미니 썸네일: 그 꽃 한 송이로 만든 작은 다발을 작은 그림(dataURL)으로 한 번 그려 둔다(종마다 한 번만, 결과 캐시).
import * as THREE from 'three';
import { giftBouquet } from './previews.js';
import { newFlowerItem } from '../state.js';

let R = null; const cache = new Map();
function setup(){
  if (R) return R;
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 96;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, preserveDrawingBuffer: true }); renderer.setPixelRatio(1); renderer.setSize(96, 96, false); renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight('#fff6f2', '#f0d0d8', 1.4)); const sun = new THREE.DirectionalLight('#fff4e6', 1.8); sun.position.set(1, 2, 2); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.01, 20);
  return (R = { canvas, renderer, scene, camera });
}
// 꽃 머리만: 꽃다발 속 그 꽃의 머리 근처 꼭짓점만 재서 화면에 담고, 머리 아래(줄기·포장)는 잘라 낸다.
export function miniThumb(id){
  if (cache.has(id)) return cache.get(id);
  let url = '';
  try {
    const { canvas, renderer, scene, camera } = setup(), g = giftBouquet([newFlowerItem(id)], 'kraft'); scene.add(g); g.updateMatrixWorld(true);
    const b = g.userData.bouquet, h0 = g.userData.heads && g.userData.heads[0];
    const hp = h0 ? b.localToWorld(h0.pos.clone()) : new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3());
    const box = new THREE.Box3(), v = new THREE.Vector3(), cutY = hp.y - 0.03;
    g.traverse(o => { if (!o.isMesh || !o.geometry.attributes.position) return; const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++){ v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); if (v.y > cutY && v.distanceTo(hp) < 0.12) box.expandByPoint(v); } });
    if (box.isEmpty()) box.setFromCenterAndSize(hp, new THREE.Vector3(0.1, 0.1, 0.1));
    const c = box.getCenter(new THREE.Vector3()), r = Math.max(...box.getSize(new THREE.Vector3()).toArray()) * 0.62 || 0.06;
    camera.position.set(c.x, c.y + r * 0.35, c.z + r / Math.tan(THREE.MathUtils.degToRad(15))); camera.lookAt(c);
    renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -cutY)];
    renderer.render(scene, camera); renderer.clippingPlanes = []; url = canvas.toDataURL('image/png'); scene.remove(g); g.traverse(o => o.geometry && o.geometry.dispose());
  } catch (e){ console.error(e); }
  cache.set(id, url); return url;
}
