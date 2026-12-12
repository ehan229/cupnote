-- =====================================================================
-- CupNote · 纸上饮品单 — Supabase Postgres Schema & RLS Policies
-- 直接粘贴到 Supabase Dashboard -> SQL Editor 运行即可完成建表与权限配置
-- =====================================================================

create extension if not exists "pgcrypto";

-- 1. 用户档案表
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '饮品收藏家',
  avatar_emoji text not null default '☕',
  monthly_ai_used integer not null default 0,
  monthly_ai_month text not null default to_char(now(), 'YYYY-MM'),
  created_at timestamptz not null default now()
);

-- 注册自动创建 profile
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1), '饮品收藏家')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 2. 轻量豆单（自制咖啡复用）
create table if not exists public.beans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  roaster text,
  origin text,
  process text,
  roast_level text,
  flavor_notes text,
  status text not null default 'active' check (status in ('active', 'finished')),
  created_at timestamptz not null default now()
);

-- 3. 私密圈子
create table if not exists public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  invite_code text not null unique,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.circle_members (
  circle_id uuid not null references public.circles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);

-- 4. 饮品打卡主表
create table if not exists public.drinks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  source text not null check (source in ('homemade', 'cafe')),
  category text not null default 'coffee',
  name text not null,
  temp text not null default 'iced' check (temp in ('iced', 'hot')),
  rating_stamp text not null default 'like' check (rating_stamp in ('must_again', 'like', 'okay', 'avoid')),
  tasting_note text not null default '',
  photos jsonb not null default '[]'::jsonb,
  illustration_url text,
  sticker_style text check (sticker_style in ('cutout', 'watercolor')),
  illustration_status text not null default 'idle' check (illustration_status in ('idle', 'generating', 'ready', 'failed')),
  sweetness text,
  price numeric(10, 2),
  tags jsonb not null default '[]'::jsonb,
  recipe_notes text,
  -- 自制咖啡轻量扩展
  brew_method text,
  bean_id uuid references public.beans(id) on delete set null,
  bean_name text,
  brew_params jsonb,
  -- 店里轻量聚合
  store_name text,
  city_area text,
  -- 可见性
  visibility text not null default 'private' check (visibility in ('private', 'circle')),
  drank_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_drinks_user_drank on public.drinks(user_id, drank_at desc);
create index if not exists idx_drinks_store on public.drinks(user_id, store_name);

-- 5. 饮品与圈子关联（支持一条饮品同步到多个指定圈子）
create table if not exists public.drink_circles (
  drink_id uuid not null references public.drinks(id) on delete cascade,
  circle_id uuid not null references public.circles(id) on delete cascade,
  primary key (drink_id, circle_id)
);

-- 6. 圈子轻量点赞（干杯）与评论
create table if not exists public.drink_cheers (
  drink_id uuid not null references public.drinks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (drink_id, user_id)
);

