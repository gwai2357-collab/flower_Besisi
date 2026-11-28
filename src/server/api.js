// 서버(Supabase REST) 얇은 연결. 라이브러리 없이 fetch 로(앱에 빌드 과정이 없어서).
//  · saveGift(code, kind, thumbBlob): 썸네일을 저장소(thumbs/<id>.png)에 올리고 gifts 에 한 줄 → 짧은 링크 id
//  · loadGift(id): 짧은 링크로 열었을 때 선물 내용(code = 예전 #r= 값과 같은 형식)을 받아 옴
//  표는 supabase/schema.sql. 서버가 없거나 실패하면 부르는 쪽이 예전 긴 링크로 대신한다.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const serverOn = !!(SUPABASE_URL && SUPABASE_ANON_KEY);
// 새 형식 공개 키(sb_publishable_…)는 apikey 헤더로만(Authorization 에 넣으면 JWT 가 아니라 거절됨). 예전 anon 키(eyJ…)는 둘 다
const H = () => (SUPABASE_ANON_KEY.startsWith('sb_') ? { apikey: SUPABASE_ANON_KEY } : { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` });
const withTimeout = (p, ms = 9000) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

// 추측하기 어려운 짧은 id(영문·숫자 12자 ≈ 71비트)
export function newId(n = 12){
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', b = crypto.getRandomValues(new Uint8Array(n));
  return [...b].map(x => A[x % A.length]).join('');
}

export async function saveGift(code, kind = 'gift', thumbBlob = null){
  if (!serverOn) throw new Error('no server');
  const id = newId();
  let thumb = null;
  if (thumbBlob){   // 썸네일 실패는 넘어감(미리보기만 기본 그림이 됨)
    try {
      const r = await withTimeout(fetch(`${SUPABASE_URL}/storage/v1/object/thumbs/${id}.png`, { method: 'POST', headers: { ...H(), 'Content-Type': 'image/png', 'x-upsert': 'false' }, body: thumbBlob }));
      if (r.ok) thumb = `${SUPABASE_URL}/storage/v1/object/public/thumbs/${id}.png`;
    } catch (e) { /* 썸네일 없이 */ }
  }
  const r = await withTimeout(fetch(`${SUPABASE_URL}/rest/v1/gifts`, { method: 'POST', headers: { ...H(), 'Content-Type': 'application/json', Prefer: 'return=minimal' }, body: JSON.stringify({ id, payload: code, kind, thumb }) }));
  if (!r.ok) throw new Error('save ' + r.status);
  return id;
}

// 반환: { code, kind } | null(없음·만료) . 인터넷이 끊기면 예외
export async function loadGift(id){
  if (!serverOn) return null;
  const r = await withTimeout(fetch(`${SUPABASE_URL}/rest/v1/rpc/get_gift`, { method: 'POST', headers: { ...H(), 'Content-Type': 'application/json' }, body: JSON.stringify({ gid: id }) }));   // 표를 직접 읽지 않고 id 한 건만(schema.sql get_gift)
  if (!r.ok) throw new Error('load ' + r.status);
  const rows = await r.json(); return rows && rows[0] ? { code: rows[0].payload, kind: rows[0].kind } : null;
}
