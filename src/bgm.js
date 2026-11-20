// 배경음악(로파이 BGM): 설정 구름의 ♪ 버튼으로 켜고 끈다. 기본은 꺼짐(브라우저는 눌러야 소리를 낼 수 있음). 화면이 바뀌어도 이어서 재생.
// 파일 위치: Vite 는 public 안을 맨 위(/audio/)에 내놓고, python -m http.server 로 열면 /public/audio/ 에 있다 → 되는 쪽을 찾아 쓴다.
const ROOT = (import.meta.env && import.meta.env.BASE_URL) || '/';
const URLS = [ROOT + 'audio/bgm-lofi.mp3', ROOT + 'public/audio/bgm-lofi.mp3'];
let audio = null;
async function make(){
  let src = URLS[0];
  for (const u of URLS){ try { const r = await fetch(u, { method: 'HEAD' }); if (r.ok && /audio|octet/.test(r.headers.get('content-type') || 'audio')){ src = u; break; } } catch (e){ /* 다음 후보 */ } }
  const a = new Audio(src); a.loop = true; a.volume = 0.3; a.preload = 'auto'; return a;
}
// on: true 켜기 / false 끄기. 지금 재생 중이면 true
export async function setBgm(on){
  if (!on){ if (audio) audio.pause(); return false; }
  try { audio = audio || await make(); await audio.play(); return true; } catch (e){ console.warn('BGM 재생 실패', e); return false; }
}
