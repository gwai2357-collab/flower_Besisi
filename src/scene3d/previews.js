// 화면마다 무대에 올릴 3D 물체를 만드는 곳. 꽃다발은 renderBouquet(data) 하나로만 그린다(나중에 꽃 생성기로 교체).
import '../bundle.js';   // 작은 JSON 수백 개를 폴더별 번들 한 파일로 받는다(없으면 개별)
import * as THREE from 'three';
import { renderBouquet, rollItem } from './bouquet-v0.js';
import { makeParcel } from './parcel.js';
import { makeCharacter, newSpec } from './characters.js';
import { makeGiftObject } from './gifts.js';
import { buildGiftFromJson } from './gift-json.js';
import { byId, fillCatalog } from '../data/flowers.js';
import * as FC from '../flower/flower-core.js';
import { initFlowerBouquet, renderFlowerBouquet, FLOWER_Y } from '../flower/bouquet-build.js';

// 시연용 다발 (고정 시드라 늘 같은 모습)
const V0 = { roseRed: 'roseRed', rose: 'rose', lisianthus: 'lisianthus', daisy: 'daisy', marigold: 'marigold', asclepias: 'asclepias', delphSpray: 'delphSpray', delphSpike: 'delphSpike', eucalyptus: 'eucalyptus', bori: 'bori' };
const demo = ids => ids.map((id, k) => { const { type, ...it } = rollItem(V0[id]); return { ...it, seed: 1000 + k * 37, flower: id }; });   // 시연용 목록(옛 이름은 꽃 생성기가 별칭으로 알아봄)
export const DEMO_BOUQUET = demo(['roseRed', 'roseRed', 'lisianthus', 'daisy', 'marigold', 'asclepias', 'delphSpray', 'eucalyptus', 'eucalyptus', 'bori', 'eucalyptus']);
export const DEMO_SINGLE = demo(['roseRed', 'eucalyptus', 'bori']);
export const DEMO_B = demo(['daisy', 'daisy', 'marigold', 'lisianthus', 'asclepias', 'delphSpike', 'eucalyptus', 'bori']);
export const DEMO_C = demo(['rose', 'rose', 'lisianthus', 'delphSpray', 'delphSpray', 'eucalyptus', 'eucalyptus', 'bori', 'bori']);

// 선물 데이터(items·wrap·deco) → 꽃 생성기의 꽃다발. deco: 포장 꾸미기 { inner, outer, ribbon, bagColor }(없으면 예전 모습)
// 앱에서 만든 꽃다발의 배치: 꽃다발 생성기(bouquet.html)의 지금 값(꽃끼리 겹치지 않기 켬, 변주·크기 랜덤 25% 등).
//  예전 링크(lv 없음)로 받은 꽃다발은 deco.legacyLayout 으로 예전 배치 그대로(받는 쪽 모양이 갑자기 바뀌지 않게)
const NEW_LAYOUT = { avoid: true, mainDepth: 0.6, sideGreens: true, bow: 0.35, frontRow: 0.7, variation: 0.25, sizeVar: 0.25 };
const layoutFor = (wrap, deco) => { const layout = { ...(deco && deco.legacyLayout ? {} : NEW_LAYOUT), wrap: wrap || 'paper' }; if (deco){ layout.deco = { inner: deco.inner || null, outer: deco.outer, ribbon: deco.ribbon }; if (deco.bagColor) layout.bagColor = deco.bagColor; if (deco.tail) layout.ribbonTail = 'long'; if (deco.cardColor) layout.cardColor = deco.cardColor; } return layout; };
const exampleFor = (items, wrap, deco) => ({ items: items.map(i => ({ species: i.flower, hue: i.hue, lightness: i.lightness, seed: i.seed })), layout: layoutFor(wrap, deco) });
export function giftBouquet(items, wrap = 'paper', deco = null){
  const g = flowerObj(exampleFor(items, wrap, deco)), b = g.userData.bouquet.userData;
  g.userData.noteMesh = b.noteMesh; g.userData.tagPivot = b.tagPivot; g.userData.autoUpdate = true;   // 무대가 매 프레임 리본 꼬리 등을 움직임
  return g;
}
export const bouquetObj = giftBouquet;
export const BOUQUET_CAM = { target: [0, 0.62, 0], camera: [0.25, 0.8, 2.15] };
export const DEFAULT_LOOK = () => newSpec('cat', { fur: 4, cloth: 3, eye: 3 });   // 스케치의 고양이

