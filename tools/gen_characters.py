"""ref/characters-v0.html 의 캐릭터 코드를 src/scene3d/characters.js 로 옮기는 변환기 (원본 코드는 그대로 두고 바깥 연결만 바꾼다).
사용: python tools/gen_characters.py   (다시 돌리면 같은 결과)
"""
import re, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
L = (root / 'ref' / 'characters-v0.html').read_text(encoding='utf-8').split('\n')
def find(prefix, start=0):
    for i in range(start, len(L)):
        if L[i].startswith(prefix): return i
    raise SystemExit('못 찾음: ' + prefix)

i_mat = find('const matCache')
i_scene = find('// ---------- 장면 ----------')
build_part = '\n'.join(L[i_mat:i_scene])

i_pose = find('// ---------- 포즈 (건네기)')
i_move = find('// ---------- 움직임 ----------')
pose_part = '\n'.join(L[i_pose:i_move])

# tick 안의 캐릭터별 움직임 (for 안쪽 본문)
i_for = find('  for (const k of ORDER){', i_move)
i_tilt = find('  // 기울이기', i_for)
body = L[i_for + 1:i_tilt - 1]   # 마지막 '  }' 줄은 뺌
body = [l for l in body if not l.strip().startswith('const u = chars[k].userData')]
anim_part = 'export function animateChar(k, u, t){\n  const p = t + u.phase;\n' + '\n'.join(body) + '\n}'

i_opts = find('let optTab')
i_end = find('document.querySelectorAll', i_opts)
opts_part = '\n'.join(L[i_opts:i_end])
opts_part = opts_part.replace("const root = $('opts'); root.innerHTML = '';", "const root = OPTS.el; root.innerHTML = '';")
assert 'OPTS.el' in opts_part
# 포즈는 '소품' 탭으로(소품 칩 뒤에 이어서 나옴)
_pose = "seg('포즈 (건네기)', ['기본','내밀기','수줍게','짠'], 'pose');"
assert opts_part.count(_pose) == 1, '포즈 줄을 못 찾음'
opts_part = opts_part.replace(_pose, "tab('소품');" + chr(10) + '  ' + _pose + chr(10) + "  box.lastElementChild.classList.add('keep-pose'); box.lastElementChild.previousElementSibling.classList.add('keep-pose');   // 확정 뒤에는 이 둘(포즈 제목·버튼)만 남기고 나머지는 숨김(.charopts.locked)")
# '들고 있는 꽃' 항목은 개발용이라 옵션에서 뺀다(캐릭터는 화면이 정한 값으로 꽃을 든다)
_hold = "seg('들고 있는 꽃', ['한 송이','작은 다발','큰 다발'], 'hold');"
assert opts_part.count(_hold) == 1, '들고 있는 꽃 줄을 못 찾음'
opts_part = opts_part.replace(_hold, '')
# 탭을 바꿀 때 바깥(화면)에 알리기: 탭 막대에서 눌러도 바깥의 '계속 꾸미기' 버튼이 따라가도록
_tab = "b.onclick = () => { optTab = t; renderOpts(); }; bar.append(b); });"
assert opts_part.count(_tab) == 1, '탭 버튼 줄을 못 찾음'
opts_part = opts_part.replace(_tab, "b.onclick = () => { optTab = t; renderOpts(); OPTS.onTab && OPTS.onTab(t); }; bar.append(b); });")

