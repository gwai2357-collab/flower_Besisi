"""단체 감사 스냅 예시 사진 미리 굽기 — 답례 메인 화면(receive-3-thanks)에 1:1 감사 스냅 예시와 섞여 도는 사진, 보관함 포토월(receive-4-box)에 섞이는 사진.

  (먼저 python tools/serve.py 8000 으로 서버를 켜 둔 상태에서)
  python tools/bake_group_wall.py

단체 감사 스냅 엔진(public/group-snap)을 그대로 열어, 4인 네 컷(예시 구성)과 여러 인원의 단체 한 장 사진을 만들고
라이브(모여드는 움직임) 장면 n장을 가로로 이어 붙여 저장한다.

만드는 것(public/group-snap/wall/):
  index.json — { v, dur(라이브 초), stills, items:[{ id, kind:'four'|'group', w, h, n, sheet, still:[x,y], cells:[[x,y,w,h]...] }] }
  stills.jpg — 모든 사진의 완성 장면을 가로로 이어 붙인 한 장(보관함 포토월이 먼저 흑백 벽을 깔 때)
  gNN.jpg    — 그 사진의 장면 n장을 가로로 이어 붙인 한 장(보관함 벽용, 작게)
  gNN_base.webp + gNN_cells.webp — 크게 볼 때(아래 CS 설명)
캐릭터·꽃·포즈를 바꾸면(엔진 수정) 다시 돌릴 것.
"""
import json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake_wall import CDP, BASE, save_url

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, 'public', 'group-snap', 'wall')
N_FR, SCALE, Q = 16, 0.4, 0.74   # 16장면: 단체는 움직임이 커서 12장면이면 뚝뚝 끊겨 보였음
# 크게 볼 때(답례 메인에서 도는 사진·보관함 크게 보기): 한 장을 통째로 16장면 크게 구우면 펼쳤을 때 40~55MB 라 폰에서 메모리가 모자라
#  (같은 화면의 1:1 사진 엔진 WebGL 이 꺼져 칸이 비었음). 그래서 둘로 나눈다:
#   gNN_base.webp  — 마지막 장면 한 장, 엔진 크기 그대로(제목·문구·날짜 글씨가 깨지지 않게)
#   gNN_cells.webp — 사진 칸 부분(rect)만 CS 배로 줄여 16장면. 보여 줄 때 base 위에 칸 부분만 2배로 키워 덮는다(src/screens/group-wall.js)
CS, HQ_Q = 0.5, 0.8

# 4인 네 컷: 엔진의 예시 구성(PRESETS) 번호 + 프레임 종류
FOURS = [(0, 'plain'), (1, 'pola'), (2, 'plain'), (4, 'film')]
# 단체 한 장: 참여자 수, 포즈, 배경, 프레임 종류, 문구
GROUPS = [(10, 'give', '#bfd8ef', 'plain', '꽃 정말 고마워'), (13, 'vall', '#f2c6cf', 'pola', '고마워요, 다들!'),
          (18, 'faces', '#cfe5c8', 'plain', '다 같이 찰칵'), (22, 'free', '#f5e3b5', 'plain', '최고의 생일'), (25, 'vall', '#bcd3ec', 'plain', '모두 고마워요!')]   # 10명 아래는 사람이 작고 위가 비어 보여서 뺌

GRAB = r"""(async (nfr, scale, q, hs, hq) => {
  const W = ms => new Promise(r => setTimeout(r, ms)), cv0 = document.getElementById('photo');
  __liveFrame(1); await W(400);   // 스티커 그림이 처음 한 번 불러와지도록
  const g = __snap.geom, w = Math.round(g.W * scale), h = Math.round(g.H * scale);
  const sh = document.createElement('canvas'); sh.width = w * nfr; sh.height = h; const x = sh.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  const xs = g.cells.map(c => c.x), ys = g.cells.map(c => c.y), r0 = [Math.min(...xs), Math.min(...ys)], r1 = [Math.max(...g.cells.map(c => c.x + c.w)), Math.max(...g.cells.map(c => c.y + c.h))];
  const rect = [r0[0], r0[1], r1[0] - r0[0], r1[1] - r0[1]], cw = Math.round(rect[2] * hs), ch = Math.round(rect[3] * hs);
  const sh2 = document.createElement('canvas'); sh2.width = cw * nfr; sh2.height = ch; const x2 = sh2.getContext('2d'); x2.imageSmoothingEnabled = true; x2.imageSmoothingQuality = 'high';
  for (let i = 0; i < nfr; i++){ __liveFrame(i / (nfr - 1)); x.drawImage(cv0, 0, 0, g.W, g.H, i * w, 0, w, h); x2.drawImage(cv0, rect[0], rect[1], rect[2], rect[3], i * cw, 0, cw, ch); }
  const base = document.createElement('canvas'); base.width = g.W; base.height = g.H; base.getContext('2d').drawImage(cv0, 0, 0);   // 마지막 장면(s=1) 그대로
  return { w, h, n: nfr, group: g.group, sheet: sh.toDataURL('image/jpeg', q), hq: { w: g.W, h: g.H, rect, cw, ch, base: base.toDataURL('image/webp', 0.9), cells: sh2.toDataURL('image/webp', hq) }, cells: g.cells.map(c => [c.x, c.y, c.w, c.h].map(v => Math.round(v * scale))) };
})"""

