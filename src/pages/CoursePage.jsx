import React, { useState, useEffect, useCallback } from 'react';
import { Search, Plus, AlertTriangle, Check, BookOpen } from 'lucide-react';
import { TIME_SLOT_OPTIONS } from '../lib/demoStore';
import { track1Repo } from '../lib/track1Repo';
import { useAuth } from '../context/AuthContext';

export default function CoursePage({ currentUser, onOpenThread }) {
  const { db } = useAuth();
  const [courses, setCourses] = useState([]);
  const [myCourseIds, setMyCourseIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState(null);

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

  // 前端 Debounce 防抖（300ms）
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const myCourses = courses.filter((c) => myCourseIds.includes(c.course_id));

  const searchResults = courses.filter((c) => {
    if (!debouncedQuery) return true;
    const q = debouncedQuery.toLowerCase();
    return (
      c.course_name.toLowerCase().includes(q) ||
      c.course_code.toLowerCase().includes(q) ||
      c.professor.toLowerCase().includes(q)
    );
  });

  // 重複字推薦提示：輸入課碼或課名時提醒既有課程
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
        ? { type: 'success', text: '已成功加入課表並解鎖該課程匿名討論串！' }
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
        text: `已隨需建立「${res.course?.course_name || form.course_name}」並加入課表！`,
      });
      setForm({ course_code: '', course_name: '', professor: '', time_slots: [] });
      setShowCreate(false);
      fetchCourses();
    } else {
      setFeedback({ type: 'error', text: res.error });
    }
  };

  const formatSlots = (slots = []) =>
    slots.map((id) => TIME_SLOT_OPTIONS.find((t) => t.id === id)?.label || id).join('、');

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
          <button onClick={fetchCourses} className="text-xs underline">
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

      {/* 我的課表 */}
      <section className="bg-white border border-stone-200 rounded-2xl p-5">
        <h2 className="text-sm font-semibold text-slate-900 mb-3 flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-slate-500" /> 我的 115-1 課表（共 {myCourses.length} 門）
        </h2>
        {myCourses.length === 0 ? (
          <p className="text-xs text-slate-400">尚未加入課程，請從下方搜尋或隨需建課。</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3">
            {myCourses.map((c) => (
              <div
                key={c.course_id}
                className="p-4 border border-stone-200 rounded-xl flex justify-between items-center bg-stone-50/50"
              >
                <div>
                  <div className="text-xs text-slate-400 font-mono">{c.course_code}</div>
                  <div className="font-medium text-slate-900">{c.course_name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {c.professor} · {formatSlots(c.time_slots)}
                  </div>
                </div>
                <button
                  onClick={() => onOpenThread(c.course_id)}
                  className="px-3 py-1.5 text-xs bg-slate-800 text-white rounded-lg hover:bg-slate-700 transition"
                >
                  進入討論串
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 防抖搜尋與隨需加課 */}
      <section className="bg-white border border-stone-200 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">智慧搜尋與隨需加課</h2>
            <p className="text-xs text-slate-500">
              內建 300ms 防抖機制與衝堂互斥防呆（同一時段僅限加入一門課）
            </p>
          </div>
          <button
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
          <form onSubmit={handleCreate} className="mb-5 p-4 bg-stone-50 border border-stone-200 rounded-xl space-y-3">
            <div className="text-xs font-semibold text-slate-700">隨需建立新課程（標準化時段防衝堂）</div>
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

            <div>
              <div className="text-xs text-slate-500 mb-1.5">勾選固定上課時段（禁止自由文字）：</div>
              <div className="flex flex-wrap gap-1.5">
                {TIME_SLOT_OPTIONS.map((slot) => {
                  const selected = form.time_slots.includes(slot.id);
                  return (
                    <button
                      type="button"
                      key={slot.id}
                      onClick={() => toggleSlot(slot.id)}
                      className={`px-2.5 py-1 text-xs rounded-md border transition ${
                        selected
                          ? 'bg-slate-800 text-white border-slate-800'
                          : 'bg-white text-slate-600 border-stone-300 hover:bg-stone-100'
                      }`}
                    >
                      {slot.label}
                    </button>
                  );
                })}
              </div>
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
                  className="p-3.5 border border-stone-200 rounded-xl flex items-center justify-between hover:border-stone-300 transition"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-slate-900">{c.course_name}</span>
                      <span className="text-[11px] font-mono text-slate-400">{c.course_code}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {c.professor} · 時段：{formatSlots(c.time_slots)}
                    </div>
                  </div>
                  {enrolled ? (
                    <span className="text-xs text-slate-400 px-3 py-1 bg-stone-100 rounded-lg">已加入</span>
                  ) : (
                    <button
                      disabled={submitting}
                      onClick={() => handleEnroll(c.course_id)}
                      className="px-3 py-1.5 text-xs border border-slate-800 text-slate-800 rounded-lg hover:bg-slate-800 hover:text-white disabled:opacity-50 transition"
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
    </div>
  );
}