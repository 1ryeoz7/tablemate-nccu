import React, { useState, useEffect, useCallback, useMemo } from "react";
import { Users, BookOpen, ChevronRight, Sparkles } from "lucide-react";
import { track1Repo } from "../lib/track1Repo";
import { track2Repo } from "../lib/track2Repo";
import { useAuth } from "../context/AuthContext";
import MemberDetailModal, {
  CompactMemberCard,
  resolveRelationStatus,
} from "../components/MemberDetailModal";

export default function CardMatchPage({
  currentUser,
  selectedCourseId,
  createdChats = [],
  sentRequestIds = [],
  onMarkRequestSent,
  onSelectCourse,
  onOpenCourseInfo,
  onMatchCreated,
  onGoToMatches,
  onGoToCourses,
}) {
  const { db } = useAuth();
  const [myCourses, setMyCourses] = useState([]);
  const [membersByCourse, setMembersByCourse] = useState({});
  const [unlockedMatches, setUnlockedMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPeer, setSelectedPeer] = useState(null);
  const [likeSubmitting, setLikeSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [newChatNotice, setNewChatNotice] = useState(null);

  const fetchAllData = useCallback(async () => {
    try {
      const [{ courses, myCourseIds }, matchData] = await Promise.all([
        track1Repo.getCoursesAndMine(currentUser.user_id),
        track2Repo
          .getMatchCenterData(currentUser.user_id)
          .catch(() => ({ unlockedMatches: [] })),
      ]);

      const enrolled = courses.filter((c) => myCourseIds.includes(c.course_id));
      setMyCourses(enrolled);
      setUnlockedMatches(matchData?.unlockedMatches || []);

      const entries = await Promise.all(
        enrolled.map(async (c) => {
          try {
            const list = await track1Repo.getSameCourseClassmates(
              currentUser.user_id,
              c.course_id
            );
            return [c.course_id, list || []];
          } catch {
            return [c.course_id, []];
          }
        })
      );
      const map = Object.fromEntries(entries);
      setMembersByCourse(map);

      setSelectedPeer((prev) => {
        if (!prev) return null;
        for (const list of Object.values(map)) {
          const found = list.find((item) => item.user_id === prev.user_id);
          if (found) return found;
        }
        return prev;
      });
    } finally {
      setLoading(false);
    }
  }, [currentUser.user_id]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData, db]);

  const unlockedPeerIds = useMemo(() => {
    const ids = new Set();
    unlockedMatches.forEach((m) => {
      if (m?.peer?.user_id) ids.add(m.peer.user_id);
    });
    createdChats.forEach((c) => {
      if (c?.peer?.user_id) ids.add(c.peer.user_id);
    });
    return ids;
  }, [unlockedMatches, createdChats]);

  const getPeerStatus = (peer) => {
    if (!peer) return "none";
    const peerId = peer.user_id || peer.id;
    return resolveRelationStatus(peer, {
      isMatched: unlockedPeerIds.has(peerId),
      isPending: sentRequestIds.includes(peerId),
    });
  };

  const handleLikePeer = async (targetUserId) => {
    setLikeSubmitting(true);
    try {
      const res = await track1Repo.sendCardLike(currentUser.user_id, targetUserId);
      setFeedback({
        type: res.ok ? "ok" : "err",
        text: res.ok ? res.message : res.error || "操作失敗",
      });

      if (res.ok) {
        const isMatched = Boolean(
          res.matched ||
            res.status === "matched" ||
            String(res.message || "").includes("配對") ||
            String(res.message || "").includes("解鎖")
        );

        if (isMatched && selectedPeer) {
          const matchId = onMatchCreated?.(selectedPeer);
          setNewChatNotice({
            matchId,
            peerName: selectedPeer.nickname || "同課夥伴",
          });
        } else {
          onMarkRequestSent?.(targetUserId);
        }
        await fetchAllData();
      }
    } catch (err) {
      setFeedback({ type: "err", text: err.message || "操作失敗" });
    } finally {
      setLikeSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-slate-400">
        載入同課同學名冊中...
      </div>
    );
  }

  if (myCourses.length === 0) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center space-y-3">
        <p className="text-xs text-slate-400 leading-relaxed">
          你目前還沒有加入任何課堂，先去課表加入課程，就能認識同堂課的同學喔！
        </p>
        {onGoToCourses && (
          <button
            type="button"
            onClick={onGoToCourses}
            className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-xl hover:bg-slate-800"
          >
            前往課表加課
          </button>
        )}
      </div>
    );
  }

  const activeCourseId =
    selectedCourseId && myCourses.some((c) => c.course_id === selectedCourseId)
      ? selectedCourseId
      : null;

  const visibleCourses = activeCourseId
    ? myCourses.filter((c) => c.course_id === activeCourseId)
    : myCourses;

  const quickSuggestCourses = myCourses.slice(0, 2);

  return (
    <div className="space-y-4">
      <div className="bg-white border border-stone-200 rounded-2xl p-3.5 space-y-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">同課認識</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            依修習課堂分類，點選課堂按鈕可開啟課堂資訊卡
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => onSelectCourse?.(null)}
            className={`px-3 py-1.5 text-xs font-medium rounded-xl shrink-0 transition ${
              !activeCourseId
                ? "bg-slate-900 text-white"
                : "bg-stone-100 text-slate-600 hover:bg-stone-200"
            }`}
          >
            全部課堂（{myCourses.length}）
          </button>
          {myCourses.map((c) => {
            const count = (membersByCourse[c.course_id] || []).length;
            const active = activeCourseId === c.course_id;
            return (
              <button
                key={c.course_id}
                type="button"
                onClick={() => onSelectCourse?.(c.course_id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-xl shrink-0 transition ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-stone-100 text-slate-600 hover:bg-stone-200"
                }`}
              >
                {c.course_name}（{count}）
              </button>
            );
          })}
        </div>
      </div>

      {unlockedPeerIds.size === 0 && (
        <div className="bg-stone-100/80 border border-stone-200 rounded-2xl p-3.5 space-y-2.5">
          <p className="text-xs text-slate-400 leading-relaxed flex items-start gap-1.5">
            <Sparkles className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" />
            <span>
              你目前還沒有在課堂上交到朋友，可以點擊下方推薦課堂，開啟課堂資訊卡看看同班同學喔！
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            {quickSuggestCourses.map((c) => (
              <button
                key={c.course_id}
                type="button"
                onClick={() => onOpenCourseInfo?.(c)}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-stone-300 text-slate-700 rounded-xl hover:bg-stone-50 flex items-center gap-1 transition"
              >
                <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                <span>開啟「{c.course_name}」資訊卡</span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              </button>
            ))}
          </div>
        </div>
      )}

      {newChatNotice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
          <div className="text-xs font-bold text-emerald-800">
            與 {newChatNotice.peerName} 配對成功！你們現在可以開始聊天了
          </div>
          <button
            type="button"
            onClick={() => onGoToMatches?.(newChatNotice.matchId)}
            className="px-3.5 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-xl hover:bg-emerald-600"
          >
            前往聊天室
          </button>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs border ${
            feedback.type === "err"
              ? "bg-rose-50 border-rose-200 text-rose-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="space-y-3.5">
        {visibleCourses.map((course) => {
          const peers = membersByCourse[course.course_id] || [];
          return (
            <section
              key={course.course_id}
              className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-stone-100">
                <button
                  type="button"
                  onClick={() => onOpenCourseInfo?.(course)}
                  className="min-w-0 text-left group"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono px-1.5 py-0.5 bg-stone-100 text-slate-500 rounded">
                      {course.course_code}
                    </span>
                    <h3 className="text-sm font-semibold text-slate-900 truncate group-hover:text-indigo-700 transition">
                      {course.course_name}
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {course.professor} · 點此查看課堂資訊卡
                  </p>
                </button>
                <span className="text-xs font-medium text-slate-500 flex items-center gap-1 shrink-0">
                  <Users className="w-3.5 h-3.5" /> {peers.length} 位同學
                </span>
              </div>

              {peers.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">
                  這門課目前還沒有其他同學加入，晚點再來看看吧。
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2">
                  {peers.map((peer) => (
                    <CompactMemberCard
                      key={peer.user_id}
                      peer={peer}
                      relationStatus={getPeerStatus(peer)}
                      showRelationBadge
                      onClick={() => setSelectedPeer(peer)}
                    />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>

      {/* 螢幕中央個人資料卡 */}
      <MemberDetailModal
        peer={selectedPeer}
        relationStatus={getPeerStatus(selectedPeer)}
        submitting={likeSubmitting}
        onClose={() => setSelectedPeer(null)}
        onLike={handleLikePeer}
      />
    </div>
  );
}