// 꾸민 QR: 둥글게 이어 붙은 점 + 동그란 위치 표시 + 가운데 와이파이 로고(원 안에 호 세 개와 점) + 아래 'scan it'. 링크(text)를 담는다.
import qrcode from './vendor/qrcode.js';

const INK = '#2b1d22';

function rr(x, c, X, Y, w, h, r){   // 모서리마다 반지름이 다른 둥근 사각형 길(r = [왼위, 오른위, 오른아래, 왼아래])
  x.moveTo(X + r[0], Y); x.lineTo(X + w - r[1], Y); r[1] ? x.arcTo(X + w, Y, X + w, Y + r[1], r[1]) : x.lineTo(X + w, Y);
  x.lineTo(X + w, Y + h - r[2]); r[2] ? x.arcTo(X + w, Y + h, X + w - r[2], Y + h, r[2]) : x.lineTo(X + w, Y + h);
  x.lineTo(X + r[3], Y + h); r[3] ? x.arcTo(X, Y + h, X, Y + h - r[3], r[3]) : x.lineTo(X, Y + h);
  x.lineTo(X, Y + r[0]); r[0] ? x.arcTo(X, Y, X + r[0], Y, r[0]) : x.lineTo(X, Y); x.closePath();
}

// 반환: 캔버스(1024 × 1180). 데이터가 너무 길면 오류를 던진다.
export function drawQr(text, { S = 1024, style = 'wifi' } = {}){   // style: 'plain'(디자인 없는 기본 QR) | 'wifi'(둥근 점 + 가운데 와이파이 로고 + scan it)
  let q = null;
  for (const lv of ['Q', 'M', 'L']){ try { q = qrcode(0, lv); q.addData(text); q.make(); break; } catch (e){ q = null; } }
  if (!q) throw new Error('링크가 너무 길어 QR 로 만들 수 없어요');
  const n = q.getModuleCount(), cell = S / (n + 4), o = cell * 2;
  if (style === 'plain'){   // 기본: 검정 사각 점만(조용한 여백 포함), 아무 장식 없음
    const pc = document.createElement('canvas'); pc.width = pc.height = S; const px = pc.getContext('2d'); px.fillStyle = '#fff'; px.fillRect(0, 0, S, S); px.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) px.fillRect(Math.floor(o + c * cell), Math.floor(o + r * cell), Math.ceil(cell), Math.ceil(cell));
    return pc;
  }
  const TH = 170;
  const cv = document.createElement('canvas'); cv.width = S; cv.height = S + TH; const x = cv.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, S, S + TH);
  const dark = (r, c) => r >= 0 && c >= 0 && r < n && c < n && q.isDark(r, c);
  const inFinder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  const mid = S / 2, logoR = S * 0.12, clearR = logoR + cell * 1.3;   // 로고가 가리는 곳(조각은 비워 둠). 오류 정정으로 복원
  x.fillStyle = INK;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++){
    if (!dark(r, c) || inFinder(r, c)) continue;
    const cx = o + (c + 0.5) * cell, cy = o + (r + 0.5) * cell; if (Math.hypot(cx - mid, cy - mid) < clearR) continue;
    const u = dark(r - 1, c), d = dark(r + 1, c), l = dark(r, c - 1), rt = dark(r, c + 1), R = cell * 0.5;
    x.beginPath(); rr(x, 0, o + c * cell, o + r * cell, cell + 0.6, cell + 0.6, [(!u && !l) ? R : 0, (!u && !rt) ? R : 0, (!d && !rt) ? R : 0, (!d && !l) ? R : 0]); x.fill();
  }
  // 위치 표시 3개: 동그란 겹고리 + 점
  for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]]){
    const cx = o + (c0 + 3.5) * cell, cy = o + (r0 + 3.5) * cell;
    x.beginPath(); x.arc(cx, cy, cell * 3.5, 0, Math.PI * 2); x.arc(cx, cy, cell * 2.5, 0, Math.PI * 2, true); x.fill('evenodd');
    x.beginPath(); x.arc(cx, cy, cell * 1.5, 0, Math.PI * 2); x.fill();
  }
  // 가운데 와이파이 로고
  x.fillStyle = '#fff'; x.beginPath(); x.arc(mid, mid, logoR + cell * 0.5, 0, Math.PI * 2); x.fill();
  x.fillStyle = INK; x.beginPath(); x.arc(mid, mid, logoR, 0, Math.PI * 2); x.fill();
  x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineCap = 'round'; x.lineWidth = logoR * 0.13;
  const py = mid + logoR * 0.34;   // 점 위치(호의 중심)
  [0.34, 0.62, 0.9].forEach(k => { x.beginPath(); x.arc(mid, py, logoR * k, Math.PI * 1.25, Math.PI * 1.75); x.stroke(); });   // 호 세 개
  x.beginPath(); x.arc(mid, py, logoR * 0.09, 0, Math.PI * 2); x.fill();
  // 아래 글: scan it
  x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `110px "DOSSaemmul", Georgia, serif`;
  x.fillText('scan it', S / 2, S + TH / 2 - 14);
  return cv;
}
