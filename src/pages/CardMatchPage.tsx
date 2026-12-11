import React, { useState, useEffect, useCallback } from 'react';
import { Sparkles } from 'lucide-react';
import { track1Repo } from '../lib/track1Repo';
import { useAuth } from '../context/AuthContext';
import MemberDetailModal, { CompactMemberCard } from '../components/MemberDetailModal';

export default function CardMatchPage({
  currentUser,
  selectedCourseId,
  onSelectCourse,
  onGoToMatches,
}) {
  const { db } = useAuth();
  const [myCourses, setMyCourses] = useState([]);
  const [classmates, setClassmates] = useState([]);
  const [selectedPeer, setSelectedPeer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);

  const activeCourseId =
    (selectedCourseId && myCourses.some((c) => c.course_id === selectedCourseId)
      ? selectedCourseId
      : myCourses[0]?.course_id) || null;

  const fetchCourses = useCallback(async () => {
    try {
      const { courses, myCourseIds } = await track1Repo.getCoursesAndMine(currentUser.user_id);
      setMyCourses(courses.filter((c) => myCourseIds.includes(c.course_id)));
    } catch (err) {
      setToast({ type: 'err', text: err.message || '載入課程失敗' });
    } finally {
      setLoading(false);
    }
  }, [currentUser.user_id]);

  const fetchClassmates = useCallback(async () => {
    if (!activeCourseId) {
      setClassmates([]);
      return;
    }
    try {
      const list = await track1Repo.getSameCourseClassmates(currentUser.user_id, activeCourseId);
      setClassmates(list);
      setSelectedPeer((prev) =>
        prev ? list.find((item) => item.user_id === prev.user_id) || prev : null
      );
    } catch (err) {
      setToast({ type: 'err', text: err.message || '載入同課同學失敗' });
    }
  }, [currentUser.user_id, activeCourseId]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses, db]);

  useEffect(() => {
    fetchClassmates();
  }, [fetchClassmates, db]);

  const handleLike = async (targetUserId) => {
    setSubmitting(true);
    try {
      const res = await track1Repo.sendCardLike(currentUser.user_id, targetUserId);
      setToast({
        type: res.ok ? 'ok' : 'err',
        text: res.ok ? res.message : res.error || '操作失敗',
      });
      if (res.ok) await fetchClassmates();
    } catch (err) {
      setToast({ type: 'err', text: err.message || '操作失敗，請稍後再試。' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-slate-400">
        載入同課同學卡片中...
      </div>
    );
  }

  if (myCourses.length === 0) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-slate-500">
        請先至「我的課表」加入課程，即可探索同堂課同學的實名名片。
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 課程切換列 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {myCourses.map((c) => (
            <button
              type="button"
              key={c.course_id}
              onClick={() => onSelectCourse(c.course_id)}
              className={`px-3.5 py-1.5 text-xs rounded-full border transition ${
                c.course_id === activeCourseId
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white text-slate-600 border-stone-300 hover:bg-stone-100'
              }`}
            >
              {c.course_name}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500 flex items-center gap-1">
          <Sparkles className="w-3.5 h-3.5" /> 點擊頭像查看標籤、簡介與互讚認識
        </span>
      </div>

      {toast && (
        <div
          className={`p-3 rounded-xl text-xs border ${
            toast.type === 'err'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* 精簡個人卡片列表（頭像 + 名字 + 灰字系級） */}
      {classmates.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-xs text-slate-400">
          這門課目前還沒有其他同學加入課表。
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {classmates.map((peer) => (
            <CompactMemberCard
              key={peer.user_id}
              peer={peer}
              onClick={() => setSelectedPeer(peer)}
            />
          ))}
        </div>
      )}

      {/* 點擊後展開詳情視窗 */}
      <MemberDetailModal
        peer={selectedPeer}
        submitting={submitting}
        onClose={() => setSelectedPeer(null)}
        onLike={handleLike}
        onGoToMatches={onGoToMatches}
      />
    </div>
  );
}
