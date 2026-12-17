import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ThumbsUp,
  ThumbsDown,
  Flag,
  UserPlus,
  Eye,
  EyeOff,
  AlertTriangle,
  Clock,
  ArrowLeft,
  ChevronRight,
  MessageSquare,
  Send,
  User,
  X,
  Check,
} from 'lucide-react';
import { track1Repo } from '../lib/track1Repo';
import { useAuth } from '../context/AuthContext';
import { detectCrisisAlert } from '../lib/safetyService';
import SafetyAlertBanner from '../components/SafetyAlertBanner';

const DB_INVITES_STORAGE_KEY = 'tablemate_double_blind_invites_v1';

function formatPostTime(val) {
  if (!val) return '';
  if (!String(val).includes('T')) return val;
  return new Date(val).toLocaleString('zh-TW', {
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // 忽略儲存限制
  }
}

export default function ThreadPage({
  currentUser,
  selectedCourseId,
  selectedCourseMeta,
  onSelectCourse,
}) {
  const { db } = useAuth();
  const [myCourses, setMyCourses] = useState([]);
  const [courseSummaryMap, setCourseSummaryMap] = useState({});
  const [posts, setPosts] = useState([]);
  const [sentInvites, setSentInvites] = useState([]);
  const [localSentInvites, setLocalSentInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [revealedItems, setRevealedItems] = useState({});
  const [toast, setToast] = useState(null);
  const [submittedCrisisAlert, setSubmittedCrisisAlert] = useState(null);

  const [commentsByPost, setCommentsByPost] = useState({});
  const [commentDraftByPost, setCommentDraftByPost] = useState({});

  // 記錄已送出的雙盲認識對象 key（token_id 或 display_uuid）
  const [appliedSpeakerKeys, setAppliedSpeakerKeys] = useState(() =>
    loadJson(DB_INVITES_STORAGE_KEY, [])
  );
  const [inviteSpeaker, setInviteSpeaker] = useState(null);
  const [votingCommentId, setVotingCommentId] = useState(null);
  const voteStorageKey = `tablemate_comment_votes_${currentUser.user_id}`;
  const [localCommentVotes, setLocalCommentVotes] = useState(() =>
    loadJson(voteStorageKey, {})
  );

  const liveCrisisAlert = detectCrisisAlert(`${title} ${content}`);
  const activeCrisisAlert = liveCrisisAlert || submittedCrisisAlert;

  const activeCourse = useMemo(() => {
    if (!selectedCourseId && !selectedCourseMeta) return null;

    const byId = myCourses.find((c) => c.course_id === selectedCourseId);
    if (byId) return byId;

    if (selectedCourseMeta?.course_code) {
      const byCode = myCourses.find(
        (c) => c.course_code === selectedCourseMeta.course_code
      );
      if (byCode) return byCode;
    }

    const metaName = selectedCourseMeta?.course_name || selectedCourseMeta?.name;
    if (metaName) {
      const byName = myCourses.find((c) => c.course_name === metaName);
      if (byName) return byName;
    }

    if (selectedCourseMeta) {
      return {
        course_id: selectedCourseMeta.course_id || selectedCourseMeta.id || selectedCourseId,
        course_code: selectedCourseMeta.course_code || '',
        course_name: selectedCourseMeta.course_name || selectedCourseMeta.name || '課堂討論串',
        professor: selectedCourseMeta.professor || selectedCourseMeta.instructor || '',
      };
    }

    return null;
  }, [myCourses, selectedCourseId, selectedCourseMeta]);

  const resolvedCourseId = activeCourse?.course_id || null;

  const fetchMeta = useCallback(async () => {
    try {
      const [{ courses, myCourseIds }, invites] = await Promise.all([
        track1Repo.getCoursesAndMine(currentUser.user_id),
        track1Repo.getSentDoubleBlindInvites(currentUser.user_id).catch(() => []),
      ]);
      const enrolled = (courses || []).filter((c) => (myCourseIds || []).includes(c.course_id));
      setMyCourses(enrolled);
      setSentInvites(invites || []);

      const summaryEntries = await Promise.all(
        enrolled.map(async (c) => {
          try {
            const list = await track1Repo.getCoursePosts(currentUser.user_id, c.course_id);
            return [
              c.course_id,
              {
                count: list.length,
                latestTitle: list[0]?.title || '尚無討論，搶先匿名發問！',
              },
            ];
          } catch {
            return [c.course_id, { count: 0, latestTitle: '點擊進入討論串' }];
          }
        })
      );
      setCourseSummaryMap(Object.fromEntries(summaryEntries));
    } catch (err) {
      setToast({ type: 'err', text: err.message || '載入課程資料失敗' });
    } finally {
      setLoading(false);
    }
  }, [currentUser.user_id]);

  const fetchPosts = useCallback(async () => {
    if (!resolvedCourseId) {
      setPosts([]);
      setCommentsByPost({});
      return;
    }
    try {
      const data = await track1Repo.getCoursePosts(currentUser.user_id, resolvedCourseId);
      const safePosts = data || [];
      setPosts(safePosts);

      // 單獨捕捉留言載入錯誤，避免尚未建好 post_comments 資料表時把貼文清空
      const commentEntries = await Promise.all(
        safePosts.map(async (post) => {
          try {
            const list = await track1Repo.getPostComments(currentUser.user_id, post.post_id);
            return [post.post_id, Array.isArray(list) ? list : []];
          } catch {
            return [post.post_id, []];
          }
        })
      );
      setCommentsByPost(Object.fromEntries(commentEntries));
    } catch (err) {
      setPosts([]);
      setCommentsByPost({});
      setToast({ type: 'err', text: err.message || '載入討論串失敗，請稍後重試。' });
    }
  }, [currentUser.user_id, resolvedCourseId]);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta, db]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts, db]);

  // 判斷某位匿名發言人是否處於「已申請」或「已認識」
  const getSpeakerInviteStatus = useCallback(
    ({ token_id, display_uuid }) => {
      const keys = [token_id, display_uuid].filter(Boolean).map(String);
      const matchedInvite = sentInvites.find(
        (inv) =>
          (inv.token_id && String(inv.token_id) === String(token_id)) ||
          (inv.display_uuid && String(inv.display_uuid) === String(display_uuid))
      );
      if (matchedInvite?.status === 'matched') return 'matched';
      if (matchedInvite) return 'pending';
      if (keys.some((k) => appliedSpeakerKeys.map(String).includes(k))) return 'pending';
      return 'none';
    },
    [sentInvites, appliedSpeakerKeys]
  );

  const handlePost = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || !resolvedCourseId) return;
    const crisis = detectCrisisAlert(`${title} ${content}`);
    setSubmitting(true);
    const res = await track1Repo.createAnonymousPost(
      currentUser.user_id,
      resolvedCourseId,
      title,
      content
    );
    setSubmitting(false);
    if (res.ok) {
      setTitle('');
      setContent('');
      setSubmittedCrisisAlert(crisis);
      setToast({
        type: 'ok',
        text: res.filtered
          ? '已發布匿名問題！系統偵測到不雅敏感字並已自動遮蔽為 ***。'
          : '已使用全新單串動態匿名代號發布問題。',
      });
      fetchPosts();
      fetchMeta();
    } else {
      setToast({ type: 'err', text: res.error || '發布失敗' });
    }
  };

  const handleAddComment = async (postId) => {
    const raw = (commentDraftByPost[postId] || '').trim();
    if (!raw) return;

    try {
      const res = await track1Repo.createAnonymousComment(
        currentUser.user_id,
        postId,
        raw
      );
      if (!res?.ok) {
        setToast({ type: 'err', text: res?.error || '留言失敗，請稍後重試。' });
        return;
      }

      setCommentDraftByPost((prev) => ({ ...prev, [postId]: '' }));
      await fetchPosts();
      if (res.filtered) {
        setToast({
          type: 'ok',
          text: '留言已送出，系統偵測到敏感字詞並已自動遮蔽為 ***。',
        });
      }
    } catch (err) {
      setToast({ type: 'err', text: err.message || '留言失敗，請稍後重試。' });
    }
  };

  const handleReactComment = async (commentId, action) => {
    if (votingCommentId === commentId) return;
    setVotingCommentId(commentId);
    try {
      const res = await track1Repo.reactToComment(commentId, action, currentUser.user_id);
      if (!res?.ok) {
        setToast({ type: 'err', text: res?.error || '留言操作失敗，請稍後重試。' });
        return;
      }
      if (action === 'upvote' || action === 'downvote') {
        const nextVote =
          res.comment && 'my_vote' in res.comment
            ? res.comment.my_vote
            : localCommentVotes[commentId] === action
            ? null
            : action;
        setLocalCommentVotes((prev) => {
          const next = { ...prev };
          if (nextVote) next[commentId] = nextVote;
          else delete next[commentId];
          saveJson(voteStorageKey, next);
          return next;
        });
      }
      await fetchPosts();
    } catch (err) {
      setToast({ type: 'err', text: err.message || '留言操作失敗，請稍後重試。' });
    } finally {
      setVotingCommentId(null);
    }
  };

  const handleSpeakerAvatarClick = ({ display_uuid, token_id, isMine, roleLabel }) => {
    if (isMine) return;
    setInviteSpeaker({
      display_uuid: display_uuid || '匿名同學',
      token_id: token_id || null,
      roleLabel: roleLabel || '匿名發言人',
    });
  };

  const recordAppliedSpeaker = (speaker) => {
    const newKeys = [speaker.token_id, speaker.display_uuid].filter(Boolean).map(String);
    setAppliedSpeakerKeys((prev) => {
      const merged = Array.from(new Set([...prev.map(String), ...newKeys]));
      saveJson(DB_INVITES_STORAGE_KEY, merged);
      return merged;
    });
  };

  // 確認送出雙盲認識（在對方接受之前顯示「已申請」）
  const handleConfirmDoubleBlindInvite = async () => {
    if (!inviteSpeaker) return;
    setSubmitting(true);

    try {
      if (inviteSpeaker.token_id) {
        const res = await track1Repo.sendDoubleBlindInvite(
          currentUser.user_id,
          inviteSpeaker.token_id
        );
        if (!res.ok) {
          setToast({ type: 'err', text: res.error || '送出邀請失敗' });
          setInviteSpeaker(null);
          return;
        }
        setToast({
          type: 'ok',
          text: res.message || '已送出雙盲認識申請',
        });
        recordAppliedSpeaker(inviteSpeaker);
        await fetchMeta();
      } else {
        recordAppliedSpeaker(inviteSpeaker);
        setLocalSentInvites((prev) => [
          {
            match_id: `local_inv_${Date.now()}`,
            display_label: `${inviteSpeaker.display_uuid}（${inviteSpeaker.roleLabel}）`,
            status: 'pending',
          },
          ...prev,
        ]);
      }
    } catch (err) {
      setToast({ type: 'err', text: err.message || '送出邀請失敗' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-slate-400">
        載入匿名課程討論區中...
      </div>
    );
  }

  if (!activeCourse && myCourses.length === 0) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-sm text-slate-500">
        請先至「我的課表」加入課程，即可進入同堂課匿名討論串。
      </div>
    );
  }

  if (!activeCourse) {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">匿名課程討論區</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            依課堂彙整 · 點擊匿名發言人頭像即可發起雙盲認識
          </p>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          {myCourses.map((c) => {
            const summary = courseSummaryMap[c.course_id] || {
              count: 0,
              latestTitle: '尚無討論，搶先匿名發問！',
            };
            return (
              <button
                type="button"
                key={c.course_id}
                onClick={() => {
                  setToast(null);
                  setSubmittedCrisisAlert(null);
                  onSelectCourse(c.course_id);
                }}
                className="bg-white border border-stone-200 rounded-2xl p-4 text-left hover:border-slate-400 hover:shadow-sm transition flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-mono text-slate-400">{c.course_code}</div>
                    <h3 className="text-sm sm:text-base font-semibold text-slate-900 mt-0.5">
                      {c.course_name}
                    </h3>
                    <div className="text-xs text-slate-500 mt-0.5">{c.professor}</div>
                  </div>
                  <span className="px-2.5 py-1 text-xs font-medium bg-stone-100 text-slate-700 rounded-full flex items-center gap-1 shrink-0">
                    <MessageSquare className="w-3 h-3" /> {summary.count} 則
                  </span>
                </div>

                <div className="pt-2.5 border-t border-stone-100 flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="truncate">最新：{summary.latestTitle}</span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const allSentInvites = [...localSentInvites, ...sentInvites];
  const modalInviteStatus = inviteSpeaker
    ? getSpeakerInviteStatus(inviteSpeaker)
    : 'none';

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => {
            setToast(null);
            setSubmittedCrisisAlert(null);
            onSelectCourse(null);
          }}
          className="px-3 py-1.5 text-xs bg-white border border-stone-300 rounded-lg text-slate-700 hover:bg-stone-100 flex items-center gap-1 shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> 返回課堂
        </button>
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 truncate">{activeCourse.course_name}</h2>
          <p className="text-[11px] text-slate-400">{activeCourse.professor}</p>
        </div>
      </div>

      {toast && (
        <div
          className={`p-3 rounded-xl text-xs border ${
            toast.type === 'err'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      <form
        onSubmit={handlePost}
        className="bg-white border border-stone-200 rounded-2xl p-4 space-y-2.5"
      >
        <div className="flex items-center justify-between flex-wrap gap-1">
          <h3 className="text-sm font-semibold text-slate-900">匿名發問</h3>
          <span className="text-[11px] text-slate-400">獨立 UUID · 敏感字過濾＋危機關懷檢測</span>
        </div>
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (submittedCrisisAlert) setSubmittedCrisisAlert(null);
          }}
          placeholder="問題標題（例如：期中考試範圍包含第四章嗎？）"
          className="w-full px-3 py-2 text-xs sm:text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
        />
        <textarea
          rows={2}
          value={content}
          onChange={(e) => {
            setContent(e.target.value);
            if (submittedCrisisAlert) setSubmittedCrisisAlert(null);
          }}
          placeholder="輸入問題內容...（下方可讓所有同學留言回覆）"
          className="w-full px-3 py-2 text-xs sm:text-sm border border-stone-300 rounded-lg focus:outline-none focus:border-slate-700"
        />

        <SafetyAlertBanner alert={activeCrisisAlert} />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 text-xs bg-slate-800 text-white rounded-lg hover:bg-slate-700 disabled:opacity-50 transition"
          >
            {submitting ? '發布中...' : '匿名發布問題'}
          </button>
        </div>
      </form>

      {posts.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-xs text-slate-400">
          這門課目前還沒有人發問，成為第一位匿名提問者吧！
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map((post) => {
            const postCrisisAlert = detectCrisisAlert(`${post.title || ''} ${post.content || ''}`);
            const comments = commentsByPost[post.post_id] || [];
            const draftText = commentDraftByPost[post.post_id] || '';
            const draftAlert = detectCrisisAlert(draftText);
            const postSpeakerStatus = getSpeakerInviteStatus(post);

            return (
              <div
                key={post.post_id}
                className="bg-white border border-stone-200 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleSpeakerAvatarClick({
                        display_uuid: post.display_uuid,
                        token_id: post.token_id,
                        isMine: post.isMine,
                        roleLabel: '問題發問者',
                      })
                    }
                    title={post.isMine ? '你自己' : '點擊頭像發起雙盲認識'}
                    className="flex items-center gap-2 text-left group"
                  >
                    <div className="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center shrink-0 group-hover:ring-2 group-hover:ring-indigo-300 transition">
                      <User className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 text-xs font-mono bg-stone-100 text-slate-700 rounded group-hover:bg-indigo-50 group-hover:text-indigo-700 transition">
                          {post.display_uuid}
                        </span>
                        {post.isMine && (
                          <span className="text-[11px] text-slate-400">（你）</span>
                        )}
                        {!post.isMine && postSpeakerStatus === 'pending' && (
                          <span className="px-2 py-0.5 text-[10px] font-semibold bg-amber-50 border border-amber-200 text-amber-700 rounded-full">
                            已申請
                          </span>
                        )}
                        {!post.isMine && postSpeakerStatus === 'matched' && (
                          <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-full">
                            已認識
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        {formatPostTime(post.created_at)}
                        {!post.isMine && postSpeakerStatus === 'none' && ' · 點頭像可雙盲認識'}
                      </div>
                    </div>
                  </button>

                  <span className="text-[11px] text-slate-400 flex items-center gap-1 shrink-0">
                    <MessageSquare className="w-3.5 h-3.5" /> {comments.length} 則留言
                  </span>
                </div>

                <div className="space-y-1">
                  <h3 className="font-semibold text-slate-900 text-sm">{post.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{post.content}</p>
                  {postCrisisAlert && <SafetyAlertBanner alert={postCrisisAlert} />}
                </div>

                <div className="pt-3 border-t border-stone-100 space-y-2.5">
                  <div className="text-[11px] font-semibold text-slate-500">
                    同學留言（{comments.length}）
                  </div>

                  {comments.length === 0 ? (
                    <p className="text-xs text-slate-400 bg-stone-50 rounded-xl py-3 px-3 text-center">
                      還沒有人留言，在下方輸入你的回覆吧！
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {comments.map((cmt) => {
                        const isMineComment = Boolean(
                          cmt.isMine || cmt.author_id === currentUser.user_id
                        );
                        const isFoldedView = cmt.is_folded && !revealedItems[cmt.comment_id];
                        const netDownvotes = cmt.downvotes - cmt.upvotes;
                        const cmtCrisisAlert = detectCrisisAlert(cmt.content || '');
                        const cmtSpeakerStatus = getSpeakerInviteStatus(cmt);

                        return (
                          <div
                            key={cmt.comment_id}
                            className="bg-stone-50 border border-stone-200/80 rounded-xl p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  handleSpeakerAvatarClick({
                                    display_uuid: cmt.display_uuid,
                                    token_id: cmt.token_id,
                                    isMine: isMineComment,
                                    roleLabel: '留言同學',
                                  })
                                }
                                title={isMineComment ? '你自己' : '點擊頭像發起雙盲認識'}
                                className="flex items-center gap-2 text-left group"
                              >
                                <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 group-hover:ring-2 group-hover:ring-indigo-300 transition">
                                  <User className="w-3.5 h-3.5" />
                                </div>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-mono font-medium text-slate-700 group-hover:text-indigo-700">
                                    {cmt.display_uuid}
                                  </span>
                                  {isMineComment && (
                                    <span className="text-[10px] text-slate-400">（你）</span>
                                  )}
                                  {!isMineComment && cmtSpeakerStatus === 'pending' && (
                                    <span className="px-2 py-0.5 text-[10px] font-semibold bg-amber-50 border border-amber-200 text-amber-700 rounded-full">
                                      已申請
                                    </span>
                                  )}
                                  {!isMineComment && cmtSpeakerStatus === 'matched' && (
                                    <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-full">
                                      已認識
                                    </span>
                                  )}
                                  <span className="text-[10px] text-slate-400">
                                    {formatPostTime(cmt.created_at)}
                                  </span>
                                </div>
                              </button>
                            </div>

                            {isFoldedView ? (
                              <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 text-[11px] text-amber-900">
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                  <span>
                                    留言已折疊（檢舉 {cmt.report_count}/3 或淨噓 {netDownvotes}/5）
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealedItems((prev) => ({
                                      ...prev,
                                      [cmt.comment_id]: true,
                                    }))
                                  }
                                  className="text-[11px] text-amber-800 underline shrink-0 flex items-center gap-0.5"
                                >
                                  <Eye className="w-3 h-3" /> 檢視
                                </button>
                              </div>
                            ) : (
                              <>
                                <p className="text-xs text-slate-700 leading-relaxed pl-9">
                                  {cmt.content}
                                </p>
                                {cmtCrisisAlert && <SafetyAlertBanner alert={cmtCrisisAlert} />}
                                {cmt.is_folded && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRevealedItems((prev) => ({
                                        ...prev,
                                        [cmt.comment_id]: false,
                                      }))
                                    }
                                    className="text-[11px] text-slate-400 underline flex items-center gap-1 pl-9"
                                  >
                                    <EyeOff className="w-3 h-3" /> 重新折疊
                                  </button>
                                )}
                              </>
                            )}

                            <div className="pt-1.5 pl-9 flex items-center gap-4 text-[11px] text-slate-500">
                              {(() => {
                                const activeVote =
                                  cmt.my_vote !== undefined
                                    ? cmt.my_vote
                                    : localCommentVotes[cmt.comment_id] || null;
                                const isVoting = votingCommentId === cmt.comment_id;
                                return (
                                  <>
                                    <button
                                      type="button"
                                      disabled={isVoting}
                                      onClick={() =>
                                        handleReactComment(cmt.comment_id, 'upvote')
                                      }
                                      className={`flex items-center gap-1 transition disabled:opacity-50 ${
                                        activeVote === 'upvote'
                                          ? 'text-slate-900 font-semibold'
                                          : 'hover:text-slate-900'
                                      }`}
                                      title={activeVote === 'upvote' ? '再按一次取消推' : '推這則留言'}
                                    >
                                      <ThumbsUp className="w-3.5 h-3.5" /> 推 ({cmt.upvotes})
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isVoting}
                                      onClick={() =>
                                        handleReactComment(cmt.comment_id, 'downvote')
                                      }
                                      className={`flex items-center gap-1 transition disabled:opacity-50 ${
                                        activeVote === 'downvote'
                                          ? 'text-rose-700 font-semibold'
                                          : 'hover:text-rose-700'
                                      }`}
                                      title={activeVote === 'downvote' ? '再按一次取消噓' : '噓這則留言'}
                                    >
                                      <ThumbsDown className="w-3.5 h-3.5" /> 噓 ({cmt.downvotes})
                                    </button>
                                  </>
                                );
                              })()}
                              <button
                                type="button"
                                onClick={() =>
                                  handleReactComment(cmt.comment_id, 'report')
                                }
                                className="flex items-center gap-1 hover:text-amber-700 ml-auto"
                              >
                                <Flag className="w-3.5 h-3.5" /> 檢舉 ({cmt.report_count}/3)
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <SafetyAlertBanner alert={draftAlert} />
                  <div className="flex items-center gap-1.5 pt-1">
                    <input
                      value={draftText}
                      onChange={(e) =>
                        setCommentDraftByPost((prev) => ({
                          ...prev,
                          [post.post_id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddComment(post.post_id);
                        }
                      }}
                      placeholder="在此問題下方匿名留言回覆..."
                      className="flex-1 px-3 py-2 text-xs border border-stone-300 rounded-xl focus:outline-none focus:border-slate-700"
                    />
                    <button
                      type="button"
                      onClick={() => handleAddComment(post.post_id)}
                      className="px-3 py-2 bg-slate-800 text-white rounded-xl hover:bg-slate-700 flex items-center gap-1 text-xs font-medium shrink-0"
                    >
                      <Send className="w-3.5 h-3.5" /> 留言
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {allSentInvites.length > 0 && (
        <div className="bg-stone-100/80 border border-stone-200 rounded-2xl p-3.5 space-y-1.5">
          <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> 我送出的雙盲邀請
          </div>
          <p className="text-[11px] text-slate-400">
            收到的雙盲邀請請至下方「配對解鎖 → 待確認」查看；已配對好友同樣需透過雙盲確認才會揭露匿名身分。
          </p>
          {allSentInvites.map((inv) => (
            <div key={inv.match_id} className="text-xs text-slate-600 flex justify-between gap-2">
              <span>{inv.display_label || '同課匿名發言人'}</span>
              <span className="font-medium">
                {inv.status === 'matched' ? '已認識' : '已申請'}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* 點擊匿名發言人頭像後的「雙盲認識」彈窗（送出後在對方接受前按鈕顯示「已申請」） */}
      {inviteSpeaker && (
        <div
          className="fixed inset-0 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4 z-50"
          onClick={() => setInviteSpeaker(null)}
        >
          <div
            className="bg-white rounded-t-2xl sm:rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-slate-800 text-white flex items-center justify-center shrink-0">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-medium px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded-full">
                    {inviteSpeaker.roleLabel}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 mt-1 font-mono">
                    {inviteSpeaker.display_uuid}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInviteSpeaker(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              確定要向這位匿名發言人送出<strong>雙盲認識邀請</strong>嗎？
              <br />
              只有當對方也同意認識時，雙方才會同時揭露實名卡片與 LINE / IG；若對方略過，不會知道你是誰。
            </p>

            {modalInviteStatus === 'matched' ? (
              <button
                type="button"
                disabled
                className="w-full py-2.5 text-xs font-semibold bg-stone-100 border border-stone-200 text-slate-500 rounded-xl flex items-center justify-center gap-1 cursor-default"
              >
                <Check className="w-3.5 h-3.5" />
                <span>已認識</span>
              </button>
            ) : modalInviteStatus === 'pending' ? (
              <button
                type="button"
                disabled
                className="w-full py-2.5 text-xs font-semibold bg-stone-100 border border-stone-200 text-slate-500 rounded-xl flex items-center justify-center gap-1 cursor-default"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>已申請</span>
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setInviteSpeaker(null)}
                  className="py-2 text-xs font-medium border border-stone-300 text-slate-600 rounded-xl hover:bg-stone-100"
                >
                  取消
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleConfirmDoubleBlindInvite}
                  className="py-2 text-xs font-semibold bg-slate-900 text-white rounded-xl hover:bg-slate-800 disabled:opacity-50 flex items-center justify-center gap-1"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {submitting ? '送出中...' : '送出雙盲認識'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}