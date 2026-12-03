// S2 카드 + 선물: 편지지는 3D(PS1)로 크게 보이고, 뒤로 소포가 살짝 보인다. 휴대폰을 기울이면 편지지가 은은하게 흔들린다.
// 글자 쓰기·그림 그리기는 편지지 위에 맞춰 얹은 입력 칸(HTML)으로 하고, 끝나면 3D 편지지에 반영된다.
import { PS1_DEFAULT } from '../scene3d/stage.js';
import { el, toast } from '../ui.js';
import { sfx } from '../sound.js';
import { t } from '../strings.js';
import { layout, pixIcon, undoIcon, INFO_SVG } from './_kit.js';
import { parcelObj, giftObj } from '../scene3d/previews.js';
import { makeLetter, CW, CH } from '../scene3d/letter.js';
import { CARD_TIPS } from '../data/card-tips.js';
import { giftSection } from './gift-section.js';
import { state, update, PAPER_COLORS, paperColor, DEFAULT_LETTER } from '../state.js';
import { canRecord, hasBlob, startVoice, stopVoice, level as voiceLevel, clearVoice, playVoice, stopPlay as stopVoicePlay } from '../voice.js';
import { device, openOutside, micHelp } from './saved-where.js';
import { draftCode } from '../state.js';

export default {
  id: 'send-2-card', flow: 'send', title: t('ui.card.title01'),
  mount(ctx){
    if (state.joinCollect && state.collect.to && !state.letter.to) update(s2 => { s2.letter.to = s2.collect.to; });   // 함께 모으기 자리에 꽃을 놓는 중: 받는 사람 이름을 미리 채움
    const st = ctx.stage, THREE = st.THREE, lt = state.letter;
    const L = layout(ctx, t('send.card.bubble'));

    // ---- 3D: 편지지 + 뒤의 소포 ----
    const group = new THREE.Group(), letter = makeLetter({ hint: t('send.card.textPh'), res: 2 });   // res 2: 글씨가 또렷하도록 편지지 그림을 두 배 해상도로
    const parcel = parcelObj(0.075); parcel.position.set(0.085, -0.1, -0.08); parcel.rotation.set(0.5, -0.5, 0.25);
    letter.group.position.y = -CH / 2;   // 펼친 편지는 [-CH/2, 3CH/2] 구간이라 가운데(0)에 오도록 내림
    const sheetG = new THREE.Group(); sheetG.add(letter.group); group.add(parcel, sheetG);
    st.setPS1({ height: 820 });   // 편지 글씨가 잘 보이게 이 화면만 PS1 효과(해상도 낮춤)를 줄임
    const LETTER_OPTS = { fitable: true, camera: [0, 0.013, 0.34], target: [0, 0.013, 0], minDistance: 0.1, controls: false, sway: false, y: 0.0  };
    st.show(group, LETTER_OPTS);
    // 선물 종류를 누르면 그 선물 3D 가 편지지·소포 '위'(앞쪽)에 떠서 자동으로 돈다. 편지지와 소포는 그대로 뒤에 보인다. 없어요를 고르면 사라진다.
    const giftSlot = new THREE.Group(); giftSlot.position.set(0.0, -0.05, 0.07); group.add(giftSlot);
    const GIFT_BOOST = { coffee: 1.3, iced: 1.3, chicken: 1.3, icecream: 1.3 };   // 키가 작아 보이는 선물은 조금 더 크게
    const showGift = id => {
      giftSlot.clear();
      const o = giftObj(id); o.scale.setScalar(0.13 * (GIFT_BOOST[id] || 1)); giftSlot.add(o);   // giftObj 는 키 약 0.34 → 편지지(폭 0.11) 위에 올릴 크기로
      giftOn = true; giftSlot.visible = !(ta && !ta.hidden) && !(pen && !pen.hidden); /* 글쓰기·그림 중에는 숨김 */
    };
    let giftOn = false;
    const hideGift = () => { giftOn = false; giftSlot.clear(); giftSlot.visible = false; };
    giftSlot.visible = false;
    // 선물은 앞으로 기울어 윗면이 보이고, 위아래로 천천히 출렁이며 좌우로 살짝 흔들린다. 드래그하면 일부 범위(좌우 ±60°, 위아래 ±23°)만 돌려 볼 수 있다.
    // 기울기 센서/포인터 값(tx, ty: 라이브 모드)에도 조금 반응한다.
    let gYaw = 0, gPitch = 0, tYaw = 0, tPitch = 0;
    const offGift = st.onFrame((dt, tm) => {
      const k = Math.min(1, dt * 8); gYaw += (tYaw - gYaw) * k; gPitch += (tPitch - gPitch) * k;
      giftSlot.rotation.x = 0.5 + Math.sin(tm * 1.3) * 0.14 + gPitch + ty * 0.12;
      giftSlot.rotation.y = Math.sin(tm * 0.7) * 0.35 + gYaw + tx * 0.25;
      giftSlot.position.y = -0.05 + Math.sin(tm * 1.6) * 0.004;
    });
    let img = null;
    let penMode = false;   // 펜 모드에서는 3D 편지지에 그림을 빼고(겹쳐 보이는 옛 그림 방지) 위에 얹은 그리기 칸만 보임
    const refresh = () => letter.setPaper({ text: lt.text || DEFAULT_LETTER, paper: paperColor(), drawing: penMode ? null : img, hint: '', to: (lt.to || '').trim() });   // To 칸에 이름을 적으면 편지 위에 'TO 이름'
    if (lt.drawing){ img = new Image(); img.onload = refresh; img.src = lt.drawing; }
    refresh();

    // ---- 편지지 위치(화면 좌표): 입력 칸을 3D 종이에 맞춰 얹기 ----
    const over = el('div', { style: { position: 'fixed', zIndex: 2, pointerEvents: 'none' } });
    ctx.root.append(over);
    const place = () => {
      const cam = st.camera, W = st.renderer.domElement.clientWidth, H = st.renderer.domElement.clientHeight, v = new THREE.Vector3();
      const pt = (x, y) => { v.set(x, y, 0.0008).applyMatrix4(sheetG.matrixWorld).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
      sheetG.updateMatrixWorld(true);
      const [x0, y0] = pt(-CW / 2, CH), [x1, y1] = pt(CW / 2, -CH);
      const box = st.renderer.domElement.getBoundingClientRect();
      Object.assign(over.style, { left: box.left + x0 + 'px', top: box.top + y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' });
      over.dataset.k = (x1 - x0) / 512;   // 3D 종이 한 칸(512px 기준)이 화면에서 몇 px인지
    };
    const off = st.onFrame(place);
    new ResizeObserver(place).observe(st.renderer.domElement);

    // ---- 입력 칸(글자) / 펜(그림) ----
    const ta = el('textarea', { autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'data-lpignore': 'true', 'data-form-type': 'other', name: 'x-' + Math.random().toString(36).slice(2), maxlength: 300, placeholder: t('send.card.textPh'), style: { position: 'absolute', inset: 0, width: '100%', height: '100%', resize: 'none', border: 0, outline: 'none', padding: '9% 10%', background: 'var(--paper)', color: '#4a3a30', fontFamily: 'var(--font-letter)', lineHeight: 1.8, pointerEvents: 'auto' }, hidden: true,
      oninput: e => { update(s => { s.letter.text = e.target.value; }); count.textContent = t('send.card.limit', { n: e.target.value.length }); refresh(); syncUndo(); } });
    ta.value = lt.text;
    const pen = el('canvas', { width: 512, height: 708, hidden: true, style: { position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'auto', touchAction: 'none' } });
    const cx = pen.getContext('2d'); cx.lineWidth = 7; cx.lineCap = 'round'; cx.strokeStyle = '#4a3a30';
    if (img) cx.drawImage(img, 0, 0, 512, 708);
    let down = false;
    const pos = e => { const r = pen.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * pen.width, (e.clientY - r.top) / r.height * pen.height]; };
    pen.addEventListener('pointerdown', e => { hist.push({ text: lt.text, drawing: lt.drawing }); syncUndo(); down = true; pen.setPointerCapture(e.pointerId); cx.beginPath(); cx.moveTo(...pos(e)); });
    pen.addEventListener('pointermove', e => { if (down){ cx.lineTo(...pos(e)); cx.stroke(); } });
    pen.addEventListener('pointerup', () => { down = false; const url = pen.toDataURL(); update(s => { s.letter.drawing = url; }); img = new Image(); img.onload = refresh; img.src = url; });
    const chipsBox = el('div', { class: 'paper-chips' });
    over.append(ta, pen, chipsBox);
    const clearBtn = el('button', { class: 'btn', hidden: true, style: { position: 'absolute', right: '4%', top: '3%', pointerEvents: 'auto', padding: '3px 8px' }, onclick: () => { hist.push({ text: lt.text, drawing: lt.drawing }); syncUndo(); cx.clearRect(0, 0, 512, 708); img = null; update(s => { s.letter.drawing = null; }); } }, t('ui.card.txt01'));
    over.append(clearBtn);
    // ---- 되돌리기: 글쓰기는 한 번 쓴 것(몇 글자든)이 한 묶음, 그림은 한 획씩. 보이스메모는 포함하지 않음
    const hist = []; let textStart = null;
    let idleT = 0;   // 쓰기·그리기를 켠 채 15초 동안 체크(완료)를 안 누르면 체크 버튼이 깜빡여서 알려 준다
    const mode = m => {
      clearTimeout(idleT); if (typeof doneBtn !== 'undefined'){ doneBtn.classList.remove('idle-blink'); if (m) idleT = setTimeout(() => { if (doneBtn.isConnected && !doneBtn.hidden) doneBtn.classList.add('idle-blink'); }, 15000); }
      const wasText = !ta.hidden;
      if (wasText && m !== 'text' && textStart !== null && lt.text !== textStart) hist.push({ text: textStart, drawing: lt.drawing });   // 글쓰기를 마치면 그 한 번을 한 묶음으로
      textStart = m === 'text' ? (wasText ? textStart : lt.text) : null; syncUndo();
      penMode = m === 'pen'; if (typeof giftSlot !== 'undefined') giftSlot.visible = giftOn && !m; /* 글쓰기·그림 옵션을 누르면 선물이 잠깐 사라지고, 끝내고 나오면 다시 떠오른다 */ if (typeof doneBtn !== 'undefined') doneBtn.hidden = !m; ta.hidden = m !== 'text'; pen.hidden = m !== 'pen'; clearBtn.hidden = m !== 'pen'; over.style.pointerEvents = m ? 'auto' : 'none'; L.bubbleEl.style.visibility = m ? 'hidden' : ''; if (m === 'text') ta.focus(); refresh(); };
    const count = el('span', { class: 'count' }, t('send.card.limit', { n: lt.text.length }));
    const off3 = st.onTap(e => { if (state.letterConfirmed) return; if (st.pick(e, [letter.group])) mode(ta.hidden ? 'text' : null); });   // 종이를 누르면 쓰기

    // ---- 도구 줄: 마이크 / T / 펜 / 색 점들 / 확정 ----
    const paintPaper = () => { ctx.root.style.setProperty('--paper', paperColor()); refresh(); };
    const drawDots = () => chipsBox.replaceChildren(...PAPER_COLORS.slice(0, 5).map(c => el('button', { class: lt.paper === c ? 'on' : '', style: { background: c }, 'aria-label': c,
      onclick: () => { update(s => { s.letter.paper = c; }); drawDots(); paintPaper(); } })));
    const tool = (node, label, fn) => el('button', { class: 'btn', 'aria-label': label, onclick: fn }, node);
    // 확정: 선물 질문에 답하기 전에 누르면 질문 쪽으로 자동 스크롤하고 느낌표(!)를 깜빡여 알려 준다
    const bang = el('b', { class: 'bang' }, '!');
    const confirmBtn = el('button', { class: 'btn primary' + (state.gift.answered || state.gift.has ? '' : ' pending'), onclick: () => {   // pending: 선물 유무를 체크하기 전에는 이전처럼 연회색(눌러도 질문으로 안내)
      if (!state.gift.answered && !state.gift.has){ sfx.play('blocked'); askRow.scrollIntoView({ behavior: 'smooth', block: 'center' }); bang.classList.remove('flash'); void bang.offsetWidth; bang.classList.add('flash');
        for (const b of [yes, no]){ b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); b.addEventListener('animationend', () => b.classList.remove('pulse'), { once: true }); }   // 선물 유무 두 버튼이 진회색으로 짧게 깜빡
        return; }
      mode(null); if (!(lt.text || '').trim()) update(s => { s.letter.text = DEFAULT_LETTER; });   // 글을 적지 않고 확정하면 기본 문구가 편지에 들어간다
      state.letterConfirmed = true; ctx.go('send-3-character');
    } }, t('common.confirm'));
    // ---- 보이스메모(src/voice.js 로 실제 녹음, 링크를 만들 때 서버에 올림): 마이크 → 녹음 중(정지 ■ + 시간 + 흐르는 파형) → 재생 ▶ (+ 다시 녹음)
    //   idle: 마이크 / rec: 정지 사각형 / ready: 재생 ▶ / play: 정지 사각형(재생 중)
    if (lt.voice && !hasBlob() && !lt.voiceUrl) update(x => { x.letter.voice = false; x.letter.voiceLen = 0; x.letter.voiceBars = []; });   // 새로고침 등으로 녹음 파일이 사라졌으면 녹음 전으로
    let vstate = lt.voice ? 'ready' : 'idle', vsec = lt.voiceLen || 0, vbars = lt.voiceBars || [], vt0 = 0, vtimer = 0, vraf = 0;
    const duck = down => dispatchEvent(new CustomEvent('bgmduck', { detail: { down } }));   // main.js 가 받아 배경음악 음량을 0.5초 동안 바꿈
    const MAXV = 15, NB = 36, fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`;
    const wave = el('canvas', { width: NB * 6, height: 28, class: 'vwave' }), vtime = el('span', { class: 'vtime' }, '0:00'), recDot = el('i', { class: 'recdot' });
    const reBtn = el('button', { class: 'btn', onclick: () => { stopAll(); stopVoicePlay(); startRec(); } }, t('ui.card.btn01'));
    const delBtn = el('button', { class: 'btn', onclick: () => { sfx.play('undo'); stopAll(); clearVoice(); vstate = 'idle'; duck(false); vbars = []; vsec = 0; update(x => { x.letter.voice = false; x.letter.voiceLen = 0; x.letter.voiceBars = []; x.letter.voiceUrl = null; }); vtime.textContent = '0:00'; paintMic(); } }, t('ui.card.txt02'));   // 녹음을 없애고 처음(마이크) 상태로
    const voiceBar = el('div', { class: 'voicebar', hidden: vstate === 'idle' }, recDot, wave, vtime, reBtn, delBtn);
    const micBtn = el('button', { class: 'btn', 'aria-label': t('send.card.tools.mic'), onclick: () => { sfx.play('tab'); if (vstate === 'idle') startRec(); else if (vstate === 'rec') stopRec(); else if (vstate === 'ready') startPlay(); else stopPlay(); } });
    const paintMic = () => {   // 마이크 / 정지 사각형 / 재생 삼각형(네모 픽셀 느낌의 CSS 모양)
      micBtn.replaceChildren(vstate === 'idle' ? pixIcon('mic') : vstate === 'ready' ? el('i', { class: 'vi play' }) : el('i', { class: 'vi stop' }));
      voiceBar.hidden = vstate === 'idle'; reBtn.hidden = delBtn.hidden = vstate !== 'ready'; recDot.style.visibility = vstate === 'rec' ? 'visible' : 'hidden';
    };
    const drawWave = prog => {   // 가운데 선 기준 위아래로 뻗는 막대. 재생 중에는 지나간 만큼 진하게
      const x = wave.getContext('2d'); x.clearRect(0, 0, wave.width, wave.height);
      const src = vstate === 'rec' ? vbars.slice(-NB) : Array.from({ length: NB }, (_, i) => vbars[Math.floor(i / NB * vbars.length)] ?? 0.15);
      src.forEach((a, i) => { const h = Math.max(2, Math.round(a * 24 / 2) * 2), on = vstate === 'play' ? i / NB <= prog : true; x.fillStyle = on ? '#2b1d22' : 'rgba(43,29,34,.28)'; x.fillRect((vstate === 'rec' ? i + NB - src.length : i) * 6, (28 - h) / 2, 4, h); });
    };
    const stopAll = () => { clearInterval(vtimer); cancelAnimationFrame(vraf); };
    let vbusy = false;
    const startRec = async () => {
      if (vbusy) return; stopAll(); stopVoicePlay();
      const outside = () => openOutside(`${location.origin}/#draft=${draftCode('send-2-card')}`);   // 앱 안 브라우저: 만들던 것을 담아 다른 브라우저로
      if (!canRecord()){ if (device().inapp) outside(); else toast(t('ui.card.micNo')); return; }
      vbusy = true; try { await startVoice(); } catch (e) { vbusy = false; console.warn('마이크', e); if (device().inapp) outside(); else micHelp(e); vstate = lt.voice ? 'ready' : 'idle'; paintMic(); return; } vbusy = false;   // 앱 안 브라우저는 먼저 시도해 보고, 마이크를 못 쓰면 다른 브라우저로 열기 안내
      vstate = 'rec'; vbars = []; vt0 = performance.now(); paintMic(); duck(true);   // 녹음 시작: 배경음악을 0.5초 만에 줄여 없앰
      vtimer = setInterval(() => {   // 시간이 가는 것과 함께 막대(실제 소리 크기)가 오른쪽에서 왼쪽으로 흐른다
        const s = (performance.now() - vt0) / 1000; vbars.push(voiceLevel());
        vtime.textContent = fmt(s); drawWave(); if (s >= MAXV) stopRec();
      }, 90);
    };
    const stopRec = async () => { if (vstate !== 'rec') return; const s = Math.min(MAXV, (performance.now() - vt0) / 1000); stopAll(); vstate = 'ready'; duck(false); await stopVoice(); vsec = Math.max(0.5, s); vtime.textContent = fmt(vsec); update(x => { x.letter.voice = true; x.letter.voiceLen = vsec; x.letter.voiceBars = vbars; x.letter.voiceUrl = null; }); paintMic(); drawWave(1); };   // 새로 녹음하면 예전에 올린 주소는 버림
    const startPlay = () => {
      stopAll(); vstate = 'play'; paintMic(); duck(true);   // 재생: 녹음을 잘 들리게 배경음악을 줄임
      const a = playVoice(hasBlob() ? null : lt.voiceUrl, () => { if (vstate === 'play') stopPlay(); });
      if (!a){ stopPlay(); return; }
      const step = () => { const s = a.currentTime || 0; vtime.textContent = fmt(Math.min(s, vsec)); drawWave(s / vsec); vraf = requestAnimationFrame(step); };
      step();
    };
    const stopPlay = () => { stopAll(); stopVoicePlay(); vstate = 'ready'; duck(false); vtime.textContent = fmt(vsec); paintMic(); drawWave(1); };
    paintMic(); if (vstate === 'ready'){ vtime.textContent = fmt(vsec); drawWave(1); }
    const undoBtn = el('button', { class: 'btn undo-float', 'aria-label': t('common.undo'), disabled: true, onclick: () => doUndo() }); undoBtn.append(undoIcon()); undoBtn.dataset.gap = '-1'; L.float(undoBtn);
    function syncUndo(){ undoBtn.disabled = !hist.length && !(textStart !== null && lt.text !== textStart); }
    function applySnap(s2){
      update(x => { x.letter.text = s2.text; x.letter.drawing = s2.drawing; }); ta.value = s2.text; count.textContent = t('send.card.limit', { n: s2.text.length });
      cx.clearRect(0, 0, 512, 708); img = null;
      if (s2.drawing){ const im = new Image(); im.onload = () => { cx.drawImage(im, 0, 0, 512, 708); img = im; refresh(); }; im.src = s2.drawing; }
      refresh();
    }
    function doUndo(){
      sfx.play('undo');
      if (textStart !== null && lt.text !== textStart) applySnap({ text: textStart, drawing: lt.drawing });   // 지금 쓰는 중이면 이번 글쓰기 전체를 취소
      else { const s2 = hist.pop(); if (s2) applySnap(s2); }
      syncUndo();
    }
    // 체크: 글쓰기·그림 그리기에서 빠져나와 3D 편지지(디더링)로 돌아간다
    const doneBtn = el('button', { class: 'btn primary', hidden: true, 'aria-label': t('ui.card.aria01'), onclick: () => mode(null) }); doneBtn.append(pixIcon('check'));
    const tBtn = tool(pixIcon('t'), t('send.card.tools.text'), () => mode(ta.hidden ? 'text' : null)), penBtn = tool(pixIcon('pen'), t('send.card.tools.pen'), () => mode(pen.hidden ? 'pen' : null));   // 한 번 더 누르면 빠져나옴
    const tools = el('div', { class: 'row wrap' },
      micBtn,
      tBtn,   // 한 번 더 누르면 쓰기에서 빠져나옴
      penBtn,
      doneBtn, el('span', { class: 'spacer' }), count,
      confirmBtn);
    const to = el('input', { autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'data-lpignore': 'true', 'data-form-type': 'other', name: 'x-' + Math.random().toString(36).slice(2), class: 'field', placeholder: t('send.card.toPh'), value: lt.to, oninput: e => { update(s => { s.letter.to = e.target.value; }); refresh(); } });
    const rel = el('div', { class: 'tabs' }, ...['friend', 'love'].map(k => el('button', { class: lt.relation === k ? 'on' : '', onclick: e => { update(s => { s.letter.relation = k; }); [...rel.children].forEach(b => b.classList.toggle('on', b === e.target)); } }, t('send.card.relation.' + k))));
    const giftBox = el('div', { hidden: true, style: { marginTop: '10px', animation: 'fade .35s' } }, giftSection(() => ctx.go('send-3-character'), { onKind: showGift, noConfirm: true }));
    const scrollToGiftCode = () => { const top = giftBox.getBoundingClientRect().top - sheet.getBoundingClientRect().top + sheet.scrollTop - 26; sheet.scrollTo({ top: Math.max(0, top), behavior: 'smooth' }); };   // 26px: 맨 위에 붙은 손잡이 줄
    const sel = on => { yes.classList.toggle('primary', on === true); no.classList.toggle('primary', on === false); };   // 평소엔 둘 다 흰색, 고른 쪽은 검정
    const yes = el('button', { class: 'btn', 'aria-label': t('ui.card.aria02'), onclick: () => { update(s => { s.gift.has = true; s.gift.answered = true; }); confirmBtn.classList.remove('pending'); dockConfirm(); giftBox.hidden = false; sel(true); requestAnimationFrame(() => requestAnimationFrame(scrollToGiftCode)); /* 하단바를 크게 열지 않고, 선물코드 칸이 하단바 맨 위에 걸리도록 자동 스크롤 */ } }, pixIcon('check', 18));
    const no = el('button', { class: 'btn', 'aria-label': t('ui.card.aria03'), onclick: () => { update(s => { s.gift.has = false; s.gift.answered = true; }); confirmBtn.classList.remove('pending'); undockConfirm(); giftBox.hidden = true; sel(false); hideGift(); } }, pixIcon('x', 18));
    sel(state.gift.has ? true : null);
    // 동그라미 i: 눌러서 선물코드·링크 안내(타원 알림)
    const giftInfo = el('button', { class: 'infoicon', 'aria-label': t('ui.card.aria04'), onclick: () => { sfx.play('snapTick'); toast(t('ui.card.toast01'), 3400); } }); giftInfo.innerHTML = INFO_SVG;
    const askRow = el('div', { class: 'row', style: { justifyContent: 'space-between', margin: '10px 0 0' } }, el('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '4px' } }, bang, t('send.card.giftAsk'), giftInfo), el('div', { class: 'row' }, yes, no));
    const toRow = el('div', { class: 'row', style: { marginTop: '8px' } }, el('b', {}, t('send.card.to')), to), relAsk = el('div', { class: 'relask' }, t('ui.card.txt03'));
    // 선물 유무에 답하면 확정 버튼은 맨 아래 큰 버튼으로 옮겨 온다
    const bottomWrap = el('div', { style: { marginTop: '12px' } });
    const undockConfirm = () => { confirmBtn.classList.remove('big'); confirmBtn.style.width = ''; tools.append(confirmBtn); };   // 없어요(X): 기존 자리(위 줄)의 확정 버튼이 눌리게 바뀜
    const dockConfirm = () => { confirmBtn.classList.add('big'); confirmBtn.style.width = '100%'; bottomWrap.append(confirmBtn); };
    const sheet = L.addSheet([tools, voiceBar,
      toRow,
      relAsk,   // 친구·연인 선택 위 문구
      rel,   // 친구·연인 선택은 선물 질문 위로
      askRow,
      giftBox, bottomWrap], { tapCollapse: false, scrollCompact: false });   // 스크롤로 하단바가 커지지 않음(위 화면의 선물이 가려져서)   // 종이를 누르면 글쓰기가 열리므로 3D 탭으로는 패널을 내리지 않음(손잡이 누르기·드래그로만)
    drawDots(); paintPaper();
    if (state.gift.has) dockConfirm();   // 있어요(✓)면 맨 아래 큰 확정 버튼, 없어요(X)면 위 줄 그대로
    if (state.letterConfirmed) confirmBtn.textContent = t('ui.card.txt04');   // 확정 뒤 다시 들어오면 이 이름으로
    // 확정한 뒤 다시 들어왔다면: 선택 옵션은 모두 숨기고 보이스메모 재생/멈춤(녹음이 있을 때)만 남긴다
    if (state.letterConfirmed){
      for (const n of [tBtn, penBtn, doneBtn, count, undoBtn, toRow, relAsk, rel, askRow, giftBox, chipsBox, reBtn, delBtn]) n.style.display = 'none';
      if (vstate === 'idle') micBtn.style.display = 'none';
      if (state.gift.has && state.gift.kind) showGift(state.gift.kind);   // 고른 선물이 화면 하단에 둥둥 떠 있음(출렁이며, 드래그로 조금 돌려 볼 수 있다)
    }
    // 30초마다 말풍선에 TIP(글쓰기·그림 중에는 말풍선이 숨겨져 있으므로 건너뜀)
    let tipOrder = [], tipTimer = setInterval(() => {
      if (state.letterConfirmed || !ta.hidden || !pen.hidden) return;   // 확정한 뒤에는 옵션 TIP 을 띄우지 않음
      if (!tipOrder.length) tipOrder = [...CARD_TIPS].sort(() => Math.random() - 0.5);
      L.bubbleEl.__autoMs = 7000; L.say(tipOrder.pop());
    }, 30000);
    // 편지 밖 배경을 누르면 체크처럼 글쓰기·그림 모드에서 빠져나온다
    const outside = () => { if (!ta.hidden || !pen.hidden) mode(null); };
    st.canvas.addEventListener('pointerdown', outside);
    // 두 손가락 벌리기·마우스 휠로 편지를 확대/축소(돌려보기는 막음: 카메라 거리만 바꿈)
    const pts = new Map(); let pd0 = 0, pz0 = 0;
    const pdist = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };
    const zoomTo = z => { st.camera.position.z = Math.max(0.2, Math.min(0.6, z)); };
    const pdown = e => { pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2){ pd0 = pdist(); pz0 = st.camera.position.z; } };
    const pmove = e => {
      const prev = pts.get(e.pointerId); if (!prev) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2 && pd0) zoomTo(pz0 * pd0 / pdist());
      else if (pts.size === 1 && giftOn && ta.hidden && pen.hidden){   // 한 손가락 드래그: 선물을 일부 범위만 돌려 본다
        tYaw = Math.max(-1.05, Math.min(1.05, tYaw + (e.clientX - prev[0]) * 0.012)); tPitch = Math.max(-0.4, Math.min(0.4, tPitch + (e.clientY - prev[1]) * 0.008));
      }
    };
    const pup = e => { pts.delete(e.pointerId); pd0 = 0; };
    const wheel = e => { e.preventDefault(); zoomTo(st.camera.position.z * (1 + e.deltaY * 0.001)); };
    st.canvas.addEventListener('pointerdown', pdown); st.canvas.addEventListener('pointermove', pmove); st.canvas.addEventListener('pointerup', pup); st.canvas.addEventListener('pointercancel', pup); st.canvas.addEventListener('wheel', wheel, { passive: false });

    // ---- 기울기 센서(없으면 포인터 움직임으로 대신)로 편지지를 은은하게 흔들기 ----
    let tx = 0, ty = 0;
    const tilt = e => { if (e.gamma == null) return; tx = Math.max(-1, Math.min(1, e.gamma / 25)); ty = Math.max(-1, Math.min(1, (e.beta - 45) / 25)); };
    const move = e => { tx = (e.clientX / innerWidth - 0.5) * 1.2; ty = (e.clientY / innerHeight - 0.5) * 1.2; };
    window.addEventListener('deviceorientation', tilt); window.addEventListener('pointermove', move);
    const off2 = st.onFrame((dt, tm) => { sheetG.rotation.y += (tx * 0.22 - sheetG.rotation.y) * 0.1; sheetG.rotation.x += (ty * 0.14 - sheetG.rotation.x) * 0.1; parcel.rotation.z = 0.25 + Math.sin(tm * 0.8) * 0.03; });
    return () => { offGift(); clearInterval(tipTimer); stopAll(); if (vstate === 'rec') stopRec(); stopVoicePlay(); dispatchEvent(new CustomEvent('bgmduck', { detail: { down: false } })); st.canvas.removeEventListener('pointerdown', outside); st.canvas.removeEventListener('pointerdown', pdown); st.canvas.removeEventListener('pointermove', pmove); st.canvas.removeEventListener('pointerup', pup); st.canvas.removeEventListener('pointercancel', pup); st.canvas.removeEventListener('wheel', wheel); st.setPS1({ height: PS1_DEFAULT.height }); off(); off2(); off3(); window.removeEventListener('deviceorientation', tilt); window.removeEventListener('pointermove', move); over.remove(); letter.dispose(); L.dispose(); };
  },
};
