import React, { useState, useEffect } from "react";
import { Shield, BookOpen, MessageSquare, Heart, Users, LogOut, Pencil } from "lucide-react";
import { useAuth } from "./context/AuthContext";
import { track1Repo } from "./lib/track1Repo";
import { supabase } from "./lib/supabaseClient";
import PhoneFrame from "./components/PhoneFrame";
import ProfileModal from "./components/ProfileModal";
import { getAvatarColor } from "./components/MemberDetailModal";
import MobileTableMateApp from "./components/MobileTableMateApp";
import LoginPage from "./pages/LoginPage";
import CardMatchPage from "./pages/CardMatchPage";
import ChatPage from "./pages/ChatPage";

const DAY_CODE_TO_NUM = { MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5 };
const DAY_NUM_TO_CODE = { 1: "MON", 2: "TUE", 3: "WED", 4: "THU", 5: "FRI" };

const DEMO_COURSES = [
  {
    id: "c-101",
    course_code: "306012001",
    name: "系統分析與設計",
    day_of_week: 2,
    start_time: "14:00",
    end_time: "16:00",
    location: "商館 260305",
    instructor: "陳教授",
  },
  {
    id: "c-102",
    course_code: "306008001",
    name: "資料結構",
    day_of_week: 1,
    start_time: "10:00",
    end_time: "12:00",
    location: "資訊 140201",
    instructor: "林教授",
  },
  {
    id: "c-103",
    course_code: "306025001",
    name: "資料庫管理",
    day_of_week: 3,
    start_time: "09:00",
    end_time: "12:00",
    location: "商館 260402",
    instructor: "王教授",
  },
  {
    id: "c-104",
    course_code: "002156001",
    name: "大學英文（一）",
    day_of_week: 4,
    start_time: "13:00",
    end_time: "15:00",
    location: "季陶 340405",
    instructor: "張教授",
  },
];

const DEMO_MEMBERS = {
  "c-101": [
    {
      id: "demo-1",
      name: "林姿妤",
      department: "資管三",
      tags: ["想找期末組員", "前端/UI"],
      bio: "喜歡把複雜流程拆成簡單畫面，期中期末都會提前對進度。",
    },
    {
      id: "demo-2",
      name: "張哲瑋",
      department: "金融二",
      tags: ["資料整理", "簡報排版"],
      bio: "負責彙整訪談與流程圖，歡迎一起討論專案方向。",
    },
  ],
  "c-102": [
    {
      id: "demo-3",
      name: "黃柏翰",
      department: "資管二",
      tags: ["演算法刷題", "除錯小幫手"],
      bio: "習慣先把邊界條件想清楚再寫程式，歡迎一起討論。",
    },
  ],
};

function mapDbCourseToUi(row) {
  const slots = Array.isArray(row.time_slots) ? row.time_slots : [];
  let dayNum = 1;
  let startTime = "09:00";
  let endTime = "11:00";

  if (slots.length > 0) {
    const [dayCode, periodStr] = String(slots[0]).split("_");
    dayNum = DAY_CODE_TO_NUM[dayCode] || 1;
    const periods = slots
      .map((s) => Number(String(s).split("_")[1]))
      .filter((n) => !Number.isNaN(n))
      .sort((a, b) => a - b);
    if (periods.length > 0) {
      const startHour = Math.min(20, Math.max(8, periods[0] + 7));
      const endHour = Math.min(22, Math.max(startHour + 1, periods[periods.length - 1] + 8));
      startTime = `${String(startHour).padStart(2, "0")}:00`;
      endTime = `${String(endHour).padStart(2, "0")}:00`;
    }
  }

  return {
    id: row.course_id || row.id,
    course_code: row.course_code || "",
    name: row.course_name || row.name || "未命名課程",
    instructor: row.professor || row.instructor || "",
    day_of_week: dayNum,
    start_time: startTime,
    end_time: endTime,
    location: `${row.semester || "115-1"}${slots.length ? ` · ${slots.join(", ")}` : ""}`,
    time_slots: slots,
  };
}

function buildTimeSlotsFromUi(dayNum, startTime, endTime) {
  const code = DAY_NUM_TO_CODE[Number(dayNum)] || "MON";
  const startH = Math.max(8, Math.floor(Number(String(startTime).split(":")[0]) || 9));
  const endH = Math.max(startH + 1, Math.ceil(Number(String(endTime).split(":")[0]) || startH + 2));
  const slots = [];
  for (let h = startH; h < endH; h += 1) {
    slots.push(`${code}_${Math.max(1, h - 7)}`);
  }
  return slots;
}

