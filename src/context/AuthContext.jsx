import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseEnabled } from '../lib/supabaseClient';
import { loadDB, resetDemoDB, updateUserProfile, maskSensitiveText } from '../lib/demoStore';

const AuthContext = createContext(null);
const NCCU_EMAIL_REGEX = /@(g\.)?nccu\.edu\.tw$/i;

export function AuthProvider({ children }) {
  const [db, setDb] = useState(() => loadDB());
  const [currentUserId, setCurrentUserId] = useState(null);
  const [supabaseUser, setSupabaseUser] = useState(null);
  const [loading, setLoading] = useState(isSupabaseEnabled);

  // 雲端 Demo 快速切換狀態
  const [primarySession, setPrimarySession] = useState(null);
  const [isSecondDemoActive, setIsSecondDemoActive] = useState(false);
  const [isSwitchingCloudDemo, setIsSwitchingCloudDemo] = useState(false);

  const demoSecondEmail = String(import.meta.env.VITE_DEMO_SECOND_EMAIL || '').trim();
  const demoSecondPassword = String(import.meta.env.VITE_DEMO_SECOND_PASSWORD || '');
  const hasCloudDemoSecondAccount = Boolean(
    isSupabaseEnabled && demoSecondEmail && demoSecondPassword
  );

  useEffect(() => {
    const sync = () => setDb(loadDB());
    window.addEventListener('tablemate-sync', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('tablemate-sync', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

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
        department: '',
        avatar_url: '',
        bio: '',
        interests: [],
        line_id: '',
        ig_account: '',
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

  const validateNccuEmail = (email) => {
    const clean = String(email || '').trim().toLowerCase();
    if (!NCCU_EMAIL_REGEX.test(clean)) {
      return {
        ok: false,
        error: '僅限政治大學校園信箱（@nccu.edu.tw 或 @g.nccu.edu.tw）註冊登入。',
      };
    }
    return { ok: true, clean };
  };

  const loginWithPassword = async (email, password) => {
    const check = validateNccuEmail(email);
    if (!check.ok) return check;
    if (!password || password.length < 6) {
      return { ok: false, error: '請輸入至少 6 碼密碼。' };
    }
    if (!isSupabaseEnabled) {
      const matched = db.users.find((u) => u.nccu_email.toLowerCase() === check.clean);
      setCurrentUserId(matched ? matched.user_id : db.users[0].user_id);
      return { ok: true };
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: check.clean,
      password,
    });
    if (error) {
      return {
        ok: false,
        error:
          error.message === 'Invalid login credentials'
            ? '帳號或密碼錯誤；若先前是用驗證碼註冊，請點下方「改用驗證碼登入」。'
            : error.message === 'Email not confirmed'
            ? '此信箱尚未完成首次驗證，請先輸入信箱驗證碼或點擊驗證連結。'
            : error.message,
      };
    }
    return { ok: true };
  };

  const signUpWithPassword = async (email, password) => {
    const check = validateNccuEmail(email);
    if (!check.ok) return check;
    if (!password || password.length < 6) {
      return { ok: false, error: '請設定至少 6 碼密碼。' };
    }
    if (!isSupabaseEnabled) {
      setCurrentUserId(db.users[0].user_id);
      return { ok: true, needsEmailConfirm: false };
    }
    const { data, error } = await supabase.auth.signUp({
      email: check.clean,
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) return { ok: false, error: error.message };
    return {
      ok: true,
      needsEmailConfirm: !data.session,
    };
  };

  const verifySignUpOtp = async (email, token) => {
    const check = validateNccuEmail(email);
    if (!check.ok) return check;
    const code = String(token || '').trim();
    if (code.length < 6) {
      return { ok: false, error: '請輸入信箱收到的驗證碼。' };
    }
    if (!isSupabaseEnabled) {
      setCurrentUserId(db.users[0].user_id);
      return { ok: true };
    }
    const { error } = await supabase.auth.verifyOtp({
      email: check.clean,
      token: code,
      type: 'signup',
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  };

  const resendSignUpOtp = async (email) => {
    const check = validateNccuEmail(email);
    if (!check.ok) return check;
    if (!isSupabaseEnabled) return { ok: true };
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: check.clean,
      options: { emailRedirectTo: window.location.origin },
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  };

  const sendOtp = async (email) => {
    const check = validateNccuEmail(email);
    if (!check.ok) return check;
    if (!isSupabaseEnabled) return { ok: true };

    const { error } = await supabase.auth.signInWithOtp({ email: check.clean });
    return error ? { ok: false, error: error.message } : { ok: true };
  };

  const verifyOtp = async (email, token) => {
    const clean = email.trim().toLowerCase();
    const code = String(token || '').trim();
    if (code.length < 6) {
      return {
        ok: false,
        error: isSupabaseEnabled
          ? '請輸入信箱收到的 OTP 驗證碼。'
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
      token: code,
      type: 'email',
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  };

  const updateProfile = async (patch) => {
    if (!currentUser) return { ok: false, error: '尚未登入' };

    if (!isSupabaseEnabled) {
      return updateUserProfile(currentUser.user_id, patch);
    }

    const payload = {
      nickname: maskSensitiveText((patch.nickname || currentUser.nickname).trim()),
      department: maskSensitiveText((patch.department || currentUser.department).trim()),
      bio: maskSensitiveText((patch.bio ?? '').trim()),
      line_id: (patch.line_id ?? '').trim(),
      ig_account: (patch.ig_account ?? '').trim(),
      avatar_url: patch.avatar_url ?? currentUser.avatar_url ?? '',
      interests: Array.isArray(patch.interests)
        ? patch.interests.map((t) => maskSensitiveText(String(t).trim())).filter(Boolean).slice(0, 8)
        : currentUser.interests || [],
    };

    const { data, error } = await supabase
      .from('users')
      .update(payload)
      .eq('user_id', currentUser.user_id)
      .select()
      .single();

    if (error) return { ok: false, error: error.message };
    setSupabaseUser(data);
    return { ok: true, user: data };
  };

  // 一鍵切換到第二個雲端帳號（省去登出與輸入帳密）
  const switchToSecondCloudUser = async () => {
    if (!hasCloudDemoSecondAccount || isSwitchingCloudDemo) return;
    setIsSwitchingCloudDemo(true);
    try {
      const {
        data: { session: currentSession },
      } = await supabase.auth.getSession();

      if (currentSession && !isSecondDemoActive) {
        setPrimarySession({
          access_token: currentSession.access_token,
          refresh_token: currentSession.refresh_token,
          email: currentSession.user?.email || '',
        });
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: demoSecondEmail,
        password: demoSecondPassword,
      });
      if (error) throw error;

      setIsSecondDemoActive(true);
      return data;
    } finally {
      setIsSwitchingCloudDemo(false);
    }
  };

  // 免重登切回原本登入的帳號 1
  const switchBackToPrimaryUser = async () => {
    if (!isSupabaseEnabled || !primarySession || isSwitchingCloudDemo) return;
    setIsSwitchingCloudDemo(true);
    try {
      let { data, error } = await supabase.auth.setSession({
        access_token: primarySession.access_token,
        refresh_token: primarySession.refresh_token,
      });

      if (error) {
        const refreshed = await supabase.auth.refreshSession({
          refresh_token: primarySession.refresh_token,
        });
        if (refreshed.error) throw refreshed.error;
        data = refreshed.data;
      }

      setIsSecondDemoActive(false);
      return data;
    } finally {
      setIsSwitchingCloudDemo(false);
    }
  };

  const demoLoginAs = (userId) => {
    if (!isSupabaseEnabled) setCurrentUserId(userId);
  };

  const resetDemo = () => {
    if (!isSupabaseEnabled) resetDemoDB();
  };

  const logout = async () => {
    setPrimarySession(null);
    setIsSecondDemoActive(false);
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
        hasCloudDemoSecondAccount,
        isSecondDemoActive,
        isSwitchingCloudDemo,
        primarySessionEmail: primarySession?.email || '',
        loginWithPassword,
        signUpWithPassword,
        verifySignUpOtp,
        resendSignUpOtp,
        sendOtp,
        verifyOtp,
        updateProfile,
        switchToSecondCloudUser,
        switchBackToPrimaryUser,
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