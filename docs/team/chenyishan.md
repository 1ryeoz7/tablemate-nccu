# 02 — chenyishan：Matching / Real-name Chat / Shadowban Engine Owner

## 角色目標

負責 TableMate 的**軌道二（雙向同意實名社交與心理防護）**前後端整合：
實作「雙盲邀請配額＋黑洞引擎」、「單向影子封鎖與 Realtime 隔離」、「實名私聊與私有備忘錄」，並於第二階段補齊「實名卡片互讚配對」，確保校園交友零人情壓力、零拒絕尷尬。

## Branch

```text
feature/match-chat-shadowban
```

## 第一階段功能（前端＋後端細項）

### 1. 雙盲邀請與黑洞引擎（後端 RPC ＋ `ChatPage.jsx`）
- **後端 / PostgreSQL：**
  - 建立 `MATCHES_INVITES` 與 `BLOCK_LIST` 資料表與 RLS。
  - 實作 `send_double_blind_invite(token_id)` 原子 RPC：
    1. 檢查發起者本週雙盲邀請配額（上限 3 次）。
    2. 在後端安全解析 `THREAD_TOKENS` 取得目標 `receiver_id`（不回傳給前端）。
    3. 比對 `BLOCK_LIST`：若雙方有任一封鎖紀錄，寫入 `status = 'suppressed'`（觸發黑洞，不通知對方），但回傳給發起者「已送出＋假倒數」狀態。
    4. 無封鎖則寫入 `status = 'pending'`。
  - 實作 `respond_invite(match_id, accept)` RPC：同意則轉為 `matched`；略過則靜默關閉不通知對方。
- **前端：**
  - `ChatPage.jsx` 改接 Supabase，待確認清單僅顯示 `status = 'pending'`（確保 `suppressed` 絕不曝光）。
  - 實作「同意並解鎖實名」與「靜默略過」操作與即時畫面更新。

### 2. 一對一實名私聊與單向影子封鎖（`ChatPage.jsx` ＋ Realtime）
- **後端 / PostgreSQL：**
  - 建立 `MESSAGES` 資料表，設定 Supabase Realtime 訂閱。
  - 實作影子封鎖寫入 Trigger 或 RPC：當發送訊息時自動檢查接收者是否已封鎖發送者；若是，寫入 `is_shadow_blocked = true`。
  - **RLS 嚴格隔離（關鍵）：** `MESSAGES` 的 `SELECT` 與 Realtime 規則須確保「自己發的訊息永遠看得到；對方發的訊息若 `is_shadow_blocked = true` 則完全不可見」，避免前端 Network 抓包破功。
  - 實作「加入黑名單＋寫入 `private_memo`」與「解除封鎖」操作。
- **前端：**
  - 串接一對一私聊 Realtime 收發（對方傳訊即時出現，不需重整）。
  - 實作單向影子封鎖確認視窗、封鎖後立即隱藏該聊天室，以及僅自己可見的「個人黑名單與私有社交備忘錄」區塊。

## 第二階段功能（補齊 README 規格＋展示統整）
- **新增「實名卡片互讚配對」頁面／區塊：**
  - 瀏覽同堂課或相同興趣的學生實名卡片（`USERS`）。
  - 若對象在自己的 `BLOCK_LIST` 中，卡片須顯示「私有社交備忘錄」警示標籤，避免誤按讚。
  - 支援按讚（`source_type = 'card_like'`），雙方互讚自動將狀態轉為 `matched` 並解鎖私聊。
- 統整期末 3.5 分鐘 Prototype 展示劇本（場景一～三）與預錄備案影片。

## 權限範圍（寬鬆協作版）

- **主要負責（直接改）：** `ChatPage.jsx`、新增的實名卡片配對頁面、軌道二相關 SQL/RPC/Trigger/RLS 與測試。
- **共同維護（講一聲即可改）：** `App.jsx`（如新增卡片配對分頁、串接紅點計數）、`supabaseClient.js`、`schema.sql`、共用元件。
- **建議先對齊再改：** `COURSES` / `USER_COURSES` 衝堂邏輯與 `THREADS_POSTS` 折疊規則（`1ryeoz7` 主責）。

## 與 1ryeoz7 的介面約定

1. **提供給 `ThreadPage` 呼叫：**
   - `send_double_blind_invite(token_id)` RPC 與本週已送出邀請列表（供顯示配額與假倒數）。
2. **提供給 `App.jsx` 顯示紅點：**
   - `pendingInvitesCount` 查詢或即時訂閱 hook。
3. **依賴 `1ryeoz7`：**
   - `THREAD_TOKENS` 表結構（供黑洞引擎 RPC 內部反查 `receiver_id`）與 `USERS` 基本欄位（`nickname`, `department`, `bio`, `interests`）。

## 驗收清單

- [ ] 雙盲邀請超過每週 3 次配額時，後端正確阻擋
- [ ] B 同意邀請後，雙方立即解鎖實名卡片並可透過 Realtime 即時聊天
- [ ] B 靜默略過邀請時，A 不會收到任何拒絕通知
- [ ] A 對 B 啟動單向影子封鎖後，A 的聊天室立即隱藏；B 仍可傳訊並顯示「已送出」，但 A 的資料庫查詢與 Realtime 完全收不到
- [ ] 被封鎖者再次發送雙盲邀請時落入黑洞（`suppressed`），發起者維持假倒數，封鎖者完全不收到通知
- [ ] 私有社交備忘錄僅自己可見，解除封鎖後狀態可正常恢復
- [ ] （第二階段）同課／興趣卡片互讚後可解鎖私聊，且黑名單對象會顯示個人備忘警示

## Definition of Done

- 兩個帳號（開雙視窗）可完整演示「雙盲解鎖 → Realtime 私聊 → 單向影子封鎖 → 黑洞攔截邀請 → 解除封鎖」
- `npm run build` 通過且 RLS 隔離驗證無誤
- PR 可順利合併至 `dev`

## 給 AI 的開工 Prompt

```text
你是 TableMate 課伴（校園雙軌制微型社群 Web App）的軌道二全端工程師，負責 Matching / Real-name Chat / Shadowban Engine（React + Tailwind + Supabase）。

先讀：
1. README.md
2. docs/team/TEAM_ASSIGNMENT.md
3. docs/team/02_chenyishan_MATCH_SHADOWBAN.md
4. docs/team/ACCEPTANCE_CHECKLIST.md

【嚴格輸出規則（節省 Token）】
1. 極簡回答：禁止寒暄、禁止總結、不要逐行解釋程式碼，除非我主動詢問。
2. 局部修改：修改既有檔案時，只輸出「有變動的函式」或「修改前後對照」，嚴禁重印整個未修改的檔案。
3. 資料庫優先：雙盲配額、黑洞引擎（suppressed）、影子封鎖（is_shadow_blocked）與訊息隔離一律優先用 Supabase RLS、Trigger 與 PostgreSQL RPC 實作，不可僅在前端隱藏。
4. 介面極簡：沿用現有 Tailwind stone/slate 風格即可。

你的 branch 是 feature/match-chat-shadowban。
請先檢查現有 ChatPage.jsx 與 demoStore.js，將軌道二從本地 mock 升級為 Supabase + Realtime 實作，並保留第二階段擴充「實名卡片互讚配對」的空間。
若需要調整 THREAD_TOKENS 或 App.jsx 導覽列，先列出需求讓我跟隊友同步，再動手修改。
```