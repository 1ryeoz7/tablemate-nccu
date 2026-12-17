import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Search,
  Plus,
  AlertTriangle,
  Check,
  X,
  MessageSquare,
  ChevronUp,
  ChevronDown,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { track1Repo } from '../lib/track1Repo';
import { track2Repo } from '../lib/track2Repo';
import { useAuth } from '../context/AuthContext';
import MemberDetailModal, {
  getAvatarColor,
  resolveRelationStatus,
  syncMatchedPeerIds,
} from '../components/MemberDetailModal';

const DAYS = [
  { key: 'MON', label: '一', fullLabel: '週一' },
  { key: 'TUE', label: '二', fullLabel: '週二' },
  { key: 'WED', label: '三', fullLabel: '週三' },
  { key: 'THU', label: '四', fullLabel: '週四' },
  { key: 'FRI', label: '五', fullLabel: '週五' },
];

const PERIODS = Array.from({ length: 13 }, (_, idx) => {
  const startHour = 8 + idx;
  const endHour = startHour + 1;
  const pad = (n) => String(n).padStart(2, '0');
  return {
    num: idx + 1,
    start: `${pad(startHour)}:00`,
    end: `${pad(endHour)}:00`,
    range: `${pad(startHour)}:00-${pad(endHour)}:00`,
  };
});

const HOUR_HEIGHT = 44;

const ALL_SLOT_OPTIONS = DAYS.flatMap((d) =>
  PERIODS.map((p) => ({
    id: `${d.key}_${p.num}`,
    label: `${d.fullLabel} ${p.range}`,
  }))
);

const COURSE_BLOCK_STYLES = [
  'border-indigo-200 bg-indigo-50 text-indigo-950',
  'border-emerald-200 bg-emerald-50 text-emerald-950',
  'border-amber-200 bg-amber-50 text-amber-950',
  'border-sky-200 bg-sky-50 text-sky-950',
  'border-rose-200 bg-rose-50 text-rose-950',
];

function formatSlots(slots = []) {
  return slots
    .map((id) => ALL_SLOT_OPTIONS.find((t) => t.id === id)?.label || id)
    .join('、');
}

function buildBlocksByDay(myCourses) {
  const grouped = { MON: [], TUE: [], WED: [], THU: [], FRI: [] };
  const validDays = new Set(DAYS.map((d) => d.key));

  myCourses.forEach((course, idx) => {
    const colorClass = COURSE_BLOCK_STYLES[idx % COURSE_BLOCK_STYLES.length];
    const byDay = {};

    (course.time_slots || []).forEach((slotId) => {
      const match = /^(MON|TUE|WED|THU|FRI)_(\d+)$/.exec(slotId);
      if (!match) return;
      const [, day, rawPeriod] = match;
      const period = Number(rawPeriod);
      if (!validDays.has(day) || !Number.isInteger(period) || period < 1 || period > PERIODS.length) {
        return;
      }
      if (!byDay[day]) byDay[day] = [];
      byDay[day].push(period);
    });

    Object.entries(byDay).forEach(([day, periodList]) => {
      const sorted = [...new Set(periodList)].sort((a, b) => a - b);
      let i = 0;
      while (i < sorted.length) {
        const start = sorted[i];
        let span = 1;
        while (i + span < sorted.length && sorted[i + span] === start + span) {
          span += 1;
        }
        grouped[day].push({
          key: `${course.course_id}_${day}_${start}`,
          course,
          start,
          span,
          topPx: (start - 1) * HOUR_HEIGHT,
          heightPx: span * HOUR_HEIGHT - 2,
          colorClass,
        });
        i += span;
      }
    });
  });

  return grouped;
}

