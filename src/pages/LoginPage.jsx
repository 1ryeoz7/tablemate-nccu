import React, { useState } from 'react';
import { Shield, Mail, Lock, ArrowRight } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';

export default function LoginPage({ users, onLogin }) {
  const [email, setEmail] = useState('113306001@g.nccu.edu.tw');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCloudAuth = async (e) => {
    e.preventDefault();
    setError('');
    if (!/@(g\.)?nccu\.edu\.tw$/i.test(email.trim())) {
      setError('僅限政治大學校園信箱（@nccu.edu.tw 或 @g.nccu.edu.tw）註冊登入。');
      return;
    }
    if (!isSupabaseConfigured) {
      setError('尚未偵測到 .env 設定，請使用下方 Demo 快捷登入。');
      return;
    }
    if (password.length < 6) {
      setError('密碼長度需至少 6 碼。');
      return;
    }

    setLoading(true);
    try {
      const { data, error: authErr } = isSignUp
        ? await supabase.auth.signUp({ email: email.trim(), password })
        : await supabase.auth.signInWithPassword({ email: email.trim(), password });

      if (authErr) {
        setError(authErr.message);
      } else if (data?.user) {
        onLogin(data.user.id, data.user.email);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-stone-50">
      <div className="w-full max-w-md bg-white border border-stone-200 rounded-2xl p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-slate-800 text-white flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-slate-900">TableMate 課伴</h1>
            <p className="text-xs text-slate-500">政大專屬雙軌制微型社群</p>
          </div>
        </div>

        <form onSubmit={handleCloudAuth} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              政大校園信箱（Supabase 雲端驗證）
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="學號@g.nccu.edu.tw"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">密碼（至少 6 碼）</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="輸入密碼"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
              />
            </div>
          </div>

          {error && <p className="text-xs text-rose-600">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition"
          >
            {loading ? '驗證中...' : isSignUp ? '註冊政大帳號並登入' : '登入雲端平台'}
            <ArrowRight className="w-4 h-4" />
          </button>

          <div className="text-center">
            <button
              type="button"
              onClick={() => setIsSignUp(!isSignUp)}
              className="text-xs text-slate-500 underline hover:text-slate-800"
            >
              {isSignUp ? '已有帳號？切換為登入' : '首次使用？點此註冊新帳號'}
            </button>
          </div>
        </form>

        <div className="mt-7 pt-5 border-t border-stone-200">
          <p className="text-xs text-slate-400 mb-2.5">課堂發表離線快捷登入（Local Demo）：</p>
          <div className="grid grid-cols-2 gap-2">
            {users.slice(0, 2).map((u) => (
              <button
                key={u.user_id}
                onClick={() => onLogin(u.user_id)}
                className="px-3 py-2 text-xs border border-stone-200 rounded-lg hover:bg-stone-100 text-slate-700 transition text-left"
              >
                <div className="font-medium">{u.nickname}</div>
                <div className="text-[11px] text-slate-400 truncate">{u.department}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
