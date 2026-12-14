import React, { useEffect } from "react";
import { Heart, X, Check, Clock } from "lucide-react";

const AVATAR_COLORS = [
  "bg-amber-700 text-white",
  "bg-slate-800 text-white",
  "bg-emerald-700 text-white",
  "bg-indigo-700 text-white",
  "bg-rose-700 text-white",
  "bg-sky-700 text-white",
];

export function getAvatarColor(name = "") {
  const str = String(name || "?");
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) % AVATAR_COLORS.length;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function resolveRelationStatus(peer, { isMatched = false, isPending = false } = {}) {
  if (
    isMatched ||
    peer?.is_matched ||
    peer?.match_status === "matched" ||
    peer?.matchStatus === "matched" ||
    peer?.status === "matched"
  ) {
    return "matched";
  }

  if (
    isPending ||
    peer?.i_liked ||
    peer?.liked_by_me ||
    peer?.has_liked ||
    peer?.match_status === "pending" ||
    peer?.match_status === "sent" ||
    peer?.matchStatus === "pending" ||
    peer?.status === "pending"
  ) {
    return "pending";
  }

  return "none";
}

function RelationBadge({ status }) {
  if (status === "matched") {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 shrink-0">
        <Check className="w-2.5 h-2.5" />
        已認識
      </span>
    );
  }
  if (status === "pending") {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-700 shrink-0">
        <Clock className="w-2.5 h-2.5" />
        已傳送申請
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[10px] font-medium text-slate-500 shrink-0">
      未認識
    </span>
  );
}

export function CompactMemberCard({
  peer,
  relationStatus,
  showRelationBadge = false,
  onClick,
}) {
  if (!peer) return null;
  const displayName = peer.nickname || peer.name || "同課同學";
  const avatarSrc = peer.avatar_url || peer.avatar;
  const tags = peer.tags || peer.interest_tags || [];
  const status = relationStatus || resolveRelationStatus(peer);

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3 text-left hover:border-stone-300 active:bg-stone-50 transition"
    >
      {avatarSrc ? (
        <img
          src={avatarSrc}
          alt={displayName}
          className="h-11 w-11 shrink-0 rounded-xl object-cover border border-stone-200"
        />
      ) : (
        <div
          className={`h-11 w-11 shrink-0 rounded-xl flex items-center justify-center text-sm font-bold ${getAvatarColor(
            displayName
          )}`}
        >
          {displayName.slice(0, 1)}
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="truncate text-sm font-semibold text-slate-900">
            {displayName}
          </span>
          {(showRelationBadge || relationStatus !== undefined) && (
            <RelationBadge status={status} />
          )}
        </div>
        <div className="truncate text-xs text-slate-400">
          {peer.department || "系級未填寫"}
        </div>
        {tags.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1">
            {tags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] text-slate-600"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <span className="text-xs text-slate-400 shrink-0">›</span>
    </button>
  );
}

export default function MemberDetailModal({
  peer,
  relationStatus,
  isMatched = false,
  isPending = false,
  submitting = false,
  onClose,
  onLike,
}) {
  useEffect(() => {
    if (!peer) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [peer, onClose]);

  if (!peer) return null;

  const peerId = peer.user_id || peer.id;
  const displayName = peer.nickname || peer.name || "同課同學";
  const avatarSrc = peer.avatar_url || peer.avatar;
  const tags =
    Array.isArray(peer.tags) && peer.tags.length > 0
      ? peer.tags
      : Array.isArray(peer.interest_tags) && peer.interest_tags.length > 0
      ? peer.interest_tags
      : ["同課同學", "歡迎認識"];

  const status =
    relationStatus || resolveRelationStatus(peer, { isMatched, isPending });

  return (
    <div
      role="presentation"
      onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl space-y-4"
      >
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl">
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt={displayName}
              className="h-full w-full object-cover"
            />
          ) : (
            <div
              className={`flex h-full w-full items-center justify-center text-5xl font-bold ${getAvatarColor(
                displayName
              )}`}
            >
              {displayName.slice(0, 1)}
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900/45 text-white hover:bg-slate-900/65 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <h3 className="text-lg font-bold text-slate-900">{displayName}</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            {peer.department || "系級未填寫"}
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-slate-400">自我介紹</div>
          <div className="rounded-2xl border border-stone-200/80 bg-stone-50 p-3.5 text-sm leading-relaxed text-slate-700">
            {peer.bio || "這位同學尚未填寫自我介紹。"}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-medium text-slate-400">
            興趣與課程標籤
          </div>
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-xs text-slate-600"
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>

        {/* 底部狀態：已認識 / 已傳送申請 / 互讚認識 */}
        <div className="pt-1">
          {status === "matched" ? (
            <div className="w-full py-2.5 text-center text-sm font-semibold text-slate-500">
              已認識
            </div>
          ) : status === "pending" ? (
            <div className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-stone-100 border border-stone-200 py-3 text-sm font-semibold text-slate-500">
              <Clock className="w-4 h-4" />
              <span>已傳送申請</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={() => onLike?.(peerId, peer)}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 active:scale-[0.99] transition"
            >
              <Heart className="w-4 h-4" />
              <span>{submitting ? "處理中..." : "互讚認識"}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}