// RG3 단체 감사 스냅: 함께 받은 꽃에 '모두에게 답례'할 때 찍는 사진. 단체 스냅 엔진(public/group-snap, ?host=1)을 띄워 쓰고, 화면은 1:1 감사 스냅과 같은 하단바로 꾸린다.
//  · 받은 사람 포함 4명까지는 네 컷, 5명부터 한 장 단체(엔진이 정함). 처음 열면 라이브를 한 번 재생하고 사진에서 멈춘다(사진을 누르면 다시 재생)
//  · [사진 바꾸기] 1:1 스냅처럼 6장 중에서 골라 네 칸 채우기(단체는 포즈 4개 중 하나) + 다시 찍기 3번
//  · [꾸미기] 배경·용지 색·필터·문구(지금 웹 감사 스냅과 같은 선택지)   · [내보내기] 사진 PNG · 라이브 5초 영상
//  문서: group-snap-v0/handoff-group-snap-v1.md
import * as THREE from 'three';
import { el, toast } from '../ui.js';
import { sfx } from '../sound.js';
import { t } from '../strings.js';
import { layout, chip, ic } from './_kit.js';
import { DEFAULT_LOOK } from '../scene3d/previews.js';
import { createSparkles } from '../scene3d/sparkle.js';
import { state } from '../state.js';
import { together } from './together-kit.js';

// 지금 웹 감사 스냅과 같은 색(public/snap/index.html 의 BGS·FRAMES)
const BGS = [['#bcd3ec'], ['#d8d8de'], ['#f1d0d9'], ['#cfe6d9']];
const FRAMES = [['#1d1c20'], ['#fbfaf7'], ['#f4c6d1'], ['#d3e4f4']];

