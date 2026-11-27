// 캐릭터 작은 얼굴 아이콘: 캐릭터를 따로 작게(32px) 그려 픽셀 느낌 그대로 키워 쓴다(함께 모으기 자리 칸·함께 받기 이름 칩). 그리는 판은 하나를 같이 씀
import { charObj, THREE as T3 } from './previews.js';
let PR = null;
export function portrait(spec){
  try {
    if (!PR){ const r = new T3.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(32, 32, false);
      const sc = new T3.Scene(); sc.add(new T3.HemisphereLight('#fff6f2', '#d9c6cf', 1.5)); const dl = new T3.DirectionalLight('#ffffff', 1.5); dl.position.set(1, 2, 2.5); sc.add(dl);
      PR = { r, sc, cam: new T3.PerspectiveCamera(30, 1, 0.05, 20) }; }
    const o = charObj({ ...spec, pose: 0, hold: 0 }); PR.sc.add(o); o.updateMatrixWorld(true);
    const box = new T3.Box3().setFromObject(o), hp = o.userData.headPivot, V = new T3.Vector3(); if (hp) hp.getWorldPosition(V); else V.set(0, box.max.y * 0.7, 0);
    const lo = V.y - 0.16, hi = box.max.y + 0.02, cy = (lo + hi) / 2, d = (hi - lo) / 2 / Math.tan(15 * Math.PI / 180) * 1.05;   // 머리~귀끝이 꽉 차게
    PR.cam.position.set(0.08, cy + 0.02, d); PR.cam.lookAt(0, cy, 0); PR.r.render(PR.sc, PR.cam);
    const url = PR.r.domElement.toDataURL('image/png'); PR.sc.remove(o); return url;
  } catch (e){ return ''; }
}
