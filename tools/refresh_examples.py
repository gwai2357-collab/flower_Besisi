"""꽃다발 예시를 꽃 생성기의 최신 종으로 다시 저장 — flower-examples/*.json 에 박혀 있는 옛 종 설계도(designs)를 뺀다.

  python tools/refresh_examples.py      (그다음 python tools/sync_examples.py 로 화면에 올림)

꽃다발 생성기(bouquet.html)는 예시를 내보낼 때 쓰인 종의 설계도를 그 순간 값으로 함께 담는다. 그 뒤 꽃 생성기에서 종을 고쳐도
예시는 옛 모양으로 그려졌다. 앱에 같은 종(public/flower/species/<id>.json)이 있으면 박힌 설계도를 빼서 최신 종으로 그려지게 한다.
앱에 없는 종(그 예시에서만 쓰는 종)의 설계도는 그대로 둔다. 배치 값(변주·크기 랜덤·겹치지 않기)은 생성기에서 저장한 값 그대로.
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, 'flower-examples'); LIB = os.path.join(ROOT, 'public', 'flower', 'species')

def main():
    lib = {os.path.splitext(f)[0] for f in os.listdir(LIB) if f.endswith('.json') and not f.startswith('_')}
    for fn in sorted(os.listdir(SRC)):
        if not fn.endswith('.json'): continue
        p = os.path.join(SRC, fn); d = json.load(open(p, encoding='utf-8'))
        ds = d.get('designs') or {}; drop = [k for k in ds if k in lib]; keep = [k for k in ds if k not in lib]
        for k in drop: del ds[k]
        if ds: d['designs'] = ds
        else: d.pop('designs', None)
        d.setdefault('layout', {})['avoid'] = True   # 꽃끼리 겹치지 않기(기본)
        json.dump(d, open(p, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=1)
        print(f'  {fn}: 최신 종으로 {len(drop)}개' + (f', 예시에만 있는 종 유지 {keep}' if keep else ''))

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8'); main()
