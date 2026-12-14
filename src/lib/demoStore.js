const STORAGE_KEY = 'tablemate_nccu_db_v1';

const DAY_DEFS = [
  { key: 'MON', short: '一' },
  { key: 'TUE', short: '二' },
  { key: 'WED', short: '三' },
  { key: 'THU', short: '四' },
  { key: 'FRI', short: '五' },
];

const HOUR_DEFS = Array.from({ length: 13 }, (_, idx) => {
  const startHour = 8 + idx;
  const endHour = startHour + 1;
  const pad = (n) => String(n).padStart(2, '0');
  return {
    num: idx + 1,
    start: `${pad(startHour)}:00`,
    end: `${pad(endHour)}:00`,
    range: `${pad(startHour)}:00-${pad(endHour)}:00`,
  };
});

export const TIME_SLOT_OPTIONS = DAY_DEFS.flatMap((d) =>
  HOUR_DEFS.map((h) => ({
    id: `${d.key}_${h.num}`,
    label: `${d.short} ${h.range}`,
  }))
);

function makeAvatarSvg(label, bg1, bg2) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs><rect width="240" height="240" fill="url(#g)"/><circle cx="120" cy="96" r="42" fill="rgba(255,255,255,0.22)"/><path d="M52 214c12-40 42-60 68-60s56 20 68 60" fill="rgba(255,255,255,0.22)"/><text x="120" y="132" text-anchor="middle" fill="#ffffff" font-size="64" font-family="sans-serif" font-weight="700">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const SENSITIVE_KEYWORDS = [
  '白痴',
  '白癡',
  '廢物',
  '垃圾',
  '去死',
  '智障',
  '低能',
  '腦殘',
  '幹你娘',
  '靠北',
  '滾蛋',
  '畜生',
];

const INITIAL_DB = {
  users: [
    {
      user_id: 'u_a',
      nccu_email: '113306001@g.nccu.edu.tw',
      nickname: '若羽',
      department: '資訊管理學系 二年級',
      avatar_url: makeAvatarSvg('羽', '#334155', '#0f172a'),
      bio: '喜歡排球、找一起做系統分析專案和讀書的夥伴，期中期末歡迎約咖啡廳一起趕進度！',
      interests: ['系統分析', '排球', '咖啡廳讀書', '電影'],
      line_id: 'ryeo_nccu',
      ig_account: '@ryeo.life',
    },
    {
      user_id: 'u_b',
      nccu_email: '113306002@g.nccu.edu.tw',
      nickname: '以珊',
      department: '資訊管理學系 二年級',
      avatar_url: makeAvatarSvg('珊', '#047857', '#064e3b'),
      bio: '期末趕工中，歡迎同課同學交流考古題與筆記，也可以一起討論 UI 設計！',
      interests: ['UI設計', '電影', '手搖微糖', '攝影'],
      line_id: 'yishan_0402',
      ig_account: '@yishan.design',
    },
    {
      user_id: 'u_c',
      nccu_email: '113305018@g.nccu.edu.tw',
      nickname: '阿哲',
      department: '金融學系 二年級',
      avatar_url: makeAvatarSvg('哲', '#b45309', '#78350f'),
      bio: '修很多商院的課，求統計學與資料結構大神救命，下課常去政大健身房。',
      interests: ['量化分析', '重訓', '桌遊', '財金'],
      line_id: 'azhe_fin',
      ig_account: '@azhe.gym',
    },
  ],
  courses: [
    {
      course_id: 'c_sad',
      semester: '115-1',
      course_code: '306012001',
      course_name: '系統分析與設計',
      professor: '陳教授',
      time_slots: ['TUE_7', 'TUE_8'],
    },
    {
      course_id: 'c_ds',
      semester: '115-1',
      course_code: '306008001',
      course_name: '資料結構',
      professor: '林教授',
      time_slots: ['MON_3', 'MON_4'],
    },
    {
      course_id: 'c_night',
      semester: '115-1',
      course_code: '041005001',
      course_name: '數位創新與創業實作',
      professor: '吳教授',
      time_slots: ['WED_11', 'WED_12', 'WED_13'],
    },
    {
      course_id: 'c_conflict',
      semester: '115-1',
      course_code: '302011001',
      course_name: '財務管理（測試衝堂用）',
      professor: '王教授',
      time_slots: ['TUE_8'],
    },
  ],
  userCourses: [
    { user_id: 'u_a', course_id: 'c_sad' },
    { user_id: 'u_b', course_id: 'c_sad' },
    { user_id: 'u_c', course_id: 'c_sad' },
  ],
  threadTokens: [
    { token_id: 'tk_1', thread_id: 'th_1', user_id: 'u_b', display_uuid: '匿名 #B4F2' },
    { token_id: 'tk_2', thread_id: 'th_1', user_id: 'u_c', display_uuid: '匿名 #C9A1' },
  ],
  posts: [
    {
      post_id: 'p_1',
      thread_id: 'th_1',
      course_id: 'c_sad',
      token_id: 'tk_1',
      title: '請問期末 ERD 的多對多關聯一定要拆中介表嗎？',
      content: '畫 Draw.io 的時候不確定「學生選課」是不是要獨立拉一張 User_Courses 出來，求同堂同學解答！',
      upvotes: 4,
      downvotes: 0,
      report_count: 0,
      is_folded: false,
      created_at: '10 分鐘前',
    },
    {
      post_id: 'p_2',
      thread_id: 'th_1',
      course_id: 'c_sad',
      token_id: 'tk_2',
      title: '回覆：ERD 中介表',
      content: '要拆喔！這樣才能順便在查詢時用陣列交集做衝堂檢查，老師上課有特別強調。',
      upvotes: 3,
      downvotes: 0,
      report_count: 0,
      is_folded: false,
      created_at: '5 分鐘前',
    },
  ],
  matchesInvites: [],
  muteList: [],
  blockList: [],
};

