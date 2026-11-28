-- 꽃망울 서버 1단계: 짧은 링크(/g/<id>) + 링크 미리보기 썸네일.
-- Supabase 대시보드 → SQL Editor 에 붙여 넣고 실행(한 번만).

-- 선물: payload 는 앱의 encodeGift() 값(예전 #r= 링크와 같은 형식) 그대로
create table if not exists public.gifts (
  id         text primary key check (id ~ '^[A-Za-z0-9]{10,32}$'),
  payload    text not null check (char_length(payload) < 200000),
  kind       text not null default 'gift' check (kind in ('gift','reply','group','collect')),
  thumb      text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '180 days'
);
alter table public.gifts enable row level security;

-- 누구나(로그인 없이) 만들 수 있고, id 를 아는 사람은 만료 전까지 읽을 수 있다(get_gift). 고치기·지우기는 막음(받은 사람이 바꿔치기 못 하게)
drop policy if exists "gifts insert" on public.gifts;
create policy "gifts insert" on public.gifts for insert to anon, authenticated with check (true);
-- 새 프로젝트는 표 권한을 자동으로 주지 않으므로 '새로 만들기'만 직접 허용(읽기·고치기·지우기 권한은 주지 않음)
grant insert on public.gifts to anon, authenticated;
-- 읽기는 표를 직접 못 하게(select 규칙 없음 → 통째로 긁어 가기 불가). id 하나로 한 건만 꺼내는 함수로만 읽는다
create or replace function public.get_gift(gid text)
returns table (payload text, kind text, thumb text)
language sql stable security definer set search_path = public as $$
  select g.payload, g.kind, g.thumb from public.gifts g where g.id = gid and g.expires_at > now();
$$;
revoke all on function public.get_gift(text) from public;
grant execute on function public.get_gift(text) to anon, authenticated;

-- 썸네일 저장소: 공개 읽기(카톡이 가져가야 함), 누구나 새로 올리기만(덮어쓰기·지우기 안 됨)
insert into storage.buckets (id, name, public) values ('thumbs', 'thumbs', true) on conflict (id) do nothing;
drop policy if exists "thumbs insert" on storage.objects;
create policy "thumbs insert" on storage.objects for insert to anon, authenticated with check (bucket_id = 'thumbs');
