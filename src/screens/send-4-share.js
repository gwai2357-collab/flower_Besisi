// S4 보내기: 카톡 공유 썸네일 시안(A 빼꼼 / B 얼굴 가까이 / C 다발만)을 ◁ ▷ 로 넘겨 보고, 링크 복사 / 공유하기 / QR / 의견 보내기.
// 서프라이즈를 위해 꽃 전체는 보이지 않게 한다. 썸네일 밑에 시안 이름과 '픽셀화 끔/켬'이 있다(끔 = 다른 화면과 같은 PS1 느낌, 켬 = 시안의 큰 픽셀로 뭉개기).
import { sfx } from '../sound.js';
import { copyLater } from '../ui.js';
import { el, copyText, toast, sparkles } from '../ui.js';
import { t } from '../strings.js';
import { layout, pixIcon, ic } from './_kit.js';
import { DEFAULT_LOOK, loadCharacterExamples, loadFlowerExamples } from '../scene3d/previews.js';
import { drawQr } from '../qrstyle.js';
import { createThumb } from '../scene3d/thumb.js';
import { THUMB_TEMPLATES } from '../data/thumb-templates.js';
import { SHARE_TIPS } from '../data/share-tips.js';
import { state, encodeGift } from '../state.js';
import { serverOn, saveGift } from '../server/api.js';
import { update } from '../state.js';
import { savedWhere } from './saved-where.js';   // 저장 위치 안내
import { hasBlob, uploadVoice } from '../voice.js';

