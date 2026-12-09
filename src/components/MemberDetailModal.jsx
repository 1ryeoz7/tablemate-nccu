import React from 'react';
import { X, Heart, CheckCircle2, ShieldAlert, ArrowRight } from 'lucide-react';

// 依名字產生柔和頭像底色
export function getAvatarColor(name = '') {
  const palette = [
    'bg-slate-700 text-white',
    'bg-stone-700 text-white',
    'bg-emerald-700 text-white',
    'bg-amber-700 text-white',
    'bg-indigo-700 text-white',
    'bg-rose-700 text-white',
  ];
  const code = [...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return palette[code % palette.length];
}

// 精簡個人卡片：頭像 + 名字 + 下方灰字系級
export function CompactMemberCard({ peer, onClick }) {
  const initial = (peer.nickname || '?').slice(0, 1);
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full p-3 bg-white border border-stone-200 rounded-xl hover:border-slate-400 hover:bg-stone-50/70 transition flex items-center gap-3 text-left"
    >
      <div
        className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center font-semibold text-sm ${getAvatarColor(
          peer.nickname
        )}`}
      >
        {initial}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-semibold text-slate-900 truncate">{peer.nickname}</span>
          {peer.relationStatus === 'matched' && (
            <span className="px-1.5 py-0.5 text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full shrink-0">
              已配對
            </span>
          )}
          {peer.isMuted && (
            <span className="px-1.5 py-0.5 text-[10px] bg-amber-50 text-amber-800 border border-amber-200 rounded-full shrink-0">
              已靜音
            </span>
          )}
        </div>
        <div className="text-xs text-slate-400 truncate mt-0.5">{peer.department}</div>
      </div>
    </button>
  );
}

// 點擊後展開之個人詳情彈窗（標籤、簡介、互讚認識按鈕）
export default function MemberDetailModal({
  peer,
  submitting,
  onClose,
  onLike,
  onGoToMatches,
}) {
  if (!peer) return null;
  const initial = (peer.nickname || '?').slice(0, 1);

  return (
    <div
      className="fixed inset-0 bg-slate-900/45 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 space-y-4 shadow-xl max-h-[85vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 頂部頭像與關閉鍵 */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-full flex items-center justify-center font-semibold text-base shrink-0 ${getAvatarColor(
                peer.nickname
              )}`}
            >
              {initial}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900">{peer.nickname}</h3>
                {peer.relationStatus === 'matched' && (
                  <span className="px-2 py-0.5 text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> 已配對
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">{peer.department}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-stone-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 靜音私有備忘錄警示 */}
        {peer.isMuted && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <div>
              <div className="font-medium">已加入個人靜音折疊清單</div>
              {peer.privateMemo && (
                <div className="text-[11px] text-amber-800 mt-0.5">
                  私有備忘：{peer.privateMemo}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 個人簡介 */}
        <div className="space-y-1">
          <div className="text-[11px] font-medium text-slate-400">個人簡介</div>
          <p className="text-sm text-slate-700 leading-relaxed bg-stone-50 border border-stone-200/80 rounded-xl p-3">
            {peer.bio || '這位同學還沒填寫自我介紹。'}
          </p>
        </div>

        {/* 興趣標籤 */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-slate-400">興趣與課程標籤</div>
          {peer.interests && peer.interests.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {peer.interests.map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-1 text-xs bg-stone-100 text-slate-700 rounded-full border border-stone-200/70"
                >
                  #{tag}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">尚未設定標籤</p>
          )}
        </div>

        {/* 底部動作按鈕 */}
        <div className="pt-2">
          {peer.relationStatus === 'matched' ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoToMatches();
              }}
              className="w-full py-2.5 text-xs font-medium bg-emerald-700 text-white rounded-xl hover:bg-emerald-600 flex items-center justify-center gap-1.5 transition"
            >
              前往查看 LINE / IG 聯絡方式 <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : peer.relationStatus === 'liked_by_me' ? (
            <button
              type="button"
              disabled
              className="w-full py-2.5 text-xs font-medium bg-stone-100 text-slate-400 rounded-xl cursor-not-allowed"
            >
              已送出好感，等待對方回讚解鎖
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={() => onLike(peer.user_id)}
              className="w-full py-2.5 text-xs font-medium bg-slate-800 text-white rounded-xl hover:bg-slate-700 disabled:opacity-50 flex items-center justify-center gap-1.5 transition"
            >
              <Heart className="w-3.5 h-3.5" />
              {submitting ? '送出中...' : '互讚認識'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}