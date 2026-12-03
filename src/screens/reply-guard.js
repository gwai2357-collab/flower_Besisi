// 답례 시작 · 답례의 답례 막기.
//  · 답례 링크에는 '어떤 선물에 대한 답례인지'(re)를 담는다: 짧은 링크로 받았으면 그 id, 아니면 받은 내용으로 만든 값.
//  · 답례로 받은 선물(d.reply)에는 다시 답례할 수 없다 → 안내 + [보관함에 보관하기](회원은 보관함, 비회원은 회원 혜택 팝업)
import { el } from '../ui.js';
import { t } from '../strings.js';
import { sfx } from '../sound.js';
import { state, setMode, update } from '../state.js';
import { openPerks } from './perks.js';

const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return 'h' + (h >>> 0).toString(36); };
// 지금 받고 있는 선물을 가리키는 값(답례 링크의 re)
export function giftRef(d){
  const sid = (location.pathname.match(/^\/g\/([A-Za-z0-9]+)/) || [])[1];
  if (sid) return sid;
  const code = (location.hash.match(/[#&]r=([^&]+)/) || [])[1];
  return code ? hash(code) : d ? hash(JSON.stringify([d.items, d.from && d.from.nick])) : null;
}

// 한 송이 답례 시작. d: 받은 선물 데이터(답례로 받은 것이면 막고 안내)
export function startReply(ctx, d, extra = null){
  if (d && d.reply) return guard(ctx);
  setMode('single');
  update(s => { s.reply = true; s.replyTo = giftRef(d); s.replyHeld = d && d.items && d.items.length ? { items: d.items, wrap: d.wrap, deco: { ...(d.deco || {}), ...(d.lv >= 2 ? {} : { legacyLayout: true }) }, single: d.mode === 'single' } : null; if (extra) extra(s); });   // replyHeld: 답례 캐릭터가 들고 있을 받은 꽃다발
  ctx.go('send-1-flowers');
}

// 답례의 답례: 안내 + 보관함에 보관하기
const CSS = `.rg-dim{position:fixed;inset:0;z-index:90;background:rgba(20,12,18,.55);display:flex;align-items:center;justify-content:center;padding:16px;animation:rgfade .2s steps(3) both}
@keyframes rgfade{from{opacity:0}to{opacity:1}}
.rg-card{width:min(88vw,320px);background:#fffaf6;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.25);padding:18px 14px 12px;text-align:center;font-family:var(--font);color:var(--ink)}
.rg-card b{display:block;font-weight:400;font-size:calc(var(--t-m) * var(--fs));margin-bottom:6px}
.rg-card p{margin:0 0 14px;font-size:calc(var(--t-s) * var(--fs));color:var(--muted);line-height:1.5}`;
export function guard(ctx){
  const style = el('style', {}, CSS); document.head.append(style); sfx.play('snapTick');
  const close = () => { dim.remove(); style.remove(); };
  const card = el('div', { class: 'rg-card', onclick: e => e.stopPropagation() },
    el('b', {}, t('ui.replyGuard.title')), el('p', {}, t('ui.replyGuard.body')),
    el('button', { class: 'btn big primary', style: { width: '100%' }, onclick: () => { close(); if (state.member) ctx.go('receive-4-box'); else openPerks({ start: 'shelf', note: t('ui.replyGuard.note') }); } }, t('ui.replyGuard.keep')),
    el('button', { class: 'btn big', style: { width: '100%', marginTop: '8px' }, onclick: close }, t('common.close')));
  const dim = el('div', { class: 'rg-dim', onclick: close }, card);
  document.body.append(dim);
}
