// 배경음악(로파이 BGM): 설정 구름의 ♪ 버튼으로 켜고 끈다. 기본은 꺼짐(브라우저는 눌러야 소리를 낼 수 있음). 화면이 바뀌어도 이어서 재생.
// 파일 위치: Vite 는 public 안을 맨 위(/audio/)에 내놓고, python -m http.server 로 열면 /public/audio/ 에 있다 → 되는 쪽을 찾아 쓴다.
// 음량: 아이폰(iOS)은 audio 태그의 volume 을 무시하고 늘 100%로 재생한다 → WebAudio 의 GainNode 를 거쳐 음량을 조절한다(안 되는 환경이면 audio.volume 으로).
const ROOT = (import.meta.env && import.meta.env.BASE_URL) || '/';
const URLS = [ROOT + 'audio/bgm-lofi.mp3', ROOT + 'public/audio/bgm-lofi.mp3'];
let audio = null, ctx = null, gain = null, level = 0.5, shown = 0.5, fadeTimer = 0;   // level: 목표 음량, shown: 지금 음량
const apply = v => { if (gain) gain.gain.value = v; else if (audio) audio.volume = v; };
// 목표 음량을 바꾸면 서서히(1.5초에 0.3 만큼(초당 약 0.2씩)) 따라간다 — 메인 화면 50%, 다른 화면은 20%
export function setBgmLevel(v, instant = false, secs = 0){   // secs: 이 시간(초) 안에 도착하게(0이면 기본 속도)
  level = v; clearInterval(fadeTimer); const rate = secs > 0 ? Math.abs(v - shown) / secs : 0.3 / 1.5;
  if (instant || !audio){ shown = v; apply(v); return; }
  fadeTimer = setInterval(() => { const d = level - shown; if (Math.abs(d) < 0.004){ shown = level; apply(shown); clearInterval(fadeTimer); return; } shown += Math.sign(d) * Math.min(Math.abs(d), rate * 0.025); apply(shown); }, 25);   // 25ms 마다 0.3/1.5*0.025 → 50%↔20% 가 1.5초
}
async function make(){
  let src = URLS[0];
  for (const u of URLS){ try { const r = await fetch(u, { method: 'HEAD' }); if (r.ok && /audio|octet/.test(r.headers.get('content-type') || 'audio')){ src = u; break; } } catch (e){ /* 다음 후보 */ } }
  const a = new Audio(src); a.loop = true; a.preload = 'auto';
  try {   // audio → GainNode → 스피커
    const AC = window.AudioContext || window.webkitAudioContext; ctx = new AC();
    gain = ctx.createGain(); gain.gain.value = shown; ctx.createMediaElementSource(a).connect(gain); gain.connect(ctx.destination); a.volume = 1;
  } catch (e){ ctx = gain = null; a.volume = shown; console.warn('BGM 음량 조절(WebAudio) 불가, audio.volume 사용', e); }
  return a;
}
// on: true 켜기 / false 끄기. 지금 재생 중이면 true
let preparing = null;
// 처음 화면을 만지는 순간(바쁘지 않을 때) 음악 재생 준비(파일 확인·오디오 연결)를 해 둔다. 재생은 ♪ 버튼을 눌러야 시작.
export function prepareBgm(){ if (audio || preparing) return; preparing = make().then(a => { audio = a; apply(shown); }).catch(() => { preparing = null; }); }
export async function setBgm(on){
  if (!on){ if (audio) audio.pause(); return false; }
  // resume 은 기다리지 않음(허용 전에는 영영 안 끝날 수 있음)
  try { audio = audio || await (preparing || make()); apply(shown); if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {}); await audio.play(); return true; } catch (e){ console.warn('BGM 재생 실패', e); return false; }
}
