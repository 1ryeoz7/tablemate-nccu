import React, { useState, useEffect } from 'react';
import { RefreshCw, Users, CheckCircle2, Smartphone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const FRAME_WIDTH = 432;
const FRAME_HEIGHT = 924;
const VIEWPORT_MARGIN = 24;
const SIDE_PANEL_WIDTH = 312;
const SIDE_PANEL_GAP = 24;

const DEMO_SCENARIOS = [
  { id: 1, title: '場景 1：校園驗證與課表衝堂', desc: '測 @gmail 擋下 → 財務管理衝堂 → 資料結構填滿 08:00–21:00 課表', tab: 'courses' },
  { id: 2, title: '場景 2：資訊卡、遮蔽與折疊', desc: '點課表開資訊卡 → 進討論串發「垃圾」測遮蔽 → 檢舉 3 次折疊', tab: 'threads' },
  { id: 3, title: '場景 3：方塊頭貼卡與互讚', desc: '點成員頭像看方塊照片、自介與標籤 → 互讚或雙盲認識', tab: 'cards' },
  { id: 4, title: '場景 4：切帳號解鎖 LINE / IG', desc: '右側切換展示帳號 2 → 同意邀請 → 一鍵複製 LINE / IG', tab: 'chat' },
  { id: 5, title: '場景 5：靜音折疊與備忘錄', desc: '靜音對象並寫備忘 → 切回發邀請測靜音夾無紅點通知', tab: 'chat' },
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
}) {
  const {
    hasCloudDemoSecondAccount,
    isSecondDemoActive,
    isSwitchingCloudDemo,
    primarySessionEmail,
    switchToSecondCloudUser,
    switchBackToPrimaryUser,
  } = useAuth();

  const [switchErr, setSwitchErr] = useState('');

  const handleCloudSwitch = async () => {
    setSwitchErr('');
    try {
      if (isSecondDemoActive) {
        await switchBackToPrimaryUser();
      } else {
        await switchToSecondCloudUser();
      }
    } catch (err) {
      setSwitchErr(err?.message || '切換帳號失敗，請檢查 .env.local 設定');
    }
  };

  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  useEffect(() => {
    const handleResize = () => {
      setViewport({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // <= 600px 或手機觸控窄螢幕：直接全螢幕 App，不顯示裝飾外框與模擬狀態列
  const isFullScreenMobile = viewport.width <= 600;
  const showSideConsole = viewport.width >= 900;

  // 桌面依視窗寬高計算等比例縮放，確保四周至少保留 24px
  const reservedW = VIEWPORT_MARGIN * 2 + (showSideConsole ? SIDE_PANEL_WIDTH + SIDE_PANEL_GAP : 0);
  const availW = Math.max(240, viewport.width - reservedW);
  const availH = Math.max(400, viewport.height - VIEWPORT_MARGIN * 2);
  const scale = isFullScreenMobile
    ? 1
    : Number(Math.min(1, availW / FRAME_WIDTH, availH / FRAME_HEIGHT).toFixed(4));

  if (isFullScreenMobile) {
    return (
      <div className="min-h-screen w-full bg-stone-50 flex flex-col">
        <div className="flex-1 pb-[calc(4.25rem+env(safe-area-inset-bottom))]">
          {children}
        </div>
        {currentUser && bottomNav && (
          <div className="fixed bottom-0 inset-x-0 bg-white border-t border-stone-200 z-20 pb-[env(safe-area-inset-bottom)]">
            {bottomNav}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-stone-200 via-stone-100 to-slate-200 p-6 flex items-center justify-center overflow-hidden">
      <div className="flex items-center justify-center gap-6">
        {/* 等比例縮放佔位容器：讓置中對齊與實際視覺尺寸一致 */}
        <div
          style={{
            width: Math.round(FRAME_WIDTH * scale),
            height: Math.round(FRAME_HEIGHT * scale),
          }}
          className="relative shrink-0"
        >
          {/* iPhone 432x924 固定設計尺寸外框 */}
          <div
            style={{
              width: FRAME_WIDTH,
              height: FRAME_HEIGHT,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
            className="rounded-[54px] bg-gradient-to-b from-[#1f332c] via-[#15241f] to-[#0d1814] p-[13px] shadow-[0_24px_60px_-12px_rgba(15,23,42,0.45)] ring-1 ring-[#3d5a4f]/70 flex flex-col"
          >
            {/* 裝置螢幕層 */}
            <div className="w-full h-full bg-stone-50 rounded-[42px] overflow-hidden flex flex-col relative">
              {/* 模擬 iOS 狀態列與 Dynamic Island */}
              <div className="flex items-center justify-between px-7 pt-3.5 pb-2 bg-white text-[12px] font-semibold text-slate-900 shrink-0 select-none z-40">
                <span>12:10</span>
                <div className="w-[108px] h-[24px] bg-slate-950 rounded-full" />
                <div className="flex items-center gap-1.5 text-[11px] text-slate-700">
                  <span>5G</span>
                  <div className="w-5 h-2.5 border border-slate-800 rounded-sm p-[1px] flex items-center">
                    <div className="w-3.5 h-full bg-slate-800 rounded-[1px]" />
                  </div>
                </div>
              </div>

              {/* 手機螢幕可捲動主內容區 */}
              <div className="flex-1 overflow-y-auto overflow-x-hidden">
                {children}
              </div>

              {/* 底部四個圖標導覽列 */}
              {currentUser && bottomNav && (
                <div className="relative bg-white border-t border-stone-200 shrink-0 z-20 pointer-events-auto">
                  {bottomNav}
                </div>
              )}

              {/* 模擬 Home Indicator */}
              <div className="flex justify-center py-2 bg-white shrink-0 pointer-events-none z-40">
                <div className="w-32 h-1 bg-slate-900/25 rounded-full" />
              </div>
            </div>
          </div>
        </div>

        {/* 外置 E2E Demo 控制台 */}
        {showSideConsole && (
          <aside
            style={{ width: SIDE_PANEL_WIDTH }}
            className="bg-white/90 backdrop-blur border border-stone-200 rounded-2xl p-5 shadow-sm space-y-5 shrink-0 max-h-[calc(100vh-48px)] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#15241f] text-white flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-slate-900">E2E Demo 控制台</div>
                  <div className="text-[11px] text-slate-400">
                    {isSupabaseEnabled ? 'Supabase 雲端連線' : '離線確定性 Demo 模式'}
                  </div>
                </div>
              </div>
             <button
  type="button"
  onClick={onResetDemo}
  disabled={isSupabaseEnabled && !currentUser}
  title={isSupabaseEnabled ? '重置此帳號的配對、聊天與靜音紀錄' : '重設離線 Demo 資料'}
  className="px-2.5 py-1.5 text-xs bg-stone-100 hover:bg-stone-200 text-slate-700 rounded-lg flex items-center gap-1 transition disabled:opacity-40"
>
  <RefreshCw className="w-3.5 h-3.5" /> Reset
</button>
            </div>

            {/* 雲端 Demo 快速切換面板 */}
            {isSupabaseEnabled && hasCloudDemoSecondAccount && (
              <div className="space-y-2 rounded-xl border border-stone-200 bg-stone-50/80 p-3">
                <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-500" /> 雲端 Demo 帳號切換
                </div>

                {!currentUser ? (
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    請先於左側手機畫面使用「帳號 1」正常登入，登入後即可一鍵切換展示帳號 2。
                  </p>
                ) : (
                  <>
                    <div className="text-[11px] text-slate-600">
                      目前身分：
                      <span className="font-semibold text-slate-900">
                        {isSecondDemoActive ? '展示帳號 2' : '帳號 1（本人登入）'}
                        {currentUser.nickname ? `・${currentUser.nickname}` : ''}
                      </span>
                      <div className="truncate text-[10px] text-slate-400 mt-0.5">
                        {currentUser.nccu_email}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleCloudSwitch}
                      disabled={isSwitchingCloudDemo}
                      className="w-full py-2 px-3 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-white disabled:opacity-50 transition"
                    >
                      {isSwitchingCloudDemo
                        ? '切換中...'
                        : isSecondDemoActive
                          ? `切回帳號 1${primarySessionEmail ? ` (${primarySessionEmail.split('@')[0]})` : ''}`
                          : '一鍵切換至展示帳號 2'}
                    </button>

                    {switchErr && (
                      <p className="text-[11px] text-red-600 leading-snug">{switchErr}</p>
                    )}
                  </>
                )}
              </div>
            )}

            {/* 離線 Demo 快速切換面板 */}
            {!isSupabaseEnabled && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-slate-500" /> 快速切換展示帳號
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {demoUsers.map((u) => {
                    const active = currentUser?.user_id === u.user_id;
                    return (
                      <button
                        type="button"
                        key={u.user_id}
                        onClick={() => onSwitchUser(u.user_id)}
                        className={`py-2 px-2 rounded-xl text-xs border transition text-center ${
                          active
                            ? 'bg-slate-800 text-white border-slate-800 font-medium'
                            : 'bg-stone-50 text-slate-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        <div>{u.nickname}</div>
                        <div className={`text-[10px] ${active ? 'text-slate-300' : 'text-slate-400'}`}>
                          {u.department.slice(0, 2)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> 3.5 分鐘 E2E 展示腳本
              </div>
              <div className="space-y-2">
                {DEMO_SCENARIOS.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    disabled={!currentUser}
                    onClick={() => onJumpTab(s.tab)}
                    className="w-full text-left p-2.5 rounded-xl border border-stone-200 bg-stone-50/70 hover:bg-stone-100 disabled:opacity-50 transition"
                  >
                    <div className="text-xs font-semibold text-slate-800">{s.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">{s.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="text-[11px] text-slate-400 pt-2 border-t border-stone-200 leading-relaxed">
              桌面以 432×924 等比例縮放展示；手機開啟（≤600px）將自動轉為全螢幕 App。
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}