// 단체 감사 스냅 예시 사진(public/group-snap/wall, tools/bake_group_wall.py)을 크게 보여 주기.
//  big = { w, h, rect:[x,y,w,h], cw, ch, base, cells }: base(마지막 장면, 원래 크기) 위에 사진 칸 부분(rect)만
//  cells 묶음의 k번째 장면을 키워 덮는다. 한 장면씩 그때그때 그려서 메모리를 적게 쓴다(통째로 크게 구우면 폰에서 모자랐음).
const loadImg = url => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });

// 그림을 캔버스 크기에 맞춰 고품질로 줄여 그림. 큰 사진을 CSS 로 줄이면(회전·기울기 레이어) 브라우저가 대충 줄여서 작은 픽셀 글씨가 깨졌다
export function paint(cv, im){ const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, cv.width, cv.height); }
// 화면에 보이는 크기(CSS px × 화면 배율)에 맞춘 캔버스 크기. 원본보다 크게는 만들지 않음
export function fitPx(srcW, srcH, cssW){ const k = Math.min(1, cssW * Math.min(3, devicePixelRatio || 1) / srcW); return [Math.max(1, Math.round(srcW * k)), Math.max(1, Math.round(srcH * k))]; }

export async function loadGroupBig(dir, e){
  const b = e.big; if (!b) return null;
  const [base, cells] = await Promise.all([loadImg(dir + b.base), loadImg(dir + b.cells)]);
  if (!base || !cells) return null;
  const cv = document.createElement('canvas'); cv.width = b.w; cv.height = b.h; const g = cv.getContext('2d');
  let cur = -2;
  const draw = k => {   // k번째 장면을 cv 에 그림(같은 장면이면 다시 그리지 않음)
    k = Math.max(0, Math.min(e.n - 1, k)); if (k === cur) return cv; cur = k;
    g.imageSmoothingEnabled = false; g.drawImage(base, 0, 0);
    if (k < e.n - 1){ const [x, y, w, h] = b.rect; g.drawImage(cells, k * b.cw, 0, b.cw, b.ch, x, y, w, h); }   // 마지막 장면은 base 그대로(가장 또렷)
    return cv;
  };
  draw(e.n - 1);
  // 장면 목록처럼 쓰는 배열(보관함 크게 보기·영상 저장이 imgs[k] 로 꺼내 씀): 꺼낼 때마다 그 장면을 그린 같은 캔버스를 준다
  const frames = new Array(e.n);
  for (let k = 0; k < e.n; k++) Object.defineProperty(frames, k, { get: () => draw(k) });
  const release = () => { base.src = ''; cells.src = ''; cv.width = cv.height = 0; };
  return { w: b.w, h: b.h, n: e.n, draw, frames, release };
}
