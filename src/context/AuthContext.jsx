import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseEnabled } from '../lib/supabaseClient';
import { loadDB, resetDemoDB } from '../lib/demoStore';

const AuthContext = createContext(null);
const NCCU_EMAIL_REGEX = /@(g\.)?nccu\.edu\.tw$/i;

export function AuthProvider({ children }) {
  const [db, setDb] = useState(() => loadDB());
  const [currentUserId, setCurrentUserId] = useState(null);
  const [supabaseUser, setSupabaseUser] = useState(null);
  const [loading, setLoading] = useState(isSupabaseEnabled);

  // Demo 模式：監聽同分頁與跨分頁同步
  useEffect(() => {
    const sync = () => setDb(loadDB());
    window.addEventListener('tablemate-sync', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('tablemate-sync', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  // Supabase 模式：監聽真實登入狀態並自動同步 public.users
  useEffect(() => {
    if (!isSupabaseEnabled) return;

    const loadOrCreateProfile = async (authUser) => {
      if (!authUser) {
        setSupabaseUser(null);
        setLoading(false);
        return;
      }

      const { data: existing } = await supabase
        .from('users')
        .select('*')
        .eq('user_id', authUser.id)
        .maybeSingle();

      if (existing) {
        setSupabaseUser(existing);
        setLoading(false);
        return;
      }

      const fallbackProfile = {
        user_id: authUser.id,
        nccu_email: authUser.email,
        nickname: authUser.email.split('@')[0],
        department: '資訊管理學系',
        bio: '',
      };

      const { data: created } = await supabase
        .from('users')
        .upsert(fallbackProfile)
        .select()
        .maybeSingle();

      setSupabaseUser(created || fallbackProfile);
      setLoading(false);
    };

    supabase.auth.getSession().then(({ data }) => {
      loadOrCreateProfile(data.session?.user ?? null);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      loadOrCreateProfile(session?.user ?? null);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const currentUser = isSupabaseEnabled
    ? supabaseUser
    : db.users.find((u) => u.user_id === currentUserId) || null;

  const sendOtp = async (email) => {
    const clean = email.trim().toLowerCase();
    if (!NCCU_EMAIL_REGEX.test(clean)) {
      return {
        ok: false,
        error: '僅限政治大學校園信箱（@nccu.edu.tw 或 @g.nccu.edu.tw）註冊登入。',
      };
    }
    if (!isSupabaseEnabled) return { ok: true };

    const { error } = await supabase.auth.signInWithOtp({ email: clean });
    return error ? { ok: false, error: error.message } : { ok: true };
  };

  const verifyOtp = async (email, token) => {
    const clean = email.trim().toLowerCase();
    if (token.trim().length !== 6) {
      return {
        ok: false,
        error: isSupabaseEnabled
          ? '請輸入信箱收到的 6 位數 OTP 驗證碼。'
          : '請輸入 6 位數 OTP 驗證碼（Demo 模式輸入任意 6 碼如 123456 即可）。',
      };
    }

    if (!isSupabaseEnabled) {
      const matched = db.users.find((u) => u.nccu_email.toLowerCase() === clean);
      setCurrentUserId(matched ? matched.user_id : db.users[0].user_id);
      return { ok: true };
    }

    const { error } = await supabase.auth.verifyOtp({
      email: clean,
      token: token.trim(),
      type: 'email',
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  };

  const demoLoginAs = (userId) => {
    if (!isSupabaseEnabled) setCurrentUserId(userId);
  };

  const resetDemo = () => {
    if (!isSupabaseEnabled) resetDemoDB();
  };

  const logout = async () => {
    if (isSupabaseEnabled) {
      await supabase.auth.signOut();
      setSupabaseUser(null);
    } else {
      setCurrentUserId(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        db,
        demoUsers: db.users,
        currentUser,
        loading,
        isSupabaseEnabled,
        sendOtp,
        verifyOtp,
        demoLoginAs,
        resetDemo,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);