import React, { useState, useEffect } from "react";
import { Shield, BookOpen, MessageSquare, Heart, Users, LogOut, Pencil } from "lucide-react";
import { useAuth } from "./context/AuthContext";
import { track1Repo } from "./lib/track1Repo";
import PhoneFrame from "./components/PhoneFrame";
import ProfileModal from "./components/ProfileModal";
import { getAvatarColor } from "./components/MemberDetailModal";
import MobileTableMateApp from "./components/MobileTableMateApp";
import LoginPage from "./pages/LoginPage";
import CardMatchPage from "./pages/CardMatchPage";
import ChatPage from "./pages/ChatPage";

const DEMO_COURSES = [
  {
    id: "c-101",
    name: "系統分析與設計",
    day_of_week: 2,
    start_time: "14:00",
    end_time: "16:00",
    location: "115-1 · TUE_7, TUE_8",
    instructor: "陳教授",
  },
  {
    id: "c-102",
    name: "資料結構",
    day_of_week: 1,
    start_time: "10:00",
    end_time: "12:00",
    location: "115-1 · MON_3, MON_4",
    instructor: "林教授",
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

  const [myCourses, setMyCourses] = useState([DEMO_COURSES[0]]);
  const [threadsByCourse, setThreadsByCourse] = useState({});
  const [likedUserIds, setLikedUserIds] = useState([]);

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

  const handleAddCourseToSchedule = (course) => {
    setMyCourses((prev) => (prev.some((c) => c.id === course.id) ? prev : [...prev, course]));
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
            availableCourses={DEMO_COURSES}
            membersByCourse={DEMO_MEMBERS}
            threadsByCourse={threadsByCourse}
            likedUserIds={likedUserIds}
            onToggleLike={handleToggleLike}
            onCreateAnonymousPost={handleCreateAnonymousPost}
            onAddCourseToSchedule={handleAddCourseToSchedule}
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
