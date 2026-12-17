import React, { useState } from 'react';
import { Send, Ban, Check, X, ShieldAlert, Unlock } from 'lucide-react';
import {
  respondInvite,
  shadowBlockUser,
  unblockUser,
  sendPrivateMessage,
} from '../lib/demoStore';

export default function ChatPage({ db, currentUser }) {
  const [activeMatchId, setActiveMatchId] = useState(null);
  const [msgText, setMsgText] = useState('');
  const [memoInput, setMemoInput] = useState('');
  const [showBlockModal, setShowBlockModal] = useState(null);

  const getUser = (id) => db.users.find((u) => u.user_id === id);

  // 1. 收到的待確認雙盲邀請（黑洞狀態 suppressed 絕不會出現在這裡）
  const incomingInvites = db.matchesInvites.filter(
    (m) => m.receiver_id === currentUser.user_id && m.status === 'pending'
  );

  // 2. 已配對好友（若「我」影子封鎖了對方，則從我的聊天清單隱藏；但「對方」仍會看到我）
  const myBlockedIds = db.blockList
    .filter((b) => b.blocker_id === currentUser.user_id)
    .map((b) => b.blocked_id);

  const activeMatches = db.matchesInvites.filter((m) => {
    if (m.status !== 'matched') return false;
    if (m.sender_id !== currentUser.user_id && m.receiver_id !== currentUser.user_id) return false;
    const peerId = m.sender_id === currentUser.user_id ? m.receiver_id : m.sender_id;
    return !myBlockedIds.includes(peerId);
  });

  const currentMatch = activeMatches.find((m) => m.match_id === activeMatchId) || activeMatches[0];
  const currentPeer = currentMatch
    ? getUser(
        currentMatch.sender_id === currentUser.user_id
          ? currentMatch.receiver_id
          : currentMatch.sender_id
      )
    : null;

  // 3. 嚴格模擬 RLS 單向影子封鎖隔離：
  // 自己發的訊息永遠看得到；對方發的訊息若為 is_shadow_blocked=true 則完全不可見
  const visibleMessages = currentMatch
    ? db.messages.filter(
        (msg) =>
          msg.match_id === currentMatch.match_id &&
          (msg.sender_id === currentUser.user_id || !msg.is_shadow_blocked)
      )
    : [];

  const myBlacklistEntries = db.blockList.filter((b) => b.blocker_id === currentUser.user_id);

  const handleSend = (e) => {
    e.preventDefault();
    if (!currentMatch || !msgText.trim()) return;
    sendPrivateMessage(currentMatch.match_id, currentUser.user_id, msgText);
    setMsgText('');
  };

  const confirmShadowBlock = () => {
    if (!showBlockModal) return;
    shadowBlockUser(currentUser.user_id, showBlockModal.user_id, memoInput);
    setShowBlockModal(null);
    setMemoInput('');
    setActiveMatchId(null);
  };

  return (
    <div className="space-y-6">
      {/* 待確認的雙盲邀請 */}
      {incomingInvites.length > 0 && (
        <section className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900">
            收到的雙盲交友邀請（同意後才揭露彼此實名）
          </h2>
          {incomingInvites.map((inv) => (
            <div
              key={inv.match_id}
              className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl flex items-center justify-between"
            >
              <div className="text-xs text-slate-700">
                來自同課匿名討論串的同學向你發送了交友邀請
                <div className="text-[11px] text-slate-400 mt-0.5">
                  若點選略過，系統不會通知對方，零人情壓力。
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => respondInvite(inv.match_id, false)}
                  className="px-3 py-1.5 text-xs border border-stone-300 rounded-lg hover:bg-stone-200 flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" /> 靜默略過
                </button>
                <button
                  onClick={() => respondInvite(inv.match_id, true)}
                  className="px-3 py-1.5 text-xs bg-slate-800 text-white rounded-lg hover:bg-slate-700 flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" /> 同意並解鎖實名
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* 聊天室主區域 */}
      <div className="grid md:grid-cols-3 gap-4 min-h-[400px]">
        {/* 左側好友列表 */}
        <div className="bg-white border border-stone-200 rounded-2xl p-4 space-y-2">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
            已解鎖實名好友 ({activeMatches.length})
          </h3>
          {activeMatches.length === 0 ? (
            <p className="text-xs text-slate-400 py-6 text-center">
              尚無解鎖中的對話。
              <br />
              可先至匿名討論串發送雙盲邀請！
            </p>
          ) : (
            activeMatches.map((m) => {
              const peer = getUser(
                m.sender_id === currentUser.user_id ? m.receiver_id : m.sender_id
              );
              const selected = currentMatch?.match_id === m.match_id;
              return (
                <button
                  key={m.match_id}
                  onClick={() => setActiveMatchId(m.match_id)}
                  className={`w-full text-left p-3 rounded-xl border transition ${
                    selected
                      ? 'bg-slate-800 text-white border-slate-800'
                      : 'bg-stone-50 text-slate-800 border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  <div className="text-sm font-medium">{peer?.nickname}</div>
                  <div className={`text-[11px] ${selected ? 'text-slate-300' : 'text-slate-400'}`}>
                    {peer?.department}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* 右側一對一私聊區 */}
        <div className="md:col-span-2 bg-white border border-stone-200 rounded-2xl flex flex-col overflow-hidden">
          {currentMatch && currentPeer ? (
            <>
              <div className="p-4 border-b border-stone-200 flex items-center justify-between bg-stone-50/70">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{currentPeer.nickname}</div>
                  <div className="text-xs text-slate-500">
                    {currentPeer.department} · {currentPeer.bio}
                  </div>
                </div>
                <button
                  onClick={() => setShowBlockModal(currentPeer)}
                  className="px-2.5 py-1.5 text-xs text-rose-700 border border-rose-200 bg-rose-50 rounded-lg hover:bg-rose-100 flex items-center gap-1 shrink-0"
                >
                  <Ban className="w-3.5 h-3.5" /> 單向影子封鎖
                </button>
              </div>

              <div className="flex-1 p-4 space-y-2.5 overflow-y-auto max-h-[300px]">
                {visibleMessages.length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-10">
                    雙方已互相解鎖實名卡片，開始聊聊課程吧！
                  </p>
                )}
                {visibleMessages.map((msg) => {
                  const mine = msg.sender_id === currentUser.user_id;
                  return (
                    <div key={msg.msg_id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[75%] px-3.5 py-2 rounded-2xl text-sm ${
                          mine
                            ? 'bg-slate-800 text-white rounded-br-sm'
                            : 'bg-stone-100 text-slate-800 rounded-bl-sm'
                        }`}
                      >
                        <div>{msg.content}</div>
                        <div className={`text-[10px] mt-1 ${mine ? 'text-slate-300' : 'text-slate-400'}`}>
                          {msg.created_at} {mine ? '· 已送出' : ''}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleSend} className="p-3 border-t border-stone-200 flex gap-2">
                <input
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder="輸入私人訊息..."
                  className="flex-1 px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
                />
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-700 flex items-center gap-1 text-xs"
                >
                  <Send className="w-3.5 h-3.5" /> 送出
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-400 p-8">
              選擇左側已解鎖好友以開始對話
            </div>
          )}
        </div>
      </div>

      {/* 私有社交備忘錄（黑名單提示區） */}
      {myBlacklistEntries.length > 0 && (
        <section className="bg-stone-100 border border-stone-200 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-rose-600" /> 個人黑名單與私有社交備忘錄（僅自己可見）
          </div>
          {myBlacklistEntries.map((b) => {
            const target = getUser(b.blocked_id);
            return (
              <div
                key={b.blocked_id}
                className="p-3 bg-white border border-stone-200 rounded-xl flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-medium text-slate-900">{target?.nickname}</span>
                  <span className="text-slate-400 ml-2">備忘：{b.private_memo}</span>
                  <div className="text-[11px] text-rose-600 mt-0.5">
                    影子封鎖生效中：對方仍可送出訊息，但後端已靜默阻斷所有推送與邀請。
                  </div>
                </div>
                <button
                  onClick={() => unblockUser(currentUser.user_id, b.blocked_id)}
                  className="px-2.5 py-1 border border-stone-300 rounded-lg hover:bg-stone-100 flex items-center gap-1"
                >
                  <Unlock className="w-3 h-3" /> 解除
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* 單向影子封鎖確認視窗 */}
      {showBlockModal && (
        <div className="fixed inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-lg">
            <h3 className="text-sm font-semibold text-slate-900">
              對「{showBlockModal.nickname}」啟動單向影子封鎖
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              確認後，你的聊天室將立即隱藏，且未來對方的雙盲邀請會自動落入黑洞；對方不會收到任何封鎖通知，仍可正常傳訊但訊息不會推送給你。
            </p>
            <input
              value={memoInput}
              onChange={(e) => setMemoInput(e.target.value)}
              placeholder="選填私有備忘錄（例：分組聯絡不回，避免誤按讚）"
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowBlockModal(null)}
                className="px-3 py-1.5 text-xs border border-stone-300 rounded-lg"
              >
                取消
              </button>
              <button
                onClick={confirmShadowBlock}
                className="px-3 py-1.5 text-xs bg-rose-700 text-white rounded-lg hover:bg-rose-600"
              >
                確認影子封鎖
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}