import React, { useState, useEffect, useRef } from "react";
import {
  Shield,
  BookOpen,
  MessageSquare,
  Heart,
  Users,
  LogOut,
  Pencil,
  ChevronUp,
  ChevronDown,
  X,
  Sparkles,
} from "lucide-react";
import { useAuth } from "./context/AuthContext";
import { track1Repo } from "./lib/track1Repo";
import { supabase } from "./lib/supabaseClient";
import PhoneFrame from "./components/PhoneFrame";
import ProfileModal from "./components/ProfileModal";
import MemberDetailModal, {
  getAvatarColor,
  resolveRelationStatus,
} from "./components/MemberDetailModal";
import MobileTableMateApp from "./components/MobileTableMateApp";
import LoginPage from "./pages/LoginPage";
import ThreadPage from "./pages/ThreadPage";
import CardMatchPage from "./pages/CardMatchPage";
import ChatPage from "./pages/ChatPage";

const DAY_CODE_TO_NUM = { MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5 };
const DAY_NUM_TO_CODE = { 1: "MON", 2: "TUE", 3: "WED", 4: "THU", 5: "FRI" };
const DAY_NUM_TO_LABEL = { 1: "週一", 2: "週二", 3: "週三", 4: "週四", 5: "週五" };
const CREATED_CHATS_KEY = "tablemate_created_chats_v1";
const SENT_REQUESTS_KEY = "tablemate_sent_requests_v1";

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
      user_id: "demo-1",
      id: "demo-1",
      nickname: "林姿妤",
      name: "林姿妤",
      department: "資管三",
      tags: ["想找期末組員", "前端/UI"],
      bio: "喜歡把複雜流程拆成簡單畫面，期中期末都會提前對進度。",
      line_id: "ziyu_lin03",
      ig_account: "@ziyu.design",
    },
    {
      user_id: "demo-2",
      id: "demo-2",
      nickname: "張哲瑋",
      name: "張哲瑋",
      department: "金融二",
      tags: ["資料整理", "簡報排版"],
      bio: "負責彙整訪談與流程圖，歡迎一起討論專案方向。",
      line_id: "weichang_fin",
      ig_account: "@wei.notes",
    },
  ],
  "c-102": [
    {
      user_id: "demo-3",
      id: "demo-3",
      nickname: "黃柏翰",
      name: "黃柏翰",
      department: "資管二",
      tags: ["演算法刷題", "除錯小幫手"],
      bio: "習慣先把邊界條件想清楚再寫程式，歡迎一起討論。",
      line_id: "bohan_cs",
      ig_account: "@bohan.dev",
    },
  ],
};

function mapDbCourseToUi(row) {
  const slots = Array.isArray(row.time_slots) ? row.time_slots : [];
  let dayNum = 1;
  let startTime = "09:00";
  let endTime = "11:00";

  if (slots.length > 0) {
    const [dayCode] = String(slots[0]).split("_");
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
    course_id: row.course_id || row.id,
    course_code: row.course_code || "",
    name: row.course_name || row.name || "未命名課程",
    course_name: row.course_name || row.name || "未命名課程",
    instructor: row.professor || row.instructor || "",
    professor: row.professor || row.instructor || "",
    day_of_week: dayNum,
    start_time: startTime,
    end_time: endTime,
    location: row.location || `${row.semester || "115-1"}${slots.length ? ` · ${slots.join(", ")}` : ""}`,
    time_slots: slots,
  };
}

