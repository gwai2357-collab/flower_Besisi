// 개발 조절 패널(스튜디오 /studio-k7m2/ 에서 개발 모드를 켜면): 배경색, PS1 해상도·흔들림, 아무 화면으로 건너뛰기
import { el } from './ui.js';
import { t } from './strings.js';
import { registry, go, current } from './router.js';
import { state, seedDemo, update } from './state.js';
import { together } from './screens/together-kit.js';
import { STATE_KINDS } from './screens/state-notice.js';
import { setMember } from './screens/snap-keep.js';

// 개발 메뉴 '함께': 같은 화면을 '만든 사람 / 링크로 온 참여자 / 마감 뒤 / 받는 사람' 상태로 바로 열기(스튜디오 페이지 ?tg=번호 도 이 목록)
export const togetherList = () => [
  { id: 'send-0-1-collect', label: t('dev.tgMake') },
  { id: 'send-0-2-collect-live', label: t('dev.tgOwner'), hash: '' },
  { id: 'send-0-2-collect-live', label: t('dev.tgGuest'), hash: '#together=dev' },
  { id: 'send-0-2-collect-live', label: t('dev.tgClosed'), hash: '', closed: true },
  { id: 'receive-g-1-together', label: t('dev.tgReceive'), hash: '#togetherGift=dev' },
  { id: 'receive-g-2-dome', label: t('dev.tgDome'), hash: '' },
  { id: 'receive-g-1-together', label: t('dev.tgReceive') + ' · 25', hash: '#togetherGift=dev&n=25' },
  { id: 'receive-g-2-dome', label: t('dev.tgDome') + ' · 25', hash: '#n=25' },
  { id: 'receive-g-3-snap', label: t('dev.tgSnap') },
  { id: 'receive-g-3-snap', label: t('dev.tgSnap') + ' · 25', n: 25 },
  { id: 'receive-g-4-snap', label: t('dev.tgSnapView') },
  { id: 'receive-g-4-snap', label: t('dev.tgSnapView') + ' · 25', n: 25 },
];
export function jumpTogether(x){
  if (x.id === 'receive-g-2-dome' || x.id === 'receive-g-3-snap' || x.id === 'receive-g-4-snap') together.people = [];   // 바로 열 땐 예시로 채움
  if (x.id === 'receive-g-3-snap' || x.id === 'receive-g-4-snap') update(s2 => { s2.replyGroupN = x.n || 3; });
  if (x.id === 'receive-g-4-snap' && together.snap && (together.snap.group !== ((x.n || 3) > 3))) together.snap = null;   // 인원이 달라 네 컷/단체가 바뀌면 보낸 쪽 값은 버리고 무작위로   // 단체 감사 스냅: 참여자 수(25 → 한 장 단체)   // 유리돔을 바로 열 땐 예시로 채움
  if ('hash' in x) history.replaceState(null, '', location.pathname + location.search + x.hash);
  update(s => { s.collect.closed = !!x.closed; if (x.hash === '#together=dev'){ s.collect.mine = null; s.collect.claim = null; s.joinCollect = false; } });
  if (!state.items.length) seedDemo(); go(x.id);
}

export function mountDev(stage){
  const panel = el('div', { id: 'devpanel' }, el('h3', {}, t('dev.title')));
  const bg = el('input', { type: 'color' }); bg.value = '#bce1da';
  bg.oninput = () => { document.documentElement.style.setProperty('--bg', bg.value); stage.refreshBackground(); };
  panel.append(el('label', {}, t('dev.bg')), bg);
  const slider = (label, min, max, step, val, on) => {
    const out = el('span', {}, val), inp = el('input', { type: 'range', min, max, step }); inp.value = val;
    inp.oninput = () => { out.textContent = inp.value; on(+inp.value); };
    panel.append(el('label', {}, el('span', {}, label), out), inp);
  };
  slider(t('dev.fs'), 0.8, 2, 0.05, 1.25, v => document.documentElement.style.setProperty('--fs', v));
  slider(t('dev.res'), 100, 600, 10, stage.ps1.height, v => stage.setPS1({ height: v }));
  slider(t('dev.snapBouquet'), 120, 1200, 10, stage.ps1.snap.bouquet, v => stage.setPS1({ snap: { bouquet: v } }));
  slider(t('dev.snapParcel'), 120, 1200, 10, stage.ps1.snap.parcel, v => stage.setPS1({ snap: { parcel: v } }));
  slider(t('dev.snapGift'), 120, 1200, 10, stage.ps1.snap.gift, v => stage.setPS1({ snap: { gift: v } }));
  const sel = el('select', {}, ...[...registry.values()].map(d => el('option', { value: d.id }, `${d.id} · ${d.title}`)));
  sel.onchange = () => go(sel.value);
  panel.append(el('label', {}, t('dev.jump')), sel);
  panel.hidden = true;   // 조절 패널은 리모콘의 ⚙로 열 때만 보임 (휴대폰에서 화면을 가리지 않게)
  document.body.append(panel);
  mountRemote(panel);
}

