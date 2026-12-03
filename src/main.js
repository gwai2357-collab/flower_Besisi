import './bundle.js';
import { createStage } from './scene3d/stage.js';
import { init, go, back, register, registry } from './router.js';
import { el, toast } from './ui.js';
import { t, getLang, setLang } from './strings.js';
import { mountDev, togetherList, jumpTogether } from './dev.js';
import { devQ, DEV_PANEL, CAN_DEV } from './devgate.js';
import { loadGift } from './server/api.js';
import { setBubbleAnchor } from './scene3d/cloud.js';
import { askConfirm } from './screens/_kit.js';
import { state, update, saveDraft, takeDraft, applyDraft } from './state.js';
import { ensureFlower, loadFlowerExamples } from './scene3d/previews.js';
import { createCardPop, LINK_URL } from './scene3d/cardpop.js';
import { screens } from './screens/index.js';
import { decodeGift, seedDemo } from './state.js';
import { LOGO_SVG } from './logo.js';
import { BUILD_TIME } from './version.js';
import { setBgm, setBgmLevel, prepareBgm } from './bgm.js';
import { sfx, installButtonSounds } from './sound.js';
import { openPerks } from './screens/perks.js';
import { sentSnap } from './screens/snap-keep.js';
import { enableLive, disableLive, liveOn } from './live.js';
import { putDraft } from './state.js';

const q = devQ;   // 시험용 주소 값은 개발 모드에서만(src/devgate.js). 일반 사용자에게는 빈 값
const embed = q.has('embed');                      // 스토리보드 안에서 작게 띄운 모습
if (embed) document.body.classList.add('storyboard-embed');

const app = document.getElementById('app');
const topbar = el('div', { class: 'topbar' });
// 꽃을 확정한 뒤 편지 쓰기에서 뒤로 가면 꽃이 저장되지 않는다 → '뒤로 가면 꽃이 저장되지 않아요 예/아니오' 구름 팝업으로 먼저 묻는다
let curScreen = '', closeBackAsk = null;
const goBack = () => {
  if (state.bouquetConfirmed && curScreen === 'send-1-flowers'){   // 꽃을 확정한 뒤 꽃 꾸미기 화면에서 뒤로 갈 때만
    if (closeBackAsk) return;
    closeBackAsk = askConfirm({ root }, backBtn, () => { update(s => { s.items = []; s.bouquetConfirmed = false; }); back(); }, { text: t('ui.app.txt01'), below: true, onClose: () => { closeBackAsk = null; } });
    return;
  }
  back();
};
const backBtn = el('button', { class: 'backbtn', 'aria-label': t('common.back'), onclick: () => goBack() }, t('ui.app.txt02'));   // 검정 삼각형(CSS) + 뒤로
// 설정: 톱니 버튼 하나. 누르면 효과음·BGM·VR 아이콘이 구름 안에서 왼쪽으로 주르륵 펼쳐진다. 이번 시안엔 자리만, BGM 기본 꺼짐.
const iconCloud = el('div', { class: 'iconcloud' });
// 설정 아이콘: 로고처럼 네모 픽셀로 만든 흰 기호(12×12 칸). 켜짐=또렷, 꺼짐=흐림
const ICONS = {
  sfx: '<path d="M1 4h2v4H1zM3 4l3-3v10L3 8zM8 4h1v4H8zM10 2h1v8h-1z"/>',
  bgm: '<path d="M7 1h1v8H7zM8 1h3v2H8zM3 8h4v2H3zM4 7h2v4H4z"/>',
  live: '<g transform="rotate(-18 6 6)"><path fill-rule="evenodd" d="M3 0h6v12H3zM4 1v8h4V1z"/><path d="M5 10h2v1H5z"/></g>',
  login: '<path d="M4 1h4v1h1v4H8v1H4V6H3V2h1zM2 8h8v1h1v3H1V9h1z"/>',
  info: '<path fill-rule="evenodd" d="M4 0h4l4 4v4l-4 4H4L0 8V4zM4 1 1 4v4l3 3h4l3-3V4L8 1z"/><path d="M5 2h2v2H5zM4 5h3v4h1v1H4V9h1V6H4z"/>',
};
// 네모 픽셀 글자(5×7 칸) — EN/KR 버튼용
const GLYPH = { E: ['11111','10000','10000','11110','10000','10000','11111'], N: ['10001','11001','10101','10101','10011','10001','10001'],
  K: ['10001','10010','10100','11000','10100','10010','10001'], R: ['11110','10001','10001','11110','10100','10010','10001'] };
