"""회원 혜택 팝업 그림 굽기 → public/perks/ (팝업: src/screens/perks.js)

  (먼저 python tools/serve.py 8000 으로 서버를 켜 둔 상태에서)
  python tools/bake_perks.py

앱의 3D 무대(PS1 느낌 그대로)에 장면을 직접 꾸며 NF 장면을 찍고 가로로 이어 붙인다. 팝업은 초당 약 4장으로 돌린다(낮은 프레임 GIF 느낌).
  shelf  꽃다발 모음: 꽃다발 대열이 저마다 돌며 천천히 왼쪽으로(3종을 되풀이하고 한 바퀴에 3칸 이동 → 이음매 없이 반복)
  book   꽃 도감(16장면): 포장지는 제자리에서 돌고 꽃·소재만 빠져나와 아래 버튼으로(버튼 켜짐) → 버튼에서 나와 다시 포장지로(버튼 색 유지)(버튼은 팝업이 그림 위에 올려 장면에 맞춰 켬, index.json book.chips)
  char   캐릭터 저장: 고양이 캐릭터가 한 바퀴 + 십자 반짝이
  wall   포토월(3D 아님): 포토월 예시 사진을 크게 한 줄로 이어 붙인 긴 그림 → 팝업이 천천히 오른쪽으로 흘려 보냄
"""
import base64, io, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake_wall import CDP, BASE, ROOT
from PIL import Image, ImageFilter, ImageDraw, ImageFont
import random, tempfile

def dos_font(size):
    from fontTools.ttLib import TTFont
    p = os.path.join(tempfile.gettempdir(), 'besisi_dos.ttf')
    if not os.path.exists(p): f = TTFont(os.path.join(ROOT, 'src', 'fonts', 'DOSSaemmul.woff2')); f.flavor = None; f.save(p)
    return ImageFont.truetype(p, size)

def rand_date(seed):   # 임의의 받은 날짜(최근 1년 안, 같은 seed 면 같은 날짜)
    r = random.Random(seed); y = 2026 if r.random() < 0.7 else 2025; m = r.randint(1, 11 if y == 2026 else 12); d = r.randint(1, 28)
    return f'{y}.{m:02d}.{d:02d}'

W, H = 520, 620          # 한 장면 크기(세로 3:4, 팝업 그림 칸). 화질을 위해 크게 + 굽는 동안 3D 해상도도 올림(PS1_H)
PS1_H = 640
NF = 12                  # 장면 수(초당 4장 → 3초에 한 바퀴)
OUT = os.path.join(ROOT, 'public', 'perks')

