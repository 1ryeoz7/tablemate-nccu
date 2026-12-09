import React, { useState } from 'react';
import {
  BellOff,
  Check,
  X,
  ShieldAlert,
  Unlock,
  Copy,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  UserCheck,
} from 'lucide-react';
import { respondInvite, muteUser, unmuteUser } from '../lib/demoStore';

export default function ChatPage({ db, currentUser }) {
  const [memoInput, setMemoInput] = useState('');
  const [showMuteModal, setShowMuteModal] = useState(null);
  const [copiedText, setCopiedText] = useState('');
  const [showFoldedInvites, setShowFoldedInvites] = useState(false);

  const getUser = (id) => db.users.find((u) => u.user_id === id);

  // 1. 正常收到的雙盲邀請（未被靜音折疊）
  const normalInvites = db.matchesInvites.filter(
    (m) => m.receiver_id === currentUser.user_id && m.status === 'pending' && !m.is_muted
  );

  // 2. 被「靜音折疊」收進折疊資料夾的邀請（關閉通知與已讀，不打擾）
  const mutedInvites = db.matchesInvites.filter(
    (m) => m.receiver_id === currentUser.user_id && m.status === 'pending' && m.is_muted
  );

  // 3. 雙方同意後已解鎖實名與 LINE / IG 聯絡資訊的對象
  const unlockedMatches = db.matchesInvites.filter(
    (m) =>
      m.status === 'matched' &&
      (m.sender_id === currentUser.user_id || m.receiver_id === currentUser.user_id)
  );

  // 4. 我設定的靜音折疊與私有社交備忘錄
  const myMuteEntries = db.muteList.filter((m) => m.owner_id === currentUser.user_id);

  const handleCopy = (text) => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopiedText(text);
    setTimeout(() => setCopiedText(''), 2000);
  };

  const confirmSilentMute = () => {
    if (!showMuteModal) return;
    muteUser(currentUser.user_id, showMuteModal.user_id, memoInput);
    setShowMuteModal(null);
    setMemoInput('');
  };

  return (
    <div className="space-y-6">
      {/* 區塊一：收到的雙盲邀請 */}
      <section className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            收到的雙盲交友邀請（雙方同意後解鎖 LINE / IG）
          </h2>
          {mutedInvites.length > 0 && (
            <button
              onClick={() => setShowFoldedInvites(!showFoldedInvites)}
              className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 bg-stone-100 px-2.5 py-1 rounded-lg"
            >
              <BellOff className="w-3.5 h-3.5" />
              靜音折疊夾 ({mutedInvites.length})
              {showFoldedInvites ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>

        {normalInvites.length === 0 ? (
          <p className="text-xs text-slate-400 py-2">
            目前沒有新的雙盲邀請。你也可以到「匿名課程討論串」對優質同學發送邀請！
          </p>
        ) : (
          normalInvites.map((inv) => (
            <div
              key={inv.match_id}
              className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="text-xs text-slate-700">
                來自同課匿名討論串的同學向你發送了交友邀請
                <div className="text-[11px] text-slate-400 mt-0.5">
                  目前為雙盲狀態（隱藏雙方實名）；若點選略過，系統不會通知對方。
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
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
                  <Check className="w-3.5 h-3.5" /> 同意並解鎖聯絡方式
                </button>
              </div>
            </div>
          ))
        )}

        {/* 展開靜音折疊夾 */}
        {showFoldedInvites && mutedInvites.length > 0 && (
          <div className="pt-2 border-t border-dashed border-stone-200 space-y-2">
            <div className="text-[11px] text-slate-400">
              以下為已設定「靜音折疊」對象發送的請求（系統已自動關閉通知與已讀）：
            </div>
            {mutedInvites.map((inv) => (
              <div
                key={inv.match_id}
                className="p-3 bg-stone-100/70 border border-stone-200 rounded-xl flex items-center justify-between text-xs text-slate-500"
              >
                <span>已折疊的匿名交友請求（不通知、不顯示已讀）</span>
                <button
                  onClick={() => respondInvite(inv.match_id, false)}
                  className="px-2.5 py-1 border border-stone-300 rounded-lg hover:bg-white text-slate-600"
                >
                  移除
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 區塊二：已解鎖實名與外部聯絡資訊卡片（取代原內建私聊） */}
      <section className="bg-white border border-stone-200 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-slate-700" />
              已解鎖實名與聯絡方式 ({unlockedMatches.length})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              順應日常聯絡習慣，雙盲同意後直接解鎖 LINE ID 與 IG 帳號，無需受限於站內聊天室。
            </p>
          </div>
        </div>

        {unlockedMatches.length === 0 ? (
          <div className="py-10 text-center bg-stone-50 rounded-xl border border-dashed border-stone-200">
            <p className="text-xs text-slate-400">
              尚未解鎖任何同課夥伴的聯絡卡片。
              <br />
              快去匿名討論串找尋神隊友並發出雙盲邀請吧！
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {unlockedMatches.map((m) => {
              const peer = getUser(
                m.sender_id === currentUser.user_id ? m.receiver_id : m.sender_id
              );
              if (!peer) return null;
              const isMutedPeer = myMuteEntries.some(
                (entry) => entry.target_id === peer.user_id && entry.is_muted
              );

              return (
                <div
                  key={m.match_id}
                  className="p-4 bg-stone-50 border border-stone-200 rounded-2xl flex flex-col justify-between space-y-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-semibold text-slate-900">
                          {peer.nickname}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 bg-slate-200/70 text-slate-700 rounded-md">
                          政大認證
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{peer.department}</div>
                      <p className="text-xs text-slate-600 mt-2 leading-relaxed">{peer.bio}</p>
                    </div>

                    <button
                      onClick={() => setShowMuteModal(peer)}
                      className={`px-2.5 py-1.5 text-[11px] border rounded-lg flex items-center gap-1 shrink-0 transition ${
                        isMutedPeer
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : 'bg-white text-slate-600 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      <BellOff className="w-3 h-3" />
                      {isMutedPeer ? '已靜音折疊' : '靜音折疊'}
                    </button>
                  </div>

                  {/* LINE & IG 一鍵複製解鎖區 */}
                  <div className="bg-white border border-stone-200 rounded-xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-medium">LINE ID</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-slate-900">
                          {peer.line_id || '未設定'}
                        </span>
                        {peer.line_id && (
                          <button
                            onClick={() => handleCopy(peer.line_id)}
                            className="px-2 py-1 text-[11px] bg-slate-800 text-white rounded-md hover:bg-slate-700 flex items-center gap-1"
                          >
                            {copiedText === peer.line_id ? (
                              <>
                                <CheckCheck className="w-3 h-3" /> 已複製
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" /> 複製
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-stone-100">
                      <span className="text-slate-500 font-medium">Instagram</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-slate-900">
                          {peer.ig_account || '未設定'}
                        </span>
                        {peer.ig_account && (
                          <button
                            onClick={() => handleCopy(peer.ig_account)}
                            className="px-2 py-1 text-[11px] bg-slate-800 text-white rounded-md hover:bg-slate-700 flex items-center gap-1"
                          >
                            {copiedText === peer.ig_account ? (
                              <>
                                <CheckCheck className="w-3 h-3" /> 已複製
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" /> 複製
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 區塊三：靜音折疊與私有社交備忘錄 */}
      {myMuteEntries.length > 0 && (
        <section className="bg-stone-100 border border-stone-200 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-amber-600" />
            靜音折疊名單與私有社交備忘錄（僅自己可見）
          </div>
          {myMuteEntries.map((entry) => {
            const target = getUser(entry.target_id);
            return (
              <div
                key={entry.target_id}
                className="p-3 bg-white border border-stone-200 rounded-xl flex items-center justify-between text-xs"
              >
                <div>
                  <span className="font-medium text-slate-900">{target?.nickname}</span>
                  <span className="text-slate-500 ml-2">備忘：{entry.private_memo}</span>
                  <div className="text-[11px] text-amber-700 mt-0.5">
                    靜音折疊生效中：已關閉該對象的邀請通知與已讀回執，避免實體課堂見面尷尬。
                  </div>
                </div>
                <button
                  onClick={() => unmuteUser(currentUser.user_id, entry.target_id)}
                  className="px-2.5 py-1 border border-stone-300 rounded-lg hover:bg-stone-100 flex items-center gap-1 shrink-0"
                >
                  <Unlock className="w-3 h-3" /> 解除靜音
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* 靜音折疊確認視窗 */}
      {showMuteModal && (
        <div className="fixed inset-0 bg-slate-900/40 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-lg">
            <h3 className="text-sm font-semibold text-slate-900">
              對「{showMuteModal.nickname}」開啟靜音折疊 (Silent Mute)
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              開啟後，系統將關閉對方的推播通知與已讀狀態，並將其後續互動收進折疊資料夾。既能防止打擾，也能避免同校同學在實體課堂碰面時產生被封鎖的尷尬。
            </p>
            <input
              value={memoInput}
              onChange={(e) => setMemoInput(e.target.value)}
              placeholder="選填私有備忘錄（例：作息不合、暫不組隊）"
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowMuteModal(null)}
                className="px-3 py-1.5 text-xs border border-stone-300 rounded-lg"
              >
                取消
              </button>
              <button
                onClick={confirmSilentMute}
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