const word = w => [...w].map((ch, i) => GLYPH[ch].map((row, y) => [...row].map((v, x) => v === '1' ? `M${i * 6 + x} ${y}h1v1h-1z` : '').join('')).join('')).join('');
ICONS.en = `<path d="${word('EN')}"/>`; ICONS.kr = `<path d="${word('KR')}"/>`;
const iconBtn = (kind, label, on, handler) => { const b = el('button', { 'aria-label': label, class: on ? '' : 'off', onclick: handler ? () => handler(b) : () => { toast(t('settings.soon')); } }); b.innerHTML = `<svg viewBox="${kind === 'en' || kind === 'kr' ? '0 0 11 7' : '0 0 12 12'}" width="${kind === 'en' || kind === 'kr' ? 26 : 24}" height="${kind === 'en' || kind === 'kr' ? 17 : 24}" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">${ICONS[kind]}</svg>`; return b; };   // handler 가 있으면 '준비 중' 대신 그걸 한다   // handler 가 있으면 '준비 중' 대신 그걸 한다
let bgmUserOff = false;   // 사용자가 배경음 버튼으로 직접 끈 적이 있으면, 메인에서 + 를 눌러도 다시 켜지 않음
const bgmBtn = iconBtn('bgm', t('settings.bgm'), false, async b => { const want = b.classList.contains('off'); bgmUserOff = !want; const ok = await setBgm(want); b.classList.toggle('off', !(want && ok)); if (want && !ok) toast(t('ui.app.toast01')); });   // ♪: 배경음악 켜기/끄기(기본 꺼짐)
installButtonSounds();   // 첫 터치에서 소리 켜기 + 버튼 기본 효과음
const sfxBtn = iconBtn('sfx', t('settings.sfx'), true, b => { b.classList.toggle('off'); const on = !b.classList.contains('off'); sfx.setEnabled(on); if (on) sfx.play('chipOn'); });   // 🔊: 효과음 켜기/끄기
// EN ↔ KR: 번역 준비용 버튼. 지금은 글자만 바뀌고 문서 언어(lang)와 'langchange' 이벤트만 알림.
// 언어를 바꾸면(영어판: src/strings.en.js) 페이지를 다시 불러와 처음부터 그 언어로 만든다.
// 라이브 모드: 휴대폰 기울기로 3D·사진이 살짝 따라 움직임(src/live.js). 아이폰은 켤 때 권한을 물음
const liveBtn = iconBtn('live', t('settings.vr'), false, async b => {   // 반짝이는 아이콘(parts.css .twinkle)
  if (liveOn()){ disableLive(); b.classList.add('off'); toast(t('ui.live.off')); return; }
  const r = await enableLive(stage); if (r === 'ok'){ b.classList.remove('off', 'twinkle'); sfx.play('chipOn'); toast(t('ui.live.on')); } else toast(t(r === 'denied' ? 'ui.live.denied' : 'ui.live.unsupported'));   // 켜면 반짝임은 사라짐(이번에 연 페이지에서만)
});
const langBtn = iconBtn('en', t('ui.app.txt03'), true, () => { sfx.play('tab'); setLang(getLang() === 'ko' ? 'en' : 'ko'); });
if (getLang() === 'en') langBtn.firstChild.innerHTML = ICONS.kr;
// 로그인: 꽃을 만들다가도 누를 수 있다(꽃 도감 등 회원 기능). 떠나기 전에 지금까지 만든 작업을 저장해 두고, 돌아오면 이어서 연다(state.saveDraft)
//  실제 카카오 로그인은 서버 연결 후(docs/handoff-server-v1.md 할 일). 지금은 저장만 하고 안내한다.
const loginBtn = iconBtn('login', t('settings.login'), true, () => {
  sfx.play('tab'); gearWrap.classList.remove('open');
  const working = curScreen && curScreen.startsWith('send-') && curScreen !== 'send-0-intro' && state.items.length > 0;
  if (working) saveDraft(curScreen);
  openPerks({ start: curScreen === 'send-3-character' ? 'char' : curScreen === 'receive-4-box' ? 'wall' : 'shelf', note: working ? t('ui.app.loginSaved') : '' });   // 회원 혜택 팝업(지금 화면에 맞는 장부터)
});
liveBtn.classList.add('twinkle');   // 켜기 전까지 반짝임(브라우저에 기억하지 않음: 페이지를 새로 열면 다시 반짝임)
iconCloud.append(loginBtn, langBtn, sfxBtn, bgmBtn, liveBtn, iconBtn('info', t('settings.credits'), true, () => openCredits()));   // 효과음 · 음악 · 라이브 모드(중력센서) · 크레딧
// '+' 안내 글은 처음 +를 누르기 전까지만(모든 화면에서) 보인다. 누르면 이번 접속에서는 사라지고, 다음에 접속하면 다시 나온다(저장 안 함).
const gearWrap = el('div', { class: 'gearwrap' }, iconCloud, el('span', { class: 'morehint' }, t('ui.app.txt04')), el('button', { class: 'iconbtn gear', 'aria-label': t('common.settings'), onclick: async () => { gearWrap.classList.toggle('open'); gearWrap.classList.remove('showhint');
  // 메인에서 + 를 열면 효과음과 함께 배경음도 켬(직접 끈 적이 없을 때만)
  if (gearWrap.classList.contains('open') && curScreen === 'send-0-intro' && !bgmUserOff && bgmBtn.classList.contains('off')){ const ok = await setBgm(true); if (ok) bgmBtn.classList.remove('off'); }
} }, '+'));
gearWrap.classList.add('showhint');
const stepEl = el('div', { class: 'stepnote' });   // 뒤로 버튼 밑: 꽃·카드·캐릭터 3단계 중 어디까지 왔는지
const STEP = { 'send-1-flowers': 1, 'send-2-card': 2, 'send-2-1-gift': 2, 'send-3-character': 3 };
// [임시·임의로 만든 진행 표시] 받기 흐름: 도착 → 바라보기 → 유리돔 → 답례(스냅·보관함 포함) 4단계. 단계 구성은 마무리 때 다시 정한다(docs/cleanup-before-launch.md)
const RSTEP = { 'receive-0-arrive': 1, 'receive-1-look': 2, 'receive-2-dome': 3, 'receive-3-thanks': 4, 'receive-3-1-snap': 4, 'receive-4-box': 4 };
const logoSpot = el('span', { class: 'logo', role: 'img', 'aria-label': t('app.name') });   // 로고는 3D 무대가 이 자리에 그린다(배경과 물체 사이)
topbar.append(el('div', { class: 'left' }, logoSpot, backBtn, stepEl), gearWrap);
// 업데이트 시각(확인용): 모든 화면 위 가운데에 옅은 회색으로. 지우려면 이 줄과 import 를 없애면 된다. tools/stamp.py 가 시각을 갱신.
const stampEl = el('div', { class: 'buildstamp' + (CAN_DEV ? '' : ' quiet') }, CAN_DEV ? BUILD_TIME : ''); document.body.append(stampEl);   // 일반 사용자에게는 숨김(예전 버전일 때만 아래 안내)
// 예전 버전 경고: 서버의 version.js 를 캐시 없이 다시 받아 지금 화면의 시각과 비교한다. 다르면(화면이 캐시된 옛 버전) 빨갛게 '새로고침 필요'를 띄우고, 누르면 새로고침.
// 화면을 열 때와 다른 앱에 갔다 돌아올 때 확인. (Vite 로 묶어 배포하면 version.js 파일이 따로 없어서 조용히 넘어감)
const checkStale = async () => {
  try {
    const r = await fetch(new URL('./version.js', import.meta.url).href + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
    const latest = ((await r.text()).match(/BUILD_TIME = '([^']+)'/) || [])[1]; if (!latest) return;
    const stale = latest !== BUILD_TIME;
    stampEl.classList.toggle('stale', stale);
    stampEl.textContent = stale ? (CAN_DEV ? t('ui.app.txt05', { p0: BUILD_TIME.slice(11), p1: latest.slice(11) }) : t('ui.app.newVersion')) : (CAN_DEV ? BUILD_TIME : '');
  } catch (e){ /* 오프라인 등 */ }
};
stampEl.addEventListener('click', () => { if (stampEl.classList.contains('stale')) location.reload(); });
checkStale(); document.addEventListener('visibilitychange', () => { if (!document.hidden) checkStale(); });
// 크레딧 팝업: 주변이 어두워지고 3D 카드가 위에서 커지며 내려와 펼쳐진다(scene3d/cardpop.js). 열면 배경음악 20%·효과음 50%로 줄었다가 닫으면 원래대로.
let bgmLevel = 0.5, screenLevel = 0.5, creditsOpen = false;
// 하단바가 다시 올라오면(전체화면에서 돌아옴) 꽃을 눌러 올라갔던 음량을 그 화면의 기본(메인 50%·그 밖 20%)으로 서서히 되돌린다
// 녹음 시작 → 배경음악 0.5초 만에 0, 재생·정지 → 0.5초 만에 원래 음량(카드 화면의 보이스메모)
addEventListener('pointerdown', () => { (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => prepareBgm()); }, { once: true, capture: true });   // 첫 터치 직후 한가할 때 음악 준비
addEventListener('bgmduck', e => { if (creditsOpen) return; setBgmLevel(e.detail && e.detail.down ? 0 : bgmLevel, false, 0.5); });
addEventListener('sheetreturn', () => { if (creditsOpen || bgmLevel === screenLevel) return; bgmLevel = screenLevel; setBgmLevel(screenLevel); });
const SFX_VOL = 1.5;
const card = createCardPop();
const creditDim = el('div', { class: 'creditoverlay', onclick: () => closeCredits() });
document.body.insertBefore(creditDim, card.canvas);
card.canvas.addEventListener('pointerdown', e => { if (card.hitLink(e)) card.press(true); });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) card.canvas.addEventListener(ev, () => card.press(false));
card.canvas.addEventListener('click', e => { if (card.hitLink(e)) window.open(LINK_URL, '_blank', 'noopener'); else closeCredits(); });
// 꽃(캐릭터)을 누르면 배경음악이 1초에 걸쳐 40%까지 올라온다(화면이 바뀌면 그 화면의 기본 음량으로)
function openCredits(){ creditsOpen = true; creditDim.classList.add('show'); card.open(); sfx.play('cardOpen'); setBgmLevel(0.2); sfx.setVolume(SFX_VOL * 0.5); gearWrap.classList.remove('open'); }
function closeCredits(){ if (!creditsOpen) return; creditsOpen = false; creditDim.classList.remove('show'); card.close(); setBgmLevel(bgmLevel); sfx.setVolume(SFX_VOL); }
const root = el('div', { id: 'screen' });
app.append(topbar, root);