// 개발용 이동 리모콘: 왼쪽 위의 작은 막대 [◀ ⌗ 현재 화면 ▶]. ◀▶ 는 같은 흐름(보내기/받기) 안에서 앞뒤 화면으로, ⌗ 은 전체 화면 목록.
//  숨겨진 스튜디오 페이지(/studio-k7m2/)에서 개발 모드를 켜면 나타난다(src/devgate.js).
function mountRemote(panel){
  const bar = el('div', { id: 'devremote' });
  const prev = el('button', { 'aria-label': 'prev screen' }, '◀'), next = el('button', { 'aria-label': 'next screen' }, '▶');
  const label = el('button', { class: 'lbl', 'aria-label': t('dev.remote') }, '⌗');
  bar.append(prev, label, next);
  const menu = el('div', { id: 'devmenu', hidden: true });
  const jump = id => { if (!state.items.length) seedDemo(); menu.hidden = true; go(id); };
  const list = () => [...registry.values()];
  const sibling = d => { const cur = current()?.id, fl = list().filter(x => x.flow === (registry.get(cur)?.flow || 'send')), i = fl.findIndex(x => x.id === cur); return fl[i + d]; };
  const step = d => { const n = sibling(d); if (n) jump(n.id); };
  prev.onclick = () => step(-1); next.onclick = () => step(1);
  const refresh = () => { const d = registry.get(current()?.id); label.textContent = d ? `⌗ ${d.title}` : '⌗'; prev.disabled = !sibling(-1); next.disabled = !sibling(1); };
  // 보내기/받기는 스위치처럼 눌러서 펼치고 접는다(접어 두면 그 흐름의 화면 목록이 숨고, 이 브라우저가 기억한다)
  const OPEN_KEY = 'besisi.devOpen'; let open = { send: true, receive: true, together: true, state: false };
  // 함께 모으기·함께 받기: 같은 화면을 '만든 사람 / 링크로 온 참여자 / 마감 뒤 / 받는 사람' 상태로 바로 열어 볼 수 있게(주소의 # 와 마감 여부를 바꿔서 연다)
  const TOGETHER = togetherList();
  const TG_IDS = new Set(TOGETHER.map(x => x.id));
  const jumpTg = x => { menu.hidden = true; jumpTogether(x); };
  try { open = { ...open, ...JSON.parse(localStorage.getItem(OPEN_KEY) || '{}') }; } catch (e) { /* 무시 */ }
  const draw = () => {
    const cur = current()?.id, group = (flow, title) => [
      el('button', { class: 'grp' + (open[flow] ? ' on' : ''), 'aria-pressed': String(!!open[flow]), onclick: () => { open[flow] = !open[flow]; try { localStorage.setItem(OPEN_KEY, JSON.stringify(open)); } catch (e) { /* 무시 */ } draw(); } }, (open[flow] ? '▾ ' : '▸ ') + title),
      ...(open[flow] ? (flow === 'state' ? STATE_KINDS.map((k, i) => el('button', { class: cur === 'state-notice' && current()?.params?.kind === k ? 'on' : '', onclick: () => { menu.hidden = true; go('state-notice', { kind: k }); } }, t('ui.state.kinds').split(',')[i]))   // 상태 화면: 상황별로
        : flow === 'together' ? TOGETHER.map(x => el('button', { class: x.id === cur ? 'on' : '', onclick: () => jumpTg(x) }, x.label))
        : list().filter(d => d.flow === flow && !TG_IDS.has(d.id)).map(d => el('button', { class: d.id === cur ? 'on' : '', onclick: () => jump(d.id) }, d.title))) : [])];
    menu.replaceChildren(...group('send', t('dev.send')), ...group('receive', t('dev.receive')), ...group('together', t('dev.together')), ...group('state', t('dev.states')),
      el('button', { class: state.member ? 'on' : '', onclick: () => { setMember(!state.member); draw(); } }, (state.member ? '● ' : '○ ') + t('ui.snapKeep.member')),   // 회원으로 보기(로그인 전 시험용)
      el('button', { class: 'gear', onclick: () => { panel.hidden = !panel.hidden; menu.hidden = true; } }, '⚙ ' + t('dev.panel')));
  };
  label.onclick = () => { menu.hidden = !menu.hidden; if (!menu.hidden) draw(); };
  document.body.append(bar, menu);
  refresh(); setInterval(refresh, 400);   // 화면이 바뀌면 이름·버튼 상태를 맞춘다(router 에 이벤트가 없어 가볍게 확인)
}
