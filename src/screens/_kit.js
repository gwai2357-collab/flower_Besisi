// 화면에서 같이 쓰는 부품: 위쪽 말풍선 + 가운데 빈 자리(3D) + 아래 패널. 절대 위치 대신 세로로 쌓는다.
import { el } from '../ui.js';
import { bubble } from '../scene3d/cloud.js';
import { sfx } from '../sound.js';
import { t } from '../strings.js';

// 반환: { top, say(text), spacer, addSheet(children, opts), float(el) }
export function layout(ctx, bubbleText){
  const b = bubble(bubbleText || '');
  const top = el('div', { class: 'row', style: { justifyContent: 'center', padding: '4px var(--gutter) 0', minHeight: '0', pointerEvents: 'none' } }, bubbleText ? b : null);   // 말풍선 줄은 빈 곳의 터치를 가로채지 않는다(3D 확대·회전 손가락이 말풍선 줄에 막히지 않게)
  b.style.pointerEvents = 'auto';
  const spacer = el('div', { class: 'spacer' });
  ctx.root.append(top, spacer);
  let sheetEl = null, ro = null, mo = null, offTap = null, floats = [], barEl = null, paintBarRef = null, leaveCompactRef = null;
  const placeFloats = () => floats.forEach(f => { f.style.bottom = (sheetEl ? sheetEl.offsetHeight : 0) + Number(f.dataset.gap ?? 6) + 'px'; });   // data-gap: 패널과의 간격(px). 책갈피처럼 붙이려면 -1
  return {
    top, spacer, bubbleEl: b,
    say(text){ b.say(text); if (!b.isConnected) top.append(b); },
    // 패널 위 왼쪽에 붙어서 패널과 함께 위아래로 움직이는 요소(되돌리기 아이콘 등)
    float(node){ node.classList.add('sheet-float'); ctx.root.append(node); floats.push(node); placeFloats(); return node; },
    // 아래 패널을 붙인다. 3D는 패널이 가린 만큼 위로 올라온다.
    // 패널 내리기: 손잡이를 누르거나 아래로 드래그하거나, (tapCollapse) 3D를 탭하면 완전히 내려가고(손잡이만 남음) 3D(fitable)가 커진다. 손잡이를 위로 끌거나 누르면 다시 올라온다.
    // tapCollapse: true면 3D 아무 데나 탭하면 내려감, 함수 (e) => bool 이면 그 함수가 true일 때만(예: 캐릭터를 눌렀을 때만). tapExpand: 내려가 있을 때 3D 아무 데나 탭하면 다시 올라옴.
    addSheet(children, { tall = false, grab = true, tapCollapse = true, tapExpand = true, scrollCompact = true } = {}){
      let compact = false;   // 스크롤로 넓어진 상태
      const leaveCompact = () => { compact = false; sheetEl.classList.remove('compact'); ctx.stage.setFit(1); };   // 넓어진 패널을 원래 크기로(내용이 짧아 스크롤로는 못 돌아가는 경우를 위해 손잡이·탭으로도)
      const setCollapsed = c => { if (c && compact) leaveCompact(); /* 넓어진 상태에서도 밖을 한 번 누르면 바로 내려간다 */ const was = sheetEl.classList.contains('collapsed'); sheetEl.classList.toggle('collapsed', c); ctx.stage.setFit(c ? 1.3 : 1); if (was && !c) dispatchEvent(new Event('sheetreturn')); };   // 하단바가 돌아오면 main.js 가 음량을 화면 기본으로 되돌림
      leaveCompactRef = () => { if (compact) leaveCompact(); };
      const grabBtn = grab ? el('button', { class: 'grab', 'aria-label': 'panel' }) : null;
      sheetEl = el('div', { class: 'sheet' + (tall ? ' tall' : '') }, grabBtn, children);
      if (grabBtn){
        let y0 = null, moved = false;
        grabBtn.addEventListener('pointerdown', e => { y0 = e.clientY; moved = false; grabBtn.setPointerCapture(e.pointerId); });
        grabBtn.addEventListener('pointermove', e => { if (y0 == null) return; const dy = e.clientY - y0; if (Math.abs(dy) > 14) moved = true;
          if (dy > 24) { if (tall) sheetEl.classList.remove('tall'); else setCollapsed(true); y0 = e.clientY; } else if (dy < -24) { if (tall) sheetEl.classList.add('tall'); else setCollapsed(false); y0 = e.clientY; } });
        grabBtn.addEventListener('pointerup', () => { if (!moved){ if (tall) sheetEl.classList.toggle('tall'); else setCollapsed(!sheetEl.classList.contains('collapsed')); } y0 = null; });
      }
      if ((tapCollapse || tapExpand) && grab && !tall) offTap = ctx.stage.onTap(e => {
        if (sheetEl.classList.contains('collapsed')){ if (tapExpand) setCollapsed(false); }
        else if (tapCollapse && (typeof tapCollapse !== 'function' || tapCollapse(e))) setCollapsed(true);
      });
      ctx.root.append(sheetEl);
      // 스크롤을 내리면(비슷한 구성의 화면 모두 같은 규칙): 패널이 위로 올라와 넓어지고(compact) 3D(fitable)는 조금 작아진다. 맨 위로 올리면 원래대로.
      if (scrollCompact && !tall) sheetEl.addEventListener('scroll', () => {
        if (sheetEl.classList.contains('collapsed')) return;
        const over = sheetEl.scrollHeight - sheetEl.clientHeight, long = over > sheetEl.clientHeight * 0.55 + 10;   // 넘치는 양 / 넓어진 뒤에도 스크롤이 남을 만큼 긴 내용인가
        // 하단바 규칙(모든 화면 공통): 긴 내용만, 조금(50px) 내리면 넓어진다. 짧은 내용은 넓어지자마자 맨 위로 되돌아가 계속 오르락내리락하므로 넓히지 않는다.
        // 되돌아오는 경계(6px)를 따로 둬서 떨리지 않게 하고, 넓어진 뒤 넘침이 없어 스크롤이 안 되면 그대로 유지한다.
        const want = compact ? (sheetEl.scrollTop > 6 || over <= 8) : (long && sheetEl.scrollTop > 50); if (want === compact) return;
        compact = want; sheetEl.classList.toggle('compact', compact); ctx.stage.setFit(compact ? 0.82 : 1);
      }, { passive: true });
      // 스크롤이 있는 패널은 늘 오른쪽에 스크롤 막대를 보여 줘서 아래에 더 있다는 걸 알린다(폰은 기본 막대가 스크롤할 때만 잠깐 보이므로 따로 그림)
      const bar = el('div', { class: 'sheet-bar' }, el('i')); ctx.root.append(bar);
      let barRaf = 0, paintNow = null;
      const paintBar = () => { if (barRaf) return; barRaf = requestAnimationFrame(() => { barRaf = 0; paintNow && paintNow(); }); };   // 한 프레임에 한 번만(레이아웃 읽기·쓰기가 겹치지 않게)
      paintNow = () => {
        const r = sheetEl.getBoundingClientRect(), over = sheetEl.scrollHeight - sheetEl.clientHeight > 2 && !sheetEl.classList.contains('collapsed');
        bar.style.display = over ? 'block' : 'none'; if (!over) return;
        const top = r.top + 26, h = Math.max(20, r.height - 40), k = sheetEl.clientHeight / sheetEl.scrollHeight, th = Math.max(22, h * k), room = sheetEl.scrollHeight - sheetEl.clientHeight;
        bar.style.top = top + 'px'; bar.style.height = h + 'px'; bar.style.right = Math.max(2, innerWidth - r.right + 3) + 'px';
        bar.firstChild.style.height = th + 'px'; bar.firstChild.style.transform = `translateY(${(h - th) * (sheetEl.scrollTop / room)}px)`;
      };
      sheetEl.addEventListener('scroll', paintBar, { passive: true });
      mo = new MutationObserver(paintBar); mo.observe(sheetEl, { childList: true, subtree: true, characterData: true });
      barEl = bar; paintBarRef = paintBar; setTimeout(paintBar, 0);
      ro = new ResizeObserver(() => { ctx.stage.setInset(Math.max(0, sheetEl.offsetHeight - 24)); placeFloats(); paintBar(); }); ro.observe(sheetEl);
      return sheetEl;
    },
    // 붙여 둔 아래 패널을 치운다(같은 화면에서 패널을 바꿔 달 때: 받기 바라보기에서 소포를 열면)
    // 스크롤로 넓어져 있던 하단바를 원래 크기로(탭을 바꿔 내용이 짧아지면 스크롤이 없어 저절로는 못 돌아오므로)
    resetCompact(){ if (sheetEl){ sheetEl.scrollTop = 0; leaveCompactRef && leaveCompactRef(); } },
    removeSheet(){ ro?.disconnect(); mo?.disconnect(); barEl?.remove(); offTap?.(); offTap = null; sheetEl?.remove(); sheetEl = null; ctx.stage.setInset(0); ctx.stage.setFit(1); },
    dispose(){ ro?.disconnect(); mo?.disconnect(); barEl?.remove(); offTap?.(); ctx.stage.setInset(0); },
  };
}