create table if not exists public.drink_comments (
  id uuid primary key default gen_random_uuid(),
  drink_id uuid not null references public.drinks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- Row Level Security (RLS)
-- =====================================================================

alter table public.profiles enable row level security;
alter table public.beans enable row level security;
alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
alter table public.drinks enable row level security;
alter table public.drink_circles enable row level security;
alter table public.drink_cheers enable row level security;
alter table public.drink_comments enable row level security;

-- 辅助函数：判断当前用户是否在指定圈子内
create or replace function public.is_circle_member(target_circle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.circle_members
    where circle_id = target_circle_id
      and user_id = auth.uid()
  );
$$;

-- 辅助函数：判断当前用户是否可查看指定饮品
create or replace function public.can_view_drink(target_drink_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.drinks d
    where d.id = target_drink_id
      and (
        d.user_id = auth.uid()
        or (
          d.visibility = 'circle'
          and exists (
            select 1
            from public.drink_circles dc
            join public.circle_members cm on cm.circle_id = dc.circle_id
            where dc.drink_id = d.id
              and cm.user_id = auth.uid()
          )
        )
      )
  );
$$;

-- Profiles: 本人可读写；同圈成员可读昵称头像
create policy "profiles_select_self_or_circle" on public.profiles
  for select using (
    id = auth.uid()
    or exists (
      select 1
      from public.circle_members m1
      join public.circle_members m2 on m1.circle_id = m2.circle_id
      where m1.user_id = auth.uid() and m2.user_id = profiles.id
    )
  );

create policy "profiles_update_self" on public.profiles
  for update using (id = auth.uid());

-- Beans: 仅本人
create policy "beans_all_self" on public.beans
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Circles: 成员可见；任何登录用户可创建
create policy "circles_select_member" on public.circles
  for select using (public.is_circle_member(id) or created_by = auth.uid());

create policy "circles_insert_auth" on public.circles
  for insert with check (auth.uid() = created_by);

create policy "circles_delete_owner" on public.circles
  for delete using (created_by = auth.uid());

-- 通过邀请码加入圈子的安全 RPC（避免开放整张 circles 表的公开查询）
create or replace function public.join_circle_by_code(code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  found_circle_id uuid;
begin
  select id into found_circle_id
  from public.circles
  where upper(invite_code) = upper(trim(code))
  limit 1;

  if found_circle_id is null then
    raise exception '邀请码无效或圈子不存在';
  end if;

  insert into public.circle_members (circle_id, user_id)
  values (found_circle_id, auth.uid())
  on conflict do nothing;

  return found_circle_id;
end;
$$;

-- Circle Members
create policy "circle_members_select" on public.circle_members
  for select using (public.is_circle_member(circle_id));

create policy "circle_members_insert_self" on public.circle_members
  for insert with check (user_id = auth.uid());

create policy "circle_members_delete_self" on public.circle_members
  for delete using (user_id = auth.uid());

-- Drinks
create policy "drinks_select_visible" on public.drinks
  for select using (public.can_view_drink(id));

create policy "drinks_insert_self" on public.drinks
  for insert with check (user_id = auth.uid());

create policy "drinks_update_self" on public.drinks
  for update using (user_id = auth.uid());

create policy "drinks_delete_self" on public.drinks
  for delete using (user_id = auth.uid());

-- Drink Circles
create policy "drink_circles_select" on public.drink_circles
  for select using (public.is_circle_member(circle_id) or public.can_view_drink(drink_id));

create policy "drink_circles_modify_owner" on public.drink_circles
  for all using (
    exists (select 1 from public.drinks d where d.id = drink_id and d.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.drinks d where d.id = drink_id and d.user_id = auth.uid())
    and public.is_circle_member(circle_id)
  );

-- Cheers & Comments
create policy "drink_cheers_select" on public.drink_cheers
  for select using (public.can_view_drink(drink_id));

create policy "drink_cheers_insert" on public.drink_cheers
  for insert with check (user_id = auth.uid() and public.can_view_drink(drink_id));

create policy "drink_cheers_delete" on public.drink_cheers
  for delete using (user_id = auth.uid());

create policy "drink_comments_select" on public.drink_comments
  for select using (public.can_view_drink(drink_id));

create policy "drink_comments_insert" on public.drink_comments
  for insert with check (user_id = auth.uid() and public.can_view_drink(drink_id));

create policy "drink_comments_delete" on public.drink_comments
  for delete using (user_id = auth.uid());

-- =====================================================================
-- Storage Bucket（用于存储饮品实拍原图 & AI 水彩插画）
-- =====================================================================
insert into storage.buckets (id, name, public)
values ('drink-media', 'drink-media', true)
on conflict (id) do nothing;

create policy "drink_media_public_read" on storage.objects
  for select using (bucket_id = 'drink-media');

create policy "drink_media_auth_upload" on storage.objects
  for insert with check (
    bucket_id = 'drink-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "drink_media_owner_delete" on storage.objects
  for delete using (
    bucket_id = 'drink-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
