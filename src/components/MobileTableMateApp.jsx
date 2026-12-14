import React, { useMemo, useState } from "react";

const DAYS = [
  { key: 1, label: "週一" },
  { key: 2, label: "週二" },
  { key: 3, label: "週三" },
  { key: 4, label: "週四" },
  { key: 5, label: "週五" },
];

const HOURS = Array.from({ length: 14 }, (_, i) => i + 8); // 08:00 ~ 21:00
const HOUR_HEIGHT = 60;

function parseHourFloat(timeStr) {
  if (!timeStr) return 9;
  const [h, m = "0"] = String(timeStr).split(":");
  return Number(h) + Number(m) / 60;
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
}) {
  const [mainTab, setMainTab] = useState("schedule"); // "schedule" | "threads"
  const [selectedDay, setSelectedDay] = useState(1);
  const [showAddDrawer, setShowAddDrawer] = useState(false);

  const [sheetCourse, setSheetCourse] = useState(null);
  const [sheetTab, setSheetTab] = useState("discussion"); // "discussion" | "members"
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
                onClick={() => setShowAddDrawer((v) => !v)}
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
            <div className="border-b border-indigo-100 bg-indigo-50/70 p-3">
              <div className="mb-2 text-xs font-semibold text-indigo-950">
                加入課程（依時長自動填滿對應小時格）
              </div>
              <div className="space-y-2">
                {availableCourses.map((ac) => (
                  <button
                    key={ac.id}
                    type="button"
                    onClick={() => onAddCourseToSchedule?.(ac)}
                    className="flex w-full items-center justify-between rounded-xl border border-indigo-200 bg-white px-3 py-2.5 text-left active:bg-indigo-50"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900">{ac.name}</div>
                      <div className="text-[11px] text-slate-500">
                        週{ac.day_of_week} · {ac.start_time} - {ac.end_time}
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-indigo-600">+ 加入</span>
                  </button>
                ))}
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
                      {course.name}
                    </div>
                    <div className="text-[11px] font-medium text-indigo-700">
                      {course.timeLabel}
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
