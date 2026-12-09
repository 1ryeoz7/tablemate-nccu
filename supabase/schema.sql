-- ==========================================
-- TableMate 課伴 — 核心資料表 (MVP 精簡定案版 D1-D8)
-- ==========================================

-- 1. 使用者資料檔 (D1)
create table if not exists public.users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nccu_email text unique not null check (nccu_email ~* '@(g\.)?nccu\.edu\.tw$'),
  nickname text not null,
  department text not null default '資訊管理學系',
  bio text default '',
  interests text[] default '{}',
  line_id text default '',
  ig_account text default '',
  account_status text not null default 'active' check (account_status in ('active', 'suspended')),
  created_at timestamptz default now()
);

-- 2. 課程總表 (D5) — 複合唯一鍵防止髒資料碎片化
create table if not exists public.courses (
  course_id uuid primary key default gen_random_uuid(),
  semester text not null default '115-1',
  course_code text not null,
  course_name text not null,
  professor text not null,
  time_slots text[] not null,
  created_by uuid references public.users(user_id),
  created_at timestamptz default now(),
  unique (semester, course_code, time_slots)
);

-- 3. 個人修課清單 (D1 關聯表)
create table if not exists public.user_courses (
  user_id uuid references public.users(user_id) on delete cascade,
  course_id uuid references public.courses(course_id) on delete cascade,
  joined_at timestamptz default now(),
  primary key (user_id, course_id)
);

-- 4. 單串匿名代號映射表 (受 RLS 嚴格限閱，前端無法直查他人 user_id)
create table if not exists public.thread_tokens (
  token_id uuid primary key default gen_random_uuid(),
  thread_id uuid not null,
  user_id uuid not null references public.users(user_id) on delete cascade,
  display_uuid text not null,
  unique (thread_id, user_id)
);

-- 5. 課程匿名討論串與留言 (D6)
create table if not exists public.posts (
  post_id uuid primary key default gen_random_uuid(),
  thread_id uuid not null default gen_random_uuid(),
  course_id uuid not null references public.courses(course_id) on delete cascade,
  token_id uuid not null references public.thread_tokens(token_id),
  title text,
  content text not null,
  upvotes int not null default 0,
  downvotes int not null default 0,
  report_count int not null default 0,
  is_folded boolean not null default false,
  created_at timestamptz default now()
);

-- 6. 配對與雙盲聯絡解鎖檔 (D2)
create table if not exists public.matches_invites (
  match_id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.users(user_id),
  receiver_id uuid not null references public.users(user_id),
  source_type text not null check (source_type in ('card_like', 'double_blind')),
  status text not null default 'pending' check (status in ('pending', 'matched', 'declined')),
  is_muted boolean not null default false,
  created_at timestamptz default now()
);

-- 7. 靜音折疊與私有社交備忘錄檔 (D8)
create table if not exists public.mute_list (
  owner_id uuid references public.users(user_id) on delete cascade,
  target_id uuid references public.users(user_id) on delete cascade,
  is_muted boolean not null default true,
  private_memo text default '',
  created_at timestamptz default now(),
  primary key (owner_id, target_id)
);

-- 8. 檢舉審核檔 (D4) 與 系統敏感字庫 (D7)
create table if not exists public.reports (
  report_id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.users(user_id),
  target_post_id uuid not null references public.posts(post_id) on delete cascade,
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'folded_kept', 'deleted')),
  created_at timestamptz default now(),
  unique (reporter_id, target_post_id)
);

create table if not exists public.sensitive_keywords (
  keyword text primary key
);

-- ==========================================
-- 安全隔離 View 與 RLS 權限規則
-- ==========================================
alter table public.thread_tokens enable row level security;
alter table public.mute_list enable row level security;
alter table public.matches_invites enable row level security;

create policy "Users can only view own thread tokens"
  on public.thread_tokens for select using (auth.uid() = user_id);

create or replace view public.anonymous_posts_view as
select
  p.post_id, p.thread_id, p.course_id, p.token_id,
  t.display_uuid, p.title, p.content,
  p.upvotes, p.downvotes, p.report_count, p.is_folded, p.created_at
from public.posts p
join public.thread_tokens t on p.token_id = t.token_id;

create policy "Users manage own mute list"
  on public.mute_list for all using (auth.uid() = owner_id);

create policy "Users view own matches"
  on public.matches_invites for select
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

-- ==========================================
-- 核心防禦 RPC（原子性 Transaction）
-- ==========================================

-- RPC 1：衝堂互斥加課檢查
create or replace function public.enroll_course_safe(p_course_id uuid)
returns jsonb language plpgsql security definer as $$
declare
  v_target_slots text[];
  v_conflict_name text;
begin
  select time_slots into v_target_slots from public.courses where course_id = p_course_id;
  select c.course_name into v_conflict_name
  from public.user_courses uc
  join public.courses c on uc.course_id = c.course_id
  where uc.user_id = auth.uid()
    and c.time_slots && v_target_slots
  limit 1;

  if v_conflict_name is not null then
    return jsonb_build_object('ok', false, 'error', '時段衝堂：與已選課程「' || v_conflict_name || '」重疊');
  end if;

  insert into public.user_courses(user_id, course_id) values (auth.uid(), p_course_id)
  on conflict do nothing;
  return jsonb_build_object('ok', true);
end;
$$;

-- RPC 2：匿名留言自動折疊（淨噓 >= 5 或 檢舉 >= 3）
create or replace function public.report_post_safe(p_post_id uuid, p_reason text)
returns void language plpgsql security definer as $$
begin
  insert into public.reports(reporter_id, target_post_id, reason)
  values (auth.uid(), p_post_id, p_reason) on conflict do nothing;

  update public.posts
  set report_count = (select count(*) from public.reports where target_post_id = p_post_id),
      is_folded = case
        when (select count(*) from public.reports where target_post_id = p_post_id) >= 3
          or (downvotes - upvotes) >= 5 then true
        else is_folded
      end
  where post_id = p_post_id;
end;
$$;

-- RPC 3：雙盲邀請與靜音折疊引擎
create or replace function public.send_double_blind_invite(p_target_token_id uuid)
returns jsonb language plpgsql security definer as $$
declare
  v_target_user uuid;
  v_weekly_count int;
  v_is_muted boolean;
begin
  select user_id into v_target_user from public.thread_tokens where token_id = p_target_token_id;
  if v_target_user = auth.uid() then
    return jsonb_build_object('ok', false, 'error', '無法對自己發送邀請');
  end if;

  select count(*) into v_weekly_count from public.matches_invites
  where sender_id = auth.uid() and source_type = 'double_blind'
    and created_at > now() - interval '7 days';
  if v_weekly_count >= 3 then
    return jsonb_build_object('ok', false, 'error', '本週雙盲邀請配額（3次）已用盡');
  end if;

  select coalesce((
    select is_muted from public.mute_list
    where owner_id = v_target_user and target_id = auth.uid()
  ), false) into v_is_muted;

  insert into public.matches_invites(sender_id, receiver_id, source_type, status, is_muted)
  values (auth.uid(), v_target_user, 'double_blind', 'pending', v_is_muted);

  return jsonb_build_object('ok', true, 'expires_in_hours', 24);
end;
$$;
