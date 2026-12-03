// 꽃망울 효과음 v1 — Web Audio로 그 자리에서 만드는 8비트 효과음 (파일 없음)
// 사용: const sfx = createSfx(); 버튼 클릭 안에서 sfx.play('tap');
// 휴대폰은 첫 터치 전에는 소리가 나지 않으므로, 첫 클릭에서 sfx.unlock()을 한 번 부른다.
function createSfx(opts = {}) {
  let ctx = null, master = null, lp = null, crush = null, dry = null, wet = null, noiseBuf = null;
  let boost = 1, pitch = 1;   // pitch: 이번 한 번만 음높이를 곱하는 배율(play 의 세 번째 인자)
  //   // 이번 한 번만 소리를 키우는 배율(play 의 두 번째 인자)
  let volume = opts.volume ?? 0.6, lofi = opts.lofi ?? true, enabled = opts.enabled ?? true;

  function crushCurve(steps) {
    const n = 2048, c = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.round(x * steps) / steps; }
    return c;
  }
  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = volume;
    // 로파이 질감: 계단(비트 줄이기) 일부 + 고음 살짝 깎기
    dry = ctx.createGain(); wet = ctx.createGain();
    crush = ctx.createWaveShaper(); crush.curve = crushCurve(12);
    lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 6500;
    master.connect(dry); master.connect(crush); crush.connect(wet);
    dry.connect(lp); wet.connect(lp); lp.connect(ctx.destination);
    setLofi(lofi);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function setLofi(on) {
    lofi = on; if (!ctx) return;
    dry.gain.value = on ? 0.45 : 1; wet.gain.value = on ? 0.55 : 0;
    lp.frequency.value = on ? 6500 : 16000;
  }
  function setVolume(v) { volume = v; if (master) master.gain.value = v; }
  function unlock() { init(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); }

  // 기본 소리 조각 ------------------------------------------------------
  // 음 하나: 파형, 시작·끝 주파수, 길이, 크기, 시작 시각(초)
  function tone({ type = 'square', f0 = 440, f1 = null, dur = 0.08, vol = 0.2, at = 0, attack = 0.004, curve = 'exp' }) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0 * pitch, t);
    if (f1) (curve === 'lin' ? o.frequency.linearRampToValueAtTime(f1 * pitch, t + dur) : o.frequency.exponentialRampToValueAtTime(f1 * pitch, t + dur));
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * boost, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
  }
  // 잡음 한 조각: 필터 종류·주파수 변화로 종이·바람 같은 소리
  function noise({ dur = 0.15, vol = 0.2, at = 0, type = 'bandpass', f0 = 3000, f1 = null, q = 1.2, attack = 0.01 }) {
    const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol * boost, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  const N = { C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, D6: 1174.7, E6: 1318.5, G6: 1568, A6: 1760, C7: 2093, C4: 261.63, G4: 392 };

  // 효과음 목록 ---------------------------------------------------------
  const SOUNDS = {
    // 기본 조작
    tap:      { label: '버튼 누름', group: '기본', fn: () => tone({ f0: 900, dur: 0.045, vol: 0.12 }) },
    tab:      { label: '탭 전환', group: '기본', fn: () => { tone({ type: 'triangle', f0: 660, dur: 0.05, vol: 0.2 }); tone({ type: 'triangle', f0: 990, dur: 0.06, vol: 0.2, at: 0.045 }); } },
    chipOn:   { label: '칩 선택', group: '기본', fn: () => tone({ f0: 520, f1: 820, dur: 0.07, vol: 0.12 }) },
    chipOff:  { label: '칩 해제', group: '기본', fn: () => tone({ f0: 820, f1: 480, dur: 0.07, vol: 0.1 }) },
    undo:     { label: '되돌리기', group: '기본', fn: () => tone({ type: 'triangle', f0: 700, f1: 300, dur: 0.13, vol: 0.22 }) },
    // 꽃 꾸미기
    flowerAdd:{ label: '꽃 꽂힘 (톡)', group: '꽃 꾸미기', fn: () => { tone({ type: 'triangle', f0: 1300, f1: 650, dur: 0.06, vol: 0.25 }); noise({ dur: 0.03, vol: 0.06, f0: 4000, q: 0.8 }); } },
    shuffle:  { label: '위치 섞기 (사르르)', group: '꽃 꾸미기', fn: () => { for (let i = 0; i < 7; i++) tone({ type: 'triangle', f0: 900 + i * 160 + Math.random() * 120, dur: 0.05, vol: 0.12, at: i * 0.035 }); noise({ dur: 0.28, vol: 0.05, f0: 2500, f1: 6000, q: 0.7 }); } },
    full:     { label: '30송이 꽉 참', group: '꽃 꾸미기', fn: () => { tone({ f0: 180, dur: 0.07, vol: 0.15 }); tone({ f0: 150, dur: 0.1, vol: 0.15, at: 0.09 }); } },
    // 보내기
    copy:     { label: '링크 복사 (띠링)', group: '보내기', fn: () => { tone({ f0: N.C6, dur: 0.07, vol: 0.12 }); tone({ f0: N.E6, dur: 0.16, vol: 0.12, at: 0.07 }); } },
    sendDone: { label: '보내기 완료 (팡파레)', group: '보내기', fn: () => {
      [N.G5, N.C6, N.E6].forEach((f, i) => tone({ f0: f, dur: 0.09, vol: 0.12, at: i * 0.085 }));
      tone({ f0: N.G6, dur: 0.38, vol: 0.13, at: 0.26 });
      tone({ type: 'triangle', f0: N.C4, dur: 0.5, vol: 0.25, at: 0.26 });
      tone({ type: 'triangle', f0: N.G4, dur: 0.12, vol: 0.2, at: 0 }); } },
    // 받기
    reveal:   { label: '등장 (반짝)', group: '받기', fn: () => { [N.C6, N.E6, N.G6, N.C7, N.E6, N.G6].forEach((f, i) => tone({ type: 'triangle', f0: f * (1 + (Math.random() - 0.5) * 0.01), dur: 0.12, vol: 0.12, at: i * 0.06 })); noise({ dur: 0.5, vol: 0.03, f0: 7000, q: 2, attack: 0.1 }); } },
    receive:  { label: '다발 받기 (뿅)', group: '받기', fn: () => { tone({ f0: 280, f1: 950, dur: 0.15, vol: 0.13 }); tone({ type: 'triangle', f0: 950, dur: 0.08, vol: 0.15, at: 0.14 }); } },
    cardOpen: { label: '카드 열기 (종이)', group: '받기', fn: () => { noise({ dur: 0.16, vol: 0.18, f0: 1800, f1: 4200, q: 0.9, attack: 0.03 }); tone({ type: 'triangle', f0: 1400, dur: 0.05, vol: 0.06, at: 0.12 }); } },
    blocked:  { label: '카드 먼저 (막힘)', group: '받기', fn: () => { tone({ type: 'triangle', f0: 330, dur: 0.07, vol: 0.2 }); tone({ type: 'triangle', f0: 262, dur: 0.11, vol: 0.2, at: 0.08 }); } },
    parcelZoom:{ label: '소포 크게 (휙)', group: '받기', fn: () => { noise({ dur: 0.22, vol: 0.1, f0: 600, f1: 2400, q: 1.5, attack: 0.05 }); tone({ type: 'triangle', f0: 300, f1: 600, dur: 0.2, vol: 0.12 }); } },
    tear:     { label: '소포 띠 뜯기 (찌익)', group: '받기', fn: () => { for (let i = 0; i < 9; i++) noise({ dur: 0.07, vol: 0.12 + Math.random() * 0.08, f0: 1500 + i * 300, q: 1.6, at: i * 0.05 + Math.random() * 0.015 }); noise({ dur: 0.5, vol: 0.06, f0: 2000, f1: 5000, q: 0.8 }); } },
    giftPop:  { label: '선물 튀어나옴 (뽁)', group: '받기', fn: () => { tone({ type: 'sine', f0: 180, f1: 720, dur: 0.09, vol: 0.4 }); tone({ f0: N.C6, dur: 0.06, vol: 0.1, at: 0.09 }); tone({ f0: N.G6, dur: 0.12, vol: 0.1, at: 0.15 }); } },
    // 유리돔
    domeClose:{ label: '돔 덮임 (유리 딸깍)', group: '유리돔', fn: () => { tone({ type: 'sine', f0: 120, f1: 70, dur: 0.12, vol: 0.35 }); [2600, 3900, 5300].forEach((f, i) => tone({ type: 'sine', f0: f, dur: 0.4 - i * 0.1, vol: 0.08 - i * 0.02, at: 0.02 })); } },
    domeOpen: { label: '돔 열림 (반짝 상승)', group: '유리돔', fn: () => { tone({ type: 'triangle', f0: 400, f1: 1200, dur: 0.35, vol: 0.12 }); [N.C6, N.E6, N.G6, N.C7].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.14, vol: 0.1, at: 0.25 + i * 0.07 })); noise({ dur: 0.6, vol: 0.03, f0: 8000, q: 2, attack: 0.2, at: 0.2 }); } },
    // 감사 스냅
    twinkle:  { label: '뾰로롱 (내보내기)', group: '감사 스냅', fn: () => { [N.C6, N.E6, N.G6, N.C7, 2637].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.1, vol: 0.12, at: i*0.055 })); tone({ type: 'sine', f0: 2600, f1: 4200, dur: 0.22, vol: 0.05, at: 0.1 }); } },
    snapTick: { label: '사진 고르기 (틱)', group: '감사 스냅', fn: () => tone({ f0: 2000, dur: 0.02, vol: 0.08 }) },
  };

  function play(name, gain = 1, pit = 1) {   // gain: 이번 한 번만 곱할 크기(기본 1)
    if (!enabled) return;
    init(); if (ctx.state === 'suspended') ctx.resume().catch(() => {});   // 화면을 누르기 전에는 거절될 수 있음(조용히 넘김)
    const s = SOUNDS[name]; if (s){ boost = gain; pitch = pit; try { s.fn(); } finally { boost = 1; pitch = 1; } }
  }
  return { state: () => ctx ? ctx.state + ' t=' + ctx.currentTime.toFixed(2) + ' lat=' + ((ctx.baseLatency || 0) * 1000).toFixed(0) + 'ms' : 'none', play, unlock, setVolume, setLofi, setEnabled: v => { enabled = v; }, list: () => Object.entries(SOUNDS).map(([k, v]) => ({ name: k, label: v.label, group: v.group })) };
}
export { createSfx };
