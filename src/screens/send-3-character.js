// S3 캐릭터 (스케치: 말풍선 + 다발을 든 캐릭터 + 기본/랜덤/확정 + 옵션 패널). 캐릭터와 옵션은 캐릭터 실험 v0 그대로.
// 닉네임은 여기서 받는다(브라우저에 기억해 다음엔 미리 채움).
// 아래 큰 버튼: 확정하기 전에는 '계속 꾸미기'(얼굴 → 머리·털 → 몸·옷 → 소품 탭을 차례로 넘김), 확정하면 '꽃 보내러 가기'. 맨 끝 '소품' 탭 아래에는 처음부터 '꽃 보내러 가기'가 있다.
import { sfx } from '../sound.js';
import { el, toast } from '../ui.js';
import { t } from '../strings.js';
import { layout, undoIcon, ic } from './_kit.js';
import { charObj, CHAR_CAM, DEFAULT_LOOK } from '../scene3d/previews.js';
import { newSpec, randomSpec, mountCharacterOptions, SIX, NAMES, TAB_NAMES, getCharacterTab, setCharacterTab } from '../scene3d/characters.js';
import { state, update, setNickname } from '../state.js';
import { bubble } from '../scene3d/cloud.js';
import { CHAR_TIPS } from '../data/char-tips.js';
import { openPerks } from './perks.js';   // 회원 혜택 팝업
import { savedWhere } from './saved-where.js';   // 저장 위치 안내

