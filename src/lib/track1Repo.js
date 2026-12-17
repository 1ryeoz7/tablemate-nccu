import { supabase, isSupabaseEnabled } from './supabaseClient';
import {
  loadDB,
  enrollCourse as mockEnrollCourse,
  createAndEnrollCourse as mockCreateAndEnroll,
  createAnonymousPost as mockCreatePost,
  reactToPost as mockReactToPost,
  sendDoubleBlindInvite as mockSendDoubleBlindInvite,
} from './demoStore';

export const track1Repo = {
  // 1. 取得全部課程與使用者已修課程 ID
  async getCoursesAndMine(userId) {
    if (!isSupabaseEnabled) {
      const db = loadDB();
      const myCourseIds = db.userCourses
        .filter((uc) => uc.user_id === userId)
        .map((uc) => uc.course_id);
      return { courses: db.courses, myCourseIds };
    }

    const [{ data: courses, error: cErr }, { data: mine, error: mErr }] = await Promise.all([
      supabase.from('courses').select('*').order('course_code'),
      supabase.from('user_courses').select('course_id').eq('user_id', userId),
    ]);

    if (cErr) throw new Error(cErr.message);
    if (mErr) throw new Error(mErr.message);

    return {
      courses: courses || [],
      myCourseIds: (mine || []).map((r) => r.course_id),
    };
  },

  // 2. 加課並執行衝堂互斥檢查（對應 schema.sql: enroll_course_safe）
  async enrollCourse(userId, courseId) {
    if (!isSupabaseEnabled) return mockEnrollCourse(userId, courseId);

    const { data, error } = await supabase.rpc('enroll_course_safe', {
      p_course_id: courseId,
    });
    if (error) return { ok: false, error: error.message };
    return data;
  },

  // 3. 隨需建課並檢查衝堂
  async createAndEnrollCourse(userId, form) {
    if (!isSupabaseEnabled) return mockCreateAndEnroll(userId, form);

    const { course_code, course_name, professor, time_slots } = form;
    if (!course_code.trim() || !course_name.trim() || !professor.trim() || time_slots.length === 0) {
      return { ok: false, error: '請完整填寫課碼、課名、教授並至少勾選一個上課時段。' };
    }

    const { data, error } = await supabase.rpc('create_and_enroll_course_safe', {
      p_course_code: course_code.trim(),
      p_course_name: course_name.trim(),
      p_professor: professor.trim(),
      p_time_slots: time_slots,
    });
    if (error) return { ok: false, error: error.message };
    return data;
  },

  // 4. 安全讀取匿名討論串（查 anonymous_posts_view + 自己的 thread_tokens，絕不接觸他人 user_id）
  async getCoursePosts(userId, courseId) {
    if (!courseId) return [];

    if (!isSupabaseEnabled) {
      const db = loadDB();
      return db.posts
        .filter((p) => p.course_id === courseId)
        .map((p) => {
          const token = db.threadTokens.find((t) => t.token_id === p.token_id);
          return {
            ...p,
            display_uuid: token?.display_uuid || '匿名 #0000',
            isMine: token?.user_id === userId,
          };
        });
    }

    const [{ data: posts, error: pErr }, { data: myTokens, error: tErr }] = await Promise.all([
      supabase
        .from('anonymous_posts_view')
        .select('*')
        .eq('course_id', courseId)
        .order('created_at', { ascending: false }),
      supabase.from('thread_tokens').select('token_id').eq('user_id', userId),
    ]);

    if (pErr) throw new Error(pErr.message);
    if (tErr) throw new Error(tErr.message);

    const myTokenIds = new Set((myTokens || []).map((t) => t.token_id));
    return (posts || []).map((p) => ({
      ...p,
      isMine: myTokenIds.has(p.token_id),
    }));
  },

  // 5. 匿名發文（配發獨立 UUID + 敏感字遮蔽）
  async createAnonymousPost(userId, courseId, title, content) {
    if (!isSupabaseEnabled) return mockCreatePost(userId, courseId, title, content);

    const { data, error } = await supabase.rpc('create_anonymous_post_safe', {
      p_course_id: courseId,
      p_title: title.trim(),
      p_content: content.trim(),
    });
    if (error) return { ok: false, error: error.message };
    return data;
  },

  // 6. 推 / 噓 / 檢舉（檢舉直接對接 schema.sql: report_post_safe）
  async reactToPost(postId, action) {
    if (!isSupabaseEnabled) {
      mockReactToPost(postId, action);
      return { ok: true };
    }

    if (action === 'report') {
      const { error } = await supabase.rpc('report_post_safe', {
        p_post_id: postId,
        p_reason: '社群檢舉',
      });
      return error ? { ok: false, error: error.message } : { ok: true };
    }

    const { data, error } = await supabase.rpc('vote_post_safe', {
      p_post_id: postId,
      p_action: action,
    });
    if (error) return { ok: false, error: error.message };
    return data || { ok: true };
  },

  // 7. 發送雙盲邀請（對接 schema.sql: send_double_blind_invite）
  async sendDoubleBlindInvite(userId, targetTokenId) {
    if (!isSupabaseEnabled) return mockSendDoubleBlindInvite(userId, targetTokenId);

    const { data, error } = await supabase.rpc('send_double_blind_invite', {
      p_target_token_id: targetTokenId,
    });
    if (error) return { ok: false, error: error.message };
    if (!data?.ok) return data;
    return {
      ok: true,
      message: '雙盲邀請已送出！若對方於 72 小時內同意，雙方將解鎖實名卡片。',
    };
  },

  // 8. 取得本週已送出之雙盲邀請（計算配額 3 次與顯示狀態）
  async getSentDoubleBlindInvites(userId) {
    if (!isSupabaseEnabled) {
      const db = loadDB();
      return db.matchesInvites.filter(
        (m) => m.sender_id === userId && m.source_type === 'double_blind'
      );
    }

    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await supabase
      .from('matches_invites')
      .select('match_id, status, created_at')
      .eq('sender_id', userId)
      .eq('source_type', 'double_blind')
      .gte('created_at', sevenDaysAgo)
      .order('created_at', { ascending: false });

    if (error) return [];
    return data || [];
  },

  // 9. 取得導覽列待確認邀請紅點數（僅計 pending，排除 suppressed）
  async getPendingInvitesCount(userId) {
    if (!isSupabaseEnabled) {
      const db = loadDB();
      return db.matchesInvites.filter(
        (m) => m.receiver_id === userId && m.status === 'pending'
      ).length;
    }

    const { count, error } = await supabase
      .from('matches_invites')
      .select('match_id', { count: 'exact', head: true })
      .eq('receiver_id', userId)
      .eq('status', 'pending');

    return error ? 0 : count || 0;
  },
};