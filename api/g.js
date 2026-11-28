// Vercel 함수: 짧은 링크 /g/<id> (vercel.json 이 /g/:id → /api/g?id=:id 로 보냄)
//  카톡·메신저는 링크를 열 때 HTML 의 og 태그만 읽으므로, 선물마다 제목·설명·썸네일을 넣은 index.html 을 돌려준다.
//  앱은 주소의 /g/<id> 를 보고 서버에서 선물 내용을 받아 받기 화면을 연다(src/main.js). 없는·만료된 링크도 같은 페이지(앱이 상태 화면을 보여 줌).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../src/server/config.js';

const TEXT = {   // src/strings.ko.js ui.preview 와 같게
  gift: ['꽃이 도착했어요', '눌러서 받아 보세요'],
  reply: ['답례 꽃이 도착했어요', '보낸 마음에 답이 왔어요'],
  collect: ['함께 모은 꽃이 도착했어요', '여럿이 모은 꽃다발을 받아 보세요'],
  group: ['고마운 마음이 도착했어요', '함께해 준 모두에게 보내는 답례예요'],
  snap: ['고마운 마음이 사진으로 도착했어요', '감사 스냅을 열어 보세요'],
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let html = null;

export default async function handler(req, res){
  const id = String(req.query.id || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 32);
  const origin = `https://${req.headers['x-forwarded-host'] || req.headers.host}`;
  if (!html) html = readFileSync(join(process.cwd(), 'index.html'), 'utf8');
  let g = null;
  if (id && SUPABASE_URL && SUPABASE_ANON_KEY){
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_gift`, { method: 'POST', headers: { apikey: SUPABASE_ANON_KEY, ...(SUPABASE_ANON_KEY.startsWith('sb_') ? {} : { Authorization: `Bearer ${SUPABASE_ANON_KEY}` }), 'Content-Type': 'application/json' }, body: JSON.stringify({ gid: id }) });
      if (r.ok){ const rows = await r.json(); g = rows && rows[0] || null; }
    } catch (e) { /* 기본 미리보기로 */ }
  }
  let kind = g && g.kind;
  try { if (g && JSON.parse(Buffer.from(g.payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')).snapOnly) kind = 'snap'; } catch (e) { /* 그대로 */ }   // 스냅만 보내는 답례
  const [title, desc] = TEXT[kind] || (g ? TEXT.gift : ['꽃망울', '꽃을 꾸며 링크로 전해요']);
  const img = (g && g.thumb) || `${origin}/public/og.png`;
  const out = html
    .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`)
    .replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${esc(img)}">`)
    .replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${esc(`${origin}/g/${id}`)}">`);   // index.html 의 기본 주소를 이 링크 주소로
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300');
  res.status(200).send(out);
}
