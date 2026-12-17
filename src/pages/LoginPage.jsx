import React, { useState } from 'react';
import { Shield, Mail, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { demoUsers, isSupabaseEnabled, sendOtp, verifyOtp, demoLoginAs } = useAuth();
  const [email, setEmail] = useState('113306001@g.nccu.edu.tw');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const res = await sendOtp(email);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setOtpSent(true);
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const res = await verifyOtp(email, otp);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error);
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

        <p className="text-sm text-slate-600 mb-6 leading-relaxed">
          透過校園信箱認證確保 100% 在校學生。低門檻匿名問課業、雙盲授權安心交友。
        </p>

        {!otpSent ? (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">
                政大校園信箱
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
            {error && <p className="text-xs text-rose-600">{error}</p>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition"
            >
              {submitting ? '寄送中...' : '寄送 6 位數驗證碼'} <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4">
            <div className="p-3 bg-stone-100 rounded-lg text-xs text-slate-600">
              驗證碼已發送至 <span className="font-medium text-slate-900">{email}</span>
              {!isSupabaseEnabled && (
                <>
                  <br />
                  （Demo 測試碼：<span className="font-mono font-semibold">123456</span>）
                </>
              )}
            </div>
            <input
              type="text"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="輸入 6 位數 OTP"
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
          <div className="mt-8 pt-5 border-t border-stone-200">
            <p className="text-xs text-slate-400 mb-2.5">課堂發表快捷登入（略過 OTP）：</p>
            <div className="grid grid-cols-2 gap-2">
              {demoUsers.slice(0, 2).map((u) => (
                <button
                  key={u.user_id}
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