// 캐릭터가 (미니 버전의) 다발을 들고 있는 모습
// 캐릭터를 다시 만들 때마다(슬라이더를 움직일 때 등) 든 꽃다발까지 새로 만들면 느리다 → 같은 다발(내용·포장이 같을 때)은 한 번만 만들어 두고 다시 끼운다(모양은 그대로).
const heldCache = new Map();
export function charObj(spec, bouquet){
  const key = bouquet ? JSON.stringify([bouquet.items, bouquet.wrap, bouquet.deco, bouquet.scale]) : '';
  let upd = [];
  const c = makeCharacter(spec, { bouquet: bouquet && { ...bouquet, scale: bouquet.scale ?? 1.0, single: bouquet.single ?? bouquet.items === DEMO_SINGLE },   // 꽃 생성기 다발의 기본 크기는 1.0(캐릭터가 든 모습)
    renderBouquet: e => {
      const hit = heldCache.get(key); if (hit){ upd = hit.upd; return hit.b; }
      const b = renderFlowerBouquet(exampleFor(e.items, e.wrap, e.deco)); upd = [b.userData.update]; if (heldCache.size > 3) heldCache.delete(heldCache.keys().next().value); heldCache.set(key, { b, upd }); return b;
    } });
  c.userData.bouquetUpdate = (dt, t, az) => upd.forEach(f => f(dt, t, az)); c.userData.autoBq = true;
  return c;
}
let ensured = null;
// 꽃 생성기의 종·재질을 한 번 불러오고 꽃 목록(CATALOG)을 채운다. 화면을 열기 전에 기다린다.
export function ensureFlower(){
  const run = async () => { const base = await findFlowerBase(); await Promise.all([initFlowerBouquet(base).then(async () => fillCatalog(await FC.loadSpecies(base + 'species/'))), loadGiftExamples()]); };
  // 네트워크가 잠깐 끊겨도(Failed to fetch) 한 번은 다시 시도한다
  return ensured || (ensured = run().catch(async e => { await new Promise(r => setTimeout(r, 500)); return run().catch(e2 => { ensured = null; throw e2; }); }));
}
// 선물 종류 미리보기: 선물 3D(scene3d/gifts.js, ref/gift-objects-v11.html 에서 옮긴 25종)를 키 0.55 로 맞춰 바닥을 y=0 에 놓는다
// 선물 예시(public/gifts/examples, gift-examples/ 에서 sync_gifts.py 로 올림): 선물 종류(template)마다 고른 색(resolved)·크기(size). 못 불러오면 빈 목록(기본 색 사용)
export const GIFT_EXAMPLES = {};   // template id → { name, colors:{main,acc}, size }
export async function loadGiftExamples(){
  for (const b of [ROOT + 'gifts/examples/', ROOT + 'public/gifts/examples/']){
    try {
      const names = JSON.parse(await (await fetch(b + 'index.json')).text()); if (!Array.isArray(names)) continue;
      const list = await Promise.all(names.map(async n => JSON.parse(await (await fetch(b + n)).text())));
      for (const d of list){ if (d && d.gift && d.gift.template) GIFT_EXAMPLES[d.gift.template] = { name: d.name, colors: d.resolved || null, size: d.gift.size || 0.79, json: d.geometry && d.geometry.tree ? d : null }; }
      return GIFT_EXAMPLES;
    } catch (e) { /* 다음 후보 */ }
  }
  return GIFT_EXAMPLES;
}
export const giftColors = id => (GIFT_EXAMPLES[id] && GIFT_EXAMPLES[id].colors) || null;
// 선물 하나(원본 단위, 키 약 1): 예시 JSON 에 도형(geometry)이 있으면 그걸로, 없으면 기본 템플릿으로 만든다
export const makeGiftAny = (id, variant = 0) => { const ex = GIFT_EXAMPLES[id]; return ex && ex.json ? buildGiftFromJson(ex.json, ex.colors) : makeGiftObject(id, variant, ex && ex.colors); };
const GIFT_SCALE = { mystery: 0.8 };   // 미스터리 상자는 0.8배
export function giftObj(id, variant = 0){
  const ex = GIFT_EXAMPLES[id], g = makeGiftAny(id, variant), box = new THREE.Box3().setFromObject(g), sz = box.getSize(new THREE.Vector3());
  const k = Math.min(0.34 / (sz.y || 1), 0.6 / (Math.max(sz.x, sz.z) || 1)) * (ex ? ex.size / 0.79 : 1) * (GIFT_SCALE[id] || 1);   // 예시의 상대 크기(0.79 가 가장 큼)   // 위 화면은 낮고 넓으므로 키 0.34·폭 0.6 안에 들어오게
  g.scale.setScalar(k); box.setFromObject(g); const c = box.getCenter(new THREE.Vector3()); g.position.set(-c.x, -box.min.y, -c.z);
  const w = new THREE.Group(); w.add(g); return w;
}
export const GIFT_STAGE = { target: [0, 0.2, 0], camera: [0.2, 0.36, 1.3], sway: false, autoRotate: 3, minDistance: 0.5, y: 0 };   // 자동으로 천천히 도는 장면
export const CHAR_CAM = { target: [0, 0.5, 0], camera: [0, 0.75, 2.7] };

