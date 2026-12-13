-- ==========================================================
-- TableMate 課伴 — 完整 MVP 定案版 Schema, RLS, RPC & Seed
-- 直接整段貼入 Supabase SQL Editor 執行即可完成建庫
-- ==========================================================
create extension if not exists pgcrypto;

-- 1. 使用者資料表（含頭貼與 LINE / IG 欄位）
create table if not exists public.users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nccu_email text unique not null check (nccu_email ~* '@(g\.)?nccu\.edu\.tw$'),
  nickname text not null,
  department text not null default '政治大學',
  avatar_url text default '',
  bio text default '',
  interests text[] default '{}',
  line_id text default '',
  ig_account text default '',
  account_status text not null default 'active' check (account_status in ('active', 'suspended')),
  created_at timestamptz default now()
);

-- 2. 課程總表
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

-- 3. 個人修課清單
create table if not exists public.user_courses (
  user_id uuid references public.users(user_id) on delete cascade,
  course_id uuid references public.courses(course_id) on delete cascade,
  joined_at timestamptz default now(),
  primary key (user_id, course_id)
);

-- 4. 單串匿名代號映射表（受 RLS 嚴格限閱，防 F12 肉搜）
create table if not exists public.thread_tokens (
  token_id uuid primary key default gen_random_uuid(),
  thread_id uuid not null,
  user_id uuid not null references public.users(user_id) on delete cascade,
  display_uuid text not null,
  unique (thread_id, user_id)
);

-- 5. 匿名課程討論串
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

-- 6. 配對與雙盲邀請檔（含 is_muted 靜音折疊標記）
create table if not exists public.matches_invites (
  match_id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.users(user_id) on delete cascade,
  receiver_id uuid not null references public.users(user_id) on delete cascade,
  source_type text not null check (source_type in ('card_like', 'double_blind')),
  status text not null default 'pending' check (status in ('pending', 'matched', 'declined')),
  is_muted boolean not null default false,
  created_at timestamptz default now()
);

-- 7. 靜音折疊名單（含私有備忘錄）
create table if not exists public.mute_list (
  muter_id uuid references public.users(user_id) on delete cascade,
  muted_id uuid references public.users(user_id) on delete cascade,
  private_memo text default '',
  created_at timestamptz default now(),
  primary key (muter_id, muted_id)
);

-- 8. 檢舉審核與敏感字庫
create table if not exists public.reports (
  report_id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.users(user_id) on delete cascade,
  target_post_id uuid not null references public.posts(post_id) on delete cascade,
  reason text not null default '社群檢舉',
  status text not null default 'pending' check (status in ('pending', 'folded_kept', 'deleted')),
  created_at timestamptz default now(),
  unique (reporter_id, target_post_id)
);

create table if not exists public.sensitive_keywords (
  keyword text primary key
);

-- 公開匿名貼文檢視表（隔離 user_id）
create or replace view public.anonymous_posts_view as
select
  p.post_id, p.thread_id, p.course_id, p.token_id,
  t.display_uuid, p.title, p.content,
  p.upvotes, p.downvotes, p.report_count, p.is_folded, p.created_at
from public.posts p
join public.thread_tokens t on p.token_id = t.token_id;

-- ==========================================================
-- RLS 權限設定
-- ==========================================================
alter table public.users enable row level security;
alter table public.courses enable row level security;
alter table public.user_courses enable row level security;
alter table public.thread_tokens enable row level security;
alter table public.posts enable row level security;
alter table public.matches_invites enable row level security;
alter table public.mute_list enable row level security;
alter table public.reports enable row level security;
alter table public.sensitive_keywords enable row level security;

drop policy if exists "users_read_all" on public.users;
create policy "users_read_all" on public.users for select to authenticated using (true);
drop policy if exists "users_manage_own" on public.users;
create policy "users_manage_own" on public.users for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "courses_read_all" on public.courses;
create policy "courses_read_all" on public.courses for select to authenticated using (true);

drop policy if exists "user_courses_read_all" on public.user_courses;
create policy "user_courses_read_all" on public.user_courses for select to authenticated using (true);
drop policy if exists "user_courses_own" on public.user_courses;
create policy "user_courses_own" on public.user_courses for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "tokens_read_own" on public.thread_tokens;
create policy "tokens_read_own" on public.thread_tokens for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "posts_read_enrolled" on public.posts;
create policy "posts_read_enrolled" on public.posts for select to authenticated
  using (exists (
    select 1 from public.user_courses uc
    where uc.user_id = auth.uid() and uc.course_id = posts.course_id
  ));

drop policy if exists "matches_read_involved" on public.matches_invites;
create policy "matches_read_involved" on public.matches_invites for select to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

