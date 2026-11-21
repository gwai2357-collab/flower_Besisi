// S4 보내기: 카톡 공유 썸네일 템플릿(A 빼꼼 / B 얼굴 가까이)을 액자 안에서 ◁ ▷ 로 넘겨 보고, 링크 복사 / 공유하기 / QR / 의견 보내기.
// 서프라이즈를 위해 꽃 전체는 보이지 않게 한다.
import { sfx } from '../sound.js';
import { el, copyText, toast, sparkles } from '../ui.js';
import { t } from '../strings.js';
import { layout } from './_kit.js';
import { DEFAULT_LOOK } from '../scene3d/previews.js';
import { drawQr } from '../qrstyle.js';
import { createThumb } from '../scene3d/thumb.js';
import { THUMB_TEMPLATES } from '../data/thumb-templates.js';
import { state, encodeGift } from '../state.js';

export default {
  id: 'send-4-share', flow: 'send', title: '보내기',
  mount(ctx){
    const L = layout(ctx, t('send.share.bubble'));
    // 시안 A/B/C(docs/references/share-thumbnail-handoff): 1200×630 이미지 한 장을 따로 그려 액자에 넣는다. C 는 캐릭터 없이 다발만.
    const variants = THUMB_TEMPLATES;
    state.thumb = state.thumb || { template: 'A', dither: false };   // dither(뭉개기)는 꺼진 원본이 기본
    let v = Math.max(0, variants.findIndex(x => x.id === state.thumb.template));
    const label = el('div', { class: 'hint' });
    const frame = el('div', { class: 'frame', style: { aspectRatio: '1200 / 630', overflow: 'hidden', boxShadow: 'none' } });   // 큰 그림자 가림막은 없앰: 무대의 디더링 배경이 그대로 보이게
    const thumb = createThumb(); frame.append(thumb.canvas);
    thumb.setData({ spec: state.character.look || DEFAULT_LOOK(), items: state.items, wrap: state.wrap, deco: state.deco });
    ctx.stage.show(null, { controls: false });   // 무대는 비워 두고 썸네일은 액자 안의 이미지로
    const draw = () => { try { thumb.render(variants[v], state.thumb.dither); } catch (e){ console.error(e); toast('썸네일을 그리지 못했어요: ' + (e && e.message || e)); } };
    // 썸네일 박스 바깥은 가림막(액자의 큰 그림자)으로 가리고, 박스 밑에는 링크 미리보기 카드 느낌의 흰 박스
    const show = n => {
      v = (n + variants.length) % variants.length; const o = variants[v]; state.thumb.template = o.id;
      draw(); label.textContent = `${t('send.share.thumb')} · ${o.name} (${v + 1}/${variants.length})`;
    };
    // 3D가 보이는 빈 자리 한가운데에 3:2 액자, 양옆에 ◁ ▷
    // 앱 안 브라우저(카톡·인스타)에서 click 이 빠지는 경우를 대비해 pointerup 에서도 넘긴다(같은 누름이 두 번 처리되지 않게 0.35초 안의 중복은 무시)
    let lastGo = 0; const go = d => { const n = performance.now(); if (n - lastGo < 350) return; lastGo = n; show(v + d); };
    const arrow = (txt, d) => el('button', { class: 'iconbtn', 'aria-label': d < 0 ? 'prev' : 'next', style: { position: 'relative', zIndex: 5, touchAction: 'manipulation', pointerEvents: 'auto' }   /* 가운데 빈 자리(.spacer)는 3D 로 터치를 넘기려고 pointer-events:none 이라 버튼에 auto 를 줘야 폰에서 눌린다 */, onclick: () => go(d), onpointerup: () => go(d) }, txt);
    L.spacer.replaceWith(el('div', { class: 'spacer', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', padding: '0 var(--gutter)' } },
      arrow('◁', -1), el('div', { style: { flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 } }, frame, el('div', { class: 'frame-caption' }, el('b', { style: { display: 'block', padding: '8px 10px 0', fontSize: 'calc(14px * var(--fs))' } }, '???'))), arrow('▷', 1)));
    show(0); sfx.play('sendDone');   // 짜잔! 보내기 완료
    // 짜잔! 마지막 화면의 임팩트: 썸네일 액자가 톡 튀어나오고 반짝이가 터짐
    frame.parentElement.classList.add('pop'); L.bubbleEl.classList.add('pop');
    setTimeout(() => sparkles(innerWidth / 2, innerHeight * 0.36), 250); setTimeout(() => sparkles(innerWidth / 2, innerHeight * 0.36, 20), 900);
    const link = () => `${location.origin}${location.pathname}#r=${encodeGift()}`;
    const copy = async () => { await copyText(link()); sfx.play('copy'); toast(t('common.copied')); };
    const share = async () => { if (navigator.share){ try { await navigator.share({ title: t('app.name'), url: link() }); } catch (e) {} } else await copy(); };
    // 디더(픽셀 뭉개기) 켬/끔: 끄면 색은 그대로 두고 픽셀만 거칠게, 켜면 점무늬가 보인다
    const ditherBtns = [[true, '켬'], [false, '끔']].map(([val, txt]) => el('button', { class: state.thumb.dither === val ? 'on' : '', onclick: () => { state.thumb.dither = val; ditherBtns.forEach((b, i) => b.classList.toggle('on', [true, false][i] === val)); draw(); } }, txt));
    const ditherRow = el('div', { class: 'row', style: { justifyContent: 'space-between', marginTop: '10px' } }, el('span', {}, t('send.share.dither')), el('div', { class: 'seg' }, ...ditherBtns));
    // 깜짝 선물 QR: 가운데 와이파이 로고 + 'scan it'. 어두운 배경 위에 카드로 띄우고, 누르면 닫힘.
    let qrPop = null;
    const closeQr = () => { qrPop?.remove(); qrPop = null; };
    let fullPop = null;
    const closeFull = () => { if (fullPop){ fullPop.remove(); fullPop = null; try { const pr = document.fullscreenElement && document.exitFullscreen(); pr && pr.catch && pr.catch(() => {}); } catch (e){ /* 무시 */ } } };
    const openFull = cv => {
      const big = cv.cloneNode(); big.getContext('2d').drawImage(cv, 0, 0);
      big.style.cssText = `display:block;width:min(92vw, calc(92vh * ${cv.width / cv.height}));height:auto`;
      fullPop = el('div', { style: { position: 'fixed', inset: 0, zIndex: 95, background: '#fff', display: 'grid', placeItems: 'center' }, onclick: closeFull }, big);
      document.body.append(fullPop); try { const pr = fullPop.requestFullscreen && fullPop.requestFullscreen(); pr && pr.catch && pr.catch(() => {}); } catch (e){ /* iOS 등은 이 흰 화면만으로 충분 */ }
    };
    const openQr = () => {
      let cv; try { cv = drawQr(link()); } catch (e){ toast(e.message); return; }
      cv.style.cssText = 'display:block;width:min(78vw,320px);height:auto;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.35)';
      const save = el('a', { class: 'btn', href: cv.toDataURL('image/png'), download: 'kkotmangul-qr.png', onclick: e => e.stopPropagation() }, '이미지로 저장');
      // 전체화면: 흰 화면에 QR 과 아래 문구만 크게(다른 사람이 화면을 보고 찍을 수 있게). 누르면 닫힘.
      const full = el('button', { class: 'btn', onclick: e => { e.stopPropagation(); openFull(cv); } }, '전체화면');
      qrPop = el('div', { style: { position: 'fixed', inset: 0, zIndex: 85, background: 'rgba(10,6,14,.62)', display: 'grid', placeItems: 'center', textAlign: 'center' }, onclick: closeQr }, el('div', {}, cv, el('div', { style: { display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '12px' } }, save, full)));
      document.body.append(qrPop); sfx.play('reveal');
    };
    L.addSheet([label, el('p', { class: 'note', style: { textAlign: 'center' } }, t('send.share.thumbNote')),
      el('div', { class: 'row', style: { marginTop: '8px' } },
        el('input', { class: 'field', readonly: true, value: '…' + link().slice(-26), style: { flex: 1 } }),
        el('button', { class: 'iconbtn', 'aria-label': t('send.share.copyLink'), onclick: copy }, '⧉'),
        el('button', { class: 'iconbtn', 'aria-label': t('send.share.share'), onclick: share }, '⇪')),
      el('div', { class: 'row', style: { justifyContent: 'flex-end', marginTop: '10px' } },
        el('button', { class: 'btn', onclick: () => openQr() }, '▦ ' + t('send.share.qr'))),
      el('p', { class: 'note', style: { textAlign: 'right' } }, t('send.share.qrSub')),
      el('div', { class: 'row', style: { justifyContent: 'space-between', marginTop: '8px' } },
        el('button', { class: 'btn ghost', onclick: () => ctx.go('receive-0-arrive', { code: encodeGift() }) }, '▶ 받는 사람 화면 미리보기'),
        el('button', { class: 'btn ghost', onclick: () => toast(t('common.feedbackSoon')) }, t('common.feedback'))),
      ditherRow]);
    return () => { closeFull(); closeQr(); thumb.dispose(); L.dispose(); };
  },
};
