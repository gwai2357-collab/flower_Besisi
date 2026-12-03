// RG3 단체 감사 스냅: 함께 받은 꽃에 '모두에게 답례'할 때 찍는 사진. 단체 스냅 엔진(public/group-snap, ?host=1)을 띄워 쓰고, 화면은 1:1 감사 스냅과 같은 하단바로 꾸린다.
//  · 받은 사람 포함 4명까지는 네 컷, 5명부터 한 장 단체(엔진이 정함). 처음 열면 라이브를 한 번 재생하고 사진에서 멈춘다(사진을 누르면 다시 재생)
//  · [사진 바꾸기] 1:1 스냅처럼 6장 중에서 골라 네 칸 채우기(단체는 포즈 4개 중 하나) + 다시 찍기 3번
//  · [꾸미기] 배경·용지 색·필터·문구(지금 웹 감사 스냅과 같은 선택지)   · [내보내기] 사진 PNG · 라이브 5초 영상
//  문서: group-snap-v0/handoff-group-snap-v1.md
import * as THREE from 'three';
import { el, toast, sparkles } from '../ui.js';
import { sfx } from '../sound.js';
import { t } from '../strings.js';
import { layout, chip, ic } from './_kit.js';
import { DEFAULT_LOOK } from '../scene3d/previews.js';
import { createSparkles } from '../scene3d/sparkle.js';
import { state } from '../state.js';
import { together } from './together-kit.js';
import { keepUi, stillToItem } from './snap-keep.js';
import { update } from '../state.js';
import { savedWhere } from './saved-where.js';   // 저장 위치 안내
const hashStr = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };

// 지금 웹 감사 스냅과 같은 색(public/snap/index.html 의 BGS·FRAMES)
const BGS = [['#bcd3ec'], ['#d8d8de'], ['#f1d0d9'], ['#cfe6d9']];
const FRAMES = [['#1d1c20'], ['#fbfaf7'], ['#f4c6d1'], ['#d3e4f4']];
const FTYPES = ['plain', 'film', 'pola', 'thin'];   // 기본 · 필름 · 폴라로이드 · 얇은 테두리(지금 웹과 같은 네 가지)
// 내보내기 배경(1:1 감사 스냅 내보내기와 같은 6색): 화면 배경이 바뀌고, '배경 포함' 사진에 쓰인다
const BG6 = [['ui.snap.txt02', '#bce1da'], ['ui.snap.txt03', '#ffffff'], ['ui.snap.txt04', '#1d1c20'], ['ui.snap.txt05', '#f1d0d9'], ['ui.snap.txt06', '#bcd3ec'], ['ui.snap.txt07', '#f6ecc0']];

