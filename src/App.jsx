import React, { useState, useEffect } from 'react';
import {
  Shield,
  BookOpen,
  MessageSquare,
  Users,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { track1Repo } from './lib/track1Repo';
import LoginPage from './pages/LoginPage';
import CoursePage from './pages/CoursePage';
import ThreadPage from './pages/ThreadPage';
import ChatPage from './pages/ChatPage';

export default function App() {
  const {
    db,
    demoUsers,
    currentUser,
    loading,
    isSupabaseEnabled,
    demoLoginAs,
    resetDemo,
    logout,
  } = useAuth();

  const [tab, setTab] = useState('courses');
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [pendingInvitesCount, setPendingInvitesCount] = useState(0);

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

  if (loading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center text-sm text-slate-500">
        載入校園身分驗證中...
      </div>
    );
  }

  if (!currentUser) {
    return <LoginPage />;
  }

  return (
    <div className="min-h-screen bg-stone-50">
      {/* 頂部導覽列 */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-800 text-white flex items-center justify-center">
              <Shield className="w-4 h-4" />
            </div>
            <span className="font-semibold text-sm text-slate-900">TableMate 課伴</span>
            <span className="hidden sm:inline px-2 py-0.5 text-[10px] rounded-full bg-stone-100 text-slate-500 border border-stone-200">
              {isSupabaseEnabled ? 'Supabase 連線中' : 'Demo 本地模式'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {!isSupabaseEnabled ? (
              <>
                <span className="hidden sm:inline text-[11px] text-slate-400">Demo 視角切換：</span>
                <select
                  value={currentUser.user_id}
                  onChange={(e) => demoLoginAs(e.target.value)}
                  className="text-xs border border-stone-300 rounded-lg px-2.5 py-1.5 bg-stone-50 text-slate-700"
                >
                  {demoUsers.map((u) => (
                    <option key={u.user_id} value={u.user_id}>
                      {u.nickname} ({u.department.slice(0, 2)})
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    resetDemo();
                    setTab('courses');
                  }}
                  title="重置 Demo 資料"
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-stone-100"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </>
            ) : (
              <span className="text-xs text-slate-600 font-medium">
                {currentUser.nickname} · {currentUser.department}
              </span>
            )}
            <button
              onClick={logout}
              title="登出"
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-stone-100"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 功能分頁列 */}
        <div className="max-w-4xl mx-auto px-4 flex gap-6 text-xs font-medium">
          <button
            onClick={() => setTab('courses')}
            className={`py-2.5 border-b-2 flex items-center gap-1.5 transition ${
              tab === 'courses'
                ? 'border-slate-800 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> 我的課表與防衝堂
          </button>
          <button
            onClick={() => setTab('threads')}
            className={`py-2.5 border-b-2 flex items-center gap-1.5 transition ${
              tab === 'threads'
                ? 'border-slate-800 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" /> 匿名課程討論串
          </button>
          <button
            onClick={() => setTab('chat')}
            className={`py-2.5 border-b-2 flex items-center gap-1.5 transition ${
              tab === 'chat'
                ? 'border-slate-800 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> 實名私聊與影子封鎖
            {pendingInvitesCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] bg-slate-800 text-white rounded-full">
                {pendingInvitesCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* 主要內容區 */}
      <main className="max-w-4xl mx-auto px-4 py-6">
        {tab === 'courses' && (
          <CoursePage
            currentUser={currentUser}
            onOpenThread={(courseId) => {
              setSelectedCourseId(courseId);
              setTab('threads');
            }}
          />
        )}
        {tab === 'threads' && (
          <ThreadPage
            currentUser={currentUser}
            selectedCourseId={selectedCourseId}
            onSelectCourse={setSelectedCourseId}
          />
        )}
        {tab === 'chat' && <ChatPage db={db} currentUser={currentUser} />}
      </main>
    </div>
  );
}