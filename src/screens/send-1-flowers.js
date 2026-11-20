// S1 꽃 꾸미기: 위는 3D 다발 + 말풍선 + 되돌리기, 아래는 패널(버튼 줄 / 탭 / 오늘의 꽃 / 칩 / 개수)
import { sfx } from '../sound.js';
import { el, toast } from '../ui.js';
import { t } from '../strings.js';
import { layout, chip } from './_kit.js';
import { bouquetObj, BOUQUET_CAM } from '../scene3d/previews.js';
import { CATALOG, byId, MAX_ITEMS, SINGLE_FOLIAGE, openToday, isOpen } from '../data/flowers.js';
import { state, update, subscribe, addFlower, clearFlowers, shuffleFlowers, setSuggested } from '../state.js';

export default {
  id: 'send-1-flowers', flow: 'send', title: '꽃 꾸미기',
  mount(ctx){
    const single = state.mode === 'single';
    const L = layout(ctx, single ? t('send.flowers.singleBubble') : t('send.flowers.bubble'));
    const today = openToday(), tabs = single ? ['flower1', 'foliage'] : ['flower1', 'flower2', 'foliage', 'wrap'];
    let tab = 'flower1', hist = [], first = true;
    const snap = () => JSON.stringify(state.items);
    const push = () => { hist.push(snap()); undo.disabled = false; };

    const render3d = () => {
      const obj = bouquetObj(state.items, state.wrap);
      ctx.stage.show(obj, { ...BOUQUET_CAM, camera: [0.2, 0.72, 1.95], keepCamera: !first, fitable: true, minDistance: 0.7 }); first = false;   // 드래그·핀치줌으로 확대 가능. 패널을 내리면 fit으로 커짐
    };
    // 되돌리기 (말풍선 옆)
    const undo = el('button', { class: 'btn undo-float', 'aria-label': t('common.undo'), disabled: true, onclick: () => { const h = hist.pop(); if (h == null) return; update(s => { s.items = JSON.parse(h); }); undo.disabled = !hist.length; } }, '↶');
    L.float(undo);   // 패널 바로 위 왼쪽 (패널과 함께 움직임)

    const actions = el('div', { class: 'row wrap' },
      el('button', { class: 'btn', onclick: () => { push(); clearFlowers(); } }, t('send.flowers.clear')),
      el('button', { class: 'btn', onclick: () => { sfx.play('shuffle'); nextDelay = 320; push(); shuffleFlowers(); } }, t('send.flowers.shuffle')),
      el('button', { class: 'btn', onclick: () => { push(); setSuggested(); if (single) update(s => { s.items = s.items.filter(i => byId[i.flower].tab === 'foliage').slice(0, SINGLE_FOLIAGE); }); } }, t('send.flowers.suggest')));
    const tabBar = el('div', { class: 'tabs' });
    const list = el('div', { class: 'chips' });
    const counter = el('span', { class: 'count' });

    function pickFlower(f){
      push();
      if (single && f.tab !== 'foliage') update(s => { s.items = s.items.filter(i => byId[i.flower].tab === 'foliage'); });   // 한 송이: 메인 꽃은 1송이
      if (single && f.tab === 'foliage' && state.items.filter(i => byId[i.flower].tab === 'foliage').length >= SINGLE_FOLIAGE){ hist.pop(); sfx.play('full'); return toast(t('send.flowers.full', { max: SINGLE_FOLIAGE })); }
      let added = false; try { added = addFlower(f.id); } finally { sfx.play(added ? 'flowerAdd' : f.pending ? 'blocked' : 'full'); }   // 3D 다시 만들기 중 오류가 나도 소리는 나게 finally 에서
      if (!added){ hist.pop(); toast(f.pending ? t('send.flowers.pendingHint') : t('send.flowers.full', { max: MAX_ITEMS })); }
    }
    function drawList(){
      tabBar.replaceChildren(...tabs.map(k => el('button', { class: k === tab ? 'on' : '', onclick: () => { tab = k; drawList(); } }, t('send.flowers.tabs.' + k))));
      list.replaceChildren();
      if (tab === 'wrap'){
        for (const w of ['paper', 'kraft']) list.append(chip(t('send.flowers.wrap.' + w), { cls: state.wrap === w ? 'today' : '', onclick: () => update(s => { s.wrap = w; }) }));
        return;
      }
      const flowers = CATALOG.filter(f => f.tab === tab), hl = flowers.find(f => f.id === today.highlight);
      for (const f of [...flowers].sort((a, b) => (b === hl) - (a === hl))){
        const open = isOpen(f, today), cls = (f === hl ? 'today ' : '') + (!open ? 'locked ' : '') + (f.pending ? 'pending' : '');   // soon: 아직 3D가 없는 잠긴 자리(회색+흰 그라디언트)
        const label = f === hl ? `${t('send.flowers.today')} · ${f.name}` : f.name;
        list.append(chip(label, { dot: f.dot, cls, info: f.soon ? null : () => L.say(t('send.flowers.meaning', { 꽃: f.name, 뜻: f.meaning })),
          onclick: () => f.soon ? toast(t('send.flowers.lockedNote')) : open ? pickFlower(f) : toast(`${f.name} · ${t('send.flowers.lockedHint')}`) }));
      }
      list.append(el('p', { class: 'note', style: { width: '100%', margin: '6px 0 0' } }, t('send.flowers.lockedNote')));
    }
    const next = el('button', { class: 'btn big primary', style: { width: '100%', marginTop: '12px' }, onclick: () => state.items.length ? ctx.go('send-2-card') : toast(t('send.flowers.empty')) }, t('send.flowers.next'));
    L.addSheet([actions, tabBar, list, el('div', { class: 'row', style: { justifyContent: 'space-between', marginTop: '10px' } }, counter,
      single ? el('span', { class: 'note' }, t('send.flowers.wrapFixed')) : null), next]);

    // 3D 꽃다발 다시 만들기는 무거워서(느린 폰·카톡 브라우저에서 수백 ms) 누른 그 순간에 바로 하면, 같은 순간 낸 효과음이 오디오 쪽으로 넘어가기 전에 화면이 멈춰
    // 소리의 앞부분이 잘리고 끝부분만 '톡' 하고 들렸다. → 효과음이 먼저 시작되도록 3D 는 30ms 뒤에 만든다(여러 번 바뀌면 한 번만).
    // 섞기는 소리(0.3초)가 다 난 뒤에 다시 만든다(nextDelay = 320). 그 사이 화면이 멈추지 않게.
    let r3 = 0, nextDelay = 30;
    const later3d = () => { if (!r3) r3 = setTimeout(() => { r3 = 0; render3d(); }, nextDelay); nextDelay = 30; };
    const off = subscribe(() => { counter.textContent = t('send.flowers.count', { n: state.items.length, max: single ? 1 + SINGLE_FOLIAGE : MAX_ITEMS }); if (tab === 'wrap') drawList(); later3d(); });
    drawList(); counter.textContent = t('send.flowers.count', { n: state.items.length, max: single ? 1 + SINGLE_FOLIAGE : MAX_ITEMS }); render3d();
    return () => { off(); clearTimeout(r3); L.dispose(); };
  },
};
