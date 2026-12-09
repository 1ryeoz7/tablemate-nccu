import React, { useState, useEffect, useCallback } from 'react';
import {
  ThumbsUp,
  ThumbsDown,
  Flag,
  UserPlus,
  Eye,
  EyeOff,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import { track1Repo } from '../lib/track1Repo';
import { useAuth } from '../context/AuthContext';

function formatPostTime(val) {
  if (!val) return '';
  if (!val.includes('T')) return val;
  return new Date(val).toLocaleString('zh-TW', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ThreadPage({ currentUser, selectedCourseId, onSelectCourse }) {
  const { db } = useAuth();
  const [myCourses, setMyCourses] = useState([]);
  const [posts, setPosts] = useState([]);
  const [sentInvites, setSentInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [revealedPosts, setRevealedPosts] = useState({});
  const [toast, setToast] = useState(null);

  const activeCourseId =
    (selectedCourseId && myCourses.some((c) => c.course_id === selectedCourseId)
      ? selectedCourseId
      : myCourses[0]?.course_id) || null;
  const activeCourse = myCourses.find((c) => c.course_id === activeCourseId);

  const fetchMeta = useCallback(async () => {
    try {
      const [{ courses, myCourseIds }, invites] = await Promise.all([
        track1Repo.getCoursesAndMine(currentUser.user_id),
        track1Repo.getSentDoubleBlindInvites(currentUser.user_id),
      ]);
      setMyCourses(courses.filter((c) => myCourseIds.includes(c.course_id)));
      setSentInvites(invites);
    } catch (err) {
      setToast({ type: 'err', text: err.message || '載入課程資料失敗' });
    } finally {
      setLoading(false);
    }
  }, [currentUser.user_id]);

  const fetchPosts = useCallback(async () => {
    if (!activeCourseId) {
      setPosts([]);
      return;
    }
    try {
      const data = await track1Repo.getCoursePosts(currentUser.user_id, activeCourseId);
      setPosts(data);
    } catch (err) {
      setToast({ type: 'err', text: err.message || '載入討論串失敗' });
    }
  }, [currentUser.user_id, activeCourseId]);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta, db]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts, db]);

  const handlePost = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || !activeCourseId) return;
    setSubmitting(true);
    const res = await track1Repo.createAnonymousPost(
      currentUser.user_id,
      activeCourseId,
      title,
      content
    );
    setSubmitting(false);
    if (res.ok) {
      setTitle('');
      setContent('');
      setToast({ type: 'ok', text: '已使用全新單串動態匿名代號發布（系統自動過濾敏感詞）。' });
      fetchPosts();
    } else {
      setToast({ type: 'err', text: res.error || '發布失敗' });
    }
  };

  const handleReact = async (postId, action) => {
    const res = await track1Repo.reactToPost(postId, action);
    if (!res.ok) {
      setToast({ type: 'err', text: res.error || '操作失敗' });
      return;
    }
    fetchPosts();
  };

  const handleInvite = async (tokenId) => {
    setSubmitting(true);
    const res = await track1Repo.sendDoubleBlindInvite(currentUser.user_id, tokenId);
    setSubmitting(false);
    setToast({
      type: res.ok ? 'ok' : 'err',
      text: res.ok ? res.message : res.error,
    });
    if (res.ok) fetchMeta();
  };

  const remainingQuota = Math.max(0, 3 - sentInvites.length);

  if (loading) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-slate-400">
        載入匿名討論串中...
      </div>
    );
  }

  if (myCourses.length === 0) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-slate-500">
        請先至「我的課表」加入課程，即可進入同堂課匿名討論串。
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* 課程切換列 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {myCourses.map((c) => (
            <button
              key={c.course_id}
              onClick={() => onSelectCourse(c.course_id)}
              className={`px-3.5 py-1.5 text-xs rounded-full border transition ${
                c.course_id === activeCourseId
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white text-slate-600 border-stone-300 hover:bg-stone-100'
              }`}
            >
              {c.course_name}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-500">
          本週雙盲邀請配額：{remainingQuota} / 3 次
        </span>
      </div>

      {toast && (
        <div
          className={`p-3 rounded-xl text-xs border ${
            toast.type === 'err'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-slate-100 border-slate-200 text-slate-700'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* 匿名發問框 */}
      <form onSubmit={handlePost} className="bg-white border border-stone-200 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            在「{activeCourse?.course_name}」匿名發問
          </h2>
          <span className="text-[11px] text-slate-400">每次開串配發獨立 UUID · 防跨貼文肉搜</span>
        </div>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="問題標題（例如：期中考試範圍包含第四章嗎？）"
          className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
        />
        <textarea
          rows={2}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="輸入問題或解答內容...（可輸入「白痴」測試敏感字自動遮蔽）"
          className="w-full px-3 py-2 text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
        />
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 text-xs bg-slate-800 text-white rounded-lg hover:bg-slate-700 disabled:opacity-50 transition"
          >
            {submitting ? '發布中...' : '匿名發布'}
          </button>
        </div>
      </form>

      {/* 討論串列表 */}
      {posts.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-xs text-slate-400">
          這門課目前還沒有人發問，成為第一位匿名提問者吧！
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map((post) => {
            const isFoldedView = post.is_folded && !revealedPosts[post.post_id];
            const netDownvotes = post.downvotes - post.upvotes;
            return (
              <div key={post.post_id} className="bg-white border border-stone-200 rounded-2xl p-5">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-xs font-mono bg-stone-100 text-slate-700 rounded">
                      {post.display_uuid}
                    </span>
                    {post.isMine && (
                      <span className="text-[11px] text-slate-400">（你在此串的代號）</span>
                    )}
                    <span className="text-xs text-slate-400">{formatPostTime(post.created_at)}</span>
                  </div>

                  {!post.isMine && (
                    <button
                      disabled={submitting || remainingQuota === 0}
                      onClick={() => handleInvite(post.token_id)}
                      className="px-2.5 py-1 text-xs border border-stone-300 rounded-lg text-slate-700 hover:bg-stone-100 disabled:opacity-40 flex items-center gap-1"
                    >
                      <UserPlus className="w-3.5 h-3.5" /> 雙盲交個朋友
                    </button>
                  )}
                </div>

                {isFoldedView ? (
                  <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs text-amber-900">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        此留言因觸發社群防護閾值（檢舉 {post.report_count}/3 或淨噓 {netDownvotes}/5）已自動折疊，原始資料保留待人工覆核。
                      </span>
                    </div>
                    <button
                      onClick={() =>
                        setRevealedPosts((prev) => ({ ...prev, [post.post_id]: true }))
                      }
                      className="text-xs text-amber-800 underline shrink-0 flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" /> 檢視
                    </button>
                  </div>
                ) : (
                  <>
                    <h3 className="font-medium text-slate-900 text-sm mb-1">{post.title}</h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{post.content}</p>
                    {post.is_folded && (
                      <button
                        onClick={() =>
                          setRevealedPosts((prev) => ({ ...prev, [post.post_id]: false }))
                        }
                        className="mt-2 text-xs text-slate-400 underline flex items-center gap-1"
                      >
                        <EyeOff className="w-3.5 h-3.5" /> 重新折疊
                      </button>
                    )}
                  </>
                )}

                {/* 推噓與檢舉列 */}
                <div className="mt-4 pt-3 border-t border-stone-100 flex items-center gap-4 text-xs text-slate-500">
                  <button
                    onClick={() => handleReact(post.post_id, 'upvote')}
                    className="flex items-center gap-1 hover:text-slate-900"
                  >
                    <ThumbsUp className="w-3.5 h-3.5" /> 推 ({post.upvotes})
                  </button>
                  <button
                    onClick={() => handleReact(post.post_id, 'downvote')}
                    className="flex items-center gap-1 hover:text-rose-700"
                  >
                    <ThumbsDown className="w-3.5 h-3.5" /> 噓 ({post.downvotes})
                  </button>
                  <button
                    onClick={() => handleReact(post.post_id, 'report')}
                    className="flex items-center gap-1 hover:text-amber-700 ml-auto"
                  >
                    <Flag className="w-3.5 h-3.5" /> 檢舉 ({post.report_count}/3)
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 已送出之雙盲邀請（包含黑洞假倒數狀態） */}
      {sentInvites.length > 0 && (
        <div className="bg-stone-100/80 border border-stone-200 rounded-2xl p-4 space-y-2">
          <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> 我送出的雙盲邀請狀態
          </div>
          {sentInvites.map((inv) => (
            <div key={inv.match_id} className="text-xs text-slate-600 flex justify-between">
              <span>對象：{inv.display_label || '同課匿名同學'}</span>
              <span>
                {inv.status === 'matched'
                  ? '已互相同意！請前往「實名私聊」'
                  : '等待對方回應中（剩餘 71:59）'}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}