import { supabase, isSupabaseEnabled } from './supabaseClient';
import {
  loadDB,
  respondInvite as mockRespondInvite,
  muteUser as mockMuteUser,
  unmuteUser as mockUnmuteUser,
  getMatchMessages as mockGetMatchMessages,
  sendMatchMessage as mockSendMatchMessage,
} from './demoStore';

export const track2Repo = {
  async getMatchCenterData(userId) {
    if (!isSupabaseEnabled) {
      const db = loadDB();
      const getUser = (id, includeContacts = false) => {
        const user = db.users.find((u) => u.user_id === id);
        if (!user) return null;
        if (includeContacts) return user;
        const { line_id, ig_account, ...publicUser } = user;
        return publicUser;
      };
      const myMutesRaw = (db.muteList || []).filter((m) => m.muter_id === userId);
      const myMutedIds = myMutesRaw.map((m) => m.muted_id);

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
          const peer = getUser(peerId, true);
          return {
            ...m,
            peer: peer
              ? { ...peer, match_id: m.match_id, match_status: 'matched', is_matched: true }
              : null,
          };
        })
        .filter((m) => Boolean(m.peer));

      const myMutes = myMutesRaw.map((entry) => ({
        ...entry,
        target: getUser(entry.muted_id),
      }));

      return { pendingInvites, mutedInvites, unlockedMatches, myMutes };
    }

    const [{ data: invites, error: iErr }, { data: mutes, error: mErr }] = await Promise.all([
      supabase
        .from('matches_invites')
        .select('*')
        .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
        .order('created_at', { ascending: false }),
      supabase.from('mute_list').select('*').eq('muter_id', userId),
    ]);

    if (iErr) throw new Error(iErr.message);
    if (mErr) throw new Error(mErr.message);

    const relatedIds = new Set();
    (invites || []).forEach((m) => {
      if (m.sender_id !== userId) relatedIds.add(m.sender_id);
      if (m.receiver_id !== userId) relatedIds.add(m.receiver_id);
    });
    (mutes || []).forEach((b) => relatedIds.add(b.muted_id));

    let usersMap = {};
    if (relatedIds.size > 0) {
      const { data: usersList, error: usersError } = await supabase
        .from('users')
        .select('user_id, nickname, department, avatar_url, bio')
        .in('user_id', Array.from(relatedIds));
      if (usersError) throw new Error(usersError.message);
      (usersList || []).forEach((u) => {
        usersMap[u.user_id] = u;
      });
    }

    const matchedPeerIds = Array.from(
      new Set(
        (invites || [])
          .filter((match) => match.status === 'matched')
          .map((match) => (match.sender_id === userId ? match.receiver_id : match.sender_id))
      )
    );
    if (matchedPeerIds.length > 0) {
      const { data: contacts, error: contactsError } = await supabase
        .from('users')
        .select('user_id, line_id, ig_account')
        .in('user_id', matchedPeerIds);
      if (contactsError) throw new Error(contactsError.message);
      (contacts || []).forEach((contact) => {
        usersMap[contact.user_id] = { ...usersMap[contact.user_id], ...contact };
      });
    }

    const myMutedIds = (mutes || []).map((m) => m.muted_id);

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
        const peer = usersMap[peerId];
        return {
          ...m,
          peer: peer
            ? { ...peer, match_id: m.match_id, match_status: 'matched', is_matched: true }
            : null,
        };
      })
      .filter((m) => Boolean(m.peer));

    const myMutes = (mutes || []).map((entry) => ({
      ...entry,
      target: usersMap[entry.muted_id] || null,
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

  async getMatchMessages(matchId, currentUserId = null) {
    if (!isSupabaseEnabled) return mockGetMatchMessages(matchId, currentUserId);
    const { data, error } = await supabase
      .from('match_messages')
      .select('message_id, match_id, sender_id, content, created_at, hidden_for_receiver')
      .eq('match_id', matchId)
      .order('created_at', { ascending: true });
    if (error) throw new Error(error.message);
    return (data || []).filter(
      (msg) => !(msg.hidden_for_receiver && currentUserId && msg.sender_id !== currentUserId)
    );
  },

  async sendMatchMessage(matchId, senderId, content) {
    if (!isSupabaseEnabled) return mockSendMatchMessage(matchId, senderId, content);
    const { data, error } = await supabase.rpc('send_match_message_safe', {
      p_match_id: matchId,
      p_content: content.trim(),
    });
    if (error) return { ok: false, error: error.message };
    return data;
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
      .eq('muter_id', userId)
      .eq('muted_id', targetUserId);
    return error ? { ok: false, error: error.message } : { ok: true };
  },
};