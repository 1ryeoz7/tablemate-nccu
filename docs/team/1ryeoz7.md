# 01 — 1ryeoz7：Auth / Course / Anonymous Thread Owner

## 角色目標

負責 TableMate 的系統進入點與**軌道一（課業互助）**前後端整合：
確保 100% 政大信箱登入、建立「防衝堂＋防抖搜尋」的隨需課表，並打造在資料庫層級嚴格防肉搜（單串動態 UUID）且具備「先折疊、不刪除」社群自治防護網的匿名課程討論串。

## Branch

```text
feature/auth-course-thread
```

## 第一階段功能（前端＋後端細項）

### 1. 系統骨架與校園認證（`App.jsx` / `AuthContext.jsx` / `LoginPage.jsx`）
- **後端 / Supabase Auth：**
  - 建立 `USERS` 資料表與基本 RLS（僅允許讀取公開實名卡資訊，保護個資）。
  - 設定政大信箱網域白名單（`@nccu.edu.tw`、`@g.nccu.edu.tw`）之 OTP 登入（或限網域 Google OAuth）。
- **前端：**
  - 建立 `supabaseClient.js` 與 `AuthContext.jsx`，取代原本 `App.jsx` 的本地狀態登入。
  - 保留／整理課堂發表用的「Demo 快捷登入或重置機制」（可視需要透過環境變數切換）。
  - 維護頂部導覽列與分頁切換（保留擴充「實名配對」分頁的彈性）。

### 2. 隨需課表與衝堂防呆（`CoursePage.jsx`）
- **後端 / PostgreSQL：**
  - 建立 `COURSES`（含 `semester + course_code + time_slots` 複合唯一鍵）與 `USER_COURSES` 資料表與 RLS。
  - 實作「加課／隨需建課＋時段交集衝堂檢查」RPC（強制檢查 `["TUE_5", "TUE_6"]` 等標準化時段陣列是否與已修課程重疊）。
- **前端：**
  - 將 `CoursePage.jsx` 從 `demoStore` 改接 Supabase 查詢與 RPC。
  - 維持 300ms Debounce 防抖搜尋與重複字推薦提示。
  - 完善 Loading / Empty / Error 狀態與衝堂阻擋的明確回饋。

### 3. 匿名課程討論串與軟性折疊（`ThreadPage.jsx`）
- **後端 / PostgreSQL：**
  - 建立 `THREADS_POSTS`、`THREAD_TOKENS`、`REPORTS_KEYWORDS` 資料表。
  - **防肉搜隔離（關鍵）：** `THREAD_TOKENS.user_id` 設為嚴格 RLS 不可由前端直接 SELECT；建立 PostgreSQL `VIEW` 或 `RPC`，僅回傳 `post_id`、`display_uuid`、`is_mine` 與留言內容。
  - 實作「匿名發文 RPC」：同串配發獨立隨機 `display_uuid` 並於後端或前後端同步執行敏感字遮蔽。
  - 實作「推／噓／檢舉原子 RPC」：防重複灌票，並於 `downvotes - upvotes >= 5` 或 `report_count >= 3` 時自動將 `is_folded` 設為 `true`（保留原始資料不刪除）。
- **前端：**
  - 將 `ThreadPage.jsx` 改接上述 View/RPC，移除原本前端直接讀 `db.threadTokens` 比對 `user_id` 的寫法。
  - 串接 `chenyishan` 提供的「發送雙盲邀請 RPC」與「查詢本週剩餘配額（上限 3 次）」。

## 第二階段功能
- 擴充政大 115-1 真實熱門課表 Seed Data，方便試辦與課堂 Demo。
- 強化空狀態、斷線重試與行動版（Mobile Web）版面微調。
- 驗證瀏覽器 F12 Network 封包完全不含匿名發文者的 `user_id`。

## 權限範圍（寬鬆協作版）

- **主要負責（直接改）：** `App.jsx`、`AuthContext.jsx`、`LoginPage.jsx`、`CoursePage.jsx`、`ThreadPage.jsx`、軌道一相關 SQL/RPC/RLS 與測試。
- **共同維護（講一聲即可改）：** `supabaseClient.js`、`schema.sql`、`index.css`、共用元件。
- **建議先對齊再改：** `MATCHES_INVITES` / `MESSAGES` / `BLOCK_LIST` 的欄位語意與影子封鎖核心 Trigger/RLS（`chenyishan` 主責）。

## 與 chenyishan 的介面約定

1. **雙盲邀請入口（`ThreadPage` → 軌道二 RPC）：**
   - 傳入：`token_id`（不傳真實 `user_id`）
   - 回傳：`{ ok, message, remaining_quota }`（即使觸發黑洞也回傳成功與假倒數狀態，不洩漏封鎖）
2. **導覽列通知紅點（`App.jsx` ← 軌道二資料）：**
   - 約定取得 `pendingInvitesCount` 的查詢函式或 hook（僅計 `status = 'pending'`，排除 `suppressed`）。

## 驗收清單

- [ ] 非 `@nccu.edu.tw` / `@g.nccu.edu.tw` 信箱無法註冊登入
- [ ] 搜尋課程具備 300ms 防抖，隨需建課強制使用固定時段按鈕
- [ ] 加入與現有課表時段重疊的課程時，後端 RPC 精準阻擋並回傳錯誤
- [ ] 同使用者在不同討論串取得不同 `display_uuid`，且 F12 Network 查不到任何匿名作者的 `user_id`
- [ ] 敏感字自動遮蔽；淨噓達 5 次或檢舉達 3 次自動折疊，點擊可展開且資料庫原資料保留
- [ ] 點擊「雙盲交個朋友」可正確呼叫配對 RPC 並扣除本週配額

## Definition of Done

- 兩個測試帳號可從真實 Supabase 完成「登入 → 防衝堂加課 → 匿名發文與折疊 → 發出雙盲邀請」
- `npm run build` 通過且無 console 嚴重錯誤
- PR 可順利合併至 `dev`

## 給 AI 的開工 Prompt

```text
你是 TableMate 課伴（校園雙軌制微型社群 Web App）的軌道一全端工程師，負責 Auth / Course / Anonymous Thread（React + Tailwind + Supabase）。

先讀：
1. README.md
2. docs/team/TEAM_ASSIGNMENT.md
3. docs/team/01_1ryeoz7_COURSE_THREAD.md
4. docs/team/ACCEPTANCE_CHECKLIST.md

【嚴格輸出規則（節省 Token）】
1. 極簡回答：禁止寒暄、禁止總結、不要逐行解釋程式碼，除非我主動詢問。
2. 局部修改：修改既有檔案時，只輸出「有變動的函式」或「修改前後對照」，嚴禁重印整個未修改的檔案。
3. 資料庫優先：匿名隔離（View/RPC）、衝堂檢查、推噓折疊計數一律優先用 Supabase RLS 與 PostgreSQL RPC 實作。
4. 介面極簡：沿用現有 Tailwind stone/slate 風格即可。

你的 branch 是 feature/auth-course-thread。
請先檢查現有 LoginPage.jsx、CoursePage.jsx、ThreadPage.jsx 與 demoStore.js，將軌道一從本地 mock 升級為 Supabase 實作。
若需要調整 MATCHES_INVITES 或 BLOCK_LIST 介面，先列出需求讓我跟隊友同步，再動手修改。
```