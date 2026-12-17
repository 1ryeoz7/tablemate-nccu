import assert from 'node:assert/strict';

const memoryStore = new Map();
globalThis.localStorage = {
  getItem: (k) => (memoryStore.has(k) ? memoryStore.get(k) : null),
  setItem: (k, v) => memoryStore.set(k, String(v)),
  removeItem: (k) => memoryStore.delete(k),
  clear: () => memoryStore.clear(),
};
globalThis.Event = class Event {
  constructor(type) {
    this.type = type;
  }
};
globalThis.window = {
  dispatchEvent: () => {},
};

const store = await import('../src/lib/demoStore.js');
const safety = await import('../src/lib/safetyService.js');

let passed = 0;
function test(name, fn) {
  store.resetDemoDB();
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test('1. 衝堂互斥：加入重疊時段課程（TUE_8）應阻擋', () => {
  const res = store.enrollCourse('u_a', 'c_conflict');
  assert.equal(res.ok, false);
  assert.match(res.error, /衝堂/);
});

test('2. 正常加課：加入不衝堂課程（資料結構、晚間課）應成功', () => {
  assert.equal(store.enrollCourse('u_a', 'c_ds').ok, true);
  assert.equal(store.enrollCourse('u_a', 'c_night').ok, true);
});

test('3. 敏感字過濾：標題與內文敏感字皆自動遮蔽為 *** 且回傳 filtered=true', () => {
  const res = store.createAnonymousPost('u_a', 'c_sad', '這垃圾考題', '寫到像白痴一樣');
  assert.equal(res.ok, true);
  assert.equal(res.filtered, true);
  assert.equal(res.post.title.includes('垃圾'), false);
  assert.equal(res.post.content.includes('白痴'), false);
});

test('4. 軟性折疊（檢舉 3 次）：自動折疊但保留原內容', () => {
  store.reactToPost('p_1', 'report');
  store.reactToPost('p_1', 'report');
  store.reactToPost('p_1', 'report');
  const post = store.loadDB().posts.find((p) => p.post_id === 'p_1');
  assert.equal(post.is_folded, true);
  assert.ok(post.content.length > 0);
});

test('5. 軟性折疊（淨噓 >= 5）：連續按噓達閾值觸發折疊', () => {
  for (let i = 0; i < 8; i += 1) {
    store.reactToPost('p_2', 'downvote');
  }
  const post = store.loadDB().posts.find((p) => p.post_id === 'p_2');
  assert.equal(post.is_folded, true);
});

test('6. 移除雙盲配額上限：連續發送邀請不受 3 次限制', () => {
  assert.equal(store.sendDoubleBlindInvite('u_a', 'tk_1').ok, true);
  assert.equal(store.sendDoubleBlindInvite('u_a', 'tk_2').ok, true);
});

test('7. 靜音折疊隔離：被靜音者發送邀請標記 is_muted=true', () => {
  store.muteUser('u_b', 'u_a', '分組聯絡不回');
  const res = store.sendDoubleBlindInvite('u_a', 'tk_1');
  assert.equal(res.ok, true);
  const inv = store.loadDB().matchesInvites[0];
  assert.equal(inv.status, 'pending');
  assert.equal(inv.is_muted, true);
});

test('8. 頭貼與個人資料更新：可修改 LINE、IG、頭貼、標籤並過濾自介敏感字', () => {
  const res = store.updateUserProfile('u_a', {
    nickname: '若羽更新',
    line_id: 'new_line_88',
    ig_account: '@new_ig',
    bio: '討厭垃圾組員但喜歡排球',
    interests: ['排球', '系統分析'],
    avatar_url: 'data:image/jpeg;base64,TEST',
  });
  assert.equal(res.ok, true);
  const u = store.loadDB().users.find((x) => x.user_id === 'u_a');
  assert.equal(u.line_id, 'new_line_88');
  assert.equal(u.ig_account, '@new_ig');
  assert.equal(u.avatar_url, 'data:image/jpeg;base64,TEST');
  assert.equal(u.bio.includes('垃圾'), false);
});

test('9. 同意邀請解鎖：respondInvite(true) 後狀態轉為 matched 且解除 is_muted', () => {
  store.sendDoubleBlindInvite('u_a', 'tk_1');
  const inv = store.loadDB().matchesInvites[0];
  store.respondInvite(inv.match_id, true);
  const updated = store.loadDB().matchesInvites.find((m) => m.match_id === inv.match_id);
  assert.equal(updated.status, 'matched');
  assert.equal(updated.is_muted, false);
});

test('10. 危機關鍵詞分類檢測：精準識別 SELF_HARM / ABUSE / BULLYING 並忽略一般對話', () => {
  assert.equal(safety.detectCrisisAlert('期中專案好累但明天一起加油'), null);
  assert.equal(safety.detectCrisisAlert('最近活著好累想消失')?.category, 'SELF_HARM');
  assert.equal(safety.detectCrisisAlert('在外面被威脅不敢回家')?.category, 'ABUSE');
  assert.equal(safety.detectCrisisAlert('分組一直被排擠孤立我')?.category, 'BULLYING');
});

test('11. 危機關鍵詞優先序：同時命中多類時優先回傳最高風險分類（SELF_HARM > ABUSE > BULLYING）', () => {
  const res = safety.detectCrisisAlert('在組內被排擠到活不下去');
  assert.equal(res?.category, 'SELF_HARM');
});

test('12. 留言跨頁持久化：匿名留言使用同串代號並遮蔽敏感詞', () => {
  const res = store.createAnonymousComment('u_a', 'p_1', '這垃圾考題好難');
  assert.equal(res.ok, true);
  assert.equal(res.filtered, true);
  assert.equal(res.comment.content.includes('垃圾'), false);

  const comments = store.getPostComments('u_a', 'p_1');
  assert.equal(comments.length, 1);
  assert.equal(comments[0].isMine, true);
  assert.equal(comments[0].token_id, res.comment.token_id);
  assert.equal(store.loadDB().postComments[0].comment_id, res.comment.comment_id);
});

test('13. 留言檢舉達標後自動折疊', () => {
  const { comment } = store.createAnonymousComment('u_a', 'p_1', '有問題想請教');
  store.reactToComment(comment.comment_id, 'report');
  store.reactToComment(comment.comment_id, 'report');
  store.reactToComment(comment.comment_id, 'report');

  const saved = store.getPostComments('u_a', 'p_1')[0];
  assert.equal(saved.report_count, 3);
  assert.equal(saved.is_folded, true);
});

test('14. 聊天訊息持久化：只有配對成員可傳送並套用敏感字遮蔽', () => {
  store.sendDoubleBlindInvite('u_a', 'tk_1');
  const match = store.loadDB().matchesInvites[0];
  store.respondInvite(match.match_id, true);

  const sent = store.sendMatchMessage(match.match_id, 'u_a', '垃圾訊息');
  assert.equal(sent.ok, true);
  assert.equal(sent.message.content.includes('垃圾'), false);
  assert.equal(store.getMatchMessages(match.match_id).length, 1);
  assert.equal(store.sendMatchMessage(match.match_id, 'u_c', '不應傳送').ok, false);
});

test('15. Demo 靜音欄位與資料庫命名一致，解除後資料持久化更新', () => {
  store.muteUser('u_a', 'u_b', '避免打擾');
  let mute = store.loadDB().muteList[0];
  assert.equal(mute.muter_id, 'u_a');
  assert.equal(mute.muted_id, 'u_b');
  assert.equal('owner_id' in mute, false);

  store.unmuteUser('u_a', 'u_b');
  assert.equal(store.loadDB().muteList.length, 0);
});

test('16. 跨課配對狀態同步，聯絡方式只在 matched 時回傳', () => {
  store.enrollCourse('u_a', 'c_ds');
  store.enrollCourse('u_b', 'c_ds');
  store.enrollCourse('u_c', 'c_ds');
  const pending = store.sendCardLike('u_a', 'u_b');
  assert.equal(pending.status, 'pending');

  let classmates = store.getSameCourseClassmates('u_a', 'c_ds');
  let peer = classmates.find((classmate) => classmate.user_id === 'u_b');
  assert.equal(peer.match_status, 'pending');
  assert.equal(peer.i_liked, true);
  assert.equal(peer.match_id, pending.match_id);
  assert.equal(peer.line_id, '');

  const matched = store.sendCardLike('u_b', 'u_a');
  assert.equal(matched.status, 'matched');
  assert.equal(matched.match_id, pending.match_id);
  classmates = store.getSameCourseClassmates('u_a', 'c_ds');
  peer = classmates.find((classmate) => classmate.user_id === 'u_b');
  assert.equal(peer.match_status, 'matched');
  assert.equal(peer.is_matched, true);
  assert.equal(peer.i_liked, false);
  assert.equal(peer.match_id, pending.match_id);
  assert.equal(peer.line_id, 'yishan_0402');
  assert.equal(classmates.find((classmate) => classmate.user_id === 'u_c').line_id, '');
});

test('17. 隨需建課後立即寫入課表並回傳相同 course_id', () => {
  const res = store.createAndEnrollCourse('u_a', {
    course_code: 'TEST-1151',
    course_name: '驗收用課程',
    professor: '測試教師',
    time_slots: ['THU_6'],
  });
  assert.equal(res.ok, true);
  assert.equal(res.course.course_id, store.loadDB().courses.find(
    (course) => course.course_code === 'TEST-1151'
  ).course_id);
  assert.ok(store.loadDB().userCourses.some(
    (entry) => entry.user_id === 'u_a' && entry.course_id === res.course.course_id
  ));
});

test('18. 留言淨噓達標（>= 5）後自動折疊', () => {
  const { comment } = store.createAnonymousComment('u_a', 'p_1', '測試淨噓折疊留言');
  for (let i = 0; i < 5; i += 1) {
    store.reactToComment(comment.comment_id, 'downvote');
  }
  const saved = store.getPostComments('u_a', 'p_1').find((c) => c.comment_id === comment.comment_id);
  assert.equal(saved.downvotes, 5);
  assert.equal(saved.is_folded, true);
});

test('19. 加入新課程後，既有配對聊天室訊息應完整保留不遺失', () => {
  store.sendDoubleBlindInvite('u_a', 'tk_1');
  const match = store.loadDB().matchesInvites[0];
  store.respondInvite(match.match_id, true);
  const sent = store.sendMatchMessage(match.match_id, 'u_a', '嗨，期中一起複習嗎？');
  assert.equal(sent.ok, true);

  assert.equal(store.enrollCourse('u_a', 'c_ds').ok, true);
  const messages = store.getMatchMessages(match.match_id);
  assert.equal(messages.length, 1);
  assert.equal(messages[0].content, '嗨，期中一起複習嗎？');
});

test('20. 單方卡片按讚時，接收方不誤顯示為已申請且未解鎖聯絡方式', () => {
  store.enrollCourse('u_a', 'c_ds');
  store.enrollCourse('u_b', 'c_ds');
  const pending = store.sendCardLike('u_a', 'u_b');
  assert.equal(pending.status, 'pending');

  const classmatesForB = store.getSameCourseClassmates('u_b', 'c_ds');
  const peerA = classmatesForB.find((c) => c.user_id === 'u_a');
  assert.equal(peerA.match_status, 'pending');
  assert.equal(peerA.i_liked, false);
  assert.equal(peerA.line_id, '');
});

test('21. 針對討論串匿名留言者發起雙盲認識邀請', () => {
  const commentRes = store.createAnonymousComment('u_b', 'p_1', '我這邊有整理筆記');
  assert.equal(commentRes.ok, true);
  assert.ok(commentRes.comment.token_id);

  const inviteRes = store.sendDoubleBlindInvite('u_a', commentRes.comment.token_id);
  assert.equal(inviteRes.ok, true);
  const inv = store.loadDB().matchesInvites.find((m) => m.status === 'pending');
  assert.ok(inv);
});

console.log(`\n全部 ${passed} 項 TableMate 業務邏輯與安全檢測測試皆通過！`);