export function parcelObj(scale = 0.4){ const p = makeParcel(); p.scale.setScalar(scale); return p; }

export function preview(kind){
  if (kind === 'single') return { obj: bouquetObj(DEMO_SINGLE, 'kraft'), opts: { target: [0, 0.5, 0], camera: [0.1, 0.6, 1.2] } };
  if (kind === 'gift'){ const p = parcelObj(0.5); p.rotation.y = -0.4; return { obj: p, opts: { target: [0, 0.2, 0], camera: [0.4, 0.7, 1.6] } }; }
  if (kind === 'snap') return { obj: charObj(DEFAULT_LOOK(), { items: DEMO_SINGLE, wrap: 'kraft' }), opts: CHAR_CAM };
  return { obj: bouquetObj(DEMO_BOUQUET), opts: BOUQUET_CAM };
}
// ---- 꽃 생성기에서 내보낸 꽃다발 예시(public/flower/examples) — 메인 화면 등에서 쓴다
const ROOT = (import.meta.env && import.meta.env.BASE_URL) || '/';
// JSON을 받는다. 파일이 없으면 서버가 HTML(404/index.html)을 돌려줘서 '<' 오류가 나므로, 그때는 이유를 알기 쉽게 알려 준다.
async function getJson(url){
  const r = await fetch(url), txt = await r.text();
  try { return JSON.parse(txt); } catch (e) { throw new Error(`${url} 를 JSON으로 읽지 못했어요(${r.status}). 파일이 없거나 서버가 public/flower 를 모르는 상태예요(Vite면 껐다 켜기, python -m http.server 면 /public/flower/ 로 찾아요).`); }
}
// 캐릭터 예시(public/characters/examples): 캐릭터 생성기에서 내보낸 JSON. 자세(pose)는 불러오지 않는다(화면이 정해 줌).
// 반환: [{ name, spec }]. 못 불러오면 빈 목록.
async function findCharBase(){
  for (const b of [ROOT + 'characters/examples/', ROOT + 'public/characters/examples/']){
    try { const r = await fetch(b + 'index.json'); const names = JSON.parse(await r.text()); if (Array.isArray(names)) return { b, names }; } catch (e) { /* 다음 후보 */ }
  }
  return null;
}
export async function loadCharacterExamples(){
  const f = await findCharBase(); if (!f) return [];
  const list = await Promise.all(f.names.map(n => getJson(f.b + n)));
  return list.filter(d => d && d.spec && d.spec.k).map(d => { const spec = JSON.parse(JSON.stringify(d.spec)); delete spec.pose; return { name: d.name || '', spec }; });
}
// 꽃 파일 위치: Vite는 public 안의 파일을 맨 위(/flower/)에 내놓고, Node 없이 python -m http.server 로 열면 /public/flower/ 에 있다 → 둘 다 시도해서 되는 쪽을 쓴다
let flowerBase = null;
async function findFlowerBase(){
  if (flowerBase) return flowerBase;
  // 두 후보 주소를 동시에 물어 먼저 되는 쪽을 쓴다(하나씩 물으면 안 되는 쪽의 실패를 기다려야 함)
  try { return (flowerBase = await Promise.any([ROOT + 'flower/', ROOT + 'public/flower/'].map(async b => { const r = await fetch(b + 'species/index.json'); JSON.parse(await r.text()); return b; }))); } catch (e) { /* 아래에서 안내 */ }
  throw new Error('꽃 파일(flower/species/index.json)을 어느 주소에서도 찾지 못했어요. 서버를 besisi 폴더에서 켰는지(python -m http.server) 확인해 주세요.');
}
// 예시 꽃다발 목록: 한 번만 불러 두고 모두 나눠 쓴다(앱이 켜질 때 미리 시작해 두면 첫 화면이 기다리지 않는다). 복사본을 돌려주어 받는 쪽이 순서를 바꿔도 안전.
let fexP = null;
export function loadFlowerExamples(){
  if (!fexP) fexP = (async () => {
    const base = await findFlowerBase();
    await initFlowerBouquet(base);
    const names = await getJson(base + 'examples/index.json');
    return Promise.all(names.map(f => getJson(base + 'examples/' + f)));
  })().catch(e => { fexP = null; throw e; });
  return fexP.then(l => l.slice());
}
// 예시 하나를 3D 물체로. userData.update(dt, t, 카메라방위각)를 매 프레임 불러 주면 리본 꼬리·쪽지가 움직인다
export function flowerObj(ex){
  const g = new THREE.Group(), b = renderFlowerBouquet(ex); b.position.y = FLOWER_Y; g.add(b);
  // 이 꽃다발에 들어 있는 꽃 이름(예시 JSON에 설계가 들어 있는 한 송이형 꽃만): 말풍선 팁에 씀
  const flowers = [...new Set(Object.values(ex.designs || {}).filter(d => d.template === 'single-head').map(d => String(d.name || '').replace(/\s*[-(（].*$/, '').trim()).filter(Boolean))];
  g.userData = { name: ex.name, count: (ex.items || []).length, flowers, heads: b.userData.heads || [], bouquet: b, update: (dt, t, az) => b.userData.update(dt, t, az) }; return g;
}
// 캐릭터가 꽃 생성기 예시(작은 송이다발 등)를 들고 있는 모습. 들고 있는 다발의 리본 꼬리·가방 자르기는 userData.bouquetUpdate(dt, t, az)를 매 프레임 불러야 움직인다.
// 들고 있는 다발의 크기: 예시와 상관없이 모두 같은 배율(예전 미니 다발 0.5배의 2배 = 1.0). 풍성한 예시도 송이다발과 같은 배율로 커진다.
export function charFlowerObj(spec, ex, scale = 1.0){
  const upd = [];
  const c = makeCharacter(spec, { bouquet: { ...ex, scale }, renderBouquet: e => { const b = renderFlowerBouquet(e); upd.push(b.userData.update); return b; } });
  c.userData.bouquetUpdate = (dt, t, az) => upd.forEach(f => f(dt, t, az));
  return c;
}
export { THREE };