def main():
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        if f.endswith(('.jpg', '.webp')): os.remove(os.path.join(OUT, f))
    c = CDP(1100, 1000)
    try:
        c.call('Page.enable'); c.call('Page.navigate', url=BASE + '/public/group-snap/index.html')
        for _ in range(120):
            if c.eval('!!(window.__snap && __snap.people[0] && __snap.people[0].obj && __snap.geom)'): break
            time.sleep(0.5)
        time.sleep(2)
        items = []
        def grab(kind):
            r = c.eval(f'{GRAB}({N_FR}, {SCALE}, {Q}, {CS}, {HQ_Q})'); iid = 'g%02d' % (len(items) + 1)
            save_url(r['sheet'], os.path.join(OUT, iid + '.jpg')); hq = r['hq']; save_url(hq['base'], os.path.join(OUT, iid + '_base.webp')); save_url(hq['cells'], os.path.join(OUT, iid + '_cells.webp'))
            items.append({'id': iid, 'kind': kind, 'w': r['w'], 'h': r['h'], 'n': r['n'], 'sheet': iid + '.jpg', 'big': {'w': hq['w'], 'h': hq['h'], 'rect': hq['rect'], 'cw': hq['cw'], 'ch': hq['ch'], 'base': iid + '_base.webp', 'cells': iid + '_cells.webp'}, 'cells': r['cells']})
            print(f'  {iid} {kind}: {r["w"]}x{r["h"]} x{r["n"]}')
        for pi, ft in FOURS:
            c.eval(f'(async()=>{{ __loadSnap(__presetJson({pi})); Object.assign(__gs.look, {{ ftype: {json.dumps(ft)}, mark: false, names: false, sticker: true }}); __snap.add(0); __snap.setFrozen(true); await new Promise(r => setTimeout(r, 2500)); }})()')
            grab('four')
        c.eval('(async()=>{ __loadSnap(__presetJson(0)); await new Promise(r => setTimeout(r, 1500)); })()')
        for n, pose, bg, ft, text in GROUPS:
            c.eval(f'(async()=>{{ Object.assign(__gs.look, {{ bg: {json.dumps(bg)}, frame: "#fbfaf7", ftype: {json.dumps(ft)}, text: {json.dumps(text)}, mark: false, names: false, sticker: true }}); __snap.add({n} - (__snap.people.length - 1));'
                   f' __snap.group(__snap.POSES.findIndex(p => p.id === {json.dumps(pose)})); __snap.setFrozen(true); await new Promise(r => setTimeout(r, 4000)); }})()')
            grab('group')
        # 완성 장면(마지막 장면)만 가로로 이어 붙인 한 장: 보관함 포토월이 흑백 벽을 먼저 깔 때 쓴다(public/snap/wall 의 stills.jpg 와 같은 방식)
        from PIL import Image
        lasts = [Image.open(os.path.join(OUT, it['sheet'])).crop(((it['n'] - 1) * it['w'], 0, it['n'] * it['w'], it['h'])) for it in items]
        st = Image.new('RGB', (sum(im.width for im in lasts), max(im.height for im in lasts)), 'white'); x = 0
        for it, im in zip(items, lasts): st.paste(im, (x, 0)); it['still'] = [x, 0]; x += im.width
        st.save(os.path.join(OUT, 'stills.jpg'), quality=int(Q * 100))
        json.dump({'v': 1, 'dur': {'four': 2.6, 'group': 3.0}, 'stills': 'stills.jpg', 'items': items}, open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
        tot = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
        print(f'단체 스냅 굽기 완료: {len(items)}장, 합계 {tot / 1024:.0f}KB → public/group-snap/wall/')
    finally: c.close()

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8'); main()