SCENES = r"""(async (NF, which, PS1_H) => {
  let NF_ = NF;
  if (which === 'char') PS1_H = 330;   // 캐릭터는 앱과 같은 픽셀 느낌
  const st = window.__besisi.stage, THREE = st.THREE, pv = await import('/src/scene3d/previews.js'), S = await import('/src/state.js'), FL = await import('/src/data/flowers.js'), SP_ = await import('/src/scene3d/sparkle.js');
  st.setPS1({ height: PS1_H }); window.__chips = null;   // 장면마다 버튼 목록 비움   // 화질: 굽는 동안만 3D 해상도를 올림
  if (pv.ensureFlower) await pv.ensureFlower();
  document.querySelectorAll('#screen, .topbar, #splash, .sheet, .bubble, .buildstamp, #devremote, #devmenu').forEach(e => { e.style.visibility = 'hidden'; });
  st.showLogo(false);
  const raf = () => new Promise(r => requestAnimationFrame(r));
  const exs = await pv.loadFlowerExamples();
  const g = new THREE.Group(); let cam, step;
  if (which === 'shelf'){
    // 앞뒤 두 줄로 촘촘히(화면을 꽉 채움). 줄마다 3종을 되풀이 → 한 바퀴에 3칸 왼쪽으로 가면 이음매 없이 반복
    // 꽃다발은 스스로 움직이는 코드가 회전·위치를 덮어쓰므로, 바깥 틀(holder)을 움직인다
    const KIND = [[1, 6, 11]].map(r => r.map(i => exs[i % exs.length])), SP = 0.82, N = 12, rows = [];   /* 한 줄로 크게 */
    [[0, 0, 0]].forEach(([ri, z, off]) =>   /* 세 줄: 위에서 내려다봐서 줄들이 위아래로 쌓여 화면을 채움 */ { const row = new THREE.Group(); row.position.z = z;
      for (let k = 0; k < N; k++){ const b = pv.flowerObj(KIND[ri][k % 3]), bb = new THREE.Box3().setFromObject(b), h = Math.max(0.2, bb.max.y - bb.min.y), hold = new THREE.Group(); b.scale.setScalar(1.0 / h); hold.add(b); hold.position.set((k - N / 2 + off) * SP, 0, 0); hold.userData.kind = k % 3 + ri * 3; row.add(hold); }
      g.add(row); rows.push(row); });
    cam = { target: [0, 0.6, 0], camera: [0, 0.7, 2.0] };   // 그림 가운데로
    step = f => { rows.forEach(row => { row.position.x = -3 * SP * f / NF; row.children.forEach(h => { h.rotation.y = f / NF * Math.PI * 2 + h.userData.kind * 1.3; }); }); };
  } else if (which === 'book'){
    // 16장면: 완성 송이다발 → 포장지는 제자리에서 돌고 꽃·소재만 빠져나와 아래 버튼으로(버튼 켜짐) → 포장지 혼자 → 버튼에서 꽃이 나와 다시 포장지로(버튼 색 유지) → 완성
    NF = NF_ = 16;
    const items = pv.DEMO_SINGLE, full = pv.bouquetObj(items, 'kraft'), wrap = pv.bouquetObj([], 'kraft');
    const fb = new THREE.Box3().setFromObject(full), fh = Math.max(0.2, fb.max.y - fb.min.y), K = 0.95 / fh;
    const fullH = new THREE.Group(), wrapH = new THREE.Group(); full.scale.setScalar(K); wrap.scale.setScalar(K); fullH.add(full); wrapH.add(wrap);
    fullH.position.set(0, 0.12, 0); wrapH.position.set(0, 0.12, 0);
    const pieces = items.map(it => { const o = pv.bouquetObj([it], 'none'), hold = new THREE.Group(), b = new THREE.Box3().setFromObject(o), h = Math.max(0.2, b.max.y - b.min.y); o.scale.setScalar(0.62 / h); hold.add(o); return hold; });
    g.add(fullH, wrapH, ...pieces); cam = { target: [0, 0.6, 0], camera: [0, 0.66, 2.05] };
    const n = pieces.length, ease = x => x * x * (3 - 2 * x), tx = k => (k - (n - 1) / 2) * 0.3;
    const TOP = [0, 0.5], SLOT = k => [tx(k), -0.12], OUT0 = 2, IN0 = 9, DUR = 3, GAP = 0.8;
    const lit = items.map((_, k) => Math.ceil(OUT0 + k * GAP + DUR));   // 버튼이 켜지는 장면(꽃이 도착할 때)
    window.__chipOn = lit;
    const lerp = (a, b, e) => [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
    step = f => {
      const whole = f < OUT0 || f >= NF - 1;
      fullH.visible = whole; wrapH.visible = !whole; fullH.rotation.y = wrapH.rotation.y = f / NF * Math.PI * 2;   // 포장지는 늘 제자리에서 돎
      pieces.forEach((h, k) => {
        const po = (f - OUT0 - k * GAP) / DUR, pi = (f - IN0 - k * GAP) / DUR;
        let pos = null, sc = 1;
        if (po >= 0 && po < 1){ const e = ease(po); pos = lerp(TOP, SLOT(k), e); pos[1] += Math.sin(po * Math.PI) * 0.16; sc = 1 - 0.62 * e; }   // 빠져나와 버튼으로
        else if (pi >= 0 && pi < 1){ const e = ease(pi); pos = lerp(SLOT(k), TOP, e); pos[1] += Math.sin(pi * Math.PI) * 0.16; sc = 0.38 + 0.62 * e; }   // 버튼에서 나와 포장지로
        h.visible = !!pos; if (pos){ h.position.set(pos[0], pos[1] - 0.18, 0.25); h.scale.setScalar(sc); h.rotation.set(0, f * 0.5, (k - 1) * 0.25); }
      });
    };
    window.__chips = items.map((it, k) => ({ name: (FL.byId[it.flower] && FL.byId[it.flower].name) || it.flower, color: '#' + new THREE.Color().setHSL((it.hue || 0) / 360, 0.7, (it.lightness || 50) / 100).getHexString(), on: lit[k] }));
  } else {   // char: 고양이(기본 캐릭터)가 한 바퀴
    const c = pv.charObj(pv.DEFAULT_LOOK(), { items: pv.DEMO_SINGLE, wrap: 'kraft' }), hold = new THREE.Group(); hold.add(c); g.add(hold);
    cam = { target: [0, 0.55, 0], camera: [0, 0.72, 1.65] };
    const SPOTS = [[-0.42, 0.92], [0.42, 0.84], [-0.46, 0.42], [0.46, 0.36], [0.08, 1.02], [-0.22, 0.14], [0.28, 0.6]]; let si = 0;   // 고양이 둘레의 서로 떨어진 자리를 돌아가며(무작위면 두 개가 겹쳤음)
    const sp = SP_.createSparkles(st, out => { const q = SPOTS[si++ % SPOTS.length]; out.set(q[0], q[1], 0.35); }, { count: 5, size: [0.05, 0.12] });
    st.onFrame((dt, tm) => sp.step(tm, true));   // 십자 반짝이
    step = f => { hold.rotation.y = f / NF * Math.PI * 2; };
  }
  st.show(g, { ...cam, sway: false, controls: false });
  for (let i = 0; i < 30; i++) await raf();
  const cv = st.canvas, sheet = document.createElement('canvas'); sheet.width = cv.width * NF; sheet.height = cv.height; const x = sheet.getContext('2d');
  const marks = [];   // 장면마다 꽃다발 밑의 화면 위치(날짜 쓰기용) [x, y, kind]
  for (let f = 0; f < NF; f++){ step(f); await raf(); await raf(); await raf(); x.drawImage(cv, f * cv.width, 0);
    if (which === 'shelf'){ const V = new THREE.Vector3(), L = []; g.updateMatrixWorld(true); g.traverse(o => { if (o.userData.kind != null){ V.set(0, -0.04, 0); o.localToWorld(V); V.project(st.camera); L.push([(V.x + 1) / 2 * cv.width, (1 - V.y) / 2 * cv.height, o.userData.kind]); } }); marks.push(L); } }
  return { url: sheet.toDataURL('image/png'), w: cv.width, h: cv.height, chips: window.__chips || null, marks, frames: NF };
})"""

