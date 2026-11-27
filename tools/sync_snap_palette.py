"""감사 스냅 사진 엔진(public/snap/index.html)의 캐릭터 색 목록(PALETTE)을 캐릭터 생성기(src/scene3d/characters.js)와 같게 맞춘다.

  python tools/sync_snap_palette.py      (tools/stamp.py 가 커밋 전에 자동으로 부른다)

사진 엔진은 캐릭터 만드는 코드를 따로 갖고 있어서, 생성기에 새 색(예: 검정 옷, 흰 머리)을 더하면 엔진 쪽 목록엔 없어
스냅 사진에서 그 부분이 안 나오는 버그가 생긴다(색 번호가 목록 밖). 이 도구가 PALETTE 블록을 그대로 복사해 막는다.
"""
import os, sys

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, 'src', 'scene3d', 'characters.js'); DST = os.path.join(ROOT, 'public', 'snap', 'index.html')

def span(t):
    i = t.index('const PALETTE'); j = t.index('\n};', i) + 3; return i, j

def main():
    a = open(SRC, encoding='utf-8', newline='').read(); s = open(DST, encoding='utf-8', newline='').read()
    i2, j2 = span(a); blk = a[i2:j2].replace('\r\n', '\n'); i, j = span(s)
    if '\r\n' in s: blk = blk.replace('\n', '\r\n')
    if s[i:j] == blk: return False
    open(DST, 'w', encoding='utf-8', newline='').write(s[:i] + blk + s[j:]); print('  스냅 엔진 캐릭터 색 목록을 생성기와 맞춤'); return True

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8'); main()
