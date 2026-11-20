@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo  [besisi 서버] 휴대폰 주소(같은 와이파이):
powershell -NoProfile -Command "Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254*' } | ForEach-Object { '   http://' + $_.IPAddress + ':8000/index.html' }"
echo  (끄려면 이 창에서 Ctrl+C)
echo.
python tools\serve.py 8000
pause
