import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Search,
  Plus,
  AlertTriangle,
  Check,
  Calendar,
  X,
  MessageSquare,
  Users,
  ChevronRight,
} from 'lucide-react';
import { track1Repo } from '../lib/track1Repo';
import { useAuth } from '../context/AuthContext';
import MemberDetailModal, { CompactMemberCard } from '../components/MemberDetailModal';

const DAYS = [
  { key: 'MON', label: '一', fullLabel: '週一' },
  { key: 'TUE', label: '二', fullLabel: '週二' },
  { key: 'WED', label: '三', fullLabel: '週三' },
  { key: 'THU', label: '四', fullLabel: '週四' },
  { key: 'FRI', label: '五', fullLabel: '週五' },
];

// 早上 08:00 到晚上 21:00，每小時一格（共 13 格：08:00-09:00 ~ 20:00-21:00）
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

const ALL_SLOT_OPTIONS = DAYS.flatMap((d) =>
  PERIODS.map((p) => ({
    id: `${d.key}_${p.num}`,
    label: `${d.label} ${p.range}`,
  }))
);

const COURSE_COLORS = [
  'bg-slate-800 text-white border-slate-900',
  'bg-emerald-700 text-white border-emerald-800',
  'bg-amber-700 text-white border-amber-800',
  'bg-indigo-700 text-white border-indigo-800',
  'bg-stone-700 text-white border-stone-800',
];

function formatSlots(slots = []) {
  return slots
    .map((id) => ALL_SLOT_OPTIONS.find((t) => t.id === id)?.label || id)
    .join('、');
}

function buildTimetableGrid(myCourses) {
  const startCellMap = {};
  const coveredCells = new Set();
  const occupiedCells = new Set();
  const validDays = new Set(DAYS.map((day) => day.key));

  myCourses.forEach((course, idx) => {
    const colorClass = COURSE_COLORS[idx % COURSE_COLORS.length];
    const byDay = {};

    (course.time_slots || []).forEach((slotId) => {
      const match = /^(MON|TUE|WED|THU|FRI)_(\d+)$/.exec(slotId);
      if (!match) return;
      const [, day, rawPeriod] = match;
      const period = Number(rawPeriod);
      if (!validDays.has(day) || !Number.isInteger(period) || period < 1 || period > PERIODS.length) return;
      if (!byDay[day]) byDay[day] = [];
      byDay[day].push(period);
    });

    Object.entries(byDay).forEach(([day, periodList]) => {
      const sorted = [...new Set(periodList)]
        .filter((period) => !occupiedCells.has(`${day}_${period}`))
        .sort((a, b) => a - b);
      let i = 0;
      while (i < sorted.length) {
        const start = sorted[i];
        let span = 1;
        while (
          i + span < sorted.length &&
          sorted[i + span] === start + span &&
          !occupiedCells.has(`${day}_${start + span}`) &&
          start + span <= PERIODS.length
        ) {
          span += 1;
        }
        startCellMap[`${day}_${start}`] = { course, span, colorClass };
        for (let offset = 0; offset < span; offset += 1) {
          const cellKey = `${day}_${start + offset}`;
          occupiedCells.add(cellKey);
          if (offset > 0) coveredCells.add(cellKey);
        }
        i += span;
      }
    });
  });

  return { startCellMap, coveredCells };
}