const stage = createStage(document.getElementById('stage3d'));
stage.setLogo({ svg: LOGO_SVG, anchor: logoSpot, color: '#ffffff' });
// 받기에서 카드를 펼치면 BGM 20%: 3D를 누르면 40%로 올리는 탭 처리가 덮어쓰지 않도록 카드가 펼쳐진 동안엔 올리지 않는다
let cardFocus = false;
addEventListener('cardfocus', e => { cardFocus = !!(e.detail && e.detail.on); setBgmLevel(cardFocus ? 0.2 : bgmLevel, false, 0.6); });
stage.onTap(e => { if (cardFocus || creditsOpen || !stage.content || bgmLevel >= 0.4 || !stage.pick(e, [stage.content])) return; bgmLevel = 0.4; setBgmLevel(0.4, false, 1); });
init({ root, stage }, (def, canBack) => { curScreen = def.id; stepEl.textContent = RSTEP[def.id] ? `step ${RSTEP[def.id]}/4` : STEP[def.id] ? (state.reply && !state.member && !state.replyGroup ? `step ${def.id === 'send-1-flowers' ? 1 : 2}/2` : `step ${STEP[def.id]}/3`) : '';   /* 답례(가입 전)는 카드가 없어 2단계 */  if (closeBackAsk){ closeBackAsk(); } backBtn.style.visibility = canBack ? 'visible' : 'hidden'; document.title = `${t('app.name')} · ${def.title}`; gearWrap.classList.remove('open');   /* 다른 화면으로 가면 아이콘은 다시 접힘 */ bgmLevel = screenLevel = def.id === 'send-0-intro' ? 0.5 : 0.2; setBgmLevel(creditsOpen ? 0.2 : bgmLevel); sfx.tickGain = def.id === 'send-0-intro' ? 2 : 1; stage.setLiveGain(def.id === 'send-1-flowers' ? 1.9 : 1); });   // 라이브 모드: 꽃 꾸미기에서는 조금만 기울여도 많이 돎   // 메인은 50%, 다른 화면으로 들어가면 서서히 20%까지
for (const s of screens) register(s);
setBubbleAnchor(() => stage.contentScreenBox());   // 접힌 말풍선(···)이 3D 물체 옆에 떠 있게
window.__ready = true;
if (CAN_DEV) window.__besisi = { stage, go, registry };       // 시험·스크린샷용(개발 모드·내 컴퓨터에서만)

