import React, { useState, useEffect } from 'react';
import {
  Shield,
  BookOpen,
  MessageSquare,
  Heart,
  Users,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { track1Repo } from './lib/track1Repo';
import LoginPage from './pages/LoginPage';
import CoursePage from './pages/CoursePage';
import ThreadPage from './pages/ThreadPage';
import CardMatchPage from './pages/CardMatchPage';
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

  const handleSelectTab = (nextTab) => {
    // 直接點「匿名討論串」分頁時，先顯示各課堂彙整總覽
    if (nextTab === 'threads') {
      setSelectedCourseId(null);
    }
    setTab(nextTab);
  };

  const navItems = [
    { key: 'courses', label: '課表', desktopLabel: '我的課表與防衝堂', icon: BookOpen },
    { key: 'threads', label: '討論串', desktopLabel: '匿名課程討論串', icon: MessageSquare },
    { key: 'cards', label: '同課認識', desktopLabel: '同課卡片互讚', icon: Heart },
    {
      key: 'chat',
      label: '配對解鎖',
      desktopLabel: '配對與聯絡解鎖',
      icon: Users,
      badge: pendingInvitesCount,
    },
  ];

  return (
    <div className="min-h-screen bg-stone-50 pb-20 md:pb-8">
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
                <span className="hidden sm:inline text-[11px] text-slate-400">Demo 視角：</span>
                <select
                  value={currentUser.user_id}
                  onChange={(e) => demoLoginAs(e.target.value)}
                  className="text-xs border border-stone-300 rounded-lg px-2 py-1.5 bg-stone-50 text-slate-700"
                >
                  {demoUsers.map((u) => (
                    <option key={u.user_id} value={u.user_id}>
                      {u.nickname} ({u.department.slice(0, 2)})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    resetDemo();
                    setSelectedCourseId(null);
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
              type="button"
              onClick={logout}
              title="登出"
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-stone-100"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 電腦版頂部分頁列 */}
        <div className="hidden md:flex max-w-4xl mx-auto px-4 gap-6 text-xs font-medium">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                type="button"
                key={item.key}
                onClick={() => handleSelectTab(item.key)}
                className={`py-2.5 border-b-2 flex items-center gap-1.5 whitespace-nowrap transition ${
                  active
                    ? 'border-slate-800 text-slate-900'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {item.desktopLabel}
                {item.badge > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] bg-slate-800 text-white rounded-full">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* 主要內容區 */}
      <main className="max-w-4xl mx-auto px-4 py-5 sm:py-6">
        {tab === 'courses' && (
          <CoursePage
            currentUser={currentUser}
            onOpenThread={(courseId) => {
              setSelectedCourseId(courseId);
              setTab('threads');
            }}
            onGoToMatches={() => setTab('chat')}
          />
        )}
        {tab === 'threads' && (
          <ThreadPage
            currentUser={currentUser}
            selectedCourseId={selectedCourseId}
            onSelectCourse={setSelectedCourseId}
          />
        )}
        {tab === 'cards' && (
          <CardMatchPage
            currentUser={currentUser}
            selectedCourseId={selectedCourseId}
            onSelectCourse={setSelectedCourseId}
            onGoToMatches={() => setTab('chat')}
          />
        )}
        {tab === 'chat' && <ChatPage db={db} currentUser={currentUser} />}
      </main>

      {/* 手機版底部固定導覽列 */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-stone-200 z-30">
        <div className="grid grid-cols-4 h-16">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                type="button"
                key={item.key}
                onClick={() => handleSelectTab(item.key)}
                className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition ${
                  active ? 'text-slate-900' : 'text-slate-400'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {item.badge > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 px-1.5 py-0.2 text-[9px] bg-slate-800 text-white rounded-full">
                      {item.badge}
                    </span>
                  )}
                </div>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}