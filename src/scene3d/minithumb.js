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
export function miniThumb(id){
  if (cache.has(id)) return cache.get(id);
  let url = '';
  try {
    const { canvas, renderer, scene, camera } = setup(), obj = giftBouquet([newFlowerItem(id)], 'kraft'); scene.add(obj);
    const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3()), r = Math.max(sz.x, sz.y, sz.z) * 0.62 || 0.3;
    camera.position.set(c.x, c.y + r * 0.15, c.z + r / Math.tan(THREE.MathUtils.degToRad(15))); camera.lookAt(c);
    renderer.render(scene, camera); url = canvas.toDataURL('image/png'); scene.remove(obj); obj.traverse(o => o.geometry && o.geometry.dispose());
  } catch (e){ console.error(e); }
  cache.set(id, url); return url;
}
