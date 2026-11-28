"""꽃다발 생성기 '예시들을 최신 종으로 다시 저장'(bouquet.html)이 내려 준 examples-refreshed.json 을 flower-examples/ 에 푼다.

  python tools/import_examples.py <examples-refreshed.json 경로>
  python tools/sync_examples.py            (화면에 올림)

같은 파일 이름의 예시는 덮어쓴다(바꾸기 전 것은 flower-examples-backup-<날짜>/ 에 남김).
"""
import datetime, json, os, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
DST = os.path.join(ROOT, 'flower-examples')

def main():
    if len(sys.argv) < 2: raise SystemExit('사용: python tools/import_examples.py <examples-refreshed.json>')
    pack = json.load(open(sys.argv[1], encoding='utf-8'))
    if pack.get('kind') != 'bouquet-examples-refresh': raise SystemExit('꽃다발 생성기의 다시 저장 파일이 아니에요')
    bk = os.path.join(ROOT, 'flower-examples-backup-' + datetime.date.today().isoformat()); os.makedirs(bk, exist_ok=True)
    for f in pack['files']:
        name = os.path.basename(f['name']); p = os.path.join(DST, name)
        if os.path.exists(p): shutil.copyfile(p, os.path.join(bk, name))
        json.dump(f['data'], open(p, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=1)
        print('  ', name, '종', len(f['data'].get('designs') or {}))
    print(f'{len(pack["files"])}개를 flower-examples/ 에 넣었어요(이전 것은 {os.path.basename(bk)}/). 이어서 python tools/sync_examples.py')

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8'); main()
