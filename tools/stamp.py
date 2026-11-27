"""화면 위쪽 가운데에 보이는 '업데이트 시각'(모바일에서 최신 버전인지 확인용)을 지금 시각으로 바꾼다.
  python tools/stamp.py
커밋하기 직전에 돌리면 된다. 확인용 표시를 없앨 땐 src/main.js 의 '업데이트 시각' 블록과 src/version.js 를 지우면 된다."""
import os, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
now = datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')
open(os.path.join(ROOT, 'src', 'version.js'), 'w', encoding='utf-8', newline='\n').write(f"// tools/stamp.py 가 만든다 — 마지막으로 업데이트한 시각(화면 위 가운데에 옅게 표시)\nexport const BUILD_TIME = '{now}';\n")
print(now)
# 번들·모듈 미리받기 목록도 최신으로(JSON 을 고쳤는데 번들이 옛것이면 화면이 옛 파일을 쓰므로)
import subprocess, sys
for script in ('sync_snap_palette.py', 'bundle_util.py', 'gen_preload.py'): subprocess.run([sys.executable, os.path.join(ROOT, 'tools', script)], check=False)