export default {
  id: 'send-3-character', flow: 'send', title: t('ui.character.title01'),
  mount(ctx){
    const L = layout(ctx, t('send.character.bubble'));
    if (!state.character.look) update(s => { s.character.look = DEFAULT_LOOK(); });
    const hold = () => (state.reply && state.replyHeld ? { ...state.replyHeld, scale: 0.85 } : { items: state.items, wrap: state.wrap, deco: state.deco, scale: 0.85, single: state.mode === 'single' });   // 답례: 받은 꽃다발을 들고 있음   // 꽃다발은 크게(캐릭터 실험 v0처럼)
    // 캐릭터는 살짝 아래로 내려 상반신 경계가 선택 바에 조금 가리게. 드래그·핀치줌으로 확대 가능
    // 몸집이 큰 친구(공룡·코끼리 등)는 줄이고(최대 40%), 하반신 경계(몸 맨 아래)가 아래 패널 위쪽 가장자리에 살짝 가리도록 위아래 자리를 맞춘다.
    const THREE = ctx.stage.THREE;
    // 스크롤을 내리면(compact) 패널이 위로 올라와 넓어지고 캐릭터가 조금(20%) 작아진다. 패널이 낮아지는 동안(0.6초) 캐릭터 맨 아래가 패널 윗선 뒤에 있도록 계속 맞춘다.
    let compact = false, compactK = 1, fitUntil = 0, locked = false;
    // 포즈를 취하면(팔·꽃다발이 앞으로·위로 나옴) 실제 차지하는 크기가 커지므로, 포즈를 적용한 상태로 재서 큰 친구는 더 줄인다(최대 40%).
    const sizeScale = obj => { obj.scale.setScalar(1); if (obj.userData.charAnim) obj.userData.charAnim(1.3); obj.updateMatrixWorld(true); const s = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()), m = Math.max(s.y, s.x); return 1 - 0.4 * Math.max(0, Math.min(1, (m - 1.1) / 0.6)); };
    const fitBottom = (obj, wantY) => {
      if (typeof sheetEl === 'undefined' || !obj.parent) return;
      const r = ctx.stage.canvas.getBoundingClientRect(), cam = ctx.stage.camera, sheetTop = sheetEl.getBoundingClientRect().top;
      if (wantY == null) wantY = sheetTop + 24 + ((state.character.look || {}).k === 'snow' ? 56 : 0);   // 눈사람: 머리가 말풍선에 가리지 않게 조금 더 아래로
      obj.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(obj), b = new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.min.y, (bb.min.z + bb.max.z) / 2);
      const py = v => r.top + (1 - v.clone().project(cam).y) / 2 * r.height, y0 = py(b), perUnit = (py(b.clone().add(new THREE.Vector3(0, -0.1, 0))) - y0) / 0.1;
      if (!isFinite(perUnit) || perUnit <= 0) return;
      obj.position.y -= (wantY - y0) / perUnit;   // 맨 아래가 패널 윗선에서 24px 아래(= 살짝 가려짐)에 오도록
    };
    const show = (obj, keep) => {
      const k = sizeScale(obj); obj.userData.baseScale = k; obj.scale.setScalar(k * compactK);
      ctx.stage.show(obj, { target: [0, 0.55, 0], camera: [0, 0.68, 1.95], keepCamera: keep, minDistance: 0.8 });
      fitBottom(obj); requestAnimationFrame(() => requestAnimationFrame(() => fitBottom(obj)));   // 패널 높이가 정해진 뒤 한 번 더
    };
    const opts = el('div', { class: 'charopts' }), kinds = el('div', { class: 'seg wrap', style: { marginBottom: '8px' } });
    // 슬라이더를 끌 때마다 캐릭터를 통째로 다시 만들면 느리다 → 막대는 그대로 움직이게 두고, 캐릭터 다시 만들기는 70ms 에 한 번(마지막 값으로)만. 결과 모양은 같음.
    { let last = 0, pend = null, tm = 0;
      opts.addEventListener('input', e => {
        const r = e.target; if (!r || r.type !== 'range' || e.__thr) return;
        e.stopImmediatePropagation(); pend = r;
        if (!tm) tm = setTimeout(() => { tm = 0; last = performance.now(); const ev = new Event('input', { bubbles: true }); ev.__thr = true; pend.dispatchEvent(ev); }, Math.max(0, 70 - (performance.now() - last)));
      }, true); }
    const mount = () => {
      const spec = state.character.look;
      mountCharacterOptions(opts, spec, obj => { if (!locked) update(s => { s.character.confirmed = false; }); show(obj, true); syncBtns(); }, { make: () => charObj(state.character.look, hold()), current: ctx.stage.content, onTab: () => syncBtns() });
      kinds.replaceChildren(...SIX.map(k => el('button', { class: spec.k === k ? 'on' : '', onclick: () => { snap(); update(s => { s.character.look = newSpec(k); s.character.confirmed = false; }); change(); } }, NAMES[k])));
    };
    const change = () => { show(charObj(state.character.look, hold()), true); mount(); syncBtns(); syncNick(); };
    // 닉네임 기본값: '익명의 ○○'(○○ = 캐릭터 종 이름). 직접 고치지 않았으면 종을 바꿀 때 같이 바뀐다.
    let nickAuto = !state.character.nickname || state.character.nickname.startsWith(t('ui.character.txt01'));
    const autoNick = () => t('ui.character.txt01') + NAMES[state.character.look.k];
    const syncNick = () => { if (nickAuto && !locked){ nick.value = autoNick(); setNickname(nick.value); } paintNick(); };
    // 기본 닉네임(직접 입력 전)은 회색 + 글자 끝에서 깜박이는 커서 막대
    const caret = el('span', { class: 'nick-caret', 'aria-hidden': 'true' });
    const paintNick = () => {
      nick.classList.toggle('auto', nickAuto); caret.style.display = nickAuto && !locked ? '' : 'none';
      if (!nickAuto) return;
      const cs = getComputedStyle(nick), c2 = (paintNick.cv ||= document.createElement('canvas')).getContext('2d'); c2.font = cs.font;
      caret.style.left = (parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth) + c2.measureText(nick.value).width + 3) + 'px';
    };
    const nick = el('input', { class: 'field', maxlength: 12, placeholder: t('send.character.nicknamePh'), value: nickAuto ? '' : state.character.nickname,
      oninput: e => { nickAuto = !e.target.value; setNickname(e.target.value); paintNick(); }, onfocus: e => { if (nickAuto) e.target.select(); }, onblur: e => { if (!e.target.value){ nickAuto = true; syncNick(); } } });
    const nickWrap = el('div', { class: 'nickwrap' }, nick, caret);
    // 되돌리기: 캐릭터를 바꿀 때마다 이전 모습을 쌓아 둠 (패널 바로 위 왼쪽, 패널과 함께 움직임)
    const hist = [];
    const snap = () => { hist.push(JSON.stringify(state.character.look)); undo.disabled = false; };
    const undo = el('button', { class: 'btn undo-float', 'aria-label': t('common.undo'), disabled: true, onclick: () => { const h = hist.pop(); if (h == null) return; update(s => { s.character.look = JSON.parse(h); s.character.confirmed = false; }); undo.disabled = !hist.length; change(); } }, undoIcon());
    undo.dataset.gap = '-1';   // 책갈피처럼 패널 윗선에 딱 붙임(1px 겹쳐서 틈이 안 보이게)
    L.float(undo);
    // 아래 큰 버튼 둘: nextBtn(소품 탭이 아닐 때만) = 확정 전 '계속 꾸미기' / 확정 후 '꽃 보내러 가기', sendBtn(소품 탭에서만) = 처음부터 '꽃 보내러 가기'
    // 받기의 '감사 스냅 찍기'에서 캐릭터를 꾸미러 왔다면 보내기 화면이 아니라 스냅으로 돌아간다(state.afterChar)
    const goSend = () => { const to = state.afterChar || 'send-4-share'; update(s => { s.character.confirmed = true; s.afterChar = null; }); ctx.go(to); };   // 지금 고른 포즈(state.character.look.pose)가 그대로 최종 포즈로 저장된다
    const bigStyle = { width: '100%', marginTop: '10px' };
    // 패널 안에서 꾸미기 탭 막대가 맨 위에 오도록 스크롤(= 지금 카테고리의 맨 위)
    const toCategoryTop = () => { const top = sheetEl.scrollTop + opts.getBoundingClientRect().top - sheetEl.getBoundingClientRect().top - 6; sheetEl.scrollTo({ top: Math.max(0, top), behavior: 'smooth' }); };
    // 확정: '확정하시겠습니까? 예 아니오' 작은 말풍선이 확정 버튼 위에 뜨고, 예를 누르면 확정 + 소품 탭 맨 밑('꽃 보내러 가기')까지 자동으로 스크롤
    let askEl = null, askRaf = 0;
    const closeAsk = () => { cancelAnimationFrame(askRaf); if (askEl){ askEl.dismiss(); askEl = null; } };
    // 잠금: 포즈(소품 탭의 '포즈' 제목·버튼)와 '꽃 보내러 가기'만 남기고, 종류·랜덤·확정·저장·되돌리기·탭·다른 옵션 버튼을 모두 숨긴다. 보내는 순간의 포즈가 최종 포즈가 된다.
    const lockUI = () => {
      locked = true; nick.disabled = true; paintNick(); opts.classList.add('locked'); sheetEl.classList.add('locked');
      for (const n of [kinds, row, undo]) n.style.display = 'none';
    };
    const doConfirm = () => {
      closeAsk(); update(s => { s.character.confirmed = true; }); toast(t('send.character.confirmed'));
      setCharacterTab(TAB_NAMES[TAB_NAMES.length - 1]);   // 소품
      lockUI();   // 확정하면 포즈 선택 말고는 선택 버튼을 모두 없앤다
      syncBtns(); requestAnimationFrame(() => requestAnimationFrame(() => sheetEl.scrollTo({ top: sheetEl.scrollHeight, behavior: 'smooth' })));
    };
    // anchor: 말풍선이 가리킬 버튼, onYes: '예'를 눌렀을 때 할 일(확정 버튼은 doConfirm, 확정 없이 '꽃 보내러 가기'를 눌렀을 땐 확정 후 이동)
    const askConfirm = (anchor = confirmBtn, onYes = doConfirm) => {
      if (askEl) return;
      const el0 = bubble(`${t('send.character.ask')}<button class="btn" data-a="y">${t('send.character.yes')}</button><button class="btn" data-a="n">${t('send.character.no')}</button>`, { small: true });
      el0.classList.add('mini', 'ask'); el0.style.visibility = 'hidden'; ctx.root.append(el0); askEl = el0;
      el0.addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (!b) return; if (b.dataset.a === 'y'){ closeAsk(); onYes(); } else closeAsk(); });
      const place = first => {   // 확정 버튼 위에 구름, 공 사슬의 끝은 확정 버튼 위
        if (askEl !== el0) return; const r = anchor.getBoundingClientRect(), cx = r.left + r.width / 2, tx = cx, ty = r.top + r.height * 0.25, bx = Math.min(innerWidth - 110, Math.max(110, cx + 40)), by = ty - 62;
        if (first){ el0.snapTo(bx, by, tx, ty, -1); el0.style.visibility = ''; el0.setMini(false); sfx.play('snapTick'); } else el0.setFollow(bx, by, tx, ty, -1);
        askRaf = requestAnimationFrame(() => place(false));
      };
      requestAnimationFrame(() => place(true));
    };
    const nextBtn = el('button', { class: 'btn big primary', style: bigStyle, onclick: () => {
      if (state.character.confirmed || locked) return goSend();
      const i = TAB_NAMES.indexOf(getCharacterTab()); setCharacterTab(TAB_NAMES[Math.min(i + 1, TAB_NAMES.length - 1)]);   // 얼굴 → 머리·털 → 몸·옷 → 소품
      toCategoryTop();   // 다음 카테고리의 맨 위(탭 막대)로
    } }, t('send.character.cont'));
    // 확정하지 않고 소품까지 와서 누르면 먼저 '확정하시겠습니까?'를 묻고, 예면 확정하고 넘어간다(이미 확정했으면 바로 넘어감)
    // 마지막 버튼 이름은 이 다음에 갈 곳에 맞춘다(스냅 찍으러 / 보관함으로 / 답례 꽃 / 꽃 보내러). 아직 확정 전이면 '확정하고 …'
    const lastLabel = conf => { const w = state.afterChar === 'receive-3-1-snap' ? 'Snap' : state.afterChar === 'receive-4-box' ? 'Box' : state.afterChar === 'send-0-2-collect-live' ? 'Place' : state.reply ? 'Reply' : 'Send'; return t('ui.character.' + (conf ? 'go' : 'confirmGo') + w); };
    const sendBtn = el('button', { class: 'btn big primary', style: bigStyle, onclick: () => (state.character.confirmed ? goSend() : askConfirm(sendBtn, goSend)) }, lastLabel(state.character.confirmed));
    const syncBtns = () => {
      sendBtn.textContent = lastLabel(state.character.confirmed);
      const last = getCharacterTab() === TAB_NAMES[TAB_NAMES.length - 1];
      sendBtn.style.display = last ? '' : 'none'; nextBtn.style.display = last ? 'none' : '';
      nextBtn.textContent = state.character.confirmed ? lastLabel(true) : t('send.character.cont');
    };
    const confirmBtn = el('button', { class: 'btn primary', onclick: () => askConfirm(confirmBtn, doConfirm) }, t('send.character.confirm'));
    // '기본' 버튼은 없앰: 랜덤 / 확정 / 저장. 확정하면 아래 큰 버튼이 '꽃 보내러 가기'로 바뀐다
    const row = el('div', { class: 'row', style: { margin: '8px 0' } },
      el('button', { class: 'btn', onclick: () => { sfx.play('shuffle'); snap(); update(s => { s.character.look = randomSpec(); s.character.confirmed = false; }); change(); } }, ...ic('dice', t('send.character.random'))),
      confirmBtn,
      el('span', { class: 'spacer' }),
      el('button', { class: 'btn', 'aria-label': t('send.character.save'), onclick: () => saveImage() }, ...ic('download', t('send.character.save'))));
    // 이미지로 저장: 사진에서는 캐릭터가 아래쪽(몸 맨 아래가 사진 높이의 약 92% 지점)에 오도록 저장하는 순간만 잠깐 내렸다가 되돌린다
    let saving = false;
    const saveImage = async () => {
      const c = ctx.stage.content; if (!c || saving) return; saving = true;
      const y0 = c.position.y, r = ctx.stage.canvas.getBoundingClientRect(), frame = () => new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
      fitUntil = 0; c.position.y = y0; fitBottom(c, r.top + r.height * 0.92); await frame();
      const a = el('a', { href: ctx.stage.canvas.toDataURL('image/png'), download: 'character.png' }); a.click(); setTimeout(() => savedWhere('photo'), 400);
      c.position.y = y0; saving = false;
    };
    // 로그인하고 캐릭터 저장(자리만: 아직 로그인이 없다). 보내기·받기 어느 쪽에서 와도 같은 화면에 나온다
    opts.classList.toggle('nopose', !!state.afterChar);   // 스냅을 찍으러 온 경우(꽃을 들고 있지 않음): 자세 고르는 칸을 없앤다
    const loginSave = el('button', { class: 'btn', style: { width: '100%', marginTop: '8px', display: state.afterChar === 'receive-4-box' ? 'none' : '' },   /* 보관함에서 캐릭터를 바꿀 때는(이미 회원) 로그인 버튼이 필요 없음 */ onclick: () => openPerks({ start: 'char' }) }, ...ic('lock', t('ui.character.btn01')));
    const sheetEl = L.addSheet([
      el('div', { class: 'row' }, el('b', { style: { whiteSpace: 'nowrap' } }, t('send.character.nickname')), nickWrap), row, kinds, opts, sendBtn, nextBtn, loginSave], { tapCollapse: e => !!ctx.stage.pick(e, [ctx.stage.content]), tapExpand: true });   // 캐릭터를 누르면 패널이 내려가고, 내려가 있을 땐 아무 데나 누르면 다시 올라옴
    show(charObj(state.character.look, hold()), false); mount(); syncBtns(); syncNick();
    // 꽃 보내러 갔다 되돌아왔을 때: 포즈까지 포함해 아무것도 바꿀 수 없게(final) 열고 닉네임도 잠근다
    if (state.character.confirmed){ setCharacterTab(TAB_NAMES[TAB_NAMES.length - 1]); lockUI(); opts.classList.add('final'); syncBtns(); requestAnimationFrame(() => requestAnimationFrame(() => sheetEl.scrollTo({ top: sheetEl.scrollHeight }))); }
    // 스크롤로 하단바가 넓어지는 규칙은 공용(_kit.js addSheet). 여기서는 그 결과(compact 클래스)를 따라 캐릭터 크기만 줄인다
    new MutationObserver(() => { compact = sheetEl.classList.contains('compact'); fitUntil = performance.now() + 700; }).observe(sheetEl, { attributes: true, attributeFilter: ['class'] });   // 패널이 내려가거나 올라올 때도 맞춤
    const offFrame = ctx.stage.onFrame(dt => {
      const c = ctx.stage.content; if (!c || c.userData.baseScale == null) return;
      compactK += ((compact ? 0.8 : 1) - compactK) * Math.min(1, dt * 8); c.scale.setScalar(c.userData.baseScale * compactK);
      if (!saving && performance.now() < fitUntil) fitBottom(c);
    });
    // 말풍선 TIP: 처음 말풍선이 접히면 4.5초 뒤 첫 TIP, 그 뒤로는 접힐 때마다 22.5초(7.5초의 3배) 쉬었다가 다음 TIP(7초 펼침). 캐릭터 화면을 누르면 바로 접히고(구름 공통 동작), 아래 패널을 눌러도 영향 없이 시간이 되면 접힌다.
    let tipTimer = 0, tipN = 0, alive = true, firstDone = false;
    const tipOrder = CHAR_TIPS.slice(1).sort(() => Math.random() - 0.5);
    const nextTip = () => { const n = tipN++; return n === 0 ? CHAR_TIPS[0] : tipOrder[(n - 1) % tipOrder.length]; };
    const tipMo = new MutationObserver(() => {
      clearTimeout(tipTimer);
      if (!L.bubbleEl.classList.contains('mini') || opts.classList.contains('final')) return;
      const tryTip = () => { if (!alive || opts.classList.contains('final')) return; if (compact){ tipTimer = setTimeout(tryTip, 1500); return; } L.bubbleEl.__autoMs = 7000; L.say(nextTip()); };   // 하단바가 올라와 있는 동안은 TIP 을 띄우지 않고, 내려오면 띄움
      tipTimer = setTimeout(tryTip, firstDone ? 22500 : 4500); firstDone = true;
    });
    tipMo.observe(L.bubbleEl, { attributes: true, attributeFilter: ['class'] });
    return () => { alive = false; clearTimeout(tipTimer); tipMo.disconnect(); offFrame(); cancelAnimationFrame(askRaf); if (askEl) askEl.remove(); L.dispose(); };
  },
};