export default {
  id: 'send-4-share', flow: 'send', title: t('ui.share.title01'),
  mount(ctx){
    const L = layout(ctx, state.collectShare ? t('ui.collectShare.bubble', { 이름: state.collect.to || t('ui.collectLive.someone') }) : state.replyGroup ? t('ui.togetherReply.shareBubble', { n: state.replyGroupN }) : t('send.share.bubble'));
    // 함께 모으기를 마감하고 보낼 때는 썸네일 시안이 두 가지: A안 얼굴 빼꼼(얼굴들이 화면 가득) / B안 꽃다발만(배경색 위에 다발들). 픽셀화 켬/끔은 그대로
    const variants = state.collectShare ? [{ ...THUMB_TEMPLATES[0], id: 'groupA', name: t('ui.collectShare.thumbA'), group: 'faces' }, { ...THUMB_TEMPLATES[0], id: 'groupB', name: t('ui.collectShare.thumbB'), group: 'bouquets' }] : THUMB_TEMPLATES;
    // 썸네일 시안은 꽃다발의 숫자(꽃들의 시드)로 정해진다: 새 난수를 뽑지 않으므로 같은 꽃다발은 늘 같은 시안으로 나온다. 사용자가 화살표로 바꾸면(auto 해제) 그 선택을 따른다.
    const bqNum = (state.items || []).reduce((a, i) => (Math.imul(a, 31) + (i.seed | 0)) >>> 0, 17);
    const autoId = variants[bqNum % variants.length].id;
    if (!state.thumb) state.thumb = { template: autoId, dither: false, auto: true };   // dither = 픽셀화 켬. 기본은 꺼짐
    else if (state.thumb.auto && !state.thumbConfirmed) state.thumb.template = autoId;
    let v = Math.max(0, variants.findIndex(x => x.id === state.thumb.template));
    // 말풍선(TIP 등)이 나타나고 사라져도 썸네일이 움직이지 않게: 말풍선 줄을 흐름 밖(위쪽 겹침)으로 뺀다
    ctx.root.style.position = 'relative'; Object.assign(L.top.style, { position: 'absolute', left: 0, right: 0, top: 0, pointerEvents: 'none', zIndex: 4 }); L.bubbleEl.style.pointerEvents = 'auto';
    const label = el('div', { class: 'hint', style: { textAlign: 'center', marginTop: '10px' } });
    // 썸네일: 검은 테두리 없이 중간 농도의 그림자
    const frame = el('div', { class: 'frame', style: { aspectRatio: '1200 / 630', overflow: 'hidden', boxShadow: 'none', border: 0, borderRadius: 0 } });
    const thumb = createThumb(); frame.append(thumb.canvas);
    if (!state.collectShare) thumb.setData({ spec: state.character.look || DEFAULT_LOOK(), items: state.items, wrap: state.wrap, deco: state.deco });   // 함께 모으기는 모인 사람들을 불러온 뒤에 그린다(그 전에 기본 고양이가 잠깐 보이던 것)
    // 함께 모으기를 마감하고 보낼 때: 썸네일은 여러 캐릭터가 꽃다발을 들고 모인 모습(참여자는 서버 전까지 시험용 예시). 다 불러오면 다시 그림
    if (state.collectShare) Promise.all([loadCharacterExamples().catch(() => []), loadFlowerExamples()]).then(([cs, fs]) => {
      const n = Math.max(3, Math.min(6, (state.collect.max || 5))), sh = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]), c2 = sh(cs), f2 = sh(fs);
      const group = Array.from({ length: n }, (_, i) => ({ spec: i === 0 && state.character.look ? state.character.look : (c2[i % Math.max(1, c2.length)] || {}).spec || DEFAULT_LOOK(), ex: f2[i % f2.length] }));
      thumb.setData({ group }); draw();
    }).catch(e => console.warn('함께 모으기 썸네일: 예시 불러오기 실패', e));
    ctx.stage.show(null, { controls: false });   // 무대는 비워 두고 썸네일은 이미지로
    let prepTimer = 0, prepFn = null;   // 짧은 링크 미리 만들기(아래 prepare): 썸네일이 바뀌면 잠시 뒤 다시
    const draw = () => { try { thumb.render(variants[v], state.thumb.dither); } catch (e){ console.error(e); toast(t('ui.share.toast01') + (e && e.message || e)); } clearTimeout(prepTimer); prepTimer = setTimeout(() => prepFn && prepFn(), 1500); };
    const show = n => {
      v = (n + variants.length) % variants.length; const o = variants[v]; state.thumb.template = o.id;
      draw(); label.textContent = `${t('send.share.thumb')} · ${o.name} (${v + 1}/${variants.length})`;
    };
    // 앱 안 브라우저(카톡·인스타)에서 click 이 빠지는 경우를 대비해 pointerup 에서도 넘긴다(0.35초 안의 중복은 무시)
    let lastGo = 0; const go = d => { const n = performance.now(); if (n - lastGo < 350) return; lastGo = n; state.thumb.auto = false; show(v + d); };
    // 좌우 화살표: 뒤로 버튼의 삼각형을 키워 재사용한 흰색 삼각형(그림자). 가운데 빈 자리(.spacer)는 터치를 3D 로 넘기려고 pointer-events:none 이라 버튼에 auto 를 준다
    const TRI = ['.......1', '......11', '.....111', '....1111', '...11111', '..111111', '...11111', '....1111', '.....111', '......11', '.......1'];   // 왼쪽을 가리키는 네모 픽셀 삼각형(오른쪽은 좌우를 뒤집어 씀)
    const arrow = d => { const b = el('button', { class: 'tri', 'aria-label': d < 0 ? 'prev' : 'next', style: { pointerEvents: 'auto', position: 'relative', zIndex: 5, touchAction: 'manipulation' }, onclick: () => go(d), onpointerup: () => go(d) });
      b.innerHTML = `<svg viewBox="0 0 8 11" width="24" height="33" shape-rendering="crispEdges" fill="#fff" aria-hidden="true" style="${d > 0 ? 'transform:scaleX(-1)' : ''}"><path d="${TRI.map((r, y) => [...r].map((v, x) => v === '1' ? `M${x} ${y}h1v1h-1z` : '').join('')).join('')}"/></svg>`; return b; };
    // 픽셀화 끔/켬
    const ditherBtns = [[true, t('ui.share.txt01')], [false, t('ui.share.txt02')]].map(([val, txt]) => el('button', { class: 'btn' + (state.thumb.dither === val ? ' primary' : ''), onclick: () => { state.thumb.dither = val; ditherBtns.forEach((b, i) => b.classList.toggle('primary', [true, false][i] === val)); draw(); } }, txt));
    const ditherRow = el('div', { class: 'row', style: { justifyContent: 'flex-end', gap: '10px', marginTop: '6px', pointerEvents: 'auto' } }, el('span', { class: 'hint' }, t('send.share.pixelate')), ...ditherBtns);
    // 시안 확정 버튼은 없다: 링크를 복사·공유·QR 로 만드는 순간의 썸네일 상태 그대로 확정되고, 그 뒤로는 시안 고르기·픽셀화 버튼이 사라진다.
    const arrows = [];
    const lockThumb = () => { state.thumbConfirmed = true; for (const n of [...arrows, ditherRow]) n.style.display = 'none'; };
    const ensureThumb = () => { if (!state.thumbConfirmed) lockThumb(); if (state.reply) state.replySent = true; };   // 답례 링크를 만든 순간부터는 '이미 보냄'   // 지금 보이는 시안·픽셀화 상태 그대로
    const card = el('div', { style: { boxShadow: '0 6px 16px rgba(23,15,18,.3)', borderRadius: '6px', overflow: 'hidden' } }, frame,
      el('div', { class: 'frame-caption', style: { border: 0, borderRadius: 0 } }, el('b', { style: { display: 'block', padding: '8px 10px 0', fontSize: 'calc(14px * var(--fs))' } }, '???')));
    arrows.push(arrow(-1), arrow(1));
    L.spacer.replaceWith(el('div', { class: 'spacer', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '0 var(--gutter)' } },
      arrows[0], el('div', { style: { flex: 1, minWidth: 0 } }, card, label, ditherRow), arrows[1]));
    show(Math.max(0, v)); if (state.thumbConfirmed) lockThumb(); sfx.play('sendDone');   // 짜잔! 보내기 완료
    // 짜잔! 마지막 화면의 임팩트: 썸네일이 톡 튀어나오고 반짝이가 터짐. (말풍선에는 pop 을 주지 않는다: 줄었을 때 다른 화면처럼 우측 상단으로 가게)
    card.classList.add('pop');
    setTimeout(() => sparkles(innerWidth / 2, innerHeight * 0.3), 250); setTimeout(() => sparkles(innerWidth / 2, innerHeight * 0.3, 20), 900);
    // 30초마다 TIP
    let tipOrder = []; const tipTimer = setInterval(() => { if (!tipOrder.length) tipOrder = [...SHARE_TIPS].sort(() => Math.random() - 0.5); L.bubbleEl.__autoMs = 7000; L.say(tipOrder.pop()); }, 30000);
    const longLink = () => state.collectShare ? `${location.origin}/#togetherGift=${state.collect.giftId || 'x'}` : `${location.origin}/#r=${encodeGift()}`;   // 함께 모으기 마감: 함께 받기 링크. 서버가 없을 때의 긴 링크
    // 짧은 링크(/g/<id>): 서버(Supabase)에 선물과 썸네일을 저장하고 받은 id 로. 화면이 열리면 미리 만들어 두어 복사·공유를 바로(아이폰은 기다리면 복사가 막힘).
    //  선물 내용(code)이 바뀌면(썸네일 시안·픽셀화) 새로 만든다. 서버가 없거나 실패하면 긴 링크로 대신
    let voiceUp = null, short = null, pending = null, pendCode = '', linkIn = null;
    const kindOf = () => state.collectShare ? 'collect' : state.replyGroup ? 'group' : state.reply ? 'reply' : 'gift';
    const prepare = () => {
      if (!serverOn || state.collectShare) return null;
      if (state.letter.voice && !state.letter.voiceUrl && hasBlob()){   // 보이스메모: 먼저 서버에 올려 주소를 편지에 담고 나서 링크를 만든다
        if (voiceUp) return voiceUp;
        return (voiceUp = uploadVoice().then(u => { voiceUp = null; if (u) update(s => { s.letter.voiceUrl = u; }); else state.letter.voice = false; return prepare(); }));   // 못 올리면 보이스메모 없이
      }
      const code = encodeGift(); if (short && short.code === code) return Promise.resolve(short.url); if (pending && pendCode === code) return pending;
      pendCode = code;
      const p = pending = new Promise(res => { try { thumb.canvas.toBlob(res, 'image/png'); } catch (e){ res(null); } }).then(b => saveGift(code, kindOf(), b))
        .then(id => { short = { code, url: `${location.origin}/g/${id}` }; if (linkIn) linkIn.value = '…' + short.url.slice(-26); return short.url; })
        .catch(e => { console.warn('짧은 링크 만들기 실패 → 긴 링크', e); return null; })
        .finally(() => { if (pending === p) pending = null; });
      return p;
    };
    prepFn = prepare;
    const link = () => (short && short.code === encodeGift() ? short.url : longLink());
    const linkReady = async () => { const p = prepare(); if (p) await Promise.race([p, new Promise(r => setTimeout(r, state.letter.voice ? 12000 : 4000))]); return link(); };   // 보이스메모를 올리는 중이면 조금 더   // 만들고 있으면 잠깐(최대 4초) 기다림
    let snapBtn = null;   // 답례로 보낸 경우의 '감사 스냅 찍기' 버튼(아래 시트에서 만듦)
    let copying = false;
    const copy = async () => { if (copying) return; copying = true; ensureThumb(); const ok = await copyLater(linkReady()); copying = false;   // 누른 순간 클립보드를 잡아 둠(링크가 다 만들어지면 채워짐)
      if (!ok){ toast(t('send.share.copyFail')); return; } sfx.play('copy'); toast(t('common.copied'));
      if (snapBtn){ snapBtn.classList.remove('nudge'); void snapBtn.offsetWidth; snapBtn.classList.add('nudge'); } };   // 다음 할 일(스냅 찍기)을 깜빡여 알려 줌
    // 링크 종류별 미리보기 문구(서버가 생기면 링크마다 og 제목·설명으로 쓰고, 썸네일은 올려서 og:image 로)
    const pv = () => { const k = state.collectShare ? 'collect' : state.replyGroup ? 'group' : state.reply ? 'reply' : 'gift'; return { title: t('ui.preview.' + k + 'Title'), desc: t('ui.preview.' + k + 'Desc') }; };
    const thumbFile = () => new Promise(res => { try { thumb.canvas.toBlob(b => res(b ? new File([b], 'kkotmangul.png', { type: 'image/png' }) : null), 'image/png'); } catch (e){ res(null); } });
    // 공유: 지원하면 썸네일 그림을 같이 보냄(카톡에는 그림 + 문구·링크로 올라감). 안 되면 링크만, 그것도 안 되면 복사
    const share = async () => { ensureThumb(); if (!navigator.share) return copy(); const p = pv(), url = await linkReady(), text = `${p.title} · ${p.desc}`;
      try { const f = await thumbFile(); if (f && navigator.canShare && navigator.canShare({ files: [f] })){ await navigator.share({ files: [f], title: p.title, text: `${text}\n${url}` }); return; } } catch (e){ if (e && e.name === 'AbortError') return; }
      try { await navigator.share({ title: p.title, text, url }); } catch (e) {} };
    // ---- QR: 기본(장식 없이 QR 만) / 와이파이(가운데 로고) 중에서 고르고, 이미지 저장·전체화면
    let qrPop = null, fullPop = null;
    const closeQr = () => { qrPop?.remove(); qrPop = null; };
    const closeFull = () => { if (fullPop){ fullPop.remove(); fullPop = null; try { const pr = document.fullscreenElement && document.exitFullscreen(); pr && pr.catch && pr.catch(() => {}); } catch (e){ /* 무시 */ } } };
    const openFull = cv => {
      const big = cv.cloneNode(); big.getContext('2d').drawImage(cv, 0, 0);
      big.style.cssText = `display:block;width:min(92vw, calc(92vh * ${cv.width / cv.height}));height:auto`;
      fullPop = el('div', { style: { position: 'fixed', inset: 0, zIndex: 95, background: '#fff', display: 'grid', placeItems: 'center' }, onclick: closeFull }, big);
      document.body.append(fullPop); try { const pr = fullPop.requestFullscreen && fullPop.requestFullscreen(); pr && pr.catch && pr.catch(() => {}); } catch (e){ /* iOS 등은 이 흰 화면만으로 충분 */ }
    };
    const openQr = async () => {
      ensureThumb(); const url = await linkReady();
      let kind = 'wifi', cv = null;
      const holder = el('div', {});
      const save = el('a', { class: 'btn', download: 'kkotmangul-qr.png', onclick: e => { e.stopPropagation(); setTimeout(() => savedWhere('photo'), 400); } }, t('ui.share.btn01'));
      const build = () => {
        try { cv = drawQr(url, { style: kind }); } catch (e){ toast(e.message); closeQr(); return; }
        cv.style.cssText = 'display:block;margin:0 auto;width:min(78vw,320px);height:auto;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.35)';
        holder.replaceChildren(cv); save.href = cv.toDataURL('image/png');
      };
      const full = el('button', { class: 'btn', onclick: e => { e.stopPropagation(); openFull(cv); } }, t('ui.share.btn02'));
      const kinds = [['plain', t('ui.share.btn03')], ['wifi', t('ui.share.btn04')]].map(([k, txt]) => el('button', { class: k === kind ? 'on' : '', onclick: e => { e.stopPropagation(); kind = k; kinds.forEach((b, i) => b.classList.toggle('on', ['plain', 'wifi'][i] === k)); build(); } }, txt));
      qrPop = el('div', { style: { position: 'fixed', inset: 0, zIndex: 85, background: 'rgba(10,6,14,.62)', display: 'grid', placeItems: 'center', textAlign: 'center' }, onclick: closeQr },
        el('div', {}, el('div', { class: 'seg', style: { display: 'inline-flex', marginBottom: '12px', background: '#fff' }, onclick: e => e.stopPropagation() }, ...kinds), holder,
          el('div', { style: { display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '12px' } }, save, full)));
      build(); document.body.append(qrPop); sfx.play('reveal');
    };
    // 답례: 링크를 보내기 전에 감사 스냅을 찍어 같은 링크에 담을 수 있음(꽃만 보내도 됨). 다녀오면 링크가 스냅을 담아 새로 만들어짐
    const goSnap = () => { update(s => { s.snapForReply = true; }); ctx.go(state.replyGroup ? 'receive-g-3-snap' : 'receive-3-1-snap'); };
    const replyBlock = !state.reply ? null : state.replySnap
      ? el('div', { class: 'row', style: { margin: '0 0 10px', justifyContent: 'space-between' } }, el('p', { class: 'note', style: { margin: 0 } }, t('ui.replySnap.attached')), el('button', { class: 'btn', onclick: goSnap }, t('ui.replySnap.retake')))
      : el('div', { style: { margin: '0 0 10px' } }, el('button', { class: 'btn big primary', style: { width: '100%' }, onclick: goSnap }, t(state.replyGroup ? 'ui.replySnap.takeGroup' : 'ui.replySnap.take')), el('p', { class: 'note', style: { margin: '4px 0 0', textAlign: 'center' } }, t('ui.replySnap.flowerOnly')));
    const sheet = L.addSheet([replyBlock, el('p', { class: 'note', style: { textAlign: 'center', marginTop: 0 } }, t('send.share.thumbNote')),
      el('div', { class: 'row', style: { marginTop: '8px' } },
        (linkIn = el('input', { class: 'field', readonly: true, value: '…' + link().slice(-26), style: { flex: 1 } })),
        el('button', { class: 'btn primary', style: { minWidth: '44px' }, 'aria-label': t('send.share.copyLink'), onclick: copy }, pixIcon('copy', 16)),
        el('button', { class: 'iconbtn', 'aria-label': t('send.share.share'), onclick: share }, pixIcon('share', 16))),
      el('div', { class: 'row', style: { justifyContent: 'flex-end', marginTop: '10px' } },
        el('button', { class: 'btn', onclick: () => openQr() }, ...ic('qr', t('send.share.qr')))),
      el('p', { class: 'note', style: { textAlign: 'right' } }, t('send.share.qrSub')),
      state.replyGroup ? el('p', { class: 'note', style: { margin: '8px 0 0' } }, t('ui.togetherReply.note', { n: state.replyGroupN })) : null,
      state.collectShare ? el('p', { class: 'note', style: { margin: '8px 0 0' } }, t('ui.collectShare.note')) : null,
      // 답례로 보낸 경우: 감사 스냅 찍기 / 보관함 가기
      state.reply ? el('div', { class: 'row', style: { marginTop: '8px' } },
        el('button', { class: 'btn big', style: { flex: 1 }, onclick: () => ctx.go('receive-4-box') }, t('receive.thanks.box'))) : null,
      el('div', { class: 'row', style: { justifyContent: 'space-between', marginTop: '8px', flexWrap: 'wrap', rowGap: '2px' } },   // 좁은 화면에서는 두 줄로
        el('button', { class: 'btn ghost', onclick: () => { if (state.collectShare){ history.replaceState(null, '', location.pathname + location.search + '#togetherGift=' + (state.collect.giftId || 'x')); return ctx.go('receive-g-1-together'); } ctx.go('receive-0-arrive', { code: encodeGift() }); } }, ...ic('play', t('ui.share.btn05'))),
        el('button', { class: 'btn ghost', onclick: () => toast(t('common.feedbackSoon')) }, t('common.feedback')))].filter(Boolean), { scrollCompact: false, tapCollapse: false, tapExpand: false });   // 스크롤로 하단바가 커지면 썸네일이 움직이므로 끔. 화면을 눌러도 하단바가 내려가(전체화면) 않음
    sheet.style.height = 'auto'; sheet.style.maxHeight = '64vh';   // 내용만큼 올려서 스크롤하지 않아도 맨 밑까지 보이게
    return () => { clearInterval(tipTimer); closeFull(); closeQr(); thumb.dispose(); L.dispose(); };
  },
};
