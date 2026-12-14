import React, { useMemo, useState } from "react";

const DAYS = [
  { key: 1, label: "週一", code: "MON" },
  { key: 2, label: "週二", code: "TUE" },
  { key: 3, label: "週三", code: "WED" },
  { key: 4, label: "週四", code: "THU" },
  { key: 5, label: "週五", code: "FRI" },
];

const HOURS = Array.from({ length: 14 }, (_, i) => i + 8); // 08:00 ~ 21:00
const HOUR_HEIGHT = 60;

function parseHourFloat(timeStr) {
  if (!timeStr) return 9;
  const [h, m = "0"] = String(timeStr).split(":");
  return Number(h) + Number(m) / 60;
}

function getDayLabel(dayNum) {
  return DAYS.find((d) => d.key === Number(dayNum))?.label || `週${dayNum}`;
}

function normalizeCourseTitle(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[\s()（）【】[\]・\-_.]/g, "");
}

function computeRelevance(course, rawQuery) {
  const q = String(rawQuery || "").trim().toLowerCase();
  if (!q) return { score: 10, reasons: [] };

  const code = String(course.course_code || "").toLowerCase();
  const name = String(course.name || "").toLowerCase();
  const normName = normalizeCourseTitle(course.name);
  const normQ = normalizeCourseTitle(q);
  const instructor = String(course.instructor || "").toLowerCase();
  const timeText = `${getDayLabel(course.day_of_week)} ${course.start_time || ""}-${course.end_time || ""} ${course.location || ""}`.toLowerCase();

  let score = 0;
  const reasons = [];

  if (code && code === q) {
    score += 100;
    reasons.push("編號完全相符");
  } else if (code && code.startsWith(q)) {
    score += 85;
    reasons.push("編號前綴相符");
  } else if (code && code.includes(q)) {
    score += 70;
    reasons.push("編號包含關鍵字");
  }

  if (name.includes(q) || (normQ && normName.includes(normQ))) {
    score += 65;
    reasons.push("課名包含關鍵字");
  }

  if (instructor.includes(q)) {
    score += 45;
    reasons.push("授課老師相符");
  }

  if (timeText.includes(q)) {
    score += 35;
    reasons.push("時間／地點相符");
  }

  const chars = Array.from(normQ).filter((ch) => ch.trim().length > 0);
  if (chars.length > 0) {
    let hitCount = 0;
    for (const ch of chars) {
      if (normName.includes(ch) || code.includes(ch) || instructor.includes(ch)) {
        hitCount += 1;
      }
    }
    if (hitCount > 0) {
      score += hitCount * 14;
      if (reasons.length === 0) {
        reasons.push("字詞相關推薦");
      }
    }
  }

  return { score, reasons };
}

