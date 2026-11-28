// RG2 함께 받기 · 유리돔: 함께 받은 꽃다발 여러 개를 한 유리돔에 담는다(받침대가 올라오고 돔이 덮임, 남은 날이 줄면 김이 서림).
//  꽃다발들은 돔 안에 동그랗게 모여 서고, 반짝이·나비. 아래: 꽃 보관(가입, 가짜 동작) · 모두에게 답례(다음 단계) · 보관함에 다발별로 보관
//  함께 받기 화면에서 넘겨준 꽃다발(together.people)이 없으면(바로 열었을 때) 예시 꽃다발로 채운다.
import * as THREE from 'three';
import { el, toast } from '../ui.js';
import { t } from '../strings.js';
import { layout, infoIc } from './_kit.js';
import { flowerObj, loadFlowerExamples } from '../scene3d/previews.js';
import { createSparkles } from '../scene3d/sparkle.js';
import { createButterflies } from '../scene3d/butterflies.js';
import { makeDome, rx } from './receive-kit.js';
import { together } from './together-kit.js';
import { sfx } from '../sound.js';
import { state, setMode, update } from '../state.js';
import { openPerks } from './perks.js';   // 회원 혜택 팝업
import { receivedAt, keepInfo, keepBadge, frostForDay } from './keep-clock.js';   // 남은 보관 시간
import { startReply } from './reply-guard.js';

const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);

