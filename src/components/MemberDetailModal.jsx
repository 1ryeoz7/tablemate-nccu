import React from 'react';
import { X, Heart, CheckCircle2, ShieldAlert, ArrowRight } from 'lucide-react';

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

// 精簡個人卡片：頭貼照片（或字首）+ 名字 + 下方灰字系級
export function CompactMemberCard({ peer, onClick }) {
  const initial = (peer.nickname || '?').slice(0, 1);
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full p-3 bg-white border border-stone-200 rounded-xl hover:border-slate-400 hover:bg-stone-50/70 transition flex items-center gap-3 text-left"
    >
      {peer.avatar_url ? (
        <img
          src={peer.avatar_url}
          alt={peer.nickname}
          className="w-11 h-11 rounded-xl object-cover shrink-0 border border-stone-200"
        />
      ) : (
        <div
          className={`w-11 h-11 rounded-xl shrink-0 flex items-center justify-center font-semibold text-sm ${getAvatarColor(
            peer.nickname
          )}`}
        >
          {initial}
        </div>
      )}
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

// 點擊打開後：上方方塊顯示照片 -> 名字系級 -> 自介 -> 標籤 -> 互讚按鈕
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
      className="fixed inset-0 bg-slate-900/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl overflow-hidden shadow-2xl max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="overflow-y-auto p-5 space-y-4">
          {/* 右上關閉鈕 + 方塊頭貼照片 */}
          <div className="relative">
            <button
              type="button"
              onClick={onClose}
              className="absolute top-2.5 right-2.5 z-10 p-1.5 bg-slate-900/60 hover:bg-slate-900/80 text-white rounded-full backdrop-blur transition"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="w-full aspect-square max-h-64 rounded-2xl overflow-hidden border border-stone-200 bg-stone-100">
              {peer.avatar_url ? (
                <img
                  src={peer.avatar_url}
                  alt={peer.nickname}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div
                  className={`w-full h-full flex items-center justify-center text-5xl font-bold ${getAvatarColor(
                    peer.nickname
                  )}`}
                >
                  {initial}
                </div>
              )}
            </div>
          </div>

          {/* 名字與灰字系級 */}
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-slate-900 leading-tight">{peer.nickname}</h3>
              <p className="text-xs text-slate-400 mt-0.5">{peer.department}</p>
            </div>
            {peer.relationStatus === 'matched' && (
              <span className="px-2.5 py-1 text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full flex items-center gap-1 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" /> 已配對
              </span>
            )}
          </div>

          {/* 靜音私有備忘警示 */}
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

          {/* 順序 2：自介 */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              自我介紹
            </div>
            <p className="text-sm text-slate-700 leading-relaxed bg-stone-50 border border-stone-200/80 rounded-xl p-3">
              {peer.bio || '這位同學還沒填寫自我介紹。'}
            </p>
          </div>

          {/* 順序 3：標籤 */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              興趣與課程標籤
            </div>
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
        </div>

        {/* 底部固定操作按鈕 */}
        <div className="p-4 pt-2 border-t border-stone-100 bg-white">
          {peer.relationStatus === 'matched' ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoToMatches();
              }}
              className="w-full py-2.5 text-xs font-semibold bg-emerald-700 text-white rounded-xl hover:bg-emerald-600 flex items-center justify-center gap-1.5 transition"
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
              className="w-full py-2.5 text-xs font-semibold bg-slate-800 text-white rounded-xl hover:bg-slate-700 disabled:opacity-50 flex items-center justify-center gap-1.5 transition"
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
