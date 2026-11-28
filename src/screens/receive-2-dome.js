// R2 유리돔: 받침대가 올라오고 돔이 덮인다. 남은 날이 줄수록 김이 서린다. 가입 유도는 이 화면에서만(이번엔 가짜 동작).
import { sfx } from '../sound.js';
import * as THREE from 'three';
import { el, toast } from '../ui.js';
import { t } from '../strings.js';
import { layout, infoIc } from './_kit.js';
import { bouquetObj } from '../scene3d/previews.js';
import { createSparkles } from '../scene3d/sparkle.js';
import { createButterflies } from '../scene3d/butterflies.js';
import { getData, makeDome, rx, decoFor, cardPaper } from './receive-kit.js';
import { openPerks } from './perks.js';   // 회원 혜택 팝업
import { receivedAt, keepInfo, keepBadge, frostForDay } from './keep-clock.js';   // 남은 보관 시간


export default {
  id: 'receive-2-dome', flow: 'receive', title: t('ui.dome.title01'),
  mount(ctx){
    const d = getData(ctx), st = ctx.stage, t0k = receivedAt(d), keep = keepInfo(t0k);
    if (keep.phase === 'gone'){ ctx.go('state-notice', { kind: 'expired' }); return; }   // 10일이 지나면 복구 불가
    const left = keep.daysLeft, kb = keepBadge(ctx.root, t0k);   // 받은 날부터: 7일까지 전부, 10일까지 꽃다발만
    sfx.play('domeClose');   // 돔이 덮이는 소리
    const L = layout(ctx, keep.phase === 'bouquet' ? t('ui.keep.bubble', { n: left }) : left <= 1 ? t('receive.dome.last') : t('receive.dome.bubble', { n: left }));
    // 돔은 작게, 꽃은 크게: 꽃다발 크기를 재서 그 둘레에 맞는 돔을 만든다
    const bq = bouquetObj(d.items, d.wrap, decoFor(d)); bq.scale.setScalar(0.85); bq.position.y = 0; bq.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(bq), halfW = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2, bqH = bb.max.y - bb.min.y;
    const R = Math.max(0.3, halfW + 0.05), H = Math.max(0.12, bqH - R * 1.25 + 0.05);
    const g = new THREE.Group(), dome = makeDome(frostForDay(keep.day), R, H);   // 하루 단위 김 서림
    bq.position.y = dome.userData.base - bb.min.y; dome.add(bq);
    g.add(dome);
    // 받침대가 올라오고 돔이 덮이는 연출
    const t0 = performance.now(); dome.position.y = -0.4;
    // 유리돔에도 십자 반짝이: 유리 앞쪽 곡면 위 아무 데나
    const dv = new THREE.Vector3();
    const spark = createSparkles(st, out => { const an = (Math.random() - 0.5) * 2.0, h = Math.random(); dv.set(Math.sin(an) * R * 0.97, dome.userData.base + 0.05 + h * (dome.userData.height - 0.1), Math.cos(an) * R * 0.97); dome.localToWorld(dv); out.copy(dv); }, { count: 5, size: [0.03, 0.09] });
    const bfly = createButterflies(st, out => out.set(0, dome.userData.base + dome.userData.height * 0.45, 0), { count: 2, radius: R * 0.55, zOff: 0.05 });   // 돔 안에서도 나비가 날아다닌다
    const offSp = st.onFrame((dt, tm) => { spark.step(tm, true); bfly.step(tm, true); });
    const off = st.onFrame(() => { const k = Math.min(1, (performance.now() - t0) / 1400); dome.position.y = -0.4 * (1 - k * k * (3 - 2 * k)); });
    // 남은 보관 시간: 돔 꼭대기 위. 매 프레임 따라가지 않고(끌어 돌릴 때 덜컥거림) 돔이 다 올라온 뒤 한 번, 화면 크기가 바뀌면 다시
    const topV = new THREE.Vector3(), placeKeep = () => { const dm = dome; if (!dm) return; topV.set(0, dm.userData.base + dm.userData.height + 0.04, 0); dm.updateMatrixWorld(true); dm.localToWorld(topV); topV.project(st.camera); const r = ctx.root.getBoundingClientRect(), c = st.canvas.getBoundingClientRect(); kb.place(c.left - r.left + (topV.x + 1) / 2 * c.width, c.top - r.top + (1 - topV.y) / 2 * c.height - 8); };
    const keepT = [setTimeout(placeKeep, 300), setTimeout(placeKeep, 1600)]; addEventListener('resize', placeKeep);
    const offKeep = () => { keepT.forEach(clearTimeout); removeEventListener('resize', placeKeep); };
    const mid = dome.userData.height / 2 + 0.06; st.show(g, { target: [0, mid + 0.05, 0], camera: [0.2, mid + 0.3, 2.6], sway: false, minDistance: 0.8 });   // 돔이 작아진 만큼 가까이
    L.addSheet([
      el('button', { class: 'btn big primary', style: { width: '100%' }, onclick: () => openPerks({ start: 'shelf', note: keep.phase === 'bouquet' ? t('ui.keep.bouquetSub') : '' }) }, keep.phase === 'bouquet' ? t('ui.keep.startBouquet') : t('receive.dome.start')),
      el('div', { class: 'row', style: { justifyContent: 'center', marginTop: '8px' } },
        el('button', { class: 'btn ghost', onclick: () => openPerks() }, ...infoIc(t('receive.dome.info')))),
      el('button', { class: 'btn big', style: { width: '100%', marginTop: '8px' }, onclick: () => ctx.go('receive-3-thanks') }, t('receive.thanks.bubble')),
      el('button', { class: 'btn big', style: { width: '100%', marginTop: '8px' }, onclick: () => ctx.go('receive-4-box') }, t('receive.thanks.box'))], { grab: false });   // 다음으로 가는 길은 큰 버튼(링크 모양은 안내·옆길용)
    return () => { off(); offSp(); offKeep(); kb.dispose(); spark.dispose(); bfly.dispose(); L.dispose(); };
  },
};
