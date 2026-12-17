import React, { useState, useEffect } from 'react';
import { X, Camera, Save, Check, Trash2 } from 'lucide-react';
import { getAvatarColor } from './MemberDetailModal';

function compressImageToDataUrl(file, maxSize = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('讀取圖片失敗'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('無效的圖片格式'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function ProfileModal({ open, currentUser, onClose, onSave }) {
  const [nickname, setNickname] = useState('');
  const [department, setDepartment] = useState('');
  const [lineId, setLineId] = useState('');
  const [igAccount, setIgAccount] = useState('');
  const [bio, setBio] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (!open || !currentUser) return;
    setNickname(currentUser.nickname || '');
    setDepartment(currentUser.department || '');
    setLineId(currentUser.line_id || '');
    setIgAccount(currentUser.ig_account || '');
    setBio(currentUser.bio || '');
    setTagsText((currentUser.interests || []).join('、'));
    setAvatarUrl(currentUser.avatar_url || '');
    setFeedback(null);
  }, [open, currentUser]);

  if (!open || !currentUser) return null;

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 280);
      setAvatarUrl(compressed);
      setFeedback({ type: 'ok', text: '頭貼已預覽，請按「儲存個人資料」生效。' });
    } catch (err) {
      setFeedback({ type: 'err', text: err.message });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nickname.trim()) {
      setFeedback({ type: 'err', text: '請輸入暱稱。' });
      return;
    }
    setSaving(true);
    const interests = tagsText
      .split(/[,，、\s#]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await onSave({
      nickname,
      department,
      line_id: lineId,
      ig_account: igAccount,
      bio,
      interests,
      avatar_url: avatarUrl,
    });
    setSaving(false);

    if (res.ok) {
      setFeedback({ type: 'ok', text: '個人資料已更新！' });
      setTimeout(() => onClose(), 600);
    } else {
      setFeedback({ type: 'err', text: res.error || '儲存失敗' });
    }
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">編輯我的個人卡片與聯絡方式</h3>
            <p className="text-[11px] text-slate-400">{currentUser.nccu_email}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-stone-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-3.5">
          {/* 方塊頭貼預覽與上傳 */}
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-2xl overflow-hidden border border-stone-200 bg-stone-100 shrink-0">
              {avatarUrl ? (
                <img src={avatarUrl} alt="avatar" className="w-full h-full object-cover" />
              ) : (
                <div
                  className={`w-full h-full flex items-center justify-center text-2xl font-bold ${getAvatarColor(
                    nickname
                  )}`}
                >
                  {(nickname || '?').slice(0, 1)}
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-stone-100 hover:bg-stone-200 text-slate-800 rounded-lg cursor-pointer transition">
                  <Camera className="w-3.5 h-3.5" /> 上傳／更換頭貼照片
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setAvatarUrl('');
                      setFeedback({
                        type: 'ok',
                        text: '已移除大頭貼，請按「儲存個人資料」恢復預設頭像。',
                      });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg transition"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> 移除大頭貼
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                自動壓縮為正方形縮圖，點開個人卡時會以方塊呈現。
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">實名暱稱</label>
              <input
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">系所年級</label>
              <input
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="例如：資訊管理學系 二年級"
                className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-emerald-700 mb-1">
                LINE ID（解鎖後可見）
              </label>
              <input
                value={lineId}
                onChange={(e) => setLineId(e.target.value)}
                placeholder="輸入 LINE ID"
                className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Instagram（解鎖後可見）
              </label>
              <input
                value={igAccount}
                onChange={(e) => setIgAccount(e.target.value)}
                placeholder="@your_ig"
                className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">自我介紹</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="介紹自己的修課目標、興趣或找組員需求..."
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              興趣與課程標籤（以頓號或空白分隔，最多 8 個）
            </label>
            <input
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="例如：系統分析、排球、咖啡廳讀書"
              className="w-full px-3 py-2 text-xs border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
            />
          </div>

          {feedback && (
            <div
              className={`p-2.5 rounded-lg text-xs flex items-center gap-1.5 ${
                feedback.type === 'err'
                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              }`}
            >
              {feedback.type === 'ok' && <Check className="w-3.5 h-3.5" />}
              <span>{feedback.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? '儲存中...' : '儲存個人資料'}
          </button>
        </form>
      </div>
    </div>
  );
}