// view = true: 받는 쪽(참여자)이 링크로 받은 단체 감사 스냅을 보는 화면(receive-g-4-snap). 보낸 사람이 고른 컷·꾸미기 그대로, 고르기·꾸미기 없이 저장만
export function mountGroupSnap(ctx, view = false){
    const sv = view ? together.snap : null;   // 보낸 쪽이 마지막으로 정한 컷·꾸미기(서버가 생기면 링크로 받아 옴)
    const st = ctx.stage, L = layout(ctx, view ? t('ui.groupSnapView.bubble', { 이름: state.character.nickname || t('ui.groupSnapView.someone') }) : t('ui.groupSnap.bubble'));
    st.show(new THREE.Group(), { target: [0, 0.95, 0], camera: [0, 1.0, 3.0], sway: false, controls: false });
    const sparkle = createSparkles(st, out => { out.set((Math.random() - 0.5) * 2.6, 0.1 + Math.random() * 1.9, 0.5); }, { count: 10, size: [0.05, 0.16] });
    // 사진 위로도 반짝: 가끔 사진 가장자리 근처에서 작은 반짝이가 톡 터진다(사진이 무대 반짝이를 가려서)
    const popT = setInterval(() => { if (document.hidden) return; const r = photo.getBoundingClientRect(); if (!r.width) return; const ed = Math.random() < 0.5; sparkles(r.left + (ed ? (Math.random() < 0.5 ? 0.04 : 0.96) : Math.random()) * r.width, r.top + (ed ? Math.random() : (Math.random() < 0.5 ? 0.04 : 0.96)) * r.height, 5); }, 1500);
    const offSp = st.onFrame((dt, tm) => sparkle.step(tm, true));

    // ---------- 엔진에 넘길 사람·꾸미기 ----------
    const recv = { role: 'recv', nick: state.character.nickname || t('ui.groupSnap.me'), spec: state.character.look || DEFAULT_LOOK() };
    const parts = (sv && sv.people) ? [] : together.people.filter(p => p.spec).map(p => ({ role: 'part', nick: p.name, spec: p.spec, bq: p.ex }));
    const peopleOut = [recv, ...parts].map(p => ({ role: p.role, nick: p.nick, spec: p.spec }));   // 답례 링크에 담을 사람들(꽃다발 데이터는 빼서 가볍게)
    const keepId = 'g-' + hashStr(JSON.stringify([sv && sv.sel, sv && sv.look, together.people.map(p => p.name)]));   // 같은 사진이면 같은 id(포토월에 두 번 붙지 않게)
    const look = sv && sv.look ? { ...sv.look, mark: false } : { bg: BGS[0][0], frame: FRAMES[1][0], filter: 0, ftype: 'plain', sticker: true, text: '' };   // 문구는 비워 둠(위에 thank you 제목이 있음)
    try { sessionStorage.setItem('besisi.groupSnap', JSON.stringify({ people: sv && sv.people ? sv.people : parts.length ? [recv, ...parts] : [], count: parts.length ? 0 : Math.max(2, Math.min(40, (state.replyGroupN || 3))), look, view: sv ? sv.sel : null })); } catch (e) { /* 시험용 기본값 */ }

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
    // 기울기: 화면 위 커서(손가락) 위치를 따라 사진이 살짝 기울어진다. tilt(x, y)(-1~1)만 바꾸면 되므로, 서버 이식 뒤 라이브 모드(기울기 센서)도 여기에 넣으면 된다
    const tilt = { tx: 0, ty: 0, x: 0, y: 0 }, setTilt = (x, y) => { tilt.tx = Math.max(-1, Math.min(1, x)); tilt.ty = Math.max(-1, Math.min(1, y)); };
    const onPtr = e => { const r = ctx.root.getBoundingClientRect(); setTilt((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / (r.height * 0.7) * 2 - 1); };
    const offPtr = () => setTilt(0, 0);
    ctx.root.addEventListener('pointermove', onPtr); ctx.root.addEventListener('pointerleave', offPtr);
    const onLive = e => setTilt(e.detail.x, e.detail.y); addEventListener('livetilt', onLive);   // 라이브 모드(휴대폰 기울기)
    const off = st.onFrame((dt, tm) => { const k = Math.min(1, dt * 5); tilt.x += (tilt.tx - tilt.x) * k; tilt.y += (tilt.ty - tilt.y) * k;
      photo.style.transform = `translateY(${Math.sin(tm * 1.5) * 5}px) scale(${scale}) perspective(${Math.round(Math.max(S.w, S.h) * 2.2)}px) rotateY(${tilt.x * 10}deg) rotateX(${-tilt.y * 7}deg) rotate(${Math.sin(tm * 0.7) * 0.6}deg)`; });   // 원근은 사진 크기에 맞춰(사진 안에서) → 큰 단체 사진도 제자리에서 살짝만 기울어짐
    photo.addEventListener('click', () => cmd('replay'));   // 사진을 누르면 라이브 다시

    // ---------- 엔진과 주고받기 ----------
    const cmd = (name, o = {}) => frame.contentWindow && frame.contentWindow.postMessage({ type: 'gsCmd', name, ...o }, '*');
    let reqId = 0; const waits = new Map();
    const ask = (name, extra = {}) => new Promise(res => { const id = ++reqId; waits.set(id, res); cmd(name, { id, ...extra }); });
    const onMsg = e => {
      const m = e.data; if (!m) return;
      if (m.type === 'gsState'){ const sz = m.w !== S.w || m.h !== S.h; Object.assign(S, m, { ready: true }); if (!view && m.sel) together.snap = { sel: m.sel, look: m.look, group: m.group };   /* 보내는 쪽: 고른 컷·꾸미기를 기억(받는 쪽 화면·나중에 링크로) */ if (sz) fit(); if (!S.burst){ if (view && ku) setTimeout(() => ku.auto(), 3500);   /* 회원: 라이브가 끝난 뒤 자동으로 포토월에 */ S.burst = true; setTimeout(() => { const r = photo.getBoundingClientRect(); sparkles(r.left + r.width / 2, r.top + r.height * 0.4, 28); }, 300); } if (document.activeElement !== msgIn) draw(); }   // 처음 사진이 나타날 때 한 번 반짝
      else if ((m.type === 'gsStill' || m.type === 'gsVideo') && waits.has(m.id)){ waits.get(m.id)(m); waits.delete(m.id); }
    };
    addEventListener('message', onMsg);

    // ---------- 하단바 ----------
    let tab = 'pick', busy = '';
    const opts = el('div', { class: 'charopts' });
    const msgIn = el('input', { class: 'field', maxlength: 20, placeholder: t('ui.snap.ph01'), style: { width: '100%' }, value: look.text });
    msgIn.addEventListener('input', () => cmd('look', { k: 'text', v: msgIn.value }));
    const saveBlob = (blob, name) => { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 8000); };
    let bgI = 0;
    const setBg = i => { bgI = i; document.documentElement.style.setProperty('--bg', BG6[i][1]); st.refreshBackground(); st.setLogoColor(BG6[i][1] === '#ffffff' ? '#cfcfcf' : '#ffffff'); };
    const loadImg = url => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
    // 배경 포함 사진: 9:16 화면에 고른 배경색을 깔고 사진을 그림자와 함께 가운데에
    const saveFull = async () => { if (busy) return; busy = 'full'; draw();
      try { const r = await ask('still'), im = await loadImg(r.url), W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
        g.fillStyle = BG6[bgI][1]; g.fillRect(0, 0, W, H); let ph = H * 0.74, pw = ph * im.width / im.height; if (pw > W * 0.86){ pw = W * 0.86; ph = pw * im.height / im.width; }
        g.save(); g.shadowColor = 'rgba(30,15,20,.4)'; g.shadowBlur = 36; g.shadowOffsetY = 14; g.imageSmoothingEnabled = false; g.drawImage(im, (W - pw) / 2, (H - ph) / 2, pw, ph); g.restore();
        saveBlob(await new Promise(res => cv.toBlob(res, 'image/png')), t('ui.groupSnap.fileName') + '_full.png'); toast(t('ui.groupSnap.savedPng')); savedWhere('photo');
      } catch (e){ toast(t('ui.snap.toast05')); } busy = ''; draw(); };
    const savePng = async () => { if (busy) return; busy = 'png'; draw(); try { const r = await ask('still'); const b = await (await fetch(r.url)).blob(); saveBlob(b, t('ui.groupSnap.fileName') + '.png'); toast(t('ui.groupSnap.savedPng')); savedWhere('photo'); } catch (e){ toast(t('ui.snap.toast05')); } busy = ''; draw(); };
    const saveVideo = async () => { if (busy) return; if (!window.MediaRecorder){ toast(t('ui.snap.toast01')); return; } busy = 'video'; draw();
      try { const r = await ask('record', { sec: 5 }); if (r.error || !r.blob) throw new Error(r.error); saveBlob(r.blob, `${t('ui.groupSnap.fileName')}.${r.mime.includes('mp4') ? 'mp4' : 'webm'}`); toast(t('ui.snap.toast03')); savedWhere('video'); } catch (e){ toast(t('ui.snap.toast05')); }
      busy = ''; draw(); };
    function draw(){
      if (view) return drawView();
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
        sec(t('ui.snap.txt23'), el('div', { class: 'chips' }, ...[[true, t('ui.snap.txt24')], [false, t('ui.snap.txt25')]].map(([v, n]) => chip(n, { cls: (cur.sticker !== false) === v ? 'sel' : '', onclick: () => cmd('look', { k: 'sticker', v }) }))));   // 스티커: 붙이기 / 없이(지금 웹과 같음)
        sec(t('ui.snap.txt21'), el('div', { class: 'chips' }, ...t('ui.groupSnap.ftypes').split(',').map((n, i) => chip(n, { cls: (cur.ftype || 'plain') === FTYPES[i] ? 'sel' : '', onclick: () => cmd('look', { k: 'ftype', v: FTYPES[i] }) }))));
      } else {
        if (state.snapForReply) kids.push(el('button', { class: 'btn big primary', style: { width: '100%', marginBottom: '10px' }, onclick: () => { if (!together.snap) return; update(s2 => { s2.replySnap = { ...together.snap, people: peopleOut }; s2.snapForReply = false; }); toast(t('ui.replySnap.added')); ctx.go('send-4-share'); } }, t('ui.replySnap.add')));   // 답례 링크에 담기
        kids.push(el('p', { class: 'note', style: { margin: '0 0 8px' } }, t('ui.groupSnap.exportNote')));
        kids.push(el('div', { class: 'swrow', style: { marginBottom: '10px' } }, ...BG6.map(([n, c], i) => el('button', { class: 'sw' + (bgI === i ? ' on' : ''), style: { background: c }, 'aria-label': t('ui.snap.aria01') + t(n), onclick: () => { setBg(i); draw(); } }))));
        kids.push(el('button', { class: 'btn big primary', style: { width: '100%', marginBottom: '8px' }, disabled: !!busy, onclick: saveFull }, busy === 'full' ? t('ui.snap.btn03') : t('ui.groupSnap.saveFull')));
        kids.push(el('button', { class: 'btn big', style: { width: '100%' }, disabled: !!busy, onclick: savePng }, busy === 'png' ? t('ui.snap.btn03') : t('ui.groupSnap.savePng')));
        kids.push(el('button', { class: 'btn big', style: { width: '100%', marginTop: '8px' }, disabled: !!busy, onclick: saveVideo }, busy === 'video' ? t('ui.snap.btn03') : t('ui.groupSnap.saveVideo')));
      }
      opts.replaceChildren(...kids);
    }
    // 받는 쪽: 고르기·꾸미기 없이 내보내기만(사진을 누르면 다시 움직임)
    function drawView(){
      const kids = [];
      if (!S.ready){ kids.push(el('p', { class: 'note' }, t('ui.snap.note01'))); opts.replaceChildren(...kids); return; }
      kids.push(ku.el);   // 포토월에 붙이기(맨 위 진한 버튼, 회원은 자동)
      kids.push(el('p', { class: 'note', style: { margin: '0 0 8px', textAlign: 'center' } }, t('ui.groupSnapView.note')));
      kids.push(el('div', { class: 'swrow', style: { marginBottom: '10px', justifyContent: 'center' } }, ...BG6.map(([n, c], i) => el('button', { class: 'sw' + (bgI === i ? ' on' : ''), style: { background: c }, 'aria-label': t('ui.snap.aria01') + t(n), onclick: () => { setBg(i); draw(); } }))));
      kids.push(el('button', { class: 'btn big', style: { width: '100%', marginBottom: '8px' }, disabled: !!busy, onclick: saveVideo }, busy === 'video' ? t('ui.snap.btn03') : t('ui.groupSnap.saveVideo')));
      kids.push(el('div', { class: 'row', style: { display: 'flex', width: '100%', gap: '8px' } }, el('button', { class: 'btn big', style: { flex: 1, minWidth: 0 }, disabled: !!busy, onclick: savePng }, busy === 'png' ? t('ui.snap.btn03') : t('ui.groupSnap.savePng')),
        el('button', { class: 'btn big', style: { flex: 1, minWidth: 0 }, disabled: !!busy, onclick: saveFull }, busy === 'full' ? t('ui.snap.btn03') : t('ui.groupSnapView.saveFull'))));
      opts.replaceChildren(...kids);
    }
    const ku = view ? keepUi(ctx, async () => { const r = await ask('still'); return r && r.url ? stillToItem(r.url, 'group', keepId) : null; }, keepId) : null;
    const sheet = L.addSheet([opts]);
    draw();
    const ro = new ResizeObserver(fit); ro.observe(sheet); fit();
    return () => { clearInterval(popT); if (bgI) setBg(0); removeEventListener('livetilt', onLive); ctx.root.removeEventListener('pointermove', onPtr); ctx.root.removeEventListener('pointerleave', offPtr); removeEventListener('message', onMsg); off(); offSp(); sparkle.dispose(); ro.disconnect(); wrap.remove(); L.dispose(); };
}

export default {
  id: 'receive-g-3-snap', flow: 'receive', title: t('ui.groupSnap.title01'),
  mount: ctx => mountGroupSnap(ctx, false),
};
