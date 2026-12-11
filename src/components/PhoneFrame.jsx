import React, { useState, useEffect } from 'react';
import { RefreshCw, Users, CheckCircle2, Smartphone, Monitor, ChevronDown, ChevronUp } from 'lucide-react';

const DEMO_SCENARIOS = [
  { id: 1, title: '場景 1：課表防衝堂', desc: '測 @gmail 擋下 → 財務管理衝堂 → 資料結構填滿', tab: 'courses' },
  { id: 2, title: '場景 2：資訊卡與折疊', desc: '點課表開資訊卡 → 討論串遮蔽 → 檢舉 3 次折疊', tab: 'threads' },
  { id: 3, title: '場景 3：個人卡與互讚', desc: '點頭像展開標籤簡介 → 互讚或雙盲邀請', tab: 'cards' },
  { id: 4, title: '場景 4：切帳號解鎖聯絡', desc: '切換「以珊」→ 同意邀請解鎖 LINE / IG', tab: 'chat' },
  { id: 5, title: '場景 5：靜音與備忘錄', desc: '靜音阿哲並寫備忘 → 切回阿哲測無紅點通知', tab: 'chat' },
];

export default function PhoneFrame({
  children,
  bottomNav,
  isSupabaseEnabled,
  demoUsers = [],
  currentUser,
  onSwitchUser,
  onResetDemo,
  onJumpTab,
  onMobileModeChange,
}) {
  const [viewMode, setViewMode] = useState('desktop');
  const [isNarrowScreen, setIsNarrowScreen] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [showScriptBar, setShowScriptBar] = useState(false);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const handleResize = () => {
      const narrow = window.innerWidth < 768;
      setIsNarrowScreen(narrow);
      if (narrow) {
        setScale(1);
        return;
      }
      const availableH = window.innerHeight - 92;
      const nextScale = Math.min(1, Math.max(0.68, availableH / 844));
      setScale(Number(nextScale.toFixed(3)));
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isMobileLayout = isNarrowScreen || viewMode === 'mobile';

  useEffect(() => {
    if (onMobileModeChange) {
      onMobileModeChange(isMobileLayout);
    }
  }, [isMobileLayout, onMobileModeChange]);

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      {/* 電腦版頂部 E2E Demo 控制台 */}
      <div className="hidden md:block bg-slate-900 text-slate-200 border-b border-slate-800 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 h-11 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-white tracking-wide">E2E Demo 控制台</span>
            <span className="px-2 py-0.5 text-[10px] rounded bg-slate-800 text-slate-300 border border-slate-700">
              {isSupabaseEnabled ? 'Supabase 連線' : '離線 Demo'}
            </span>

            <div className="flex items-center bg-slate-800 p-0.5 rounded-lg border border-slate-700">
              <button
                type="button"
                onClick={() => setViewMode('desktop')}
                className={`px-2.5 py-1 rounded-md flex items-center gap-1 transition ${
                  viewMode === 'desktop'
                    ? 'bg-white text-slate-900 font-medium'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" /> 電腦版面
              </button>
              <button
                type="button"
                onClick={() => setViewMode('mobile')}
                className={`px-2.5 py-1 rounded-md flex items-center gap-1 transition ${
                  viewMode === 'mobile'
                    ? 'bg-white text-slate-900 font-medium'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" /> 手機模擬框
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {!isSupabaseEnabled && (
              <>
                <span className="text-slate-400 flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" /> 視角：
                </span>
                <div className="flex items-center gap-1">
                  {demoUsers.map((u) => {
                    const active = currentUser?.user_id === u.user_id;
                    return (
                      <button
                        type="button"
                        key={u.user_id}
                        onClick={() => onSwitchUser(u.user_id)}
                        className={`px-2.5 py-1 rounded-md transition ${
                          active
                            ? 'bg-emerald-600 text-white font-medium'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {u.nickname}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={onResetDemo}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md flex items-center gap-1 border border-slate-700 transition"
                >
                  <RefreshCw className="w-3 h-3" /> Reset
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setShowScriptBar(!showScriptBar)}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md flex items-center gap-1 border border-slate-700 transition"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              3.5 分鐘腳本
              {showScriptBar ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>
        </div>

        {showScriptBar && (
          <div className="bg-slate-800/95 border-t border-slate-700 px-4 py-3">
            <div className="max-w-6xl mx-auto grid grid-cols-5 gap-2.5">
              {DEMO_SCENARIOS.map((s) => (
                <button
                  type="button"
                  key={s.id}
                  disabled={!currentUser}
                  onClick={() => onJumpTab(s.tab)}
                  className="text-left p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-900 border border-slate-700 disabled:opacity-50 transition"
                >
                  <div className="text-xs font-semibold text-white">{s.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">{s.desc}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 1. 真實手機螢幕（< 768px）：全螢幕 + 底部固定四個圖標 */}
      {isNarrowScreen ? (
        <div className="flex-1 flex flex-col min-h-screen bg-stone-50">
          <div className="flex-1 pb-20">{children}</div>
          {currentUser && bottomNav && (
            <div className="fixed bottom-0 inset-x-0 bg-white border-t border-stone-200 z-40">
              {bottomNav}
            </div>
          )}
        </div>
      ) : viewMode === 'desktop' ? (
        /* 2. 一般電腦寬螢幕模式 */
        <div className="flex-1 w-full">{children}</div>
      ) : (
        /* 3. 電腦上的手機模擬框模式：底部四個圖標固定在手機框最下方 */
        <div className="flex-1 bg-stone-200/80 py-3 flex items-center justify-center overflow-hidden">
          <div
            style={{
              width: 412,
              height: 844,
              transform: `scale(${scale})`,
              transformOrigin: 'center center',
            }}
            className="rounded-[48px] bg-slate-900 p-[12px] shadow-2xl border-[3px] border-slate-700 flex flex-col shrink-0"
          >
            <div
              className="w-full h-full bg-stone-50 rounded-[38px] overflow-hidden flex flex-col relative"
              style={{ transform: 'translateZ(0)' }}
            >
              {/* 模擬 iOS 狀態列 */}
              <div className="flex items-center justify-between px-6 pt-3 pb-2 bg-white text-[11px] font-semibold text-slate-900 shrink-0 select-none z-40">
                <span>12:10</span>
                <div className="w-24 h-5 bg-slate-950 rounded-full" />
                <div className="flex items-center gap-1.5 text-[10px] text-slate-700">
                  <span>5G</span>
                  <div className="w-5 h-2.5 border border-slate-800 rounded-sm p-[1px] flex items-center">
                    <div className="w-3.5 h-full bg-slate-800 rounded-[1px]" />
                  </div>
                </div>
              </div>

              {/* 手機螢幕內可捲動內容區 */}
              <div className="flex-1 overflow-y-auto overflow-x-hidden">
                {children}
              </div>

              {/* 底部四個圖標導覽列（固定在手機螢幕底部） */}
              {currentUser && bottomNav && (
                <div className="bg-white border-t border-stone-200 shrink-0 z-40">
                  {bottomNav}
                </div>
              )}

              {/* 模擬 Home Indicator */}
              <div className="flex justify-center py-1.5 bg-white shrink-0 pointer-events-none z-40">
                <div className="w-32 h-1 bg-slate-900/25 rounded-full" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