// 네모 픽셀 아이콘(마이크·T·연필·체크): rows 문자열 배열 → SVG 노드. 다른 아이콘(되돌리기 등)과 같은 분위기.
const PIX = {
  mic:   ['....1111....', '...111111...', '...111111...', '...111111...', '...111111...', '1..111111..1', '1...1111...1', '.1........1.', '..11....11..', '....1111....', '.....11.....', '...111111...'],
  t:     ['............', '.1111111111.', '.1111111111.', '....1111....', '....1111....', '....1111....', '....1111....', '....1111....', '....1111....', '....1111....', '............', '............'],
  pen:   ['........22..', '.......2222.', '......3333..', '.....1111...', '....1111....', '...1111.....', '..1111......', '.1111.......', '.11.........', '............', '.11.....11..', '..111111....'],   // 연필 밑으로 그려지고 있는 선(물결)   // 2=지우개(연한), 3=금속 띠(중간), 1=몸통, 끝은 뾰족한 펜심
  x:     ['............', '.11......11.', '..11....11..', '...11..11...', '....1111....', '.....11.....', '....1111....', '...11..11...', '..11....11..', '.11......11.', '............', '............'],
  check: ['............', '..........11', '.........111', '........111.', '1......111..', '11....111...', '111..111....', '.111111.....', '..1111......', '...11.......', '............', '............'],
  // 화살표·재생·복사·공유·QR·자물쇠·주사위·내려받기: 이모지·글자 기호 대신 쓰는 같은 분위기의 픽셀 아이콘(모두 모양을 코드로 만들어 붙임)
  right   : ['............', '..11........', '..1111......', '..111111....', '..11111111..', '..111111....', '..1111......', '..11........', '............'],
  left    : ['............', '........11..', '......1111..', '....111111..', '..11111111..', '....111111..', '......1111..', '........11..', '............'],
  up      : ['............', '.....11.....', '....1111....', '...111111...', '..11111111..', '............', '............', '............'],
  down    : ['............', '..11111111..', '...111111...', '....1111....', '.....11.....', '............', '............', '............'],
  play    : ['............', '..11........', '..1111......', '..111111....', '..11111111..', '..111111....', '..1111......', '..11........', '............'],
  copy    : ['............', '....1111111.', '....1.....1.', '....1.....1.', '.1111111..1.', '.1.....1..1.', '.1.....1..1.', '.1.....1111.', '.1.....1....', '.1.....1....', '.1111111....', '............'],
  share   : ['............', '.....11.....', '....1111....', '...111111...', '..11111111..', '.....11.....', '.....11.....', '.....11.....', '.1...11...1.', '.1........1.', '.1111111111.', '............'],
  qr      : ['............', '.1111..1111.', '.1111..1111.', '.1111..1111.', '.1111..1111.', '............', '............', '.1111..1.1..', '.1111...1.1.', '.1111..1.1..', '.1111...1.1.', '............'],
  lock    : ['............', '...111111...', '..11....11..', '..11....11..', '..11....11..', '.1111111111.', '.1111111111.', '.1111..1111.', '.1111..1111.', '.1111111111.', '.1111111111.', '............'],
  dice    : ['............', '.1111111111.', '.1........1.', '.1.11..11.1.', '.1.11..11.1.', '.1...11...1.', '.1...11...1.', '.1.11..11.1.', '.1.11..11.1.', '.1........1.', '.1111111111.', '............'],
  gift    : ['...11..11...', '....1111....', '111111111111', '1....11....1', '111111111111', '.1....11..1.', '.1....11..1.', '.1....11..1.', '.1....11..1.', '.1....11..1.', '.1111111111.', '............'],
  clock   : ['....1111....', '..11....11..', '.1........1.', '.1...1....1.', '1....1.....1', '1....111...1', '1..........1', '.1........1.', '.1........1.', '..11....11..', '....1111....', '............'],
  people  : ['............', '..11....11..', '.1111..1111.', '.1111..1111.', '..11....11..', '............', '.1111..1111.', '111111111111', '111111111111', '111111111111', '............', '............'],
  download: ['............', '.....11.....', '.....11.....', '.....11.....', '.....11.....', '..11111111..', '...111111...', '....1111....', '.....11.....', '.1........1.', '.1111111111.', '............'],
};
export const pixIcon = (name, size = 20) => { const rows = PIX[name], s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');   /* 숫자 2·3 은 연한 색(지우개·띠) */ s.setAttribute('viewBox', `0 0 12 ${rows.length}`); s.setAttribute('width', size); s.setAttribute('height', size * rows.length / 12); s.setAttribute('shape-rendering', 'crispEdges'); s.setAttribute('fill', 'currentColor'); s.setAttribute('aria-hidden', 'true');
  for (const [ch, op] of [['1', 1], ['2', 0.35], ['3', 0.6]]){ const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('opacity', op); p.setAttribute('d', rows.map((r, y) => [...r].map((v, x) => v === ch ? `M${x} ${y}h1v1h-1z` : '').join('')).join('')); s.append(p); }
  return s; };
