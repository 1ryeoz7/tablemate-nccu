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
  { key: 'MON', label: '週一' },
  { key: 'TUE', label: '週二' },
  { key: 'WED', label: '週三' },
  { key: 'THU', label: '週四' },
  { key: 'FRI', label: '週五' },
];

const PERIODS = [
  { num: 1, time: '08:10' },
  { num: 2, time: '09:10' },
  { num: 3, time: '10:10' },
  { num: 4, time: '11:10' },
  { num: 5, time: '14:10' },
  { num: 6, time: '15:10' },
  { num: 7, time: '16:10' },
  { num: 8, time: '17:10' },
];

const ALL_SLOT_OPTIONS = DAYS.flatMap((d) =>
  PERIODS.map((p) => ({
    id: `${d.key}_${p.num}`,
    label: `${d.label.replace('週', '')} ${p.num} (${p.time})`,
    shortLabel: `${d.label.replace('週', '')}${p.num}`,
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

// 將課表節次整理成連續時長區塊（供 <table> rowSpan 自動填滿空格）
function buildTimetableGrid(myCourses) {
  const startCellMap = {}; // key: "MON_3" -> { course, span, colorClass }
  const coveredCells = new Set(); // 被合併佔用的後續節次

  myCourses.forEach((course, idx) => {
    const colorClass = COURSE_COLORS[idx % COURSE_COLORS.length];
    const byDay = {};

    (course.time_slots || []).forEach((slotId) => {
      const [day, rawPeriod] = slotId.split('_');
      const period = Number(rawPeriod);
      if (!day || Number.isNaN(period)) return;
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
        startCellMap[`${day}_${start}`] = { course, span, colorClass };
        for (let offset = 1; offset < span; offset += 1) {
          coveredCells.add(`${day}_${start + offset}`);
        }
        i += span;
      }
    });
  });

  return { startCellMap, coveredCells };
}

export default function CoursePage({ currentUser, onOpenThread, onGoToMatches }) {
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

  // 課堂資訊卡與成員彈窗狀態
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

  // 載入已點選課程的課堂成員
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
      // 同步更新目前開啟中的個人詳情狀態（如按讚後即時變為已送出或已配對）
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

  // 搜尋 300ms Debounce 防抖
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
      c.course_name.toLowerCase().includes(q) ||
      c.course_code.toLowerCase().includes(q) ||
      c.professor.toLowerCase().includes(q)
    );
  });

  const duplicateHint =
    form.course_code.trim().length >= 4
      ? courses.find((c) => c.course_code.includes(form.course_code.trim()))
      : null;

  const handleEnroll = async (courseId) => {
    setSubmitting(true);
    const res = await track1Repo.enrollCourse(currentUser.user_id, courseId);
    setSubmitting(false);
    setFeedback(
      res.ok
        ? { type: 'success', text: '已成功加入課表並自動填入對應時段格！' }
        : { type: 'error', text: res.error }
    );
    if (res.ok) fetchCourses();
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
    const res = await track1Repo.createAndEnrollCourse(currentUser.user_id, form);
    setSubmitting(false);
    if (res.ok) {
      setFeedback({
        type: 'success',
        text: `已隨需建立「${res.course?.course_name || form.course_name}」並填入課表！`,
      });
      setForm({ course_code: '', course_name: '', professor: '', time_slots: [] });
      setShowCreate(false);
      fetchCourses();
    } else {
      setFeedback({ type: 'error', text: res.error });
    }
  };

  const handleLikePeer = async (targetUserId) => {
    setLikeSubmitting(true);
    const res = await track1Repo.sendCardLike(currentUser.user_id, targetUserId);
    setLikeSubmitting(false);
    setFeedback({
      type: res.ok ? 'success' : 'error',
      text: res.ok ? res.message : res.error || '操作失敗',
    });
    if (res.ok) fetchSelectedMembers();
  };

  if (loading) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-slate-400">
        載入 115-1 課表資料中...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {loadError && (
        <div className="p-3.5 rounded-xl text-sm bg-rose-50 border border-rose-200 text-rose-800 flex items-center justify-between">
          <span>{loadError}</span>
          <button type="button" onClick={fetchCourses} className="text-xs underline">
            重試
          </button>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-sm flex items-start gap-2.5 border ${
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

      {/* 1. 標準表格課表（每小時一格，連續節次自動合併填滿） */}
      <section className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-500" /> 我的 115-1 課表（已修 {myCourses.length} 門）
          </h2>
          <span className="text-[11px] text-slate-400">點擊課表中的課程可開啟課堂資訊卡</span>
        </div>

        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full min-w-[540px] border-collapse table-fixed text-xs">
            <thead>
              <tr className="bg-stone-50 text-slate-500">
                <th className="w-16 py-2 px-1 border border-stone-200 font-medium text-center">
                  節次
                </th>
                {DAYS.map((d) => (
                  <th
                    key={d.key}
                    className="py-2 px-1 border border-stone-200 font-medium text-center"
                  >
                    {d.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERIODS.map((p) => (
                <tr key={p.num}>
                  <td className="h-14 border border-stone-200 bg-stone-50/60 text-center align-middle px-1">
                    <div className="font-semibold text-slate-700 text-xs">第 {p.num} 節</div>
                    <div className="text-[10px] text-slate-400">{p.time}</div>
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
                          className="border border-stone-200 p-1 align-top"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedCourse(block.course)}
                            className={`w-full h-full min-h-[48px] rounded-xl p-2 text-left border shadow-sm hover:opacity-90 active:scale-[0.99] transition flex flex-col justify-between ${block.colorClass}`}
                          >
                            <div>
                              <div className="font-semibold text-xs leading-snug line-clamp-2">
                                {block.course.course_name}
                              </div>
                              <div className="text-[10px] opacity-80 mt-0.5 truncate">
                                {block.course.professor}
                              </div>
                            </div>
                            <div className="text-[10px] opacity-75 mt-1">
                              {block.span} 小時 · 點擊詳情
                            </div>
                          </button>
                        </td>
                      );
                    }

                    return (
                      <td
                        key={cellKey}
                        className="h-14 border border-stone-200 bg-white/50"
                      />
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. 防抖搜尋與隨需加課 */}
      <section className="bg-white border border-stone-200 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">智慧搜尋與隨需加課</h2>
            <p className="text-xs text-slate-500">
              內建 300ms 防抖與衝堂互斥防呆（同一時段僅限加入一門課）
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(!showCreate)}
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg hover:bg-stone-100 flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" /> {showCreate ? '關閉建課表單' : '查無課程？隨需建立'}
          </button>
        </div>

        <div className="relative mb-4">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="輸入課程名稱、9 碼課碼或教授姓氏（如：系統分析、財務管理）"
            className="w-full pl-9 pr-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
          />
        </div>

        {showCreate && (
          <form
            onSubmit={handleCreate}
            className="mb-5 p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-3"
          >
            <div className="text-xs font-semibold text-slate-700">
              隨需建立新課程（勾選固定節次自動計算課堂時長）
            </div>
            <div className="grid sm:grid-cols-3 gap-2.5">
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
              <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                系統已有相似課程：「{duplicateHint.course_name}（{duplicateHint.course_code}）」，建議直接從下方清單加入以匯流同課同學。
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs text-slate-500">勾選固定上課時段（禁止自由文字）：</span>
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
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PERIODS.map((p) => {
                  const slotId = `${createDayFilter}_${p.num}`;
                  const selected = form.time_slots.includes(slotId);
                  return (
                    <button
                      type="button"
                      key={slotId}
                      onClick={() => toggleSlot(slotId)}
                      className={`px-2.5 py-1 text-xs rounded-md border transition ${
                        selected
                          ? 'bg-slate-800 text-white border-slate-800'
                          : 'bg-white text-slate-600 border-stone-300 hover:bg-stone-100'
                      }`}
                    >
                      第 {p.num} 節 ({p.time})
                    </button>
                  );
                })}
              </div>
              {form.time_slots.length > 0 && (
                <div className="text-[11px] text-slate-500">
                  已選時段（共 {form.time_slots.length} 小時）：{formatSlots(form.time_slots)}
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
          <div className="p-6 text-center text-xs text-slate-400 border border-dashed border-stone-200 rounded-xl">
            查無符合「{debouncedQuery}」的課程，請點選右上角「隨需建立」新增此課。
          </div>
        ) : (
          <div className="space-y-2.5">
            {searchResults.map((c) => {
              const enrolled = myCourseIds.includes(c.course_id);
              return (
                <div
                  key={c.course_id}
                  className="p-3.5 border border-stone-200 rounded-xl flex items-center justify-between gap-3 hover:border-stone-300 transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm text-slate-900">{c.course_name}</span>
                      <span className="text-[11px] font-mono text-slate-400">{c.course_code}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {c.professor} · 時段：{formatSlots(c.time_slots)}
                    </div>
                  </div>
                  {enrolled ? (
                    <button
                      type="button"
                      onClick={() => setSelectedCourse(c)}
                      className="text-xs text-slate-700 px-3 py-1.5 bg-stone-100 hover:bg-stone-200 rounded-lg shrink-0"
                    >
                      課堂資訊
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleEnroll(c.course_id)}
                      className="px-3 py-1.5 text-xs border border-slate-800 text-slate-800 rounded-lg hover:bg-slate-800 hover:text-white disabled:opacity-50 transition shrink-0"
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

      {/* 3. 課堂資訊卡 Modal（點擊課表上課程後開啟：含討論串入口與課堂成員） */}
      {selectedCourse && (
        <div
          className="fixed inset-0 bg-slate-900/45 z-40 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedCourse(null)}
        >
          <div
            className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 課堂標題列 */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-mono px-2 py-0.5 bg-stone-100 text-slate-500 rounded">
                  {selectedCourse.course_code}
                </span>
                <h3 className="text-lg font-semibold text-slate-900 mt-1">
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

            {/* 課堂匿名討論串入口 */}
            <button
              type="button"
              onClick={() => {
                const targetId = selectedCourse.course_id;
                setSelectedCourse(null);
                onOpenThread(targetId);
              }}
              className="w-full p-4 bg-slate-800 text-white rounded-xl hover:bg-slate-700 transition flex items-center justify-between"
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

            {/* 課堂成員列表（頭像 + 名字 + 灰字系級） */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-500" />
                  課堂成員（{courseMembers.length} 位同學）
                </h4>
                <span className="text-[11px] text-slate-400">點擊頭像查看簡介與互讚</span>
              </div>

              {membersLoading ? (
                <div className="py-6 text-center text-xs text-slate-400">載入課堂成員中...</div>
              ) : courseMembers.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400 bg-stone-50 rounded-xl border border-stone-200/70">
                  目前還沒有其他同學加入這門課的課表。
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-2.5">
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

      {/* 4. 個人詳情彈窗（從課堂成員點入） */}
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