drop policy if exists "mute_manage_own" on public.mute_list;
create policy "mute_manage_own" on public.mute_list for all to authenticated
  using (auth.uid() = muter_id) with check (auth.uid() = muter_id);

drop policy if exists "reports_insert_own" on public.reports;
create policy "reports_insert_own" on public.reports for insert to authenticated
  with check (auth.uid() = reporter_id);

-- ==========================================================
-- 核心 RPC 函式（原子性交易）
-- ==========================================================

-- 1. 衝堂檢查並加課
create or replace function public.enroll_course_safe(p_course_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_target_slots text[];
  v_conflict_name text;
begin
  select time_slots into v_target_slots from public.courses where course_id = p_course_id;
  select c.course_name into v_conflict_name
  from public.user_courses uc
  join public.courses c on uc.course_id = c.course_id
  where uc.user_id = auth.uid() and c.time_slots && v_target_slots
  limit 1;

  if v_conflict_name is not null then
    return jsonb_build_object('ok', false, 'error', '時段衝堂：與已選課程「' || v_conflict_name || '」重疊');
  end if;

  insert into public.user_courses(user_id, course_id) values (auth.uid(), p_course_id)
  on conflict do nothing;
  return jsonb_build_object('ok', true);
end;
$$;

-- 2. 隨需建課並檢查衝堂
create or replace function public.create_and_enroll_course_safe(
  p_course_code text,
  p_course_name text,
  p_professor text,
  p_time_slots text[],
  p_semester text default '115-1'
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_course public.courses;
  v_res jsonb;
begin
  if array_length(p_time_slots, 1) is null then
    return jsonb_build_object('ok', false, 'error', '請至少勾選一個固定上課時段');
  end if;

  insert into public.courses (semester, course_code, course_name, professor, time_slots, created_by)
  values (p_semester, trim(p_course_code), trim(p_course_name), trim(p_professor), p_time_slots, auth.uid())
  on conflict (semester, course_code, time_slots)
  do update set course_name = excluded.course_name
  returning * into v_course;

  v_res := public.enroll_course_safe(v_course.course_id);
  if not (v_res->>'ok')::boolean then
    return v_res;
  end if;

  return jsonb_build_object('ok', true, 'course', to_jsonb(v_course));
end;
$$;

-- 3. 匿名發文（動態 UUID + 敏感字遮蔽）
create or replace function public.create_anonymous_post_safe(
  p_course_id uuid,
  p_title text,
  p_content text
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_thread_id uuid := gen_random_uuid();
  v_token_id uuid;
  v_display_uuid text;
  v_clean_title text := trim(p_title);
  v_clean_content text := trim(p_content);
  v_filtered boolean := false;
  v_kw record;
begin
  if not exists (
    select 1 from public.user_courses where user_id = auth.uid() and course_id = p_course_id
  ) then
    return jsonb_build_object('ok', false, 'error', '請先加入此課程再發文');
  end if;

  for v_kw in select keyword from public.sensitive_keywords loop
    if position(v_kw.keyword in v_clean_title) > 0 or position(v_kw.keyword in v_clean_content) > 0 then
      v_filtered := true;
    end if;
    v_clean_title := replace(v_clean_title, v_kw.keyword, '***');
    v_clean_content := replace(v_clean_content, v_kw.keyword, '***');
  end loop;

  v_display_uuid := '匿名 #' || upper(substring(replace(gen_random_uuid()::text, '-', '') from 1 for 4));

  insert into public.thread_tokens (thread_id, user_id, display_uuid)
  values (v_thread_id, auth.uid(), v_display_uuid)
  returning token_id into v_token_id;

  insert into public.posts (thread_id, course_id, token_id, title, content)
  values (v_thread_id, p_course_id, v_token_id, v_clean_title, v_clean_content);

  return jsonb_build_object('ok', true, 'display_uuid', v_display_uuid, 'filtered', v_filtered);
end;
$$;

-- 4. 推 / 噓與自動折疊
create or replace function public.vote_post_safe(p_post_id uuid, p_action text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if p_action = 'upvote' then
    update public.posts set upvotes = upvotes + 1 where post_id = p_post_id;
  elsif p_action = 'downvote' then
    update public.posts
    set downvotes = downvotes + 1,
        is_folded = case when (downvotes + 1 - upvotes) >= 5 then true else is_folded end
    where post_id = p_post_id;
  else
    return jsonb_build_object('ok', false, 'error', '無效的操作');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- 5. 檢舉與自動折疊（檢舉 >= 3）
create or replace function public.report_post_safe(p_post_id uuid, p_reason text default '社群檢舉')
returns void language plpgsql security definer set search_path = public as $$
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

-- 6. 雙盲邀請（無每週上限，含靜音折疊判斷）
create or replace function public.send_double_blind_invite(p_target_token_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_target_user uuid;
  v_is_muted boolean;
begin
  select user_id into v_target_user from public.thread_tokens where token_id = p_target_token_id;
  if v_target_user is null then
    return jsonb_build_object('ok', false, 'error', '找不到該匿名發言者');
  end if;
  if v_target_user = auth.uid() then
    return jsonb_build_object('ok', false, 'error', '無法對自己發送邀請');
  end if;

  if exists (
    select 1 from public.matches_invites
    where ((sender_id = auth.uid() and receiver_id = v_target_user)
        or (sender_id = v_target_user and receiver_id = auth.uid()))
      and status <> 'declined'
  ) then
    return jsonb_build_object('ok', false, 'error', '你已對該同學送出過邀請或已配對');
  end if;

  select exists (
    select 1 from public.mute_list
    where muter_id = v_target_user and muted_id = auth.uid()
  ) into v_is_muted;

  insert into public.matches_invites(sender_id, receiver_id, source_type, status, is_muted)
  values (auth.uid(), v_target_user, 'double_blind', 'pending', v_is_muted);

  return jsonb_build_object('ok', true);
end;
$$;

-- 7. 同課卡片互讚（card_like）
create or replace function public.send_card_like_safe(p_target_user_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_reverse_id uuid;
  v_is_muted boolean;
begin
  if p_target_user_id = auth.uid() then
    return jsonb_build_object('ok', false, 'error', '無法對自己按讚');
  end if;

  select match_id into v_reverse_id
  from public.matches_invites
  where sender_id = p_target_user_id and receiver_id = auth.uid() and status = 'pending'
  limit 1;

  if v_reverse_id is not null then
    update public.matches_invites set status = 'matched', is_muted = false where match_id = v_reverse_id;
    return jsonb_build_object('ok', true, 'matched', true, 'message', '互讚成功！雙方已解鎖 LINE / IG。');
  end if;

  if exists (
    select 1 from public.matches_invites
    where sender_id = auth.uid() and receiver_id = p_target_user_id and status <> 'declined'
  ) then
    return jsonb_build_object('ok', false, 'error', '你已對這位同學送出過邀請或按讚');
  end if;

  select exists (
    select 1 from public.mute_list where muter_id = p_target_user_id and muted_id = auth.uid()
  ) into v_is_muted;

  insert into public.matches_invites(sender_id, receiver_id, source_type, status, is_muted)
  values (auth.uid(), p_target_user_id, 'card_like', 'pending', v_is_muted);

  return jsonb_build_object('ok', true, 'matched', false, 'message', '已送出同課卡片好感！若對方回讚將自動解鎖。');
end;
$$;

-- 8. 回應邀請（同意解鎖或靜默略過）
create or replace function public.respond_invite_safe(p_match_id uuid, p_accept boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  update public.matches_invites
  set status = case when p_accept then 'matched' else 'declined' end,
      is_muted = case when p_accept then false else is_muted end
  where match_id = p_match_id and receiver_id = auth.uid();
  return jsonb_build_object('ok', true);
end;
$$;

-- 9. 靜音折疊與私有備忘錄
create or replace function public.mute_user_safe(p_muted_id uuid, p_private_memo text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  insert into public.mute_list(muter_id, muted_id, private_memo)
  values (auth.uid(), p_muted_id, coalesce(nullif(trim(p_private_memo), ''), '已加入靜音折疊'))
  on conflict (muter_id, muted_id)
  do update set private_memo = excluded.private_memo;

  update public.matches_invites
  set is_muted = true
  where sender_id = p_muted_id and receiver_id = auth.uid() and status = 'pending';

  return jsonb_build_object('ok', true);
end;
$$;

-- ==========================================================
-- 預設敏感字庫與 115-1 課堂展示用課程 Seed Data
-- ==========================================================
insert into public.sensitive_keywords (keyword)
values ('白痴'),('白癡'),('智障'),('廢物'),('垃圾'),('去死'),('低能'),('腦殘'),('靠北'),('滾蛋')
on conflict do nothing;

insert into public.courses (semester, course_code, course_name, professor, time_slots)
values
  ('115-1', '306012001', '系統分析與設計', '陳教授', array['TUE_7', 'TUE_8']),
  ('115-1', '306008001', '資料結構', '林教授', array['MON_3', 'MON_4']),
  ('115-1', '041005001', '數位創新與創業實作', '吳教授', array['WED_11', 'WED_12', 'WED_13']),
  ('115-1', '302011001', '財務管理（測試衝堂用）', '王教授', array['TUE_8'])
on conflict do nothing;

grant select on public.anonymous_posts_view to authenticated;

