// 공유 썸네일: 템플릿 JSON(배치) + 캐릭터 + 꽃다발 → 1200×630 이미지 한 장. 무대와 따로 만든 작은 렌더러로 낮은 해상도(pixel 값)로 그린 뒤 확대하고 바이어 디더를 입힌다(핸드오프: docs/references/share-thumbnail-handoff).
import * as THREE from 'three';
import { makeCharacter } from './characters.js';
import { snappable } from './bouquet-v0.js';
import { giftBouquet, charFlowerObj, flowerObj } from './previews.js';
import { SNAP } from './stage.js';

const rad = d => d * Math.PI / 180;

export function createThumb(){
  const canvas = document.createElement('canvas'); canvas.width = 1200; canvas.height = 630;
  canvas.style.cssText = 'display:block;width:100%;height:100%;image-rendering:pixelated';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(1200, 630, false);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1200 / 630, 0.01, 50);
  scene.add(new THREE.HemisphereLight('#fffaf2', '#c9d6c4', 1.5));
  const key = new THREE.DirectionalLight('#fff4e6', 1.9); key.position.set(1.2, 2.2, 2.0); scene.add(key);
  const fill = new THREE.DirectionalLight('#ffffff', 0.5); fill.position.set(-1.5, 0.6, 1.5); scene.add(fill);
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(12, 4, 1.6), snappable(new THREE.MeshStandardMaterial({ color: '#9a7b6b', flatShading: true, roughness: 0.9 }), SNAP.bouquet)); scene.add(ledge);
  const charWrap = new THREE.Group(), bqWrap = new THREE.Group(), groupWrap = new THREE.Group(); scene.add(charWrap, bqWrap, groupWrap);   // groupWrap: 함께 모으기용(여러 캐릭터가 꽃다발을 들고 모인 모습)
  const rt = new THREE.WebGLRenderTarget(300, 158, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: rt.texture }, uSize: { value: new THREE.Vector2(300, 158) }, uLevels: { value: 16 }, uStrength: { value: 1 }, uOn: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSize; uniform float uLevels,uStrength,uOn; varying vec2 vUv;
      float bayer(vec2 p){ int x=int(mod(p.x,4.0)), y=int(mod(p.y,4.0)); int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return float(m[x+y*4])/16.0-0.5; }
      void main(){ gl_FragColor=vec4(texture2D(tDiffuse,vUv).rgb,1.0);
        #include <colorspace_fragment>
        if(uOn>0.5){ float d=bayer(floor(vUv*uSize))/uLevels*uStrength; gl_FragColor.rgb=floor((gl_FragColor.rgb+d)*uLevels+0.5)/uLevels; } }`,
    depthTest: false, depthWrite: false });
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

  let charObj = null, bqObj = null, groupData = null, groupFaces = [], groupBqs = [];   // 함께 모으기: A안 얼굴 빼꼼(캐릭터들) / B안 꽃다발만(다발들). 필요한 쪽만 처음 그릴 때 만든다
  const drop = (wrap, o) => { if (o){ wrap.remove(o); o.traverse(x => x.geometry && x.geometry.dispose()); } };
  const api = {
    canvas,
    // 캐릭터(spec)와 꽃다발({items, wrap})을 바꿔 끼운다
    setData({ spec, items, wrap, deco, group }){
      drop(charWrap, charObj); drop(bqWrap, bqObj); charObj = bqObj = null;
      [...groupFaces, ...groupBqs].forEach(o => drop(groupWrap, o)); groupFaces = []; groupBqs = []; groupData = null;
      if (group && group.length){ groupData = group; return; }   // 함께 모으기: [{ spec, ex(꽃다발 예시) }]
      if (spec){ charObj = makeCharacter({ ...spec, hold: 1, pose: 0 }); charWrap.add(charObj); }
      if (items) { bqObj = giftBouquet(items, wrap || 'paper', deco); bqWrap.add(bqObj); }
    },
    // crush: true 면 템플릿의 pixel·디더 그대로(뭉개기), false 면 T.plain 값(원본: 픽셀 안 깨지고 디더 없음)
    render(T, crush = true){
      const md = (crush ? T.crush : T.plain) || { pixel: crush ? 32 : 4, dither: crush ? { on: true, levels: 21, strength: 0.8 } : { on: true, levels: 16, strength: 1 } }, [W, H] = T.size, p = Math.max(1, md.pixel), w = Math.ceil(W / p), h = Math.ceil(H / p);   // 끔(기본): B·C 같은 거친 PS1 느낌, 켬: A 같은 굵은 픽셀
      rt.setSize(w, h); postMat.uniforms.uSize.value.set(w, h);
      const dz = md.dither; postMat.uniforms.uLevels.value = dz.levels; postMat.uniforms.uStrength.value = dz.strength; postMat.uniforms.uOn.value = dz.on ? 1 : 0;
      scene.background = new THREE.Color(T.bg);
      camera.position.set(0, T.camera.y, T.camera.dist); camera.lookAt(0, T.camera.y, 0); camera.updateProjectionMatrix();
      ledge.material.color.set(T.ledge.color); ledge.position.set(0, T.ledge.y - 2, 0.3); ledge.rotation.z = rad(T.ledge.tilt);
      const c = T.character; charWrap.visible = c.enabled !== false && !!charObj;
      charWrap.position.set(c.x, c.y, 0); charWrap.rotation.set(0, rad(c.yaw), rad(c.tilt)); charWrap.scale.setScalar(c.scale);
      if (charObj){
        const u = charObj.userData; u.poseN = Math.round(c.pose);
        charObj.userData.charAnim(c.poseT - u.phase);   // 포즈 안의 시각 poseT 에 맞춰 자세를 잡은 뒤 머리·상체를 템플릿 값만큼 더 기울인다
        u.headPivot.rotation.x += rad(c.headPitch); u.headPivot.rotation.y += rad(c.headYaw); u.headPivot.rotation.z += rad(c.headRoll);
        u.poseG.rotation.z += rad(c.lean);
        u.eyes.forEach(e => { e.scale.y = e.userData.sc; });   // 눈을 깜빡이는 순간(실눈)이 찍히지 않도록 늘 기본 눈
      }
      // 함께 모으기 썸네일: T.group 이 'faces'(A안 얼굴 빼꼼: 얼굴들이 화면 가득) 또는 'bouquets'(B안 꽃다발만: 배경색 위에 다발들이 둥둥)
      const mode = groupData ? (T.group || 'faces') : null;
      groupWrap.visible = !!mode;
      if (mode){
        charWrap.visible = false; ledge.visible = false;
        if (mode === 'faces' && !groupFaces.length) groupFaces = groupData.map((m, i) => { const o = charFlowerObj({ ...m.spec, hold: 1, pose: i % 4 }, m.ex, 0.5); groupWrap.add(o); return o; });   // 각자 자기가 보낸 꽃다발을 들고(얼굴을 가리지 않게 작게)
        if (mode === 'bouquets' && !groupBqs.length) groupBqs = groupData.map(m => { const o = flowerObj(m.ex); groupWrap.add(o); return o; });
        groupFaces.forEach(o => { o.visible = mode === 'faces'; }); groupBqs.forEach(o => { o.visible = mode === 'bouquets'; });
        const tn = Math.tan(rad(15)), asp = 1200 / 630;
        if (mode === 'faces'){
          // 한 줄로 바짝 붙어 아래에서 빼꼼: 머리 높이가 조금씩 다르고 고개를 살짝 기울임. 카메라는 머리 높이에 맞춰 얼굴이 화면을 가득 채우게
          const n = groupFaces.length, gap = 0.36; let hy = 0;
          groupFaces.forEach((o, i) => { const k = i - (n - 1) / 2, u = o.userData; o.scale.setScalar(1); o.position.set(k * gap, (i % 2 ? -0.05 : 0) + Math.sin(i * 1.7) * 0.02, -Math.abs(k) * 0.03); o.rotation.set(0, -k * 0.1, 0);
            u.charAnim(0.8 - u.phase); u.eyes.forEach(e => { e.scale.y = e.userData.sc; }); if (u.headPivot) u.headPivot.rotation.z += (i % 2 ? 0.12 : -0.1);
            o.updateMatrixWorld(true); const v = new THREE.Vector3(); (u.headPivot || o).getWorldPosition(v); hy += v.y / n; });
          const halfW = (n * gap) / 2 + 0.02, dist = halfW / (tn * asp);
          camera.position.set(0, hy + 0.2, 0.3 + dist); camera.lookAt(0, hy + 0.13, 0);
        } else {
          // 꽃다발만: 같은 키로 맞춰 나란히 둥둥(높이·기울기를 조금씩 다르게)
          const n = groupBqs.length, gap = Math.min(0.5, 2.8 / n);
          groupBqs.forEach((o, i) => { const k = i - (n - 1) / 2; o.scale.setScalar(1); o.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(o), h = Math.max(0.2, bb.max.y - bb.min.y);
            o.scale.setScalar(0.85 / h); o.position.set(k * gap, Math.sin(i * 2.1) * 0.06, -Math.abs(k) * 0.05); o.rotation.set(0, -0.6 + Math.sin(i * 1.3) * 0.5, (i % 2 ? 0.08 : -0.07)); });
          groupWrap.updateMatrixWorld(true); const gb = new THREE.Box3(); groupBqs.forEach(o => gb.expandByObject(o)); const gc = gb.getCenter(new THREE.Vector3()), gs = gb.getSize(new THREE.Vector3());
          const dist = Math.max(gs.y * 0.52 / tn, gs.x * 0.5 / (tn * asp)); camera.position.set(gc.x, gc.y, gb.max.z + dist); camera.lookAt(gc.x, gc.y, gc.z);
        }
      } else ledge.visible = true;
      const b = T.bouquet; bqWrap.visible = !!bqObj && !mode;
      bqWrap.position.set(b.x, b.y, 0); bqWrap.rotation.set(0, rad(b.yaw), rad(b.tilt)); bqWrap.scale.setScalar(b.scale);
      // 꼭짓점 흔들림 격자: 무대와 같은 값을 쓰는 물체라 그리는 동안만 바꾸고 돌려 놓는다
      const keep = SNAP.bouquet.uRes.value.clone(); SNAP.bouquet.uRes.value.set(Math.round(b.snap * W / H), b.snap);
      renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(postScene, postCam);
      SNAP.bouquet.uRes.value.copy(keep);
    },
    dispose(){ drop(charWrap, charObj); drop(bqWrap, bqObj); [...groupFaces, ...groupBqs].forEach(o => drop(groupWrap, o)); rt.dispose(); renderer.dispose(); canvas.remove(); },
  };
  return api;
}
