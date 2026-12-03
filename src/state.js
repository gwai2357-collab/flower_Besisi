// 화면과 분리된 데이터. 화면은 state를 읽고 update()로만 고친다. (나중에 저장·앱 껍데기에서 그대로 재사용)
import { rollItem } from './scene3d/bouquet-v0.js';
import * as FC from './flower/flower-core.js';
import { byId, MAX_ITEMS } from './data/flowers.js';

const NICK_KEY = 'besisi.nickname';
const lsGet = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

export const DEFAULT_LETTER = '좋은 하루 보내세요 :)';   // 카드에 글을 적지 않았을 때 편지에 쓰여 있는 기본 문구
export const PAPER_COLORS = ['#fbf7ee', '#fde8ee', '#e8f2fb', '#eef6e6', '#fff1d6'];

export function defaultDeco(){ return { inner: null, outer: { kind: 'paper', color: '#f3efe7' }, ribbon: '#9aa98a', bagColor: '#dcc59a', tail: false }; }
export const state = {
  mode: 'bouquet',                 // 'bouquet' | 'single'
  items: [],                       // [{ flower(꽃 생성기 종 id), hue, lightness, seed }]
  wrap: 'paper',                   // 'paper' | 'kraft' | 'bag'
  thumbConfirmed: false,           // 보내기에서 썸네일 시안을 '확정'하면 true(시안 고르기·픽셀화 버튼이 사라진다)
  letterConfirmed: false,          // 카드에서 '확정'을 누르면 true: 다시 들어와도 보이스메모 재생/멈춤 말고는 고칠 수 있는 옵션이 없다
  bouquetConfirmed: false,         // '확정하시겠습니까? 예'를 누르면 true: 꽃 꾸미기에 다시 들어와도 고칠 수 있는 옵션이 없다
  deco: defaultDeco(),             // 포장 꾸미기: 속지·겉지(종류·색)·리본·종이가방 색
  letter: { to: '', text: '', paper: null /* null이면 다발 색으로 자동 */, relation: 'friend', drawing: null, voice: false },
  gift: { has: false, answered: false, kind: '', mystery: '', code: '', ask: '' },   // answered: 선물 질문에 답했는지
  character: { nickname: lsGet(NICK_KEY), look: null /* 캐릭터 스펙(characters.js) */, confirmed: false },
  member: false,   // 회원가입(로그인) 한 상태인지. 아직 가입 기능이 없어 늘 false(나중에 로그인과 연결)
  afterChar: null, // 캐릭터 꾸미기를 마치고 갈 화면(받기에서 스냅 찍으러 왔을 때 'receive-3-1-snap'). 없으면 보내기 화면
  replySent: false, // 답례 링크를 이미 복사·공유한 경우(스냅 내보내기에서 '답례 꽃 보내기' 버튼을 숨긴다)
  collectShare: false,   // 함께 모으기를 마감하고 받는 사람에게 보내는 중(보내기 화면이 썸네일·QR 과 함께 '함께 받기' 링크를 만든다, 만든 사람만)
  replyGroup: false, replyGroupN: 0, replyTo: null, replyHeld: null, replySnap: null, snapForReply: false,   // replyTo: 답례하는 원래 선물(답례 링크의 re) / replySnap: 답례 링크에 함께 담을 감사 스냅 / snapForReply: 그 스냅을 찍으러 간 중
    // 함께 받기에서 '모두에게 답례하기': 같은 꽃·같은 카드를 링크 하나로 모두에게(한 기기 한 번은 서버)
  reply: false,    // 받기 '한 송이 답례하기'로 시작한 답례 흐름인지(가입 전에는 카드 없이 바로 캐릭터 꾸미기)
  collect: { to: '', days: 7, max: 5, confirmed: false, at: 0, claim: null, mine: null, closed: false },   // closed: 만든 사람이 마감함. at: 확정(링크를 만든) 시각 → 진행 화면의 남은 시간. claim: 링크로 온 사람이 잡은 자리, mine: 꽃을 놓은 자리
  joinCollect: false,   // 함께 모으기 빈 자리를 잡고 꽃을 만드는 중(꽃 → 캐릭터 → 진행 화면으로 돌아옴)   // confirmed: '확정하고 링크 복사' 뒤에는 정해진 정보만 보이고 고칠 수 없다
  receive: { opened: false },
};
const subs = new Set();
export const subscribe = f => (subs.add(f), () => subs.delete(f));
export function update(fn){ fn(state); syncCard(); subs.forEach(f => f(state)); }
// 메시지 카드(편지지) 색을 꽃다발에 보이는 카드 색에도 반영: deco.cardColor 는 링크에도 담겨 받는 쪽 다발의 카드 색이 된다
let lastPaper = null;
export function toHex(css){ if (/^#[0-9a-f]{6}$/i.test(css)) return css.toLowerCase(); try { const c = document.createElement('canvas').getContext('2d'); c.fillStyle = '#000'; c.fillStyle = css; return /^#/.test(c.fillStyle) ? c.fillStyle : null; } catch (e) { return null; } }
function syncCard(){ const p = state.letter.paper || autoPaper(); if (p !== lastPaper || state.deco.cardColor === undefined){ lastPaper = p; state.deco.cardColor = toHex(p) || undefined; } }

// ---- 만들던 작업 임시 저장(로그인하러 다녀오는 동안 잃지 않게) ----
//  로그인(카카오)은 다른 페이지로 갔다가 돌아오므로, 떠나기 전에 지금까지 만든 꽃·포장·카드·선물·캐릭터를 이 기기에 저장해 두고
//  돌아와서 첫 화면을 열 때 되살린다(한 번 쓰면 지움). 그림 편지는 크기가 커서 빼고 저장한다.
//  편지지 'to'(받는 사람 이름)는 이 기기에 남기지 않는다(함께 모으기 자리에 꽃을 놓는 중일 때만: 모으기에서 정한 이름이라)
const DRAFT_KEY = 'besisi.draft';
const draftOf = screen => ({ v: 1, at: Date.now(), screen, mode: state.mode, items: state.items, wrap: state.wrap, deco: state.deco, letter: { ...state.letter, drawing: null, ...(state.letter.voiceUrl ? {} : { voice: false, voiceLen: 0, voiceBars: [] }), to: state.joinCollect ? state.letter.to : '' }, gift: state.gift,
    character: { look: state.character.look, confirmed: state.character.confirmed }, reply: state.reply, bouquetConfirmed: state.bouquetConfirmed, letterConfirmed: state.letterConfirmed });
export function saveDraft(screen){ lsSet(DRAFT_KEY, JSON.stringify(draftOf(screen))); }
// 다른 브라우저로 옮길 때(카카오톡 안 브라우저 → 기본 브라우저): 임시저장을 링크(#draft=)에 담는다. 받는 쪽 main.js 가 putDraft 로 넣고 이어서 연다
export const draftCode = screen => encodeData(draftOf(screen));
export function putDraft(code){ try { const b = code.replace(/-/g, '+').replace(/_/g, '/'), d = JSON.parse(decodeURIComponent(escape(atob(b + '='.repeat((4 - b.length % 4) % 4))))); d.at = Date.now(); lsSet(DRAFT_KEY, JSON.stringify(d)); } catch (e) { /* 무시 */ } }
export function takeDraft(){
  const raw = lsGet(DRAFT_KEY); if (!raw) return null;
  try { localStorage.removeItem(DRAFT_KEY); } catch (e) { /* 무시 */ }
  try { const d = JSON.parse(raw); return d && d.v === 1 && Date.now() - d.at < 3 * 864e5 ? d : null; } catch (e) { return null; }   // 사흘 지난 건 버림
}
export function applyDraft(d){
  update(s => {
    Object.assign(s, { mode: d.mode || 'bouquet', items: d.items || [], wrap: d.wrap || 'paper', deco: d.deco || defaultDeco(), reply: !!d.reply, bouquetConfirmed: !!d.bouquetConfirmed, letterConfirmed: !!d.letterConfirmed });
    Object.assign(s.letter, d.letter || {}); Object.assign(s.gift, d.gift || {}); if (d.character) Object.assign(s.character, d.character);
  });
}

export function setNickname(n){ lsSet(NICK_KEY, n); update(s => { s.character.nickname = n; }); }

// ---- 꽃 담기 ----
export const count = () => state.items.length;
export const full = () => state.items.length >= MAX_ITEMS;
// 꽃 한 송이(색·모양 시드는 종 JSON 의 색 범위에서 뽑음)
export const newFlowerItem = id => { const seed = (Math.random() * 2 ** 31) >>> 0; return { flower: id, ...FC.rollColor(byId[id].design, seed), seed }; };
export function addFlower(id){
  const f = byId[id]; if (!f || full()) return false;
  update(s => { s.items.push(newFlowerItem(f.id)); });
  return true;
}
export const resetCollect = () => update(s => { s.collect = { to: '', days: 7, max: 5, confirmed: false, at: 0, claim: null, mine: null, closed: false }; s.joinCollect = false; s.collectShare = false; });   // 메인에서 새로 시작할 때
export const clearFlowers = () => update(s => { s.items = []; });
// 위치 섞기: 송이마다 시드를 새로 뽑고(꽃 모양·기울기가 달라짐) 꽃을 꽂는 순서도 무작위로 섞어서 자리가 실제로 재배치된다. 꽃 색·종류·개수는 그대로.
export const shuffleFlowers = () => update(s => {
  const a = s.items.map(it => ({ ...it, seed: (Math.random() * 2 ** 31) >>> 0 }));
  for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  s.items = a;
});
export function setSuggested(){
  update(s => { s.items = ['rose-red', 'rose-red', 'lisianthus', 'daisy', 'gypsophila-white', 'delphinium-spray', 'eucalyptus', 'eucalyptus', 'bori'].filter(id => byId[id]).map(newFlowerItem); });
}
export function setMode(mode){
  update(s => {
    s.mode = mode; s.collectShare = false; s.reply = false; s.replyGroup = false; s.replyGroupN = 0; s.replyTo = null; s.replyHeld = null; s.replySnap = null; s.snapForReply = false; s.replySent = false; s.afterChar = null; s.items = []; s.bouquetConfirmed = false; s.letterConfirmed = false; s.thumbConfirmed = false; s.thumb = null;
    s.wrap = mode === 'single' ? 'kraft' : 'paper';   // 꽃다발은 종이 포장이 기본, 한 송이는 크라프트 미니
    s.deco = defaultDeco();
  });
}

// ---- 편지지 색: 다발의 주된 색(가장 많은 꽃의 색 계열)으로 자동 ----
export function autoPaper(){
  const hues = state.items.filter(i => byId[i.flower] && byId[i.flower].tab !== 'foliage');
  if (!hues.length) return PAPER_COLORS[0];
  const h = hues.reduce((a, i) => a + i.hue, 0) / hues.length;
  return `hsl(${Math.round(h)} 70% 93%)`;
}
export const paperColor = () => state.letter.paper || autoPaper();

// ---- 링크에 담기 (저장 없이 시험): 선물 데이터를 # 뒤에 JSON으로. 그림 편지는 너무 길어 제외(같은 기기에서만) ----
export function encodeGift(s = state){
  const data = { v: 2, mode: s.mode, wrap: s.wrap, deco: s.deco, thumb: s.thumb ? { template: s.thumb.template, dither: !!s.thumb.dither } : null, items: s.items.map(i => [i.flower, i.hue, i.lightness, i.seed]),
    letter: { to: s.letter.to, text: s.letter.text, paper: s.letter.paper, relation: s.letter.relation, ...(s.letter.voice && s.letter.voiceUrl ? { voice: Math.max(1, Math.round(s.letter.voiceLen || 1)), vu: s.letter.voiceUrl } : {}) },   // voice: 보이스메모 길이(초). 없으면 빼서 받는 쪽에 버튼이 안 나옴
    gift: s.gift.has ? { kind: s.gift.kind, mystery: s.gift.mystery, code: s.gift.code, ask: s.gift.ask } : null,
    from: { nick: s.character.nickname, look: s.character.look } };
  data.lv = 2;   // 배치 판: 2 = 꽃끼리 겹치지 않기 등 지금 꽃다발 생성기 값(없으면 받는 쪽이 예전 배치로)
  if (s.reply){ data.reply = s.replyGroup ? 'group' : 'one'; if (s.replyTo) data.re = s.replyTo; if (s.replySnap) data[s.replyGroup ? 'gsnap' : 'snap'] = s.replySnap; }   // 꽃 답례 + 감사 스냅을 링크 하나로(1:1 snap / 단체 gsnap)   // re: 어떤 선물에 대한 답례인지(짧은 링크 id 등)   // 답례 링크: 받는 쪽 도착 문구와 '감사 스냅 보기'(스냅은 링크를 만든 뒤에 찍으므로 서버에서 받아 옴)
  return btoa(unescape(encodeURIComponent(JSON.stringify(data)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
// 아무 값이나 링크용 글자로(encodeGift 와 같은 방식). 스냅만 보내는 답례 등
export const encodeData = data => btoa(unescape(encodeURIComponent(JSON.stringify(data)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function decodeGift(str){
  try {
    const b = str.replace(/-/g, '+').replace(/_/g, '/'), d = JSON.parse(decodeURIComponent(escape(atob(b + '='.repeat((4 - b.length % 4) % 4)))));
    d.items = (d.items || []).map(([flower, hue, lightness, seed]) => ({ flower, hue, lightness, seed }));   // 스냅만 보내는 답례는 꽃이 없음   // 옛 이름(roseRed 등)은 꽃 생성기가 별칭으로 알아본다
    return d;
  } catch (e) { return null; }
}

// 스토리보드·시험용: 중간 화면을 바로 열어도 비어 보이지 않게 채워 둠 (?demo=1 또는 ?embed=1)
export function seedDemo(){
  setSuggested();
  update(s => {
    s.letter.to = '지우'; s.letter.text = '생일 축하해! 올해도 네가 웃는 날이 많았으면 좋겠어.';
    s.gift = { has: true, kind: 'cake', mystery: '', code: '', ask: '' };
    s.character.nickname = s.character.nickname || '하나';
  });
}
