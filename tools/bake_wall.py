"""포토월 예시 사진 미리 굽기 — 보관함 포토월이 열자마자 뜨도록, 예시 스냅의 장면들을 이미지로 만들어 둔다.

  (먼저 python tools/serve.py 8000 으로 서버를 켜 둔 상태에서)
  python tools/bake_wall.py            # 예시 전체
  python tools/bake_wall.py 16         # 앞에서 16장만

만드는 것(public/snap/wall/):
  index.json  — 목록. 사진마다 { id, w, h, n, sheet, still:[x,y], flower, ex(스티커 포함) }
  sNN.jpg     — 그 사진의 움직임 장면 n장을 가로로 이어 붙인 한 장(요청 수를 줄이려고)
  stills.jpg  — 모든 사진의 완성 장면(마지막 장면)을 가로로 이어 붙인 한 장 → 앱은 이것 하나로 흑백 벽을 먼저 깐다

이 형식은 나중에 서버가 생겨 '회원이 찍은 스냅'을 저장할 때도 그대로 쓴다(docs/handoff-server-v1.md 할 일 참고).
예시(public/snap/examples)를 바꾸면 다시 돌릴 것. 장면 시각(FRAME_T)은 src/screens/receive-4-box.js 와 같아야 한다.
"""
import base64, json, os, socket, struct, subprocess, sys, tempfile, time, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
OUT = os.path.join(ROOT, 'public', 'snap', 'wall')
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
BASE = 'http://127.0.0.1:8000'
FRAME_T = [round(0.5 + i * 0.225, 3) for i in range(13)]   # receive-4-box.js 의 FRAME_T 와 같게
SCALE, Q = 0.55, 0.82
HQ_SCALE, HQ_Q = 1.25, 0.72   # 한 장을 크게 볼 때 쓰는 큰 장면 묶음(sNN_hq.jpg)