export default {
  id: 'receive-g-3-snap', flow: 'receive', title: t('ui.groupSnap.title01'),
  mount(ctx){
    const st = ctx.stage, L = layout(ctx, t('ui.groupSnap.bubble'));
    st.show(new THREE.Group(), { target: [0, 0.95, 0], camera: [0, 1.0, 3.0], sway: false, controls: false });
    const sparkle = createSparkles(st, out => { out.set((Math.random() - 0.5) * 2.2, 0.2 + Math.random() * 1.6, 0.5); }, { count: 6, size: [0.05, 0.14] });
    const offSp = st.onFrame((dt, tm) => sparkle.step(tm, true));

    // ---------- 엔진에 넘길 사람·꾸미기 ----------
    const recv = { role: 'recv', nick: state.character.nickname || t('ui.groupSnap.me'), spec: state.character.look || DEFAULT_LOOK() };
    const parts = together.people.filter(p => p.spec).map(p => ({ role: 'part', nick: p.name, spec: p.spec, bq: p.ex }));
    const look = { bg: BGS[0][0], frame: FRAMES[1][0], filter: 0, text: t('ui.groupSnap.defaultText') };
    try { sessionStorage.setItem('besisi.groupSnap', JSON.stringify({ people: parts.length ? [recv, ...parts] : [], count: parts.length ? 0 : Math.max(2, Math.min(40, (state.replyGroupN || 3))), look })); } catch (e) { /* 시험용 기본값 */ }

    const frame = el('iframe', { src: '/public/group-snap/index.html?host=1', title: 'group snap', style: { border: 0, background: 'transparent', pointerEvents: 'none', display: 'block' } });
    frame.setAttribute('scrolling', 'no');
    const photo = el('div', { class: 'snap-photo', style: { position: 'relative', boxShadow: '0 10px 22px rgba(60,40,30,.3)' } }, frame);
    const wrap = el('div', {}, photo); ctx.root.append(wrap);
    const S = { w: 600, h: 994, cands: [], need: 4, used: 0, reshootLeft: 3, group: false, ready: false };
    let scale = 0.4;
    const fit = () => {
      const r = ctx.root.getBoundingClientRect(), sh = ctx.root.querySelector('.sheet')?.offsetHeight || 0, top = r.height * 0.06, availH = Math.max(160, r.height - sh - top - 10);
      scale = Math.min(availH / S.h, (r.width - 24) / S.w);
      wrap.style.cssText = `position:absolute;left:0;right:0;top:${Math.round(top)}px;height:${Math.round(availH)}px;display:flex;align-items:center;justify-content:center;z-index:1;pointer-events:none;`;
      photo.style.width = S.w + 'px'; photo.style.height = S.h + 'px'; photo.style.flex = '0 0 auto'; photo.style.pointerEvents = 'auto';
      frame.style.width = S.w + 'px'; frame.style.height = S.h + 'px';
    };
    const off = st.onFrame((dt, tm) => { photo.style.transform = `translateY(${Math.sin(tm * 1.5) * 5}px) scale(${scale}) rotate(${Math.sin(tm * 0.7) * 0.6}deg)`; });
    photo.addEventListener('click', () => cmd('replay'));   // 사진을 누르면 라이브 다시

    // ---------- 엔진과 주고받기 ----------
    const cmd = (name, o = {}) => frame.contentWindow && frame.contentWindow.postMessage({ type: 'gsCmd', name, ...o }, '*');
    let reqId = 0; const waits = new Map();
    const ask = (name, extra = {}) => new Promise(res => { const id = ++reqId; waits.set(id, res); cmd(name, { id, ...extra }); });
    const onMsg = e => {
      const m = e.data; if (!m) return;
      if (m.type === 'gsState'){ const sz = m.w !== S.w || m.h !== S.h; Object.assign(S, m, { ready: true }); if (sz) fit(); if (document.activeElement !== msgIn) draw(); }
      else if ((m.type === 'gsStill' || m.type === 'gsVideo') && waits.has(m.id)){ waits.get(m.id)(m); waits.delete(m.id); }
    };
    addEventListener('message', onMsg);

    // ---------- 하단바 ----------
    let tab = 'pick', busy = '';
    const opts = el('div', { class: 'charopts' });
    const msgIn = el('input', { class: 'field', maxlength: 20, placeholder: t('ui.snap.ph01'), style: { width: '100%' }, value: look.text });
    msgIn.addEventListener('input', () => cmd('look', { k: 'text', v: msgIn.value }));
    const saveBlob = (blob, name) => { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 8000); };
    const savePng = async () => { if (busy) return; busy = 'png'; draw(); try { const r = await ask('still'); const b = await (await fetch(r.url)).blob(); saveBlob(b, t('ui.groupSnap.fileName') + '.png'); toast(t('ui.groupSnap.savedPng')); } catch (e){ toast(t('ui.snap.toast05')); } busy = ''; draw(); };
    const saveVideo = async () => { if (busy) return; if (!window.MediaRecorder){ toast(t('ui.snap.toast01')); return; } busy = 'video'; draw();
      try { const r = await ask('record', { sec: 5 }); if (r.error || !r.blob) throw new Error(r.error); saveBlob(r.blob, `${t('ui.groupSnap.fileName')}.${r.mime.includes('mp4') ? 'mp4' : 'webm'}`); toast(t('ui.snap.toast03')); } catch (e){ toast(t('ui.snap.toast05')); }
      busy = ''; draw(); };
    function draw(){
      const tabs = el('div', { class: 'seg tabs' }, ...[['pick', t('ui.snap.txt08')], ['deco', t('ui.snap.txt09')], ['export', t('ui.snap.txt10')]].map(([k, n]) =>
        el('button', { class: tab === k ? 'on' : '', onclick: () => { if (tab === k) return; tab = k; draw(); L.resetCompact(); } }, n)));
      const kids = [tabs];
      if (!S.ready){ kids.push(el('p', { class: 'note' }, t('ui.snap.note01'))); opts.replaceChildren(...kids); return; }
      if (tab === 'pick'){
        kids.push(el('p', { class: 'note', style: { margin: '0 0 8px' } }, S.group ? t('ui.groupSnap.pickGroup') : t('ui.groupSnap.pickFour', { p0: S.used, p1: S.need })));
        kids.push(el('div', { class: 'snap-tiles', style: { gridTemplateColumns: S.group ? 'repeat(4, minmax(0, 1fr))' : 'repeat(6, minmax(0, 1fr))' } }, ...S.cands.map((c, i) => el('button', { class: 'snap-tile' + (c.on ? ' on' : ''), style: { aspectRatio: S.group ? '4 / 3' : '2 / 3' }, title: c.label, onclick: () => cmd('pick', { i }) },
          c.url ? el('img', { src: c.url, alt: c.label }) : null, c.badge ? el('b', {}, c.badge) : null))));
        kids.push(el('div', { class: 'row', style: { marginTop: '10px' } }, ...[
          el('button', { class: 'btn', style: { flex: 1 }, onclick: () => cmd('replay') }, ...ic('play', t('ui.groupSnap.live'))),
          S.group ? null : el('button', { class: 'btn', style: { flex: 1 }, disabled: S.reshootLeft <= 0, onclick: () => cmd('reshoot') }, t('ui.snap.btn02', { p0: S.reshootLeft }))].filter(Boolean)));   // 단체는 포즈 4개가 전부라 다시 찍기 없음
      } else if (tab === 'deco'){
        const sec = (label, node) => { kids.push(el('div', { class: 'lbl', style: { margin: '10px 0 4px' } }, label)); kids.push(node); };
        const cur = S.look || look;
        sec(t('ui.snap.txt18'), msgIn);
        sec(t('ui.snap.txt19'), el('div', { class: 'swrow' }, ...BGS.map(([c]) => el('button', { class: 'sw' + (cur.bg === c ? ' on' : ''), style: { background: c }, 'aria-label': c, onclick: () => cmd('look', { k: 'bg', v: c }) }))));
        sec(t('ui.snap.txt22'), el('div', { class: 'swrow' }, ...FRAMES.map(([c]) => el('button', { class: 'sw' + (cur.frame === c ? ' on' : ''), style: { background: c }, 'aria-label': c, onclick: () => cmd('look', { k: 'frame', v: c }) }))));
        sec(t('ui.snap.txt20'), el('div', { class: 'chips' }, ...t('ui.groupSnap.filters').split(',').map((n, i) => chip(n, { cls: cur.filter === i ? 'sel' : '', onclick: () => cmd('look', { k: 'filter', v: i }) }))));
      } else {
        kids.push(el('p', { class: 'note', style: { margin: '0 0 8px' } }, t('ui.groupSnap.exportNote')));
        kids.push(el('button', { class: 'btn big primary', style: { width: '100%' }, disabled: !!busy, onclick: savePng }, busy === 'png' ? t('ui.snap.btn03') : t('ui.groupSnap.savePng')));
        kids.push(el('button', { class: 'btn big', style: { width: '100%', marginTop: '8px' }, disabled: !!busy, onclick: saveVideo }, busy === 'video' ? t('ui.snap.btn03') : t('ui.groupSnap.saveVideo')));
      }
      opts.replaceChildren(...kids);
    }
    const sheet = L.addSheet([opts]);
    draw();
    const ro = new ResizeObserver(fit); ro.observe(sheet); fit();
    return () => { removeEventListener('message', onMsg); off(); offSp(); sparkle.dispose(); ro.disconnect(); wrap.remove(); L.dispose(); };
  },
};
