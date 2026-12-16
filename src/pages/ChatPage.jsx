import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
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
  Send,
  MessageCircle,
} from 'lucide-react';
import { track2Repo } from '../lib/track2Repo';
import { useAuth } from '../context/AuthContext';
import { detectCrisisAlert } from '../lib/safetyService';
import SafetyAlertBanner from '../components/SafetyAlertBanner';
import MemberDetailModal, {
  getAvatarColor,
  syncMatchedPeerIds,
} from '../components/MemberDetailModal';

const FOCUS_CHAT_PEER_KEY = 'tablemate_focus_peer_id';

export default function ChatPage({
  currentUser,
  activeChatId = null,
}) {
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
  const [viewingPeer, setViewingPeer] = useState(null);
  const [focusedPeerId, setFocusedPeerId] = useState(() => {
    try {
      return localStorage.getItem(FOCUS_CHAT_PEER_KEY) || '';
    } catch {
      return '';
    }
  });

  const [draftByMatch, setDraftByMatch] = useState({});
  const [messagesByMatch, setMessagesByMatch] = useState({});
  const [sendingMatchId, setSendingMatchId] = useState(null);
  const matchCardRefs = useRef({});

  const fetchData = useCallback(async () => {
    try {
      setErrorMsg('');
      const res = await track2Repo.getMatchCenterData(currentUser.user_id);
      setData(res);

      const unlockedIds = (res?.unlockedMatches || [])
        .map((m) => m?.peer?.user_id)
        .filter(Boolean)
        .map(String);
      syncMatchedPeerIds(unlockedIds);

      const messageEntries = await Promise.all(
        (res?.unlockedMatches || []).map(async (match) => [
          match.match_id,
          await track2Repo.getMatchMessages(match.match_id),
        ])
      );
      setMessagesByMatch(Object.fromEntries(messageEntries));
    } catch (err) {
      setErrorMsg(err.message || '載入配對資料失敗');
    } finally {
      setLoading(false);
    }
  }, [currentUser.user_id]);

  useEffect(() => {
    fetchData();
  }, [fetchData, db]);

  useEffect(() => {
    if (activeChatId) {
      setSection('unlocked');
    }
    try {
      const storedFocus = localStorage.getItem(FOCUS_CHAT_PEER_KEY);
      if (storedFocus) {
        setFocusedPeerId(storedFocus);
        setSection('unlocked');
        localStorage.removeItem(FOCUS_CHAT_PEER_KEY);
      }
    } catch {
      // 忽略限制
    }
  }, [activeChatId]);

  const { pendingInvites, mutedInvites, unlockedMatches, myMutes } = data;

  const sortedUnlockedMatches = useMemo(() => {
    const list = [...(unlockedMatches || [])];
    if (focusedPeerId) {
      list.sort((a, b) => {
        const aMatch = String(a?.peer?.user_id) === String(focusedPeerId) ? -1 : 0;
        const bMatch = String(b?.peer?.user_id) === String(focusedPeerId) ? -1 : 0;
        return aMatch - bMatch;
      });
    }
    return list;
  }, [unlockedMatches, focusedPeerId]);

  const activeMatch = useMemo(
    () =>
      sortedUnlockedMatches.find(
        (match) =>
          match.match_id === activeChatId ||
          String(match.peer?.user_id) === String(activeChatId) ||
          (focusedPeerId && String(match.peer?.user_id) === String(focusedPeerId))
      ) || null,
    [activeChatId, focusedPeerId, sortedUnlockedMatches]
  );

  useEffect(() => {
    if (loading || !activeMatch) return undefined;
    setSection('unlocked');
    const timer = window.setTimeout(() => {
      matchCardRefs.current[activeMatch.match_id]?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeMatch?.match_id, loading]);

  const effectiveSection =
    section === 'unlocked' && sortedUnlockedMatches.length === 0 && pendingInvites.length > 0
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

  const handleSendQuickMessage = async (matchId, peerKey) => {
    const raw = (draftByMatch[matchId] || '').trim();
    if (!raw || sendingMatchId) return;
    setSendingMatchId(matchId);
    try {
      const res = await track2Repo.sendMatchMessage(matchId, currentUser.user_id, raw);
      if (!res?.ok) {
        setErrorMsg(res?.error || '訊息傳送失敗，請稍後重試。');
        return;
      }

      setMessagesByMatch((prev) => ({
        ...prev,
        [matchId]: [...(prev[matchId] || []), res.message],
      }));
      setDraftByMatch((prev) => ({ ...prev, [matchId]: '' }));
      if (focusedPeerId && String(focusedPeerId) === String(peerKey)) {
        setFocusedPeerId('');
      }
    } catch (err) {
      setErrorMsg(err.message || '訊息傳送失敗，請稍後重試。');
    } finally {
      setSendingMatchId(null);
    }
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
        載入配對與聊天室資料中...
      </div>
    );
  }

  const memoCrisisAlert = detectCrisisAlert(memoInput);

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

      <div className="bg-white border border-stone-200 rounded-2xl p-3 space-y-3">
        <div className="px-1">
          <h2 className="text-sm sm:text-base font-semibold text-slate-900">配對與聊天室</h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            配對成功後自動建立聊天室，點擊頭像可查看個人資料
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
            <span>聊天室 ({sortedUnlockedMatches.length})</span>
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
              可至「匿名討論串」或「課堂資訊卡」主動發起認識邀請！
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
                          ? `${sender.department} · 對你送出了認識好感，同意即可建立聊天室並互換 LINE / IG。`
                          : '同意後將建立聊天室並揭露雙方實名卡片；略過不會通知對方。'}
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
                      <Check className="w-3.5 h-3.5" /> 同意並建立聊天室
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 區塊 B：已配對聊天室（純黑文字顯示，無藍色／深色色塊） */}
      {effectiveSection === 'unlocked' && (
        <div className="space-y-3">
          {sortedUnlockedMatches.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-xs text-slate-400">
              尚未有已建立的聊天室。
              <br />
              當雙方配對成功後，系統會自動在此為你們建立聊天室！
            </div>
          ) : (
            sortedUnlockedMatches.map((m) => {
              const peer = m.peer;
              const peerKey = String(peer.user_id || m.match_id);
              const lineKey = `${peerKey}_line`;
              const igKey = `${peerKey}_ig`;
              const draft = draftByMatch[m.match_id] || '';
              const liveDraftAlert = detectCrisisAlert(draft);
              const msgList = messagesByMatch[m.match_id] || [];
              const isHighlighted =
                activeChatId === m.match_id ||
                String(activeChatId) === peerKey ||
                (focusedPeerId && String(focusedPeerId) === peerKey);

              return (
                <div
                  key={m.match_id}
                  ref={(element) => {
                    if (element) matchCardRefs.current[m.match_id] = element;
                    else delete matchCardRefs.current[m.match_id];
                  }}
                  className={`bg-white rounded-2xl p-4 space-y-3.5 border transition ${
                    isHighlighted ? 'border-slate-900 ring-1 ring-slate-300' : 'border-stone-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setViewingPeer({ ...peer, match_id: m.match_id })}
                      className="flex items-center gap-3 min-w-0 text-left group"
                    >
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
                    </button>

                    <button
                      type="button"
                      onClick={() => setMuteModalPeer(peer)}
                      className="px-2.5 py-1 text-[11px] text-slate-500 border border-stone-200 rounded-lg hover:bg-stone-100 hover:text-rose-700 flex items-center gap-1 shrink-0"
                    >
                      <VolumeX className="w-3.5 h-3.5" /> 靜音折疊
                    </button>
                  </div>

                  {/* 聊天室對話區：純黑文字顯示，無彩色／深藍色塊 */}
                  <div className="rounded-2xl border border-stone-200 bg-white p-3 space-y-2.5">
                    <div className="flex items-center justify-center gap-1.5 py-1.5 px-2 text-xs font-medium text-slate-900 border-b border-stone-100">
                      <MessageCircle className="w-3.5 h-3.5 shrink-0 text-slate-900" />
                      <span>{m.systemNotice || '你們現在可以開始聊天了'}</span>
                    </div>

                    {msgList.length > 0 && (
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-0.5">
                        {msgList.map((msg) => (
                          <div key={msg.message_id} className="space-y-1.5">
                            <div className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-slate-900">
                              <div className="flex items-center justify-between gap-2 text-[10px] text-slate-500 mb-0.5">
                                <span className="font-medium text-slate-900">
                                  {msg.sender_id === currentUser.user_id
                                    ? currentUser.nickname
                                    : peer.nickname}
                                </span>
                                <span>
                                  {new Date(msg.created_at).toLocaleTimeString('zh-TW', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                              <div className="text-slate-900 leading-relaxed">{msg.content}</div>
                            </div>
                            <SafetyAlertBanner alert={detectCrisisAlert(msg.content || '')} />
                          </div>
                        ))}
                      </div>
                    )}

                    <SafetyAlertBanner alert={liveDraftAlert} />

                    <div className="flex items-center gap-1.5">
                      <input
                        value={draft}
                        onChange={(e) =>
                          setDraftByMatch((prev) => ({ ...prev, [m.match_id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSendQuickMessage(m.match_id, peerKey);
                          }
                        }}
                        placeholder="輸入訊息打個招呼..."
                        className="flex-1 bg-white px-3 py-2 text-xs text-slate-900 border border-stone-300 rounded-xl focus:outline-none focus:border-slate-900"
                      />
                      <button
                        type="button"
                        disabled={sendingMatchId === m.match_id}
                        onClick={() => void handleSendQuickMessage(m.match_id, peerKey)}
                        className="p-2 border border-stone-300 bg-white text-slate-900 rounded-xl hover:bg-stone-100 disabled:opacity-50 shrink-0"
                        title="送出訊息"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* LINE / IG 聯絡方式 */}
                  <div className="grid grid-cols-1 gap-2">
                    <div className="p-2.5 rounded-xl border border-stone-200 bg-white flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold text-slate-500">LINE ID</div>
                        <div className="text-xs font-mono font-medium text-slate-900 truncate">
                          {peer.line_id || '未提供'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(lineKey, peer.line_id)}
                        className="px-2.5 py-1.5 text-[11px] border border-stone-300 bg-white text-slate-900 rounded-lg hover:bg-stone-100 flex items-center gap-1 shrink-0"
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

                    <div className="p-2.5 rounded-xl border border-stone-200 bg-white flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold text-slate-500">Instagram</div>
                        <div className="text-xs font-mono font-medium text-slate-900 truncate">
                          {peer.ig_account || '未提供'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopy(igKey, peer.ig_account)}
                        className="px-2.5 py-1.5 text-[11px] border border-stone-300 bg-white text-slate-900 rounded-lg hover:bg-stone-100 flex items-center gap-1 shrink-0"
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

      {/* 區塊 C：靜音折疊資料夾 */}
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
                  key={entry.muted_id}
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
                    onClick={() => handleUnmute(entry.muted_id)}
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

      {muteModalPeer && (
        <div
          className="fixed inset-0 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4 z-50"
          onClick={() => setMuteModalPeer(null)}
        >
          <div
            className="bg-white rounded-t-2xl sm:rounded-2xl max-w-sm w-full p-5 space-y-3.5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-semibold text-slate-900">
              將「{muteModalPeer.nickname}」加入靜音折疊
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              確認後，對方將從聊天室清單隱藏，未來對方送出的任何邀請都會自動收入靜音折疊夾、不觸發紅點通知，且不會通知對方。
            </p>
            <input
              value={memoInput}
              onChange={(e) => setMemoInput(e.target.value)}
              placeholder="選填私有備忘錄（例：分組聯絡不回，避免誤按讚）"
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
            />
            <SafetyAlertBanner alert={memoCrisisAlert} />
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

      <MemberDetailModal
        peer={viewingPeer}
        isMatched={true}
        onClose={() => setViewingPeer(null)}
        onGoToMatches={(targetId) => {
          setViewingPeer(null);
          setSection('unlocked');
          const matchedCard = sortedUnlockedMatches.find(
            (m) => m.match_id === targetId || String(m.peer?.user_id) === String(targetId)
          );
          const refKey = matchedCard?.match_id || targetId;
          matchCardRefs.current[refKey]?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }}
      />
    </div>
  );
}