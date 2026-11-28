// 회원 혜택 팝업: 넘겨 보는 4장(꽃다발 모음 · 꽃 도감 · 포토월 · 캐릭터 저장).
//  그림은 앱의 3D 무대로 직접 꾸민 장면을 구운 것(tools/bake_perks.py → public/perks/, index.json 에 장면 수·크기).
//  초당 4장으로 넘겨 낮은 프레임 GIF 처럼 움직이고, 포토월은 사진 한 줄을 같은 박자로 오른쪽으로 흘려 보낸다.
//  모양: 화면을 거의 꽉 채움, 테두리 없음. 위에 그림자 있는 민트 상자(그림 + 큰 제목) → 아래에 장 제목·설명 → 넘김 → [카카오로 시작하기]·[나중에]
//  지금은 유리돔의 '회원 혜택'에서만 연다(스타일 확인 뒤 로그인 버튼·비회원 보관·포토월·보관함 첫 진입에도 붙일 예정).
import { el, toast } from '../ui.js';
import { t } from '../strings.js';
import { sfx } from '../sound.js';
import { pixIcon } from './_kit.js';

const PAGES = ['shelf', 'book', 'wall', 'char'];
const FPS = 4;
const CSS = `
.pk-dim{position:fixed;inset:0;z-index:90;background:rgba(20,12,18,.55);display:flex;align-items:center;justify-content:center;padding:max(10px,env(safe-area-inset-top)) 10px max(10px,env(safe-area-inset-bottom));animation:pkfade .2s steps(3) both}
@keyframes pkfade{from{opacity:0}to{opacity:1}}
.pk-card{width:100%;max-width:340px;display:flex;flex-direction:column;background:#fffaf6;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.25);padding:12px 12px 12px;font-family:var(--font);color:var(--ink);animation:pkpop .28s steps(4) both}
@keyframes pkpop{from{transform:scale(.9)}to{transform:scale(1)}}
.pk-view{position:relative;flex:0 0 auto;height:min(52vh,380px);overflow:hidden;border-radius:12px;background:var(--bg);box-shadow:0 8px 18px rgba(40,25,30,.22);touch-action:pan-y}
.pk-head{position:absolute;left:0;right:0;top:10px;z-index:2;text-align:center;color:#fff;font-size:calc(var(--t-m) * var(--fs));text-shadow:0 2px 0 rgba(40,25,30,.28);pointer-events:none}
.pk-track{display:flex;height:100%;transition:transform .32s steps(6)}
.pk-page{flex:0 0 100%;height:100%;display:flex;align-items:center;justify-content:center;overflow:hidden}
.pk-img{position:relative;flex:0 0 auto;background-repeat:no-repeat;image-rendering:auto}
.pk-chips{position:absolute;left:6%;right:6%;bottom:7%;display:flex;flex-wrap:wrap;gap:5px;justify-content:center}
.pk-chips i{font-style:normal;font-size:calc(var(--t-xs) * var(--fs));padding:3px 8px 3px 5px;border-radius:var(--r-pill);background:#e6dde0;color:#a99aa0;border:2px solid #cfc3c7;display:inline-flex;align-items:center;gap:4px}
.pk-chips i u{width:9px;height:9px;border-radius:50%;background:#cfc3c7;flex:0 0 auto}
.pk-chips i.on{background:#fff;color:var(--ink);border-color:#2c2326;box-shadow:0 2px 0 #2c2326}
.pk-chips i.on u{background:var(--c);box-shadow:inset 0 0 0 1px rgba(0,0,0,.25)}   /* 켜지면 꽃 색 원(실제 꽃 고르기 화면처럼) */
.pk-pan{width:100%;height:100%;background-repeat:repeat-x;background-position:0 50%;image-rendering:auto}
.pk-txt{text-align:center;padding:12px 6px 0;flex:0 0 auto}
.pk-txt b{display:block;font-weight:400;font-size:calc(var(--t-l) * var(--fs));margin-bottom:4px}
.pk-txt span{display:block;font-size:calc(var(--t-s) * var(--fs));color:var(--muted);line-height:1.45;min-height:1.45em}
.pk-nav{display:flex;align-items:center;justify-content:center;gap:12px;margin:8px 0 10px;flex:0 0 auto}
.pk-nav button{background:none;border:0;padding:4px;color:var(--ink);cursor:pointer;display:flex}
.pk-dots{display:flex;gap:6px}
.pk-dots i{width:8px;height:8px;background:#d9ccd0}
.pk-dots i.on{background:#2c2326}
.pk-note{flex:0 0 auto;text-align:center;font-size:calc(var(--t-s) * var(--fs));color:#7a4a1c;background:#fff1d6;border-radius:var(--r-s);padding:6px 8px;margin:0 0 10px;line-height:1.4}
`;

let metaP = null;
const loadMeta = () => (metaP = metaP || fetch('/public/perks/index.json').then(r => (r.ok ? r.json() : {})).catch(() => ({})));

