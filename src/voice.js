// 보이스메모: 마이크로 녹음(최대 15초) → 이 기기에서 듣기 → 링크를 만들 때 서버 저장소에 올림(thumbs/voice/<id>) → 받는 쪽은 그 주소로 재생.
//  · 녹음 파일은 이 페이지 안(메모리)에만 있다. 새로고침하면 사라지므로 카드 화면이 다시 '녹음 전'으로 돌린다(올린 뒤라면 주소로 재생)
//  · 마이크는 https(또는 localhost)에서만. 권한을 거절하면 start 가 예외를 던진다
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './server/config.js';
import { serverOn, newId } from './server/api.js';

let blob = null, uploaded = null;   // uploaded: { blob, url } — 같은 녹음은 한 번만 올림
let rec = null, stream = null, actx = null, analyser = null, buf = null, player = null;

const pickType = () => ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/aac'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || '';
export const canRecord = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder && window.isSecureContext);
export const hasBlob = () => !!blob;

// 녹음 시작. 성공하면 true, 마이크를 못 쓰면 예외
export async function startVoice(){
  stopPlay(); cleanup();
  // 아이폰: sound.js 가 무음 모드에서도 소리가 나게 오디오 세션을 'playback'(재생 전용)으로 두는데, 그 상태로는 마이크를 못 엶(InvalidStateError) → 녹음하는 동안만 재생+녹음으로
  setSession('play-and-record');
  // 마이크 받기: 세부 설정이 거절되는 기기도 있어서, 권한 거절이 아닌 실패면 가장 단순한 설정({ audio: true })으로 한 번 더
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch (e) { if (e && e.name === 'NotAllowedError'){ setSession('playback'); throw e; } try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e2) { setSession('playback'); throw e2; } }
  if (!stream.getAudioTracks().some(t => t.readyState === 'live')){ cleanup(); const e = new Error('마이크 소리가 들어오지 않아요'); e.name = 'NotReadableError'; throw e; }
  // 녹음기: 고른 형식이 안 되면 브라우저 기본 형식으로
  const type = pickType();
  try { rec = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined); } catch (e) { rec = new MediaRecorder(stream); }
  const chunks = []; rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  rec._done = new Promise(res => { rec.onstop = () => res(new Blob(chunks, { type: rec.mimeType || type || 'audio/webm' })); });
  try { actx = new (window.AudioContext || window.webkitAudioContext)(); analyser = actx.createAnalyser(); analyser.fftSize = 512; buf = new Uint8Array(analyser.fftSize); actx.createMediaStreamSource(stream).connect(analyser); } catch (e) { analyser = null; }
  try { rec.start(250); } catch (e) { try { rec = Object.assign(new MediaRecorder(stream), { ondataavailable: rec.ondataavailable, _done: rec._done, onstop: rec.onstop }); rec.start(); } catch (e2) { cleanup(); throw e; } }   // 일부 기기는 timeslice 를 거절
  return true;
}
// 지금 소리 크기 0~1 (파형 막대용)
export function level(){
  if (!analyser) return 0.15 + Math.random() * 0.3;
  analyser.getByteTimeDomainData(buf); let m = 0; for (let i = 0; i < buf.length; i++) m = Math.max(m, Math.abs(buf[i] - 128));
  return Math.min(1, 0.12 + (m / 128) * 1.6);
}
export async function stopVoice(){
  if (!rec) return blob;
  const r = rec; if (r.state !== 'inactive') r.stop();
  blob = await r._done; uploaded = null; cleanup(); return blob;
}
const setSession = type => { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) { /* 미지원 */ } };
function cleanup(){
  const had = !!stream;
  if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; rec = null;
  if (had) setSession('playback');   // 녹음이 끝나면 다시 재생 전용(무음 모드에서도 소리)
  if (actx) actx.close().catch(() => {}); actx = null; analyser = null;
}
export function clearVoice(){ stopPlay(); cleanup(); blob = null; uploaded = null; }

// 재생(녹음 파일 또는 주소). onEnd: 끝나면. 반환: audio(진행 시간 읽기용)
export function playVoice(src, onEnd){
  stopPlay();
  const url = src || (blob && URL.createObjectURL(blob)); if (!url) return null;
  const a = player = new Audio(url); a.onended = () => { if (player === a) player = null; onEnd && onEnd(); };
  a.onerror = () => { if (player === a) player = null; onEnd && onEnd(true); };
  a.play().catch(() => { onEnd && onEnd(true); });
  return a;
}
export function stopPlay(){ if (player){ player.pause(); player = null; } }

// 서버 저장소에 올리고 공개 주소를 돌려준다(실패·서버 없음이면 null → 링크에 보이스메모를 담지 않음)
export async function uploadVoice(){
  if (!blob || !serverOn) return null;
  if (uploaded && uploaded.blob === blob) return uploaded.url;
  const ext = /mp4|aac/.test(blob.type) ? 'm4a' : 'webm', path = `voice/${newId()}.${ext}`;
  const H = SUPABASE_ANON_KEY.startsWith('sb_') ? { apikey: SUPABASE_ANON_KEY } : { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` };
  try {
    const r = await Promise.race([fetch(`${SUPABASE_URL}/storage/v1/object/thumbs/${path}`, { method: 'POST', headers: { ...H, 'Content-Type': blob.type || 'audio/webm', 'x-upsert': 'false' }, body: blob }), new Promise((_, j) => setTimeout(() => j(new Error('timeout')), 12000))]);
    if (!r.ok) return null;
    const url = `${SUPABASE_URL}/storage/v1/object/public/thumbs/${path}`; uploaded = { blob, url }; return url;
  } catch (e) { return null; }
}
