import React, { useState, useEffect } from 'react';
import {
  Shield,
  BookOpen,
  MessageSquare,
  Heart,
  Users,
  LogOut,
  Pencil,
} from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { track1Repo } from './lib/track1Repo';
import PhoneFrame from './components/PhoneFrame';
import ProfileModal from './components/ProfileModal';
import { getAvatarColor } from './components/MemberDetailModal';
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
    updateProfile,
    demoLoginAs,
    resetDemo,
    logout,
  } = useAuth();

  const [tab, setTab] = useState('courses');
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [pendingInvitesCount, setPendingInvitesCount] = useState(0);
  const [isMobileLayout, setIsMobileLayout] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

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
    if (nextTab === 'threads') {
      setSelectedCourseId(null);
    }
    setTab(nextTab);
  };

  const handleOpenThread = (courseId) => {
    setSelectedCourseId(courseId);
    setTab('threads');
  };

  const handleGoToMatches = () => {
    setTab('chat');
  };

  const handleResetDemo = () => {
    resetDemo();
    setSelectedCourseId(null);
    setTab('courses');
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
              active ? 'text-slate-900' : 'text-slate-400 hover:text-slate-600'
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
    <div className={`min-h-full bg-stone-50 ${isMobileLayout ? 'pb-4' : 'pb-8'}`}>
      <header className="bg-white border-b border-stone-200 sticky top-0 z-30">
        <div className={`${isMobileLayout ? 'px-3.5 h-12' : 'max-w-5xl mx-auto px-4 h-14'} flex items-center justify-between`}>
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
              className="flex items-center gap-2 px-2 py-1 rounded-xl hover:bg-stone-100 transition"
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
                  {(currentUser.nickname || '?').slice(0, 1)}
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

        {!isMobileLayout && (
          <div className="flex max-w-5xl mx-auto px-4 gap-6 text-xs font-medium">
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
        )}
      </header>

      <main className={isMobileLayout ? 'px-3 py-3.5' : 'max-w-5xl mx-auto px-4 py-5'}>
        {tab === 'courses' && (
          <CoursePage
            currentUser={currentUser}
            isMobileLayout={isMobileLayout}
            onOpenThread={handleOpenThread}
            onGoToMatches={handleGoToMatches}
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
            onGoToMatches={handleGoToMatches}
          />
        )}
        {tab === 'chat' && <ChatPage currentUser={currentUser} />}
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
      onMobileModeChange={setIsMobileLayout}
    >
      {appBody}
    </PhoneFrame>
  );
}
