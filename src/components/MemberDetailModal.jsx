import React, { useEffect, useState } from "react";
import { Heart, X, Check, Clock, Copy, CheckCheck, MessageCircle } from "lucide-react";

const SENT_REQUESTS_KEY = "tablemate_sent_requests_v1";
const MATCHED_PEERS_KEY = "tablemate_matched_peers_v1";
const FOCUS_CHAT_PEER_KEY = "tablemate_focus_peer_id";

const AVATAR_COLORS = [
  "bg-amber-700 text-white",
  "bg-slate-800 text-white",
  "bg-emerald-700 text-white",
  "bg-indigo-700 text-white",
  "bg-rose-700 text-white",
  "bg-sky-700 text-white",
];

function getStoredIdList(key) {
  try {
    const raw = localStorage.getItem(key);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.map(String) : [];
  } catch {
    return [];
  }
}

function addStoredId(key, id) {
  if (!id) return;
  try {
    const idStr = String(id);
    const list = getStoredIdList(key);
    if (!list.includes(idStr)) {
      localStorage.setItem(key, JSON.stringify([...list, idStr]));
    }
  } catch {
    // 忽略儲存限制
  }
}

export function syncMatchedPeerIds(ids = []) {
  ids.forEach((id) => addStoredId(MATCHED_PEERS_KEY, id));
}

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
    peer?.match_status === "matched" ||
    peer?.is_matched ||
    peer?.matchStatus === "matched" ||
    peer?.status === "matched"
  ) {
    return "matched";
  }

  if (peer?.match_status === "pending") {
    return isPending || peer.i_liked || peer.liked_by_me || peer.has_liked
      ? "pending"
      : "none";
  }

  if (peer?.match_status === "none") {
    return isPending ? "pending" : "none";
  }

  const peerId = peer?.user_id || peer?.id;
  const idStr = peerId ? String(peerId) : "";

  const storedMatched = idStr ? getStoredIdList(MATCHED_PEERS_KEY).includes(idStr) : false;
  if (storedMatched) {
    return "matched";
  }

  const storedPending = idStr ? getStoredIdList(SENT_REQUESTS_KEY).includes(idStr) : false;
  if (
    isPending ||
    storedPending ||
    peer?.i_liked ||
    peer?.liked_by_me ||
    peer?.has_liked ||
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
        已申請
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
  onGoToMatches,
}) {
  const [copiedKey, setCopiedKey] = useState("");
  const [localSubmitting, setLocalSubmitting] = useState(false);
  const [localStatus, setLocalStatus] = useState(null);
  const [localMatchId, setLocalMatchId] = useState(null);

  const peerId = peer?.user_id || peer?.id;

  useEffect(() => {
    if (!peer) return undefined;
    setCopiedKey("");
    setLocalStatus(null);
    setLocalMatchId(null);
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [peerId, onClose]);

  if (!peer) return null;

  const displayName = peer.nickname || peer.name || "同課同學";
  const avatarSrc = peer.avatar_url || peer.avatar;
  const tags =
    Array.isArray(peer.tags) && peer.tags.length > 0
      ? peer.tags
      : Array.isArray(peer.interest_tags) && peer.interest_tags.length > 0
      ? peer.interest_tags
      : ["同課同學", "歡迎認識"];

  const baseStatus =
    relationStatus || resolveRelationStatus(peer, { isMatched, isPending });
  const status = baseStatus === "matched" ? "matched" : localStatus || baseStatus;
  const isBusy = submitting || localSubmitting;

  const handleLikeClick = async () => {
    if (!onLike || isBusy) return;
    setLocalSubmitting(true);
    try {
      const res = await onLike(peerId, peer);
      if (res && res.ok === false) return;

      const matchedNow = Boolean(
        res?.matched === true ||
          res?.status === "matched" ||
          res?.match?.status === "matched"
      );

      if (matchedNow) {
        addStoredId(MATCHED_PEERS_KEY, peerId);
        setLocalStatus("matched");
        setLocalMatchId(res?.match_id || res?.match?.match_id || peer.match_id || null);
      } else {
        addStoredId(SENT_REQUESTS_KEY, peerId);
        setLocalStatus("pending");
      }
    } finally {
      setLocalSubmitting(false);
    }
  };

  const handleOpenChatRoom = () => {
    if (peerId) {
      try {
        localStorage.setItem(FOCUS_CHAT_PEER_KEY, String(peerId));
      } catch {
        // 忽略儲存限制
      }
    }
    const targetId = localMatchId || peer.match_id || peerId;
    onClose?.();
    onGoToMatches?.(targetId);
  };

  const handleCopy = async (key, value) => {
    if (!value) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      }
    } catch {
      // 忽略瀏覽器剪貼簿限制
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 1800);
  };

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
        className="w-full max-w-sm max-h-[88vh] overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl space-y-4"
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

        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-slate-900">{displayName}</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {peer.department || "系級未填寫"}
            </p>
          </div>
          {status === "matched" && <RelationBadge status="matched" />}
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

        {/* 底部狀態：已認識（按鈕「已認識」＋「前往兩人聊天室」＋LINE/IG） / 已申請 / 互讚認識 */}
        <div className="pt-1 space-y-2.5">
          {status === "matched" ? (
            <>
              <div className="space-y-2">
                <button
                  type="button"
                  disabled
                  className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-stone-100 border border-stone-200 py-2.5 text-sm font-semibold text-slate-500 cursor-default"
                >
                  <Check className="w-4 h-4" />
                  <span>已認識</span>
                </button>

                {onGoToMatches && (
                  <button
                    type="button"
                    onClick={handleOpenChatRoom}
                    className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800 active:scale-[0.99] transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>前往兩人聊天室</span>
                  </button>
                )}
              </div>

              <div className="space-y-2 pt-1">
                <div className="text-[11px] font-medium text-slate-400">
                  已解鎖聯絡方式
                </div>

                <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold text-emerald-700">
                      LINE ID
                    </div>
                    <div className="text-xs font-mono font-medium text-slate-900 truncate">
                      {peer.line_id || "未提供"}
                    </div>
                  </div>
                  {peer.line_id && (
                    <button
                      type="button"
                      onClick={() => handleCopy("line", peer.line_id)}
                      className="px-2.5 py-1.5 text-[11px] bg-emerald-700 text-white rounded-lg hover:bg-emerald-600 flex items-center gap-1 shrink-0"
                    >
                      {copiedKey === "line" ? (
                        <>
                          <CheckCheck className="w-3.5 h-3.5" /> 已複製
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> 複製
                        </>
                      )}
                    </button>
                  )}
                </div>

                <div className="p-2.5 rounded-xl border border-stone-200 bg-stone-50 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold text-slate-500">
                      Instagram
                    </div>
                    <div className="text-xs font-mono font-medium text-slate-900 truncate">
                      {peer.ig_account || "未提供"}
                    </div>
                  </div>
                  {peer.ig_account && (
                    <button
                      type="button"
                      onClick={() => handleCopy("ig", peer.ig_account)}
                      className="px-2.5 py-1.5 text-[11px] bg-slate-800 text-white rounded-lg hover:bg-slate-700 flex items-center gap-1 shrink-0"
                    >
                      {copiedKey === "ig" ? (
                        <>
                          <CheckCheck className="w-3.5 h-3.5" /> 已複製
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> 複製
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : status === "pending" ? (
            <button
              type="button"
              disabled
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-stone-100 border border-stone-200 py-3 text-sm font-semibold text-slate-500 cursor-default"
            >
              <Clock className="w-4 h-4" />
              <span>已申請</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isBusy}
              onClick={handleLikeClick}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-slate-900 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 active:scale-[0.99] transition"
            >
              <Heart className="w-4 h-4" />
              <span>{isBusy ? "送出中..." : "互讚認識"}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}