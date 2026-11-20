// 효과음 공용: 화면 어디서든 import { sfx } from '../sound.js'; sfx.play('이름') 으로 쓴다. (소리 만들기는 sfx.js)
// - 첫 터치에서 unlock(휴대폰은 첫 터치 전에는 소리가 안 남)
// - 화면이 따로 소리를 내지 않은 버튼 누름은 자동으로 기본 소리(tap/tab/chipOn/chipOff/undo)를 냄
// - 설정 구름의 🔊 가 setEnabled 로 켜고 끈다
import { createSfx } from './sfx.js';
const raw = createSfx({ volume: 1.5 });
let lastAt = 0;
export const sfx = {
  tickGain: 1,   // 말풍선 틱(snapTick)에 곱할 배율 — 메인 화면에서는 2배(main.js 가 화면이 바뀔 때 바꿈)
  play(name, gain = 1, pitch = 1){ lastAt = performance.now(); try { raw.play(name, gain, pitch); } catch (e){ /* 오디오를 못 쓰는 환경 */ } },
  unlock(){ try { raw.unlock(); } catch (e){ /* 무시 */ } },
  setEnabled(v){ raw.setEnabled(v); },
  setVolume: v => raw.setVolume(v), setLofi: v => raw.setLofi(v), list: () => raw.list(),
  get lastAt(){ return lastAt; },
};
// 전체 버튼의 기본 소리(눌렀을 때). 화면이 이미 소리를 냈으면(90ms 안) 겹치지 않게 건너뜀.
export function installButtonSounds(){
  let preOn = false;
  addEventListener('pointerdown', () => sfx.unlock(), true);
  addEventListener('click', e => { const b = e.target.closest && e.target.closest('button, .chip'); preOn = !!(b && b.classList.contains('on')); }, true);   // 누르기 전 상태(칩 해제 소리용)
  // 슬라이더를 움직이는 동안: 기본 탭 소리를 값(0~100%)에 따라 음높이를 바꿔 실시간으로 들려준다(낮은 값=낮은 음, 높은 값=높은 음, 약 1.5옥타브). 너무 촘촘하지 않게 40ms 간격으로만.
  let lastSlide = 0;
  addEventListener('input', e => {
    const r = e.target; if (!r || r.type !== 'range' || r.closest('#devpanel')) return;
    const now = performance.now(); if (now - lastSlide < 40) return; lastSlide = now;
    const v = (r.value - (r.min || 0)) / ((r.max || 1) - (r.min || 0) || 1);   // 0~1
    sfx.play('tap', 1.3, Math.pow(2, v * 1.5 - 0.75));   // 0.6배 ~ 1.7배
  }, true);
  addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button, .chip'); if (!b || b.disabled || b.classList.contains('locked')) return;
    if (performance.now() - sfx.lastAt < 90) return;
    let name = 'tap';
    if (b.matches('.undo-float')) name = 'undo';
    else if (b.closest('.tabs')) name = 'tab';
    else if (b.closest('.chips, .swatches, .chip')) name = preOn ? 'chipOff' : 'chipOn';
    else if (b.closest('.seg, .paper-chips')) name = 'chipOn';
    sfx.play(name);
  });
}
