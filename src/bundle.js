// 작은 JSON 수백 개(꽃 종 100여 개, 예시 꽃다발·캐릭터·선물·스냅 예시)를 폴더마다 한 파일(_bundle.json)로 받아 쓴다.
// 폰에서는 요청 하나하나가 기다림이라 수백 번 받는 동안 첫 화면이 비어 있었다. 번들이 없거나 안에 없는 파일은 예전처럼 개별로 받는다.
// 번들은 tools/bundle_util.py(각 sync_*.py 가 끝에서 부름)가 만든다. 이 파일을 먼저 불러 두면 fetch 가 알아서 번들을 먼저 본다.
const orig = window.fetch.bind(window), cache = new Map();   // 폴더 주소 → 번들 내용(한 번만 받음)
if (!window.__bundleFetch){
  window.__bundleFetch = true;
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    const m = /^(.*\/(?:species|examples)\/)([^/?#]+\.json)(?:[?#].*)?$/.exec(url);
    if (!m || m[2] === '_bundle.json' || (init && init.method && init.method !== 'GET')) return orig(input, init);
    const dir = m[1], name = m[2];
    if (!cache.has(dir)) cache.set(dir, orig(dir + '_bundle.json').then(r => (r.ok ? r.json() : null)).catch(() => null));
    return cache.get(dir).then(b => (b && b[name] !== undefined ? new Response(JSON.stringify(b[name]), { status: 200, headers: { 'Content-Type': 'application/json' } }) : orig(input, init)));
  };
}
