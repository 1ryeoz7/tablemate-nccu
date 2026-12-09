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
