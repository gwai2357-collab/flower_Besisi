// 라이브 모드: 휴대폰 기울기(중력 센서)로 3D 장면과 사진이 살짝 따라 움직인다.
//  · 켤 때의 자세를 기준(0)으로, 거기서 기울인 만큼만(좌우 x, 앞뒤 y, -1~1). 그래서 어떻게 들고 있어도 된다
//  · 아이폰은 켤 때 '동작 및 방향 접근' 권한을 묻는다(버튼을 누른 순간에만 물을 수 있음). https 에서만 동작
//  · 쓰는 곳: 3D 무대(stage.setLiveTilt: 카메라가 대상 둘레로 살짝 돎), 사진들은 window 'livetilt' 이벤트({ x, y })를 받는다
let on = false, base = null, stageRef = null, last = { x: 0, y: 0 };
const clamp = v => Math.max(-1, Math.min(1, v));

function onOrient(e){
  if (e.beta == null || e.gamma == null) return;
  if (!base) base = { b: e.beta, g: e.gamma };   // 켤 때의 자세가 기준
  const x = clamp((e.gamma - base.g) / 28), y = clamp((e.beta - base.b) / 28);   // 28도 기울이면 끝까지
  last = { x, y };
  if (stageRef) stageRef.setLiveTilt(x, y);
  dispatchEvent(new CustomEvent('livetilt', { detail: last }));
}

export const liveOn = () => on;
export const liveTilt = () => last;
// 켜기: 'ok' | 'denied'(권한 거절) | 'unsupported'(센서 없음·https 아님)
export async function enableLive(stage){
  stageRef = stage;
  if (typeof DeviceOrientationEvent === 'undefined' || !window.isSecureContext) return 'unsupported';
  try { if (typeof DeviceOrientationEvent.requestPermission === 'function'){ const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') return 'denied'; } }
  catch (e) { return 'denied'; }
  base = null; on = true; addEventListener('deviceorientation', onOrient);
  // 1.5초 안에 값이 하나도 안 오면 센서가 없는 기기(PC 등)
  const got = await new Promise(res => { const t0 = performance.now(), f = () => (base ? res(true) : performance.now() - t0 > 1500 ? res(false) : requestAnimationFrame(f)); f(); });
  if (!got){ disableLive(); return 'unsupported'; }
  return 'ok';
}
export function disableLive(){
  on = false; base = null; removeEventListener('deviceorientation', onOrient); last = { x: 0, y: 0 };
  if (stageRef) stageRef.setLiveTilt(0, 0);
  dispatchEvent(new CustomEvent('livetilt', { detail: last }));
}
