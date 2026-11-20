"""꽃 생성기(flower-generator-handoff)의 코어·종·재질·꽃다발 조립 코드를 꽃망울(besisi)로 가져온다.

  python tools/sync_flower.py [생성기 폴더] [예시 JSON 폴더]

만드는 것:
  src/flower/flower-core.js, legacy-species.js   생성기 파일 그대로 복사
  src/flower/bouquet-build.js                    생성기 bouquet.html 의 '꽃다발 조립' 부분만 잘라 모듈로 만든 것(화면·UI 코드는 뺌)
  public/flower/species/, public/flower/materials/   종·공유 재질 JSON
  public/flower/examples/*.json + index.json     화면에 보여 줄 잘 만든 꽃다발 예시(생성기에서 내보낸 JSON)

생성기가 바뀌면 이 스크립트를 다시 돌리면 된다(bouquet-build.js 는 손으로 고치지 말 것).
"""
import json, os, re, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
GEN = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.abspath(os.path.join(ROOT, '..', 'bouquet', 'flower-generator-handoff'))
EX = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(os.path.expanduser('~'), 'Downloads')

# 화면에 올릴 예시 (파일 이름 → 영문 id). 순서가 곧 메인 화면에서 넘어가는 순서.
EXAMPLES = [
    ('흰-빨강-다발.json', 'white-red'), ('코스모스-종이가방.json', 'cosmos-bag'), ('코스모스-꽃다발 (1).json', 'cosmos-b'), ('데이지-종이가방.json', 'daisy-bag'),
    ('보라색-꽃다발.json', 'purple'), ('해바라기-꽃다발-파란색-카드.json', 'sunflower-blue'), ('해바라기-꽃다발 (1).json', 'sunflower-b'),
    ('해바라기-꽃다발.json', 'sunflower-a'), ('코스모스-꽃다발.json', 'cosmos-a'),
]

def rd(p): return open(p, encoding='utf-8').read()
def wr(p, s): os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'w', encoding='utf-8', newline='\n').write(s)

# ---- 1) 코어 복사
os.makedirs(os.path.join(ROOT, 'src', 'flower'), exist_ok=True)
for f in ('flower-core.js', 'legacy-species.js'): shutil.copyfile(os.path.join(GEN, f), os.path.join(ROOT, 'src', 'flower', f))

# ---- 2) bouquet.html 에서 조립 코드만 잘라 모듈로
src = rd(os.path.join(GEN, 'bouquet.html')).replace('\r\n', '\n'); L = src.split('\n')
def at(prefix, start=0):
    for i in range(start, len(L)):
        if L[i].startswith(prefix): return i
    raise SystemExit('찾지 못함: ' + prefix)
