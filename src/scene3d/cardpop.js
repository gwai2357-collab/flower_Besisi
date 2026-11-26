// 크레딧 카드 팝업: 위에서 작게 내려오며 커지다가 가운데서 펼쳐지는 3D 편지 카드(편지 화면과 같은 카드). 화면 위에 따로 얹은 투명 캔버스에 PS1 효과(낮은 해상도 + 디더링 + 꼭짓점 흔들림)로 그린다.
import { t } from '../strings.js';
import * as THREE from 'three';
import { makeLetter, CW, CH } from './letter.js';
import { LOGO_SVG } from '../logo.js';

const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
export const LINK_URL = 'https://www.instagram.com/new___heon_?fqnt=MTc5OGVnb2Q3OW50OQ%3D%3D&utm_source=qr';
const LINK = { x0: 96, y0: 160, x1: 416, y1: 216 };   // 편지 그림 안에서 버튼 자리(512×708 기준)
const FONT = '"DOSSaemmul", "Nanum Myeongjo", "AppleMyungjo", Georgia, serif';

// 펼친 카드 한 장(512×708)에 올릴 그림: 로고 + 크레딧 + 한 마디. 편지지 색은 letterCanvas 가 먼저 칠하므로 여기는 투명 배경.
function creditsImage(logoImg, done, pressed = false){
  const c = document.createElement('canvas'); c.width = 512; c.height = 708; const x = c.getContext('2d');
  x.fillStyle = '#2a1e18'; x.textAlign = 'center'; x.textBaseline = 'top';
  if (logoImg) x.drawImage(logoImg, 216, 26, 80, 80);
  x.font = `32px ${FONT}`;
  x.fillText(t('ui.credits.txt01'), 256, 120);
  // @계정 은 누르는 입체 버튼: 아래 두꺼운 그림자(눌리는 두께) + 위쪽 밝은 테두리 + 아래쪽 어두운 면 + 모서리 계단
  const { x0, y0, x1 } = LINK, yb = LINK.y1 - 8;   // yb: 버튼 윗면의 아래 끝
  const step = (c, a, b, w, h, k) => { x.fillStyle = c; x.fillRect(a + k, b, w - 2 * k, h); x.fillRect(a, b + k, w, h - 2 * k); };
  step('#a99a8e', x0, y0 + 8, x1 - x0, yb - y0, 6);          // 바닥 그림자(두께)
  x.save(); x.translate(0, pressed ? 6 : 0);   // 눌리면 버튼 윗면이 바닥 그림자 쪽으로 내려앉음
  step('#1a1210', x0, y0, x1 - x0, yb - y0, 6);               // 바깥 윤곽
  step('#8a7a70', x0 + 3, y0 + 3, x1 - x0 - 6, yb - y0 - 6, 5);   // 밝은 윗면 테두리
  step('#2a1e18', x0 + 3, y0 + 7, x1 - x0 - 6, yb - y0 - 14, 4);   // 어두운 안쪽 면
  x.fillStyle = '#ffffff'; x.fillText('@new___heon_', 276, y0 + 9);
  // 인스타그램을 떠올리게 하는 사각형 + 원 + 점(9×9 칸 픽셀 그림)
  ['.1111111.', '11.....11', '1..111.11', '1.1...1.1', '1.1...1.1', '1.1...1.1', '1..111..1', '11.....11', '.1111111.'].forEach((row, j) => [...row].forEach((v, i) => { if (v === '1') x.fillRect(x0 + 18 + i * 4, y0 + 6 + j * 4, 4, 4); }));
  x.restore(); x.fillStyle = '#2a1e18';
  [t('ui.credits.txt02'), t('ui.credits.txt03'), t('ui.credits.txt04')].forEach((l, i) => x.fillText(l, 256, 232 + i * 36));
  x.font = `24px ${FONT}`; x.fillStyle = 'rgba(42,30,24,.7)'; x.fillText(t('ui.credits.txt05'), 256, 392);
  x.fillStyle = '#2a1e18';
  [t('ui.credits.txt06'), t('ui.credits.txt07'), t('ui.credits.txt08')].forEach((l, i) => x.fillText(l, 256, 440 + i * 40));
  c.complete = true; done(c);   // letterCanvas 는 .complete 인 그림을 그대로 그림 (바로 그려서 눌림이 즉시 보임)
}