head = '''// 캐릭터: 꽃망울 · 캐릭터 실험 v0(ref/characters-v0.html)의 코드를 tools/gen_characters.py로 옮긴 것. 직접 고치지 말고 변환기를 고칠 것.
// 바깥에서는 makeCharacter(spec, { bouquet }) / animateChar / mountCharacterOptions 만 쓴다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { snappable } from './bouquet-v0.js';
import { SNAP } from './stage.js';
const V3 = THREE.Vector3;
const PS1 = SNAP.bouquet;
const $ = id => document.getElementById(id);
'''
tail = '''
// ================= 바깥으로 내보내는 부분 =================
export { build, PALETTE, NAMES, ACC, specs as SPECS, POSES };
// 꽃망울에서 고를 수 있는 6종 (핸드오프의 "캐릭터 6종")
export const SIX = [...(SEASON_ON() ? ['snow'] : []), 'cat', 'dog', 'bear', 'rabbit', 'fox', 'human', 'hamster', 'bird', 'dino', 'robot', 'elephant', 'giraffe', 'fish', 'potato', 'sweet', 'dumpling', 'tv', 'phone', 'can', 'rose', 'daisy'];   // 캐릭터 실험 v0의 21종 전부 (이름은 SIX 지만 이제 전체 목록)
// 화면에 보여 주는 이름들 (옵션 패널과 같은 목록)
export const HAIR_STYLES = ['짧은','단발','올림','파마','장발','없음','가르마펌','장발 가르마','히메컷','장발 웨이브','땋은머리','묶음 애교머리','올린 컬','긴 옆가르마','반삭'];
export const POSE_LABELS = ['기본','내밀기','수줍게','짠'];
export const accLabel = k => (ACC.find(x => x[0] === k) || [k, k])[1];
export const newSpec = (k, over = {}) => ({ ...JSON.parse(JSON.stringify(specs[k])), acc: {}, accC: {}, hold: 2, pose: 0, ...over });
export function randomSpec(){
  const k = SIX[Math.floor(Math.random() * SIX.length)], pal = PALETTE[k], pick = a => Math.floor(Math.random() * a.length);
  const s = newSpec(k, { cloth: pick(PALETTE.cloth), eye: pick(PALETTE.eye) });
  if (k === 'human'){ s.skin = pick(PALETTE.human.skin); s.hair = pick(PALETTE.human.hair); s.style = pick([0, 1, 2, 3, 4]); } else s.fur = pick(pal.fur);
  // 소품: 묶음(헤드폰·이어폰 / 안경류 / 모자류)마다 40% 확률로 하나씩, 루돌프는 10%, 색은 무작위. 포즈도 무작위.
  for (const g0 of ACC_EXCL){ const g = g0.filter(x => x !== 'santa' || SEASON_ON()); if (Math.random() < 0.4){ const k2 = g[pick(g)]; s.acc[k2] = 1; s.accC[k2] = pick(PALETTE.acc); } }
  if (Math.random() < 0.1){ s.acc.rd = 1; s.accC.rd = pick(PALETTE.acc); }
  s.pose = pick(POSE_LABELS);
  return s;
}
// 캐릭터 만들기. bouquet({items, wrap})가 있으면 들고 있는 다발을 그 다발의 미니 버전으로 바꿔 끼운다(hold=2: 큰 다발).
export function makeCharacter(spec, { bouquet, renderBouquet } = {}){
  const s = { ...spec, hold: bouquet ? 2 : (spec.hold ?? 0), noTilt: !!(bouquet && bouquet.single) };   // 한 송이를 들면 고개 갸우뚱 없음
  const root = build(s);
  if (bouquet && renderBouquet){
    const FG = root.userData.F.children[0], B = FG.children[FG.children.length - 1];   // build가 마지막에 FG.add(B)
    B.traverse(o => o.geometry && o.geometry.dispose()); B.clear();
    const bq = renderBouquet(bouquet); bq.scale.setScalar(bouquet.scale || 0.5); bq.position.set(0, -0.18, 0); B.add(bq);
  }
  root.userData.charAnim = t => animateChar(spec.k, root.userData, t);   // stage가 매 프레임 부름
  return root;
}
// 옵션 패널: container 안에 캐릭터 실험 v0의 탭·칩·슬라이더를 그린다. 바뀔 때마다 onRebuild(새 캐릭터)를 부른다.
export function mountCharacterOptions(container, spec, onRebuild, opts = {}){
  OPTS.el = container; OPTS.rebuild = onRebuild; view = spec.k; specs[view] = spec; spec.acc = spec.acc || {}; spec.accC = spec.accC || {};
  OPTS.make = opts.make || (() => build(spec)); chars[view] = opts.current || null; OPTS.onTab = opts.onTab || null; renderOpts();
}
// 꾸미기 탭(얼굴 → 머리·털 → 몸·옷 → 소품) 바깥에서 읽고 바꾸기: '계속 꾸미기' 버튼이 다음 탭으로 넘기는 데 씀
export const TAB_NAMES = TABS;
export const getCharacterTab = () => optTab;
export function setCharacterTab(name){ if (!TABS.includes(name)) return; optTab = name; renderOpts(); OPTS.onTab && OPTS.onTab(name); }
'''
glue = '''
const OPTS = { el: null, rebuild: () => {}, make: null };
let view = 'cat'; const chars = {};
function rebuild(k){ chars[k] = OPTS.make(); OPTS.rebuild(chars[k]); }
function makeIcons(){}
'''
out = head + build_part + '\n' + pose_part + '\n' + anim_part + '\n' + glue + opts_part + tail
# 옷 색에 검정 추가(맨 뒤에 붙여서 기존 캐릭터의 옷 색 번호는 그대로)
_old = "cloth: ['#e86f7f','#7fa6d9','#f2d16b','#8bbf8a','#f4efe6'],"
assert _old in out, '옷 색 목록을 못 찾음'
out = out.replace(_old, "cloth: ['#e86f7f','#7fa6d9','#f2d16b','#8bbf8a','#f4efe6','#26262b'],")
# 머리 색에 회색 추가(맨 뒤에 붙여서 기존 캐릭터의 머리 색 번호는 그대로)
_oldh = "hair:['#2a2220','#6b4430','#d7b46a','#b5503c'] },"
assert _oldh in out, '머리 색 목록을 못 찾음'
out = out.replace(_oldh, "hair:['#2a2220','#6b4430','#d7b46a','#b5503c','#e4e4e8'] },")
(root / 'src' / 'scene3d' / 'characters.js').write_text(out, encoding='utf-8')
print('ok', len(out))
