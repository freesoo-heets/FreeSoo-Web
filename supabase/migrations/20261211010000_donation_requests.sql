create table public.donation_requests (
  id uuid primary key,
  created_at timestamptz not null default now(),
  character_name text not null check (char_length(btrim(character_name)) between 1 and 80),
  contact text not null check (char_length(btrim(contact)) between 3 and 120),
  notes text not null default '' check (char_length(notes) <= 1000),
  items text[] not null,
  quantities integer[] not null,
  constraint donation_requests_valid_items check (
    cardinality(items) between 1 and 20
    and cardinality(items) = cardinality(quantities)
    and array_ndims(items) = 1 and array_ndims(quantities) = 1
    and array_position(items, null) is null and array_position(quantities, null) is null
    and items <@ array['장신구 · 투구', '장신구 · 벨트', '장신구 · 신발', '장신구 · 목걸이', '장신구 · 팔찌1', '장신구 · 팔찌2', '장신구 · 반지1', '장신구 · 반지2', '보호 반지', '마비 반지', '기본후원', '각성', '야망', '행운 목걸이 · 신규', '행운 목걸이 · 이월', '신비의신주 · 투구', '신비의신주 · 벨트', '신비의신주 · 신발', '피해증가', '피해감소']::text[]
    and 1 <= all(quantities) and 9999 >= all(quantities)
  )
);
alter table public.donation_requests enable row level security;
revoke all on public.donation_requests from public, anon, authenticated;
grant insert (id, character_name, contact, notes, items, quantities) on public.donation_requests to anon, authenticated;
grant select on public.donation_requests to authenticated;
create policy "Customers submit donation requests" on public.donation_requests
  for insert to anon, authenticated with check (true);
create policy "Site admins read donation requests" on public.donation_requests
  for select to authenticated using (
    exists (select 1 from public.site_admins where user_id = (select auth.uid()))
  );
create index donation_requests_created_at_idx on public.donation_requests (created_at desc);