def wall_strip():
    """포토월 예시(1:1 + 단체) 완성 사진을 높이를 맞춰 한 줄로. 끝과 처음이 이어지게(팝업이 반복해서 흘려 보냄)"""
    # 원래 크기 사진에서 줄인다(작게 구운 완성 사진을 키우면 글씨가 깨짐): 1:1 은 고화질 묶음(sNN_hq)의 마지막 장면, 단체는 바탕 원본(gNN_base)
    items = []
    idx = json.load(open(os.path.join(ROOT, 'public/snap/wall/index.json'), encoding='utf-8'))
    for e in idx['items']:
        hq = e.get('hq')
        if hq:
            sh = Image.open(os.path.join(ROOT, 'public/snap/wall', hq['sheet'])).convert('RGB'); n = e.get('n') or sh.width // hq['w']
            items.append(sh.crop(((n - 1) * hq['w'], 0, n * hq['w'], hq['h'])))
    gidx = json.load(open(os.path.join(ROOT, 'public/group-snap/wall/index.json'), encoding='utf-8'))
    for e in gidx['items']: items.append(Image.open(os.path.join(ROOT, 'public/group-snap/wall', e['big']['base'])).convert('RGB'))
    one, grp = items[:len(idx['items'])], items[len(idx['items']):]; mix = []   # 1:1 사진과 단체 사진을 섞어서
    for i, im in enumerate(one):
        mix.append(im)
        if i % 3 == 2 and grp: mix.append(grp.pop(0))
    mix += grp
    mix = mix[:14]   # 크게 굽는 대신 장 수를 줄임(그림 폭 16000px 이하)
    SH = 1000; PH, GAP, BG = int(SH * 0.72), 44, (188, 225, 218)
    tiles = [im.resize((max(1, round(im.width * PH / im.height)), PH), Image.LANCZOS) for im in mix]
    total = sum(t.width for t in tiles) + GAP * len(tiles)
    strip = Image.new('RGB', (total, SH), BG); xx = GAP // 2; dr = ImageDraw.Draw(strip); ft = dos_font(26)
    for k, t in enumerate(tiles):
        y = (SH - PH) // 2 - 30 + (k % 2) * 14 - 7
        sh = Image.new('RGBA', (t.width + 24, t.height + 24), (0, 0, 0, 0)); sh.paste((40, 25, 30, 70), (12, 16, t.width + 12, t.height + 16)); sh = sh.filter(ImageFilter.GaussianBlur(6))
        strip.paste(sh, (xx - 12, y - 12), sh); strip.paste(t, (xx, y))
        txt = rand_date(500 + k); tw = dr.textlength(txt, font=ft); dr.text((xx + (t.width - tw) / 2, y + PH + 18), txt, font=ft, fill=(90, 110, 106))   # 사진 밑 임의의 날짜
        xx += t.width + GAP
    p = os.path.join(OUT, 'wall.webp'); strip.save(p, quality=84)
    print(f'  wall: {strip.width}x{strip.height} (한 줄, {len(tiles)}장) {os.path.getsize(p) / 1024:.0f}KB')
    return strip.width

