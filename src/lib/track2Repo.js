import { supabase, isSupabaseEnabled } from './supabaseClient';
import {
  loadDB,
  respondInvite as mockRespondInvite,
  muteUser as mockMuteUser,
  unmuteUser as mockUnmuteUser,
} from './demoStore';

export const track2Repo = {
  async getMatchCenterData(userId) {
    if (!isSupabaseEnabled) {
      const db = loadDB();
      const getUser = (id) => db.users.find((u) => u.user_id === id) || null;
      const myMutesRaw = (db.muteList || []).filter((m) => m.owner_id === userId);
      const myMutedIds = myMutesRaw.map((m) => m.target_id);

      const pendingInvites = db.matchesInvites
        .filter((m) => m.receiver_id === userId && m.status === 'pending' && !m.is_muted)
        .map((m) => ({
          ...m,
          sender: m.source_type === 'card_like' ? getUser(m.sender_id) : null,
        }));

      const mutedInvites = db.matchesInvites
        .filter((m) => m.receiver_id === userId && m.status === 'pending' && m.is_muted)
        .map((m) => ({
          ...m,
          sender: getUser(m.sender_id),
        }));

      const unlockedMatches = db.matchesInvites
        .filter((m) => {
          if (m.status !== 'matched') return false;
          if (m.sender_id !== userId && m.receiver_id !== userId) return false;
          const peerId = m.sender_id === userId ? m.receiver_id : m.sender_id;
          return !myMutedIds.includes(peerId);
        })
        .map((m) => {
          const peerId = m.sender_id === userId ? m.receiver_id : m.sender_id;
          return { ...m, peer: getUser(peerId) };
        })
        .filter((m) => Boolean(m.peer));

      const myMutes = myMutesRaw.map((entry) => ({
        ...entry,
        target: getUser(entry.target_id),
      }));

      return { pendingInvites, mutedInvites, unlockedMatches, myMutes };
    }

    const [{ data: invites, error: iErr }, { data: mutes, error: mErr }] = await Promise.all([
      supabase
        .from('matches_invites')
        .select('*')
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
        .order('created_at', { ascending: false }),
      supabase.from('mute_list').select('*').eq('owner_id', userId),
    ]);

    if (iErr) throw new Error(iErr.message);
    if (mErr) throw new Error(mErr.message);

    const relatedIds = new Set();
    (invites || []).forEach((m) => {
      if (m.sender_id !== userId) relatedIds.add(m.sender_id);
      if (m.receiver_id !== userId) relatedIds.add(m.receiver_id);
    });
    (mutes || []).forEach((b) => relatedIds.add(b.target_id));

    let usersMap = {};
    if (relatedIds.size > 0) {
      const { data: usersList } = await supabase
        .from('users')
        .select('user_id, nickname, department, avatar_url, bio, line_id, ig_account')
        .in('user_id', Array.from(relatedIds));
      (usersList || []).forEach((u) => {
        usersMap[u.user_id] = u;
      });
    }

    const myMutedIds = (mutes || []).map((m) => m.target_id);

    const pendingInvites = (invites || [])
      .filter((m) => m.receiver_id === userId && m.status === 'pending' && !m.is_muted)
      .map((m) => ({
        ...m,
        sender: m.source_type === 'card_like' ? usersMap[m.sender_id] || null : null,
      }));

    const mutedInvites = (invites || [])
      .filter((m) => m.receiver_id === userId && m.status === 'pending' && m.is_muted)
      .map((m) => ({
        ...m,
        sender: usersMap[m.sender_id] || null,
      }));

    const unlockedMatches = (invites || [])
      .filter((m) => {
        if (m.status !== 'matched') return false;
        const peerId = m.sender_id === userId ? m.receiver_id : m.sender_id;
        return !myMutedIds.includes(peerId);
      })
      .map((m) => {
        const peerId = m.sender_id === userId ? m.receiver_id : m.sender_id;
        return { ...m, peer: usersMap[peerId] || null };
      })
      .filter((m) => Boolean(m.peer));

    const myMutes = (mutes || []).map((entry) => ({
      ...entry,
      target: usersMap[entry.target_id] || null,
    }));

    return { pendingInvites, mutedInvites, unlockedMatches, myMutes };
  },

  async respondInvite(matchId, accept) {
    if (!isSupabaseEnabled) {
      mockRespondInvite(matchId, accept);
      return { ok: true };
    }
    const { data, error } = await supabase.rpc('respond_invite_safe', {
      p_match_id: matchId,
      p_accept: accept,
    });
    if (error) return { ok: false, error: error.message };
    return data || { ok: true };
  },

  async muteUser(userId, targetUserId, memo = '') {
    if (!isSupabaseEnabled) {
      mockMuteUser(userId, targetUserId, memo);
      return { ok: true };
    }
    const { data, error } = await supabase.rpc('mute_user_safe', {
      p_muted_id: targetUserId,
      p_private_memo: memo.trim(),
    });
    if (error) return { ok: false, error: error.message };
    return data || { ok: true };
  },

  async unmuteUser(userId, targetUserId) {
    if (!isSupabaseEnabled) {
      mockUnmuteUser(userId, targetUserId);
      return { ok: true };
    }
    const { error } = await supabase
      .from('mute_list')
      .delete()
      .eq('owner_id', userId)
      .eq('target_id', targetUserId);
    return error ? { ok: false, error: error.message } : { ok: true };
  },
};

