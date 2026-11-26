// 반짝이: 흰색 직사각형 도트를 가운데 한 칸 비우고 십자로 둘러놓은 모양(5×5 칸, 팔 길이 2칸).
// 크기가 제각각인 것이 한두 개씩, 자리를 바꿔 가며 톡 떴다 사라진다. 더하기(additive) 섞기라서 닿은 곳을 밝게 덧칠하는 오버레이 효과가 난다.
//  사용: const sp = createSparkles(st, (out) => { out.set(x, y, z); });   // out 에 월드 좌표를 써 주면 됨
//        매 프레임 sp.step(tm, on)   — on=false 면 숨김,  끝나면 sp.dispose()
import * as THREE from 'three';

const tex = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 5; const c = cv.getContext('2d'); c.fillStyle = '#fff';
  for (const [x, y] of [[2, 0], [2, 1], [2, 3], [2, 4], [0, 2], [1, 2], [3, 2], [4, 2]]) c.fillRect(x, y, 1, 1);   // (2,2) 가운데는 비움
  const t = new THREE.CanvasTexture(cv); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; return t;
})();

export function createSparkles(st, pickPoint, { count = 2, size = [0.022, 0.06], onPeak = null } = {}){   // onPeak: 반짝이가 가장 커지는 순간 한 번 부름(틱 소리 등)
  const list = [];
  for (let i = 0; i < count; i++){
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    m.renderOrder = 9; m.visible = false; st.scene.add(m);
    list.push({ m, born: -9, life: 1, size: size[0], wait: i * 0.7, peaked: false });
  }
  let scaleK = 1;   // 보는 크기에 맞춰 키울 때(setScale)
  return {
    setScale(k){ scaleK = k; },
    step(tm, on = true){
      for (const sp of list){
        if (!on){ sp.m.visible = false; continue; }
        const age = tm - sp.born;
        if (age > sp.life + sp.wait){
          pickPoint(sp.m.position); sp.size = size[0] + Math.random() * (size[1] - size[0]); sp.born = tm; sp.life = 0.7 + Math.random() * 0.7; sp.wait = Math.random() * 0.9; sp.peaked = false;
        }
        const k = age < 0 || age > sp.life ? 0 : Math.sin(Math.PI * age / sp.life);   // 0→1→0
        if (onPeak && !sp.peaked && k > 0.97){ sp.peaked = true; onPeak(); }
        sp.m.visible = k > 0.02; sp.m.scale.setScalar(sp.size * scaleK * (0.5 + 0.5 * k)); sp.m.quaternion.copy(st.camera.quaternion);
      }
    },
    dispose(){ list.forEach(sp => { st.scene.remove(sp.m); sp.m.geometry.dispose(); sp.m.material.dispose(); }); },
  };
}
