// 선물 추가 영역 (S2-1). 카드 화면에서 "선물 있어요"를 누르면 스르르 나타나고, 따로 한 화면(send-2-1-gift)으로도 쓴다.
import { el, toast } from '../ui.js';
import { t } from '../strings.js';
import { chip, INFO_SVG } from './_kit.js';
import { sfx } from '../sound.js';
import { GIFT_EXAMPLES } from '../scene3d/previews.js';
import { GIFTS } from '../data/gifts.js';
import { state, update } from '../state.js';

export function giftSection(onDone, { onKind, noConfirm = false } = {}){   // noConfirm: 이 영역 안의 확정 버튼을 만들지 않음(카드 화면은 하단의 확정 버튼 하나만 쓴다)   // onKind(id): 선물 종류를 누를 때마다 부름(위 화면에 그 선물을 보여 주는 데 씀)
  const g = state.gift, list = el('div', { class: 'chips' });   // state.gift.kind는 선물 템플릿 id
  const mysteryIn = el('input', { class: 'field', maxlength: 14, placeholder: t('send.gift.mysteryPh'), value: g.mystery, oninput: e => update(s => { s.gift.mystery = e.target.value; }) });
  const mysteryRow = el('div', { class: 'kv', hidden: !GIFTS.find(x => x.id === g.kind)?.mystery }, el('span', {}, t('send.gift.mysteryName')), mysteryIn);
  const draw = () => {
    // 선물 예시(gift-examples/) 폴더에 있는 종류만 버튼으로 보인다(폴더에서 빠진 선물은 버튼에서도 빠짐). 미스터리 상자는 따로 쓰는 특별 선물이라 늘 둔다. 예시를 못 불러왔으면 전부 보인다.
    const hasEx = Object.keys(GIFT_EXAMPLES).length > 0;
    list.replaceChildren(...GIFTS.filter(x => !hasEx || GIFT_EXAMPLES[x.id] || x.mystery).map(x => chip(x.name, { cls: state.gift.kind === x.id ? 'today' : '', onclick: () => { update(s => { s.gift.kind = x.id; }); mysteryRow.hidden = !x.mystery; draw(); onKind && onKind(x.id); } })));
  };
  draw();
  // 선물 종류 옆 동그라미 i: 누르면 안내(받는 사람 화면에 꽃과 함께 보임 + 찾는 선물이 없으면 미스터리 상자)
  const kindInfo = el('button', { class: 'infoicon', 'aria-label': '안내', onclick: () => { sfx.play('snapTick'); toast('선택한 선물이 받는 사람에게 꽃과 함께 보여져요. TIP: 찾는 선물이 없을 때는 미스터리 상자를 이용해 보세요', 4200); } }); kindInfo.innerHTML = INFO_SVG;
  const code = el('input', { class: 'field', placeholder: t('send.gift.codePh'), value: g.code, oninput: e => update(s => { s.gift.code = e.target.value; }) });
  const paste = el('button', { class: 'btn', onclick: async () => { try { const v = await navigator.clipboard.readText(); code.value = v; update(s => { s.gift.code = v; }); } catch (e) { toast(t('common.fakeAction')); } } }, t('send.gift.paste'));
  return el('div', { class: 'gift-section' },
    el('div', { class: 'row' }, el('b', { style: { whiteSpace: 'nowrap' } }, t('send.gift.code')), code, paste),
    el('h2', { style: { marginTop: '12px', display: 'flex', alignItems: 'center', gap: '6px' } }, t('send.gift.kind'), kindInfo), list, mysteryRow,
    el('p', { class: 'note' }, '• ' + t('send.gift.note1')), el('p', { class: 'note', style: { marginTop: '2px' } }, '• ' + t('send.gift.note2')),
    noConfirm ? null : el('button', { class: 'btn big primary', style: { width: '100%', marginTop: '12px' }, onclick: onDone }, t('send.gift.confirm')));
}