export default function CoursePage({
  currentUser,
  onOpenThread,
  onGoToMatches,
}) {
  const { db } = useAuth();
  const [courses, setCourses] = useState([]);
  const [myCourseIds, setMyCourseIds] = useState([]);
  const [matchedPeerIds, setMatchedPeerIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [showAddDrawer, setShowAddDrawer] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [createDayFilter, setCreateDayFilter] = useState('MON');
  const [feedback, setFeedback] = useState(null);

  const [selectedCourse, setSelectedCourse] = useState(null);
  const [membersExpanded, setMembersExpanded] = useState(false);
  const [courseMembers, setCourseMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [selectedPeer, setSelectedPeer] = useState(null);
  const [likeSubmitting, setLikeSubmitting] = useState(false);
  const [unenrolling, setUnenrolling] = useState(false);
  const [matchNotice, setMatchNotice] = useState(null);
  const dragStartYRef = useRef(null);

  const [form, setForm] = useState({
    course_code: '',
    course_name: '',
    professor: '',
    time_slots: [],
  });

  // 同步讀取課表與全域已配對好友 ID（確保新課堂內也能自動辨識已認識的成員）
  const fetchCoursesAndMatches = useCallback(async () => {
    try {
      setLoadError('');
      const [courseRes, matchRes] = await Promise.all([
        track1Repo.getCoursesAndMine(currentUser.user_id),
        track2Repo
          .getMatchCenterData(currentUser.user_id)
          .catch(() => ({ unlockedMatches: [] })),
      ]);

      setCourses(courseRes.courses || []);
      setMyCourseIds(courseRes.myCourseIds || []);

      const unlockedIds = (matchRes?.unlockedMatches || [])
        .map((m) => m?.peer?.user_id)
        .filter(Boolean)
        .map(String);
      syncMatchedPeerIds(unlockedIds);
      setMatchedPeerIds(unlockedIds);
    } catch (err) {
      setLoadError(err.message || '載入課程資料失敗，請稍後再試。');
    } finally {
      setLoading(false);
    }
  }, [currentUser.user_id]);

  useEffect(() => {
    fetchCoursesAndMatches();
  }, [fetchCoursesAndMatches, db]);

  const fetchSelectedMembers = useCallback(async () => {
    if (!selectedCourse) {
      setCourseMembers([]);
      return;
    }
    setMembersLoading(true);
    try {
      const [list, matchRes] = await Promise.all([
        track1Repo.getSameCourseClassmates(
          currentUser.user_id,
          selectedCourse.course_id
        ),
        track2Repo
          .getMatchCenterData(currentUser.user_id)
          .catch(() => ({ unlockedMatches: [] })),
      ]);

      const unlockedIds = (matchRes?.unlockedMatches || [])
        .map((m) => m?.peer?.user_id)
        .filter(Boolean)
        .map(String);
      syncMatchedPeerIds(unlockedIds);
      setMatchedPeerIds(unlockedIds);

      setCourseMembers(list || []);
      setSelectedPeer((prev) =>
        prev ? (list || []).find((item) => item.user_id === prev.user_id) || prev : null
      );
    } catch {
      setCourseMembers([]);
    } finally {
      setMembersLoading(false);
    }
  }, [currentUser.user_id, selectedCourse]);

  useEffect(() => {
    fetchSelectedMembers();
  }, [fetchSelectedMembers, db]);

  useEffect(() => {
    if (!selectedCourse) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !selectedPeer) {
        setSelectedCourse(null);
        setMembersExpanded(false);
        setMatchNotice(null);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedCourse, selectedPeer]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const myCourses = useMemo(
    () => courses.filter((c) => myCourseIds.includes(c.course_id)),
    [courses, myCourseIds]
  );

  const blocksByDay = useMemo(() => buildBlocksByDay(myCourses), [myCourses]);

  const searchResults = courses.filter((c) => {
    if (!debouncedQuery) return true;
    const q = debouncedQuery.toLowerCase();
    return (
      String(c.course_name || '').toLowerCase().includes(q) ||
      String(c.course_code || '').toLowerCase().includes(q) ||
      String(c.professor || '').toLowerCase().includes(q)
    );
  });

  const duplicateHint =
    form.course_code.trim().length >= 4
      ? courses.find((c) => String(c.course_code || '').includes(form.course_code.trim()))
      : null;

  const handleOpenCourseSheet = (course) => {
    setSelectedCourse(course);
    setMembersExpanded(false);
    setSelectedPeer(null);
    setMatchNotice(null);
  };
const handleUnenroll = async () => {
    if (!selectedCourse || unenrolling) return;
    const confirmed = window.confirm(
      `確定要從課表移除「${selectedCourse.course_name}」嗎？\n\n• 你將從課堂成員剔除\n• 匿名討論區將不再顯示此課程\n• 原本在該堂課交到的朋友與聊天紀錄完全不受影響`
    );
    if (!confirmed) return;

    setUnenrolling(true);
    try {
      const res = await track1Repo.unenrollCourse(
        currentUser.user_id,
        selectedCourse.course_id
      );
      if (!res?.ok) {
        setFeedback({ type: 'error', text: res?.error || '移除課程失敗，請稍後重試。' });
        return;
      }
      setFeedback({
        type: 'success',
        text: `已退出「${selectedCourse.course_name}」，原課堂好友與聊天紀錄不受影響。`,
      });
      handleCloseCourseSheet();
      await fetchCoursesAndMatches();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || '移除課程失敗，請稍後重試。' });
    } finally {
      setUnenrolling(false);
    }
  };
  const handleCloseCourseSheet = () => {
    setSelectedCourse(null);
    setMembersExpanded(false);
    setSelectedPeer(null);
    setMatchNotice(null);
  };

  const handleEnroll = async (courseId) => {
    setSubmitting(true);
    try {
      const res = await track1Repo.enrollCourse(currentUser.user_id, courseId);
      setFeedback(
        res.ok
          ? { type: 'success', text: '已成功加入課表並自動填入對應時段格！' }
          : { type: 'error', text: res.error || '加入課程失敗，請稍後再試。' }
      );
      if (res.ok) await fetchCoursesAndMatches();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || '加入課程失敗，請稍後再試。' });
    } finally {
      setSubmitting(false);
    }
  };

  const toggleSlot = (slotId) => {
    setForm((prev) => ({
      ...prev,
      time_slots: prev.time_slots.includes(slotId)
        ? prev.time_slots.filter((s) => s !== slotId)
        : [...prev.time_slots, slotId],
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await track1Repo.createAndEnrollCourse(currentUser.user_id, form);
      if (res.ok) {
        setFeedback({
          type: 'success',
          text: `已隨需建立「${res.course?.course_name || form.course_name}」並填入課表！`,
        });
        setForm({ course_code: '', course_name: '', professor: '', time_slots: [] });
        setShowCreate(false);
        await fetchCoursesAndMatches();
      } else {
        setFeedback({ type: 'error', text: res.error || '建立課程失敗，請稍後再試。' });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || '建立課程失敗，請稍後再試。' });
    } finally {
      setSubmitting(false);
    }
  };

  const getPeerStatus = (peer) => {
    if (!peer) return 'none';
    const peerIdStr = String(peer.user_id || peer.id || '');
    return resolveRelationStatus(peer, {
      isMatched: matchedPeerIds.includes(peerIdStr),
    });
  };

  const handleLikePeer = async (targetUserId, peerObj) => {
    const peer = peerObj || selectedPeer;
    setLikeSubmitting(true);
    try {
      const res = await track1Repo.sendCardLike(currentUser.user_id, targetUserId);
      if (!res?.ok) return res;

      const isMutualMatch = Boolean(
        res.matched === true ||
          res.status === 'matched' ||
          res.match?.status === 'matched'
      );

      const idStr = String(targetUserId);
      if (isMutualMatch) {
        syncMatchedPeerIds([idStr]);
        setMatchedPeerIds((prev) => (prev.includes(idStr) ? prev : [...prev, idStr]));
        setMatchNotice({
          peerId: idStr,
          peerName: peer?.nickname || peer?.name || '同學',
          text: '你們現在可以開始聊天了',
          matchId: res.match_id || res.match?.match_id || peer?.match_id || peer?.user_id,
        });
      } else {
        setMatchNotice(null);
      }

      await fetchSelectedMembers();
      return res;
    } finally {
      setLikeSubmitting(false);
    }
  };

  const handleSwipeStart = (clientY) => {
    dragStartYRef.current = clientY;
  };

  const handleSwipeEnd = (clientY) => {
    if (dragStartYRef.current == null) return;
    const deltaY = dragStartYRef.current - clientY;
    if (deltaY > 30) {
      setMembersExpanded(true);
    } else if (deltaY < -35) {
      setMembersExpanded(false);
    }
    dragStartYRef.current = null;
  };

  if (loading) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-slate-400">
        載入 115-1 課表資料中...
      </div>
    );
  }

  return (
    <div className="space-y-2.5 pb-4">
      {loadError && (
        <div className="p-3 rounded-xl text-xs bg-rose-50 border border-rose-200 text-rose-800 flex items-center justify-between">
          <span>{loadError}</span>
          <button type="button" onClick={fetchCoursesAndMatches} className="underline">
            重試
          </button>
        </div>
      )}

      <header className="rounded-2xl border border-slate-200 bg-white px-3.5 py-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-bold text-slate-900">課伴週課表</h1>
            <p className="text-[11px] text-slate-500">
              115-1 整週總覽（{myCourses.length} 門）· 點選課程開啟資訊卡
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setShowAddDrawer((v) => !v);
              setFeedback(null);
            }}
            className="rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white active:scale-95 transition shrink-0"
          >
            {showAddDrawer ? '完成' : '+ 加課'}
          </button>
        </div>
      </header>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
            feedback.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {feedback.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
          ) : (
            <Check className="w-4 h-4 mt-0.5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {showAddDrawer && (
        <section className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-bold text-indigo-950">智慧搜尋與隨需加課</h2>
              <p className="text-[11px] text-indigo-700/80">
                300ms 防抖搜尋與衝堂互斥防呆（08:00–21:00）
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="px-2.5 py-1 text-[11px] font-semibold bg-white border border-indigo-200 text-indigo-700 rounded-lg hover:bg-indigo-50 flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> {showCreate ? '收起表單' : '隨需建課'}
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="輸入課程名稱、課碼或教授姓氏..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-indigo-200 rounded-xl focus:outline-none focus:border-indigo-600"
            />
          </div>

          {showCreate && (
            <form
              onSubmit={handleCreate}
              className="p-3 bg-white border border-indigo-200/80 rounded-xl space-y-2.5"
            >
              <div className="text-xs font-semibold text-slate-800">
                隨需建立新課程（勾選節次自動填入課表）
              </div>
              <div className="grid grid-cols-1 gap-2">
                <input
                  placeholder="課程代碼（如 306099001）"
                  value={form.course_code}
                  onChange={(e) => setForm({ ...form, course_code: e.target.value })}
                  className="px-3 py-1.5 text-xs bg-slate-50 border border-stone-300 rounded-lg"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    placeholder="課程名稱"
                    value={form.course_name}
                    onChange={(e) => setForm({ ...form, course_name: e.target.value })}
                    className="px-3 py-1.5 text-xs bg-slate-50 border border-stone-300 rounded-lg"
                  />
                  <input
                    placeholder="授課教師"
                    value={form.professor}
                    onChange={(e) => setForm({ ...form, professor: e.target.value })}
                    className="px-3 py-1.5 text-xs bg-slate-50 border border-stone-300 rounded-lg"
                  />
                </div>
              </div>

              {duplicateHint && (
                <div className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
                  系統已有相似課程：「{duplicateHint.course_name}（{duplicateHint.course_code}）」，建議直接加入。
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between flex-wrap gap-1">
                  <span className="text-[11px] text-slate-500">選擇星期與時段：</span>
                  <div className="flex gap-1">
                    {DAYS.map((d) => (
                      <button
                        type="button"
                        key={d.key}
                        onClick={() => setCreateDayFilter(d.key)}
                        className={`px-2 py-0.5 text-[11px] rounded-md border ${
                          createDayFilter === d.key
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-stone-300'
                        }`}
                      >
                        {d.fullLabel}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {PERIODS.map((p) => {
                    const slotId = `${createDayFilter}_${p.num}`;
                    const selected = form.time_slots.includes(slotId);
                    return (
                      <button
                        type="button"
                        key={slotId}
                        onClick={() => toggleSlot(slotId)}
                        className={`px-1.5 py-1 text-[10px] font-mono rounded-md border transition text-center ${
                          selected
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-stone-300 hover:bg-stone-100'
                        }`}
                      >
                        {p.range}
                      </button>
                    );
                  })}
                </div>
                {form.time_slots.length > 0 && (
                  <div className="text-[11px] text-slate-500">
                    已選（{form.time_slots.length}hr）：{formatSlots(form.time_slots)}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2 text-xs font-semibold bg-slate-900 text-white rounded-xl hover:bg-slate-800 disabled:opacity-50"
              >
                {submitting ? '檢查衝堂中...' : '建立課程並加入課表'}
              </button>
            </form>
          )}

          {searchResults.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-500 bg-white border border-dashed border-indigo-200 rounded-xl">
              查無符合「{debouncedQuery}」的課程，請點選右上角「隨需建課」。
            </div>
          ) : (
            <div className="max-h-56 overflow-y-auto space-y-2 pr-0.5">
              {searchResults.map((c) => {
                const enrolled = myCourseIds.includes(c.course_id);
                return (
                  <div
                    key={c.course_id}
                    className="p-2.5 bg-white border border-indigo-100 rounded-xl flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-xs text-slate-900">
                          {c.course_name}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {c.course_code}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                        {c.professor} · {formatSlots(c.time_slots)}
                      </div>
                    </div>
                    {enrolled ? (
                      <button
                        type="button"
                        onClick={() => handleOpenCourseSheet(c)}
                        className="text-[11px] font-medium text-slate-700 px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 rounded-lg shrink-0"
                      >
                        資訊卡
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleEnroll(c.course_id)}
                        className="px-2.5 py-1.5 text-[11px] font-semibold bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 shrink-0"
                      >
                        加入
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 整週課表總覽 */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="grid grid-cols-[42px_repeat(5,minmax(0,1fr))] border-b border-slate-200 bg-slate-50 text-center text-[11px] font-semibold text-slate-600">
          <div className="py-2 text-[10px] text-slate-400">時間</div>
          {DAYS.map((d) => (
            <div key={d.key} className="border-l border-slate-200 py-2">
              {d.fullLabel}
            </div>
          ))}
        </div>

        <div
          className="grid grid-cols-[42px_repeat(5,minmax(0,1fr))]"
          style={{ height: `${PERIODS.length * HOUR_HEIGHT}px` }}
        >
          <div className="relative bg-slate-50/60">
            {PERIODS.map((p, idx) => (
              <div
                key={p.num}
                style={{ top: `${idx * HOUR_HEIGHT}px`, height: `${HOUR_HEIGHT}px` }}
                className="absolute inset-x-0 flex items-start justify-center border-b border-slate-100 pt-1 font-mono text-[10px] text-slate-400"
              >
                {p.start}
              </div>
            ))}
          </div>

          {DAYS.map((d) => (
            <div key={d.key} className="relative border-l border-slate-200">
              {PERIODS.map((p, idx) => (
                <div
                  key={p.num}
                  style={{ top: `${idx * HOUR_HEIGHT}px`, height: `${HOUR_HEIGHT}px` }}
                  className="absolute inset-x-0 border-b border-slate-100"
                />
              ))}

              {(blocksByDay[d.key] || []).map((block) => (
                <button
                  key={block.key}
                  type="button"
                  onClick={() => handleOpenCourseSheet(block.course)}
                  style={{
                    top: `${block.topPx + 1}px`,
                    height: `${block.heightPx}px`,
                  }}
                  className={`absolute inset-x-0.5 z-10 flex flex-col justify-between overflow-hidden rounded-lg border p-1 text-left shadow-xs transition active:scale-[0.97] ${block.colorClass}`}
                >
                  <div className="line-clamp-3 text-[10px] font-bold leading-tight break-words">
                    {block.course.course_name}
                  </div>
                  {block.course.professor && (
                    <div className="truncate text-[9px] opacity-75">
                      {block.course.professor}
                    </div>
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* 課堂資訊卡 */}
      {selectedCourse && (
        <div
          role="presentation"
          className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-900/45"
          onClick={handleCloseCourseSheet}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="course-info-title"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => handleSwipeStart(e.touches[0].clientY)}
            onTouchEnd={(e) => handleSwipeEnd(e.changedTouches[0].clientY)}
            onPointerDown={(e) => handleSwipeStart(e.clientY)}
            onPointerUp={(e) => handleSwipeEnd(e.clientY)}
            className={`flex w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl transition-all duration-300 ${
              membersExpanded ? 'max-h-[88vh]' : 'max-h-[62vh]'
            }`}
          >
            <div className="px-4 pt-3 pb-3 border-b border-slate-100">
              <div className="mx-auto mb-2.5 h-1.5 w-10 rounded-full bg-slate-300" />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                      課堂資訊卡
                    </span>
                    {selectedCourse.course_code && (
                      <span className="font-mono text-[11px] text-slate-400">
                        #{selectedCourse.course_code}
                      </span>
                    )}
                  </div>
                  <h3 id="course-info-title" className="mt-1.5 text-lg font-bold text-slate-900">
                    {selectedCourse.course_name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={handleCloseCourseSheet}
                  className="rounded-full bg-slate-100 p-1.5 text-slate-500 hover:text-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
              <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 shrink-0">授課教師</span>
                  <span className="font-medium text-slate-900 text-right">
                    {selectedCourse.professor || '未填寫'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 shrink-0">上課時間</span>
                  <span className="font-medium text-slate-900 text-right">
                    {formatSlots(selectedCourse.time_slots) || '未填寫'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 shrink-0">課程代碼</span>
                  <span className="font-mono font-medium text-slate-900">
                    {selectedCourse.course_code || '未提供'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMembersExpanded((v) => !v)}
                className="w-full rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/60 py-2.5 px-3 flex items-center justify-center gap-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 transition"
              >
                {membersExpanded ? (
                  <>
                    <ChevronDown className="w-4 h-4" />
                    <span>收合課堂成員名單（{courseMembers.length} 位同學）</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-4 h-4 animate-bounce" />
                    <span>上滑查看課堂成員（{courseMembers.length}）</span>
                  </>
                )}
              </button>

              {matchNotice && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>與 {matchNotice.peerName} 配對成功！</span>
                  </div>
                  <p className="text-xs text-emerald-700 font-medium">{matchNotice.text}</p>
                  <button
                    type="button"
                    onClick={() => {
                      if (matchNotice.peerId) {
                        try {
                          localStorage.setItem('tablemate_focus_peer_id', matchNotice.peerId);
                        } catch {
                          // 忽略限制
                        }
                      }
                      handleCloseCourseSheet();
                      onGoToMatches?.(matchNotice.matchId || matchNotice.peerId);
                    }}
                    className="w-full rounded-xl bg-emerald-700 py-2 text-xs font-semibold text-white hover:bg-emerald-600 transition"
                  >
                    立即前往聊天室
                  </button>
                </div>
              )}

              {membersExpanded && (
                <div className="space-y-2 pt-1">
                  {membersLoading ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      載入課堂成員中...
                    </div>
                  ) : courseMembers.length === 0 ? (
                    <div className="rounded-xl bg-stone-50 py-6 text-center text-xs text-slate-400">
                      目前還沒有其他同學加入這門課的課表。
                    </div>
                  ) : (
                    courseMembers.map((peer) => {
                      const peerId = peer.user_id || peer.id;
                      const displayName = peer.nickname || peer.name || '同學';
                      const avatarSrc = peer.avatar_url || peer.avatar;
                      const status = getPeerStatus(peer);

                      return (
                        <button
                          key={peerId}
                          type="button"
                          onClick={() => setSelectedPeer(peer)}
                          className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left hover:border-slate-300 active:bg-slate-50 transition"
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
                              {status === 'matched' && (
                                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
                                  已認識
                                </span>
                              )}
                              {status === 'pending' && (
                                <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
                                  已申請
                                </span>
                              )}
                            </div>
                            <div className="truncate text-xs text-slate-400">
                              {peer.department || '系級未填寫'}
                            </div>
                          </div>
                          <span className="text-xs text-slate-400">›</span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            <div className="border-t border-slate-100 bg-white px-4 py-3 space-y-2">
              <button
                type="button"
                onClick={() => {
                  const targetId = selectedCourse.course_id;
                  handleCloseCourseSheet();
                  onOpenThread?.(targetId);
                }}
                className="w-full rounded-xl bg-slate-900 py-3 text-xs font-semibold text-white hover:bg-slate-800 active:scale-[0.99] transition flex items-center justify-center gap-1.5"
              >
                <MessageSquare className="w-4 h-4" />
                <span>進入「{selectedCourse.course_name}」課堂討論串</span>
              </button>
              <button
                type="button"
                disabled={unenrolling}
                onClick={handleUnenroll}
                className="w-full rounded-xl border border-rose-200 bg-rose-50 py-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 transition flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{unenrolling ? '移除中...' : '退出並從課表移除此課程'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 螢幕中央個人資料卡（已認識會顯示「已認識」＋「前往兩人聊天室」） */}
      <MemberDetailModal
        peer={selectedPeer}
        relationStatus={getPeerStatus(selectedPeer)}
        submitting={likeSubmitting}
        onClose={() => setSelectedPeer(null)}
        onLike={handleLikePeer}
        onGoToMatches={(targetId) => {
          handleCloseCourseSheet();
          onGoToMatches?.(targetId || selectedPeer?.match_id || selectedPeer?.user_id);
        }}
      />
    </div>
  );
}