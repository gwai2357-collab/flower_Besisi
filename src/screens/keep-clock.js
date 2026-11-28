// 받은 꽃의 보관 기간: 받은 날부터 7일 안에 계정을 만들면 전부(꽃다발·편지·보이스메모) 보관,
//  7~10일 사이에 만들면 꽃다발만(편지·보이스메모는 지워짐), 10일이 지나면 복구 불가.
//  '받은 날' = 이 기기에서 그 선물을 처음 연 때(localStorage). 서버가 생기면 받은 기록(receipts)의 시각으로 바꾸면 된다(docs/handoff-server-v1.md).
//  시험: 개발 모드에서 ?age=8 (지난 날수)
import { el } from '../ui.js';
import { t } from '../strings.js';
import { devQ } from '../devgate.js';

export const FULL_DAYS = 7, LAST_DAYS = 10;
const DAY = 864e5, KEY = 'besisi.recvAt.';

const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
// 선물마다 처음 연 시각(짧은 링크면 그 id, 아니면 내용으로 만든 값)
export function receivedAt(d){
  const sid = (location.pathname.match(/^\/g\/([A-Za-z0-9]+)/) || [])[1];
  const key = KEY + (sid || hash(JSON.stringify([d && d.items, d && d.letter && d.letter.text, d && d.from && d.from.nick])));
  if (devQ.has('age')) return Date.now() - (+devQ.get('age') || 0) * DAY;   // 시험용
  let v = 0; try { v = +localStorage.getItem(key) || 0; if (!v){ v = Date.now(); localStorage.setItem(key, String(v)); } } catch (e) { v = Date.now(); }
  return v;
}
// { phase: 'full' | 'bouquet' | 'gone', leftMs(다음 경계까지), daysLeft(올림) }
export function keepInfo(t0){
  const age = Date.now() - t0, phase = age < FULL_DAYS * DAY ? 'full' : age < LAST_DAYS * DAY ? 'bouquet' : 'gone';
  const leftMs = Math.max(0, (phase === 'full' ? FULL_DAYS : LAST_DAYS) * DAY - age);
  return { phase, leftMs, daysLeft: Math.ceil(leftMs / DAY), day: Math.min(LAST_DAYS - 1, Math.floor(age / DAY)) };   // day: 받은 뒤 지난 날(0~9)
}
// 유리돔 김 서림: 하루 단위로 짙어지고 마지막 날(10일째)은 진하게
export const frostForDay = day => [0, 0.06, 0.12, 0.2, 0.28, 0.36, 0.46, 0.58, 0.74, 1][Math.max(0, Math.min(LAST_DAYS - 1, day))];
export function fmtLeft(ms){
  const d = Math.floor(ms / DAY), h = Math.floor(ms % DAY / 36e5), m = Math.floor(ms % 36e5 / 6e4);
  return d ? t('ui.keep.dh', { d, h }) : h ? t('ui.keep.hm', { h, m }) : t('ui.keep.m', { m: Math.max(1, m) });
}

// 유리돔 위에 떠 있는 남은 보관 시간 표시. place(x, y): 화면 좌표(돔 꼭대기)로 옮김
export function keepBadge(root, t0){
  const main = el('b'), sub = el('small'), box = el('div', { class: 'keep-badge' }, main, sub);
  const style = el('style', {}, `.keep-badge{position:absolute;z-index:2;transform:translate(-50%,-100%);pointer-events:none;text-align:center;background:#fffaf6;color:var(--ink);border:2px solid #2c2326;box-shadow:0 3px 0 #2c2326;border-radius:var(--r-s);padding:4px 10px 5px;white-space:nowrap;font-family:var(--font)}
.keep-badge b{display:block;font-weight:400;font-size:calc(var(--t-s) * var(--fs))}
.keep-badge small{display:block;font-size:calc(var(--t-xs) * var(--fs));color:var(--muted);margin-top:1px}
.keep-badge small:empty{display:none}
.keep-badge.bouquet{background:#fff1d6}`);
  root.append(style, box);
  const paint = () => { const k = keepInfo(t0); box.classList.toggle('bouquet', k.phase === 'bouquet');
    main.textContent = k.phase === 'full' ? t('ui.keep.full', { left: fmtLeft(k.leftMs) }) : t('ui.keep.bouquet', { left: fmtLeft(k.leftMs) });
    sub.textContent = k.phase === 'bouquet' ? t('ui.keep.bouquetSub') : ''; return k; };
  paint(); const timer = setInterval(paint, 30000);
  return { info: () => keepInfo(t0), place: (x, y) => { box.style.left = Math.round(x) + 'px'; box.style.top = Math.round(y) + 'px'; }, dispose: () => { clearInterval(timer); box.remove(); style.remove(); } };
}