if (DEV_PANEL) mountDev(stage);   // 개발 리모콘: 스튜디오 페이지에서 켬
// ?fps=1: 화면 왼쪽 위에 초당 프레임 수와 1초 동안 가장 길었던 프레임 시간을 띄운다(폰에서 어느 화면·동작이 무거운지 볼 때). 정상이면 보이지 않는다.
if (q.has('fps')){
  const o = el('div', { style: { position: 'fixed', left: '4px', top: '24px', zIndex: 99, font: '10px monospace', color: '#8f8', background: 'rgba(0,0,0,.65)', padding: '2px 5px', pointerEvents: 'none' } }); document.body.append(o);
  let n = 0, t0 = performance.now(), worst = 0, last = t0;
  const tick = () => { const t = performance.now(); worst = Math.max(worst, t - last); last = t; n++; if (t - t0 >= 1000){ o.textContent = `${n}fps · 최악 ${worst.toFixed(0)}ms`; n = 0; worst = 0; t0 = t; } requestAnimationFrame(tick); };
  tick();
}

// 첫 화면에 꽃다발이 나오기까지의 빈 화면을 줄이려고: 예시 꽃다발은 종·재질과 나란히 미리 불러 두고(순서대로 기다리지 않음),
// 메인 화면은 꽃 목록(ensureFlower)을 기다리지 않고 바로 연다(메인이 쓰는 건 예시 꽃다발·캐릭터 예시뿐). 나머지 화면은 예전처럼 기다린다.
// 짧은 링크 /g/<id>: 서버에서 선물 내용(예전 #r= 값과 같은 형식)을 받아 온다. 없거나 만료면 '링크 만료', 인터넷이 끊기면 '연결 끊김' 상태 화면
const shortId = (location.pathname.match(/^\/g\/([A-Za-z0-9]{6,32})\/?$/) || [])[1];
let shortCode = null, shortState = null;
if (shortId){ try { const g = await loadGift(shortId); if (g && decodeGift(g.code)) shortCode = g.code; else shortState = 'expired'; } catch (e) { shortState = 'offline'; } }
{ const dc = (location.hash.match(/[#&]draft=([^&]+)/) || [])[1]; if (dc){ putDraft(dc); history.replaceState(null, '', location.pathname + location.search); } }   // 다른 브라우저에서 넘어옴: 만들던 것을 이어서
const hashCode0 = shortCode || (location.hash.match(/[#&]r=([^&]+)/) || [])[1];
const startId0 = q.get('s') || (hashCode0 && decodeGift(hashCode0) ? 'receive-0-arrive' : 'send-0-intro');
loadFlowerExamples().catch(() => {});
const flowerReady = ensureFlower().catch(e => { window.__showErr && window.__showErr('꽃 불러오기 실패: ' + (e && e.message || e)); });
if (startId0 !== 'send-0-intro') await flowerReady;
if (embed || q.has('demo')) seedDemo();

// 시작 화면: ?s=화면id 로 바로 열기, #r=코드가 있으면 받기, 아니면 보내기 첫 화면
const hashCode = shortCode || (location.hash.match(/[#&]r=([^&]+)/) || [])[1];
let start = q.get('s') || (hashCode && decodeGift(hashCode) ? 'receive-0-arrive' : /[#&]togetherGift=/.test(location.hash) ? 'receive-g-1-together' : 'send-0-intro');   // togetherGift: 함께 모으기 마감 뒤 받는 사람용 링크(함께 받기)
// 로그인하러 다녀왔다면(저장해 둔 작업이 있으면) 만들던 화면으로 이어서 연다
if (shortState) start = 'state-notice';   // 짧은 링크를 못 열었을 때
{ const d0 = hashCode && decodeGift(hashCode); if (d0 && d0.snapOnly){ start = 'receive-3-2-snapview'; sentSnap.one = d0.snap; } }   // 스냅만 보내는 답례: 꽃 화면 없이 바로 스냅
const draft = start === 'send-0-intro' ? takeDraft() : null;
if (draft && draft.items && draft.items.length){ await flowerReady; applyDraft(draft); start = draft.screen && registry.has(draft.screen) ? draft.screen : 'send-1-flowers'; setTimeout(() => toast(t('ui.app.draftBack')), 1200); }
go(start, { code: hashCode, ...(shortState ? { kind: shortState } : {}), ...(q.get('kind') ? { kind: q.get('kind') } : {}), ...(q.get('tab') ? { tab: q.get('tab') } : {}) });   // kind·tab: 스튜디오에서 상태 화면·보관함 탭을 바로 열 때
if (q.has('tg')){ const x = togetherList()[+q.get('tg')]; if (x) jumpTogether(x); }   // ?tg=번호: 스튜디오에서 '함께' 시험 상태로 바로
if (!embed && start !== 'receive-0-arrive' && start !== 'send-0-intro') stage.ditherIn(2200);   // 웹에 처음 들어올 때 디더링에서 선명해지며 등장 (받기 R0는 자체 연출, 메인은 화면이 들어올 때마다 스스로 함)
if (embed) setTimeout(() => stage.freeze(), 1800);