iMat = at('// ---------- 재질 ----------'); iSpecies = at('// ---------- 종 목록'); iLoad = at('const fileMasters'); iHead = at('// 꽃머리 크기'); iData = at('// ---------- 다발 데이터')
iPlace = at('// ---------- 다발 배치'); iNote = at('// ---------- 쪽지 카드'); iLetter = at('// ---------- 펼쳐지는 편지 카드')
part = lambda a, b: '\n'.join(L[a:b])
body = '\n'.join([
    part(iMat, iSpecies),          # 재질(포장지·천 무늬·비닐 순서)
    part(iSpecies, iLoad),         # 종 목록 구조(TYPES·ROLE·layout·registerDesign·옛 종)
    part(iHead, iData),            # 꽃머리 크기, 별칭, 색 뽑기
    'let items = [];',
    part(iPlace, iNote),           # 배치·포장·리본 꼬리·buildBouquet
    part(iNote, iLetter),          # 쪽지 카드·태그
])
# 클리핑 평면: 월드 좌표라서 무대가 다발을 옮기거나 키우면 어긋난다 → 평면을 다발 좌표로 만들어 두고 매 프레임 월드로 옮긴다
a = "const clip = new THREE.Plane(new V3(0, 1, 0), -(y0 + BOUQUET_Y + 0.004));"
assert a in body; body = body.replace(a, "const clip = new THREE.Plane(new V3(0, 1, 0), -(y0 + 0.004)); clips.push({ plane:clip, local:clip.clone() });")
assert "let triCount = 0;" in body
body = body.replace("let triCount = 0;", "let triCount = 0; const clips = [];", 1)
a = "triCount = 0; CURL = layout.curl; tails.length = 0;"
assert a in body; body = body.replace(a, "triCount = 0; CURL = layout.curl; tails.length = 0; clips.length = 0;")
# 문서 전역을 쓰는 부분 정리: 기본 이름·카드 크기
body = body.replace("const CW = 0.11, CH = 0.076;", "")
head = """// 꽃 생성기(flower-generator-handoff)의 꽃다발 조립 코드를 모듈로 옮긴 것 — tools/sync_flower.py 가 만든다. 손으로 고치지 말 것.
// 꽃 생성기에서 내보낸 '꽃다발 예시 JSON'을 3D 물체로 만든다: renderFlowerBouquet(예시) → THREE.Group (userData.update(dt, t, 카메라방위각)를 매 프레임 불러 주면 리본 꼬리·쪽지가 움직인다)
import * as THREE from 'three';
import * as C from './flower-core.js';
import { LEGACY_TYPES, setCtx as setLegacyCtx } from './legacy-species.js';
import { PS1 as BOUQUET_SNAP } from '../scene3d/bouquet-v0.js';
const { mulberry32, snappable } = C;
const V3 = THREE.Vector3;
const GA = C.GOLDEN_ANGLE;
const CW = 0.11, CH = 0.076;   // 꽃다발 속 카드 크기
const ONTOP = { depthTest:false, depthWrite:false, transparent:true };   // 편지 표지용 재질 옵션(카드 재질 묶음이 같이 만든다)
// 꽃망울 무대의 PS1 꼭짓점 흔들림 값을 코어와 함께 쓴다(무대가 해상도를 바꾸면 꽃에도 그대로 반영)
C.PS1.uSnap = BOUQUET_SNAP.uSnap; C.PS1.uRes = BOUQUET_SNAP.uRes;
"""
tail = """
const DEFAULT_LAYOUT = { mode:'facade', variation:0.25, curl:0, sizeVar:0.25, wrap:'paper', mainDepth:0.6, sideGreens:true, avoid:true, bow:0.35, frontRow:0.7 };
let ready = null;
// 종·공유 재질을 한 번만 불러온다. base: 'flower/' 폴더의 주소(끝에 /)
export function initFlowerBouquet(base = '/flower/'){
  return ready || (ready = (async () => {
    await C.loadMasters(base + 'materials/');
    const lib = await C.loadSpecies(base + 'species/');
    for (const id in lib) registerDesign(lib[id]);
  })());
}
export const flowerSpeciesIds = () => Object.keys(DESIGNS);
// 예시 JSON(생성기에서 내보낸 것) → 3D 꽃다발. 예시에 들어 있는 종(designs)은 이 한 번만 쓰고 원래대로 되돌린다.
export function renderFlowerBouquet(ex, opts = {}){
  const saved = {};
  for (const id in (ex.designs || {})){ saved[id] = DESIGNS[id] || null; registerDesign(ex.designs[id]); }
  items = (ex.items || []).map(x => { const species = canon(x.species ?? x.type); if (!species) return null; const { type, ...rest } = x; return { ...rest, species }; }).filter(Boolean);
  for (const k of Object.keys(layout)) delete layout[k];
  Object.assign(layout, DEFAULT_LAYOUT, LEGACY, ex.layout || {}); if (opts.wrap) layout.wrap = opts.wrap;
  const g = buildBouquet();
  for (const id in saved){ if (saved[id]) registerDesign(saved[id]); else { delete DESIGNS[id]; delete TYPES[id]; delete ROLE[id]; delete headRCache[id]; } }
  const tl = tails.slice(), cl = clips.slice(), nm = noteMesh, tp = tagPivot; let lastAz = null; const windK = opts.wind ?? 0.5;
  g.userData = { noteMesh:nm, tagPivot:tp, tris:triCount, update(dt, t, az = 0){
    g.updateWorldMatrix(true, false);
    for (const c of cl) c.plane.copy(c.local).applyMatrix4(g.matrixWorld);   // 가방 아래로 빠진 줄기를 자르는 평면을 다발 좌표에서 월드로
    dt = Math.min(dt, 0.05);
    let dAz = lastAz == null ? 0 : az - lastAz; lastAz = az; if (dAz > Math.PI) dAz -= 2*Math.PI; if (dAz < -Math.PI) dAz += 2*Math.PI;
    const drag = Math.max(-1.5, Math.min(1.5, dAz / Math.max(dt, 1e-3) * 0.3)), rx = Math.cos(az), rz = -Math.sin(az);
    for (const m of tl){   // 리본 꼬리: 바람 + 카메라 돌림에 따른 관성(생성기의 animateTails 와 같은 값)
      const T = m.userData.tail, w = windK, ph = T.ph;
      const windX = (Math.sin(t*1.3 + ph) * 0.04 + Math.sin(t*3.1 + ph*2) * 0.016) * w, windZ = (Math.sin(t*0.9 + ph + 1.3) * 0.03 + Math.sin(t*2.3 + ph) * 0.01) * w;
      const tx = windX - drag * rx * 0.13, tz = windZ - drag * rz * 0.13, k = 30, c = 4.2;
      T.vx += (k*(tx - T.sx) - c*T.vx) * dt; T.sx += T.vx * dt; T.vz += (k*(tz - T.sz) - c*T.vz) * dt; T.sz += T.vz * dt;
      const pos = m.geometry.attributes.position.array, b = T.base, n = T.n;
      for (let i = 0; i < pos.length / 3; i++){ const row = i < 2*n + 2 ? Math.floor(i/2) : n, f = Math.pow(row/n, 1.5); pos[i*3] = b[i*3] + T.sx * f; pos[i*3 + 2] = b[i*3 + 2] + T.sz * f; }
      m.geometry.attributes.position.needsUpdate = true; m.geometry.computeVertexNormals();
    }
    if (tp){ tp.rotation.z = Math.sin(t*1.4)*0.16; tp.rotation.x = -0.1 + Math.sin(t*1.1+0.6)*0.08; }
    else if (nm) nm.scale.setScalar(1 + Math.sin(t*2.6)*0.035);
  } };
  return g;
}
export const FLOWER_Y = 0.06;   // 생성기가 다발을 놓는 높이(무대에 올릴 때 같은 값으로 띄우면 모양이 같다)
"""
out = head + body + '\n' + tail
out = out.replace("C.setCtxNote && C.setCtxNote(null);\n  ", "")
wr(os.path.join(ROOT, 'src', 'flower', 'bouquet-build.js'), out)

# ---- 3) 종·재질 JSON 복사
for sub in ('species', 'materials'):
    dst = os.path.join(ROOT, 'public', 'flower', sub)
    shutil.copytree(os.path.join(GEN, sub), dst, dirs_exist_ok=True)   # (윈도에서 폴더째 지우기가 막힐 때가 있어 덮어쓰기)

# ---- 4) 예시 JSON
dst = os.path.join(ROOT, 'public', 'flower', 'examples')
os.makedirs(dst, exist_ok=True); names = []
for f in os.listdir(dst): os.remove(os.path.join(dst, f))
for fn, id in EXAMPLES:
    p = os.path.join(EX, fn)
    if not os.path.exists(p): print('예시 파일이 없어 건너뜀:', fn); continue
    d = json.load(open(p, encoding='utf-8'))
    json.dump(d, open(os.path.join(dst, id + '.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':')); names.append(id + '.json')
json.dump(names, open(os.path.join(dst, 'index.json'), 'w', encoding='utf-8'))
print('완료: 코어 복사, bouquet-build.js 생성, 종/재질 복사, 예시', len(names), '개')
