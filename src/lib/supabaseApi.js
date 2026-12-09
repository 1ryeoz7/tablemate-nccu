import { supabase, isSupabaseConfigured } from './supabaseClient';

export { isSupabaseConfigured };

export async function getCloudCurrentUser() {
  if (!isSupabaseConfigured) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  let { data: profile } = await supabase
    .from('users')
    .select('*')
    .eq('user_id', user.id)
    .single();

  if (!profile) {
    const defaultNick = user.email?.split('@')[0] || '政大同學';
    const { data: created } = await supabase
      .from('users')
      .insert({
        user_id: user.id,
        nccu_email: user.email,
        nickname: defaultNick,
        department: '資訊管理學系',
        bio: '政大課伴新成員',
        line_id: '',
        ig_account: '',
      })
      .select()
      .single();
    profile = created;
  }
  return profile;
}

export async function updateMyContactInfo(userId, { line_id, ig_account }) {
  const { error } = await supabase
    .from('users')
    .update({ line_id: line_id.trim(), ig_account: ig_account.trim() })
    .eq('user_id', userId);
  return { ok: !error, error: error?.message };
}

export async function fetchTrack2CloudData(myUserId) {
  const [invitesRes, mutesRes] = await Promise.all([
    supabase
      .from('matches_invites')
      .select('*')
      .or(`sender_id.eq.${myUserId},receiver_id.eq.${myUserId}`)
      .order('created_at', { ascending: false }),
    supabase
      .from('mute_list')
      .select('*')
      .eq('owner_id', myUserId),
  ]);

  const invites = invitesRes.data || [];
  const mutes = mutesRes.data || [];

  const peerIds = [
    ...new Set([
      ...invites.map((i) => (i.sender_id === myUserId ? i.receiver_id : i.sender_id)),
      ...mutes.map((m) => m.target_id),
    ]),
  ];

  let usersMap = {};
  if (peerIds.length > 0) {
    const { data: peers } = await supabase
      .from('users')
      .select('user_id, nickname, department, bio, line_id, ig_account')
      .in('user_id', peerIds);
    (peers || []).forEach((u) => {
      usersMap[u.user_id] = u;
    });
  }

  return { invites, mutes, usersMap };
}

export async function respondCloudInvite(matchId, accept) {
  const { error } = await supabase
    .from('matches_invites')
    .update({ status: accept ? 'matched' : 'declined', is_muted: false })
    .eq('match_id', matchId);
  return { ok: !error, error: error?.message };
}

export async function muteCloudUser(ownerId, targetId, memo = '') {
  const { error } = await supabase
    .from('mute_list')
    .upsert({
      owner_id: ownerId,
      target_id: targetId,
      is_muted: true,
      private_memo: memo || '已開啟靜音折疊（關閉通知並收入折疊夾）',
    });
  return { ok: !error, error: error?.message };
}

export async function unmuteCloudUser(ownerId, targetId) {
  const { error } = await supabase
    .from('mute_list')
    .delete()
    .eq('owner_id', ownerId)
    .eq('target_id', targetId);
  return { ok: !error, error: error?.message };
}

export async function fetchCoursesAndMembers() {
  if (!isSupabaseConfigured) return { courses: [], membersByCourse: {} };
  const { data: coursesData } = await supabase.from('courses').select('*');
  const courses = coursesData || [];

  const { data: usersData } = await supabase
    .from('users')
    .select('user_id, nickname, department, bio');

  const membersByCourse = {};
  courses.forEach((c) => {
    membersByCourse[c.id] = (usersData || []).map((u) => ({
      id: u.user_id,
      name: u.nickname || '政大同學',
      department: u.department || '系級未填寫',
      bio: u.bio || '',
      tags: ['同課同學', '課伴互讚'],
    }));
  });

  return { courses, membersByCourse };
}

export async function fetchCourseThreads() {
  if (!isSupabaseConfigured) return {};
  const { data, error } = await supabase
    .from('course_threads')
    .select('*')
    .order('created_at', { ascending: false });

  if (error || !data) return {};
  const grouped = {};
  data.forEach((row) => {
    const cid = row.course_id;
    if (!grouped[cid]) grouped[cid] = [];
    grouped[cid].push({
      id: row.id,
      content: row.content,
      created_at: row.created_at ? new Date(row.created_at).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }) : '剛剛',
    });
  });
  return grouped;
}

export async function createCloudAnonymousThread(courseId, content) {
  if (!isSupabaseConfigured) return { ok: true };
  const { error } = await supabase
    .from('course_threads')
    .insert({ course_id: courseId, content });
  return { ok: !error, error: error?.message };
}

export async function sendCloudLikeInvite(senderId, receiverId, courseId = null) {
  if (!isSupabaseConfigured || !senderId || !receiverId) return { ok: true };
  const { error } = await supabase
    .from('matches_invites')
    .insert({
      sender_id: senderId,
      receiver_id: receiverId,
      course_id: courseId,
      status: 'pending',
      is_muted: false,
    });
  return { ok: !error, error: error?.message };
}
