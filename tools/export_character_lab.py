"""캐릭터 생성기를 꽃 생성기 폴더(flower-generator-handoff)로 복사한다 — 꽃 생성기의 서버(예: 127.0.0.1:5500)에서도 /characters.html 로 열리게.

  python tools/export_character_lab.py [생성기 폴더]

원본은 항상 besisi 쪽이다(여기서 고치고 이 스크립트를 다시 돌린다). 만드는 것(생성기 폴더 안):
  characters.html            캐릭터 생성기 페이지
  characters-lab/            characters.js · stage.js · bouquet-v0.js · ui.js · 스타일 · 글꼴 · lab.js(import 주소만 바꾼 복사본) · examples.js
  character-examples/        besisi/public/characters/examples 의 예시(자세 없음) + index.json  → 생성기의 '예시 불러오기' 목록
"""
import json, os, re, shutil, sys

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
GEN = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.abspath(os.path.join(ROOT, '..', 'bouquet', 'flower-generator-handoff'))
LAB = os.path.join(GEN, 'characters-lab')
os.makedirs(os.path.join(LAB, 'fonts'), exist_ok=True)
rd = lambda p: open(p, encoding='utf-8').read()
def wr(p, s): open(p, 'w', encoding='utf-8', newline='\n').write(s)

# 1) 그대로 복사
for src, dst in [('src/scene3d/characters.js', 'characters.js'), ('src/scene3d/stage.js', 'stage.js'), ('src/scene3d/bouquet-v0.js', 'bouquet-v0.js'), ('src/ui.js', 'ui.js'),
                 ('src/theme.css', 'theme.css'), ('src/parts.css', 'parts.css'), ('src/fonts/DOSSaemmul.woff2', 'fonts/DOSSaemmul.woff2')]:
    shutil.copyfile(os.path.join(ROOT, src), os.path.join(LAB, dst))

# 2) lab.js: import 주소를 같은 폴더 기준으로
lab = rd(os.path.join(ROOT, 'src/tools/characters-lab.js'))
lab = lab.replace("'../scene3d/stage.js'", "'./stage.js'").replace("'../ui.js'", "'./ui.js'").replace("'../scene3d/characters.js'", "'./characters.js'").replace("'../scene3d/previews.js'", "'./examples.js'")
wr(os.path.join(LAB, 'lab.js'), "// (besisi/src/tools/characters-lab.js 의 복사본 — besisi 에서 고치고 tools/export_character_lab.py 로 다시 복사)\n" + lab)
wr(os.path.join(LAB, 'examples.js'), """// 생성기 폴더용 예시 목록 읽기: ../character-examples/index.json (besisi 의 예시를 export_character_lab.py 가 복사해 둔 것). 없으면 빈 목록.
export async function loadCharacterExamples(){
  try {
    const names = JSON.parse(await (await fetch('./character-examples/index.json')).text());
    const list = await Promise.all(names.map(async n => JSON.parse(await (await fetch('./character-examples/' + n)).text())));
    return list.filter(d => d && d.spec && d.spec.k).map(d => { const spec = JSON.parse(JSON.stringify(d.spec)); delete spec.pose; return { name: d.name || '', spec }; });
  } catch (e) { return []; }
}
""")

# 3) 페이지: 같은 HTML, three 는 생성기의 lib, 경로는 characters-lab/
html = rd(os.path.join(ROOT, 'characters.html'))
html = re.sub(r'<script type="importmap">.*?</script>', '<script type="importmap">{ "imports": { "three": "./lib/three.module.js", "three/addons/": "./lib/addons/" } }</script>', html, count=1, flags=re.S)
html = html.replace('/src/theme.css', './characters-lab/theme.css').replace('/src/parts.css', './characters-lab/parts.css').replace('/src/tools/characters-lab.js', './characters-lab/lab.js')
wr(os.path.join(GEN, 'characters.html'), html)

# 4) 예시 복사
dst = os.path.join(GEN, 'character-examples'); os.makedirs(dst, exist_ok=True)
for f in os.listdir(dst): os.remove(os.path.join(dst, f))
src = os.path.join(ROOT, 'public', 'characters', 'examples'); names = []
if os.path.isdir(src):
    for f in sorted(os.listdir(src)):
        if f.endswith('.json') and f != 'index.json': shutil.copyfile(os.path.join(src, f), os.path.join(dst, f)); names.append(f)
json.dump(names, open(os.path.join(dst, 'index.json'), 'w', encoding='utf-8'))
print('완료: 생성기 폴더에 characters.html, characters-lab/, character-examples/ (예시', len(names), '개)')