export function loadDB() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DB));
      return structuredClone(INITIAL_DB);
    }
    const parsed = JSON.parse(raw);
    if (!parsed.muteList) parsed.muteList = [];
    if (!parsed.blockList) parsed.blockList = [];
    return parsed;
  } catch {
    return structuredClone(INITIAL_DB);
  }
}

export function saveDB(db) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  window.dispatchEvent(new Event('tablemate-sync'));
}

export function resetDemoDB() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DB));
  window.dispatchEvent(new Event('tablemate-sync'));
}

export function hasSensitiveWords(text = '') {
  return SENSITIVE_KEYWORDS.some((word) => text.includes(word));
}

export function maskSensitiveText(text = '') {
  let result = String(text);
  for (const word of SENSITIVE_KEYWORDS) {
    result = result.replaceAll(word, '***');
  }
  return result;
}

export function updateUserAvatar(userId, avatarUrl) {
  return updateUserProfile(userId, { avatar_url: avatarUrl });
}

export function updateUserProfile(userId, patch = {}) {
  const db = loadDB();
  const user = db.users.find((u) => u.user_id === userId);
  if (!user) return { ok: false, error: '找不到使用者' };

  if (typeof patch.nickname === 'string' && patch.nickname.trim()) {
    user.nickname = maskSensitiveText(patch.nickname.trim());
  }
  if (typeof patch.department === 'string' && patch.department.trim()) {
    user.department = maskSensitiveText(patch.department.trim());
  }
  if (typeof patch.bio === 'string') {
    user.bio = maskSensitiveText(patch.bio.trim());
  }
  if (typeof patch.line_id === 'string') {
    user.line_id = patch.line_id.trim();
  }
  if (typeof patch.ig_account === 'string') {
    user.ig_account = patch.ig_account.trim();
  }
  if (typeof patch.avatar_url === 'string') {
    user.avatar_url = patch.avatar_url;
  }
  if (Array.isArray(patch.interests)) {
    user.interests = patch.interests
      .map((t) => maskSensitiveText(String(t).trim()))
      .filter(Boolean)
      .slice(0, 8);
  }

  saveDB(db);
  return { ok: true, user };
}

function getOrCreateToken(db, threadId, userId) {
  let token = db.threadTokens.find(
    (t) => t.thread_id === threadId && t.user_id === userId
  );
  if (!token) {
    const hash = Math.random().toString(16).substring(2, 6).toUpperCase();
    token = {
      token_id: `tk_${Date.now()}_${hash}`,
      thread_id: threadId,
      user_id: userId,
      display_uuid: `匿名 #${hash}`,
    };
    db.threadTokens.push(token);
  }
  return token;
}

export function enrollCourse(userId, courseId) {
  const db = loadDB();
  if (db.userCourses.some((uc) => uc.user_id === userId && uc.course_id === courseId)) {
    return { ok: false, error: '你已經在該課程的課表中。' };
  }
  const target = db.courses.find((c) => c.course_id === courseId);
  const myCourseIds = db.userCourses
    .filter((uc) => uc.user_id === userId)
    .map((uc) => uc.course_id);
  const myCourses = db.courses.filter((c) => myCourseIds.includes(c.course_id));

  for (const existing of myCourses) {
    const overlap = existing.time_slots.filter((s) => target.time_slots.includes(s));
    if (overlap.length > 0) {
      const slotLabels = overlap
        .map((id) => TIME_SLOT_OPTIONS.find((t) => t.id === id)?.label || id)
        .join('、');
      return {
        ok: false,
        error: `衝堂阻擋：與已修課程「${existing.course_name}」在【${slotLabels}】時段重疊，無法加入！`,
      };
    }
  }

  db.userCourses.push({ user_id: userId, course_id: courseId });
  saveDB(db);
  return { ok: true };
}

