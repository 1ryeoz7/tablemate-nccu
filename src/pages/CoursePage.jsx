import React, { useState, useEffect } from 'react';
import { Search, Plus, AlertTriangle, Check, BookOpen, Heart, Users, ShieldAlert } from 'lucide-react';
import {
  TIME_SLOT_OPTIONS,
  enrollCourse,
  createAndEnrollCourse,
  likeClassmateCard,
} from '../lib/demoStore';

export default function CoursePage({ db, currentUser, onOpenThread }) {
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

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const myCourseIds = db.userCourses
    .filter((uc) => uc.user_id === currentUser.user_id)
    .map((uc) => uc.course_id);

  const myCourses = db.courses.filter((c) => myCourseIds.includes(c.course_id));

  // 找出所有與我有「共同修課」的同堂課同學（實名卡片區）
  const classmateIds = [
    ...new Set(
      db.userCourses
        .filter((uc) => myCourseIds.includes(uc.course_id) && uc.user_id !== currentUser.user_id)
        .map((uc) => uc.user_id)
    ),
  ];
  const classmates = db.users.filter((u) => classmateIds.includes(u.user_id));

  const searchResults = db.courses.filter((c) => {
    if (!debouncedQuery) return true;
    const q = debouncedQuery.toLowerCase();
    return (
      c.course_name.toLowerCase().includes(q) ||
      c.course_code.toLowerCase().includes(q) ||
      c.professor.toLowerCase().includes(q)
    );
  });

  const handleEnroll = (courseId) => {
    const res = enrollCourse(currentUser.user_id, courseId);
    setFeedback(
      res.ok
        ? { type: 'success', text: '已成功加入課表並解鎖該課程匿名討論串！' }
        : { type: 'error', text: res.error }
    );
  };

  const handleLikeCard = (targetUserId) => {
    const res = likeClassmateCard(currentUser.user_id, targetUserId);
    setFeedback(
      res.ok
        ? { type: 'success', text: res.message }
        : { type: 'error', text: res.error }
    );
  };

  const toggleSlot = (slotId) => {
    setForm((prev) => ({
      ...prev,
      time_slots: prev.time_slots.includes(slotId)
        ? prev.time_slots.filter((s) => s !== slotId)
        : [...prev.time_slots, slotId],
    }));
  };

  const handleCreate = (e) => {
    e.preventDefault();
    const res = createAndEnrollCourse(currentUser.user_id, form);
    if (res.ok) {
      setFeedback({ type: 'success', text: `已隨需建立「${res.course.course_name}」並加入課表！` });
      setForm({ course_code: '', course_name: '', professor: '', time_slots: [] });
      setShowCreate(false);
    } else {
      setFeedback({ type: 'error', text: res.error });
    }
  };

  const formatSlots = (slots) =>
    slots.map((id) => TIME_SLOT_OPTIONS.find((t) => t.id === id)?.label || id).join('、');

  return (
    <div className="space-y-6">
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

      {/* 區塊一：我的課表 */}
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

      {/* 區塊二：同堂課實名卡片互讚配對（補齊第二階段核心規格） */}
      {classmates.length > 0 && (
        <section className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-500" /> 同堂課成員實名卡片（互相按讚解鎖 LINE / IG）
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              系統自動高亮共同修習課程；雙方皆按讚後即時解鎖外部社群聯絡方式。
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {classmates.map((mate) => {
              const sharedCourses = myCourses.filter((c) =>
                db.userCourses.some((uc) => uc.user_id === mate.user_id && uc.course_id === c.course_id)
              );
              const myMemo = db.muteList.find(
                (m) => m.owner_id === currentUser.user_id && m.target_id === mate.user_id
              );
              const existingMatch = db.matchesInvites.find(
                (m) =>
                  (m.sender_id === currentUser.user_id && m.receiver_id === mate.user_id) ||
                  (m.sender_id === mate.user_id && m.receiver_id === currentUser.user_id)
              );

              return (
                <div
                  key={mate.user_id}
                  className="p-4 border border-stone-200 rounded-xl bg-stone-50/60 flex flex-col justify-between space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-slate-900">{mate.nickname}</span>
                      <span className="text-[11px] text-slate-500">{mate.department}</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5">{mate.bio}</p>

                    {/* 共同修課高亮標籤 */}
                    <div className="flex flex-wrap gap-1.5 mt-2.5">
                      {sharedCourses.map((sc) => (
                        <span
                          key={sc.course_id}
                          className="px-2 py-0.5 text-[11px] bg-slate-800 text-white rounded-md"
                        >
                          同課：{sc.course_name}
                        </span>
                      ))}
                      {mate.interests?.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 text-[11px] bg-white border border-stone-200 text-slate-600 rounded-md"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>

                    {/* 私有社交備忘錄警示（僅自己可見） */}
                    {myMemo && (
                      <div className="mt-2.5 px-2.5 py-1.5 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-800 flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>私有備忘：{myMemo.private_memo}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-stone-200/70 flex justify-end">
                    {existingMatch?.status === 'matched' ? (
                      <span className="text-xs text-emerald-700 font-medium">
                        ✓ 已互讚解鎖（請至「雙盲配對與聯絡解鎖」查看 LINE / IG）
                      </span>
                    ) : existingMatch?.sender_id === currentUser.user_id ? (
                      <span className="text-xs text-slate-400">已送出按讚，等待對方回應</span>
                    ) : (
                      <button
                        onClick={() => handleLikeCard(mate.user_id)}
                        className="px-3 py-1.5 text-xs bg-slate-800 text-white rounded-lg hover:bg-slate-700 flex items-center gap-1.5 transition"
                      >
                        <Heart className="w-3.5 h-3.5" />
                        {existingMatch?.receiver_id === currentUser.user_id
                          ? '對方已對你按讚！回讚立即解鎖'
                          : '按讚認識'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 區塊三：防抖搜尋與隨需加課 */}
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
              className="px-4 py-2 text-xs bg-slate-800 text-white rounded-lg hover:bg-slate-700"
            >
              建立課程並檢查衝堂
            </button>
          </form>
        )}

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
                    onClick={() => handleEnroll(c.course_id)}
                    className="px-3 py-1.5 text-xs border border-slate-800 text-slate-800 rounded-lg hover:bg-slate-800 hover:text-white transition"
                  >
                    加入課表
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
