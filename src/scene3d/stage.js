// 3D 무대: 렌더러 + PS1 효과(낮은 해상도 + 디더링) + 카메라. 화면이 바뀌어도 하나만 살아 있고, 화면은 show()로 무엇을 보여줄지만 정한다.
// 배경색은 CSS 변수 --bg 를 읽는다(theme.css). 바꾼 뒤에는 stage.refreshBackground().
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PS1 as BOUQUET_SNAP } from './bouquet-v0.js';

// 화면 해상도(300)와 물체별 꼭짓점 흔들림(높을수록 덜 흔들림). 개발 패널에서 바꿈.
export const PS1_DEFAULT = { on: true, height: 420, snap: { bouquet: 550, parcel: 350, gift: 820 } };
export const SNAP = { bouquet: BOUQUET_SNAP, parcel: mkSnap(), gift: mkSnap() };
function mkSnap(){ return { uSnap: { value: 1 }, uRes: { value: new THREE.Vector2(320, 240) } }; }

export function createStage(host, opts = {}){
  const ps1 = { ...PS1_DEFAULT, snap: { ...PS1_DEFAULT.snap } };
  const canvas = document.createElement('canvas'); host.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: opts.preserve !== false })   /* 장면은 낮은 해상도 그림판에 그리고 마지막은 네모 한 장이라 화면 가장자리 부드럽게(MSAA)는 필요 없음 → 끄면 폰 GPU 메모리·대역폭이 줄어든다 */;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));   // 후처리 그림판 픽셀 수를 줄임(PS1 느낌이라 선명도 차이는 작고 폰에서 훨씬 가벼움)
  renderer.localClippingEnabled = true;   // 종이가방 아래로 빠진 줄기를 자르는 평면(꽃 생성기 꽃다발)
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.01, 50);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.06, enablePan: false, minDistance: 0.5, maxDistance: 5, maxPolarAngle: Math.PI * 0.55 });
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };   // 한 손가락 드래그 = 돌리기, 두 손가락 = 핀치 확대
  scene.add(new THREE.HemisphereLight('#fff6f2', '#f0d0d8', 1.3));
  const fill = new THREE.DirectionalLight('#ffffff', 0.6); fill.position.set(0, 0.4, 2); scene.add(fill);
  const sun = new THREE.DirectionalLight('#fff4e6', 2.0); sun.position.set(1.2, 2.6, 1.4); scene.add(sun);
  // 그림자: 꽃 생성기와 같은 해(sun)의 방향으로 진짜 그림자를 드리운다. 평소엔 꺼 두고, 필요한 화면(받기 바라보기)만 setGroundShadow(true)로 켠다.
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 6; Object.assign(sun.shadow.camera, { left: -1, right: 1, top: 1.2, bottom: -1, near: 0.5, far: 7 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.ShadowMaterial({ opacity: 0.2 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.visible = false; scene.add(ground);

  // PS1 후처리: 낮은 해상도로 그린 뒤 최근접으로 늘리고 바이어 디더링
  const rt = new THREE.WebGLRenderTarget(320, 240, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: rt.texture }, uSize: { value: new THREE.Vector2(320, 240) }, uLevels: { value: 32 },
      uBg: { value: new THREE.Color('#bce1da') }, tLogo: { value: null }, uLogoOn: { value: 0 }, uLogoRect: { value: new THREE.Vector4() }, uScreen: { value: new THREE.Vector2(1, 1) }, uLogoCol: { value: new THREE.Color('#170f12') } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse, tLogo; uniform vec2 uSize, uScreen; uniform float uLevels, uLogoOn; uniform vec3 uBg, uLogoCol; uniform vec4 uLogoRect; varying vec2 vUv;
      float bayer(vec2 p){ int x=int(mod(p.x,4.0)), y=int(mod(p.y,4.0)); int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return float(m[x+y*4])/16.0-0.5; }
      void main(){
        // 배경색 → 로고(선명한 원래 해상도) → 3D 물체 순으로 겹친다: 로고가 꽃·캐릭터 뒤에 가려진다(말풍선은 화면 위 DOM 이라 로고 위에 그려진다)
        vec4 s=texture2D(tDiffuse,vUv); vec3 base=uBg;
        if(uLogoOn>0.5){ vec2 q=(vec2(vUv.x*uScreen.x,(1.0-vUv.y)*uScreen.y)-uLogoRect.xy)/uLogoRect.zw;
          vec2 qs=q-vec2(0.0,2.0/uLogoRect.w);   // 얇은 짙은 그림자: 로고를 2px 아래로 옮겨 먼저 칠한다
          if(qs.x>=0.0&&qs.x<=1.0&&qs.y>=0.0&&qs.y<=1.0) base=mix(base,vec3(0.005,0.003,0.004),0.9*texture2D(tLogo,vec2(qs.x,1.0-qs.y)).a);
          if(q.x>=0.0&&q.x<=1.0&&q.y>=0.0&&q.y<=1.0) base=mix(base,uLogoCol,texture2D(tLogo,vec2(q.x,1.0-q.y)).a); }
        gl_FragColor=vec4(mix(base,s.rgb,s.a),1.0);
        #include <colorspace_fragment>
        float d=bayer(floor(vUv*uSize))/uLevels; gl_FragColor.rgb=floor((gl_FragColor.rgb+d)*uLevels+0.5)/uLevels; }`,
    depthTest: false, depthWrite: false });
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

  let W = 1, H = 1, inset = 0, heightNow = ps1.height;
  function sizePS1(){
    const h = heightNow, w = Math.max(16, Math.round(h * camera.aspect));
    rt.setSize(w, h); postMat.uniforms.uSize.value.set(w, h);
    for (const k of Object.keys(SNAP)) SNAP[k].uRes.value.set(Math.round(ps1.snap[k] * camera.aspect), ps1.snap[k]);
  }
  function resize(){
    W = host.clientWidth || 1; H = host.clientHeight || 1;
    postMat.uniforms.uScreen.value.set(W, H);
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.fov = W / H < 1 ? 46 : 35;
    applyInset(); sizePS1();
  }
  // 아래 패널이 가린 만큼 그림을 위로 올려서, 3D가 보이는 자리의 가운데에 오게 한다
  function applyInset(){
    if (inset > 0) camera.setViewOffset(W, H, 0, inset / 2, W, H); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(host); resize();

  let fitNow = 1, fitTarget = 1, bgObj = new THREE.Color('#bce1da'), logoAnchor = null;
  let content = null, contentOpts = {}, frozen = false, framesLeft = 0, listeners = [], t0 = performance.now();
  const clock = new THREE.Clock();
  function show(obj, o = {}){
    if (content){ scene.remove(content); content.traverse(x => x.geometry && x.geometry.dispose()); }
    content = obj; contentOpts = o; if (obj && !window.__t1st){ window.__t1st = Math.round(performance.now()); const sp = document.getElementById('splash'); if (sp){ sp.classList.add('off'); setTimeout(() => sp.remove(), 600); } }   // 처음 물체가 올라온 시각(확인용) + 처음 안내 문구는 걷어낸다
    if (obj){ obj.position.y = o.y ?? 0; scene.add(obj); }
    controls.minDistance = o.minDistance ?? 0.5;
    if (!o.keepCamera){ const tg = o.target || [0, 0.6, 0], cam = o.camera || [0.25, 0.8, 2.15]; controls.target.set(...tg); camera.position.set(...cam); controls.update(); }
    controls.enabled = o.controls !== false;
    controls.autoRotate = !!o.autoRotate; controls.autoRotateSpeed = o.autoRotate || 0;   // 저절로 도는 장면(진입·함께 모으기). 드래그해도 멈추지 않고, 놓으면 부드럽게 이어서 돈다
    fitNow = fitTarget = 1;
    framesLeft = 3;
  }
  // 라이브 모드(src/live.js): 휴대폰 기울기 -1~1 → 카메라가 대상 둘레로 좌우 ±15도·위아래 ±9도 살짝 돎(부드럽게 따라감)
  const live = { tx: 0, ty: 0, x: 0, y: 0, gain: 1 },   // gain: 화면마다 민감도(꽃 꾸미기는 더 크게)
  _lv = new THREE.Vector3(), _lp = new THREE.Vector3(), _lq = new THREE.Quaternion(), _ax = new THREE.Vector3();
  renderer.setAnimationLoop(() => {
    const dt = clock.getDelta(), t = clock.elapsedTime;
    if (Math.abs(live.tx - live.x) + Math.abs(live.ty - live.y) > 0.001){ const k = Math.min(1, dt * 6); live.x += (live.tx - live.x) * k; live.y += (live.ty - live.y) * k; framesLeft = Math.max(framesLeft, 2); }
    if (frozen && framesLeft <= 0) return;
    framesLeft--;
    if (content && contentOpts.sway !== false){ content.rotation.z = Math.sin(t * 0.7) * 0.012; content.rotation.y = (contentOpts.spin ?? 0) + Math.sin(t * 0.25) * 0.05; }
    if (content && contentOpts.fitable){ fitNow += (fitTarget - fitNow) * Math.min(1, dt * 6); content.scale.setScalar(fitNow); }   // 아래 패널을 내린 만큼 3D가 커짐
    const ud = content && content.userData;
    if (ud && ud.tagPivot){ ud.tagPivot.rotation.z = Math.sin(t * 1.4) * 0.16; ud.tagPivot.rotation.x = -0.1 + Math.sin(t * 1.1 + 0.6) * 0.08; }
    else if (ud && ud.noteMesh) ud.noteMesh.scale.setScalar(1 + Math.sin(t * 2.6) * 0.035);
    if (ud && ud.charAnim) ud.charAnim(t);
    if (ud && ud.autoUpdate && ud.update) ud.update(dt, t, controls.getAzimuthalAngle());       // 꽃 생성기 꽃다발: 리본 꼬리·쪽지 움직임
    if (ud && ud.autoBq && ud.bouquetUpdate) ud.bouquetUpdate(dt, t, controls.getAzimuthalAngle());   // 꽃다발을 든 캐릭터
    for (const f of listeners) f(dt, t);
    controls.update();
    if (logoAnchor){ const r = logoAnchor.getBoundingClientRect(), c = renderer.domElement.getBoundingClientRect(); postMat.uniforms.uLogoRect.value.set(r.left - c.left, r.top - c.top, r.width, r.height); }   // 그림판(캔버스) 기준 자리: PC 에서는 캔버스가 가운데 기둥에만 있어 화면 왼쪽과 어긋남
    const tilted = Math.abs(live.x) + Math.abs(live.y) > 0.002;
    if (tilted){ _lp.copy(camera.position); _lq.copy(camera.quaternion); _lv.copy(camera.position).sub(controls.target); _lv.applyAxisAngle(new THREE.Vector3(0, 1, 0), -live.x * 0.26 * live.gain); _ax.set(1, 0, 0).applyQuaternion(camera.quaternion); _lv.applyAxisAngle(_ax, -live.y * 0.16 * live.gain); camera.position.copy(controls.target).add(_lv); camera.lookAt(controls.target); }   // 그리는 동안만 기울임
    if (ps1.on){ scene.background = null; renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam); }   // 배경은 후처리에서 칠한다(로고를 물체 뒤에 두려고)
    else { scene.background = bgObj; renderer.render(scene, camera); }
    if (tilted){ camera.position.copy(_lp); camera.quaternion.copy(_lq); }   // 되돌림
  });

  // 탭(드래그가 아닌 짧은 누름)으로 물체 고르기
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); let downAt = null;
  function pick(e, objs){
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); return ray.intersectObjects(objs, true)[0] || null;
  }
  const tapHandlers = new Set(); let downT = 0;
  canvas.addEventListener('pointerdown', e => { downAt = [e.clientX, e.clientY]; downT = performance.now(); });
  canvas.addEventListener('pointerup', e => {
    if (!downAt) return; const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]); downAt = null;
    if (moved < 8 && performance.now() - downT < 350) for (const h of [...tapHandlers]) h(e);   // 복사본으로 돌린다: 이 탭이 화면을 바꾸면(예: 캐릭터를 눌러 다른 화면으로) 새 화면이 등록한 핸들러가 같은 탭을 또 받아 하단바가 내려가 있었다   // 짧은 터치만 탭(길게 눌러 끄는 건 제외)
  });

  const api = {
    // 땅 그림자 켜기/끄기: 켜면 content 안의 모든 메시가 그림자를 드리운다(content 를 바꾼 뒤에 부를 것)
    setGroundShadow(on){
      sun.castShadow = ground.visible = !!on;
      if (content) content.traverse(o => { if (o.isMesh) o.castShadow = !!on; });
      scene.traverse(o => { if (o.isMesh && o.material) o.material.needsUpdate = true; }); framesLeft = 3;
    },
    THREE, scene, camera, renderer, controls, canvas, ps1, show, pick, resize,
    get content(){ return content; },
    onFrame(f){ listeners.push(f); return () => { listeners = listeners.filter(x => x !== f); }; },
    onTap(h){ tapHandlers.add(h); return () => tapHandlers.delete(h); },
    setInset(px){ inset = px; applyInset(); },
    setFit(k){ fitTarget = k; framesLeft = 3; },
    // 지금 올려 둔 3D 물체가 화면에서 차지하는 영역(CSS px, 뷰포트 기준). 접힌 말풍선이 그 오른쪽 경계 옆에 떠 있게 하는 데 씀. 0.25초 동안 같은 값 재사용
    contentScreenBox(){
      const now = performance.now(); if (api.__cb && now - api.__cbAt < 250 && api.__cbFor === content) return api.__cb;
      let box = null; const r = canvas.getBoundingClientRect();
      if (content){
        const b3 = new THREE.Box3().setFromObject(content);
        if (!b3.isEmpty()){
          const v = new THREE.Vector3(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
          for (const x of [b3.min.x, b3.max.x]) for (const y of [b3.min.y, b3.max.y]) for (const z of [b3.min.z, b3.max.z]){
            v.set(x, y, z).project(camera); const sx = r.left + (v.x + 1) / 2 * r.width, sy = r.top + (1 - v.y) / 2 * r.height;
            x0 = Math.min(x0, sx); y0 = Math.min(y0, sy); x1 = Math.max(x1, sx); y1 = Math.max(y1, sy);
          }
          box = { x0, y0, x1, y1 };
        }
      }
      const out = { box, area: { left: r.left, top: r.top, right: r.right, bottom: r.bottom } };
      api.__cb = out; api.__cbAt = now; api.__cbFor = content; return out;
    },
    refreshBackground(){
      const c = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#bce1da';
      bgObj = new THREE.Color(c); scene.background = bgObj; postMat.uniforms.uBg.value.copy(bgObj); framesLeft = 3;
    },
    // 로고: 배경과 3D 물체 사이에 그린다. anchor(DOM 요소)의 자리·크기에 맞춰 매 프레임 따라간다. svg 는 검정 한 색 SVG 문자열(알파만 씀)
    setLogoColor(c){ postMat.uniforms.uLogoCol.value.set(c); framesLeft = 3; },
    setLiveTilt(x, y){ live.tx = x; live.ty = y; },
    setLiveGain(g){ live.gain = g; framesLeft = Math.max(framesLeft, 2); },   // 라이브 모드 민감도(1 = 기본)   // 라이브 모드 기울기(-1~1)
    showLogo(on){ postMat.uniforms.uLogoOn.value = on && postMat.uniforms.tLogo.value ? 1 : 0; framesLeft = 3; },   // 로고(와 그림자)를 잠깐 끄기: 장면을 이미지로 구울 때(tools/bake_splash.py)   // 흰 배경 위에서는 연한 회색 등으로
    setLogo({ svg, anchor, color = '#170f12' }){
      const img = new Image(); img.onload = () => {
        const cv = document.createElement('canvas'); cv.width = cv.height = 512; cv.getContext('2d').drawImage(img, 0, 0, 512, 512);
        const tex = new THREE.CanvasTexture(cv); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
        postMat.uniforms.tLogo.value = tex; postMat.uniforms.uLogoOn.value = 1; postMat.uniforms.uLogoCol.value.set(color); framesLeft = 3;
      };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); logoAnchor = anchor;
    },
    setPS1(o){ Object.assign(ps1, o, o.snap ? { snap: { ...ps1.snap, ...o.snap } } : {}); heightNow = ps1.height; for (const k in SNAP) SNAP[k].uSnap.value = ps1.on ? 1 : 0; sizePS1(); framesLeft = 3; },
    // 디더링이 풀리며 선명해지는 연출(받기 R0): 낮은 해상도 → 기본 해상도
    ditherIn(ms = 2400){
      const s = performance.now(); heightNow = 36;
      const off = api.onFrame(() => { const k = Math.min(1, (performance.now() - s) / ms); heightNow = Math.round(36 + (ps1.height - 36) * k * k); sizePS1(); if (k >= 1) off(); });
    },
    // 보이는 그림을 한두 프레임만 그리고 멈춤(스토리보드·스크린샷용)
    freeze(){ frozen = true; framesLeft = 4; },
    unfreeze(){ frozen = false; },
  };
  api.refreshBackground();
  return api;
}
