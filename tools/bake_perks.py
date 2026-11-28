"""회원 혜택 팝업 그림 굽기 → public/perks/ (팝업: src/screens/perks.js)

  (먼저 python tools/serve.py 8000 으로 서버를 켜 둔 상태에서)
  python tools/bake_perks.py

앱의 3D 무대(PS1 느낌 그대로)에 장면을 직접 꾸며 NF 장면을 찍고 가로로 이어 붙인다. 팝업은 초당 약 4장으로 돌린다(낮은 프레임 GIF 느낌).
  shelf  꽃다발 모음: 꽃다발 대열이 저마다 돌며 천천히 왼쪽으로(3종을 되풀이하고 한 바퀴에 3칸 이동 → 이음매 없이 반복)
  book   꽃 도감: 왼쪽의 작은 데이지가 오른쪽 꽃다발로 날아 들어감
  char   캐릭터 저장: 고양이 캐릭터가 한 바퀴
  wall   포토월(3D 아님): 포토월 예시 사진을 크게 한 줄로 이어 붙인 긴 그림 → 팝업이 천천히 오른쪽으로 흘려 보냄
"""
import base64, io, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake_wall import CDP, BASE, ROOT
from PIL import Image, ImageFilter

W, H = 480, 640          # 한 장면 크기(세로 3:4, 팝업 그림 칸)
NF = 12                  # 장면 수(초당 약 4장 → 3초에 한 바퀴)
OUT = os.path.join(ROOT, 'public', 'perks')

SCENES = r"""(async (NF, which) => {
  const st = window.__besisi.stage, THREE = st.THREE, pv = await import('/src/scene3d/previews.js'), S = await import('/src/state.js');
  if (pv.ensureFlower) await pv.ensureFlower();
  document.querySelectorAll('#screen, .topbar, #splash, .sheet, .bubble, .buildstamp, #devremote, #devmenu').forEach(e => { e.style.visibility = 'hidden'; });
  st.showLogo(false);
  const raf = () => new Promise(r => requestAnimationFrame(r));
  const exs = await pv.loadFlowerExamples();
  const g = new THREE.Group(); let cam, step;
  if (which === 'shelf'){
    // 앞뒤 두 줄로 촘촘히(화면을 꽉 채움). 줄마다 3종을 되풀이 → 한 바퀴에 3칸 왼쪽으로 가면 이음매 없이 반복
    // 꽃다발은 스스로 움직이는 코드가 회전·위치를 덮어쓰므로, 바깥 틀(holder)을 움직인다
    const KIND = [[1, 6, 11], [4, 9, 14], [2, 7, 12]].map(r => r.map(i => exs[i % exs.length])), SP = 0.4, N = 14, rows = [];
    [[0, 0.55, 0], [1, -0.05, 0.5], [2, -0.65, 0.25]].forEach(([ri, z, off]) =>   /* 세 줄: 위에서 내려다봐서 줄들이 위아래로 쌓여 화면을 채움 */ { const row = new THREE.Group(); row.position.z = z;
      for (let k = 0; k < N; k++){ const b = pv.flowerObj(KIND[ri][k % 3]), bb = new THREE.Box3().setFromObject(b), h = Math.max(0.2, bb.max.y - bb.min.y), hold = new THREE.Group(); b.scale.setScalar(0.72 / h); hold.add(b); hold.position.set((k - N / 2 + off) * SP, 0, 0); hold.userData.kind = k % 3 + ri * 3; row.add(hold); }
      g.add(row); rows.push(row); });
    cam = { target: [0, 0.3, -0.05], camera: [0, 1.75, 2.0] };
    step = f => { rows.forEach(row => { row.position.x = -3 * SP * f / NF; row.children.forEach(h => { h.rotation.y = f / NF * Math.PI * 2 + h.userData.kind * 1.3; }); }); };
  } else if (which === 'book'){
    const daisy = pv.bouquetObj([S.newFlowerItem('daisy')], 'none'), bq0 = pv.flowerObj(exs[2 % exs.length]), bq = new THREE.Group(); bq.add(bq0);
    const bb = new THREE.Box3().setFromObject(bq0), bh = Math.max(0.2, bb.max.y - bb.min.y); bq0.scale.setScalar(1.1 / bh); bq.position.set(0.3, 0, 0);
    const d0 = new THREE.Box3().setFromObject(daisy), dh = Math.max(0.2, d0.max.y - d0.min.y), dk = 0.62 / dh;
    g.add(bq, daisy); cam = { target: [0, 0.55, 0], camera: [0, 0.7, 1.95] };
    const ease = x => x * x * (3 - 2 * x);
    step = f => {   // 0~3: 왼쪽에서 살랑 / 4~9: 꽃다발로 날아 들어가며 작아짐 / 10~11: 꽃다발만
      const p = Math.max(0, Math.min(1, (f - 3) / 6)), e = ease(p);
      daisy.visible = f < 10; daisy.position.set(-0.5 + 0.8 * e, 0.12 + Math.sin(p * Math.PI) * 0.32 + 0.45 * e, 0.05);
      daisy.scale.setScalar(dk * (1 - 0.65 * e)); daisy.rotation.set(0, f / NF * Math.PI * 2, (f < 4 ? Math.sin(f * 1.6) * 0.15 : -0.6 * e));
      bq.rotation.y = -0.4 + Math.sin(f / NF * Math.PI * 2) * 0.25;
    };
  } else {   // char: 고양이(기본 캐릭터)가 한 바퀴
    const c = pv.charObj(pv.DEFAULT_LOOK(), { items: pv.DEMO_SINGLE, wrap: 'kraft' }), hold = new THREE.Group(); hold.add(c); g.add(hold);
    cam = { target: [0, 0.55, 0], camera: [0, 0.72, 1.65] };
    step = f => { hold.rotation.y = f / NF * Math.PI * 2; };
  }
  st.show(g, { ...cam, sway: false, controls: false });
  for (let i = 0; i < 30; i++) await raf();
  const cv = st.canvas, sheet = document.createElement('canvas'); sheet.width = cv.width * NF; sheet.height = cv.height; const x = sheet.getContext('2d');
  for (let f = 0; f < NF; f++){ step(f); await raf(); await raf(); await raf(); x.drawImage(cv, f * cv.width, 0); }
  return { url: sheet.toDataURL('image/png'), w: cv.width, h: cv.height };
})"""

