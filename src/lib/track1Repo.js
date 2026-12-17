import { supabase, isSupabaseEnabled } from './supabaseClient';
import {
  loadDB,
  enrollCourse as mockEnrollCourse,
  createAndEnrollCourse as mockCreateAndEnroll,
  createAnonymousPost as mockCreatePost,
  reactToPost as mockReactToPost,
  getSameCourseClassmates as mockGetSameCourseClassmates,
  getPostComments as mockGetPostComments,
  createAnonymousComment as mockCreateAnonymousComment,
  reactToComment as mockReactToComment,
  sendCardLike as mockSendCardLike,
  sendDoubleBlindInvite as mockSendDoubleBlindInvite,
} from './demoStore';

export const track1Repo = {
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

  async enrollCourse(userId, courseId) {
    if (!isSupabaseEnabled) return mockEnrollCourse(userId, courseId);
    const { data, error } = await supabase.rpc('enroll_course_safe', { p_course_id: courseId });
    if (error) return { ok: false, error: error.message };
    return data;
  },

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
    return (posts || []).map((p) => ({ ...p, isMine: myTokenIds.has(p.token_id) }));
  },

  async getPostComments(userId, postId) {
    if (!isSupabaseEnabled) return mockGetPostComments(userId, postId);
    const [{ data: comments, error: cErr }, { data: myTokens, error: tErr }] =
      await Promise.all([
        supabase
          .from('anonymous_comments_view')
          .select('*')
          .eq('post_id', postId)
          .order('created_at', { ascending: true }),
        supabase.from('thread_tokens').select('token_id').eq('user_id', userId),
      ]);
    if (cErr) throw new Error(cErr.message);
    if (tErr) throw new Error(tErr.message);

    const myTokenIds = new Set((myTokens || []).map((token) => token.token_id));
    return (comments || []).map((comment) => ({
      ...comment,
      isMine: myTokenIds.has(comment.token_id),
    }));
  },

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

  async createAnonymousComment(userId, postId, content) {
    if (!isSupabaseEnabled) return mockCreateAnonymousComment(userId, postId, content);
    const { data, error } = await supabase.rpc('create_anonymous_comment_safe', {
      p_post_id: postId,
      p_content: content.trim(),
    });
    if (error) return { ok: false, error: error.message };
    return data;
  },

    async toggleCommentVote(commentId, userId, voteType) {
    if (!isSupabaseEnabled) {
      return mockReactToComment(commentId, voteType);
    }
    const { data, error } = await supabase.rpc('toggle_comment_vote_safe', {
      p_comment_id: commentId,
      p_user_id: userId,
      p_vote_type: voteType,
    });
    if (error) return { ok: false, error: error.message };
    return data || { ok: true };
  },

  async reactToComment(commentId, action) {
    if (!isSupabaseEnabled) {
      return mockReactToComment(commentId, action);
    }
    if (action === 'report') {
      const { data, error } = await supabase.rpc('report_comment_safe', {
        p_comment_id: commentId,
        p_reason: '社群檢舉',
      });
      if (error) return { ok: false, error: error.message };
      return data || { ok: true };
    }
    const { data, error } = await supabase.rpc('vote_comment_safe', {
      p_comment_id: commentId,
      p_action: action,
    });
    if (error) return { ok: false, error: error.message };
    return data || { ok: true };
  },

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

  async sendDoubleBlindInvite(userId, targetTokenId) {
    if (!isSupabaseEnabled) return mockSendDoubleBlindInvite(userId, targetTokenId);
    const { data, error } = await supabase.rpc('send_double_blind_invite', {
      p_target_token_id: targetTokenId,
    });
    if (error) return { ok: false, error: error.message };
    if (!data?.ok) return data;
    return {
      ok: true,
      message: '雙盲邀請已送出！若對方同意，雙方將解鎖實名與 LINE / IG 聯絡方式。',
    };
  },

  async getSentDoubleBlindInvites(userId) {
    if (!isSupabaseEnabled) {
      const db = loadDB();
      return db.matchesInvites.filter(
        (m) => m.sender_id === userId && m.source_type === 'double_blind'
      ).map((m) => ({ ...m, token_id: m.target_token_id || null }));
    }
    const { data, error } = await supabase
      .from('matches_invites')
      .select('match_id, status, created_at, target_token_id')
      .eq('sender_id', userId)
      .eq('source_type', 'double_blind')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return (data || []).map((invite) => ({
      ...invite,
      token_id: invite.target_token_id || null,
    }));
  },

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

  async getSameCourseClassmates(userId, courseId) {
    if (!courseId) return [];
    if (!isSupabaseEnabled) return mockGetSameCourseClassmates(userId, courseId);

    const [
      { data: enrollments, error: eErr },
      { data: myMutes, error: mErr },
      { data: myMatches, error: iErr },
    ] =
      await Promise.all([
        supabase
          .from('user_courses')
          .select('user_id, users(user_id, nickname, department, avatar_url, bio, interests)')
          .eq('course_id', courseId)
          .neq('user_id', userId),
        supabase.from('mute_list').select('muted_id, private_memo').eq('muter_id', userId),
        supabase
          .from('matches_invites')
          .select('match_id, sender_id, receiver_id, status')
          .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`),
      ]);

    if (eErr) throw new Error(eErr.message);
    if (mErr) throw new Error(mErr.message);
    if (iErr) throw new Error(iErr.message);

    const peers = (enrollments || []).map((row) => row.users).filter(Boolean);
    const matchedPeerIds = Array.from(
      new Set(
        peers
          .filter((peer) =>
            myMatches.some(
              (match) =>
                match.status === 'matched' &&
                ((match.sender_id === userId && match.receiver_id === peer.user_id) ||
                  (match.sender_id === peer.user_id && match.receiver_id === userId))
            )
          )
          .map((peer) => peer.user_id)
      )
    );
    let contactsById = {};
    if (matchedPeerIds.length > 0) {
      const { data: contacts, error: contactsError } = await supabase
        .from('users')
        .select('user_id, line_id, ig_account')
        .in('user_id', matchedPeerIds);
      if (contactsError) throw new Error(contactsError.message);
      contactsById = Object.fromEntries((contacts || []).map((contact) => [contact.user_id, contact]));
    }

    return peers.map((u) => {
        const muteRecord = (myMutes || []).find((m) => m.muted_id === u.user_id);
        const pairMatches = (myMatches || []).filter(
          (m) =>
            ((m.sender_id === userId && m.receiver_id === u.user_id) ||
              (m.sender_id === u.user_id && m.receiver_id === userId)) &&
            m.status !== 'declined'
        );
        const matched = pairMatches.find((m) => m.status === 'matched');
        const pending = pairMatches.find((m) => m.status === 'pending');
        const iLiked = pairMatches.some(
          (m) => m.sender_id === userId && m.status === 'pending'
        );

        return {
          ...u,
          interests: u.interests || [],
          isMuted: Boolean(muteRecord),
          privateMemo: muteRecord?.private_memo || '',
          match_status: matched ? 'matched' : pending ? 'pending' : 'none',
          is_matched: Boolean(matched),
          i_liked: iLiked,
          match_id: matched?.match_id || pending?.match_id || null,
          line_id: matched ? contactsById[u.user_id]?.line_id || '' : '',
          ig_account: matched ? contactsById[u.user_id]?.ig_account || '' : '',
        };
      });
  },

  async sendCardLike(userId, targetUserId) {
    if (!isSupabaseEnabled) return mockSendCardLike(userId, targetUserId);

    const { data, error } = await supabase.rpc('send_card_like_safe', {
      p_target_user_id: targetUserId,
    });
    if (error) return { ok: false, error: error.message };
    return data;
  },
};

