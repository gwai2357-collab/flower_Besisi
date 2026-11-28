// S1 꽃 꾸미기: 위는 3D 다발 + 말풍선 + 되돌리기, 아래는 패널(버튼 줄 / 탭 / 오늘의 꽃 / 칩 / 개수)
import { sfx } from '../sound.js';
import { PS1_DEFAULT } from '../scene3d/stage.js';
import { el, toast } from '../ui.js';
import { t } from '../strings.js';
import { layout, chip, askConfirm, undoIcon, ic } from './_kit.js';
import { bouquetObj, BOUQUET_CAM } from '../scene3d/previews.js';
import { CATALOG, byId, MAX_ITEMS, SINGLE_TOTAL, SINGLE_FLOWERS, openToday, isOpen } from '../data/flowers.js';
import { state, update, subscribe, addFlower, clearFlowers, shuffleFlowers, newFlowerItem } from '../state.js';
import { visitPalette } from '../data/palettes.js';

// 포장 꾸미기 색 칩(7개씩): 접속할 때마다 서로 충분히 떨어진 색으로 새로 뽑는다(data/palettes.js). 회원은 나중에 자유롭게 고를 수 있게 할 예정.

export default {
  id: 'send-1-flowers', flow: 'send', title: t('ui.flowers.title01'),
  mount(ctx){
    const single = state.mode === 'single';
    if (!single && state.wrap === 'kraft') update(s2 => { s2.wrap = 'paper'; });   // 꽃다발엔 미니 크라프트지 포장이 없다(예전에 저장된 값 정리)
    const L = layout(ctx, single ? t('send.flowers.singleBubble') : t('send.flowers.bubble'));
    const today = openToday(), tabs = single ? ['flowerAll', 'foliage', 'wrap'] : ['flower1', 'flower2', 'foliage', 'wrap'];
    let tab = single ? 'flowerAll' : 'flower1', hist = [], first = true;
    const snap = () => JSON.stringify(state.items);
    const push = () => { hist.push(snap()); undo.disabled = false; };

    const render3d = () => {
      const obj = bouquetObj(state.items, state.wrap, state.deco);
      ctx.stage.show(obj, { ...BOUQUET_CAM, camera: [0.2, 0.72, 1.95], keepCamera: !first, fitable: true, minDistance: 0.7 }); first = false;   // 드래그·핀치줌으로 확대 가능. 패널을 내리면 fit으로 커짐
    };
    // 되돌리기 (말풍선 옆)
    const undo = el('button', { class: 'btn undo-float', 'aria-label': t('common.undo'), disabled: true, onclick: () => { const h = hist.pop(); if (h == null) return; update(s => { s.items = JSON.parse(h); }); undo.disabled = !hist.length; } }, undoIcon());
    undo.dataset.gap = '-1';   // 패널 윗선에 붙여서(책갈피처럼)
    L.float(undo);   // 패널 바로 위 왼쪽 (패널과 함께 움직임)

    // 랜덤 조합: 오늘 꽃시장에 나온 꽃 중에서 무작위로 고른다. 꽃다발 = 메인 꽃 1~3종(1~3송이씩) + 서브 꽃 2~3종 + 소재 2~3종, 한 송이 = 꽃 1~2송이 + 소재(합쳐 4개 이하)
    const randomCombo = () => {
      const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pickN = (arr, n) => arr.filter(id => byId[id]).sort(() => Math.random() - 0.5).slice(0, n), ids = [];
      const f1 = today.shown.flower1 || [], f2 = today.shown.flower2 || [], fo = today.shown.foliage || [];
      if (single){ pickN([...f1, ...f2], R(1, SINGLE_FLOWERS)).forEach(id => ids.push(id)); pickN(fo, R(1, Math.max(1, SINGLE_TOTAL - ids.length))).forEach(id => ids.push(id)); }
      else {
        pickN(f1, R(1, 3)).forEach(id => { for (let k = R(1, 3); k--;) ids.push(id); });
        pickN(f2, R(2, 3)).forEach(id => { for (let k = R(1, 2); k--;) ids.push(id); });
        pickN(fo, R(2, 3)).forEach(id => { for (let k = R(1, 2); k--;) ids.push(id); });
      }
      update(s => { s.items = ids.slice(0, single ? SINGLE_TOTAL : MAX_ITEMS).map(newFlowerItem); });
    };
    const AB = { flex: '1 1 auto', minWidth: 0, padding: '6px 6px', whiteSpace: 'nowrap', justifyContent: 'center' };   // 좁은 화면(폴드 344px)에서도 네 버튼이 한 줄에: 여백을 줄이고 함께 줄어듦
    const narrow = innerWidth < 380, nm = k => t('send.flowers.' + k + (narrow ? 'S' : ''));   // 좁은 화면(폴드 등)은 짧은 이름
    const actions = el('div', { class: 'row', style: { flexWrap: 'nowrap', gap: '5px' } },
      el('button', { class: 'btn', style: AB, onclick: () => { push(); clearFlowers(); } }, nm('clear')),
      el('button', { class: 'btn', style: AB, onclick: () => { sfx.play('shuffle'); push(); shuffleFlowers(); } }, nm('shuffle')),
      el('button', { class: 'btn', style: AB, onclick: () => { sfx.play('shuffle'); push(); randomCombo(); } }, ...ic('dice', nm('random'))),
      el('button', { class: 'btn primary', style: { ...AB, flex: '0 0 auto', padding: '6px 10px' }, onclick: () => { sfx.play('tab'); sheetRef && sheetRef.scrollTo({ top: sheetRef.scrollHeight, behavior: 'smooth' }); } }, t('ui.flowers.btn01')));   // 누르면 맨 아래('카드 쓰러 가기')로 자동 스크롤
    const tabBar = el('div', { class: 'tabs' });
    const list = el('div', { class: 'chips flowerchips' });
    // 송이 수(nn/30)는 되돌리기 버튼 옆(패널 위)에 붙인다
    const counter = el('span', { class: 'count count-float' }); counter.dataset.gap = '-1'; L.float(counter); counter.style.left = '62px';
    let sheetRef = null;
    ctx.stage.setPS1({ height: 470 });   // 이 화면은 해상도를 아주 조금 높임

    // 가장 최근에 꽂은 그 꽃 한 송이를 뺀다(− 버튼)
    function removeLast(id){
      const i = state.items.map(x => x.flower).lastIndexOf(id); if (i < 0) return;
      push(); sfx.play('chipOff'); update(s => { s.items.splice(i, 1); });
    }
    function pickFlower(f){
      push();
      if (single){   // 꽃은 최대 2송이, 소재는 남은 수만큼, 모두 합쳐 4개
        const flowers = state.items.filter(i => byId[i.flower].tab !== 'foliage').length;
        if (state.items.length >= SINGLE_TOTAL || (f.tab !== 'foliage' && flowers >= SINGLE_FLOWERS)){ hist.pop(); sfx.play('full'); return toast(f.tab !== 'foliage' && flowers >= SINGLE_FLOWERS ? t('send.flowers.fullFlowers', { max: SINGLE_FLOWERS }) : t('send.flowers.full', { max: SINGLE_TOTAL })); }
      }
      let added = false; try { added = addFlower(f.id); } finally { sfx.play(added ? 'flowerAdd' : f.pending ? 'blocked' : 'full'); }   // 3D 다시 만들기 중 오류가 나도 소리는 나게 finally 에서
      if (!added){ hist.pop(); toast(f.pending ? t('send.flowers.pendingHint') : t('send.flowers.full', { max: MAX_ITEMS })); }
    }
    function drawList(){
      tabBar.replaceChildren(...tabs.map(k => el('button', { class: k === tab ? 'on' : '', onclick: () => { tab = k; drawList(); } }, t('send.flowers.tabs.' + k))));
      list.replaceChildren();
      if (tab === 'wrap') return drawWrap();
      const ids = today.shown[tab] || [], hl = today.highlight, ordered = [...ids].sort((x, y) => (y === hl) - (x === hl));
      ordered.forEach((id, i) => {
        const f = byId[id], cls = f.id === hl ? 'today' : '';
        const n = state.items.filter(x => x.flower === id).length;   // 이미 꽂은 송이 수
        const label = (f.id === hl ? `${t('send.flowers.today')} · ${f.name}` : f.name) + (n > 1 ? ` ×${n}` : '');
        // 대표색 점(디더링한 동그라미 + 얇은 테두리)
        list.append(chip(label, { dot: f.dot, cls, minus: n ? () => removeLast(id) : null,  info: () => L.say(f.meaning ? t('send.flowers.meaning', { 꽃: f.name, 뜻: f.meaning }) : `${f.name} · ${t('send.flowers.noMeaning')}`),
          onclick: () => pickFlower(f) }));
      });
      // 아직 못 여는 꽃은 이전 버전처럼 이름만 있는 회색 잠긴 칩으로(누르면 안내)
      for (const id of today.locked[tab] || []) list.append(chip(byId[id].name, { dot: '#cfc8cb', cls: 'locked', onclick: () => toast(`${byId[id].name} · ${t('send.flowers.lockedHint')}`) }));
      // 모두 보여 주지 않고 일부만: 아래를 흰 그라데이션으로 흐리게 하고 더 있다는 안내만 남긴다
      const more = (today.total[tab] || 0) - ids.length - (today.locked[tab] || []).length;
      list.append(el('div', { class: 'more-fade' }), el('p', { class: 'note more-note' }, more > 0 ? `${t('send.flowers.more')} (+${more})` : t('send.flowers.more')));
    }
    // ---- 포장 탭: 포장 종류, 겉지·속지 재질과 색, 리본(끈)·가방 색
    function drawWrap(){
      const sw = (colors, cur, pick) => el('div', { class: 'swrow' }, ...colors.map(c => el('button', { class: 'sw' + (cur && cur.toLowerCase() === c ? ' on' : ''), style: { background: c }, 'aria-label': c, onclick: () => pick(c) })));
      const kinds = (list3, cur, pick) => el('div', { class: 'row wrap' }, ...list3.map(([k, txt]) => chip(txt, { cls: cur === k ? 'today' : '', onclick: () => pick(k) })));
      const row = (label, node) => el('div', { class: 'wraprow' }, el('b', {}, label), node);
      const d = state.deco, K = [['paper', t('send.flowers.kindPaper')], ['vinyl', t('send.flowers.kindVinyl')], ['cloth', t('send.flowers.kindCloth')]];
      if (!single) list.append(row(t('send.flowers.wrapLabel'), kinds(['paper', 'bag'].map(w => [w, t('send.flowers.wrap.' + w)]), state.wrap, w => update(s => { s.wrap = w; }))));
      if (!single && state.wrap === 'paper'){
        list.append(row(t('send.flowers.tail'), kinds([[false, t('send.flowers.kindNone')], [true, t('send.flowers.kindHave')]], !!d.tail, v => update(s => { s.deco.tail = v; }))));   // 있음 = 생성기의 '긴 리본'
        list.append(row(t('send.flowers.outer'), el('div', {}, kinds(K, d.outer.kind, k => update(s => { s.deco.outer.kind = k; })), sw(visitPalette('outer'), d.outer.color, c => update(s => { s.deco.outer.color = c; })))));
        list.append(row(t('send.flowers.inner'), el('div', {}, kinds([['none', t('send.flowers.kindNone')], ...K], d.inner ? d.inner.kind : 'none', k => update(s => { s.deco.inner = k === 'none' ? null : { kind: k, color: (s.deco.inner && s.deco.inner.color) || visitPalette('inner')[0] }; })),
          d.inner ? sw(visitPalette('inner'), d.inner.color, c => update(s => { s.deco.inner.color = c; })) : null)));
      }
      if (!single && state.wrap === 'bag') list.append(row(t('send.flowers.bagColor'), sw(visitPalette('bag'), d.bagColor, c => update(s => { s.deco.bagColor = c; }))));
      // 미니 다발(크라프트 미니) 포장: 흰색 / 비닐 중에서 고른다
      if (state.wrap === 'kraft') list.append(row(t('send.flowers.miniWrap'), kinds([['paper', t('send.flowers.white')], ['vinyl', t('send.flowers.kindVinyl') + ' ' + t('send.flowers.wrapWord')]], d.outer.kind === 'vinyl' ? 'vinyl' : 'paper', k => update(s => { s.deco.outer = k === 'vinyl' ? { kind: 'vinyl', color: '#e4f1f2' } : { kind: 'paper', color: '#f6f3ee' }; }))));
      if (state.wrap === 'paper') list.append(row(t('send.flowers.ribbon'), sw(visitPalette('ribbon'), d.ribbon, c => update(s => { s.deco.ribbon = c; }))));   // 끈 색(크라프트 미니·종이가방) 옵션은 없앰
      list.append(el('p', { class: 'note', style: { width: '100%', margin: '6px 0 0' } }, single ? t('send.flowers.wrapFixed') : t('send.flowers.freeColor')));   // 송이다발: 포장은 미니로 정해져 있다는 안내를 이 탭에
    }
    // 카드 쓰러 가기: 처음엔 '확정하시겠습니까? 예/아니오' 구름 팝업 → 예면 확정(다시 들어오면 고칠 수 있는 옵션이 모두 사라짐)하고 넘어간다
    let closeAsk = null;
    const goCard = () => { state.bouquetConfirmed = true; ctx.go(state.reply && !state.member && !state.replyGroup ? 'send-3-character' : 'send-2-card'); };   // 모두에게 답례는 같은 카드를 쓰므로 카드로   // 함께 모으기 자리에 꽃을 놓을 때는 보통처럼 카드 → 캐릭터(마지막에 진행 화면으로 돌아옴)   // 답례는 가입 전엔 카드를 쓰지 않고 바로 캐릭터 꾸미기
    const next = el('button', { class: 'btn big primary', style: { width: '100%', marginTop: '12px' }, onclick: () => {
      if (!state.items.length) return toast(t('send.flowers.empty'));
      if (state.bouquetConfirmed) return goCard();
      if (closeAsk) return; next.scrollIntoView({ block: 'nearest' }); closeAsk = askConfirm(ctx, next, goCard, { onClose: () => { closeAsk = null; } });   // 아니오로 닫혀도 다시 누르면 또 뜸
    } }, state.reply && !state.member && !state.replyGroup ? t('ui.flowers.txt01') : t('send.flowers.next'));
    sheetRef = L.addSheet([el('div', { class: 'stickyhead' }, actions, tabBar), list, next]);

    // 3D 꽃다발 다시 만들기는 무거워서(느린 폰·카톡 브라우저에서 수백 ms) 누른 그 순간에 바로 하면, 같은 순간 낸 효과음이 오디오 쪽으로 넘어가기 전에 화면이 멈춰
    // 소리의 앞부분이 잘리고 끝부분만 '톡' 하고 들렸다. → 효과음이 먼저 시작되도록 3D 는 30ms 뒤에 만든다(여러 번 바뀌면 한 번만).
    let r3 = 0, nextDelay = 30;
    const later3d = () => { if (!r3) r3 = setTimeout(() => { r3 = 0; render3d(); }, nextDelay); nextDelay = 30; };
    const off = subscribe(() => { counter.textContent = t('send.flowers.count', { n: state.items.length, max: single ? SINGLE_TOTAL : MAX_ITEMS }); drawList(); later3d(); });
    // 확정한 뒤 다시 들어왔다면 옵션(버튼 줄·카테고리·꽃 칩·되돌리기)은 모두 숨기고 3D 와 '카드 쓰러 가기'만 남긴다
    if (state.bouquetConfirmed){ for (const n of [actions.parentElement, list, undo]) if (n) n.style.display = 'none'; counter.style.display = 'none'; }
    drawList(); counter.textContent = t('send.flowers.count', { n: state.items.length, max: single ? SINGLE_TOTAL : MAX_ITEMS }); render3d();
    return () => { ctx.stage.setPS1({ height: PS1_DEFAULT.height }); off(); clearTimeout(r3); closeAsk && closeAsk(); L.dispose(); };
  },
};