def main():
    os.makedirs(OUT, exist_ok=True)
    meta = {}
    c = CDP(W, H)
    try:
        c.call('Emulation.setDeviceMetricsOverride', width=W, height=H, deviceScaleFactor=1, mobile=True)
        c.call('Page.enable'); c.call('Page.navigate', url=BASE + '/?s=state-notice'); time.sleep(8)   # 빈 무대에서 시작(다른 화면의 3D 물체가 섞이지 않게)
        for name in ['shelf', 'book', 'char']:
            r = c.eval(f'{SCENES}({NF}, {json.dumps(name)}, {PS1_H})')
            im = Image.open(io.BytesIO(base64.b64decode(r['url'].split(',', 1)[1]))).convert('RGB')
            if r.get('marks'):   # 꽃다발 밑에 임의의 날짜(종류마다 같은 날짜 → 이음매 없이 반복)
                dr = ImageDraw.Draw(im); ft = dos_font(17)
                for fi, L in enumerate(r['marks']):
                    for (mx, my, kind) in L:
                        tx = fi * r['w'] + mx; txt = rand_date(100 + kind); tw = dr.textlength(txt, font=ft)
                        if tw / 2 + 4 <= mx <= r['w'] - tw / 2 - 4: dr.text((tx - tw / 2, my + 6), txt, font=ft, fill=(90, 110, 106))
            p = os.path.join(OUT, name + '.webp'); im.save(p, quality=80)
            meta[name] = {'frames': r.get('frames') or NF, 'w': r['w'], 'h': r['h']}
            if r.get('chips'): meta[name]['chips'] = [{'name': c['name'], 'color': c['color'], 'on': c.get('on', 6 + k)} for k, c in enumerate(r['chips'])] + [{'name': '?', 'color': None, 'on': None}] * 2   # 켜지는 장면 번호, 뒤 두 개는 아직 잠긴 종
            print(f'  {name}: {r["w"]}x{r["h"]} x{NF} ({os.path.getsize(p) / 1024:.0f}KB)')
    finally: c.close()
    meta['wall'] = {'pan': True, 'w': wall_strip(), 'h': 1000}
    json.dump(meta, open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8'), separators=(',', ':'))
    print('회원 혜택 그림 → public/perks/')

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8'); main()
