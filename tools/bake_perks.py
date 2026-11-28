"""회원 혜택 팝업 그림 굽기 — 보관함의 실제 화면(꽃다발 모음·꽃 도감·포토월)을 찍어 public/perks/ 에 저장.

  (먼저 python tools/serve.py 8000 으로 서버를 켜 둔 상태에서)
  python tools/bake_perks.py

화면 위쪽(로고·말풍선 아래 ~ 하단바 위)만 잘라 낸다. 그림마다 4장면을 가로로 이어 붙인다(낮은 프레임 움직임). 보관함 모습을 바꾸면 다시 돌릴 것.
팝업: src/screens/perks.js
"""
import base64, io, os, sys, time
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake_wall import CDP, BASE, ROOT

W, H, DPR = 390, 760, 2
TOP, BOT = 110, 390   # 자를 범위(CSS px): 말풍선 아래부터 하단바 위까지
SHOTS = [('shelf', None), ('book', '도감'), ('wall', '포토월')]
NF, GAP = 4, 0.35   # 장면 수 · 간격(초). 팝업은 이 장면들을 초당 약 3장으로 돌린다(src/screens/perks.js)

def main():
    out = os.path.join(ROOT, 'public', 'perks'); os.makedirs(out, exist_ok=True)
    c = CDP(W, H)
    try:
        c.call('Emulation.setDeviceMetricsOverride', width=W, height=H, deviceScaleFactor=DPR, mobile=True)
        c.call('Page.enable'); c.call('Page.navigate', url=BASE + '/?s=receive-4-box'); time.sleep(9)
        c.eval("document.querySelectorAll('.bubble, .buildstamp, #devremote').forEach(e => e.style.visibility = 'hidden'), 1")
        # 꽃다발 모음: 예시 꽃다발 8개를 '함께 받은 다발'로 넣고 '같이 보기'(여러 다발이 한자리에 모인 모습)
        c.eval("(async()=>{ const tg = await import('/src/screens/together-kit.js'), pv = await import('/src/scene3d/previews.js'); const exs = await pv.loadFlowerExamples(); tg.together.people = Array.from({ length: 5 }, (_, i) => ({ ex: exs[(i * 3) % exs.length], name: 'n' + i, gift: null, card: '' })); __besisi.go('receive-4-box'); await new Promise(r => setTimeout(r, 5000)); const b = [...document.querySelectorAll('.sheet button')].find(x => /같이 보기/.test(x.textContent)); if (b) b.click(); await new Promise(r => setTimeout(r, 3500)); document.querySelectorAll('.bubble, .buildstamp, #devremote').forEach(e => e.style.visibility = 'hidden'); return 1 })()")
        for name, tab in SHOTS:
            if tab:
                c.eval(f"(async()=>{{ const b=[...document.querySelectorAll('.sheet .tabs button, .sheet button')].find(x=>x.textContent.trim()==={tab!r}); if(b) b.click(); await new Promise(r=>setTimeout(r,{6500 if name=='wall' else 3000})); document.querySelectorAll('.bubble').forEach(e => e.style.visibility = 'hidden'); return 1 }})()")
            frames = []   # 낮은 프레임 움직임(GIF 느낌): NF 장면을 GAP 초 간격으로 찍어 가로로 이어 붙임
            for k in range(NF):
                r = c.call('Page.captureScreenshot', format='png', clip={'x': 0, 'y': TOP, 'width': W, 'height': BOT - TOP, 'scale': 1})
                frames.append(Image.open(io.BytesIO(base64.b64decode(r['result']['data']))).convert('RGB')); time.sleep(GAP)
            fw, fh = frames[0].size; sheet = Image.new('RGB', (fw * NF, fh))
            for k, im in enumerate(frames): sheet.paste(im, (k * fw, 0))
            p = os.path.join(out, name + '.webp'); sheet.save(p, quality=84)
            print(f'  {name}: {fw}x{fh} x{NF} ({os.path.getsize(p) / 1024:.0f}KB)')
        print('회원 혜택 그림 → public/perks/')
    finally: c.close()

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8'); main()