export default function App() {
  const {
    db,
    demoUsers,
    currentUser,
    loading,
    isSupabaseEnabled,
    updateProfile,
    demoLoginAs,
    resetDemo,
    logout,
  } = useAuth();

  const [tab, setTab] = useState("courses");
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [pendingInvitesCount, setPendingInvitesCount] = useState(0);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const [availableCourses, setAvailableCourses] = useState(DEMO_COURSES);
  const [myCourses, setMyCourses] = useState([DEMO_COURSES[0]]);
  const [threadsByCourse, setThreadsByCourse] = useState({});
  const [likedUserIds, setLikedUserIds] = useState([]);

  // 若已連上 Supabase，載入 courses 總表與目前使用者的修課清單
  useEffect(() => {
    if (!isSupabaseEnabled || !supabase) return;
    let cancelled = false;

    async function loadCloudCourses() {
      const { data: allRows } = await supabase
        .from("courses")
        .select("*")
        .order("course_code", { ascending: true })
        .limit(100);

      if (!cancelled && Array.isArray(allRows) && allRows.length > 0) {
        setAvailableCourses(allRows.map(mapDbCourseToUi));
      }

      if (currentUser?.user_id) {
        const { data: enrolledRows } = await supabase
          .from("user_courses")
          .select("course_id, courses(*)")
          .eq("user_id", currentUser.user_id);

        if (!cancelled && Array.isArray(enrolledRows) && enrolledRows.length > 0) {
          const mapped = enrolledRows
            .map((r) => r.courses)
            .filter(Boolean)
            .map(mapDbCourseToUi);
          if (mapped.length > 0) setMyCourses(mapped);
        }
      }
    }

    loadCloudCourses();
    return () => {
      cancelled = true;
    };
  }, [isSupabaseEnabled, currentUser]);

  useEffect(() => {
    if (!currentUser) {
      setPendingInvitesCount(0);
      return;
    }
    let cancelled = false;
    track1Repo.getPendingInvitesCount(currentUser.user_id).then((count) => {
      if (!cancelled) setPendingInvitesCount(count);
    });
    return () => {
      cancelled = true;
    };
  }, [currentUser, db, tab]);

  const handleSelectTab = (nextTab) => {
    if (nextTab === "threads") {
      setSelectedCourseId(null);
    }
    setTab(nextTab);
  };

  const handleGoToMatches = () => {
    setTab("chat");
  };

  const handleResetDemo = () => {
    resetDemo();
    setSelectedCourseId(null);
    setTab("courses");
  };

  // 搜尋雲端 courses 表（優先比對 course_code，其次課名與教授）
  const handleSearchCourses = async (query) => {
    const q = query.trim();
    if (!isSupabaseEnabled || !supabase) {
      return availableCourses;
    }
    const { data, error } = await supabase
      .from("courses")
      .select("*")
      .or(`course_code.ilike.%${q}%,course_name.ilike.%${q}%,professor.ilike.%${q}%`)
      .limit(30);

    if (error || !Array.isArray(data)) {
      return availableCourses;
    }
    return data.map(mapDbCourseToUi);
  };

  // 確認加入現有課程（走 Supabase enroll_course_safe RPC 檢查衝堂並寫入）
  const handleAddCourseToSchedule = async (course) => {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      String(course.id || "")
    );

    if (isSupabaseEnabled && supabase && currentUser?.user_id && isUuid) {
      const { data, error } = await supabase.rpc("enroll_course_safe", {
        p_course_id: course.id,
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      if (data && data.ok === false) {
        return { ok: false, error: data.error || "此時段已有衝堂課程" };
      }
    }

    setMyCourses((prev) => (prev.some((c) => c.id === course.id) ? prev : [...prev, course]));
    return { ok: true };
  };

  // 隨需建立新課程並確認加入（走 Supabase create_and_enroll_course_safe RPC）
  const handleCreateCustomCourse = async (newCourse) => {
    if (isSupabaseEnabled && supabase && currentUser?.user_id) {
      const slots = buildTimeSlotsFromUi(
        newCourse.day_of_week,
        newCourse.start_time,
        newCourse.end_time
      );
      const { data, error } = await supabase.rpc("create_and_enroll_course_safe", {
        p_semester: "115-1",
        p_course_code: newCourse.course_code || `CUSTOM-${String(Date.now()).slice(-4)}`,
        p_course_name: newCourse.name,
        p_professor: newCourse.instructor || "未填寫教師",
        p_time_slots: slots,
      });

      if (error) {
        return { ok: false, error: error.message };
      }
      if (data && data.ok === false) {
        return { ok: false, error: data.error || "建立並加入課程失敗" };
      }

      const savedCourse = {
        ...newCourse,
        id: data?.course_id || newCourse.id,
        time_slots: slots,
      };
      setAvailableCourses((prev) =>
        prev.some((c) => c.id === savedCourse.id) ? prev : [savedCourse, ...prev]
      );
      setMyCourses((prev) =>
        prev.some((c) => c.id === savedCourse.id) ? prev : [...prev, savedCourse]
      );
      return { ok: true };
    }

    setAvailableCourses((prev) => [newCourse, ...prev]);
    setMyCourses((prev) => [...prev, newCourse]);
    return { ok: true };
  };

  const handleToggleLike = (memberId) => {
    setLikedUserIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  const handleCreateAnonymousPost = (courseId, content) => {
    const newPost = {
      id: `t-${Date.now()}`,
      content,
      created_at: "剛剛",
    };
    setThreadsByCourse((prev) => ({
      ...prev,
      [courseId]: [newPost, ...(prev[courseId] || [])],
    }));
  };

  const navItems = [
    { key: "courses", label: "課表", icon: BookOpen },
    { key: "threads", label: "討論串", icon: MessageSquare },
    { key: "cards", label: "同課認識", icon: Heart },
    { key: "chat", label: "配對解鎖", icon: Users, badge: pendingInvitesCount },
  ];

  const mobileBottomNav = (
    <nav aria-label="手機底部導覽" className="grid grid-cols-4 py-1.5 bg-white">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = tab === item.key;
        return (
          <button
            type="button"
            key={item.key}
            onClick={() => handleSelectTab(item.key)}
            className={`relative flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition ${
              active ? "text-slate-900" : "text-slate-400 hover:text-slate-600"
            }`}
          >
            <div className="relative">
              <Icon className="w-5 h-5" />
              {item.badge > 0 && (
                <span className="absolute -top-1.5 -right-2.5 px-1.5 text-[9px] bg-slate-800 text-white rounded-full">
                  {item.badge}
                </span>
              )}
            </div>
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );

  const appBody = loading ? (
    <div className="min-h-full bg-stone-50 flex items-center justify-center p-8 text-sm text-slate-500">
      載入校園身分驗證中...
    </div>
  ) : !currentUser ? (
    <LoginPage />
  ) : (
    <div className="min-h-full bg-stone-50 pb-4">
      <header className="bg-white border-b border-stone-200 sticky top-0 z-30">
        <div className="px-3.5 h-12 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-slate-800 text-white flex items-center justify-center">
              <Shield className="w-3.5 h-3.5" />
            </div>
            <span className="font-semibold text-sm text-slate-900">TableMate 課伴</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              title="編輯個人卡片與 LINE / IG"
              className="flex items-center gap-1.5 px-2 py-1 rounded-xl hover:bg-stone-100 transition"
            >
              {currentUser.avatar_url ? (
                <img
                  src={currentUser.avatar_url}
                  alt={currentUser.nickname}
                  className="w-7 h-7 rounded-lg object-cover border border-stone-200"
                />
              ) : (
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-semibold ${getAvatarColor(
                    currentUser.nickname
                  )}`}
                >
                  {(currentUser.nickname || "?").slice(0, 1)}
                </div>
              )}
              <span className="text-xs text-slate-700 font-medium">
                {currentUser.nickname}
              </span>
              <Pencil className="w-3 h-3 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={logout}
              title="登出"
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-stone-100"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="px-2 py-2">
        {(tab === "courses" || tab === "threads") && (
          <MobileTableMateApp
            courses={myCourses}
            availableCourses={availableCourses}
            membersByCourse={DEMO_MEMBERS}
            threadsByCourse={threadsByCourse}
            likedUserIds={likedUserIds}
            onToggleLike={handleToggleLike}
            onCreateAnonymousPost={handleCreateAnonymousPost}
            onAddCourseToSchedule={handleAddCourseToSchedule}
            onCreateCustomCourse={handleCreateCustomCourse}
            onSearchCourses={handleSearchCourses}
          />
        )}
        {tab === "cards" && (
          <CardMatchPage
            currentUser={currentUser}
            selectedCourseId={selectedCourseId}
            onSelectCourse={setSelectedCourseId}
            onGoToMatches={handleGoToMatches}
          />
        )}
        {tab === "chat" && <ChatPage currentUser={currentUser} />}
      </main>

      <ProfileModal
        open={showProfileModal}
        currentUser={currentUser}
        onClose={() => setShowProfileModal(false)}
        onSave={updateProfile}
      />
    </div>
  );

  return (
    <PhoneFrame
      bottomNav={mobileBottomNav}
      isSupabaseEnabled={isSupabaseEnabled}
      demoUsers={demoUsers}
      currentUser={currentUser}
      onSwitchUser={demoLoginAs}
      onResetDemo={handleResetDemo}
      onJumpTab={handleSelectTab}
    >
      {appBody}
    </PhoneFrame>
  );
}
