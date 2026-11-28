// 효과음 공용: 화면 어디서든 import { sfx } from '../sound.js'; sfx.play('이름') 으로 쓴다. (소리 만들기는 sfx.js)
// - 첫 터치에서 unlock(휴대폰은 첫 터치 전에는 소리가 안 남)
// - 화면이 따로 소리를 내지 않은 버튼 누름은 자동으로 기본 소리(tap/tab/chipOn/chipOff/undo)를 냄
// - 설정 구름의 🔊 가 setEnabled 로 켜고 끈다
import { createSfx } from './sfx.js';
import { devQ } from './devgate.js';
const raw = createSfx({ volume: 1.5 });
let lastAt = 0, count = 0;   // count: 지금까지 낸 소리 수(클릭 한 번 동안 화면이 소리를 냈는지 알아내는 데 씀)
export const sfx = {
  tickGain: 1,   // 말풍선 틱(snapTick)에 곱할 배율 — 메인 화면에서는 2배(main.js 가 화면이 바뀔 때 바꿈)
  play(name, gain = 1, pitch = 1){ count++; const t0 = performance.now(); try { raw.play(name, gain, pitch); lastAt = performance.now(); } catch (e){ dbg(name + ' 오류 ' + e.message); } dbgPlay(name, t0); },
  unlock(){ try { raw.unlock(); } catch (e){ /* 무시 */ } },
  setEnabled(v){ raw.setEnabled(v); },
  setVolume: v => raw.setVolume(v), setLofi: v => raw.setLofi(v), list: () => raw.list(),
  get lastAt(){ return lastAt; }, get count(){ return count; },
};
// 전체 버튼의 기본 소리(눌렀을 때). 화면이 이미 소리를 냈으면(90ms 안) 겹치지 않게 건너뜀.
export function installButtonSounds(){
  let preOn = false, countAtClick = 0;
  // 휴대폰(특히 아이폰)은 pointerdown 으로는 소리가 안 풀리고 touchend·click 에서만 풀린다. 또 무음 스위치가 켜져 있으면 효과음(WebAudio)이 막히고, 배경음악(audio 태그)을 틀면 '미디어 재생'으로 바뀌어 같이 풀렸다 — 그래서
  // 첫 터치에서 ① 오디오 세션을 '재생'으로 바꾸고(navigator.audioSession) ② 소리 없는 짧은 오디오를 한 번 재생해 미디어 채널을 열고 ③ 컨텍스트를 resume 한다.
  let silentDone = false;
  const unlockAll = () => {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e){ /* 미지원 */ }
    if (!silentDone){ silentDone = true; try { const a = new Audio(silentWav()); a.play().catch(() => { silentDone = false; }); } catch (e){ silentDone = false; } }
    sfx.unlock();
  };
  for (const ev of ['pointerdown', 'touchstart', 'touchend', 'click']) addEventListener(ev, unlockAll, { capture: true, passive: true });
  addEventListener('click', e => { const b = e.target.closest && e.target.closest('button, .chip'); preOn = !!(b && b.classList.contains('on')); countAtClick = sfx.count; if (b) dbg('클릭: ' + (b.textContent || '').trim().slice(0, 10)); }, true);   // 누르기 전 상태(칩 해제 소리용)
  // 슬라이더를 움직이는 동안: 기본 탭 소리를 값(0~100%)에 따라 음높이를 바꿔 실시간으로 들려준다(낮은 값=낮은 음, 높은 값=높은 음, 약 1.5옥타브). 너무 촘촘하지 않게 40ms 간격으로만.
  let lastSlide = 0;
  addEventListener('input', e => {
    const r = e.target; if (!r || r.type !== 'range' || e.__thr || r.closest('#devpanel')) return;   // __thr: 캐릭터 슬라이더가 늦춰서 다시 보낸 이벤트(소리는 이미 났음)
    const now = performance.now(); if (now - lastSlide < 40) return; lastSlide = now;
    const v = (r.value - (r.min || 0)) / ((r.max || 1) - (r.min || 0) || 1);   // 0~1
    sfx.play('tap', 1.3, Math.pow(2, v * 1.5 - 0.75));   // 0.6배 ~ 1.7배
  }, true);
  addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button, .chip'); if (!b || b.disabled || b.classList.contains('locked')) return;
    // 이 클릭을 처리하는 동안 화면이 이미 소리를 냈으면 기본 소리는 건너뜀. (시간으로 재면 휴대폰에서 소리 만들기가 느려 90ms 를 넘겨 기본 소리가 같이 나왔다)
    if (sfx.count !== countAtClick) return;
    let name = 'tap';
    if (b.matches('.undo-float')) name = 'undo';
    else if (b.closest('.tabs')) name = 'tab';
    else if (b.closest('.chips, .swatches, .chip')) name = preOn ? 'chipOff' : 'chipOn';
    else if (b.closest('.seg, .paper-chips')) name = 'chipOn';
    sfx.play(name);
  });
}

// 소리 없는 0.1초짜리 WAV(8비트 무음)를 그 자리에서 만들어 주소로 돌려준다
let silentUrl = null;
function silentWav(){
  if (silentUrl) return silentUrl;
  const n = 800, b = new Uint8Array(44 + n), v = new DataView(b.buffer), w = (o, s) => { for (let i = 0; i < s.length; i++) b[o + i] = s.charCodeAt(i); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
  b.fill(128, 44);   // 8비트 무음 = 128
  return (silentUrl = URL.createObjectURL(new Blob([b], { type: 'audio/wav' })));
}

// ?sfxdebug=1: 화면 왼쪽 아래에 효과음 기록(이름·오디오 상태·소리를 낸 뒤 화면이 멈춘 시간)을 띄운다 — 휴대폰·카톡 브라우저에서 원인 찾기용
const DBG = devQ.has('sfxdebug');   // 효과음 확인(개발 모드에서만)
let dbgEl = null; const dbgLines = [];
function dbg(line){
  if (!DBG) return;
  if (!dbgEl){ dbgEl = document.createElement('pre'); dbgEl.style.cssText = 'position:fixed;left:4px;bottom:4px;z-index:99;margin:0;padding:4px 6px;max-width:92vw;font:10px/1.35 monospace;background:rgba(0,0,0,.72);color:#9f9;pointer-events:none;white-space:pre-wrap'; document.body.append(dbgEl); }
  dbgLines.push(line); while (dbgLines.length > 9) dbgLines.shift(); dbgEl.textContent = dbgLines.join(String.fromCharCode(10));
}
function dbgPlay(name, t0){
  if (!DBG) return;
  const st = raw.state ? raw.state() : '';
  requestAnimationFrame(() => dbg(`${name} | ${st} | 다음 그림까지 ${Math.round(performance.now() - t0)}ms`));
}
