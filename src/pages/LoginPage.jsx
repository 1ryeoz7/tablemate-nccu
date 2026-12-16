import React, { useState } from 'react';
import { Shield, Lock, ArrowRight, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const {
    demoUsers,
    isSupabaseEnabled,
    loginWithPassword,
    signUpWithPassword,
    verifySignUpOtp,
    resendSignUpOtp,
    sendOtp,
    verifyOtp,
    demoLoginAs,
  } = useAuth();

  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'otp'
  const [emailPrefix, setEmailPrefix] = useState('');
  const [password, setPassword] = useState('');
  const [signupOtpPending, setSignupOtpPending] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const buildFullEmail = () => {
    const raw = emailPrefix.trim();
    if (!raw) return '';
    return raw.includes('@') ? raw : `${raw}@g.nccu.edu.tw`;
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError('');
    setNotice('');
    setSignupOtpPending(false);
    setOtpSent(false);
    setOtp('');
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const fullEmail = buildFullEmail();
    if (!fullEmail) {
      setError('請輸入政大學號。');
      return;
    }

    setSubmitting(true);
    const res =
      mode === 'register'
        ? await signUpWithPassword(fullEmail, password)
        : await loginWithPassword(fullEmail, password);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error);
      return;
    }

    if (mode === 'register' && res.needsEmailConfirm) {
      setSignupOtpPending(true);
      setOtp('');
      setNotice(`驗證信已寄至 ${fullEmail}，請輸入信中驗證碼（或直接點擊信內驗證連結）。`);
    }
  };

  const handleVerifySignUp = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const res = await verifySignUpOtp(buildFullEmail(), otp);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
    }
  };

  const handleResendSignUp = async () => {
    setError('');
    setSubmitting(true);
    const res = await resendSignUpOtp(buildFullEmail());
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setNotice(`已重新寄送驗證信至 ${buildFullEmail()}。`);
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const fullEmail = buildFullEmail();
    if (!fullEmail) {
      setError('請輸入政大學號。');
      return;
    }
    setSubmitting(true);
    const res = await sendOtp(fullEmail);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setOtpSent(true);
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const res = await verifyOtp(buildFullEmail(), otp);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
    }
  };

  const emailField = (
    <div>
      <label className="block text-xs font-medium text-slate-600 mb-1.5">
        政大校園信箱
      </label>
      <div className="flex items-center rounded-lg border border-stone-300 bg-white focus-within:border-slate-700 overflow-hidden">
        <Mail className="w-4 h-4 text-slate-400 ml-3 shrink-0" />
        <input
          type="text"
          value={emailPrefix}
          onChange={(e) => setEmailPrefix(e.target.value)}
          placeholder="請輸入學號"
          autoComplete="username"
          className="flex-1 min-w-0 px-2.5 py-2.5 text-sm text-slate-900 focus:outline-none"
        />
        <span className="px-2.5 py-2.5 text-xs font-mono text-slate-500 bg-stone-50 border-l border-stone-200 shrink-0 select-none">
          @g.nccu.edu.tw
        </span>
      </div>
    </div>
  );

  return (
    <div className="min-h-full flex items-center justify-center p-4 bg-stone-50">
      <div className="w-full max-w-md bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-slate-800 text-white flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-slate-900">TableMate 課伴</h1>
            <p className="text-xs text-slate-500">政大專屬雙軌制微型社群</p>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 mb-5 leading-relaxed">
          首次註冊完成政大信箱驗證後，之後可直接登入，不需每次重複收驗證信。
        </p>

        <div className="grid grid-cols-2 gap-1 bg-stone-100 p-1 rounded-xl text-xs font-medium mb-5">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`py-2 rounded-lg transition ${
              mode === 'login'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            帳號登入
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`py-2 rounded-lg transition ${
              mode === 'register'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            首次註冊
          </button>
        </div>

        {mode === 'register' && signupOtpPending ? (
          <form onSubmit={handleVerifySignUp} className="space-y-4">
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 leading-relaxed">
              {notice || `驗證信已寄至 ${buildFullEmail()}，請輸入信中驗證碼完成首次註冊。`}
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={8}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="輸入信箱收到的驗證碼"
              className="w-full px-3 py-2.5 text-center tracking-widest font-mono text-base border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
            />
            {error && <p className="text-xs text-rose-600">{error}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setSignupOtpPending(false);
                  setOtp('');
                  setError('');
                }}
                className="px-3 py-2.5 text-xs border border-stone-300 rounded-lg text-slate-600 hover:bg-stone-100"
              >
                返回修改
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition"
              >
                {submitting ? '驗證中...' : '驗證並完成註冊'}
              </button>
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleResendSignUp}
              className="w-full text-center text-xs text-slate-500 hover:text-slate-800 underline"
            >
              沒收到信或驗證碼過期？重新寄送驗證信
            </button>
          </form>
        ) : mode !== 'otp' ? (
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            {emailField}

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                {mode === 'register' ? '設定密碼（至少 6 碼）' : '密碼'}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="請輸入密碼"
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
                />
              </div>
            </div>

            {notice && (
              <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                {notice}
              </p>
            )}
            {error && <p className="text-xs text-rose-600">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition"
            >
              {submitting
                ? '處理中...'
                : mode === 'register'
                ? '註冊並寄送首次驗證信'
                : '直接登入'}
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => switchMode('otp')}
              className="w-full text-center text-xs text-slate-500 hover:text-slate-800 underline pt-1"
            >
              忘記密碼或先前用驗證碼註冊？改用 6 位數驗證碼登入
            </button>
          </form>
        ) : !otpSent ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            {emailField}
            {error && <p className="text-xs text-rose-600">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition"
            >
              {submitting ? '寄送中...' : '寄送 6 位數驗證碼'} <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="w-full text-center text-xs text-slate-500 hover:text-slate-800 underline"
            >
              返回密碼登入
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="p-3 bg-stone-100 rounded-lg text-xs text-slate-600">
              驗證碼已發送至 <span className="font-medium text-slate-900">{buildFullEmail()}</span>
              {!isSupabaseEnabled && (
                <>
                  <br />
                  （Demo 測試碼：<span className="font-mono font-semibold">123456</span>）
                </>
              )}
            </div>
            <input
              type="text"
              inputMode="numeric"
              maxLength={8}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="輸入信箱收到的驗證碼"
              className="w-full px-3 py-2.5 text-center tracking-widest font-mono text-base border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
            />
            {error && <p className="text-xs text-rose-600">{error}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setOtpSent(false);
                  setOtp('');
                  setError('');
                }}
                className="px-3 py-2.5 text-xs border border-stone-300 rounded-lg text-slate-600 hover:bg-stone-100"
              >
                重填信箱
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition"
              >
                {submitting ? '驗證中...' : '驗證並進入平台'}
              </button>
            </div>
          </form>
        )}

        {!isSupabaseEnabled && (
          <div className="mt-6 pt-5 border-t border-stone-200">
            <p className="text-xs text-slate-400 mb-2.5">課堂發表快捷登入（略過驗證）：</p>
            <div className="grid grid-cols-2 gap-2">
              {demoUsers.slice(0, 2).map((u) => (
                <button
                  key={u.user_id}
                  type="button"
                  onClick={() => demoLoginAs(u.user_id)}
                  className="px-3 py-2 text-xs border border-stone-200 rounded-lg hover:bg-stone-100 text-slate-700 transition text-left"
                >
                  <div className="font-medium">{u.nickname}</div>
                  <div className="text-[11px] text-slate-400 truncate">{u.department}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}