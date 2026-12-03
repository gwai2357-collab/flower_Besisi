// 저장 위치 안내: 사진·영상을 내려받은 직후 "핸드폰 어디에 저장됐는지"를 기기에 맞춰 알려 주는 작은 팝업.
//  아이폰(파일 앱 › 다운로드) · 안드로이드(내 파일 › 다운로드, 갤러리) · 카카오톡 등 앱 안 브라우저(다른 브라우저로 열기) · PC(다운로드 폴더)
//  '다시 보지 않기'를 누르면 이 기기에서는 더 띄우지 않는다.
import { el } from '../ui.js';
import { t } from '../strings.js';

const OFF = 'besisi.savedWhere.off';
export function device(){
  const ua = navigator.userAgent || '';
  const inapp = /KAKAOTALK/i.test(ua) ? 'kakao' : /Instagram|FBAN|FBAV|NAVER\(inapp|Line\//i.test(ua) ? 'other' : null;
  const os = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : /Android/i.test(ua) ? 'android' : 'pc';
  return { inapp, os };
}
const CSS = `.sw-dim{position:fixed;inset:0;z-index:92;background:rgba(20,12,18,.5);display:flex;align-items:flex-end;justify-content:center;padding:16px 16px calc(24px + env(safe-area-inset-bottom));animation:swfade .2s steps(3) both}
@keyframes swfade{from{opacity:0}to{opacity:1}}
.sw-card{width:min(92vw,360px);background:#fffaf6;border-radius:16px;box-shadow:0 10px 30px rgba(0,0,0,.25);padding:16px 14px 12px;font-family:var(--font);color:var(--ink)}
.sw-card b{display:block;font-weight:400;font-size:calc(var(--t-m) * var(--fs));margin-bottom:8px;text-align:center}
.sw-card ol{margin:0 0 12px;padding-left:20px;font-size:calc(var(--t-s) * var(--fs));line-height:1.6;color:var(--ink)}
.sw-card ol li::marker{color:var(--muted)}
.sw-card label{display:flex;align-items:center;justify-content:center;gap:6px;margin-top:8px;font-size:calc(var(--t-xs) * var(--fs));color:var(--muted)}`;

// 앱 안 브라우저에서 마이크를 못 쓸 때: 다른 브라우저로 열기(카카오톡은 바로 열어 주는 주소가 있음). url: 넘길 주소(만들던 것을 담은 링크)
export function openOutside(url){
  const { inapp } = device();
  const style = el('style', {}, CSS); document.head.append(style);
  const close = () => { dim.remove(); style.remove(); };
  const card = el('div', { class: 'sw-card', onclick: e => e.stopPropagation() },
    el('b', {}, t('ui.outside.title')),
    el('ol', {}, ...t(inapp === 'kakao' ? 'ui.outside.kakao' : 'ui.outside.other').split('|').map(s => el('li', {}, s))),
    inapp === 'kakao' ? el('button', { class: 'btn big primary', style: { width: '100%' }, onclick: () => { close(); location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url); } }, t('ui.outside.open')) : null,
    el('button', { class: 'btn big', style: { width: '100%', marginTop: '8px' }, onclick: close }, t('common.close')));
  const dim = el('div', { class: 'sw-dim', onclick: close }, card);
  document.body.append(dim);
}

// 마이크를 못 쓸 때: 이유(오류 이름 + 이 사이트 권한 상태)에 맞는 해결 방법. 맨 아래 작은 글씨로 오류 이름(원인 확인용)
export async function micHelp(err){
  let perm = ''; try { perm = (await navigator.permissions.query({ name: 'microphone' })).state; } catch (e) { /* 모르는 브라우저 */ }
  const name = (err && err.name) || 'Error', { os } = device();
  const key = name === 'NotFoundError' || name === 'OverconstrainedError' ? 'none' : name === 'NotReadableError' || name === 'AbortError' ? 'busy'
    : perm === 'denied' ? 'site' : os === 'ios' ? 'ios' : os === 'android' ? 'android' : 'site';
  const style = el('style', {}, CSS); document.head.append(style);
  const close = () => { dim.remove(); style.remove(); };
  const card = el('div', { class: 'sw-card', onclick: e => e.stopPropagation() },
    el('b', {}, t('ui.micHelp.title')),
    el('ol', {}, ...t('ui.micHelp.' + key).split('|').map(s => el('li', {}, s))),
    el('button', { class: 'btn big primary', style: { width: '100%' }, onclick: close }, t('common.close')),
    el('label', { style: { display: 'block', textAlign: 'center', wordBreak: 'break-all' } }, `${name}${perm ? ' · ' + perm : ''}${err && err.message ? ' · ' + String(err.message).slice(0, 120) : ''}`));   // 원인 확인용: 오류 이름·권한 상태·오류 문장
  const dim = el('div', { class: 'sw-dim', onclick: close }, card);
  document.body.append(dim);
}

// kind: 'photo' | 'video' | 'both'
export function savedWhere(kind = 'photo'){
  try { if (localStorage.getItem(OFF)) return; } catch (e) { /* 무시 */ }
  const { inapp, os } = device(), K = kind === 'video' ? 'Video' : kind === 'both' ? 'Both' : 'Photo';
  const key = inapp ? 'inapp' : os;
  const steps = t(`ui.savedWhere.${key}${key === 'ios' ? K : ''}`).split('|');
  const style = el('style', {}, CSS); document.head.append(style);
  const off = el('input', { type: 'checkbox' });
  const close = () => { try { if (off.checked) localStorage.setItem(OFF, '1'); } catch (e) { /* 무시 */ } dim.remove(); style.remove(); };
  const card = el('div', { class: 'sw-card', onclick: e => e.stopPropagation() },
    el('b', {}, t(inapp ? 'ui.savedWhere.titleInapp' : 'ui.savedWhere.title')),
    el('ol', {}, ...steps.map(s => el('li', {}, s))),
    el('button', { class: 'btn big primary', style: { width: '100%' }, onclick: close }, t('ui.savedWhere.ok')),
    el('label', {}, off, t('ui.savedWhere.dontShow')));
  const dim = el('div', { class: 'sw-dim', onclick: close }, card);
  document.body.append(dim);
}
