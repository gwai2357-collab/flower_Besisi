// 화면마다 무대에 올릴 3D 물체를 만드는 곳. 꽃다발은 renderBouquet(data) 하나로만 그린다(나중에 꽃 생성기로 교체).
import * as THREE from 'three';
import { renderBouquet, rollItem } from './bouquet-v0.js';
import { makeParcel } from './parcel.js';
import { makeCharacter, newSpec } from './characters.js';
import { byId } from '../data/flowers.js';
import { initFlowerBouquet, renderFlowerBouquet, FLOWER_Y } from '../flower/bouquet-build.js';

// 시연용 다발 (고정 시드라 늘 같은 모습)
const demo = ids => ids.map((id, k) => ({ ...rollItem(byId[id].type), seed: 1000 + k * 37, flower: id }));
export const DEMO_BOUQUET = demo(['roseRed', 'roseRed', 'lisianthus', 'daisy', 'marigold', 'asclepias', 'delphSpray', 'eucalyptus', 'eucalyptus', 'bori', 'eucalyptus']);
export const DEMO_SINGLE = demo(['roseRed', 'eucalyptus', 'bori']);
export const DEMO_B = demo(['daisy', 'daisy', 'marigold', 'lisianthus', 'asclepias', 'delphSpike', 'eucalyptus', 'bori']);
export const DEMO_C = demo(['rose', 'rose', 'lisianthus', 'delphSpray', 'delphSpray', 'eucalyptus', 'eucalyptus', 'bori', 'bori']);

export const bouquetObj = (items, wrap = 'paper') => renderBouquet({ items, wrap });
export const BOUQUET_CAM = { target: [0, 0.62, 0], camera: [0.25, 0.8, 2.15] };
export const DEFAULT_LOOK = () => newSpec('cat', { fur: 4, cloth: 3, eye: 3 });   // 스케치의 고양이

// 캐릭터가 (미니 버전의) 다발을 들고 있는 모습
export const charObj = (spec, bouquet) => makeCharacter(spec, { bouquet, renderBouquet });
export const CHAR_CAM = { target: [0, 0.5, 0], camera: [0, 0.75, 2.7] };

export function parcelObj(scale = 0.4){ const p = makeParcel(); p.scale.setScalar(scale); return p; }

export function preview(kind){
  if (kind === 'single') return { obj: bouquetObj(DEMO_SINGLE, 'kraft'), opts: { target: [0, 0.5, 0], camera: [0.1, 0.6, 1.2] } };
  if (kind === 'gift'){ const p = parcelObj(0.5); p.rotation.y = -0.4; return { obj: p, opts: { target: [0, 0.2, 0], camera: [0.4, 0.7, 1.6] } }; }
  if (kind === 'snap') return { obj: charObj(DEFAULT_LOOK(), { items: DEMO_SINGLE, wrap: 'kraft' }), opts: CHAR_CAM };
  return { obj: bouquetObj(DEMO_BOUQUET), opts: BOUQUET_CAM };
}
// ---- 꽃 생성기에서 내보낸 꽃다발 예시(public/flower/examples) — 메인 화면 등에서 쓴다
const FLOWER_BASE = (import.meta.env && import.meta.env.BASE_URL || '/') + 'flower/';
// JSON을 받는다. 파일이 없으면 개발 서버(Vite)가 index.html 을 대신 돌려줘서 '<' 오류가 나므로, 그때는 이유를 알기 쉽게 알려 준다.
async function getJson(url){
  const r = await fetch(url), txt = await r.text();
  try { return JSON.parse(txt); } catch (e) { throw new Error(`${url} 를 JSON으로 읽지 못했어요(${r.status}). 파일이 없거나 개발 서버가 public/flower 를 아직 모르는 상태예요 → 개발 서버를 껐다가 다시 켜 보세요.`); }
}
export async function loadFlowerExamples(){
  await getJson(FLOWER_BASE + 'species/index.json');   // 먼저 확인: 없으면 위의 안내 오류
  await initFlowerBouquet(FLOWER_BASE);
  const names = await getJson(FLOWER_BASE + 'examples/index.json');
  return Promise.all(names.map(f => getJson(FLOWER_BASE + 'examples/' + f)));
}
// 예시 하나를 3D 물체로. userData.update(dt, t, 카메라방위각)를 매 프레임 불러 주면 리본 꼬리·쪽지가 움직인다
export function flowerObj(ex){
  const g = new THREE.Group(), b = renderFlowerBouquet(ex); b.position.y = FLOWER_Y; g.add(b);
  g.userData = { name: ex.name, update: (dt, t, az) => b.userData.update(dt, t, az) }; return g;
}
export { THREE };