export function createCardPop(){
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:81;display:none;image-rendering:pixelated;touch-action:none';
  document.body.append(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false, premultipliedAlpha: true });
  renderer.setPixelRatio(1); renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.01, 5);
  const rt = new THREE.WebGLRenderTarget(240, 320, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: rt.texture }, uSize: { value: new THREE.Vector2(240, 320) }, uLevels: { value: 32 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uSize; uniform float uLevels; varying vec2 vUv;
      float bayer(vec2 p){ int x=int(mod(p.x,4.0)), y=int(mod(p.y,4.0)); int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return float(m[x+y*4])/16.0-0.5; }
      void main(){ vec4 s=texture2D(tDiffuse,vUv); gl_FragColor=vec4(s.rgb,1.0);
        #include <colorspace_fragment>
        float d=bayer(floor(vUv*uSize))/uLevels; vec3 c=floor((gl_FragColor.rgb+d)*uLevels+0.5)/uLevels; gl_FragColor=vec4(c*s.a,s.a); }`,
    depthTest: false, depthWrite: false, transparent: false });
  postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat));

  const letter = makeLetter({ text: '', paper: '#fbf7ee' });
  const g = new THREE.Group(); letter.group.position.y = -CH / 2; g.add(letter.group); scene.add(g);
  letter.open(0);
  // 표지: 꽃다발 속 카드와 같은 'for you' 면
  const cvc = document.createElement('canvas'); cvc.width = 512; cvc.height = 352; { const x = cvc.getContext('2d');
    x.fillStyle = '#fbf7ee'; x.fillRect(0, 0, 512, 352); x.strokeStyle = '#d2c3ae'; x.lineWidth = 10; x.strokeRect(24, 24, 464, 304);
    x.fillStyle = '#6b5a4e'; x.textAlign = 'center'; x.font = 'italic 600 88px Georgia, serif'; x.fillText('for you', 256, 200); }
  const coverTex = new THREE.CanvasTexture(cvc); coverTex.colorSpace = THREE.SRGBColorSpace; coverTex.magFilter = THREE.NearestFilter;
  letter.group.traverse(o => { if (o.isMesh && o.material && !o.material.map){ o.material.map = coverTex; o.material.color.set('#ffffff'); o.material.needsUpdate = true; } });
  let logo = null;
  const im = new Image(); im.onload = () => { logo = im; refreshPaper(); }; im.src = 'data:image/svg+xml;utf8,' + encodeURIComponent(LOGO_SVG);
  let pressed = false;
  function refreshPaper(){ creditsImage(logo, img => letter.setPaper({ text: '', paper: '#fbf7ee', drawing: img }), pressed); }
  (document.fonts ? document.fonts.load('32px "DOSSaemmul"').catch(() => {}) : Promise.resolve()).then(() => refreshPaper());

  function resize(){
    const W = innerWidth, H = innerHeight; renderer.setSize(W, H, false); camera.aspect = W / H;
    const h = 640, w = Math.max(16, Math.round(h * camera.aspect)); rt.setSize(w, h); postMat.uniforms.uSize.value.set(w, h);
    const tf = Math.tan(camera.fov * Math.PI / 360);
    const dH = (CH * 2 * 1.2) / (2 * tf), dW = (CW * 1.25) / (2 * tf * camera.aspect);   // 펼친 카드가 화면에 들어오는 거리
    camera.position.set(0, 0, Math.max(dH, dW)); camera.updateProjectionMatrix();
  }
  let state = 'closed', t0 = 0, raf = 0, onClosed = null;
  const frame = () => {
    const e = (performance.now() - t0) / 1000;
    if (state === 'opening'){
      const fly = ease(e / 0.55), open = ease((e - 0.5) / 0.8);
      g.scale.setScalar(0.25 + 0.75 * fly); g.position.y = CH * 2.2 * (1 - fly); g.rotation.z = (1 - fly) * 0.5; letter.open(open);
      if (e > 1.4) state = 'open';
    } else if (state === 'closing'){
      const shut = ease(e / 0.35), up = ease((e - 0.3) / 0.4);
      letter.open(1 - shut); g.scale.setScalar(1 - 0.75 * up); g.position.y = CH * 2.2 * up; g.rotation.z = up * 0.5;
      if (e > 0.75){ state = 'closed'; canvas.style.display = 'none'; cancelAnimationFrame(raf); onClosed && onClosed(); return; }
    }
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.clear(); renderer.render(postScene, postCam);
    raf = requestAnimationFrame(frame);
  };
  return {
    canvas,
    // 눌린 자리가 @계정 버튼이면 true (펼쳐진 뒤에만)
    // 버튼 위에서 누르는 동안 눌린 모양으로(손을 떼거나 벗어나면 원래대로)
    press(on){ if (pressed === on) return; pressed = on; if (state === 'open') refreshPaper(); },
    hitLink(e){
      if (state !== 'open') return false;
      const r = canvas.getBoundingClientRect(), ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, camera);
      for (const h of ray.intersectObject(letter.group, true)){
        if (!h.uv || !h.object.material.map || h.object.material.map === coverTex) continue;
        const cx = h.uv.x * 512, top = h.object === letter.group.children[0] ? false : true;   // 첫 자식 = 아래 절반(안쪽), 나머지 중 맵 있는 것 = 위 절반
        const cy = top ? (1 - (0.5 + 0.5 * h.uv.y)) * 708 : (1 - 0.5 * h.uv.y) * 708;
        return cx >= LINK.x0 && cx <= LINK.x1 && cy >= LINK.y0 && cy <= LINK.y1;
      }
      return false;
    },
    get isOpen(){ return state === 'opening' || state === 'open'; },
    open(){ if (state === 'opening' || state === 'open') return; resize(); canvas.style.display = 'block'; state = 'opening'; t0 = performance.now(); cancelAnimationFrame(raf); frame(); },
    close(cb){ if (state === 'closing' || state === 'closed') return; state = 'closing'; onClosed = cb; t0 = performance.now(); },
  };
}
