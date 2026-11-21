// 포장 색 칩 풀: 접속(페이지를 연) 때마다 새로 만든다. 서로 일정 거리 이상 떨어진 색 7개(중복처럼 보이는 색 없음) — 밝은 중립 1 + 어두운 중립 1 + 색상 5개(색상환에 고르게, 약간 흔들어서).
// kind 마다 밝기·채도 범위가 다르다. 회원은 나중에 자유롭게 고를 수 있게 할 예정.
const RANGE = {
  outer:  { s: [0.25, 0.65], l: [0.58, 0.82], light: [0.9, 0.95], dark: [0.2, 0.3] },
  inner:  { s: [0.3, 0.7], l: [0.78, 0.9], light: [0.93, 0.97], dark: [0.3, 0.4] },
  ribbon: { s: [0.35, 0.85], l: [0.35, 0.75], light: [0.94, 1], dark: [0.1, 0.18] },
  bag:    { s: [0.25, 0.6], l: [0.62, 0.84], light: [0.88, 0.94], dark: [0.3, 0.42] },
};
const rnd = (a, b) => a + Math.random() * (b - a);
function hex(h, s, l){   // hsl → #rrggbb
  const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
}
const dist = (p, q) => { const dh = Math.min(Math.abs(p.h - q.h), 360 - Math.abs(p.h - q.h)) / 180, ds = Math.abs(p.s - q.s), dl = Math.abs(p.l - q.l); return Math.hypot(dh * Math.min(p.s, q.s) * 2, ds * 0.6, dl * 1.4); };
const cache = {};
export function visitPalette(kind){
  if (cache[kind]) return cache[kind];
  const R = RANGE[kind];
  for (let tries = 0; tries < 60; tries++){   // 가장 가까운 두 색이 충분히 떨어질 때까지 다시 뽑음
    const base = Math.random() * 360, list = [];
    for (let i = 0; i < 5; i++) list.push({ h: (base + i * 72 + rnd(-16, 16) + 360) % 360, s: rnd(...R.s), l: rnd(...R.l) });
    list.push({ h: rnd(20, 50), s: rnd(0.05, 0.25), l: rnd(...R.light) }, { h: rnd(200, 280), s: rnd(0.03, 0.15), l: rnd(...R.dark) });
    let min = 9; for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) min = Math.min(min, dist(list[i], list[j]));
    if (min > 0.16 || tries === 59){ list.sort((a, b) => b.l - a.l); return (cache[kind] = list.map(c => hex(c.h, c.s, c.l))); }   // 밝은 색부터
  }
}