export default function MobileTableMateApp({
  courses = [],
  availableCourses = [],
  membersByCourse = {},
  threadsByCourse = {},
  likedUserIds = [],
  onToggleLike,
  onCreateAnonymousPost,
  onAddCourseToSchedule,
  onCreateCustomCourse,
  onSearchCourses,
}) {
  const [mainTab, setMainTab] = useState("schedule");
  const [selectedDay, setSelectedDay] = useState(1);
  const [showAddDrawer, setShowAddDrawer] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [remoteResults, setRemoteResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [pendingConfirmCourse, setPendingConfirmCourse] = useState(null);
  const [enrollFeedback, setEnrollFeedback] = useState(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [customCode, setCustomCode] = useState("");
  const [customName, setCustomName] = useState("");
  const [customInstructor, setCustomInstructor] = useState("");
  const [customDay, setCustomDay] = useState(1);
  const [customStart, setCustomStart] = useState("09:00");
  const [customEnd, setCustomEnd] = useState("11:00");
  const [customLocation, setCustomLocation] = useState("");

  const [sheetCourse, setSheetCourse] = useState(null);
  const [sheetTab, setSheetTab] = useState("discussion");
  const [selectedMember, setSelectedMember] = useState(null);
  const [sheetAnonInput, setSheetAnonInput] = useState("");

  const [aggCourseId, setAggCourseId] = useState(null);
  const [aggAnonInput, setAggAnonInput] = useState("");

  const dayCourses = useMemo(() => {
    return courses
      .filter((c) => Number(c.day_of_week ?? c.day ?? 1) === selectedDay)
      .map((c) => {
        const start = parseHourFloat(c.start_time ?? c.startHour);
        const end = parseHourFloat(c.end_time ?? c.endHour ?? start + 2);
        const topPx = Math.max(0, (start - 8) * HOUR_HEIGHT);
        const heightPx = Math.max(HOUR_HEIGHT, (end - start) * HOUR_HEIGHT - 4);
        return {
          ...c,
          topPx,
          heightPx,
          timeLabel: `${c.start_time ?? `${start}:00`} - ${c.end_time ?? `${end}:00`}`,
        };
      });
  }, [courses, selectedDay]);

  const allKnownCourses = useMemo(() => {
    const map = new Map();
    [...availableCourses, ...(remoteResults || [])].forEach((c) => {
      if (!c) return;
      const key = `${c.course_code || ""}-${c.name || ""}-${c.day_of_week || ""}-${c.start_time || ""}`;
      if (!map.has(key)) map.set(key, c);
    });
    return Array.from(map.values());
  }, [availableCourses, remoteResults]);

  const matchedCourses = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return allKnownCourses;

    return allKnownCourses
      .map((c) => ({ course: c, ...computeRelevance(c, q) }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => ({ ...item.course, _reasons: item.reasons }));
  }, [allKnownCourses, searchQuery]);

  const similarExistingCourses = useMemo(() => {
    if (!showCreateForm) return [];
    const codeInput = customCode.trim().toLowerCase();
    const normNameInput = normalizeCourseTitle(customName);
    const dayNum = Number(customDay);

    if (!codeInput && normNameInput.length < 1) return [];

    return allKnownCourses
      .map((c) => {
        const reasons = [];
        const cCode = String(c.course_code || "").toLowerCase();
        const cNormName = normalizeCourseTitle(c.name);
        const sameDayTime =
          Number(c.day_of_week) === dayNum &&
          String(c.start_time || "") === String(customStart || "");

        if (codeInput && cCode && (cCode === codeInput || cCode.includes(codeInput))) {
          reasons.push(cCode === codeInput ? "課程編號完全相同" : "課程編號相近");
        }

        if (
          normNameInput.length >= 1 &&
          cNormName &&
          (cNormName.includes(normNameInput) || normNameInput.includes(cNormName))
        ) {
          reasons.push("課名相近");
        }

        if (sameDayTime && reasons.length > 0) {
          reasons.push("同星期同時段");
        }

        return { course: c, reasons };
      })
      .filter((item) => item.reasons.length > 0)
      .slice(0, 3);
  }, [showCreateForm, customCode, customName, customDay, customStart, allKnownCourses]);

  const handleSearchChange = async (value) => {
    setSearchQuery(value);
    setEnrollFeedback(null);
    if (!onSearchCourses) return;

    const trimmed = value.trim();
    if (!trimmed) {
      setRemoteResults(null);
      return;
    }

    setSearching(true);
    try {
      const list = await onSearchCourses(trimmed);
      if (Array.isArray(list) && list.length > 0) {
        setRemoteResults(list);
      }
    } finally {
      setSearching(false);
    }
  };

  const handleConfirmEnroll = async () => {
    if (!pendingConfirmCourse) return;
    setEnrollFeedback(null);

    const handler = pendingConfirmCourse._isNewCustom
      ? onCreateCustomCourse || onAddCourseToSchedule
      : onAddCourseToSchedule;

    const res = await handler?.(pendingConfirmCourse);
    if (res && res.ok === false) {
      setEnrollFeedback({ type: "error", text: res.error || "加入課程失敗" });
      return;
    }

    setSelectedDay(Number(pendingConfirmCourse.day_of_week || 1));
    setEnrollFeedback({
      type: "success",
      text: `已加入「${pendingConfirmCourse.name}」至${getDayLabel(pendingConfirmCourse.day_of_week)}課表`,
    });
    setPendingConfirmCourse(null);
    setShowCreateForm(false);
  };

  const handleOpenCreateWithQuery = () => {
    const q = searchQuery.trim();
    const looksLikeCode = /^[0-9A-Za-z-]+$/.test(q);
    setCustomCode(looksLikeCode ? q : "");
    setCustomName(looksLikeCode ? "" : q);
    setCustomInstructor("");
    setCustomLocation("");
    setEnrollFeedback(null);
    setShowCreateForm(true);
  };

  const handlePrepareCustomConfirm = (e) => {
    e.preventDefault();
    setEnrollFeedback(null);
    const trimmedName = customName.trim();
    if (!trimmedName) {
      setEnrollFeedback({ type: "error", text: "請輸入課程名稱" });
      return;
    }
    if (parseHourFloat(customEnd) <= parseHourFloat(customStart)) {
      setEnrollFeedback({ type: "error", text: "結束時間必須晚於開始時間" });
      return;
    }

    setPendingConfirmCourse({
      id: `custom-${Date.now()}`,
      course_code: customCode.trim() || `CUSTOM-${String(Date.now()).slice(-4)}`,
      name: trimmedName,
      instructor: customInstructor.trim() || "未填寫教師",
      day_of_week: Number(customDay),
      start_time: customStart,
      end_time: customEnd,
      location: customLocation.trim() || "教室未填",
      _isNewCustom: true,
    });
  };

  const openCourseSheet = (course, defaultTab = "discussion") => {
    setSheetCourse(course);
    setSelectedMember(null);
    setSheetTab(defaultTab);
  };

  const handleSheetAnonSubmit = (e) => {
    e.preventDefault();
    if (!sheetAnonInput.trim() || !sheetCourse) return;
    onCreateAnonymousPost?.(sheetCourse.id, sheetAnonInput.trim());
    setSheetAnonInput("");
  };

  const handleAggAnonSubmit = (e) => {
    e.preventDefault();
    if (!aggAnonInput.trim() || !aggCourseId) return;
    onCreateAnonymousPost?.(aggCourseId, aggAnonInput.trim());
    setAggAnonInput("");
  };

  const sheetMembers = sheetCourse ? membersByCourse[sheetCourse.id] || [] : [];
  const sheetThreads = sheetCourse ? threadsByCourse[sheetCourse.id] || [] : [];
  const activeAggCourse = courses.find((c) => c.id === aggCourseId) || null;
  const activeAggThreads = aggCourseId ? threadsByCourse[aggCourseId] || [] : [];

  return (
    <div className="mx-auto min-h-screen max-w-md bg-slate-50 pb-20 text-slate-900 shadow-sm">
      {mainTab === "schedule" && (
        <>
          <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 pt-3 pb-3 backdrop-blur">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-base font-bold">課伴週課表</h1>
                <p className="text-[11px] text-slate-500">
                  點選課堂開啟資訊卡、討論串與成員
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAddDrawer((v) => !v);
                  setPendingConfirmCourse(null);
                  setEnrollFeedback(null);
                }}
                className="rounded-full bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white active:scale-95"
              >
                {showAddDrawer ? "完成" : "+ 加課"}
              </button>
            </div>

            <div className="mt-3 grid grid-cols-5 gap-1.5">
              {DAYS.map((d) => {
                const active = selectedDay === d.key;
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => setSelectedDay(d.key)}
                    className={`rounded-xl py-2 text-xs font-semibold transition ${
                      active
                        ? "bg-indigo-600 text-white shadow-xs"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </header>

          {showAddDrawer && (
            <div className="space-y-3 border-b border-indigo-100 bg-indigo-50/70 p-3">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-950">
                    搜尋／即時推薦課程（編號優先，打字即推）
                  </span>
                  {searching && (
                    <span className="text-[11px] text-indigo-600">比對中...</span>
                  )}
                </div>
                <div className="relative">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder="輸入編號（如 306012001）或課名 / 老師 / 關鍵字"
                    className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 pr-14 text-xs focus:border-indigo-600 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => handleSearchChange("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600"
                    >
                      清除
                    </button>
                  )}
                </div>
              </div>

              {pendingConfirmCourse && (
                <div className="rounded-2xl border-2 border-indigo-600 bg-white p-3.5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                      確認加入課程資訊
                    </span>
                    {pendingConfirmCourse.course_code && (
                      <span className="font-mono text-[11px] font-semibold text-slate-500">
                        #{pendingConfirmCourse.course_code}
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 text-sm font-bold text-slate-900">
                    {pendingConfirmCourse.name}
                  </div>
                  <div className="mt-1 space-y-0.5 text-xs text-slate-600">
                    <div>授課老師：{pendingConfirmCourse.instructor || "未填寫"}</div>
                    <div>
                      上課時間：{getDayLabel(pendingConfirmCourse.day_of_week)}{" "}
                      {pendingConfirmCourse.start_time} - {pendingConfirmCourse.end_time}
                    </div>
                    {pendingConfirmCourse.location && (
                      <div>地點備註：{pendingConfirmCourse.location}</div>
                    )}
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPendingConfirmCourse(null)}
                      className="rounded-xl bg-slate-100 py-2 text-xs font-semibold text-slate-700"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmEnroll}
                      className="rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white active:bg-indigo-700"
                    >
                      確認加入課表
                    </button>
                  </div>
                </div>
              )}

              {enrollFeedback && (
                <div
                  className={`rounded-xl px-3 py-2 text-xs font-medium ${
                    enrollFeedback.type === "error"
                      ? "bg-rose-100 text-rose-800"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  {enrollFeedback.text}
                </div>
              )}

              <div className="space-y-2">
                {searchQuery.trim() && matchedCourses.length > 0 && (
                  <div className="text-[11px] font-semibold text-indigo-800">
                    為你推薦相近／同群課程（先確認是否為同課，避免重複建群）：
                  </div>
                )}

                <div className="max-h-56 space-y-2 overflow-y-auto">
                  {matchedCourses.map((ac) => {
                    const alreadyAdded = courses.some((c) => c.id === ac.id);
                    return (
                      <button
                        key={ac.id}
                        type="button"
                        disabled={alreadyAdded}
                        onClick={() => {
                          setPendingConfirmCourse(ac);
                          setEnrollFeedback(null);
                        }}
                        className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                          alreadyAdded
                            ? "border-slate-200 bg-slate-100/80 opacity-65"
                            : "border-indigo-200 bg-white active:bg-indigo-50"
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-1.5">
                            {ac.course_code && (
                              <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                                {ac.course_code}
                              </span>
                            )}
                            <span className="truncate text-xs font-bold text-slate-900">
                              {ac.name}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {ac.instructor ? `${ac.instructor} · ` : ""}
                            {getDayLabel(ac.day_of_week)} {ac.start_time} - {ac.end_time}
                          </div>
                          {searchQuery.trim() && ac._reasons?.length > 0 && (
                            <div className="mt-0.5 text-[10px] font-medium text-indigo-600">
                              推薦原因：{ac._reasons.join("、")}
                            </div>
                          )}
                        </div>
                        <span className="shrink-0 text-xs font-semibold text-indigo-600">
                          {alreadyAdded ? "已加入" : "選擇確認 ›"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-indigo-200/80 bg-white/90 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-600">
                    都沒有符合的課程？
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      showCreateForm ? setShowCreateForm(false) : handleOpenCreateWithQuery()
                    }
                    className="rounded-lg bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    {showCreateForm ? "收起自訂表單" : "+ 自己建立新課程"}
                  </button>
                </div>

                {showCreateForm && (
                  <form
                    onSubmit={handlePrepareCustomConfirm}
                    className="mt-2.5 space-y-2.5 border-t border-slate-100 pt-2.5"
                  >
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-indigo-900">
                        課程編號｜建議填寫（9碼校務代碼，可確保與同學同群）
                      </label>
                      <input
                        type="text"
                        value={customCode}
                        onChange={(e) => setCustomCode(e.target.value)}
                        placeholder="例如：306012001（建議填寫9碼校務代碼）"
                        className="w-full rounded-xl border border-slate-300 px-2.5 py-1.5 font-mono text-xs focus:border-indigo-600 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <input
                        type="text"
                        value={customName}
                        onChange={(e) => setCustomName(e.target.value)}
                        placeholder="課程名稱（必填）"
                        className="col-span-2 rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs focus:border-indigo-600 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={customInstructor}
                        onChange={(e) => setCustomInstructor(e.target.value)}
                        placeholder="授課老師"
                        className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-xs focus:border-indigo-600 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <select
                        value={customDay}
                        onChange={(e) => setCustomDay(Number(e.target.value))}
                        className="rounded-xl border border-slate-300 px-2 py-1.5 text-xs"
                      >
                        {DAYS.map((d) => (
                          <option key={d.key} value={d.key}>
                            {d.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="time"
                        value={customStart}
                        onChange={(e) => setCustomStart(e.target.value)}
                        className="rounded-xl border border-slate-300 px-2 py-1.5 text-xs"
                      />
                      <input
                        type="time"
                        value={customEnd}
                        onChange={(e) => setCustomEnd(e.target.value)}
                        className="rounded-xl border border-slate-300 px-2 py-1.5 text-xs"
                      />
                    </div>

                    <input
                      type="text"
                      value={customLocation}
                      onChange={(e) => setCustomLocation(e.target.value)}
                      placeholder="教室或備註（選填）"
                      className="w-full rounded-xl border border-slate-300 px-3 py-1.5 text-xs focus:border-indigo-600 focus:outline-none"
                    />

                    {similarExistingCourses.length > 0 && (
                      <div className="rounded-xl border border-amber-300 bg-amber-50 p-2.5">
                        <div className="text-[11px] font-bold text-amber-900">
                          再次提醒：系統已有相近課程（避免重複開群）
                        </div>
                        <div className="mt-1.5 space-y-1.5">
                          {similarExistingCourses.map(({ course: sc, reasons }) => {
                            const alreadyAdded = courses.some((c) => c.id === sc.id);
                            return (
                              <div
                                key={sc.id}
                                className="flex items-center justify-between rounded-lg border border-amber-200 bg-white px-2.5 py-1.5"
                              >
                                <div className="min-w-0 pr-2">
                                  <div className="truncate text-xs font-bold text-slate-900">
                                    {sc.course_code ? `[${sc.course_code}] ` : ""}
                                    {sc.name}
                                  </div>
                                  <div className="text-[10px] text-amber-700">
                                    {reasons.join(" · ")}（{getDayLabel(sc.day_of_week)}{" "}
                                    {sc.start_time}-{sc.end_time}）
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={alreadyAdded}
                                  onClick={() => {
                                    setPendingConfirmCourse(sc);
                                    setEnrollFeedback(null);
                                  }}
                                  className="shrink-0 rounded-md bg-amber-600 px-2 py-1 text-[11px] font-semibold text-white disabled:bg-slate-300"
                                >
                                  {alreadyAdded ? "已加入" : "加入同群"}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      className="w-full rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white"
                    >
                      下一步：預覽確認課程資訊
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}

          <div className="px-3 pt-3">
            <div
              className="relative rounded-2xl border border-slate-200 bg-white"
              style={{ height: `${HOURS.length * HOUR_HEIGHT}px` }}
            >
              {HOURS.map((h, idx) => (
                <div
                  key={h}
                  style={{ top: `${idx * HOUR_HEIGHT}px`, height: `${HOUR_HEIGHT}px` }}
                  className="absolute inset-x-0 flex border-b border-slate-100"
                >
                  <div className="w-14 shrink-0 pt-1.5 text-center text-[11px] font-medium text-slate-400">
                    {String(h).padStart(2, "0")}:00
                  </div>
                  <div className="flex-1 border-l border-slate-100" />
                </div>
              ))}

              {dayCourses.map((course) => (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => openCourseSheet(course, "discussion")}
                  style={{
                    top: `${course.topPx + 2}px`,
                    height: `${course.heightPx}px`,
                    left: "60px",
                    right: "8px",
                  }}
                  className="absolute z-10 flex flex-col justify-between rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-left shadow-xs transition active:scale-[0.99]"
                >
                  <div>
                    <div className="line-clamp-1 text-sm font-bold text-indigo-950">
                      {course.course_code ? `${course.course_code} ` : ""}
                      {course.name}
                    </div>
                    <div className="text-[11px] font-medium text-indigo-700">
                      {course.timeLabel}
                      {course.instructor ? ` · ${course.instructor}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-indigo-600">
                    <span className="truncate">{course.location || "課堂資訊卡"}</span>
                    <span className="shrink-0 font-semibold">查看 →</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {mainTab === "threads" && (
        <>
          <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
            {!activeAggCourse ? (
              <div>
                <h1 className="text-base font-bold">匿名課程討論串</h1>
                <p className="text-[11px] text-slate-500">
                  先選擇課程進入，再查看話題串與匿名發問
                </p>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAggCourseId(null)}
                  className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700"
                >
                  ← 課堂彙整
                </button>
                <h1 className="truncate text-base font-bold">{activeAggCourse.name}</h1>
              </div>
            )}
          </header>

          {!activeAggCourse ? (
            <div className="space-y-2.5 p-3">
              {courses.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-400">
                  尚未加入課程，先到「課表」加入課程即可查看各課討論彙整。
                </div>
              ) : (
                courses.map((course) => {
                  const count = (threadsByCourse[course.id] || []).length;
                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => setAggCourseId(course.id)}
                      className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs active:bg-slate-50"
                    >
                      <div className="min-w-0 pr-3">
                        <div className="truncate text-sm font-bold text-slate-900">
                          {course.name}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">
                          {course.instructor || "課程匿名討論區"}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-xs font-semibold text-indigo-600">
                          {count} 則話題
                        </div>
                        <div className="text-[11px] text-slate-400">進入討論 ›</div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            <div className="flex min-h-[calc(100vh-116px)] flex-col justify-between">
              <div className="space-y-2.5 p-3">
                {activeAggThreads.length === 0 ? (
                  <p className="py-10 text-center text-xs text-slate-400">
                    這門課還沒有匿名話題，在下方輸入問題發問吧。
                  </p>
                ) : (
                  activeAggThreads.map((post) => (
                    <div
                      key={post.id}
                      className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs"
                    >
                      <div className="flex justify-between text-[11px] text-slate-400">
                        <span>匿名同學</span>
                        <span>{post.created_at || "剛剛"}</span>
                      </div>
                      <p className="mt-1.5 text-sm text-slate-800">{post.content}</p>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleAggAnonSubmit}
                className="sticky bottom-14 flex gap-2 border-t border-slate-200 bg-white p-3"
              >
                <input
                  type="text"
                  value={aggAnonInput}
                  onChange={(e) => setAggAnonInput(e.target.value)}
                  placeholder="匿名發問..."
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white active:bg-indigo-700"
                >
                  送出
                </button>
              </form>
            </div>
          )}
        </>
      )}

      {sheetCourse && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45">
          <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl">
            <div className="border-b border-slate-100 px-4 pt-3 pb-3">
              <div className="mx-auto mb-2.5 h-1.5 w-10 rounded-full bg-slate-200" />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                    課堂資訊卡
                  </span>
                  <h2 className="mt-1 text-base font-bold">{sheetCourse.name}</h2>
                  <p className="text-xs text-slate-500">
                    {sheetCourse.timeLabel}
                    {sheetCourse.location ? ` · ${sheetCourse.location}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSheetCourse(null);
                    setSelectedMember(null);
                  }}
                  className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600"
                >
                  關閉
                </button>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSheetTab("discussion");
                    setSelectedMember(null);
                  }}
                  className={`rounded-xl py-2 text-xs font-semibold ${
                    sheetTab === "discussion"
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  課堂討論串（{sheetThreads.length}）
                </button>
                <button
                  type="button"
                  onClick={() => setSheetTab("members")}
                  className={`rounded-xl py-2 text-xs font-semibold ${
                    sheetTab === "members"
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  課堂成員（{sheetMembers.length}）
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3">
              {sheetTab === "discussion" && (
                <div className="space-y-2.5 pb-3">
                  {sheetThreads.length === 0 ? (
                    <p className="py-8 text-center text-xs text-slate-400">
                      這門課還沒有匿名討論，在下方輸入問題發問吧。
                    </p>
                  ) : (
                    sheetThreads.map((t) => (
                      <div
                        key={t.id}
                        className="rounded-2xl border border-slate-200 bg-slate-50 p-3"
                      >
                        <div className="flex justify-between text-[11px] text-slate-400">
                          <span>匿名同學</span>
                          <span>{t.created_at || "剛剛"}</span>
                        </div>
                        <p className="mt-1 text-sm text-slate-800">{t.content}</p>
                      </div>
                    ))
                  )}
                </div>
              )}

              {sheetTab === "members" && (
                <div className="pb-3">
                  {!selectedMember ? (
                    <div className="space-y-2">
                      {sheetMembers.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setSelectedMember(m)}
                          className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left active:bg-slate-50"
                        >
                          <img
                            src={
                              m.avatar ||
                              "https://api.dicebear.com/7.x/thumbs/svg?seed=" + m.id
                            }
                            alt={m.name}
                            className="h-11 w-11 shrink-0 rounded-full bg-slate-100 object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-semibold text-slate-900">
                              {m.name}
                            </div>
                            <div className="truncate text-xs text-slate-400">
                              {m.department || "系級未填寫"}
                            </div>
                          </div>
                          <span className="text-xs text-slate-400">›</span>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <button
                        type="button"
                        onClick={() => setSelectedMember(null)}
                        className="mb-3 text-xs font-semibold text-slate-500"
                      >
                        ← 返回成員列表
                      </button>

                      <div className="flex items-center gap-3">
                        <img
                          src={
                            selectedMember.avatar ||
                            "https://api.dicebear.com/7.x/thumbs/svg?seed=" +
                              selectedMember.id
                          }
                          alt={selectedMember.name}
                          className="h-14 w-14 rounded-full bg-white object-cover"
                        />
                        <div>
                          <div className="text-base font-bold text-slate-900">
                            {selectedMember.name}
                          </div>
                          <div className="text-xs text-slate-400">
                            {selectedMember.department || "系級未填寫"}
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {(selectedMember.tags || ["同課同學", "歡迎討論"]).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs text-slate-700"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>

                      <p className="mt-3 text-sm leading-relaxed text-slate-700">
                        {selectedMember.bio || "這位同學尚未填寫簡介。"}
                      </p>

                      <button
                        type="button"
                        onClick={() => onToggleLike?.(selectedMember.id, sheetCourse.id)}
                        className={`mt-4 w-full rounded-xl py-2.5 text-sm font-semibold text-white transition active:scale-[0.99] ${
                          likedUserIds.includes(selectedMember.id)
                            ? "bg-rose-600"
                            : "bg-slate-900"
                        }`}
                      >
                        {likedUserIds.includes(selectedMember.id) ? "已按讚 ✓" : "互讚認識"}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {sheetTab === "discussion" && (
              <form
                onSubmit={handleSheetAnonSubmit}
                className="flex gap-2 border-t border-slate-200 bg-white p-3"
              >
                <input
                  type="text"
                  value={sheetAnonInput}
                  onChange={(e) => setSheetAnonInput(e.target.value)}
                  placeholder="在這堂課匿名發問..."
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-600 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white active:bg-indigo-700"
                >
                  送出
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto grid max-w-md grid-cols-2 border-t border-slate-200 bg-white/95 backdrop-blur">
        <button
          type="button"
          onClick={() => setMainTab("schedule")}
          className={`py-3 text-xs font-semibold ${
            mainTab === "schedule" ? "text-indigo-600" : "text-slate-500"
          }`}
        >
          課表首頁
        </button>
        <button
          type="button"
          onClick={() => {
            setMainTab("threads");
            setAggCourseId(null);
          }}
          className={`py-3 text-xs font-semibold ${
            mainTab === "threads" ? "text-indigo-600" : "text-slate-500"
          }`}
        >
          匿名課程討論
        </button>
      </nav>
    </div>
  );
}