export default {
  id: 'receive-g-2-dome', flow: 'receive', title: t('ui.togetherDome.title01'),
  mount(ctx){
    const st = ctx.stage, t0k = receivedAt({ items: together.people.map(p => p.name), letter: { text: (location.hash.match(/togetherGift=([^&]+)/) || [])[1] || '' } }), keep = keepInfo(t0k);
    if (keep.phase === 'gone'){ ctx.go('state-notice', { kind: 'expired' }); return; }   // 10일이 지나면 복구 불가
    const left = keep.daysLeft, kb = keepBadge(ctx.root, t0k);   // 남은 보관 시간(돔 위)
    let alive = true, offs = [], spark = null, bfly = null, domeRef = null;
    const N0 = together.people.length || Math.max(2, Math.min(30, +((location.hash.match(/[#&]n=(\d+)/) || [])[1] || 5))), L = layout(ctx, keep.phase === 'bouquet' ? t('ui.keep.bubble', { n: left }) : left <= 1 ? t('receive.dome.last') : t('ui.togetherDome.bubble', { n: N0, d: left }));
    const g = new THREE.Group(); st.show(g, { target: [0, 0.45, 0], camera: [0.2, 0.75, 2.6], sway: false, minDistance: 0.8 });
    // 남은 보관 시간: 돔 꼭대기 위. 매 프레임 따라가지 않고(끌어 돌릴 때 덜컥거림) 돔이 다 올라온 뒤 한 번, 화면 크기가 바뀌면 다시
    const topV = new THREE.Vector3(), placeKeep = () => { const dm = domeRef; if (!dm) return; topV.set(0, dm.userData.base + dm.userData.height + 0.04, 0); dm.updateMatrixWorld(true); dm.localToWorld(topV); topV.project(st.camera); const r = ctx.root.getBoundingClientRect(), c = st.canvas.getBoundingClientRect(); kb.place(c.left - r.left + (topV.x + 1) / 2 * c.width, c.top - r.top + (1 - topV.y) / 2 * c.height - 8); };
    const keepT = [setTimeout(placeKeep, 300), setTimeout(placeKeep, 1600)]; addEventListener('resize', placeKeep);
    const offKeep = () => { keepT.forEach(clearTimeout); removeEventListener('resize', placeKeep); };
    offs.push(offKeep);
    const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
    const build = async people => {
      if (!alive) return;
      const N = people.length;
      sfx.play('domeClose');
      // 꽃다발들: 가운데 하나 + 둘레에 동그랗게(뒤쪽 줄은 조금 높게 보이도록 바깥쪽으로). 크기는 다 같은 키로 맞춤
      // 자리: 8개까지는 가운데 하나 + 둘레 한 줄. 더 많으면 가운데 + 겹겹의 둥근 줄(6·12·18…개), 바깥 줄일수록 키를 조금 낮춰 안쪽이 보이게
      const cluster = new THREE.Group(), upd = [], spots = [];
      if (N <= 8){ const ring = Math.max(0, N - 1), rr = 0.12 + ring * 0.035; for (let k = 0; k < N; k++) spots.push(k === 0 && N > 1 ? [0, 0, 1] : [((k - (N > 1 ? 1 : 0)) / Math.max(1, ring)) * Math.PI * 2 + 0.3, rr, 1]); }
      else { spots.push([0, 0, 1.05]); for (let ring = 1; spots.length < N; ring++){ const cap = ring * 6; for (let i = 0; i < cap && spots.length < N; i++) spots.push([i / cap * Math.PI * 2 + ring * 0.4, ring * 0.15, 1 - ring * 0.08]); } }
      const H0 = N > 8 ? 0.5 : 0.62;
      for (let k = 0; k < N; k++){
        if (k && k % 2 === 0){ await nextFrame(); if (!alive) return; }   // 꽃다발 여러 개를 한꺼번에 만들면 화면이 멈춘다
        const b = flowerObj(people[k].ex); b.updateMatrixWorld(true);
        const bb = new THREE.Box3().setFromObject(b), h = Math.max(0.2, bb.max.y - bb.min.y), [a, rr, hk] = spots[k]; b.scale.setScalar(H0 * hk / h);
        b.position.set(Math.sin(a) * rr, 0, Math.cos(a) * rr); if (rr) b.rotation.y = a * 0.5 + (Math.random() - 0.5) * 0.6;
        b.rotation.z = (Math.random() - 0.5) * 0.12; cluster.add(b); upd.push(b.userData.update);
      }
      cluster.updateMatrixWorld(true);
      const cb = new THREE.Box3().setFromObject(cluster), halfW = Math.max(cb.max.x - cb.min.x, cb.max.z - cb.min.z) / 2, cH = cb.max.y - cb.min.y;
      const R = Math.max(0.34, halfW + 0.06), H = Math.max(0.14, cH - R * 1.2 + 0.06);
      const dome = makeDome(frostForDay(keep.day), R, H); cluster.position.y = dome.userData.base - cb.min.y; dome.add(cluster); g.add(dome); domeRef = dome; setTimeout(placeKeep, 1600);
      const t0 = performance.now(); dome.position.y = -0.4;
      const dv = new THREE.Vector3();
      spark = createSparkles(st, out => { const an = (Math.random() - 0.5) * 2.0, hh = Math.random(); dv.set(Math.sin(an) * R * 0.97, dome.userData.base + 0.05 + hh * (dome.userData.height - 0.1), Math.cos(an) * R * 0.97); dome.localToWorld(dv); out.copy(dv); }, { count: 6, size: [0.03, 0.09] });
      bfly = createButterflies(st, out => out.set(0, dome.userData.base + dome.userData.height * 0.45, 0), { count: 2, radius: R * 0.55, zOff: 0.05 });
      offs.push(st.onFrame((dt, tm) => {
        const k = Math.min(1, (performance.now() - t0) / 1400); dome.position.y = -0.4 * (1 - k * k * (3 - 2 * k));
        upd.forEach(f => f && f(dt, tm, 0)); spark.step(tm, true); bfly.step(tm, true);
      }));
      const mid = dome.userData.height / 2 + 0.06, dist = 2.2 + R * 1.6;
      st.show(g, { target: [0, mid + 0.05, 0], camera: [0.2, mid + 0.3, dist], sway: false, minDistance: 0.8 });
    };
    const hn = +((location.hash.match(/[#&]n=(\d+)/) || [])[1] || 0);   // 시험용: 주소의 #n=25 로 꽃다발 수 지정
    if (together.people.length) build(together.people);
    else loadFlowerExamples().then(exs => build(Array.from({ length: Math.max(2, Math.min(30, hn || 5)) }, (_, i) => shuffle(exs)[i % exs.length]).map((ex, i) => ({ ex, name: t('ui.collectLive.demoNames').split(',')[i] })))).catch(e => console.warn('함께 받기 유리돔: 예시 불러오기 실패', e));
    L.addSheet([
      el('button', { class: 'btn big primary', style: { width: '100%' }, onclick: () => openPerks({ start: 'shelf', note: keep.phase === 'bouquet' ? t('ui.keep.bouquetSub') : '' }) }, keep.phase === 'bouquet' ? t('ui.keep.startBouquet') : t('receive.dome.start')),
      el('div', { class: 'row', style: { justifyContent: 'center', marginTop: '8px' } },
        el('button', { class: 'btn ghost', onclick: () => openPerks() }, ...infoIc(t('receive.dome.info')))),
      el('button', { class: 'btn big', style: { width: '100%', marginTop: '8px' }, onclick: () => { const n = together.people.length || N0; startReply(ctx, null, s => { s.replyGroup = true; s.replyGroupN = n; s.letter.to = t('ui.togetherReply.toAll'); }); } }, t('ui.togetherDome.thanks')),   // 모두에게 한 번에: 한 송이 → 카드 → 캐릭터 → 링크(단체 스냅은 만드는 중)
      el('button', { class: 'btn big', style: { width: '100%', marginTop: '8px' }, onclick: () => ctx.go('receive-4-box') }, t('ui.togetherDome.box'))], { grab: false });
    return () => { alive = false; kb.dispose(); offs.forEach(f => f()); if (spark) spark.dispose(); if (bfly) bfly.dispose(); L.dispose(); };
  },
};
