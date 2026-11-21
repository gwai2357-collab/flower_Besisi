// 꽃 목록: 꽃 생성기의 종(public/flower/species/*.json)에서 만든다(ensureFlower 가 불러온 뒤 채워짐).
//   tab: 화면의 탭 (flower1 = 메인 꽃, flower2 = 서브 꽃, foliage = 소재). 화면에는 "메인/필링"이라고 쓰지 않는다.
//   dot: 그 꽃의 대표색(종 JSON 의 ui.dot, 없으면 color 범위의 가운데). basic: 누구나 항상 쓸 수 있는 기본 꽃.
import { mulberry32 } from '../scene3d/bouquet-v0.js';

export const MAX_ITEMS = 30;   // 소재 포함
export const SINGLE_TOTAL = 4, SINGLE_FLOWERS = 2;   // 송이다발(한 송이 선물): 꽃은 최대 2송이, 소재는 남은 수만큼, 모두 합쳐 4개까지

export const CATALOG = [];
export const byId = {};   // 종 id 와 옛 이름(별칭, 예: roseRed)으로 찾는다
const BASIC = ['rose-red', 'gypsophila-white', 'eucalyptus'];
// 꽃말: 종 JSON 에는 없어서 여기서 따로 둔다(아는 것만. 없으면 화면에 '준비 중'으로 안내)
const MEANING = {
  'rose-red': '열렬한 사랑', 'rose-sky': '기적, 불가능한 것의 실현', lisianthus: '변치 않는 사랑', daisy: '순수, 희망', marigold: '반드시 오고야 말 행복',
  'delphinium-spray': '당신은 행복을 가져다 줘요', 'delphinium-spike': '당신은 행복을 가져다 줘요', eucalyptus: '추억, 새로운 시작', bori: '소박한 기쁨',
  'gypsophila-white': '맑은 마음, 사랑의 성공', carnation: '사랑, 감사', calla: '순결, 열정', hydrangea: '진심', 'hydrangea-white': '진심',
  'cosmos-pink': '순정, 소녀의 마음', 'cosmos-white': '순정, 소녀의 마음', 'cosmos-peach': '순정, 소녀의 마음', 'cosmos-chocolate': '순정, 소녀의 마음',
};
const hsl = c => { const h = c.hue ? (c.hue[0] + c.hue[c.hue.length - 1]) / 2 : 0, l = c.lightness ? (c.lightness[0] + c.lightness[c.lightness.length - 1]) / 2 : 0.5, s = c.saturation ?? 0.6; return `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round((l <= 1 ? l * 100 : l))}%)`; };

export function fillCatalog(lib){
  CATALOG.length = 0; for (const k of Object.keys(byId)) delete byId[k];
  for (const id of Object.keys(lib)){
    const d = lib[id]; if (!d || !d.name) continue;
    if (d.name.includes('부품')) continue;   // '…(부품)' 종은 꽃다발 조립용 부품이라 선택기에 표시하지 않는다(예시 꽃다발에서는 그대로 쓰임)
    const foliage = d.category === 'foliage', tab = foliage ? 'foliage' : (d.role === 'front' ? 'flower1' : 'flower2');
    const f = { id, name: d.name, tab, design: d, basic: BASIC.includes(id), dot: (d.ui && d.ui.dot) || (d.color ? hsl(d.color) : '#cfc8cb'),
      meaning: MEANING[id] || (d.aliases || []).map(a => MEANING[a]).find(Boolean) || '' };
    CATALOG.push(f); byId[id] = f; for (const a of d.aliases || []) byId[a] = f;
  }
  visit = null;
}

// 지금 꽃시장에 나온 꽃: 접속(페이지를 연) 때마다 무작위로 정해져서 탭마다 일부만 보여 준다. 기본 꽃은 늘 포함. 나머지는 '더 있다'는 안내만 남긴다.
//   반환: { open: Set(쓸 수 있는 id), shown: { 탭: [id…] }, highlight, total: { 탭: 전체 개수 } }
let visit = null;
const SHOW = { flower1: 8, flower2: 8, foliage: 6 };
export function openToday(date = new Date(), owned = []){
  if (visit) return visit;
  const rng = mulberry32((Math.random() * 2 ** 31) >>> 0), shown = {}, total = {}, locked = {}, open = new Set(owned);
  for (const tab of Object.keys(SHOW)){
    const all = CATALOG.filter(f => f.tab === tab), basics = all.filter(f => f.basic), rest = all.filter(f => !f.basic).sort(() => rng() - 0.5);
    const pick = [...basics, ...rest].slice(0, SHOW[tab]); shown[tab] = pick.map(f => f.id); total[tab] = all.length; locked[tab] = all.filter(f => !pick.includes(f)).map(f => f.id).slice(0, 8);   // 아직 못 여는 꽃(이름만 보이는 잠긴 칩) pick.forEach(f => open.add(f.id));
  }
  shown.flowerAll = [...shown.flower1, ...shown.flower2]; locked.flowerAll = [...locked.flower1, ...locked.flower2]; total.flowerAll = total.flower1 + total.flower2;   // 송이다발의 '꽃' 탭: 꽃1·꽃2를 하나로
  const cand = Object.values(shown).flat().filter(id => !byId[id].basic && byId[id].tab !== 'foliage');
  return (visit = { open, shown, total, locked, highlight: cand[Math.floor(rng() * cand.length)] });
}
export const isOpen = (f, today) => f.basic || today.open.has(f.id);
