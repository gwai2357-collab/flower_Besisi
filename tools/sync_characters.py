"""캐릭터 예시 JSON(캐릭터 생성기 /characters.html 에서 '내보내기'한 파일)을 화면에 올린다.

  1) 내보낸 JSON 을 besisi/character-examples/ 폴더에 넣는다 (파일 이름은 아무거나. 앞에 01-, 02- 처럼 번호를 붙이면 그 순서로 정렬).
  2) python tools/sync_characters.py
  3) 화면을 새로고침한다.

하는 일: character-examples/*.json 을 이름순으로 읽어 형식을 확인하고, **자세(pose)는 지운 채** public/characters/examples/ 로 복사(c01.json …)하며 index.json 을 만든다.
(브라우저는 폴더 안의 파일 목록을 스스로 볼 수 없어서 목록 파일이 필요하다.) 폴더에서 빼고 다시 돌리면 화면에서도 빠진다.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, 'character-examples'); DST = os.path.join(ROOT, 'public', 'characters', 'examples')

def main():
    os.makedirs(SRC, exist_ok=True); os.makedirs(DST, exist_ok=True)
    for f in os.listdir(DST): os.remove(os.path.join(DST, f))
    names, skipped = [], []
    for fn in sorted(os.listdir(SRC)):
        if not fn.lower().endswith('.json'): continue
        try:
            d = json.load(open(os.path.join(SRC, fn), encoding='utf-8'))
            if not isinstance(d, dict) or not isinstance(d.get('spec'), dict) or not d['spec'].get('k'): raise ValueError("'spec.k' 가 없어요(캐릭터 예시 JSON이 아님)")
        except Exception as e:
            skipped.append((fn, str(e))); continue
        d['spec'].pop('pose', None)   # 자세 정보는 불러오지 않는다
        out = 'c%02d.json' % (len(names) + 1)
        json.dump(d, open(os.path.join(DST, out), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':')); names.append(out)
        print(f'  {out} ← {fn}  ({d.get("name", "")}, 종류 {d["spec"]["k"]})')
    json.dump(names, open(os.path.join(DST, 'index.json'), 'w', encoding='utf-8'))
    for fn, why in skipped: print('  건너뜀:', fn, '-', why)
    print(f'캐릭터 예시 {len(names)}개를 올렸어요. 화면을 새로고침하세요.')

if __name__ == '__main__':
    main()
    import bundle_util; bundle_util.make_all()   # 폴더별 한 파일 묶음(_bundle.json)도 다시 만든다(안 그러면 화면이 옛 묶음을 씀)
