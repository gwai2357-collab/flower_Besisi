// S0 진입: 3D 미리보기(꽃 생성기에서 만든 잘 만든 꽃다발 예시들)가 3~5초 간격으로 저절로 넘어가고 계속 천천히 돈다.
// 드래그하면 눈앞의 꽃다발을 돌려 볼 수 있지만, 전체가 도는 움직임은 멈추지 않는다. 하단은 박스 없이 버튼이 3D 위에 바로 떠 있다(글씨는 밝은 색).
import { sfx } from '../sound.js';
import { el, copyText, toast } from '../ui.js';
import { t } from '../strings.js';
import { layout, ic } from './_kit.js';
import { loadFlowerExamples, loadCharacterExamples, flowerObj } from '../scene3d/previews.js';
import { createPeeker } from '../scene3d/peek.js';
import { setMode, resetCollect } from '../state.js';
import { TIPS, FIRST_TIP } from '../data/tips.js';
import { bubble } from '../scene3d/cloud.js';
import { warmCollect } from './send-0-1-collect.js';

export default {
  id: 'send-0-intro', flow: 'send', title: t('ui.intro.title01'),
  mount(ctx){
    const warmT = setTimeout(() => { if (!document.hidden) warmCollect(); }, 6000);   // 함께 모으기용 미리 만들기는 메인에 충분히 머문 뒤(진입 직후엔 렌더가 바쁨)   // 함께 모으기에 들어갈 때 걸리지 않게, 머무는 동안 틈틈이 그 화면의 꽃다발을 미리 만들어 둠
    const st = ctx.stage, THREE = st.THREE, L = layout(ctx, t('send.intro.bubble'));
    if (!document.body.classList.contains('storyboard-embed')) st.ditherIn(2200);   // 메인에 들어올 때마다(처음·뒤로가기 모두) 디더링에서 선명해지며 등장
    // 꽃을 훨씬 크게, 조금 아래로: 위아래가 조금 잘려도 꽃 머리가 크게 보이게 가까이서 비춤
    const BIG = { target: [0, 0.8, 0], camera: [0.1, 0.8, 1.35] };
    // 미리보기 목록: 꽃 생성기에서 내보낸 잘 만든 꽃다발 예시(public/flower/examples)로만 채운다. 만들 때마다 새로 짓는 함수들.
    let burstTimer = 0, scenes = [], i = 0, timer = 0, cur = null, alive = true, dragging = false;
    // 새 꽃다발: 정면(0도) 기준 -60°~+20° 사이 무작위 각도로 출발(그 뒤로 천천히 돎). 크기는 기본 110%에 다시 1~1.2배 무작위로 키움(가운데 높이는 그대로)
    // 말풍선: 소개 글(4초)이 나왔다가 작아지면(···) 3초 뒤에 TIP 이 한 글자씩 나오고, 그 TIP 이 접히면 7.5초 쉬었다가(예전 5초의 1.5배) 다음 TIP 이 나오는 식으로 계속 돈다 (메인 화면에서만).
    // 만들 수 없는 팁(null)은 건너뜀. 말풍선을 눌러 펼쳐 둔 동안은 기다린다.
    // 순서: ① '터치해서 돌려보세요'(링크 이야기 다음 첫 TIP) → ② 이달의 탄생화 → 그다음부터 나머지를 진입할 때 섞은 순서대로 되풀이
    let tipTimer = 0, tipN = 0;
    const rest = TIPS.map((_, k) => k).slice(1).sort(() => Math.random() - 0.5);
    const ctxNow = () => ({ date: new Date(), flowers: cur && cur.userData.flowers });
    const nextTip = () => {
      const n = tipN++;
      if (n === 0) return FIRST_TIP;
      if (n === 1) return TIPS[0](ctxNow());
      for (let k = 0; k < rest.length; k++){ const txt = TIPS[rest[(n - 2 + k) % rest.length]](ctxNow()); if (txt) return txt; }
      return FIRST_TIP;
    };
    L.bubbleEl.__autoMs = 4000; L.bubbleEl.setMini(false);   // 맨 처음 말풍선은 4초 뒤에 작아짐(이미 펼쳐 있어서 타이머만 다시 맞춤)
    let firstDone = false;
    const mo = new MutationObserver(() => {
      if (!L.bubbleEl.classList.contains('mini')){ clearTimeout(tipTimer); return; }   // 사용자가 펼쳤으면 대기 취소(다시 접히면 그때부터 센다)
      clearTimeout(tipTimer);
      tipTimer = setTimeout(() => { if (alive){ L.bubbleEl.__autoMs = 7000; L.say(nextTip()); } }, firstDone ? 7500 : 4500); firstDone = true;
    });
    mo.observe(L.bubbleEl, { attributes: true, attributeFilter: ['class'] });
    const BASE_SCALE = 1.1, SMALL_BOOST = 1.3, SMALL_LIFT = -0.12;   // 송이다발: 확대 ×1.3 가중, 0.12 아래로
    let order = [], keys = [];
    // 무작위 순서 짜기: 완전 무작위(피셔-예이츠)로 섞되, 이름이 같은 종류(해바라기·코스모스 등)가 연달아 나오거나 지난 바퀴의 마지막과 이번 첫 번째가 같은 종류면 다시 섞는다(최대 300번, 그래도 안 되면 위반이 가장 적은 것).
    const makeOrder = prevLast => {
      const violations = o => { let v = (prevLast != null && keys[o[0]] === keys[prevLast]) ? 1 : 0; for (let q = 1; q < o.length; q++) if (keys[o[q]] === keys[o[q - 1]]) v++; return v; };
      let best = null, bestV = 1e9;
      for (let t = 0; t < 300 && bestV > 0; t++){
        const o = keys.map((_, k) => k); for (let k = o.length - 1; k > 0; k--){ const r = Math.floor(Math.random() * (k + 1)); [o[k], o[r]] = [o[r], o[k]]; }
        const v = violations(o); if (v < bestV){ best = o; bestV = v; }
      }
      return best;
    };
    const showAt = n => {
      clearTags();   // 꽃다발이 바뀌면 이름표도 모두 사라짐
      // 새 꽃다발이 자리 잡으면 이름표를 한꺼번에가 아니라 0.5~1.5초 간격으로 하나씩(최대 3개, 꽃이 모자라면 있는 만큼) 거품처럼 띄운다
      clearTimeout(burstTimer); let left = 3; const step = () => { if (!alive || left-- <= 0) return; spawnTag(); burstTimer = setTimeout(step, 500 + Math.random() * 1000); }; burstTimer = setTimeout(step, 800);
      if (n > 0 && n % scenes.length === 0) order = makeOrder(order[order.length - 1]);   // 한 바퀴가 끝나면 순서를 다시 섞음(같은 순서가 되풀이되지 않게)
      i = n % scenes.length; document.documentElement.dataset.introNow = order[i];   // 확인용: 지금 보이는 예시 번호
      const s = scenes[order[i]](), small = (s.obj.userData.count || 99) <= 6;   // 꽃 6송이 이하 = 송이다발
      const sc = BASE_SCALE * (1 + Math.random() * 0.2) * (small ? SMALL_BOOST : 1);   // 송이다발은 확대에 가중치
      // -60°~+20°: 계속 +방향으로 돌아서, 앞(풍성한 쪽)을 지나가는 시간이 길어지게
      s.obj.rotation.y = (-60 + Math.random() * 80) * Math.PI / 180; s.obj.scale.setScalar(sc); cur = s.obj;
      // 작게 보이는 꽃다발(키·폭이 기준보다 작은 것, 특히 종이가방)은 그만큼 화면 위쪽으로 올린다
      s.obj.position.y = 0; s.obj.updateMatrixWorld(true);
      const bx = new THREE.Box3().setFromObject(s.obj), h = bx.max.y - bx.min.y, w = bx.max.x - bx.min.x;
      let lift = Math.min(0.2, 0.6 * (Math.max(0, 1.08 - h) + 0.8 * Math.max(0, 0.7 - w)));   // 아주 작은 다발이 화면 위로 넘치지 않게 상한
      if (small) lift = SMALL_LIFT;   // 송이다발은 위로 올리지 않고 조금 내려서, 위쪽 말풍선에 꽃이 가리지 않게
      st.show(s.obj, { ...s.cam, sway: false, minDistance: 0.9, y: 0.5 * (1 - sc) + lift - (small ? 0 : 0.07) });   // 꽃다발은 포장 밑단(주름)이 생긴 만큼 조금 낮춤
    };
    const next = () => { if (dragging) return; showAt(i + 1); timer = setTimeout(next, 3000 + Math.random() * 2000); };   // 3~5초 간격
    // 꽃다발을 드래그하는 동안은 시간이 지나도 다른 꽃다발로 넘어가지 않고, 손을 떼면 1초쯤 뒤에 넘어간다
    const hold = () => { dragging = true; clearTimeout(timer); };
    const release = () => { if (!dragging) return; dragging = false; clearTimeout(timer); timer = setTimeout(next, 1000); };
    st.canvas.addEventListener('pointerdown', hold); addEventListener('pointerup', release); addEventListener('pointercancel', release);
    loadFlowerExamples().then(exs => {
      if (!alive || !exs.length) return;
      scenes = exs.map(ex => () => ({ obj: flowerObj(ex), cam: BIG }));
      keys = exs.map(ex => String(ex.name || '').split(/[\s-]/)[0]);   // 같은 종류 판별용: 이름의 첫 낱말(해바라기, 코스모스, …)
      order = makeOrder(null);
      document.documentElement.dataset.introOrder = order.join(',');   // 확인용: 이번에 짠 재생 순서
      const only = new URLSearchParams(location.search).get('ex');   // ?ex=3 → 개발 확인용: 그 예시 하나만 고정해서 보여 줌
      if (only != null){ order = exs.map((_, k) => k); showAt(+only || 0); return; }   // (?ex=번호: 고정 보기)
      showAt(0); timer = setTimeout(next, 4000);
    }).catch(e => { console.error(e); window.__showErr && window.__showErr('꽃다발 불러오기 실패: ' + (e && e.message || e)); });
    // ---- 꽃 이름표: 꽃다발이 도는 동안 작은 말풍선이 (색 없이) 꽃 이름을 달고 특정 꽃을 따라다닌다. 무작위로 나오고 동시에 최대 3개, 작아지지 않고 흐려지며 사라진다.
    let rcCache = null, rcT = 0; const canvasRect = () => { const n = performance.now(); if (!rcCache || n - rcT > 300){ rcCache = st.canvas.getBoundingClientRect(); rcT = n; } return rcCache; };   // 매 프레임 레이아웃을 읽지 않게 0.3초 동안 재사용
    const TAG_MAX = 3, tags = new Set(), V = new THREE.Vector3(), V2 = new THREE.Vector3();
    const toScreen = (head, bq) => {   // 꽃머리 → 화면 좌표(뷰포트 px) + 다발 가운데보다 앞쪽인지
      const r = canvasRect(); V.copy(head.pos); bq.localToWorld(V); const wp = V.clone();
      V.project(st.camera); V2.set(0, 0.5, 0); bq.localToWorld(V2);
      const front = wp.applyMatrix4(st.camera.matrixWorldInverse).z > V2.applyMatrix4(st.camera.matrixWorldInverse).z;
      return { x: r.left + (V.x + 1) / 2 * r.width, y: r.top + (1 - V.y) / 2 * r.height, front, r };
    };
    const clearTags = () => { for (const tg of tags) tg.el.dismiss(); tags.clear(); };
    const spawnTag = () => {
      if (!cur || tags.size >= TAG_MAX || dragging) return;
      const bq = cur.userData.bouquet, hs = cur.userData.heads; if (!bq || !hs || !hs.length) return;
      const used = [...tags], cand = [];
      for (const h of hs){
        if (used.some(u => u.h.name === h.name || u.h === h)) continue;
        const p = toScreen(h, bq), r = p.r;
        if (!p.front || p.x < r.left + 30 || p.x > r.right - 30 || p.y < r.top + 110 || p.y > r.bottom - 270) continue;   // 화면 안쪽, 위 막대·아래 버튼을 피한 곳
        if (used.some(u => Math.hypot(u.sx - p.x, u.sy - p.y) < 55)) continue;   // 다른 이름표와 겹치지 않게
        cand.push({ h, p });
      }
      if (!cand.length) return;
      const { h, p } = cand[Math.floor(Math.random() * cand.length)];
      // 이름표 자리: 구름은 꽃에서 조금 떨어진 위(화면 아래쪽 꽃이면 아래)에 두고, 공 사슬의 끝(작은 공)이 그 꽃 위에 닿는다. 오른쪽에 자리가 모자라면 왼쪽으로 비껴 앉는다.
      const estW = h.name.length * 12 + 24, off = estW * 0.25 + 12, dir = (p.x + off + estW / 2 <= p.r.right - 6) ? 1 : -1;
      const vdir = (p.y > p.r.top + p.r.height * 0.45) ? 1 : -1, voff = 60;   // vdir +1: 구름이 꽃 아래에 있고 공은 구름 위쪽에 달림
      // 큰 말풍선처럼 ··· 으로 먼저 나타났다가 넓어지며 글씨가 한 글자씩 나옴
      const el = bubble(h.name, { small: true }); el.classList.add('mini'); el.style.visibility = 'hidden'; ctx.root.append(el);
      requestAnimationFrame(() => { el.snapTo(p.x + dir * off, p.y + vdir * voff, p.x, p.y, vdir); el.style.visibility = ''; el.setMini(false); sfx.play('snapTick', sfx.tickGain); });   // 이름표가 나타날 때 틱
      tags.add({ el, h, dir, off, vdir, voff, born: performance.now(), life: 7500 + Math.random() * 3500, sx: p.x, sy: p.y });
    };
    // 이름표는 한꺼번에 몰리지 않고 거품처럼 하나씩 시간차를 두고 나온다: 1.0~2.2초(무작위)마다 하나씩(최대 TAG_MAX=3개까지). 떠 있는 시간도 7.5~11초로 제각각이라 사라지는 때도 어긋난다.
    let tagTimer = 0;
    const tagStep = () => { if (!alive) return; spawnTag(); tagTimer = setTimeout(tagStep, 1000 + Math.random() * 1200); };
    tagTimer = setTimeout(tagStep, 1000);
    const followTags = () => {
      if (!cur || !cur.userData.bouquet) return; const now = performance.now();
      for (const tg of [...tags]){
        const p = toScreen(tg.h, cur.userData.bouquet); tg.sx = p.x; tg.sy = p.y;
        if (now - tg.born > tg.life || !p.front || p.x < p.r.left + 20 || p.x > p.r.right - 20 || p.y < p.r.top + 50 || p.y > p.r.bottom - 220){ tg.el.dismiss(); tags.delete(tg); continue; }
        tg.el.setFollow(p.x + tg.dir * tg.off, p.y + tg.vdir * tg.voff, p.x, p.y, tg.vdir);
      }
    };
    // 캐릭터 예시가 화면 옆에서 불쑥 나왔다 들어감(꽃다발 없이): 14초마다 50% 확률(송이다발이 나오는 동안엔 ×1.8), 나올 때 30%는 두 명이 같이
    let peeker = null;
    const pk = new URLSearchParams(location.search).get('peek');   // ?peek=1: 확인용(자주 나옴), ?peek=top: 위에서 거꾸로 나오는 것만
    const goCollect = () => { resetCollect(); ctx.go('send-0-1-collect'); };   // 나온 캐릭터를 톡 누르면 함께 모으기(모집) 페이지로
    const peekOpts = pk == null ? { onTap: goCollect, period: 14000, chance: 0.5, max: 1, pairChance: 0, boost: () => ((cur && cur.userData.count) || 99) <= 6 ? 1.8 : 1 } :   // 송이다발(꽃 6송이 이하)이 나오는 동안만 등장 확률 ×1.8 (50% → 90%)
       { onTap: goCollect, period: 1200, chance: 1, ...(pk === 'top' ? { topChance: 1 } : {}) };
    loadCharacterExamples().then(cs => { if (alive) peeker = createPeeker(st, cs, peekOpts); }).catch(e => console.warn('캐릭터 예시 불러오기 실패', e));
    const offSpin = st.onFrame(dt => {
      followTags();
      const c = st.content; if (c) c.rotation.y += dt * 0.35;   // 드래그와 상관없이 계속 도는 전체 움직임
      if (cur && cur.userData.update) cur.userData.update(dt, performance.now() / 1000, st.controls.getAzimuthalAngle());   // 리본 꼬리·쪽지 움직임
    });

    // 하단: 박스 없이 버튼만 (밝은 글씨)
    const start = mode => { setMode(mode); ctx.go('send-1-flowers'); };
    const bottom = el('div', { class: 'onbg', style: { padding: '0 var(--gutter) calc(18px + env(safe-area-inset-bottom))', pointerEvents: 'auto' } },
      el('h2', { style: { textAlign: 'center', margin: '0 0 8px' } }, t('send.intro.ask')),
      el('div', { class: 'row' },
        el('button', { class: 'btn big', style: { flex: 1 }, onclick: () => start('single') }, t('send.intro.single'), el('small', { style: { display: 'block', fontWeight: 400, opacity: .7 } }, t('send.intro.singleSub'))),
        el('button', { class: 'btn big primary', style: { flex: 1 }, onclick: () => start('bouquet') }, t('send.intro.bouquet'), el('small', { style: { display: 'block', fontWeight: 400, opacity: .75 } }, t('send.intro.bouquetSub')))),
      el('div', { class: 'row', style: { justifyContent: 'space-between', marginTop: '8px', flexWrap: 'wrap', rowGap: '6px' } },   // 좁은 화면(폴드)에서는 두 줄로
        el('button', { class: 'btn ghost together', onclick: () => { resetCollect(); ctx.go('send-0-1-collect'); } }, t('send.intro.together')),
        el('button', { class: 'btn', style: { padding: '4px 10px' }, onclick: async () => { await copyText(location.href); toast(t('common.copied')); } }, ...ic('share', t('send.intro.share')))));
    ctx.root.append(bottom);
    const ro = new ResizeObserver(() => st.setInset(bottom.offsetHeight)); ro.observe(bottom);
    return () => { alive = false; clearTimeout(warmT); clearTimeout(burstTimer); if (peeker) peeker.dispose(); clearTimeout(tagTimer); for (const tg of tags) tg.el.remove(); tags.clear(); mo.disconnect(); clearTimeout(tipTimer); clearTimeout(timer); st.canvas.removeEventListener('pointerdown', hold); removeEventListener('pointerup', release); removeEventListener('pointercancel', release); offSpin(); ro.disconnect(); st.setInset(0); };
  },
};