// start: 처음 보일 장('shelf'|'book'|'wall'|'char') — 상황에 맞는 장부터(예: 캐릭터 저장 → 'char'). note: 위쪽 상황 안내 한 줄(선택)
export async function openPerks({ onStart, start = 'shelf', note = '' } = {}){
  const meta = await loadMeta();
  const style = el('style', {}, CSS); document.head.append(style);
  let i = 0, auto = true, timer = 0, tick = 0, f = 0;
  const imgs = PAGES.map(k => { const m = meta[k] || {};
    return m.pan ? el('div', { class: 'pk-pan', style: { backgroundImage: `url(/public/perks/${k}.webp)` }, role: 'img', 'aria-label': t(`ui.perks.${k}T`) })
      : el('div', { class: 'pk-img', style: { backgroundImage: `url(/public/perks/${k}.webp)` }, role: 'img', 'aria-label': t(`ui.perks.${k}T`) },
        m.chips ? el('div', { class: 'pk-chips' }, ...m.chips.map(c => { const ch = el('i', {}, el('u'), c.name); if (c.color) ch.style.setProperty('--c', c.color); return ch; })) : null); });   // 꽃 도감: 꽃·소재가 들어오는 장면에 맞춰 종 버튼이 켜짐
  const track = el('div', { class: 'pk-track' }, ...imgs.map(im => el('div', { class: 'pk-page' }, im)));
  const view = el('div', { class: 'pk-view' }, el('div', { class: 'pk-head' }, t('ui.perks.title')), track);
  const title = el('b'), desc = el('span');
  const dots = el('div', { class: 'pk-dots' }, ...PAGES.map(() => el('i')));
  const go = (n, byHand) => { i = (n + PAGES.length) % PAGES.length; track.style.transform = `translateX(${-i * 100}%)`; [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
    title.textContent = t(`ui.perks.${PAGES[i]}T`); desc.textContent = t(`ui.perks.${PAGES[i]}D`); if (byHand){ auto = false; sfx.play('tab'); } };
  // 낮은 프레임 움직임: 초당 4장. 그림 칸 크기에 맞춰 장면 묶음을 늘이고 f 번째 장면을 보여 줌. 포토월은 한 줄을 조금씩 오른쪽으로
  const paint = () => {
    imgs.forEach((im, k) => { const m = meta[PAGES[k]] || {}, r = im.parentElement.getBoundingClientRect(); if (!r.width) return;
      if (m.pan){ const sw = m.w * r.height / m.h; im.style.backgroundSize = `${sw}px ${r.height}px`; im.style.backgroundPositionX = `${(f * r.height * 0.06) % sw}px`; }
      else { const n = m.frames || 1, pr = im.parentElement.getBoundingClientRect(), fw = Math.floor(Math.min(pr.width, pr.height * (m.w || 3) / (m.h || 4))), fh = Math.floor(fw * (m.h || 4) / (m.w || 3));   // 3:4 그림이 칸 안에 통째로(남는 곳은 같은 민트색)
        im.style.width = fw + 'px'; im.style.height = fh + 'px'; im.style.backgroundSize = `${fw * n}px ${fh}px`; im.style.backgroundPosition = `${-(f % n) * fw}px 0`;
        if (m.chips) [...im.querySelectorAll('.pk-chips i')].forEach((c, j) => { const on = m.chips[j].on != null && f % n >= m.chips[j].on; if (on !== c.classList.contains('on')) c.classList.toggle('on', on); }); } });
  };
  const nav = el('div', { class: 'pk-nav' },
    el('button', { 'aria-label': 'prev', onclick: () => go(i - 1, true) }, pixIcon('left', 16)), dots,
    el('button', { 'aria-label': 'next', onclick: () => go(i + 1, true) }, pixIcon('right', 16)));
  let sx = null; view.addEventListener('pointerdown', e => { sx = e.clientX; });   // 손으로 밀어 넘기기
  view.addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 30) go(i + (dx < 0 ? 1 : -1), true); });
  const close = () => { clearInterval(timer); clearInterval(tick); dim.remove(); style.remove(); removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  const card = el('div', { class: 'pk-card', onclick: e => e.stopPropagation() }, note ? el('div', { class: 'pk-note' }, note) : null, view, el('div', { class: 'pk-txt' }, title, desc), nav,
    el('button', { class: 'btn big primary', style: { width: '100%', flex: '0 0 auto' }, onclick: () => { close(); if (onStart) onStart(); else toast(t('ui.app.loginSoon')); } }, t('ui.perks.start')),
    el('button', { class: 'btn big', style: { width: '100%', marginTop: '8px', flex: '0 0 auto' }, onclick: close }, t('ui.perks.later')));
  const dim = el('div', { class: 'pk-dim', onclick: close }, card);
  document.body.append(dim); addEventListener('keydown', onKey); sfx.play('reveal');
  go(Math.max(0, PAGES.indexOf(start))); requestAnimationFrame(paint);
  tick = setInterval(() => { f++; paint(); }, 1000 / FPS);
  timer = setInterval(() => { if (auto) go(i + 1); }, 4500);   // 손대기 전까지 저절로 넘어감
  return close;
}
