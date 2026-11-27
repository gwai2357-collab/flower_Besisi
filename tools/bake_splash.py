"""첫 화면 로딩용 '빙글 도는 미니 꽃다발' 미리 굽기 — 3D 가 준비되기 전에도 바로 보이도록 장면을 이미지(스프라이트)로 만들어 둔다.

  (먼저 python tools/serve.py 8000 으로 서버를 켜 둔 상태에서)
  python tools/bake_splash.py

만드는 것: public/splash/bouquet.webp — 한 바퀴를 N장(가로로 이어 붙임). index.html 의 #splash 가 CSS steps 로 돌린다.
배경은 앱 기본 배경색(#bce1da)으로 칠해져 있다(투명 아님). 꽃다발 모양을 바꾸면 다시 돌릴 것.
"""
import base64, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake_wall import CDP, BASE, ROOT

N, SIZE = 24, 168   # 장면 수, 한 장면 한 변(px)
OUT = os.path.join(ROOT, 'public', 'splash'); os.makedirs(OUT, exist_ok=True)

JS = r"""(async (N, SIZE) => {
  const st = window.__besisi.stage, pv = await import('/src/scene3d/previews.js'); if (pv.ensureFlower) await pv.ensureFlower();
  document.querySelectorAll('#screen, .topbar, #splash, .sheet, .bubble').forEach(e => { e.style.visibility = 'hidden'; });
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#bce1da';
  const b = pv.bouquetObj(pv.DEMO_SINGLE, 'kraft'); const holder = new st.THREE.Group(); holder.add(b);
  st.show(holder, { target: [0, 0.42, 0], camera: [0, 0.5, 1.25], sway: false, controls: false }); st.setLogoColor(bg);
  const raf = () => new Promise(r => requestAnimationFrame(r));
  for (let i = 0; i < 20; i++){ st.setLogoColor(bg); await raf(); }
  // 꽃다발이 한 바퀴 도는 동안 화면에 차지하는 범위(상자 모서리 투영)를 모아 정사각형으로 자른다
  const cv = st.canvas, V = new st.THREE.Vector3(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let k = 0; k < 8; k++){ holder.rotation.y = k / 8 * Math.PI * 2; holder.updateMatrixWorld(true); const bb = new st.THREE.Box3().setFromObject(holder);
    for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]){ V.set(x, y, z).project(st.camera); const px = (V.x + 1) / 2 * cv.width, py = (1 - V.y) / 2 * cv.height; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); } }
  const side = Math.max(x1 - x0, y1 - y0) * 1.06, sx = (x0 + x1) / 2 - side / 2, sy = (y0 + y1) / 2 - side / 2;
  const sheet = document.createElement('canvas'); sheet.width = SIZE * N; sheet.height = SIZE; const g = sheet.getContext('2d'); g.imageSmoothingEnabled = false;
  for (let k = 0; k < N; k++){
    holder.rotation.y = -1.2 + k / N * Math.PI * 2; st.setLogoColor(bg); await raf(); await raf();
    await new Promise(r => requestAnimationFrame(() => { g.drawImage(cv, sx, sy, side, side, k * SIZE, 0, SIZE, SIZE); r(); }));
  }
  return sheet.toDataURL('image/webp', 0.9);
})"""

def main():
    c = CDP(390, 660)
    try:
        c.call('Page.enable'); c.call('Page.navigate', url=BASE + '/?s=send-0-intro'); time.sleep(7)
        url = c.eval(f'{JS}({N}, {SIZE})')
        p = os.path.join(OUT, 'bouquet.webp'); open(p, 'wb').write(base64.b64decode(url.split(',', 1)[1]))
        print(f'로딩 꽃다발: {N}장 x {SIZE}px → public/splash/bouquet.webp ({os.path.getsize(p) / 1024:.0f}KB)')
    finally: c.close()

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8'); main()
