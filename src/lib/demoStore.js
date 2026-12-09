const STORAGE_KEY = 'tablemate_nccu_db_v2';

export const TIME_SLOT_OPTIONS = [
  { id: 'MON_3', label: '一 3 (10:10)' },
  { id: 'MON_4', label: '一 4 (11:10)' },
  { id: 'TUE_5', label: '二 5 (14:10)' },
  { id: 'TUE_6', label: '二 6 (15:10)' },
  { id: 'WED_3', label: '三 3 (10:10)' },
  { id: 'WED_4', label: '三 4 (11:10)' },
  { id: 'THU_5', label: '四 5 (14:10)' },
  { id: 'THU_6', label: '四 6 (15:10)' },
];

const SENSITIVE_KEYWORDS = ['白痴', '廢物', '垃圾', '去死', '智障'];

const INITIAL_DB = {
  users: [
    {
      user_id: 'u_a',
      nccu_email: '113306001@g.nccu.edu.tw',
      nickname: '若羽',
      department: '資訊管理學系 二年級',
      bio: '喜歡排球、找一起做系統分析專案和讀書的夥伴。',
      interests: ['系統分析', '排球', '咖啡廳讀書'],
      line_id: 'ruoyu_nccu',
      ig_account: '@ruoyu.volley',
    },
    {
      user_id: 'u_b',
      nccu_email: '114306017@g.nccu.edu.tw',
      nickname: '以珊',
      department: '資訊管理學系 二年級',
      bio: '期末趕工中，歡迎同課同學交流考古題與筆記！',
      interests: ['UI設計', '電影', '手搖微糖'],
      line_id: 'yishan_0402',
      ig_account: '@yishan.mis',
    },
    {
      user_id: 'u_c',
      nccu_email: '113305018@g.nccu.edu.tw',
      nickname: '阿哲',
      department: '金融學系 二年級',
      bio: '修很多商院的課，求統計學大神救命。',
      interests: ['量化分析', '重訓', '桌遊'],
      line_id: 'azhe_fin99',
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
      time_slots: ['TUE_5', 'TUE_6'],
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
      course_id: 'c_conflict',
      semester: '115-1',
      course_code: '302011001',
      course_name: '財務管理（測試衝堂用）',
      professor: '王教授',
      time_slots: ['TUE_6'],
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
};

export function loadDB() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DB));
      return structuredClone(INITIAL_DB);
    }
    return JSON.parse(raw);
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

export function maskSensitiveText(text) {
  let result = text;
  for (const word of SENSITIVE_KEYWORDS) {
    result = result.replaceAll(word, '***');
  }
  return result;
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
    course_name: course_name.trim(),
    professor: professor.trim(),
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
  return { ok: true, post };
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

// 實名同課卡片互讚配對 (source_type = 'card_like')
export function likeClassmateCard(senderId, receiverId) {
  const db = loadDB();
  if (senderId === receiverId) return { ok: false, error: '無法對自己按讚' };

  // 檢查對方是否已先對我按讚（若已存在對方發出的 pending 請求，直接升級為 matched！）
  const reversePending = db.matchesInvites.find(
    (m) => m.sender_id === receiverId && m.receiver_id === senderId && m.status === 'pending'
  );
  if (reversePending) {
    reversePending.status = 'matched';
    reversePending.is_muted = false;
    saveDB(db);
    return {
      ok: true,
      matched: true,
      message: '雙方互讚配對成功！已即時解鎖彼此的 LINE ID 與 IG 帳號。',
    };
  }

  const alreadyExists = db.matchesInvites.some(
    (m) =>
      (m.sender_id === senderId && m.receiver_id === receiverId) ||
      (m.sender_id === receiverId && m.receiver_id === senderId)
  );
  if (alreadyExists) {
    return { ok: false, error: '你已對該同學送出過按讚或已解鎖聯絡方式。' };
  }

  const isMuted = db.muteList.some(
    (m) => m.owner_id === receiverId && m.target_id === senderId && m.is_muted
  );

  db.matchesInvites.push({
    match_id: `m_${Date.now()}`,
    sender_id: senderId,
    receiver_id: receiverId,
    source_type: 'card_like',
    status: 'pending',
    is_muted: isMuted,
    display_label: '同課實名卡片互讚',
    created_at: '剛剛',
  });
  saveDB(db);

  return {
    ok: true,
    matched: false,
    message: '已送出按讚！當對方也對你按讚時，將立即解鎖彼此的 LINE / IG。',
  };
}

export function sendDoubleBlindInvite(senderId, targetTokenId) {
  const db = loadDB();
  const token = db.threadTokens.find((t) => t.token_id === targetTokenId);
  if (!token) return { ok: false, error: '找不到該匿名發言者' };
  if (token.user_id === senderId) return { ok: false, error: '無法對自己發送雙盲邀請' };

  const sentCount = db.matchesInvites.filter(
    (m) => m.sender_id === senderId && m.source_type === 'double_blind'
  ).length;
  if (sentCount >= 3) {
    return { ok: false, error: '本週雙盲交友邀請配額（3次）已用盡！' };
  }

  const alreadyExists = db.matchesInvites.some(
    (m) =>
      (m.sender_id === senderId && m.receiver_id === token.user_id) ||
      (m.sender_id === token.user_id && m.receiver_id === senderId)
  );
  if (alreadyExists) {
    return { ok: false, error: '你已對該同學送出過邀請或已成功解鎖聯絡方式。' };
  }

  const isMuted = db.muteList.some(
    (m) => m.owner_id === token.user_id && m.target_id === senderId && m.is_muted
  );

  db.matchesInvites.push({
    match_id: `m_${Date.now()}`,
    sender_id: senderId,
    receiver_id: token.user_id,
    source_type: 'double_blind',
    status: 'pending',
    is_muted: isMuted,
    display_label: token.display_uuid,
    created_at: '剛剛',
  });
  saveDB(db);

  return {
    ok: true,
    message: '雙盲邀請已送出！若對方同意公開，將同步解鎖彼此的 LINE / IG 聯絡資訊。',
  };
}

export function respondInvite(matchId, accept) {
  const db = loadDB();
  const match = db.matchesInvites.find((m) => m.match_id === matchId);
  if (!match) return;
  match.status = accept ? 'matched' : 'declined';
  match.is_muted = false;
  saveDB(db);
}

export function muteUser(ownerId, targetId, memo = '') {
  const db = loadDB();
  const exists = db.muteList.find(
    (m) => m.owner_id === ownerId && m.target_id === targetId
  );
  if (exists) {
    exists.is_muted = true;
    exists.private_memo = memo || exists.private_memo;
  } else {
    db.muteList.push({
      owner_id: ownerId,
      target_id: targetId,
      is_muted: true,
      private_memo: memo || '已開啟靜音折疊（關閉通知並收入折疊夾）',
    });
  }
  saveDB(db);
}

export function unmuteUser(ownerId, targetId) {
  const db = loadDB();
  db.muteList = db.muteList.filter(
    (m) => !(m.owner_id === ownerId && m.target_id === targetId)
  );
  saveDB(db);
}