function normalizeCourseForSheet(course) {
  if (!course) return null;
  if (course.start_time && course.end_time) {
    return {
      ...course,
      id: course.id || course.course_id,
      course_id: course.course_id || course.id,
      name: course.name || course.course_name || "未命名課程",
      course_name: course.course_name || course.name || "未命名課程",
      instructor: course.instructor || course.professor || "未填寫",
    };
  }
  return mapDbCourseToUi(course);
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

function loadJsonStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 忽略儲存限制
  }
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
  const [selectedCourseMeta, setSelectedCourseMeta] = useState(null);
  const [pendingInvitesCount, setPendingInvitesCount] = useState(0);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const [availableCourses, setAvailableCourses] = useState(DEMO_COURSES);
  const [myCourses, setMyCourses] = useState([DEMO_COURSES[0]]);

  // 全域課堂資訊卡狀態
  const [infoSheetCourse, setInfoSheetCourse] = useState(null);
  const [infoSheetMembers, setInfoSheetMembers] = useState([]);
  const [infoSheetMembersLoading, setInfoSheetMembersLoading] = useState(false);
  const [membersExpanded, setMembersExpanded] = useState(false);
  const [selectedSheetMember, setSelectedSheetMember] = useState(null);
  const [sheetLikeSubmitting, setSheetLikeSubmitting] = useState(false);
  const [sheetMatchNotice, setSheetMatchNotice] = useState(null);
  const dragStartYRef = useRef(null);

  // 已傳送申請的對象 ID 與已配對聊天室
  const [sentRequestIds, setSentRequestIds] = useState(() =>
    loadJsonStorage(SENT_REQUESTS_KEY, [])
  );
  const [createdChats, setCreatedChats] = useState(() =>
    loadJsonStorage(CREATED_CHATS_KEY, [])
  );
  const [activeChatId, setActiveChatId] = useState(null);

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

  const handleMarkRequestSent = (peerId) => {
    if (!peerId) return;
    setSentRequestIds((prev) => {
      if (prev.includes(peerId)) return prev;
      const next = [...prev, peerId];
      saveJsonStorage(SENT_REQUESTS_KEY, next);
      return next;
    });
  };

  const handleOpenCourseInfo = async (rawCourse) => {
    const normalized = normalizeCourseForSheet(rawCourse);
    if (!normalized) return;

    setInfoSheetCourse(normalized);
    setMembersExpanded(false);
    setSelectedSheetMember(null);
    setSheetMatchNotice(null);
    setInfoSheetMembersLoading(true);

    try {
      const targetId = normalized.course_id || normalized.id;
      let list = [];
      if (currentUser?.user_id && targetId) {
        list = await track1Repo
          .getSameCourseClassmates(currentUser.user_id, targetId)
          .catch(() => []);
      }

      if (!list || list.length === 0) {
        const fallbackDemo =
          DEMO_MEMBERS[targetId] ||
          DEMO_MEMBERS[
            DEMO_COURSES.find((c) => c.course_code === normalized.course_code)?.id
          ] ||
          [];
        list = fallbackDemo;
      }
      setInfoSheetMembers(list);
    } finally {
      setInfoSheetMembersLoading(false);
    }
  };

  const handleCloseCourseInfo = () => {
    setInfoSheetCourse(null);
    setMembersExpanded(false);
    setSelectedSheetMember(null);
    setSheetMatchNotice(null);
  };

  const handleCreateChatForPeer = (peer) => {
    if (!peer) return null;
    const peerId = peer.user_id || peer.id;
    const matchId = `chat_${peerId}`;

    const chatRecord = {
      match_id: matchId,
      peer: {
        user_id: peerId,
        nickname: peer.nickname || peer.name || "同課夥伴",
        department: peer.department || "政大同學",
        bio: peer.bio || "",
        tags: peer.tags || peer.interest_tags || [],
        avatar_url: peer.avatar_url || peer.avatar || "",
        line_id: peer.line_id || "已解鎖，可於聊天室互換",
        ig_account: peer.ig_account || "已解鎖，可於聊天室互換",
      },
      systemNotice: "你們現在可以開始聊天了",
      created_at: new Date().toISOString(),
    };

    setCreatedChats((prev) => {
      const exists = prev.some((c) => c.match_id === matchId || c.peer?.user_id === peerId);
      const next = exists ? prev : [chatRecord, ...prev];
      saveJsonStorage(CREATED_CHATS_KEY, next);
      return next;
    });

    return matchId;
  };

  // 按下「互讚認識」：若雙方互讚則配對成功並建立聊天室；否則轉為「已傳送申請」
  const handleFriendMemberFromSheet = async (memberId, memberObj) => {
    const member = memberObj || selectedSheetMember;
    if (!member) return;

    setSheetLikeSubmitting(true);
    try {
      let isMutualMatch = false;

      if (currentUser?.user_id && !String(memberId).startsWith("demo-")) {
        const res = await track1Repo.sendCardLike(currentUser.user_id, memberId);
        if (res?.ok) {
          isMutualMatch = Boolean(
            res.matched ||
              res.status === "matched" ||
              String(res.message || "").includes("配對") ||
              String(res.message || "").includes("解鎖")
          );
        }
      }

      if (isMutualMatch) {
        const matchId = handleCreateChatForPeer(member);
        setSheetMatchNotice({
          matchId,
          peerName: member.nickname || member.name,
          text: "你們現在可以開始聊天了",
        });
      } else {
        handleMarkRequestSent(memberId);
      }
    } finally {
      setSheetLikeSubmitting(false);
    }
  };

  const handleJumpToCreatedChat = (matchId) => {
    handleCloseCourseInfo();
    setActiveChatId(matchId || null);
    setTab("chat");
  };

  const handleSelectTab = (nextTab) => {
    if (nextTab === "threads" || nextTab === "cards") {
      setSelectedCourseId(null);
      setSelectedCourseMeta(null);
    }
    setTab(nextTab);
  };

  const handleOpenCourseThread = (course) => {
    const targetId = course?.course_id || course?.id || null;
    handleCloseCourseInfo();
    setSelectedCourseId(targetId);
    setSelectedCourseMeta(course || null);
    setTab("threads");
  };

  const handleGoToMatches = (matchId = null) => {
    if (matchId) setActiveChatId(matchId);
    setTab("chat");
  };

  const handleResetDemo = () => {
    resetDemo();
    setSelectedCourseId(null);
    setSelectedCourseMeta(null);
    setCreatedChats([]);
    setSentRequestIds([]);
    saveJsonStorage(CREATED_CHATS_KEY, []);
    saveJsonStorage(SENT_REQUESTS_KEY, []);
    setTab("courses");
  };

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
        course_id: data?.course_id || newCourse.id,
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

  const getMemberStatus = (member) => {
    if (!member) return "none";
    const mId = member.user_id || member.id;
    const isMatched = createdChats.some((c) => c.peer?.user_id === mId);
    const isPending = sentRequestIds.includes(mId);
    return resolveRelationStatus(member, { isMatched, isPending });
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
        {tab === "courses" && (
          <MobileTableMateApp
            courses={myCourses}
            availableCourses={availableCourses}
            onAddCourseToSchedule={handleAddCourseToSchedule}
            onCreateCustomCourse={handleCreateCustomCourse}
            onSearchCourses={handleSearchCourses}
            onOpenCourseInfo={handleOpenCourseInfo}
          />
        )}
        {tab === "threads" && (
          <ThreadPage
            currentUser={currentUser}
            selectedCourseId={selectedCourseId}
            selectedCourseMeta={selectedCourseMeta}
            onSelectCourse={(id) => {
              setSelectedCourseId(id);
              if (!id) setSelectedCourseMeta(null);
            }}
          />
        )}
        {tab === "cards" && (
          <CardMatchPage
            currentUser={currentUser}
            selectedCourseId={selectedCourseId}
            createdChats={createdChats}
            sentRequestIds={sentRequestIds}
            onMarkRequestSent={handleMarkRequestSent}
            onSelectCourse={setSelectedCourseId}
            onOpenCourseInfo={handleOpenCourseInfo}
            onMatchCreated={(peer) => handleCreateChatForPeer(peer)}
            onGoToMatches={handleGoToMatches}
            onGoToCourses={() => setTab("courses")}
          />
        )}
        {tab === "chat" && (
          <ChatPage
            currentUser={currentUser}
            createdChats={createdChats}
            activeChatId={activeChatId}
            onClearActiveChat={() => setActiveChatId(null)}
          />
        )}
      </main>

      {/* 全域課堂資訊卡 */}
      {infoSheetCourse && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45"
          onClick={handleCloseCourseInfo}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => handleSwipeStart(e.touches[0].clientY)}
            onTouchEnd={(e) => handleSwipeEnd(e.changedTouches[0].clientY)}
            onPointerDown={(e) => handleSwipeStart(e.clientY)}
            onPointerUp={(e) => handleSwipeEnd(e.clientY)}
            className={`flex w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl transition-all duration-300 ${
              membersExpanded ? "max-h-[88vh]" : "max-h-[62vh]"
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
                    {infoSheetCourse.course_code && (
                      <span className="font-mono text-[11px] text-slate-400">
                        #{infoSheetCourse.course_code}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                    {infoSheetCourse.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleCloseCourseInfo}
                  className="rounded-full bg-slate-100 p-1.5 text-slate-500 hover:text-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
              <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">授課教師</span>
                  <span className="font-medium text-slate-900">
                    {infoSheetCourse.instructor || "未填寫"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">上課時間</span>
                  <span className="font-medium text-slate-900">
                    {DAY_NUM_TO_LABEL[infoSheetCourse.day_of_week] || "週一"}{" "}
                    {infoSheetCourse.start_time} - {infoSheetCourse.end_time}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">教室地點</span>
                  <span className="font-medium text-slate-900">
                    {infoSheetCourse.location || "未填寫"}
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
                    <span>收合課堂成員名單（{infoSheetMembers.length} 位同學）</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-4 h-4 animate-bounce" />
                    <span>上滑查看課堂成員（{infoSheetMembers.length}）</span>
                  </>
                )}
              </button>

              {sheetMatchNotice && (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>與 {sheetMatchNotice.peerName} 配對成功！</span>
                  </div>
                  <p className="text-xs text-emerald-700 font-medium">
                    {sheetMatchNotice.text}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleJumpToCreatedChat(sheetMatchNotice.matchId)}
                    className="w-full rounded-xl bg-emerald-700 py-2 text-xs font-semibold text-white hover:bg-emerald-600 transition"
                  >
                    立即前往聊天室
                  </button>
                </div>
              )}

              {membersExpanded && (
                <div className="space-y-2 pt-1">
                  {infoSheetMembersLoading ? (
                    <div className="py-6 text-center text-xs text-slate-400">
                      載入課堂成員中...
                    </div>
                  ) : infoSheetMembers.length === 0 ? (
                    <div className="rounded-xl bg-stone-50 py-6 text-center text-xs text-slate-400">
                      目前還沒有其他同學加入這門課。
                    </div>
                  ) : (
                    infoSheetMembers.map((m) => {
                      const mId = m.user_id || m.id;
                      const displayName = m.nickname || m.name || "同學";
                      const avatarSrc = m.avatar_url || m.avatar;
                      const status = getMemberStatus(m);

                      return (
                        <button
                          key={mId}
                          type="button"
                          onClick={() => setSelectedSheetMember(m)}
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
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-semibold text-slate-900">
                                {displayName}
                              </span>
                              {status === "matched" && (
                                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
                                  已認識
                                </span>
                              )}
                              {status === "pending" && (
                                <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
                                  已傳送申請
                                </span>
                              )}
                            </div>
                            <div className="truncate text-xs text-slate-400">
                              {m.department || "系級未填寫"}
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

            <div className="border-t border-slate-100 bg-white px-4 py-3">
              <button
                type="button"
                onClick={() => handleOpenCourseThread(infoSheetCourse)}
                className="w-full rounded-xl bg-slate-900 py-3 text-xs font-semibold text-white hover:bg-slate-800 active:scale-[0.99] transition flex items-center justify-center gap-1.5"
              >
                <MessageSquare className="w-4 h-4" />
                <span>進入「{infoSheetCourse.name}」課堂討論串</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 螢幕中央個人資料卡 */}
      <MemberDetailModal
        peer={selectedSheetMember}
        relationStatus={getMemberStatus(selectedSheetMember)}
        submitting={sheetLikeSubmitting}
        onClose={() => setSelectedSheetMember(null)}
        onLike={handleFriendMemberFromSheet}
      />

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