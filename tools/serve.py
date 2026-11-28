"""휴대폰 확인용 개발 서버: python -m http.server 와 같지만, 브라우저가 파일을 캐시해 두고 옛 버전을 쓰지 않도록 매번 확인하게 한다(Cache-Control: no-cache).
  python tools/serve.py [포트, 기본 8000]
카톡 인앱 브라우저(아이폰)는 http.server 가 보낸 파일을 오래 캐시해서, 고친 파일 중 일부만 새로 받고 나머지는 옛 파일을 쓰는 일이 있었다.
"""
import http.server, os, sys
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))   # besisi 폴더에서 연다
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = { **http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' }
    def translate_path(self, path):   # 짧은 링크 /g/<id> 는 index.html 로(배포에서는 Vercel 의 api/g.js 가 같은 일 + 미리보기 태그)
        if path.split('?')[0].startswith('/g/'): path = '/index.html'
        return super().translate_path(path)
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')   # 캐시는 해도 쓰기 전에 매번 서버에 바뀌었는지 물어봄(안 바뀌었으면 304 로 빠름)
        super().end_headers()
print(f'http://localhost:{PORT}/  (휴대폰은 같은 와이파이에서 http://<이 PC IP>:{PORT}/)')
class Srv(http.server.ThreadingHTTPServer):
    request_queue_size = 256   # 기본 5 라서 파일 수십 개를 한꺼번에 요청하면(터널·느린 망) 연결이 거부되어 화면이 안 뜸
    daemon_threads = True
Srv(('0.0.0.0', PORT), H).serve_forever()