class CDP:
    def __init__(self, W=340, H=760):
        self.port = 9333 + os.getpid() % 500; prof = tempfile.mkdtemp(prefix='bake_')
        self.proc = subprocess.Popen([CHROME, '--headless=new', '--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', f'--user-data-dir={prof}', f'--remote-debugging-port={self.port}', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        for _ in range(100):
            try: tabs = json.load(urllib.request.urlopen(f'http://127.0.0.1:{self.port}/json')); break
            except Exception: time.sleep(0.2)
        ws = [t for t in tabs if t['type'] == 'page'][0]['webSocketDebuggerUrl']; host, path = ws[5:].split('/', 1)
        self.s = socket.create_connection((host.split(':')[0], int(host.split(':')[1]))); key = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall(f'GET /{path} HTTP/1.1\r\nHost: {host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n'.encode())
        self.buf = b''
        while b'\r\n\r\n' not in self.buf: self.buf += self.s.recv(4096)
        self.buf = self.buf.split(b'\r\n\r\n', 1)[1]; self.mid = 0
        self.call('Runtime.enable'); self.call('Emulation.setDeviceMetricsOverride', width=W, height=H, deviceScaleFactor=1, mobile=False)
    def send(self, obj):
        d = json.dumps(obj).encode(); n = len(d); m = os.urandom(4)
        hdr = bytes([0x81]) + (bytes([0x80 | n]) if n < 126 else bytes([0x80 | 126]) + struct.pack('>H', n) if n < 65536 else bytes([0x80 | 127]) + struct.pack('>Q', n))
        self.s.sendall(hdr + m + bytes(b ^ m[i % 4] for i, b in enumerate(d)))
    def exact(self, n):
        while len(self.buf) < n: self.buf += self.s.recv(1 << 20)
        r, self.buf = self.buf[:n], self.buf[n:]; return r
    def recv(self):
        msg = b''
        while True:
            b1, b2 = self.exact(2); n = b2 & 127
            if n == 126: n = struct.unpack('>H', self.exact(2))[0]
            elif n == 127: n = struct.unpack('>Q', self.exact(8))[0]
            msg += self.exact(n)
            if b1 & 0x80: return json.loads(msg) if (b1 & 15) == 1 else {}
    def call(self, method, **params):
        self.mid += 1; self.send({'id': self.mid, 'method': method, 'params': params})
        while True:
            r = self.recv()
            if r.get('id') == self.mid: return r
            if r.get('method') == 'Runtime.exceptionThrown': print('  페이지 오류:', json.dumps(r['params']['exceptionDetails'])[:300])
    def eval(self, js):
        r = self.call('Runtime.evaluate', expression=js, returnByValue=True, awaitPromise=True)
        res = r.get('result', {})
        if 'exceptionDetails' in res: raise RuntimeError(json.dumps(res['exceptionDetails'])[:400])
        return res.get('result', {}).get('value')
    def close(self): self.proc.kill()

ONE = r"""(async (name, times, scale, q, hqScale, hqQ) => {
  const W = m => new Promise(r => { const f = e => { if (e.data && e.data.type === m){ removeEventListener('message', f); r(e.data); } }; addEventListener('message', f); });
  const ex = await fetch('/public/snap/examples/' + name).then(r => r.json()); ex.__token = 1;
  const p = W('snapExReady'); postMessage({ type: 'snapCmd', name: 'example', ex }, '*'); await p;
  const f = W('snapFrames'); postMessage({ type: 'snapCmd', name: 'frames', id: 1, times, scale, q: 0.95 }, '*'); const r = await f;
  const imgs = await Promise.all(r.frames.map(u => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.src = u; })));
  const w = imgs[0].width, h = imgs[0].height, cv = document.createElement('canvas'); cv.width = w * imgs.length; cv.height = h; const g = cv.getContext('2d');
  imgs.forEach((im, i) => g.drawImage(im, i * w, 0));
  (window.__stills = window.__stills || []).push(imgs[imgs.length - 1]);
  // 큰 사진: 같은 예시를 그대로 둔 채(같은 난수) 크게 한 번 더 뽑는다 → 작게 볼 때와 좌우·스티커가 똑같음
  const f2 = W('snapFrames'); postMessage({ type: 'snapCmd', name: 'frames', id: 2, times, scale: hqScale, q: 0.92 }, '*'); const r2 = await f2;
  const big = await Promise.all(r2.frames.map(u => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.src = u; })));
  const bw = big[0].width, bh = big[0].height, cv2 = document.createElement('canvas'); cv2.width = bw * big.length; cv2.height = bh; big.forEach((im, i) => cv2.getContext('2d').drawImage(im, i * bw, 0));
  if (r.stickers) ex.ui = { ...(ex.ui || {}), stickers: r.stickers }; delete ex.__token;
  return { w, h, n: imgs.length, sheet: cv.toDataURL('image/jpeg', q), hq: { w: bw, h: bh, sheet: cv2.toDataURL('image/jpeg', hqQ) }, flower: ex.flower ?? null, ex };
})"""
STILLS = r"""(async (q) => {
  const L = window.__stills, W = L.reduce((a, im) => a + im.width, 0), H = Math.max(...L.map(im => im.height));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'); let x = 0; const at = [];
  L.forEach(im => { g.drawImage(im, x, 0); at.push([x, 0]); x += im.width; });
  return { url: cv.toDataURL('image/jpeg', q), at };
})"""

def save_url(url, path):
    open(path, 'wb').write(base64.b64decode(url.split(',', 1)[1]))

def main():
    limit = int(sys.argv[1]) if len(sys.argv) > 1 else 0
    names = json.load(open(os.path.join(ROOT, 'public', 'snap', 'examples', 'index.json'), encoding='utf-8'))
    if limit: names = names[:limit]
    os.makedirs(OUT, exist_ok=True)
    c = CDP()
    try:
        c.call('Page.enable'); c.call('Page.navigate', url=BASE + '/snap/index.html?host=1&ex=1'); time.sleep(5)
        items = []
        for nm in names:
            t0 = time.time(); r = c.eval(f'{ONE}({json.dumps(nm)}, {json.dumps(FRAME_T)}, {SCALE}, {Q}, {HQ_SCALE}, {HQ_Q})')
            iid = os.path.splitext(nm)[0]; save_url(r['sheet'], os.path.join(OUT, iid + '.jpg')); save_url(r['hq']['sheet'], os.path.join(OUT, iid + '_hq.jpg'))
            items.append({'id': iid, 'w': r['w'], 'h': r['h'], 'n': r['n'], 'sheet': iid + '.jpg', 'hq': {'w': r['hq']['w'], 'h': r['hq']['h'], 'sheet': iid + '_hq.jpg'}, 'flower': r['flower'], 'ex': r['ex']})
            print(f'  {iid}: {r["w"]}x{r["h"]} x{r["n"]}  ({time.time() - t0:.1f}s)')
        st = c.eval(f'{STILLS}({Q})'); save_url(st['url'], os.path.join(OUT, 'stills.jpg'))
        for it, at in zip(items, st['at']): it['still'] = at
        json.dump({'v': 1, 'frameT': FRAME_T, 'scale': SCALE, 'stills': 'stills.jpg', 'items': items}, open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, separators=(',', ':'))
        tot = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
        print(f'포토월 굽기 완료: {len(items)}장, 합계 {tot / 1024:.0f}KB → public/snap/wall/')
    finally: c.close()

if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8'); main()
