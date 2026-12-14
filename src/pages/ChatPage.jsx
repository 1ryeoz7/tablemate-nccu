import React, { useState, useEffect, useCallback } from 'react';
import {
  Check,
  X,
  Copy,
  CheckCheck,
  VolumeX,
  Volume2,
  Sparkles,
  UserCheck,
  Inbox,
  ShieldAlert,
} from 'lucide-react';
import { track2Repo } from '../lib/track2Repo';
import { useAuth } from '../context/AuthContext';
import { getAvatarColor } from '../components/MemberDetailModal';

export default function ChatPage({ currentUser }) {
  const { db } = useAuth();
  const [section, setSection] = useState('unlocked');
  const [data, setData] = useState({
    pendingInvites: [],
    mutedInvites: [],
    unlockedMatches: [],
    myMutes: [],
  });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState('');
  const [muteModalPeer, setMuteModalPeer] = useState(null);
  const [memoInput, setMemoInput] = useState('');

  const fetchData = useCallback(async () => {
    try {
      setErrorMsg('');
      const res = await track2Repo.getMatchCenterData(currentUser.user_id);
      setData(res);
    } catch (err) {
      setErrorMsg(err.message || '載入配對資料失敗');
    } finally {
      setLoading(false);
    }
  }, [currentUser.user_id]);

  useEffect(() => {
    fetchData();
  }, [fetchData, db]);

  const { pendingInvites, mutedInvites, unlockedMatches, myMutes } = data;

  const effectiveSection =
    section === 'unlocked' && unlockedMatches.length === 0 && pendingInvites.length > 0
      ? 'pending'
      : section;

  const handleRespond = async (matchId, accept) => {
    const res = await track2Repo.respondInvite(matchId, accept);
    if (!res.ok) {
      setErrorMsg(res.error || '操作失敗');
      return;
    }
    if (accept) setSection('unlocked');
    fetchData();
  };

  const handleConfirmMute = async () => {
    if (!muteModalPeer) return;
    const res = await track2Repo.muteUser(currentUser.user_id, muteModalPeer.user_id, memoInput);
    if (!res.ok) {
      setErrorMsg(res.error || '靜音失敗');
      return;
    }
    setMuteModalPeer(null);
    setMemoInput('');
    fetchData();
  };

  const handleUnmute = async (targetUserId) => {
    const res = await track2Repo.unmuteUser(currentUser.user_id, targetUserId);
    if (!res.ok) {
      setErrorMsg(res.error || '解除靜音失敗');
      return;
    }
    fetchData();
  };

  const handleCopy = async (key, text) => {
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
    } catch {
      // 忽略瀏覽器剪貼簿限制
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  if (loading) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-slate-400">
        載入配對與聯絡解鎖資料中...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {errorMsg && (
        <div className="p-3 rounded-xl text-xs bg-rose-50 border border-rose-200 text-rose-800 flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={fetchData} className="underline">
            重試
          </button>
        </div>
      )}

      {/* 頁首與三段式切換列 */}
      <div className="bg-white border border-stone-200 rounded-2xl p-3 space-y-3">
        <div className="px-1">
          <h2 className="text-sm sm:text-base font-semibold text-slate-900">配對與聯絡解鎖</h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            雙方同意後解鎖 LINE / IG 帳號，無站內私聊壓力
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 bg-stone-100 p-1 rounded-xl text-xs font-medium">
          <button
            type="button"
            onClick={() => setSection('pending')}
            className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1 transition ${
              effectiveSection === 'pending'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Inbox className="w-3.5 h-3.5" />
            <span>待確認</span>
            {pendingInvites.length > 0 && (
              <span className="px-1.5 py-0.2 text-[10px] bg-slate-800 text-white rounded-full">
                {pendingInvites.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSection('unlocked')}
            className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1 transition ${
              effectiveSection === 'unlocked'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>已解鎖 ({unlockedMatches.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSection('muted')}
            className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1 transition ${
              effectiveSection === 'muted'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <VolumeX className="w-3.5 h-3.5" />
            <span>靜音夾</span>
          </button>
        </div>
      </div>

      {/* 區塊 A：待確認邀請 */}
      {effectiveSection === 'pending' && (
        <div className="space-y-3">
          {pendingInvites.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-xs text-slate-400">
              目前沒有待確認的邀請。
              <br />
              可至「匿名討論串」或「同課認識」主動發起邀請！
            </div>
          ) : (
            pendingInvites.map((inv) => {
              const isCardLike = inv.source_type === 'card_like';
              const sender = inv.sender;
              return (
                <div
                  key={inv.match_id}
                  className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    {isCardLike && sender?.avatar_url ? (
                      <img
                        src={sender.avatar_url}
                        alt={sender.nickname}
                        className="w-11 h-11 rounded-xl object-cover shrink-0 border border-stone-200"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-xl bg-slate-800 text-white flex items-center justify-center shrink-0">
                        <Sparkles className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-semibold text-slate-900">
                          {isCardLike && sender ? sender.nickname : '同課匿名討論串同學'}
                        </span>
                        <span className="px-2 py-0.5 text-[10px] rounded-full bg-stone-100 text-slate-600">
                          {isCardLike ? '同課卡片按讚' : '匿名雙盲邀請'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                        {isCardLike && sender
                          ? `${sender.department} · 對你送出了認識好感，同意即可互換 LINE / IG。`
                          : '同意後將同時揭露雙方實名卡片與 LINE / IG；略過不會通知對方。'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleRespond(inv.match_id, false)}
                      className="py-2 text-xs font-medium border border-stone-300 text-slate-600 rounded-xl hover:bg-stone-100 flex items-center justify-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" /> 靜默略過
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespond(inv.match_id, true)}
                      className="py-2 text-xs font-semibold bg-slate-800 text-white rounded-xl hover:bg-slate-700 flex items-center justify-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" /> 同意並解鎖
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 區塊 B：已解鎖實名與 LINE / IG 聯絡卡 */}
      {effectiveSection === 'unlocked' && (
        <div className="space-y-3">
          {unlockedMatches.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-xs text-slate-400">
              尚未有已解鎖的同課夥伴。
              <br />
              當雙方互讚或同意雙盲邀請後，彼此的 LINE 與 IG 將會顯示於此！
            </div>
          ) : (
            unlockedMatches.map((m) => {
              const peer = m.peer;
              const lineKey = `${m.match_id}_line`;
              const igKey = `${m.match_id}_ig`;

              return (
                <div
                  key={m.match_id}
                  className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      {peer.avatar_url ? (
                        <img
                          src={peer.avatar_url}
                          alt={peer.nickname}
                          className="w-12 h-12 rounded-xl object-cover shrink-0 border border-stone-200"
                        />
                      ) : (
                        <div
                          className={`w-12 h-12 rounded-xl flex items-center justify-center font-semibold text-base shrink-0 ${getAvatarColor(
                            peer.nickname
                          )}`}
                        >
                          {(peer.nickname || '?').slice(0, 1)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 truncate">
                          {peer.nickname}
                        </div>
                        <div className="text-xs text-slate-400 truncate">{peer.department}</div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setMuteModalPeer(peer)}
                      className="px-2.5 py-1 text-[11px] text-slate-500 border border-stone-200 rounded-lg hover:bg-stone-100 hover:text-rose-700 flex items-center gap-1 shrink-0"
                    >
                      <VolumeX className="w-3.5 h-3.5" /> 靜音折疊
                    </button>
                  </div>

                  {peer.bio && (
                    <p className="text-xs text-slate-600 bg-stone-50 rounded-xl p-2.5 leading-relaxed">
                      {peer.bio}
                    </p>
                  )}

                  <div className="grid sm:grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/60 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold text-emerald-700">LINE ID</div>
                        <div className="text-xs font-mono font-medium text-slate-900 truncate">
                          {peer.line_id || '未提供'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(lineKey, peer.line_id)}
                        className="px-2.5 py-1.5 text-[11px] bg-emerald-700 text-white rounded-lg hover:bg-emerald-600 flex items-center gap-1 shrink-0"
                      >
                        {copiedKey === lineKey ? (
                          <>
                            <CheckCheck className="w-3.5 h-3.5" /> 已複製
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> 複製
                          </>
                        )}
                      </button>
                    </div>

                    <div className="p-2.5 rounded-xl border border-stone-200 bg-stone-50 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold text-slate-500">Instagram</div>
                        <div className="text-xs font-mono font-medium text-slate-900 truncate">
                          {peer.ig_account || '未提供'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(igKey, peer.ig_account)}
                        className="px-2.5 py-1.5 text-[11px] bg-slate-800 text-white rounded-lg hover:bg-slate-700 flex items-center gap-1 shrink-0"
                      >
                        {copiedKey === igKey ? (
                          <>
                            <CheckCheck className="w-3.5 h-3.5" /> 已複製
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> 複製
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 區塊 C：靜音折疊資料夾與私有社交備忘錄 */}
      {effectiveSection === 'muted' && (
        <div className="space-y-4">
          <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-2.5">
            <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              個人靜音名單與私有備忘錄（僅自己可見）
            </div>
            {myMutes.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">目前沒有任何靜音對象。</p>
            ) : (
              myMutes.map((entry) => (
                <div
                  key={entry.target_id}
                  className="p-3 bg-stone-50 border border-stone-200 rounded-xl flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900">
                      {entry.target?.nickname || '已靜音對象'}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      私有備忘：{entry.private_memo}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnmute(entry.target_id)}
                    className="px-2.5 py-1.5 bg-white border border-stone-300 rounded-lg hover:bg-stone-100 flex items-center gap-1 shrink-0"
                  >
                    <Volume2 className="w-3.5 h-3.5" /> 解除靜音
                  </button>
                </div>
              ))
            )}
          </div>

          {mutedInvites.length > 0 && (
            <div className="bg-stone-100/80 border border-stone-200 rounded-2xl p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-600">
                已自動靜音折疊的邀請（{mutedInvites.length} 筆，不觸發紅點通知）
              </div>
              {mutedInvites.map((inv) => (
                <div
                  key={inv.match_id}
                  className="p-2.5 bg-white border border-stone-200 rounded-xl flex items-center justify-between text-xs text-slate-500"
                >
                  <span>來自：{inv.sender?.nickname || '已靜音對象'}</span>
                  <button
                    type="button"
                    onClick={() => handleRespond(inv.match_id, false)}
                    className="text-[11px] underline hover:text-slate-800"
                  >
                    清除
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 靜音折疊確認彈窗 */}
      {muteModalPeer && (
        <div
          className="fixed inset-0 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4 z-50"
          onClick={() => setMuteModalPeer(null)}
        >
          <div
            className="bg-white rounded-t-2xl sm:rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-slate-900">
              將「{muteModalPeer.nickname}」加入靜音折疊
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              確認後，對方將從已解鎖清單隱藏，未來對方送出的任何邀請都會自動收入靜音折疊夾、不觸發紅點通知，且不會通知對方。
            </p>
            <input
              value={memoInput}
              onChange={(e) => setMemoInput(e.target.value)}
              placeholder="選填私有備忘錄（例：分組聯絡不回，避免誤按讚）"
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMuteModalPeer(null)}
                className="px-3 py-1.5 text-xs border border-stone-300 rounded-lg"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirmMute}
                className="px-3 py-1.5 text-xs bg-slate-800 text-white rounded-lg hover:bg-slate-700"
              >
                確認靜音折疊
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
