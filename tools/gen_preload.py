"""index.html 에 모듈 미리 받기(<link rel="modulepreload">) 목록을 넣는다 — 모듈이 수백 개라 차례로(import 가 import 를 부르며) 받으면 폰에서 한참 걸린다. 미리 알려 주면 한꺼번에 받는다.

  python tools/gen_preload.py     (stamp.py 가 커밋 전에 같이 돌린다)
src/main.js 에서 시작해 정적 import(상대 경로)를 따라가 모은 파일 목록을 index.html 의 <!-- preload:start --> ~ <!-- preload:end --> 사이에 쓴다.
"""
import os, re

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
IMP = re.compile(r"""(?:^|[;\n])\s*(?:import|export)\s[^'"`;]*?from\s*['"](\.[^'"]+)['"]|(?:^|[;\n])\s*import\s*['"](\.[^'"]+)['"]""")

def closure(entry):
    seen, order, stack = set(), [], [entry]
    while stack:
        p = stack.pop(0)
        if p in seen or not os.path.isfile(p): continue
        seen.add(p); order.append(p)
        src = open(p, encoding='utf-8').read()
        for m in IMP.finditer(src):
            rel = m.group(1) or m.group(2)
            q = os.path.normpath(os.path.join(os.path.dirname(p), rel))
            if q not in seen: stack.append(q)
    return order

def main():
    files = closure(os.path.join(ROOT, 'src', 'main.js'))
    urls = ['/' + os.path.relpath(f, ROOT).replace(os.sep, '/') for f in files]
    block = '<!-- preload:start (tools/gen_preload.py 가 만든다) -->\n' + '\n'.join(f'<link rel="modulepreload" href="{u}">' for u in urls) + '\n<!-- preload:end -->'
    p = os.path.join(ROOT, 'index.html'); s = open(p, encoding='utf-8').read()
    if '<!-- preload:start' in s: s = re.sub(r'<!-- preload:start.*?<!-- preload:end -->', lambda m: block, s, flags=re.S)
    else:
        tag = '<script type="module" src="/src/main.js"></script>'
        assert tag in s, 'index.html 에서 main.js 스크립트 줄을 찾지 못했어요'
        s = s.replace(tag, block + '\n' + tag, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    print(f'  modulepreload {len(urls)}개')

if __name__ == '__main__': main()
