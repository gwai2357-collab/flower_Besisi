"""작은 JSON 파일 수백 개를 폴더마다 하나(_bundle.json)로 묶는다 — 폰에서 첫 화면이 뜨기 전에 요청 수백 번을 기다리지 않게.

  python tools/bundle_util.py          # 모든 예시·종 폴더의 _bundle.json 을 다시 만든다
다른 sync_*.py 가 끝에서 자기 폴더에 대해 make_bundle() 을 부른다. 앱(src/bundle.js)은 폴더의 파일 요청이 오면 먼저 _bundle.json 에서 찾고, 없을 때만 개별 파일을 받는다.
번들 안에는 그 폴더의 모든 *.json 이 파일 이름을 키로 들어 있다(index.json 포함).
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
DIRS = ['public/flower/species', 'public/flower/examples', 'public/characters/examples', 'public/gifts/examples', 'public/snap/examples']

def make_bundle(rel_dir):
    d = os.path.join(ROOT, rel_dir)
    if not os.path.isdir(d): return 0
    out = {}
    for fn in sorted(os.listdir(d)):
        if not fn.lower().endswith('.json') or fn == '_bundle.json': continue
        try: out[fn] = json.load(open(os.path.join(d, fn), encoding='utf-8'))
        except Exception as e: print('  번들에서 건너뜀:', rel_dir, fn, e)
    json.dump(out, open(os.path.join(d, '_bundle.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
    return len(out)

def make_all():
    for rel in DIRS:
        n = make_bundle(rel)
        if n: print(f'  번들 {rel}/_bundle.json ({n}개)')

if __name__ == '__main__': make_all()
