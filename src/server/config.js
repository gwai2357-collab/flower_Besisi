// 서버(Supabase) 연결 값. 둘 다 '공개용' 값이라 앱에 넣어도 된다(실제 권한은 DB 의 RLS 규칙이 막음, supabase/schema.sql).
//  Supabase 프로젝트를 만든 뒤: Project Settings → API 의 Project URL 과 anon public key 를 넣는다.
//  비어 있으면 서버 없이 예전처럼 긴 링크(#r=…)로 동작한다.
export const SUPABASE_URL = 'https://yywzlfxfnoulxtkukjtw.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_PeDNwT7zP0913R54SjDzDQ_SbD2m68S';   // 새 형식 공개 키(publishable)
