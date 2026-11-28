"""사이트 기본 링크 미리보기 이미지(public/og.png, 1200x630) 굽기 — 보내기 화면이 실시간으로 만드는 썸네일을 그대로 쓴다.

  (먼저 python tools/serve.py 8000 으로 서버를 켜 둔 상태에서)
  python tools/bake_og.py

꽃 고르기에서 '랜덤 조합'으로 다발을 만들고, 보내기 화면의 썸네일(1200x630, 카톡 미리보기 비율)을 저장한다.
index.html 의 og:image 가 이 파일을 가리킨다. 링크마다 다른 썸네일(보낸 꽃)은 서버가 생기면 올려서 쓴다(docs/handoff-server-v1.md).
"""
import base64, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bake_wall import CDP, BASE, ROOT

def main():
    c = CDP(390, 760)
    try:
        c.call('Page.enable'); c.call('Page.navigate', url=BASE + '/?s=send-1-flowers'); time.sleep(7)
        c.eval("(async()=>{const b=[...document.querySelectorAll('.sheet button')].find(x=>/랜덤/.test(x.textContent));if(b)b.click();await new Promise(r=>setTimeout(r,1500));__besisi.go('send-4-share');await new Promise(r=>setTimeout(r,6000));return 1})()")
        u = c.eval("(()=>{const cv=document.querySelector('canvas[width=\"1200\"]');return cv?cv.toDataURL('image/png'):''})()")
        if not u: raise SystemExit('썸네일을 찾지 못했어요')
        p = os.path.join(ROOT, 'public', 'og.png'); open(p, 'wb').write(base64.b64decode(u.split(',', 1)[1]))
        print(f'링크 미리보기: public/og.png ({os.path.getsize(p) / 1024:.0f}KB)')
    finally: c.close()

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8'); main()
