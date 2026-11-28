// 회원 혜택 팝업: 넘겨 보는 3장(꽃다발 모음 · 꽃 도감 · 포토월). 그림은 실제 보관함 화면을 구운 것(tools/bake_perks.py → public/perks/)이고
//  4장면을 초당 약 3장으로 돌려 GIF 처럼 조금씩 움직인다. 아래 [카카오로 시작하기](진한) · [나중에](흰색).
//  지금은 유리돔의 '회원 혜택'에서만 연다(스타일 확인 뒤 로그인 버튼·비회원 보관·포토월·보관함 첫 진입에도 붙일 예정).
import { el, toast } from '../ui.js';
import { t } from '../strings.js';
import { sfx } from '../sound.js';
import { pixIcon } from './_kit.js';

const PAGES = ['shelf', 'book', 'wall'];
const CSS = `
.pk-dim{position:fixed;inset:0;z-index:90;background:rgba(20,12,18,.58);display:flex;align-items:center;justify-content:center;padding:16px;animation:pkfade .2s steps(3) both}
@keyframes pkfade{from{opacity:0}to{opacity:1}}
.pk-card{width:min(92vw,360px);background:#fffaf6;border:3px solid #2c2326;border-radius:var(--r-s);box-shadow:0 5px 0 #2c2326;padding:14px 14px 12px;font-family:var(--font);color:var(--ink);animation:pkpop .28s steps(4) both}
@keyframes pkpop{from{transform:scale(.86)}to{transform:scale(1)}}
.pk-head{text-align:center;font-size:calc(var(--t-m) * var(--fs));margin:2px 0 10px}
.pk-view{position:relative;overflow:hidden;border:2px solid #2c2326;border-radius:6px;background:var(--bg);touch-action:pan-y}
.pk-track{display:flex;transition:transform .32s steps(6)}
.pk-page{flex:0 0 100%}
.pk-img{width:100%;aspect-ratio:780/560;background-size:400% 100%;background-repeat:no-repeat;image-rendering:pixelated;animation:pkanim 1.3s steps(4) infinite}
@keyframes pkanim{from{background-position:0% 0}to{background-position:133.333% 0}}
.pk-txt{text-align:center;padding:10px 6px 2px}
.pk-txt b{display:block;font-weight:400;font-size:calc(var(--t-m) * var(--fs));margin-bottom:4px}
.pk-txt span{display:block;font-size:calc(var(--t-s) * var(--fs));color:var(--muted);line-height:1.45}
.pk-nav{display:flex;align-items:center;justify-content:center;gap:12px;margin:8px 0 10px}
.pk-nav button{background:none;border:0;padding:4px;color:var(--ink);cursor:pointer;display:flex}
.pk-dots{display:flex;gap:6px}
.pk-dots i{width:8px;height:8px;background:#d9ccd0}
.pk-dots i.on{background:#2c2326}
`;

export function openPerks({ onStart } = {}){
  const style = el('style', {}, CSS); document.head.append(style);
  let i = 0, auto = true, timer = 0;
  const pages = PAGES.map(k => el('div', { class: 'pk-page' },
    el('div', { class: 'pk-img', style: { backgroundImage: `url(/public/perks/${k}.webp)` }, role: 'img', 'aria-label': t(`ui.perks.${k}T`) }),
    el('div', { class: 'pk-txt' }, el('b', {}, t(`ui.perks.${k}T`)), el('span', {}, t(`ui.perks.${k}D`)))));
  const track = el('div', { class: 'pk-track' }, ...pages), view = el('div', { class: 'pk-view' }, track);
  const dots = el('div', { class: 'pk-dots' }, ...PAGES.map(() => el('i')));
  const go = (n, byHand) => { i = (n + PAGES.length) % PAGES.length; track.style.transform = `translateX(${-i * 100}%)`; [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i)); if (byHand){ auto = false; sfx.play('tab'); } };
  const nav = el('div', { class: 'pk-nav' },
    el('button', { 'aria-label': 'prev', onclick: () => go(i - 1, true) }, pixIcon('left', 16)), dots,
    el('button', { 'aria-label': 'next', onclick: () => go(i + 1, true) }, pixIcon('right', 16)));
  // 손으로 밀어 넘기기
  let sx = null; view.addEventListener('pointerdown', e => { sx = e.clientX; });
  view.addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 30) go(i + (dx < 0 ? 1 : -1), true); });
  const close = () => { clearInterval(timer); dim.remove(); style.remove(); removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  const card = el('div', { class: 'pk-card', onclick: e => e.stopPropagation() },
    el('div', { class: 'pk-head' }, t('ui.perks.title')), view, nav,
    el('button', { class: 'btn big primary', style: { width: '100%' }, onclick: () => { close(); if (onStart) onStart(); else toast(t('ui.app.loginSoon')); } }, t('ui.perks.start')),
    el('button', { class: 'btn big', style: { width: '100%', marginTop: '8px' }, onclick: close }, t('ui.perks.later')));
  const dim = el('div', { class: 'pk-dim', onclick: close }, card);
  document.body.append(dim); addEventListener('keydown', onKey); sfx.play('reveal');
  go(0); timer = setInterval(() => { if (auto) go(i + 1); }, 3500);   // 손대기 전까지 저절로 넘어감
  return close;
}
