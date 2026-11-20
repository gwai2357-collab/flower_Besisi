import { createStage } from './scene3d/stage.js';
import { init, go, back, register, registry } from './router.js';
import { el, toast } from './ui.js';
import { t } from './strings.js';
import { mountDev } from './dev.js';
import { cloudImage, setBubbleAnchor } from './scene3d/cloud.js';
import { screens } from './screens/index.js';
import { decodeGift, seedDemo } from './state.js';
import { LOGO_SVG } from './logo.js';
import { BUILD_TIME } from './version.js';
import { setBgm, setBgmLevel } from './bgm.js';
import { sfx, installButtonSounds } from './sound.js';

const q = new URLSearchParams(location.search);
const embed = q.has('embed');                      // 스토리보드 안에서 작게 띄운 모습
if (embed) document.body.classList.add('storyboard-embed');

const app = document.getElementById('app');
const topbar = el('div', { class: 'topbar' });
const backBtn = el('button', { class: 'backbtn', 'aria-label': t('common.back'), onclick: () => back() }, '뒤로');   // 검정 삼각형(CSS) + 뒤로
// 설정: 톱니 버튼 하나. 누르면 효과음·BGM·VR 아이콘이 구름 안에서 왼쪽으로 주르륵 펼쳐진다. 이번 시안엔 자리만, BGM 기본 꺼짐.
const iconCloud = el('div', { class: 'iconcloud' });
const iconBtn = (txt, label, on, handler) => { const b = el('button', { 'aria-label': label, class: on ? '' : 'off', onclick: handler ? () => handler(b) : () => { b.classList.toggle('off'); toast(t('settings.soon')); } }, txt); return b; };   // handler 가 있으면 '준비 중' 대신 그걸 한다
const bgmBtn = iconBtn('♪', t('settings.bgm'), false, async b => { const want = b.classList.contains('off'); const ok = await setBgm(want); b.classList.toggle('off', !(want && ok)); if (want && !ok) toast('음악을 켜지 못했어요'); });   // ♪: 배경음악 켜기/끄기(기본 꺼짐)
installButtonSounds();   // 첫 터치에서 소리 켜기 + 버튼 기본 효과음
const sfxBtn = iconBtn('🔊', t('settings.sfx'), true, b => { b.classList.toggle('off'); const on = !b.classList.contains('off'); sfx.setEnabled(on); if (on) sfx.play('chipOn'); });   // 🔊: 효과음 켜기/끄기
iconCloud.append(sfxBtn, bgmBtn, iconBtn('◎', t('settings.vr'), false));
new ResizeObserver(() => { const w = iconCloud.offsetWidth, h = iconCloud.offsetHeight; if (w) iconCloud.style.backgroundImage = `url(${cloudImage(w + 16, h + 10)})`; }).observe(iconCloud);
const gearWrap = el('div', { class: 'gearwrap' }, iconCloud, el('button', { class: 'iconbtn gear', 'aria-label': t('common.settings'), onclick: () => gearWrap.classList.toggle('open') }, '+'));
const logoSpot = el('span', { class: 'logo', role: 'img', 'aria-label': t('app.name') });   // 로고는 3D 무대가 이 자리에 그린다(배경과 물체 사이)
topbar.append(el('div', { class: 'left' }, logoSpot, backBtn), gearWrap);
// 업데이트 시각(확인용): 모든 화면 위 가운데에 옅은 회색으로. 지우려면 이 줄과 import 를 없애면 된다. tools/stamp.py 가 시각을 갱신.
const stampEl = el('div', { class: 'buildstamp' }, BUILD_TIME); document.body.append(stampEl);
// 예전 버전 경고: 서버의 version.js 를 캐시 없이 다시 받아 지금 화면의 시각과 비교한다. 다르면(화면이 캐시된 옛 버전) 빨갛게 '새로고침 필요'를 띄우고, 누르면 새로고침.
// 화면을 열 때와 다른 앱에 갔다 돌아올 때 확인. (Vite 로 묶어 배포하면 version.js 파일이 따로 없어서 조용히 넘어감)
const checkStale = async () => {
  try {
    const r = await fetch(new URL('./version.js', import.meta.url).href + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
    const latest = ((await r.text()).match(/BUILD_TIME = '([^']+)'/) || [])[1]; if (!latest) return;
    const stale = latest !== BUILD_TIME;
    stampEl.classList.toggle('stale', stale);
    stampEl.textContent = stale ? `옛 버전 ${BUILD_TIME.slice(11)} → 최신 ${latest.slice(11)} · 눌러서 새로고침` : BUILD_TIME;
  } catch (e){ /* 오프라인 등 */ }
};
stampEl.addEventListener('click', () => { if (stampEl.classList.contains('stale')) location.reload(); });
checkStale(); document.addEventListener('visibilitychange', () => { if (!document.hidden) checkStale(); });
const root = el('div', { id: 'screen' });
app.append(topbar, root);

const stage = createStage(document.getElementById('stage3d'));
stage.setLogo({ svg: LOGO_SVG, anchor: logoSpot, color: '#ffffff' });
init({ root, stage }, (def, canBack) => { backBtn.style.visibility = canBack ? 'visible' : 'hidden'; document.title = `${t('app.name')} · ${def.title}`; setBgmLevel(def.id === 'send-0-intro' ? 0.5 : 0.2); sfx.tickGain = def.id === 'send-0-intro' ? 2 : 1; });   // 메인은 50%, 다른 화면으로 들어가면 서서히 20%까지
for (const s of screens) register(s);
setBubbleAnchor(() => stage.contentScreenBox());   // 접힌 말풍선(···)이 3D 물체 옆에 떠 있게
window.__ready = true;
window.__besisi = { stage, go, registry };       // 시험·스크린샷용

if (q.has('dev')) mountDev(stage);

if (embed || q.has('demo')) seedDemo();

// 시작 화면: ?s=화면id 로 바로 열기, #r=코드가 있으면 받기, 아니면 보내기 첫 화면
const hashCode = (location.hash.match(/[#&]r=([^&]+)/) || [])[1];
let start = q.get('s') || (hashCode && decodeGift(hashCode) ? 'receive-0-arrive' : 'send-0-intro');
go(start, { code: hashCode });
if (!embed && start !== 'receive-0-arrive' && start !== 'send-0-intro') stage.ditherIn(2200);   // 웹에 처음 들어올 때 디더링에서 선명해지며 등장 (받기 R0는 자체 연출, 메인은 화면이 들어올 때마다 스스로 함)
if (embed) setTimeout(() => stage.freeze(), 1800);
