"""꽃 생성기 '작업한 종 모두 내려받기'(editor.html)가 내려 준 species-export.json 을 꽃 생성기의 species/ 폴더에 종 파일로 넣는다.

  python tools/import_species.py <species-export.json>               # 종 폴더에 없는 종만 새로 넣음(기본)
  python tools/import_species.py <species-export.json> --overwrite   # 이미 있는 종도 고친 것으로 덮어씀(덮기 전 species-backup-<날짜>/ 에 백업)
  python tools/import_species.py <species-export.json> --only new-flower-4,new-flower-3   # 고른 종만

그다음 python tools/sync_flower.py 로 앱에 반영(종 폴더의 종은 앱의 꽃 고르기 목록에도 나옴).
종 파일 이름은 종 id 그대로(new-flower-4.json 등) — 꽃다발 예시가 그 id 로 찾기 때문.
"""
import datetime, json, os, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
GEN = os.path.abspath(os.path.join(ROOT, '..', 'bouquet', 'flower-generator-handoff')); SP = os.path.join(GEN, 'species')

def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; flags = [a for a in sys.argv[1:] if a.startswith('--')]
    if not args: raise SystemExit(__doc__)
    pack = json.load(open(args[0], encoding='utf-8'))
    if pack.get('kind') != 'species-export': raise SystemExit('꽃 생성기의 내려받기 파일이 아니에요')
    only = next((f.split('=', 1)[1].split(',') for f in flags if f.startswith('--only=')), None)
    if '--only' in flags: raise SystemExit('--only=id,id 처럼 써 주세요')
    over = '--overwrite' in flags
    idx_p = os.path.join(SP, 'index.json'); idx = json.load(open(idx_p, encoding='utf-8'))
    bk = os.path.join(GEN, 'species-backup-' + datetime.date.today().isoformat())
    added, replaced, skipped = [], [], []
    for sid, d in pack['designs'].items():
        if only and sid not in only: continue
        fn = sid + '.json'; p = os.path.join(SP, fn)
        if os.path.exists(p):
            if not over: skipped.append(sid); continue
            os.makedirs(bk, exist_ok=True); shutil.copyfile(p, os.path.join(bk, fn)); replaced.append(sid)
        else: added.append(sid)
        json.dump(d, open(p, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=2)
        if fn not in idx: idx.append(fn)
    json.dump(idx, open(idx_p, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False)
    name = lambda i: pack['designs'][i].get('name') or i
    print('새로 넣음:', ', '.join(f'{name(i)}({i})' for i in added) or '없음')
    if replaced: print('덮어씀(백업: ' + os.path.basename(bk) + '):', ', '.join(f'{name(i)}({i})' for i in replaced))
    if skipped: print('이미 있어서 건너뜀(--overwrite 로 덮어쓰기):', ', '.join(f'{name(i)}({i})' for i in skipped))
    print('다음: python tools/sync_flower.py')

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8'); main()
