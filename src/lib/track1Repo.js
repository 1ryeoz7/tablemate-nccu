import { supabase, isSupabaseEnabled } from './supabaseClient';
import {
  loadDB,
  saveDB,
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
    if (!isSupabaseEnabled) {
      const res = mockSendDoubleBlindInvite(userId, targetTokenId);
      if (res.ok) {
        return {
          ok: true,
          message: '雙盲邀請已送出！若對方於 72 小時內同意，雙方將解鎖實名與 LINE / IG 聯絡方式。',
        };
      }
      return res;
    }

    const { data, error } = await supabase.rpc('send_double_blind_invite', {
      p_target_token_id: targetTokenId,
    });
    if (error) return { ok: false, error: error.message };
    if (!data?.ok) return data;
    return {
      ok: true,
      message: '雙盲邀請已送出！若對方於 72 小時內同意，雙方將解鎖實名與 LINE / IG 聯絡方式。',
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

  // 9. 取得導覽列待確認邀請紅點數（僅計 pending 且排除已靜音折疊的邀請）
  async getPendingInvitesCount(userId) {
    if (!isSupabaseEnabled) {
      const db = loadDB();
      return db.matchesInvites.filter(
        (m) => m.receiver_id === userId && m.status === 'pending' && !m.is_muted
      ).length;
    }

    const { count, error } = await supabase
      .from('matches_invites')
      .select('match_id', { count: 'exact', head: true })
      .eq('receiver_id', userId)
      .eq('status', 'pending')
      .eq('is_muted', false);

    return error ? 0 : count || 0;
  },

  // 10. 取得同堂課同學的實名卡片（含互讚狀態與私有靜音備忘）
  async getSameCourseClassmates(userId, courseId) {
    if (!courseId) return [];

    if (!isSupabaseEnabled) {
      const db = loadDB();
      const muteEntries = db.muteList || db.blockList || [];
      const classmateIds = db.userCourses
        .filter((uc) => uc.course_id === courseId && uc.user_id !== userId)
        .map((uc) => uc.user_id);

      return db.users
        .filter((u) => classmateIds.includes(u.user_id))
        .map((u) => {
          const muteRecord = muteEntries.find(
            (m) =>
              (m.muter_id === userId && m.muted_id === u.user_id) ||
              (m.blocker_id === userId && m.blocked_id === u.user_id)
          );
          const matchRecord = db.matchesInvites.find(
            (m) =>
              (m.sender_id === userId && m.receiver_id === u.user_id) ||
              (m.sender_id === u.user_id && m.receiver_id === userId)
          );

          let relationStatus = 'none';
          if (matchRecord?.status === 'matched') {
            relationStatus = 'matched';
          } else if (matchRecord?.sender_id === userId && matchRecord?.status === 'pending') {
            relationStatus = 'liked_by_me';
          }

          return {
            user_id: u.user_id,
            nickname: u.nickname,
            department: u.department,
            bio: u.bio || '',
            interests: u.interests || [],
            isMuted: Boolean(muteRecord),
            privateMemo: muteRecord?.private_memo || '',
            relationStatus,
          };
        });
    }

    const [
      { data: enrollments, error: eErr },
      { data: myMutes },
      { data: myMatches },
    ] = await Promise.all([
      supabase
        .from('user_courses')
        .select('user_id, users(user_id, nickname, department, bio, interests)')
        .eq('course_id', courseId)
        .neq('user_id', userId),
      supabase.from('mute_list').select('muted_id, private_memo').eq('muter_id', userId),
      supabase
        .from('matches_invites')
        .select('sender_id, receiver_id, status')
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`),
    ]);

    if (eErr) throw new Error(eErr.message);

    return (enrollments || [])
      .map((row) => row.users)
      .filter(Boolean)
      .map((u) => {
        const muteRecord = (myMutes || []).find((m) => m.muted_id === u.user_id);
        const matchRecord = (myMatches || []).find(
          (m) =>
            (m.sender_id === userId && m.receiver_id === u.user_id) ||
            (m.sender_id === u.user_id && m.receiver_id === userId)
        );

        let relationStatus = 'none';
        if (matchRecord?.status === 'matched') {
          relationStatus = 'matched';
        } else if (matchRecord?.sender_id === userId && matchRecord?.status === 'pending') {
          relationStatus = 'liked_by_me';
        }

        return {
          ...u,
          interests: u.interests || [],
          isMuted: Boolean(muteRecord),
          privateMemo: muteRecord?.private_memo || '',
          relationStatus,
        };
      });
  },

  // 11. 送出同課實名卡片按讚（card_like），若對方已按讚則直接解鎖 matched
  async sendCardLike(userId, targetUserId) {
    if (!isSupabaseEnabled) {
      const db = loadDB();
      const muteEntries = db.muteList || db.blockList || [];
      const reverseInvite = db.matchesInvites.find(
        (m) => m.sender_id === targetUserId && m.receiver_id === userId && m.status === 'pending'
      );

      if (reverseInvite) {
        reverseInvite.status = 'matched';
        reverseInvite.is_muted = false;
        saveDB(db);
        return {
          ok: true,
          matched: true,
          message: '互讚成功！雙方已解鎖實名與 LINE / IG 聯絡方式，請前往「配對與聯絡解鎖」查看。',
        };
      }

      const alreadySent = db.matchesInvites.some(
        (m) => m.sender_id === userId && m.receiver_id === targetUserId
      );
      if (alreadySent) {
        return { ok: false, error: '你已對這位同學送出過邀請或按讚。' };
      }

      const isMutedByTarget = muteEntries.some(
        (m) =>
          (m.muter_id === targetUserId && m.muted_id === userId) ||
          (m.blocker_id === targetUserId && m.blocked_id === userId)
      );

      db.matchesInvites.push({
        match_id: `m_${Date.now()}`,
        sender_id: userId,
        receiver_id: targetUserId,
        source_type: 'card_like',
        status: 'pending',
        is_muted: isMutedByTarget,
        created_at: '剛剛',
      });
      saveDB(db);
      return {
        ok: true,
        matched: false,
        message: '已送出同課卡片好感！若對方也回讚，系統將自動解鎖彼此的 LINE / IG。',
      };
    }

    const { data, error } = await supabase.rpc('send_card_like_safe', {
      p_target_user_id: targetUserId,
    });
    if (error) return { ok: false, error: error.message };
    return data;
  },
};