export default function CoursePage({
  currentUser,
  isMobileLayout = false,
  onOpenThread,
  onGoToMatches,
}) {
  const { db } = useAuth();
  const [courses, setCourses] = useState([]);
  const [myCourseIds, setMyCourseIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [createDayFilter, setCreateDayFilter] = useState('MON');
  const [feedback, setFeedback] = useState(null);

  const [selectedCourse, setSelectedCourse] = useState(null);
  const [courseMembers, setCourseMembers] = useState([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [selectedPeer, setSelectedPeer] = useState(null);
  const [likeSubmitting, setLikeSubmitting] = useState(false);

  const [form, setForm] = useState({
    course_code: '',
    course_name: '',
    professor: '',
    time_slots: [],
  });

  const fetchCourses = useCallback(async () => {
    try {
      setLoadError('');
      const res = await track1Repo.getCoursesAndMine(currentUser.user_id);
      setCourses(res.courses);
      setMyCourseIds(res.myCourseIds);
    } catch (err) {
      setLoadError(err.message || '載入課程資料失敗，請稍後再試。');
    } finally {
      setLoading(false);
    }
  }, [currentUser.user_id]);

  useEffect(() => {
    fetchCourses();
  }, [fetchCourses, db]);

  const fetchSelectedMembers = useCallback(async () => {
    if (!selectedCourse) {
      setCourseMembers([]);
      return;
    }
    setMembersLoading(true);
    try {
      const list = await track1Repo.getSameCourseClassmates(
        currentUser.user_id,
        selectedCourse.course_id
      );
      setCourseMembers(list);
      setSelectedPeer((prev) =>
        prev ? list.find((item) => item.user_id === prev.user_id) || prev : null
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
      if (event.key === 'Escape') setSelectedCourse(null);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectedCourse]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const myCourses = useMemo(
    () => courses.filter((c) => myCourseIds.includes(c.course_id)),
    [courses, myCourseIds]
  );

  const { startCellMap, coveredCells } = useMemo(
    () => buildTimetableGrid(myCourses),
    [myCourses]
  );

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
      ? courses.find((c) => c.course_code.includes(form.course_code.trim()))
      : null;

  const handleEnroll = async (courseId) => {
    setSubmitting(true);
    try {
      const res = await track1Repo.enrollCourse(currentUser.user_id, courseId);
      setFeedback(
        res.ok
          ? { type: 'success', text: '已成功加入課表並自動填入對應時段格！' }
          : { type: 'error', text: res.error || '加入課程失敗，請稍後再試。' }
      );
      if (res.ok) await fetchCourses();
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
        await fetchCourses();
      } else {
        setFeedback({ type: 'error', text: res.error || '建立課程失敗，請稍後再試。' });
      }
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || '建立課程失敗，請稍後再試。' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLikePeer = async (targetUserId) => {
    setLikeSubmitting(true);
    try {
      const res = await track1Repo.sendCardLike(currentUser.user_id, targetUserId);
      setFeedback({
        type: res.ok ? 'success' : 'error',
        text: res.ok ? res.message : res.error || '操作失敗',
      });
      if (res.ok) await fetchSelectedMembers();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || '操作失敗，請稍後再試。' });
    } finally {
      setLikeSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-slate-400">
        載入 115-1 課表資料中...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {loadError && (
        <div className="p-3 rounded-xl text-xs bg-rose-50 border border-rose-200 text-rose-800 flex items-center justify-between">
          <span>{loadError}</span>
          <button type="button" onClick={fetchCourses} className="underline">
            重試
          </button>
        </div>
      )}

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

      {/* 1. 固定寬度表格課表（完全貼合手機寬，08:00 - 21:00 每小時一格） */}
      <section className={`bg-white border border-stone-200 rounded-2xl ${isMobileLayout ? 'p-2.5' : 'p-5'}`}>
        <div className="flex items-center justify-between gap-2 mb-2.5 px-0.5">
          <h2 className="text-xs sm:text-sm font-semibold text-slate-900 flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-slate-500" />
            我的 115-1 課表（{myCourses.length} 門）
          </h2>
          <span className="text-[10px] sm:text-[11px] text-slate-400">
            08:00–21:00 · 點課程看詳情
          </span>
        </div>

        <table className="w-full table-fixed border-collapse text-xs">
          <thead>
            <tr className="bg-stone-50 text-slate-500">
              <th className={`${isMobileLayout ? 'w-11 text-[10px]' : 'w-20 text-xs'} py-1.5 border border-stone-200 font-medium text-center`}>
                時間
              </th>
              {DAYS.map((d) => (
                <th
                  key={d.key}
                  className="py-1.5 border border-stone-200 font-medium text-center text-[11px] sm:text-xs"
                >
                  {isMobileLayout ? d.label : d.fullLabel}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERIODS.map((p) => (
              <tr key={p.num}>
                <td
                  className={`${
                    isMobileLayout ? 'h-10 text-[9px] leading-tight' : 'h-11 text-[11px]'
                  } border border-stone-200 bg-stone-50/70 text-center align-middle px-0.5 font-mono text-slate-500`}
                >
                  {isMobileLayout ? (
                    <>
                      <div className="font-semibold text-slate-700">{p.start}</div>
                      <div className="text-slate-400">{p.end}</div>
                    </>
                  ) : (
                    <span>{p.range}</span>
                  )}
                </td>
                {DAYS.map((d) => {
                  const cellKey = `${d.key}_${p.num}`;
                  if (coveredCells.has(cellKey)) return null;

                  const block = startCellMap[cellKey];
                  if (block) {
                    return (
                      <td
                        key={cellKey}
                        rowSpan={block.span}
                        className="border border-stone-200 p-0.5 align-top"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedCourse(block.course)}
                          className={`w-full h-full rounded-lg ${
                            isMobileLayout ? 'p-1' : 'p-1.5'
                          } text-left border shadow-sm hover:opacity-90 active:scale-[0.98] transition flex flex-col justify-between overflow-hidden ${block.colorClass}`}
                        >
                          <div
                            className={`font-semibold leading-tight break-words ${
                              isMobileLayout ? 'text-[10px] line-clamp-3' : 'text-xs line-clamp-2'
                            }`}
                          >
                            {block.course.course_name}
                          </div>
                          {!isMobileLayout && (
                            <div className="text-[10px] opacity-80 truncate mt-0.5">
                              {block.course.professor} · {block.span}hr
                            </div>
                          )}
                        </button>
                      </td>
                    );
                  }

                  return (
                    <td
                      key={cellKey}
                      className={`${isMobileLayout ? 'h-10' : 'h-11'} border border-stone-200 bg-white/60`}
                    />
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {myCourses.length === 0 && (
          <div className="mt-3 rounded-xl border border-dashed border-stone-300 bg-stone-50 px-3 py-3 text-center text-xs text-slate-500">
            課表還是空的。從下方搜尋課程加入，或建立一門課，加入後時段會自動填入。
          </div>
        )}
      </section>

      {/* 2. 防抖搜尋與隨需加課 */}
      <section className={`bg-white border border-stone-200 rounded-2xl ${isMobileLayout ? 'p-3.5' : 'p-5'}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">智慧搜尋與隨需加課</h2>
            <p className="text-[11px] text-slate-500">
              300ms 防抖搜尋與衝堂互斥防呆（08:00–21:00）
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(!showCreate)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg hover:bg-stone-100 flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> {showCreate ? '關閉表單' : '隨需建課'}
          </button>
        </div>

        <div className="relative mb-3">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="輸入課程名稱、課碼或教授姓氏..."
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
          />
        </div>

        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="mb-4 p-3.5 bg-stone-50 border border-stone-200 rounded-xl space-y-3"
          >
            <div className="text-xs font-semibold text-slate-700">
              隨需建立新課程（勾選固定節次自動填滿課表）
            </div>
            <div className="grid sm:grid-cols-3 gap-2">
              <input
                placeholder="課程代碼（如 306099001）"
                value={form.course_code}
                onChange={(e) => setForm({ ...form, course_code: e.target.value })}
                className="px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg"
              />
              <input
                placeholder="課程名稱"
                value={form.course_name}
                onChange={(e) => setForm({ ...form, course_name: e.target.value })}
                className="px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg"
              />
              <input
                placeholder="授課教師"
                value={form.professor}
                onChange={(e) => setForm({ ...form, professor: e.target.value })}
                className="px-3 py-2 text-xs bg-white border border-stone-300 rounded-lg"
              />
            </div>

            {duplicateHint && (
              <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
                系統已有相似課程：「{duplicateHint.course_name}（{duplicateHint.course_code}）」，建議直接加入。
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-1.5">
                <span className="text-[11px] text-slate-500">選擇星期與時段（08:00–21:00）：</span>
                <div className="flex gap-1">
                  {DAYS.map((d) => (
                    <button
                      type="button"
                      key={d.key}
                      onClick={() => setCreateDayFilter(d.key)}
                      className={`px-2 py-0.5 text-[11px] rounded-md border ${
                        createDayFilter === d.key
                          ? 'bg-slate-800 text-white border-slate-800'
                          : 'bg-white text-slate-600 border-stone-300'
                      }`}
                    >
                      {d.fullLabel}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                {PERIODS.map((p) => {
                  const slotId = `${createDayFilter}_${p.num}`;
                  const selected = form.time_slots.includes(slotId);
                  return (
                    <button
                      type="button"
                      key={slotId}
                      onClick={() => toggleSlot(slotId)}
                      className={`px-2 py-1 text-[11px] font-mono rounded-md border transition text-center ${
                        selected
                          ? 'bg-slate-800 text-white border-slate-800'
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
                  已選（共 {form.time_slots.length} 小時）：{formatSlots(form.time_slots)}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs bg-slate-800 text-white rounded-lg hover:bg-slate-700 disabled:opacity-50"
            >
              {submitting ? '檢查衝堂中...' : '建立課程並檢查衝堂'}
            </button>
          </form>
        )}

        {searchResults.length === 0 ? (
          <div className="p-5 text-center text-xs text-slate-400 border border-dashed border-stone-200 rounded-xl">
            查無符合「{debouncedQuery}」的課程，請點選右上角「隨需建課」。
          </div>
        ) : (
          <div className="space-y-2">
            {searchResults.map((c) => {
              const enrolled = myCourseIds.includes(c.course_id);
              return (
                <div
                  key={c.course_id}
                  className="p-3 border border-stone-200 rounded-xl flex items-center justify-between gap-2.5 hover:border-stone-300 transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-medium text-xs sm:text-sm text-slate-900">
                        {c.course_name}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">{c.course_code}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {c.professor} · {formatSlots(c.time_slots)}
                    </div>
                  </div>
                  {enrolled ? (
                    <button
                      type="button"
                      onClick={() => setSelectedCourse(c)}
                      className="text-xs text-slate-700 px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 rounded-lg shrink-0"
                    >
                      課堂資訊
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleEnroll(c.course_id)}
                      className="px-2.5 py-1.5 text-xs border border-slate-800 text-slate-800 rounded-lg hover:bg-slate-800 hover:text-white disabled:opacity-50 transition shrink-0"
                    >
                      加入課表
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. 課堂資訊卡 Modal */}
      {selectedCourse && (
        <div
          role="presentation"
          className="fixed inset-0 bg-slate-900/45 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedCourse(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="course-info-title"
            className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl p-5 space-y-4 shadow-xl max-h-[82vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-mono px-2 py-0.5 bg-stone-100 text-slate-500 rounded">
                  {selectedCourse.course_code}
                </span>
                <h3 id="course-info-title" className="text-base sm:text-lg font-semibold text-slate-900 mt-1">
                  {selectedCourse.course_name}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedCourse.professor} · {formatSlots(selectedCourse.time_slots)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCourse(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-stone-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const targetId = selectedCourse.course_id;
                setSelectedCourse(null);
                onOpenThread(targetId);
              }}
              className="w-full p-3.5 bg-slate-800 text-white rounded-xl hover:bg-slate-700 transition flex items-center justify-between"
            >
              <div className="flex items-center gap-3 text-left">
                <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-medium">進入課堂匿名討論串</div>
                  <div className="text-[11px] text-slate-300">
                    單串動態 UUID 安心問課業、發起雙盲邀請
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
            </button>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-500" />
                  課堂成員（{courseMembers.length} 位同學）
                </h4>
                <span className="text-[11px] text-slate-400">點擊頭像查看簡介與互讚</span>
              </div>

              {membersLoading ? (
                <div className="py-5 text-center text-xs text-slate-400">載入課堂成員中...</div>
              ) : courseMembers.length === 0 ? (
                <div className="py-5 text-center text-xs text-slate-400 bg-stone-50 rounded-xl border border-stone-200/70">
                  目前還沒有其他同學加入這門課的課表。
                </div>
              ) : (
                <div className={`grid ${isMobileLayout ? 'grid-cols-1' : 'sm:grid-cols-2'} gap-2`}>
                  {courseMembers.map((peer) => (
                    <CompactMemberCard
                      key={peer.user_id}
                      peer={peer}
                      onClick={() => setSelectedPeer(peer)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. 個人詳情彈窗 */}
      <MemberDetailModal
        peer={selectedPeer}
        submitting={likeSubmitting}
        onClose={() => setSelectedPeer(null)}
        onLike={handleLikePeer}
        onGoToMatches={() => {
          setSelectedPeer(null);
          setSelectedCourse(null);
          onGoToMatches();
        }}
      />
    </div>
  );
}
