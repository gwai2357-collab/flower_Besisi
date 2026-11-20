// 캐릭터 생성기(개발용 도구 페이지, /characters.html): 꽃 생성기(editor.html·bouquet.html)처럼 캐릭터 실험 v0를 웹에 붙인 것.
// 종류를 고르고 옵션으로 꾸민 뒤 JSON으로 내보내면 → character-examples/ 폴더에 넣고 `python tools/sync_characters.py` 로 화면의 '함께 모으기' 등에 올릴 수 있다.
// 자세(pose)는 내보내지도, 불러오지도 않는다(화면이 캐릭터마다 따로 정해 준다). 미리보기에서 자세 버튼은 그냥 구경용.
import { createStage, PS1_DEFAULT } from '../scene3d/stage.js';
import { el, toast } from '../ui.js';
import { SIX, NAMES, newSpec, randomSpec, mountCharacterOptions, makeCharacter } from '../scene3d/characters.js';
import { loadCharacterExamples } from '../scene3d/previews.js';

const stage = createStage(document.getElementById('stage3d'));
const lab = document.getElementById('lab');
let spec = newSpec('cat', { hold: 1 });
const nameIn = el('input', { class: 'field', placeholder: '이름(예: 하늘 고양이)', maxlength: 24 });
const msg = el('div', { class: 'msg' });
const kinds = el('div', { class: 'seg wrap', style: { marginBottom: '8px' } }), opts = el('div', { class: 'charopts' }), box = el('div', { class: 'charopts' });   // charopts: 옵션 패널과 같은 모양(parts.css)
const sel = el('select', { class: 'field' });

// ---- 화면 조작: 마우스 왼쪽 드래그 = 회전(오르빗), 오른쪽 드래그 = 이동(패닝), 휠 = 확대. 버튼으로 왼쪽 드래그를 '이동'으로 바꿀 수도 있다(손가락: 한 손가락 회전, 두 손가락 확대·이동).
const THREE = stage.THREE, ctl = stage.controls;
ctl.enablePan = true; ctl.screenSpacePanning = true; ctl.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
let leftPan = false;
const setMouse = () => { ctl.mouseButtons = { LEFT: leftPan ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: leftPan ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN }; };
setMouse();
const panBtn = el('button', { class: 'btn', onclick: () => { leftPan = !leftPan; setMouse(); panBtn.textContent = leftPan ? '왼쪽 드래그: 이동' : '왼쪽 드래그: 회전'; } }, '왼쪽 드래그: 회전');
// ---- PS1 해상도(세로 픽셀) 슬라이더: 기본 300에서 위로 올릴 수 있다. 꼭짓점 흔들림(스냅)도 같은 비율로 맞춘다.
const resLabel = el('span', {}, String(PS1_DEFAULT.height) + 'p');
const setRes = h => { const k = h / PS1_DEFAULT.height, sn = {}; for (const key in PS1_DEFAULT.snap) sn[key] = Math.round(PS1_DEFAULT.snap[key] * k); stage.setPS1({ height: h, snap: sn }); resLabel.textContent = h + 'p'; };
const resIn = el('input', { type: 'range', min: 150, max: 1200, step: 10, value: PS1_DEFAULT.height, style: { flex: 1 }, oninput: e => setRes(+e.target.value) });
window.__lab = { stage };   // 시험용

const show = (obj, keep) => { stage.show(obj, { target: [0, 0.5, 0], camera: [0, 0.6, 3.0], keepCamera: keep, minDistance: 0.8 }); };
const rebuild = keep => show(makeCharacter(spec), keep);
const mount = () => {
  mountCharacterOptions(opts, spec, obj => show(obj, true), { make: () => makeCharacter(spec), current: stage.content });
  kinds.replaceChildren(...SIX.map(k => el('button', { class: spec.k === k ? 'on' : '', onclick: () => { spec = newSpec(k, { hold: 1 }); rebuild(true); mount(); } }, NAMES[k])));
};
const setSpec = s => { spec = s; rebuild(true); mount(); };

// 내보내기: 자세(pose)는 빼고 저장한다
const strip = s => { const c = JSON.parse(JSON.stringify(s)); delete c.pose; return c; };
const exportJson = () => {
  const data = { v: 1, kind: 'character-example', name: nameIn.value.trim() || NAMES[spec.k], savedAt: new Date().toISOString(), spec: strip(spec) };
  const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' })), download: (data.name.replace(/[\/:*?"<>|\s]+/g, '-') || 'character') + '.json' });
  document.body.append(a); a.click(); a.remove();
  msg.textContent = `'${data.name}'를 내보냈어요. 받은 파일을 besisi/character-examples/ 폴더에 넣고 python tools/sync_characters.py 를 실행하세요.`;
};
// 불러오기: 예시 JSON의 자세는 무시하고 지금 보고 있는 자세를 그대로 둔다
const loadData = d => {
  if (!d || !d.spec || !SIX.includes(d.spec.k)) throw new Error('캐릭터 예시 JSON이 아니에요');
  const keepPose = spec.pose || 0;
  setSpec(newSpec(d.spec.k, { ...JSON.parse(JSON.stringify(d.spec)), pose: keepPose }));
  nameIn.value = d.name || '';
};
const file = el('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' }, onchange: async e => {
  try { loadData(JSON.parse(await e.target.files[0].text())); msg.textContent = '불러왔어요(자세는 불러오지 않아요).'; } catch (err) { msg.textContent = '불러오기 실패: ' + err.message; }
  e.target.value = ''; } });

lab.append(
  el('h1', {}, '캐릭터 생성기'),
  el('div', { class: 'row' }, nameIn),
  el('div', { class: 'row' },
    el('button', { class: 'btn', onclick: () => { const r = randomSpec(); r.hold = 1; setSpec(r); } }, '🎲 무작위'),
    el('button', { class: 'btn primary', onclick: exportJson }, '⬇ JSON 내보내기'),
    el('button', { class: 'btn', onclick: () => file.click() }, '불러오기'), file),
  el('div', { class: 'row' }, sel, el('button', { class: 'btn', onclick: () => { const i = +sel.value; if (i >= 0 && examples[i]) { try { loadData(examples[i]); msg.textContent = `'${examples[i].name}' 예시를 불러왔어요.`; } catch (err) { msg.textContent = err.message; } } } }, '예시 불러오기')),
  el('div', { class: 'row' }, el('label', { style: { fontSize: '12px', whiteSpace: 'nowrap' } }, 'PS1 해상도 ', resLabel), resIn),
  el('div', { class: 'row' }, panBtn, el('button', { class: 'btn', onclick: () => rebuild(false) }, '시점 초기화')),
  msg,
  el('div', { class: 'note' }, '꾸민 뒤 내보내기 → 파일을 besisi/character-examples/ 에 넣고 python tools/sync_characters.py. 자세(내밀기·수줍게 등)는 저장되지 않고, 화면이 캐릭터마다 정해 줘요.'),
  (box.append(kinds, opts), box));

let examples = [];
loadCharacterExamples().then(list => {
  examples = list; sel.replaceChildren(el('option', { value: -1 }, list.length ? '— 올려 둔 예시 —' : '(올려 둔 예시 없음)'), ...list.map((x, i) => el('option', { value: i }, x.name)));
}).catch(() => { sel.replaceChildren(el('option', { value: -1 }, '(예시를 불러오지 못함)')); });

stage.setInset(Math.round(innerHeight * 0.54));
rebuild(false); mount();
