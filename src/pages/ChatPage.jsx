import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Check,
  X,
  VolumeX,
  Volume2,
  Sparkles,
  UserCheck,
  Inbox,
  ShieldAlert,
  Send,
  ArrowLeft,
  MoreVertical,
  ChevronRight,
  User,
  Flag,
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

function formatMessageTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleTimeString('zh-TW', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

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
  const [muteModalPeer, setMuteModalPeer] = useState(null);
  const [memoInput, setMemoInput] = useState('');
  const [viewingPeer, setViewingPeer] = useState(null);
  const [openedMatchId, setOpenedMatchId] = useState(null);
  const [showRoomMenu, setShowRoomMenu] = useState(false);
  const [reportNotice, setReportNotice] = useState('');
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
  const messagesEndRef = useRef(null);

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
        (res?.unlockedMatches || []).map(async (match) => {
          try {
            const list = await track2Repo.getMatchMessages(match.match_id, currentUser.user_id);
            return [match.match_id, Array.isArray(list) ? list : []];
          } catch {
            return [match.match_id, []];
          }
        })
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

  // 從外部導流帶入 activeChatId 或 focusedPeerId 時，自動進入該對象對話框
  useEffect(() => {
    if (loading) return;
    const target = activeChatId || focusedPeerId;
    if (!target) return;
    const found = sortedUnlockedMatches.find(
      (m) =>
        m.match_id === target ||
        String(m.peer?.user_id) === String(target)
    );
    if (found) {
      setSection('unlocked');
      setOpenedMatchId(found.match_id);
    }
  }, [activeChatId, focusedPeerId, sortedUnlockedMatches, loading]);

  const openedMatch = useMemo(
    () => sortedUnlockedMatches.find((m) => m.match_id === openedMatchId) || null,
    [sortedUnlockedMatches, openedMatchId]
  );

  const openedMessages = useMemo(
    () => (openedMatch ? messagesByMatch[openedMatch.match_id] || [] : []),
    [openedMatch, messagesByMatch]
  );

  // 新訊息進來或切換對話框時自動捲到最底部
  useEffect(() => {
    if (!openedMatch) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [openedMatch?.match_id, openedMessages.length]);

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
    if (openedMatch && openedMatch.peer?.user_id === muteModalPeer.user_id) {
      setOpenedMatchId(null);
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

  const handleSendMessage = async (matchId, peerKey) => {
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

  if (loading) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-slate-400">
        載入配對與聊天室資料中...
      </div>
    );
  }

  const memoCrisisAlert = detectCrisisAlert(memoInput);

  // 已點選對象：進入滿版三層 Flexbox 對話框
  if (effectiveSection === 'unlocked' && openedMatch) {
    const peer = openedMatch.peer || {};
    const peerKey = String(peer.user_id || openedMatch.match_id);
    const sharedCount =
      openedMatch.shared_courses_count ??
      (Array.isArray(openedMatch.shared_courses) ? openedMatch.shared_courses.length : 0);
    const draft = draftByMatch[openedMatch.match_id] || '';
    const liveDraftAlert = detectCrisisAlert(draft);

    return (
      <>
        <div className="flex flex-col h-[calc(100dvh-132px)] max-h-[736px] bg-white border border-stone-200 rounded-2xl overflow-hidden">
          {/* 1. Header（固定在最上方） */}
          <div className="shrink-0 flex items-center justify-between gap-2 px-3 py-2.5 bg-white border-b border-stone-200 relative">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setShowRoomMenu(false);
                  setReportNotice('');
                  setOpenedMatchId(null);
                }}
                className="p-1.5 -ml-1 rounded-lg text-slate-600 hover:bg-stone-100 shrink-0"
                aria-label="返回名單列表"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setViewingPeer({ ...peer, match_id: openedMatch.match_id })}
                className="flex items-center gap-2 min-w-0 text-left"
              >
                {peer.avatar_url ? (
                  <img
                    src={peer.avatar_url}
                    alt={peer.nickname}
                    className="w-8 h-8 rounded-full object-cover border border-stone-200 shrink-0"
                  />
                ) : (
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 ${getAvatarColor(
                      peer.nickname
                    )}`}
                  >
                    {(peer.nickname || '?').slice(0, 1)}
                  </div>
                )}

                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">
                    {peer.nickname || '配對同學'}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {peer.department || '政治大學'}
                  </div>
                </div>
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {sharedCount > 0 && (
                <span className="px-2 py-0.5 text-[11px] font-medium bg-indigo-50 text-indigo-700 rounded-full">
                  共修 {sharedCount} 門課
                </span>
              )}

              <button
                type="button"
                onClick={() => setShowRoomMenu((v) => !v)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-stone-100"
                aria-label="更多操作"
              >
                <MoreVertical className="w-4 h-4" />
              </button>
            </div>

            {showRoomMenu && (
              <div className="absolute right-3 top-12 z-40 w-44 bg-white border border-stone-200 rounded-xl shadow-lg py-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setShowRoomMenu(false);
                    setViewingPeer({ ...peer, match_id: openedMatch.match_id });
                  }}
                  className="w-full px-3 py-2 text-left text-slate-700 hover:bg-stone-50 flex items-center gap-2"
                >
                  <User className="w-3.5 h-3.5" /> 個人資料與 LINE / IG
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowRoomMenu(false);
                    setMuteModalPeer(peer);
                  }}
                  className="w-full px-3 py-2 text-left text-slate-700 hover:bg-stone-50 flex items-center gap-2"
                >
                  <VolumeX className="w-3.5 h-3.5" /> 靜音折疊
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowRoomMenu(false);
                    setReportNotice('已收到檢舉紀錄，系統將協助審核此對話。');
                  }}
                  className="w-full px-3 py-2 text-left text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                >
                  <Flag className="w-3.5 h-3.5" /> 檢舉對象
                </button>
              </div>
            )}
          </div>

          {errorMsg && (
            <div className="shrink-0 px-3 py-2 text-xs bg-rose-50 border-b border-rose-200 text-rose-800">
              {errorMsg}
            </div>
          )}
          {reportNotice && (
            <div className="shrink-0 px-3 py-2 text-xs bg-amber-50 border-b border-amber-200 text-amber-800">
              {reportNotice}
            </div>
          )}

          {/* 2. Message List（唯一可上下捲動的區域） */}
          <div
            className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 bg-stone-50/70"
            onClick={() => showRoomMenu && setShowRoomMenu(false)}
          >
            <div className="text-center">
              <span className="inline-block px-3 py-1 rounded-full bg-white border border-stone-200 text-[11px] text-slate-500">
                {openedMatch.systemNotice || '你們現在可以開始聊天了'}
              </span>
            </div>

            {openedMessages.map((msg, idx) => {
              const isMine = msg.sender_id === currentUser.user_id;
              const prev = openedMessages[idx - 1];
              const isFirstInGroup = !prev || prev.sender_id !== msg.sender_id;
              const crisisAlert = detectCrisisAlert(msg.content || '');

              if (isMine) {
                return (
                  <div key={msg.message_id || idx} className="space-y-1">
                    <div className="flex items-end justify-end gap-1.5">
                      <span className="text-[11px] text-slate-400 shrink-0 pb-0.5">
                        {formatMessageTime(msg.created_at)}
                      </span>
                      <div className="max-w-[72%] break-words whitespace-pre-wrap px-3.5 py-2 text-sm bg-indigo-600 text-white rounded-2xl rounded-br-sm shadow-sm">
                        {msg.content}
                      </div>
                    </div>
                    {crisisAlert && <SafetyAlertBanner alert={crisisAlert} />}
                  </div>
                );
              }

              return (
                <div key={msg.message_id || idx} className="space-y-1">
                  <div className="flex items-end justify-start gap-2">
                    {isFirstInGroup ? (
                      peer.avatar_url ? (
                        <img
                          src={peer.avatar_url}
                          alt={peer.nickname}
                          className="w-7 h-7 rounded-full object-cover border border-stone-200 shrink-0 self-start mt-1"
                        />
                      ) : (
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-semibold shrink-0 self-start mt-1 ${getAvatarColor(
                            peer.nickname
                          )}`}
                        >
                          {(peer.nickname || '?').slice(0, 1)}
                        </div>
                      )
                    ) : (
                      <div className="w-7 shrink-0" />
                    )}

                    <div className="max-w-[72%] flex flex-col items-start">
                      {isFirstInGroup && (
                        <span className="text-[11px] text-slate-400 mb-0.5 ml-1">
                          {peer.nickname}
                        </span>
                      )}
                      <div className="flex items-end gap-1.5 max-w-full">
                        <div className="break-words whitespace-pre-wrap px-3.5 py-2 text-sm bg-slate-100 text-slate-800 rounded-2xl rounded-bl-sm shadow-sm">
                          {msg.content}
                        </div>
                        <span className="text-[11px] text-slate-400 shrink-0 pb-0.5">
                          {formatMessageTime(msg.created_at)}
                        </span>
                      </div>
                    </div>
                  </div>
                  {crisisAlert && <SafetyAlertBanner alert={crisisAlert} />}
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {liveDraftAlert && (
            <div className="shrink-0 px-3 pt-2 bg-white">
              <SafetyAlertBanner alert={liveDraftAlert} />
            </div>
          )}

          {/* 3. Input Bar（固定貼在最下方，Enter 送出 / Shift+Enter 換行） */}
          <div className="shrink-0 flex items-end gap-2 px-3 py-2.5 bg-white border-t border-stone-200">
            <textarea
              rows={1}
              value={draft}
              onChange={(e) =>
                setDraftByMatch((prev) => ({
                  ...prev,
                  [openedMatch.match_id]: e.target.value,
                }))
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void handleSendMessage(openedMatch.match_id, peerKey);
                }
              }}
              placeholder="輸入訊息…（Enter 送出，Shift+Enter 換行）"
              className="flex-1 resize-none max-h-24 px-3.5 py-2 text-sm text-slate-900 bg-stone-50 border border-stone-300 rounded-2xl focus:outline-none focus:border-slate-700"
            />
            <button
              type="button"
              disabled={!draft.trim() || sendingMatchId === openedMatch.match_id}
              onClick={() => void handleSendMessage(openedMatch.match_id, peerKey)}
              className="p-2.5 rounded-full bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-40 transition shrink-0"
              aria-label="送出訊息"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>

        {muteModalPeer && (
          <div
            className="fixed inset-0 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4 z-[60]"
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
                確認後，對方將從聊天室名單隱藏，未來對方送出的邀請都會自動收入靜音折疊夾、不觸發紅點通知。
              </p>
              <input
                value={memoInput}
                onChange={(e) => setMemoInput(e.target.value)}
                placeholder="選填私有備忘錄（僅自己可見）"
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
          onGoToMatches={() => setViewingPeer(null)}
        />
      </>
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

      <div className="bg-white border border-stone-200 rounded-2xl p-3 space-y-3">
        <div className="px-1">
          <h2 className="text-sm sm:text-base font-semibold text-slate-900">配對與聊天室</h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            點選配對對象進入對話框，查看解鎖資訊與即時聊天
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 bg-stone-100 p-1 rounded-xl text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setOpenedMatchId(null);
              setSection('pending');
            }}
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
            onClick={() => {
              setOpenedMatchId(null);
              setSection('unlocked');
            }}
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
            onClick={() => {
              setOpenedMatchId(null);
              setSection('muted');
            }}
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

      {/* 區塊 B：聊天室名單列表（點選後才進入對話框） */}
      {effectiveSection === 'unlocked' && (
        <div className="space-y-2.5">
          {sortedUnlockedMatches.length === 0 ? (
            <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-xs text-slate-400">
              尚未有已建立的聊天室。
              <br />
              當雙方配對成功後，系統會自動在此列出對象名單！
            </div>
          ) : (
            sortedUnlockedMatches.map((m) => {
              const peer = m.peer || {};
              const msgList = messagesByMatch[m.match_id] || [];
              const lastMsg = msgList[msgList.length - 1];
              const sharedCount =
                m.shared_courses_count ??
                (Array.isArray(m.shared_courses) ? m.shared_courses.length : 0);

              return (
                <button
                  type="button"
                  key={m.match_id}
                  onClick={() => {
                    setShowRoomMenu(false);
                    setReportNotice('');
                    setOpenedMatchId(m.match_id);
                  }}
                  className="w-full bg-white border border-stone-200 hover:border-slate-400 rounded-2xl p-3.5 flex items-center gap-3 text-left transition"
                >
                  {peer.avatar_url ? (
                    <img
                      src={peer.avatar_url}
                      alt={peer.nickname}
                      className="w-12 h-12 rounded-full object-cover shrink-0 border border-stone-200"
                    />
                  ) : (
                    <div
                      className={`w-12 h-12 rounded-full flex items-center justify-center font-semibold text-base shrink-0 ${getAvatarColor(
                        peer.nickname
                      )}`}
                    >
                      {(peer.nickname || '?').slice(0, 1)}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {peer.nickname || '配對同學'}
                        </span>
                        {sharedCount > 0 && (
                          <span className="px-1.5 py-0.5 text-[10px] font-medium bg-indigo-50 text-indigo-700 rounded-full shrink-0">
                            共修 {sharedCount} 門
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {lastMsg ? formatMessageTime(lastMsg.created_at) : ''}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-400 truncate mt-0.5">
                      {peer.department || '政治大學'}
                    </div>
                    <div className="text-xs text-slate-600 truncate mt-1">
                      {lastMsg ? lastMsg.content : m.systemNotice || '你們現在可以開始聊天了'}
                    </div>
                  </div>

                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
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
          className="fixed inset-0 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4 z-[60]"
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
          const found = sortedUnlockedMatches.find(
            (m) => m.match_id === targetId || String(m.peer?.user_id) === String(targetId)
          );
          if (found) setOpenedMatchId(found.match_id);
        }}
      />
    </div>
  );
}