export function createAndEnrollCourse(userId, { course_code, course_name, professor, time_slots }) {
  const db = loadDB();
  if (!course_code.trim() || !course_name.trim() || !professor.trim() || time_slots.length === 0) {
    return { ok: false, error: '請完整填寫課碼、課名、教授並至少勾選一個上課時段。' };
  }
  const duplicate = db.courses.find(
    (c) => c.course_code === course_code.trim() && c.semester === '115-1'
  );
  if (duplicate) {
    return { ok: false, error: `課碼 ${course_code} 已存在（${duplicate.course_name}），請直接從搜尋結果加入。` };
  }

  const newCourse = {
    course_id: `c_${Date.now()}`,
    semester: '115-1',
    course_code: course_code.trim(),
    course_name: maskSensitiveText(course_name.trim()),
    professor: maskSensitiveText(professor.trim()),
    time_slots,
  };
  db.courses.push(newCourse);
  saveDB(db);

  const enrollResult = enrollCourse(userId, newCourse.course_id);
  if (!enrollResult.ok) {
    const rollbackDB = loadDB();
    rollbackDB.courses = rollbackDB.courses.filter((c) => c.course_id !== newCourse.course_id);
    saveDB(rollbackDB);
    return enrollResult;
  }
  return { ok: true, course: newCourse };
}

export function createAnonymousPost(userId, courseId, title, content) {
  const db = loadDB();
  const threadId = `th_${Date.now()}`;
  const token = getOrCreateToken(db, threadId, userId);
  const filtered = hasSensitiveWords(title) || hasSensitiveWords(content);

  const post = {
    post_id: `p_${Date.now()}`,
    thread_id: threadId,
    course_id: courseId,
    token_id: token.token_id,
    title: maskSensitiveText(title.trim()),
    content: maskSensitiveText(content.trim()),
    upvotes: 0,
    downvotes: 0,
    report_count: 0,
    is_folded: false,
    created_at: '剛剛',
  };
  db.posts.unshift(post);
  saveDB(db);
  return { ok: true, post, filtered };
}

export function reactToPost(postId, action) {
  const db = loadDB();
  const post = db.posts.find((p) => p.post_id === postId);
  if (!post) return;

  if (action === 'upvote') post.upvotes += 1;
  if (action === 'downvote') post.downvotes += 1;
  if (action === 'report') post.report_count += 1;

  if (post.downvotes - post.upvotes >= 5 || post.report_count >= 3) {
    post.is_folded = true;
  }
  saveDB(db);
}

export function sendDoubleBlindInvite(senderId, targetTokenId) {
  const db = loadDB();
  const token = db.threadTokens.find((t) => t.token_id === targetTokenId);
  if (!token) return { ok: false, error: '找不到該匿名發言者' };
  if (token.user_id === senderId) return { ok: false, error: '無法對自己發送雙盲邀請' };

  const alreadyExists = db.matchesInvites.some(
    (m) =>
      ((m.sender_id === senderId && m.receiver_id === token.user_id) ||
        (m.sender_id === token.user_id && m.receiver_id === senderId)) &&
      m.status !== 'declined'
  );
  if (alreadyExists) {
    return { ok: false, error: '你已對該同學送出過邀請或已成功配對。' };
  }

  const mutes = db.muteList || [];
  const isMutedByTarget = mutes.some(
    (b) => b.owner_id === token.user_id && b.target_id === senderId
  );

  db.matchesInvites.push({
    match_id: `m_${Date.now()}`,
    sender_id: senderId,
    receiver_id: token.user_id,
    source_type: 'double_blind',
    status: 'pending',
    is_muted: isMutedByTarget,
    display_label: token.display_uuid,
    created_at: '剛剛',
  });
  saveDB(db);

  return {
    ok: true,
    message: '雙盲邀請已送出！若對方同意，雙方將解鎖實名與 LINE / IG 聯絡方式。',
  };
}

export function respondInvite(matchId, accept) {
  const db = loadDB();
  const match = db.matchesInvites.find((m) => m.match_id === matchId);
  if (!match) return;
  match.status = accept ? 'matched' : 'declined';
  if (accept) match.is_muted = false;
  saveDB(db);
}

export function muteUser(muterId, mutedId, memo = '') {
  const db = loadDB();
  if (!db.muteList) db.muteList = [];
  const cleanMemo = maskSensitiveText(memo.trim());
  const exists = db.muteList.find((m) => m.owner_id === muterId && m.target_id === mutedId);
  if (exists) {
    exists.private_memo = cleanMemo || exists.private_memo;
  } else {
    db.muteList.push({
      owner_id: muterId,
      target_id: mutedId,
      private_memo: cleanMemo || '已加入靜音折疊',
    });
  }
  db.matchesInvites.forEach((m) => {
    if (m.sender_id === mutedId && m.receiver_id === muterId && m.status === 'pending') {
      m.is_muted = true;
    }
  });
  saveDB(db);
}

export function unmuteUser(muterId, mutedId) {
  const db = loadDB();
  db.muteList = (db.muteList || []).filter(
    (m) => !(m.owner_id === muterId && m.target_id === mutedId)
  );
  saveDB(db);
}

export const shadowBlockUser = muteUser;
export const unblockUser = unmuteUser;

