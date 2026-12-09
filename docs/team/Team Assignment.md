# TableMate 課伴 — 兩人分工與協作總表

這份文件給兩人快速對齊「前端＋後端各自主要負責範圍」與「階段目標」。
因為只有兩個人且討論頻繁，分工以**主要 Owner** 為準，不設嚴格高牆，跨區小修改只要先互相講一聲即可直接動手。

| 組員 | 主要責任（前＋後端） | 第一階段（Supabase 串接＋雙軌 MVP） | 第二階段（規格補齊＋測試＋期末 Demo） | 最終交付 |
|---|---|---|---|---|
| **1ryeoz7**<br>(廖若羽) | **軌道一與系統骨架 Owner**<br>認證 / 課表 / 匿名討論串 | **前端：** `App.jsx`、`AuthContext`、`LoginPage`、`CoursePage`、`ThreadPage`（去 `demoStore` 改接 Supabase）<br>**後端：** `USERS`、`COURSES`、`USER_COURSES`、`THREADS_POSTS`、`THREAD_TOKENS`、`REPORTS_KEYWORDS` 之 schema/RLS；衝堂檢查 RPC；匿名隔離 View/RPC；推噓檢舉自動折疊 RPC | 敏感字庫微調、搜尋防抖與錯誤狀態 polish、Demo 快速切換／重置機制整理、協助 UAT 與基礎資安檢查（防 `user_id` 外洩） | 穩定可登入、可防衝堂建課、可匿名發問與軟性折疊的軌道一系統 |
| **chenyishan**<br>(陳以珊) | **軌道二與社交安全引擎 Owner**<br>雙盲配對 / 實名私聊 / 影子封鎖 | **前端：** `ChatPage`（去 `demoStore` 改接 Supabase Realtime）、雙盲邀請審核、單向影子封鎖 Modal、私有社交備忘錄<br>**後端：** `MATCHES_INVITES`、`MESSAGES`、`BLOCK_LIST` 之 schema/RLS；雙盲配額＋黑洞引擎 RPC；影子封鎖 Trigger/RPC 與 Realtime 隔離 | **補齊 README 規格：**「同課／興趣實名卡片互讚配對」頁面與 API；撰寫兩帳號 E2E 與邊界測試；主導 3.5 分鐘期末 Prototype 展示腳本與預錄備案 | 完整「雙盲／互讚解鎖 → 實名私聊 → 單向影子封鎖與黑洞防禦」的軌道二系統 |

---

## 第一階段共同目標（先從本地 Demo 升級為真實 Supabase 雙人版）

兩個真實政大測試帳號（開兩個無痕視窗或兩支手機）可以完整跑通：

```text
政大信箱登入
→ 搜尋／隨需建課（驗證衝堂阻擋）
→ 進匿名討論串發文（F12 查不到 user_id）
→ 累積噓數／檢舉觸發軟性折疊
→ 發送雙盲邀請（驗證每週 3 次配額）
→ 對方同意解鎖實名並 Realtime 私聊
→ A 啟動單向影子封鎖（B 仍可傳訊顯示已送出，但 A 完全收不到訊息與後續邀請）
```

## 第二階段共同目標（補齊規格與發表交付）

第一階段穩定後再一起推進：
- 補齊「實名卡片互讚配對」（`source_type = 'card_like'`）
- 跑 OWASP ZAP 基礎弱點掃描與邊界測試
- 邀請 10–15 位政大學生實機 UAT 並記錄真實回饋
- 準備期末 15 分鐘簡報（開頭 3.5 分鐘 Prototype 實機／預錄展示）與 30 頁內提案書

---

## 兩人高頻協作規則（寬鬆版）

### 可以直接改，不用先問
- 自己主責頁面的 UI、元件拆分、Tailwind 樣式、local state、表單驗證
- 自己主責的測試檔與 mock/seed 資料
- 跨區的小型文案修正、CSS 排版微調、明顯的 typo 或小 bug（改完在群組／PR 提一句即可）

### 傳個訊息同步一聲再改（避免撞檔或 API 對不上）
- 共用檔案：`src/lib/supabaseClient.js`、`src/context/AuthContext.jsx`、`src/App.jsx`、`supabase/schema.sql`
- 跨模組呼叫的介面：例如 `ThreadPage` 呼叫 `sendDoubleBlindInvite` RPC、`App.jsx` 新增導覽分頁
- 資料表欄位名稱、status enum（`pending / matched / suppressed` 等）與 RPC 回傳格式

### Git 輕量流程
```text
各自在 feature branch 開發（或討論後直接同步 dev）
→ 本機 npm run build 通過 + 雙視窗自測
→ 開 PR 到 dev（對方快速看過介面沒撞即可 merge）
→ 準備展示前統一從 dev 合併到 main
```