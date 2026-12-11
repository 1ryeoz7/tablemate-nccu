# TableMate 課伴 — 系統開發階段性進度報告 (Stage Progress Report)

* **專案名稱**：TableMate 課伴（校園學生交友配對暨課程交流平台）
* **團隊成員**：廖若羽（`1ryeoz7`）、陳以珊（`chenyishan`）
* **更新日期**：2026-12-10
* **目前整合分支**：`dev`（功能開發分支：`feature/chenyishan-chat`）
* **本階段目標**：完成系統規格收斂（MVP 定案版）、書面報告與設計圖表定稿，並完成軌道二（雙盲聯絡解鎖與靜音折疊）之資料庫 Schema 與前端互動原型驗證。

---

## 一、 本階段核心架構收斂決策（MVP 定案版）

為聚焦解決大學生「課業求助」與「安全破冰」痛點，並考量台灣大學生破冰後普遍習慣轉移至 LINE 或 Instagram 聯繫，本階段針對系統規格進行以下關鍵精簡，並已同步更新至書面報告、系統設計圖表（ERD / DFD / Activity Diagrams）與程式碼：

1. **移除站內一對一即時聊天室（WebSocket）**：改採「雙盲同意／互讚後解鎖外部聯絡方式（LINE ID / IG 帳號，支援一鍵複製）」，大幅降低伺服器併發負載與開發工時。
2. **以「靜音折疊（Silent Mute）」取代「單向影子封鎖」**：關閉指定對象的推播通知與已讀回執，並將其邀請收入折疊資料夾，兼顧防騷擾與避免同校實體課堂見面尷尬。
3. **保留核心防灌水與匿名機制**：維持「時段衝堂互斥擋修（複合唯一鍵）」、三層式自動化內容審核（事前敏感字遮蔽、淨噓 $\ge 5$ 或檢舉 $\ge 3$ 自動折疊）及單串動態 UUID 匿名討論。

---

## 二、 兩人詳細分工與目前進度總覽

### 1. 廖若羽（`1ryeoz7`）— 軌道一與系統骨架 Owner（認證 / 課表 / 匿名討論串）
* **主要責任範圍**：
  * **前端**：`App.jsx`、`AuthContext`、`LoginPage.jsx`、`CoursePage.jsx`、`ThreadPage.jsx`（本機 Demo 與後續 Supabase 串接）。
  * **後端**：`users`、`courses`、`user_courses`、`posts`、`thread_tokens`、`reports`、`sensitive_keywords` 之 Schema 與 RLS 權限；衝堂檢查 RPC（`enroll_course_safe`）；匿名隔離 View；推噓檢舉自動折疊 RPC（`report_post_safe`）。
* **已完成項目**：
  * 完成專案基礎架構建置（React + Vite + Tailwind CSS）與本地同步引擎（`demoStore`）。
  * 完成政大信箱登入驗證（`LoginPage`）、課表搜尋／隨需建課與時段衝堂擋修（`CoursePage`）及單串動態 UUID 匿名討論串（`ThreadPage`）互動原型。
  * 完成第一版資料庫 Schema 骨架與核心防禦 RPC。
* **下一階段待辦（對齊定案規格）**：
  * 配合最新定案規格微調 `ThreadPage.jsx` 內的雙盲邀請提示文案。
  * 補齊同課實名卡片的「互相按讚（`card_like`）」觸發入口，串接軌道二的聯絡方式解鎖狀態。
  * 協助進行真實 Supabase 認證串接與基礎資安檢查（確認 F12 無法外洩 `user_id`）。

### 2. 陳以珊（`chenyishan`）— 軌道二與社交邊界安全 Owner（雙盲解鎖 / 靜音折疊 / 文件整合）
* **主要責任範圍**：
  * **前端**：`ChatPage.jsx`（雙盲配對與聯絡解鎖中心）、`App.jsx` 導覽與通知徽章同步、雙盲邀請審核與靜音折疊夾、實名與 LINE / IG 一鍵複製卡片、私有社交備忘錄。
  * **後端**：`users`（`line_id`、`ig_account` 欄位）、`matches_invites`（`is_muted` 標記）、`mute_list` 之 Schema 與 RLS 權限；雙盲配額（每週 3 次）與靜音折疊引擎 RPC（`send_double_blind_invite`）。
  * **系統分析與展示**：書面報告、ERD / DFD / UML 泳道活動圖定稿、雙帳號 E2E 邊界測試與 3.5 分鐘期末 Prototype 展示腳本。
* **已完成項目（已於 `feature/chenyishan-chat` 完成並通過本地測試）**：
  * **系統分析與設計定稿**：完成書面報告第 1～6 章修訂、7 實體 ERD、Level 1 DFD（上下兩篇精簡為 `D1`～`D8`）及 2 張 UML 泳道活動圖。
  * **資料庫 Schema 重構（`supabase/schema.sql`）**：移除 `messages` 與 `block_list`，新增 `users` 聯絡欄位與 `mute_list` 靜音折疊表，並更新 `send_double_blind_invite` 原子性 RPC 邏輯。
  * **前端互動介面改版（`ChatPage.jsx`、`App.jsx`、`demoStore.js`）**：實作雙盲邀請審核、靜音折疊資料夾、雙方同意後解鎖 LINE ID / IG 帳號（含一鍵複製）與私有社交備忘錄，並完成雙帳號視角切換驗證。
* **下一階段待辦**：
  * 將 `feature/chenyishan-chat` 分支提交 Pull Request 合併至 `dev`，並與廖若羽同步共用檔案（`schema.sql`、`App.jsx`、`demoStore.js`）的欄位變更。
  * 執行兩帳號 E2E 邊界測試，並產出期末 3.5 分鐘實機展示腳本與預錄備案。

---

## 三、 接下來協作與驗收節點（至期末發表前）

| 階段目標 | 負責人員 | 具體執行內容與驗收標準 |
| :--- | :--- | :--- |
| **1. 分支整合與共用檔同步** | 陳以珊、廖若羽 | 將 `feature/chenyishan-chat` PR 合併至 `dev`，確認兩邊介面無衝突且全數對齊最新 MVP 規格。 |
| **2. 補齊互讚卡片與 Supabase 部署** | 廖若羽、陳以珊 | 執行新版 `schema.sql`，完成 `@nccu.edu.tw` 真實信箱登入、RLS 權限隔離與同課卡片互讚解鎖。 |
| **3. 雙帳號 E2E 與邊界測試** | 陳以珊 主導 | 驗證衝堂擋修、每週 3 次配額上限、靜音折疊不發通知、雙盲同意後解鎖 LINE/IG 皆正常運作。 |
| **4. 10–15 人 UAT 與期末簡報** | 全體組員 | 收集政大學生實機試用回饋，完成 15 分鐘期末簡報（含開頭 3.5 分鐘雙帳號實機／預錄展示）。 |
