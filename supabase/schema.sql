-- =========================================================
-- 빌려드립니다 — Supabase 스키마
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 하세요.
-- (여러 번 실행해도 안전하도록 작성했어요)
-- =========================================================

-- ---------- 프로필 ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  created_at timestamptz not null default now()
);

-- 회원가입 시 프로필 자동 생성 (가입 폼의 name 메타데이터 사용)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 물건 ----------
create table if not exists public.items (
  id bigint generated always as identity primary key,
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  category text not null,
  emoji text not null default '🏷️',
  image_url text,
  price_per_day integer not null check (price_per_day between 100 and 10000000),
  deposit integer not null default 0 check (deposit between 0 and 100000000),
  description text not null default '' check (char_length(description) <= 1000),
  region text not null default '' check (char_length(region) <= 40),
  status text not null default 'available' check (status in ('available','rented','hidden')),
  created_at timestamptz not null default now()
);
create index if not exists items_created_idx on public.items (created_at desc);
create index if not exists items_owner_idx on public.items (owner_id);

-- ---------- 대여 요청 ----------
create table if not exists public.rentals (
  id bigint generated always as identity primary key,
  item_id bigint not null references public.items(id) on delete cascade,
  borrower_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  start_date date not null,
  days integer not null check (days between 1 and 30),
  rental_fee integer not null,
  platform_fee integer not null,
  deposit integer not null,
  message text not null default '' check (char_length(message) <= 500),
  status text not null default 'requested'
    check (status in ('requested','accepted','rejected','cancelled','returned')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists rentals_borrower_idx on public.rentals (borrower_id);
create index if not exists rentals_owner_idx on public.rentals (owner_id);

-- 금액은 클라이언트가 보낸 값을 믿지 않고 서버에서 다시 계산해요
create or replace function public.rentals_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare it public.items;
begin
  select * into it from public.items where id = new.item_id;
  if not found then raise exception '존재하지 않는 물건이에요'; end if;
  if it.owner_id = auth.uid() then raise exception '내 물건은 빌릴 수 없어요'; end if;
  if it.status <> 'available' then raise exception '지금은 대여할 수 없는 물건이에요'; end if;
  if new.start_date < current_date then raise exception '시작일은 오늘 이후여야 해요'; end if;
  new.borrower_id  := auth.uid();
  new.owner_id     := it.owner_id;
  new.rental_fee   := it.price_per_day * new.days;
  new.platform_fee := round(it.price_per_day * new.days * 0.1);
  new.deposit      := it.deposit;
  new.status       := 'requested';
  return new;
end $$;

drop trigger if exists rentals_before_insert on public.rentals;
create trigger rentals_before_insert before insert on public.rentals
  for each row execute function public.rentals_before_insert();

-- 상태 변경은 이 함수로만 (허용된 사람·허용된 전이만 가능)
create or replace function public.set_rental_status(p_rental_id bigint, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare r public.rentals;
begin
  select * into r from public.rentals where id = p_rental_id for update;
  if not found then raise exception '요청을 찾을 수 없어요'; end if;

  if auth.uid() = r.owner_id and r.status = 'requested' and p_status in ('accepted','rejected') then
    null;
  elsif auth.uid() = r.owner_id and r.status = 'accepted' and p_status = 'returned' then
    null;
  elsif auth.uid() = r.borrower_id and r.status = 'requested' and p_status = 'cancelled' then
    null;
  else
    raise exception '할 수 없는 작업이에요';
  end if;

  if p_status = 'accepted' then
    if exists (select 1 from public.items where id = r.item_id and status <> 'available') then
      raise exception '이미 다른 사람에게 대여 중이에요';
    end if;
    update public.items set status = 'rented' where id = r.item_id;
    -- 같은 물건의 다른 대기 요청은 자동 거절
    update public.rentals set status = 'rejected', updated_at = now()
      where item_id = r.item_id and id <> r.id and status = 'requested';
  elsif p_status = 'returned' then
    update public.items set status = 'available' where id = r.item_id and status = 'rented';
  end if;

  update public.rentals set status = p_status, updated_at = now() where id = r.id;
end $$;

-- ---------- 리뷰 (반납 완료된 대여 1건당 1개) ----------
create table if not exists public.reviews (
  id bigint generated always as identity primary key,
  item_id bigint not null references public.items(id) on delete cascade,
  rental_id bigint not null unique references public.rentals(id) on delete cascade,
  reviewer_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text not null check (char_length(comment) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists reviews_item_idx on public.reviews (item_id);

-- ---------- 채팅 ----------
create table if not exists public.conversations (
  id bigint generated always as identity primary key,
  item_id bigint not null references public.items(id) on delete cascade,
  borrower_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (item_id, borrower_id)
);

create or replace function public.conversations_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare oid uuid;
begin
  select owner_id into oid from public.items where id = new.item_id;
  if oid is null then raise exception '존재하지 않는 물건이에요'; end if;
  if oid = auth.uid() then raise exception '내 물건에는 채팅을 시작할 수 없어요'; end if;
  new.borrower_id := auth.uid();
  new.owner_id := oid;
  return new;
end $$;

drop trigger if exists conversations_before_insert on public.conversations;
create trigger conversations_before_insert before insert on public.conversations
  for each row execute function public.conversations_before_insert();

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  conversation_id bigint not null references public.conversations(id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists messages_conv_idx on public.messages (conversation_id, created_at);

create or replace function public.messages_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  return new;
end $$;

drop trigger if exists messages_after_insert on public.messages;
create trigger messages_after_insert after insert on public.messages
  for each row execute function public.messages_after_insert();

create or replace function public.is_participant(p_conv bigint)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversations c
                 where c.id = p_conv and auth.uid() in (c.borrower_id, c.owner_id));
$$;

-- =========================================================
-- RLS (행 단위 보안)
-- =========================================================
alter table public.profiles      enable row level security;
alter table public.items         enable row level security;
alter table public.rentals       enable row level security;
alter table public.reviews       enable row level security;
alter table public.conversations enable row level security;
alter table public.messages      enable row level security;

drop policy if exists "profiles read"   on public.profiles;
drop policy if exists "profiles update" on public.profiles;
create policy "profiles read"   on public.profiles for select using (true);
create policy "profiles update" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "items read"   on public.items;
drop policy if exists "items insert" on public.items;
drop policy if exists "items update" on public.items;
drop policy if exists "items delete" on public.items;
create policy "items read"   on public.items for select using (status <> 'hidden' or owner_id = auth.uid());
create policy "items insert" on public.items for insert to authenticated with check (owner_id = auth.uid() and status = 'available');
create policy "items update" on public.items for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "items delete" on public.items for delete to authenticated using (owner_id = auth.uid());

drop policy if exists "rentals read"   on public.rentals;
drop policy if exists "rentals insert" on public.rentals;
create policy "rentals read"   on public.rentals for select to authenticated using (auth.uid() in (borrower_id, owner_id));
create policy "rentals insert" on public.rentals for insert to authenticated with check (true); -- 값은 트리거가 강제
-- update/delete 정책 없음 → set_rental_status() 로만 변경 가능

drop policy if exists "reviews read"   on public.reviews;
drop policy if exists "reviews insert" on public.reviews;
create policy "reviews read"   on public.reviews for select using (true);
create policy "reviews insert" on public.reviews for insert to authenticated with check (
  reviewer_id = auth.uid() and exists (
    select 1 from public.rentals r
    where r.id = rental_id and r.item_id = reviews.item_id
      and r.borrower_id = auth.uid() and r.status = 'returned'
  )
);

drop policy if exists "conv read"   on public.conversations;
drop policy if exists "conv insert" on public.conversations;
create policy "conv read"   on public.conversations for select to authenticated using (auth.uid() in (borrower_id, owner_id));
create policy "conv insert" on public.conversations for insert to authenticated with check (true); -- 트리거가 강제

drop policy if exists "msg read"   on public.messages;
drop policy if exists "msg insert" on public.messages;
create policy "msg read"   on public.messages for select to authenticated using (public.is_participant(conversation_id));
create policy "msg insert" on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and public.is_participant(conversation_id));

-- 테이블 접근 권한 (Data API 설정과 상관없이 동작하도록 명시. 실제 허용 범위는 위 RLS 정책이 결정)
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.items, public.reviews to anon, authenticated;
grant select, insert, update, delete on public.items to authenticated;
grant update on public.profiles to authenticated;
grant select, insert on public.rentals, public.reviews, public.conversations, public.messages to authenticated;
revoke update, delete on public.rentals from anon, authenticated;

grant execute on function public.set_rental_status(bigint, text) to authenticated;

-- 실시간 채팅
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; end $$;

-- =========================================================
-- 사진 저장소 (공개 읽기, 본인 폴더에만 업로드)
-- =========================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-images', 'item-images', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do nothing;

drop policy if exists "item images upload" on storage.objects;
drop policy if exists "item images delete" on storage.objects;
create policy "item images upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'item-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "item images delete" on storage.objects for delete to authenticated
  using (bucket_id = 'item-images' and (storage.foldername(name))[1] = auth.uid()::text);
