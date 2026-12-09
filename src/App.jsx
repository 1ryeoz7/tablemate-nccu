import React, { useState } from "react";
import MobileTableMateApp from "./components/MobileTableMateApp";

const INITIAL_AVAILABLE_COURSES = [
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

const INITIAL_MEMBERS_BY_COURSE = {
  "c-101": [
    {
      id: "u-1",
      name: "林姿妤",
      department: "資管三",
      tags: ["想找期末組員", "前端/UI", "準時交件"],
      bio: "喜歡把複雜流程拆成簡單畫面，期中期末都會提前對進度。",
    },
    {
      id: "u-2",
      name: "張哲瑋",
      department: "金融二",
      tags: ["資料整理", "簡報排版"],
      bio: "負責彙整訪談與流程圖，歡迎一起討論專案方向。",
    },
  ],
  "c-102": [
    {
      id: "u-3",
      name: "黃柏翰",
      department: "資管二",
      tags: ["SQL 實作", "後端串接"],
      bio: "對關聯式資料表與權限設定有興趣，一起練熟資料庫。",
    },
  ],
  "c-103": [
    {
      id: "u-4",
      name: "陳宥蓁",
      department: "資科二",
      tags: ["演算法刷題", "除錯小幫手"],
      bio: "習慣先把邊界條件想清楚再寫程式，歡迎一起討論。",
    },
  ],
};

const INITIAL_THREADS_BY_COURSE = {
  "c-101": [
    {
      id: "t-1",
      content: "請問這週作業的 DFD 層級要畫到第幾層比較剛好？",
      created_at: "10 分鐘前",
    },
  ],
  "c-102": [],
  "c-103": [],
};

export default function App() {
  const [courses, setCourses] = useState([INITIAL_AVAILABLE_COURSES[0]]);
  const [membersByCourse] = useState(INITIAL_MEMBERS_BY_COURSE);
  const [threadsByCourse, setThreadsByCourse] = useState(INITIAL_THREADS_BY_COURSE);
  const [likedUserIds, setLikedUserIds] = useState([]);

  const handleAddCourseToSchedule = (course) => {
    setCourses((prev) => (prev.some((c) => c.id === course.id) ? prev : [...prev, course]));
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

  return (
    <MobileTableMateApp
      courses={courses}
      availableCourses={INITIAL_AVAILABLE_COURSES}
      membersByCourse={membersByCourse}
      threadsByCourse={threadsByCourse}
      likedUserIds={likedUserIds}
      onToggleLike={handleToggleLike}
      onCreateAnonymousPost={handleCreateAnonymousPost}
      onAddCourseToSchedule={handleAddCourseToSchedule}
    />
  );
}
