import React, { useEffect, useState } from "react";
import MobileTableMateApp from "./components/MobileTableMateApp";
import {
  isSupabaseConfigured,
  getCloudCurrentUser,
  fetchCoursesAndMembers,
  fetchCourseThreads,
  createCloudAnonymousThread,
  sendCloudLikeInvite,
} from "./lib/supabaseApi";

const FALLBACK_COURSES = [
  {
    id: "c-101",
    name: "系統分析與設計",
    day_of_week: 1,
    start_time: "09:00",
    end_time: "12:00",
    location: "商館 260502",
    instructor: "授課教師",
  },
  {
    id: "c-102",
    name: "資料庫管理",
    day_of_week: 2,
    start_time: "14:00",
    end_time: "17:00",
    location: "資科 0402",
    instructor: "授課教師",
  },
  {
    id: "c-103",
    name: "資料結構",
    day_of_week: 3,
    start_time: "10:00",
    end_time: "12:00",
    location: "商館 260304",
    instructor: "授課教師",
  },
];

const FALLBACK_MEMBERS = {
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
      tags: ["SQL 實作", "後端串接"],
      bio: "對關聯式資料表與權限設定有興趣，一起練熟資料庫。",
    },
  ],
  "c-103": [
    {
      id: "demo-4",
      name: "陳宥蓁",
      department: "資科二",
      tags: ["演算法刷題", "除錯小幫手"],
      bio: "習慣先把邊界條件想清楚再寫程式，歡迎一起討論。",
    },
  ],
};

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [availableCourses, setAvailableCourses] = useState(FALLBACK_COURSES);
  const [courses, setCourses] = useState([FALLBACK_COURSES[0]]);
  const [membersByCourse, setMembersByCourse] = useState(FALLBACK_MEMBERS);
  const [threadsByCourse, setThreadsByCourse] = useState({});
  const [likedUserIds, setLikedUserIds] = useState([]);
  const [cloudNotice, setCloudNotice] = useState("");

  useEffect(() => {
    let active = true;
    async function syncCloud() {
      if (!isSupabaseConfigured) {
        if (active) setCloudNotice("本機展示模式（尚未設定 .env）");
        return;
      }
      const user = await getCloudCurrentUser();
      if (!active) return;
      setCurrentUser(user);

      const { courses: cloudCourses, membersByCourse: cloudMembers } =
        await fetchCoursesAndMembers();
      if (!active) return;

      if (cloudCourses.length > 0) {
        setAvailableCourses(cloudCourses);
        setCourses(cloudCourses.slice(0, 2));
        setMembersByCourse((prev) => ({ ...prev, ...cloudMembers }));
      }

      const cloudThreads = await fetchCourseThreads();
      if (!active) return;
      setThreadsByCourse(cloudThreads);
      setCloudNotice(user ? `已連線雲端：${user.nickname}` : "已連線 Supabase 雲端");
    }
    syncCloud();
    return () => {
      active = false;
    };
  }, []);

  const handleAddCourseToSchedule = (course) => {
    setCourses((prev) => (prev.some((c) => c.id === course.id) ? prev : [...prev, course]));
  };

  const handleToggleLike = async (memberId, courseId) => {
    const alreadyLiked = likedUserIds.includes(memberId);
    setLikedUserIds((prev) =>
      alreadyLiked ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
    if (!alreadyLiked && currentUser?.user_id) {
      await sendCloudLikeInvite(currentUser.user_id, memberId, courseId);
    }
  };

  const handleCreateAnonymousPost = async (courseId, content) => {
    const newPost = {
      id: `t-${Date.now()}`,
      content,
      created_at: "剛剛",
    };
    setThreadsByCourse((prev) => ({
      ...prev,
      [courseId]: [newPost, ...(prev[courseId] || [])],
    }));
    await createCloudAnonymousThread(courseId, content);
  };

  return (
    <div>
      {cloudNotice && (
        <div className="mx-auto max-w-md bg-slate-900 px-3 py-1 text-center text-[11px] text-slate-200">
          {cloudNotice}
        </div>
      )}
      <MobileTableMateApp
        courses={courses}
        availableCourses={availableCourses}
        membersByCourse={membersByCourse}
        threadsByCourse={threadsByCourse}
        likedUserIds={likedUserIds}
        onToggleLike={handleToggleLike}
        onCreateAnonymousPost={handleCreateAnonymousPost}
        onAddCourseToSchedule={handleAddCourseToSchedule}
      />
    </div>
  );
}
