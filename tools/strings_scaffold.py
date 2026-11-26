"""영어판(strings.en.js) 번역 틀을 만든다 — 한국어 문구 파일(strings.ko.js)과 같은 구조에, 칸마다 한국어 원문을 주석으로 붙여 준다.

  python tools/strings_scaffold.py

- 번역은 src/strings.en.js 의 '' 자리에 영어를 채운다. 비워 두면 그 문구는 한국어로 나온다(자동으로 한국어로 대신함).
- 문구를 더하거나 고쳐서 strings.ko.js 가 바뀐 뒤 다시 돌리면, 이미 채워 둔 번역은 그대로 두고 새 칸만 비어 있게 더해진다. ko 에서 지운 칸은 en 에서도 빠진다.
- {이름}·{n}·{p0} 처럼 중괄호로 싸인 칸은 화면이 값을 끼워 넣는 자리이므로 번역에서도 그대로 둘 것.
- 언어 바꾸기: 주소에 ?lang=en (이 브라우저에 저장됨) 또는 설정 구름의 EN/KR 버튼.
"""
import os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
KO = os.path.join(ROOT, 'src', 'strings.ko.js'); EN = os.path.join(ROOT, 'src', 'strings.en.js')

class P:
    def __init__(self, s): self.s = s; self.i = 0
    def ws(self):
        s = self.s
        while self.i < len(s):
            if s[self.i].isspace(): self.i += 1
            elif s.startswith('//', self.i):
                while self.i < len(s) and s[self.i] != '\n': self.i += 1
            elif s.startswith('/*', self.i): self.i = s.index('*/', self.i) + 2
            else: break
    def string(self):
        q = self.s[self.i]; self.i += 1; out = []
        while self.s[self.i] != q:
            c = self.s[self.i]
            if c == '\\':
                n = self.s[self.i + 1]; self.i += 2
                out.append({'n': '\n', 't': '\t'}.get(n, n))
            else: out.append(c); self.i += 1
        self.i += 1; return ''.join(out)
    def value(self):
        self.ws(); c = self.s[self.i]
        if c == '{': return self.obj()
        if c == '[': return self.arr()
        if c in '\'"`': return self.string()
        j = self.i
        while self.s[j] not in ',}]\n': j += 1
        raw = self.s[self.i:j].strip(); self.i = j; return raw   # 숫자·불리언 등은 글자 그대로
    def key(self):
        self.ws(); c = self.s[self.i]
        if c in '\'"': return self.string()
        m = re.match(r'[A-Za-z0-9_$]+', self.s[self.i:]); self.i += len(m.group(0)); return m.group(0)
    def obj(self):
        self.i += 1; out = {}
        while True:
            self.ws()
            if self.s[self.i] == '}': self.i += 1; return out
            k = self.key(); self.ws(); assert self.s[self.i] == ':', (self.s[self.i - 20:self.i + 20]); self.i += 1
            out[k] = self.value(); self.ws()
            if self.s[self.i] == ',': self.i += 1
    def arr(self):
        self.i += 1; out = []
        while True:
            self.ws()
            if self.s[self.i] == ']': self.i += 1; return out
            out.append(self.value()); self.ws()
            if self.s[self.i] == ',': self.i += 1

def load(path):
    if not os.path.isfile(path): return {}
    s = open(path, encoding='utf-8').read(); i = s.find('export default')
    if i < 0: return {}
    p = P(s[i + len('export default'):]); p.ws()
    return p.value() if p.s[p.i] == '{' else {}

def q(s): return "'" + s.replace('\\', '\\\\').replace("'", "\\'").replace('\n', '\\n') + "'"
def ident(k): return k if re.fullmatch(r'[A-Za-z_$][A-Za-z0-9_$]*', k) else q(k)

def emit(ko, en, ind, lines):
    pad = '  ' * ind
    for k, v in ko.items():
        e = en.get(k) if isinstance(en, dict) else None
        if isinstance(v, dict):
            lines.append(f'{pad}{ident(k)}: {{'); emit(v, e if isinstance(e, dict) else {}, ind + 1, lines); lines.append(f'{pad}}},')
        elif isinstance(v, list):
            lines.append(f'{pad}{ident(k)}: [')
            for j, x in enumerate(v):
                ex = e[j] if isinstance(e, list) and j < len(e) and isinstance(e[j], str) else ''
                if isinstance(x, str): lines.append(f'{pad}  {q(ex)},   // {x}')
                else: lines.append(f'{pad}  {q("")},   // (구조가 문자열이 아님: ko 파일 참고)')
            lines.append(f'{pad}],')
        else:
            ex = e if isinstance(e, str) else ''
            note = v.replace('\n', ' ') if isinstance(v, str) else str(v)
            lines.append(f'{pad}{ident(k)}: {q(ex)},   // {note}')

def main():
    ko = load(KO); en = load(EN)
    lines = ['// 영어판 문구. strings.ko.js 와 같은 구조이고, 오른쪽 주석이 한국어 원문이다. \'\' 로 비워 두면 그 칸은 한국어로 나온다.',
             '// 틀은 python tools/strings_scaffold.py 가 만든다(번역은 그대로 두고 새 칸만 더함). {이름}·{n} 같은 칸은 번역에서도 그대로 둘 것.', 'export default {']
    emit(ko, en, 1, lines); lines.append('};')
    open(EN, 'w', encoding='utf-8', newline='\n').write('\n'.join(lines) + '\n')
    def count(d):
        n = 0
        for v in d.values():
            n += count(v) if isinstance(v, dict) else (len(v) if isinstance(v, list) else 1)
        return n
    def filled(d, e):
        n = 0
        for k, v in d.items():
            ev = e.get(k) if isinstance(e, dict) else None
            if isinstance(v, dict): n += filled(v, ev if isinstance(ev, dict) else {})
            elif isinstance(v, list): n += sum(1 for j in range(len(v)) if isinstance(ev, list) and j < len(ev) and ev[j])
            elif isinstance(ev, str) and ev: n += 1
        return n
    print(f'strings.en.js 갱신: 문구 {count(ko)}칸 중 번역 {filled(ko, en)}칸')

if __name__ == '__main__': main()
