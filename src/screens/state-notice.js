// 상태 화면: 불러오는 중 · 인터넷 끊김 · 링크 만료 · 이미 받은 기기 · 모으기 마감 · 자리 다 참.
//  모두 같은 틀: 가운데 로딩 화면과 같은 '빙글 도는 미니 꽃다발'(public/splash/bouquet.webp) + 픽셀 글씨 한두 줄 + 버튼 1~2개.
//  상황마다 꽃다발 효과만 다르다(멈춤·기울임·흑백과 떨어지는 꽃잎·체크·'마감' 도장·세 다발).
//  지금은 서버가 없어 개발 패널(상태 화면)에서만 연다. 서버가 생기면 링크를 열 때 결과에 따라 ctx.go('state-notice', { kind }) 로.
import * as THREE from 'three';
import { el } from '../ui.js';
import { t } from '../strings.js';
import { layout } from './_kit.js';

export const STATE_KINDS = ['loading', 'offline', 'expired', 'already', 'closed', 'full'];
const CSS = `
.stn{position:absolute;left:0;right:0;top:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;pointer-events:none;z-index:1;color:#fff;text-shadow:0 2px 0 rgba(40,25,30,.25);font:400 calc(16px * var(--fs, 1))/1.35 var(--font);text-align:center;padding:0 24px 34vh}
.stn .sub{font-size:calc(13px * var(--fs, 1));opacity:.85}
.stn .bqs{display:flex;align-items:flex-end;justify-content:center;gap:0;position:relative}
.stn .spb{width:168px;height:168px;background:url(/public/splash/bouquet.webp) 0 0/4032px 168px no-repeat;image-rendering:pixelated;animation:stnspb 2.4s steps(24) infinite;position:relative}
.stn .spb.stop{animation:none}
.stn .spb.small{width:112px;height:112px;background-size:2688px 112px;animation-name:stnspbs}
@keyframes stnspb{to{background-position:-4032px 0}}
@keyframes stnspbs{to{background-position:-2688px 0}}
.stn .tilt{transform:rotate(-14deg) translateY(6px);transform-origin:50% 90%}
.stn .gray{filter:grayscale(1) brightness(1.08) contrast(.9)}
.stn .dots i{display:inline-block;width:8px;height:8px;margin:0 3px;background:#fff;opacity:.35;animation:stndot 1s steps(1) infinite}
.stn .dots i:nth-child(2){animation-delay:.25s}.stn .dots i:nth-child(3){animation-delay:.5s}
@keyframes stndot{0%,49%{opacity:.35}50%,100%{opacity:1}}
.stn .petal{position:absolute;width:6px;height:6px;background:#f3c9d3;box-shadow:2px 2px 0 #d99aab;animation:stnfall 3.2s linear infinite;opacity:0}
@keyframes stnfall{0%{opacity:0;transform:translate(0,0) rotate(0)}10%{opacity:1}100%{opacity:0;transform:translate(var(--dx),150px) rotate(220deg)}}
.stn .badge{position:absolute;right:14px;top:16px;width:36px;height:36px;image-rendering:pixelated;animation:stnpop .5s steps(4) both}
@keyframes stnpop{from{transform:scale(0)}to{transform:scale(1)}}
.stn .stamp{position:absolute;left:50%;top:46%;transform:translate(-50%,-50%) rotate(-14deg);border:3px solid #c8314f;color:#c8314f;background:rgba(255,250,246,.86);padding:2px 12px;font:400 22px/1.2 var(--font);text-shadow:none;letter-spacing:.12em;box-shadow:3px 3px 0 rgba(200,49,79,.25);animation:stnstamp .35s steps(3) both .3s}
@keyframes stnstamp{from{transform:translate(-50%,-50%) rotate(-14deg) scale(1.8);opacity:0}to{transform:translate(-50%,-50%) rotate(-14deg) scale(1);opacity:1}}
`;
// 픽셀 체크 표시(초록 원 위 흰 체크)
const CHECK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9" shape-rendering="crispEdges"><path fill="#3f9b6b" d="M2 0h5v1h1v1h1v5H8v1H7v1H2V8H1V7H0V2h1V1h1z"/><path fill="#fff" d="M6 2h1v1h1v1H7v1H6v1H5v1H4V6H3V5H2V4h1v1h1V4h1V3h1z"/></svg>`;

export default {
  id: 'state-notice', flow: 'state', title: t('ui.state.title01'),
  mount(ctx){
    const kind = STATE_KINDS.includes(ctx.params?.kind) ? ctx.params.kind : 'loading';
    const st = ctx.stage, L = layout(ctx, null);
    st.show(new THREE.Group(), { sway: false, controls: false });
    const style = el('style', {}, CSS); document.head.append(style);
    const at = k => `background-position:-${k * 168}px 0`;   // 멈춘 장면
    let bq;
    if (kind === 'full'){   // 자리 다 참: 세 다발이 나란히(가운데가 조금 크게)
      bq = el('div', { class: 'bqs' }, el('b', { class: 'spb small', style: 'animation-delay:-.8s' }), el('b', { class: 'spb' }), el('b', { class: 'spb small', style: 'animation-delay:-1.6s' }));
    } else {
      const sp = el('b', { class: 'spb' + ({ offline: ' stop tilt', expired: ' stop gray', closed: ' stop' }[kind] || '') });
      if (kind === 'offline') sp.style.cssText = at(3);
      if (kind === 'expired') sp.style.cssText = at(20);
      if (kind === 'closed') sp.style.cssText = at(0);
      bq = el('div', { class: 'bqs' }, sp);
      if (kind === 'expired') for (let i = 0; i < 6; i++){ const p = el('i', { class: 'petal' }); p.style.cssText = `left:${70 + Math.random() * 30}px;top:${40 + Math.random() * 30}px;--dx:${Math.round((Math.random() - 0.5) * 90)}px;animation-delay:${(i * 0.55).toFixed(2)}s`; bq.append(p); }   // 시든 꽃: 꽃잎이 떨어짐
      if (kind === 'already'){ const b = el('i', { class: 'badge' }); b.innerHTML = CHECK; bq.append(b); }
      if (kind === 'closed') bq.append(el('span', { class: 'stamp' }, t('ui.state.stamp')));
    }
    const box = el('div', { class: 'stn' }, bq, el('div', {}, t(`ui.state.${kind}Title`)), kind === 'loading' ? el('div', { class: 'dots' }, el('i'), el('i'), el('i')) : el('div', { class: 'sub' }, t(`ui.state.${kind}Sub`)));
    ctx.root.append(box);
    // 버튼: 상황마다 1~2개(진한 = 주 버튼, 흰색 = 보조)
    const big = (cls, txt, fn) => el('button', { class: 'btn big ' + cls, style: { width: '100%', marginTop: '8px' }, onclick: fn }, txt);
    const toSend = () => ctx.go('send-0-intro');
    const btns = {
      offline: [big('primary', t('ui.state.retry'), () => location.reload())],
      expired: [big('primary', t('ui.state.sendMine'), toSend)],
      already: [big('primary', t('receive.thanks.box'), () => ctx.go('receive-4-box')), big('', t('ui.state.home'), toSend)],
      closed: [big('primary', t('ui.state.sendMine'), toSend)],
      full: [big('primary', t('ui.state.sendMine'), toSend)],
    }[kind];
    if (btns) L.addSheet(btns, { grab: false, tapCollapse: false, tapExpand: false, scrollCompact: false }).style.height = 'auto';
    return () => { box.remove(); style.remove(); L.dispose(); };
  },
};
