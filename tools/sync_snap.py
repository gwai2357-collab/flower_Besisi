"""감사 스냅 예시 JSON(임시 캐릭터로 만든 스냅 사진 설계)을 화면에 올린다. 답례 메인 화면에서 돌아가며 보인다.

  1) besisi/snap-examples/ 폴더의 JSON 을 고치거나 넣는다 (앞에 01-, 02- 번호 순서).
       { name, style:'strip'|'single', rel:'love'|'friend', a:{char:'c05'}, b:{char:'c12'}, poses:[포즈 id…], ui:{bg,frame,ftype,filter,msg,sticker}, bq:{n,pal,kinds,wrap,seed} }
       a·b 의 char 는 public/characters/examples/ 의 캐릭터 예시 번호, poses 는 public/snap/index.html 의 POSE_POOL id (네 컷은 4개, 한 장은 1개).
  2) python tools/sync_snap.py
  3) 화면을 새로고침한다.

하는 일: snap-examples/*.json 을 읽어 public/snap/examples/ 로 복사(s01.json …)하고 index.json 을 만든다.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
SRC = os.path.join(ROOT, 'snap-examples'); DST = os.path.join(ROOT, 'public', 'snap', 'examples')

def main():
    os.makedirs(SRC, exist_ok=True); os.makedirs(DST, exist_ok=True)
    for f in os.listdir(DST): os.remove(os.path.join(DST, f))
    names, skipped = [], []
    for fn in sorted(os.listdir(SRC)):
        if not fn.lower().endswith('.json'): continue
        try:
            d = json.load(open(os.path.join(SRC, fn), encoding='utf-8'))
            if d.get('kind') != 'snap-example' or not d.get('poses') or not d.get('a') or not d.get('b'): raise ValueError("snap-example 형식이 아니에요(kind·poses·a·b)")
        except Exception as e:
            skipped.append((fn, str(e))); continue
        out = 's%02d.json' % (len(names) + 1)
        json.dump(d, open(os.path.join(DST, out), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':')); names.append(out)
        print(f'  {out} <- {fn}  ({d.get("name", "")})')
    json.dump(names, open(os.path.join(DST, 'index.json'), 'w', encoding='utf-8'))
    for fn, why in skipped: print('  건너뜀:', fn, '-', why)
    print(f'스냅 예시 {len(names)}개')

if __name__ == '__main__':
    main()
    import bundle_util; bundle_util.make_all()   # 폴더별 한 파일 묶음(_bundle.json)도 다시 만든다(안 그러면 화면이 옛 묶음을 씀)
