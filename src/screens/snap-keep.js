// 받은 감사 스냅을 보관함 포토월에 붙이기(1:1 답례 스냅·단체 감사 스냅 받기 화면이 함께 씀).
//  · 회원: 스냅을 여는 순간 자동으로 포토월에 붙고 "포토월에 붙였어요" 안내 + '포토월 보러 가기'
//  · 비회원: '포토월에 붙이기' 버튼 → 로그인 안내. 붙일 사진은 이 기기에 '대기'로 두고, 로그인(회원)이 되면 그때 붙는다
//  지금은 서버가 없어 이 기기(localStorage)에 작은 정지 사진으로 저장한다. 서버가 생기면 keep()/remove() 를 서버 저장으로 바꾸면 된다.
import { el, toast } from '../ui.js';
import { t } from '../strings.js';
import { state, update } from '../state.js';
import { openPerks } from './perks.js';

const KEY = 'besisi.keptSnaps', PENDING = 'besisi.pendingSnaps', MAX = 16;
const read = k => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };

// 보내는 쪽이 마지막으로 만든 1:1 답례 스냅(받는 쪽 화면이 이걸로 다시 찍는다. 서버가 생기면 링크로 받아 옴)
export const sentSnap = { one: null };

export const keptSnaps = () => read(KEY);   // [{ id, at, kind: 'one'|'group', w, h, img(jpeg dataURL) }] 최근 것이 앞
export function keep(item){ const l = read(KEY).filter(x => x.id !== item.id); l.unshift(item); while (l.length > MAX) l.pop(); return write(KEY, l); }
export function unkeep(id){ write(KEY, read(KEY).filter(x => x.id !== id)); }
export const isKept = id => read(KEY).some(x => x.id === id);
// 비회원이 '붙이기'를 누른 사진: 로그인하면 붙는다
function addPending(item){ const l = read(PENDING).filter(x => x.id !== item.id); l.unshift(item); while (l.length > 4) l.pop(); write(PENDING, l); }
export function flushPending(){ if (!state.member) return 0; const l = read(PENDING); l.slice().reverse().forEach(keep); write(PENDING, []); return l.length; }
export function setMember(on){ update(s => { s.member = !!on; }); const n = flushPending(); if (n) toast(t('ui.snapKeep.flushed', { n })); }

// 엔진 정지 사진(url) → 포토월용 작은 JPEG(높이 520px)
export async function stillToItem(url, kind, id){
  const im = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = url; }); if (!im) return null;
  const k = Math.min(1, 520 / im.height), w = Math.round(im.width * k), h = Math.round(im.height * k), cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, h);
  return { id, at: Date.now(), kind, w, h, img: cv.toDataURL('image/jpeg', 0.86) };
}

// 받는 화면 하단바의 포토월 줄. getItem(): 붙일 사진을 만들어 주는 함수(엔진에서 정지 사진을 받아 옴)
export function keepUi(ctx, getItem, id){
  const box = el('div', {});
  const draw = () => {
    if (isKept(id)) box.replaceChildren(el('button', { class: 'btn big primary', style: { width: '100%' }, onclick: () => ctx.go('receive-4-box', { tab: 'wall' }) }, t('ui.snapKeep.see')),
      el('p', { class: 'note', style: { margin: '4px 0 8px', textAlign: 'center' } }, t('ui.snapKeep.kept')));
    else box.replaceChildren(el('button', { class: 'btn big primary', style: { width: '100%', marginBottom: '8px' }, onclick: async () => {
      const it = await getItem(); if (!it) return toast(t('ui.snap.toast05'));
      if (state.member){ keep(it); toast(t('ui.snapKeep.keptToast')); draw(); }
      else { addPending(it); openPerks({ start: 'wall', note: t('ui.snapKeep.loginFirst') }); }   // 비회원: 회원 혜택 팝업(포토월부터)
    } }, t('ui.snapKeep.add')));
  };
  // 회원은 열자마자 자동으로 붙인다(사진이 준비되면 auto() 를 부름)
  const auto = async () => { if (!state.member || isKept(id)) return; const it = await getItem(); if (it && keep(it)){ toast(t('ui.snapKeep.keptToast')); draw(); } };
  draw();
  return { el: box, auto, draw };
}