// 버튼 안에 '아이콘 + 글자'를 넣을 때: el('button', props, ...ic('dice', '섞기'))
export const ic = (name, text, size = 14) => [pixIcon(name, size), ' ' + text];
// 동그라미 i 아이콘 SVG(문자열)
export const INFO_SVG = '<svg viewBox="0 0 12 12" width="22" height="22" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true"><path fill-rule="evenodd" d="M4 0h4l4 4v4l-4 4H4L0 8V4zM4 1 1 4v4l3 3h4l3-3V4L8 1z"/><path d="M5 2h2v2H5zM4 5h3v4h1v1H4V9h1V6H4z"/></svg>';

// 동그라미 i 를 노드로(글자 ⓘ 대신): infoNode(14) / 글자와 함께: ...infoIc('회원 혜택')
export const infoNode = (size = 14) => { const s = document.createElement('span'); s.innerHTML = INFO_SVG; const v = s.firstChild; v.setAttribute('width', size); v.setAttribute('height', size); s.style.cssText = 'display:inline-block;line-height:0;vertical-align:-2px'; return s; };
export const infoIc = (text, size = 14) => [infoNode(size), ' ' + text];
// 되돌리기 아이콘(네모 픽셀로 그린 ↶). 글자 대신 쓴다: undoIcon() → 버튼 안에 넣을 SVG 노드
const UNDO_ROWS = ['..1.........', '.111........', '11111111111.', '.111......11', '..1.......11', '..........11', '.........11.', '...11111111.', '....1111....'];
export const undoIcon = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 12 9'); s.setAttribute('width', '22'); s.setAttribute('height', '17'); s.setAttribute('shape-rendering', 'crispEdges'); s.setAttribute('fill', 'currentColor'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', UNDO_ROWS.map((r, y) => [...r].map((v, x) => v === '1' ? `M${x} ${y}h1v1h-1z` : '').join('')).join('')); s.append(p); return s; };