def wall_strip():
    """포토월 예시(1:1 + 단체) 완성 사진을 높이를 맞춰 한 줄로. 끝과 처음이 이어지게(팝업이 반복해서 흘려 보냄)"""
    items = []
    for d in ['public/snap/wall', 'public/group-snap/wall']:
        idx = json.load(open(os.path.join(ROOT, d, 'index.json'), encoding='utf-8'))
        st = Image.open(os.path.join(ROOT, d, idx['stills'])).convert('RGB')
        for e in idx['items']: items.append(st.crop((e['still'][0], e['still'][1], e['still'][0] + e['w'], e['still'][1] + e['h'])))
    one, grp = items[:20], items[20:]; mix = []   # 1:1 사진과 단체 사진을 섞어서
    for i, im in enumerate(one):
        mix.append(im)
        if i % 3 == 2 and grp: mix.append(grp.pop(0))
    mix += grp
    PH, GAP, BG = int(H * 0.62), 28, (188, 225, 218)
    tiles = [im.resize((max(1, round(im.width * PH / im.height)), PH), Image.LANCZOS) for im in mix]
    total = sum(t.width for t in tiles) + GAP * len(tiles)
    strip = Image.new('RGB', (total, H), BG); xx = GAP // 2
    for k, t in enumerate(tiles):
        y = (H - PH) // 2 + (k % 2) * 10 - 5
        sh = Image.new('RGBA', (t.width + 24, t.height + 24), (0, 0, 0, 0)); sh.paste((40, 25, 30, 70), (12, 16, t.width + 12, t.height + 16)); sh = sh.filter(ImageFilter.GaussianBlur(6))
        strip.paste(sh, (xx - 12, y - 12), sh); strip.paste(t, (xx, y)); xx += t.width + GAP
    p = os.path.join(OUT, 'wall.webp'); strip.save(p, quality=82)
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
            r = c.eval(f'{SCENES}({NF}, {json.dumps(name)})')
            im = Image.open(io.BytesIO(base64.b64decode(r['url'].split(',', 1)[1]))).convert('RGB')
            p = os.path.join(OUT, name + '.webp'); im.save(p, quality=82)
            meta[name] = {'frames': NF, 'w': r['w'], 'h': r['h']}
            print(f'  {name}: {r["w"]}x{r["h"]} x{NF} ({os.path.getsize(p) / 1024:.0f}KB)')
    finally: c.close()
    meta['wall'] = {'pan': True, 'w': wall_strip(), 'h': H}
    json.dump(meta, open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8'), separators=(',', ':'))
    print('회원 혜택 그림 → public/perks/')

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8'); main()
