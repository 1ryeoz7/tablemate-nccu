import React, { useState, useEffect } from 'react';
import {
  Shield,
  BookOpen,
  MessageSquare,
  Users,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { loadDB, resetDemoDB } from './lib/demoStore';
import { supabase, isSupabaseConfigured } from './lib/supabaseClient';
import LoginPage from './pages/LoginPage';
import CoursePage from './pages/CoursePage';
import ThreadPage from './pages/ThreadPage';
import ChatPage from './pages/ChatPage';

export default function App() {
  const [db, setDb] = useState(() => loadDB());
  const [currentUserId, setCurrentUserId] = useState(null);
  const [cloudEmail, setCloudEmail] = useState('');
  const [tab, setTab] = useState('courses');
  const [selectedCourseId, setSelectedCourseId] = useState('c_sad');

  useEffect(() => {
    const sync = () => setDb(loadDB());
    window.addEventListener('tablemate-sync', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('tablemate-sync', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  // 若為雲端登入的 UUID（不在本地假資料 users 陣列裡），動態組裝基本身分物件
  const localUser = db.users.find((u) => u.user_id === currentUserId);
  const currentUser =
    localUser ||
    (currentUserId
      ? {
          user_id: currentUserId,
          nccu_email: cloudEmail,
          nickname: cloudEmail ? cloudEmail.split('@')[0] : '雲端使用者',
          department: '資訊管理學系',
          bio: 'Supabase 雲端認證成員',
          line_id: '',
          ig_account: '',
        }
      : null);

  if (!currentUser) {
    return (
      <LoginPage
        users={db.users}
        onLogin={(uid, email = '') => {
          setCurrentUserId(uid);
          setCloudEmail(email);
        }}
      />
    );
  }

  const pendingInvitesCount = db.matchesInvites.filter(
    (m) => m.receiver_id === currentUser.user_id && m.status === 'pending' && !m.is_muted
  ).length;

  const handleLogout = async () => {
    if (isSupabaseConfigured && !localUser) {
      await supabase.auth.signOut();
    }
    setCurrentUserId(null);
    setCloudEmail('');
  };

  return (
    <div className="min-h-screen bg-stone-50">
      <header className="bg-white border-b border-stone-200 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-800 text-white flex items-center justify-center">
              <Shield className="w-4 h-4" />
            </div>
            <span className="font-semibold text-sm text-slate-900">TableMate 課伴</span>
          </div>

          <div className="flex items-center gap-2">
            {localUser ? (
              <>
                <span className="hidden sm:inline text-[11px] text-slate-400">Demo 視角切換：</span>
                <select
                  value={currentUserId}
                  onChange={(e) => setCurrentUserId(e.target.value)}
                  className="text-xs border border-stone-300 rounded-lg px-2.5 py-1.5 bg-stone-50 text-slate-700"
                >
                  {db.users.map((u) => (
                    <option key={u.user_id} value={u.user_id}>
                      {u.nickname} ({u.department.slice(0, 2)})
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    resetDemoDB();
                    setTab('courses');
                  }}
                  title="重置 Demo 資料"
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-stone-100"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </>
            ) : (
              <span className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                雲端帳號：{currentUser.nccu_email}
              </span>
            )}
            <button
              onClick={handleLogout}
              title="登出"
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-stone-100"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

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
            <Users className="w-3.5 h-3.5" /> 雙盲配對與聯絡解鎖
            {pendingInvitesCount > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] bg-slate-800 text-white rounded-full">
                {pendingInvitesCount}
              </span>
            )}
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6">
        {tab === 'courses' && (
          <CoursePage
            db={db}
            currentUser={currentUser}
            onOpenThread={(courseId) => {
              setSelectedCourseId(courseId);
              setTab('threads');
            }}
          />
        )}
        {tab === 'threads' && (
          <ThreadPage
            db={db}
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