// 동그란 픽셀 − 버튼(다른 아이콘처럼 네모 픽셀로 그린 원): 안은 흰색, 윤곽·막대는 먹색
const MINUS_SVG = '<svg viewBox="0 0 12 12" width="20" height="20" shape-rendering="crispEdges" aria-hidden="true"><path fill="#fff" d="M4 0h4l4 4v4l-4 4H4L0 8V4z"/><path fill="currentColor" fill-rule="evenodd" d="M4 0h4l4 4v4l-4 4H4L0 8V4zM4 1 1 4v4l3 3h4l3-3V4L8 1z"/><path fill="currentColor" d="M3 5h6v2H3z"/></svg>';
// '확정하시겠습니까? 예 아니오' 구름 팝업(캐릭터 꾸미기와 같은 모양): anchor 버튼 위에 작은 말풍선이 뜨고, 예를 누르면 onYes. 반환: 닫기 함수
export function askConfirm(ctx, anchor, onYes, { text = t('send.character.ask'), below = false, onClose } = {}){   // below: 버튼 아래쪽에 뜸(위쪽 버튼용)
  const el0 = bubble(`${text}<button class="btn" data-a="y">${t('send.character.yes')}</button><button class="btn" data-a="n">${t('send.character.no')}</button>`, { small: true });
  el0.classList.add('mini', 'ask'); el0.style.visibility = 'hidden'; ctx.root.append(el0);
  let raf = 0, open = true;
  const close = () => { if (!open) return; open = false; cancelAnimationFrame(raf); el0.dismiss(); onClose && onClose(); };
  el0.addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (!b) return; close(); if (b.dataset.a === 'y') onYes(); });
  const place = first => {
    if (!open) return; const r = anchor.getBoundingClientRect(), cx = r.left + r.width / 2, tx = cx, ty = r.top + r.height * (below ? 0.75 : 0.25), half = (text.length * 12 + 120) / 2, bx = Math.min(innerWidth - half - 8, Math.max(half + 8, cx + 40)), by = below ? ty + 62 : ty - 62, vd = below ? 1 : -1;
    if (first){ el0.snapTo(bx, by, tx, ty, vd); el0.style.visibility = ''; el0.setMini(false); sfx.play('snapTick'); } else el0.setFollow(bx, by, tx, ty, vd);
    raf = requestAnimationFrame(() => place(false));
  };
  requestAnimationFrame(() => place(true));
  return close;
}

export const chip = (label, { dot, on, cls = '', onclick, info, minus } = {}) =>
  el('span', { class: 'chip ' + cls, onclick, style: { cursor: 'pointer' } }, dot ? el('i', { class: 'dot', style: { background: dot } }) : null, label,
    minus ? (() => { const b = el('button', { class: 'minus', 'aria-label': 'remove', onclick: e => { e.stopPropagation(); minus(); } }); b.innerHTML = MINUS_SVG; return b; })() : null,
    info ? el('button', { class: 'info', 'aria-label': 'info', onclick: e => { e.stopPropagation(); info(); } }, infoNode(12)) : null);
