# TableMate 課伴：校園雙軌制微型社群平台
> **專案性質：** 系統分析期末專案（10 週開發週期，政大校園試辦）  
> **文件用途：** 本文件為專案單一事實來源（Single Source of Truth），整合產品規格、商業分析、系統設計圖表、測試導入計畫，以及給 AI Coding Agent（如 Claude）的開發協作規範。

---

## 1. 產品介紹 (Product Overview)

### 1.1 核心痛點
大學生在校園生活中面臨兩大矛盾的社交與學習痛點：
1. **課業求助缺乏安全感：** 選修同一堂課的同學互不認識，遇到吸收不良或需要討論時，想發問卻不願公開真實身分，怕問出「笨問題」或產生社交壓力。
2. **校園交友缺乏界線與信任：** 傳統交友軟體充斥校外人士與詐騙風險；而在封閉的校園環境中，若想認識同課同學，一旦互動不合或想拒絕對方，傳統的「硬封鎖」極易引發真實生活中的尷尬與社交報復。

### 1.2 產品定位與雙軌模型
**TableMate 課伴**是一款專為在校大學生（初期以政治大學為主）打造的「**雙軌制微型社群平台**」：
* **軌道一：匿名課程討論串（低門檻求助）** — 以課程為單位，透過單串隨機代號讓學生安心發問與交流課業。
* **軌道二：雙向同意實名社交（高安全連結）** — 透過實名互讚或匿名區的「雙盲交友邀請」，在雙方皆同意的前提下才揭露真實名片並開啟私聊，並輔以無摩擦的「影子封鎖」防護網。

### 1.3 價值假設 (Value Hypothesis)
* **英文版：**  
  > If we provide **verified university students (starting with NCCU students) who want academic peer support and safe campus networking** with a mobile app that allows them to **join or create conflict-free course schedules on demand**, **discuss coursework anonymously in course-specific threads protected by soft auto-moderation**, and **transition to real-name chats via double-blind invitations with one-way shadowbanning**, they will use it because **it offers a 100% campus-verified, low-pressure space where they can freely get academic help from real classmates and build meaningful connections without the fear of scams, awkward rejections, or social retaliation**.
* **中文版：**  
  > 如果我們提供給渴望同堂課業互助、且重視互動界線的在校大學生一款行動 Web App，讓他們能透過衝堂互斥隨需建立課表、在單串動態匿名的課程討論區安心發問並享有自動折疊防護，以及透過雙盲邀請與單向影子封鎖自由掌控實名交友界線，他們將會使用它，因為它能打造一個 100% 校園認證、零人情壓力且高安全感的雙軌社群。

---

## 2. 專案範疇與功能總覽 (Scope & Features)

### 2.1 專案範疇 (Scope Statement)
* **In-Scope（專案範圍內）：**
  1. **校園身分認證模組：** 強制以政大校園信箱（`@nccu.edu.tw` / `@g.nccu.edu.tw`）驗證在學身分。
  2. **隨需建課與衝堂互斥模組：** 支援關鍵字智慧搜尋（含防抖與重複字推薦）、學生隨需建課，並以「學期＋課碼＋時段」強制阻擋衝堂加課。
  3. **匿名課程討論串與三層過濾：** 每篇討論串配發單串動態 UUID；內建敏感字遮蔽、推噓計數與檢舉自動折疊（Soft Moderation）。
  4. **雙軌配對與私密聊天室：** 支援實名卡片互讚配對，以及從匿名貼文發起具每週配額限制的「雙盲交友邀請」。
  5. **黑洞與影子封鎖防護網：** 單向影子封鎖（被封鎖者可傳訊但後端中斷推送）、匿名邀請石沉大海（維持假倒數）、私有黑名單備忘標籤、唯讀舉證期（Report Tombstone）。
  6. **後台營運管理（MVP 可由 Supabase 後台操作）：** 檢舉審核佇列、永久停權裁決、強制下架違規貼文。
* **Out-of-Scope（專案範圍外）：**
  * 不串接教務處官方選課系統 API（改以隨需共創＋衝堂物理限制取代）。
  * 不提供即時語音／視訊通話功能（以文字與基礎互動為主）。
  * 初期不上架 Apple App Store 與 Google Play，採響應式 Mobile Web App 營運。

---

## 3. 可行性、成本與效益分析

### 3.1 四大可行性分析 (Feasibility Analysis)
1. **技術可行性（高 — 以產品邏輯取代技術壁壘）：**
   * **免接校務 API：** 利用「同一時段只能加入一節課」的物理限制（衝堂互斥），自然防堵幽靈帳號亂加課。
   * **防禦查詢風暴：** 前端搜尋列導入防抖機制（Debounce），主動截斷無效連線，保護資料庫於開學季不被擊垮。
2. **營運可行性（中高 — 社群自治與零人工防護）：**
   * **計數自動折疊：** 不依賴昂貴 AI，以簡單計數規則（淨噓數達 5 次或檢舉達 3 次）自動折疊爭議留言，完成第一輪審核。
   * **先折疊不刪除：** 僅於畫面掩蔽而不直接刪資料，最終刪除權保留給人工，完美防堵「惡意揪團檢舉」錯殺正確解答。
3. **經濟可行性（極高 — 精準雲端投資與低風險）：**
   * **雲端資料庫四合一：** 採用付費 BaaS（如 Supabase Pro），單一月費一次解決「伺服器防休眠、Transaction 交易穩定（防止黑名單出錯底線）、自動 7 日快照備份、流量監控」。
   * **專屬網域必要性：** 推廣期需於 Dcard、各系社群張貼網址，購置專屬網域可避免被判定為垃圾訊息（Spam）或釣魚網站，建立最低品牌信任門檻。
4. **資安合規可行性（中高 — 基本功即防禦力）：**
   * **程式碼基本功：** 落實參數化查詢（防 SQLi）與輸出跳脫（防 XSS），認證與權限直接借力雲端 BaaS 內建機制。
   * **零成本工具：** 採用免費開源工具（如 OWASP ZAP）進行上線前基礎弱點掃描，並沿用開源隱私條款範本。

### 3.2 成本分析 (Cost Analysis)

#### A. 顯性現金成本 (Explicit Costs) — 每月控制於台幣 1,000–2,000 元
| 項目 | 預估費用 | 說明與必要性 |
| :--- | :--- | :--- |
| **雲端資料庫與主機 (BaaS)** | 台幣 800–1,500 / 月 | Supabase Pro / Firebase Blaze。確保 WebSocket 不休眠、Transaction 穩定，並內建 7 日自動備份與監控。 |
| **專屬網域名稱 (Domain)** | 台幣 500–1,000 / 年 | 如 `nccu-course.tw`，防範推廣時被社群平台誤判為垃圾連結，建立校園信任度。 |
| **驗證信派發 (Email API)** | 初期 台幣 0 / 月 | 使用 SendGrid / Resend 免費額度（每日 100 封）發送校園信箱 OTP。 |
| **資安與合規工具** | 台幣 0 | 使用開源弱點掃描工具（OWASP ZAP）與開源隱私條款範本。 |

#### B. 隱性與機會成本 (Implicit & Opportunity Costs)
* **開發時間成本：**
  * *學生團隊實際投入（10 週工期）：* 2–4 人利用課餘時間開發，實際約投入 2.5–3 人月。
  * *商業等值機會成本估算：* 若依業界全職工程師規格實作完整雙軌、Transaction 黑洞與 RBAC 後台，商業等值約需 **15–28 人月**（機會成本換算約台幣 180–560 萬元）。
* **輪值審核與情緒勞動：** 每週 4–8 小時，由團隊輪值處理重大違規之「永久停權裁決」與申訴。
* **冷啟動推廣耗損：** 為突破匿名討論區「啟動人數門檻」，初期需耗費大量課餘時間進行校園地推與社團交涉。

### 3.3 效益分析 (Benefit Analysis)
* **量化效益 (Quantitative)：**
  * **審核工時驟降：** 自動化前置過濾與推噓折疊，預期降低管理員 **80%** 人工審核工時。
  * **校園覆蓋率：** 上線首月透過隨需建課，目標覆蓋校內 **30%** 核心熱門通識與必修課討論區。
  * **核心營運 KPI：** 追蹤「週活躍人數 (WAU)」、「發問至首個有效回覆平均時間」、「雙盲交友成功解鎖率」及「黑洞攔截無效請求次數」。
* **質化效益 (Qualitative)：**
  * **學生端：** 校園實名認證＋影子封鎖，打造零人情壓力、無摩擦的高信任社交防護網。
  * **教學端：** 同儕先於匿名區互助解答基礎疑惑，減少重複性問題寄至教授／助教信箱，提升教學效率。
  * **社群與商業端：** 隨需共創培養校園互助風氣；因無校務 API 綁定，未來僅需修改「信箱網域後綴」即可近乎零成本橫向複製至全台院校。

### 3.4 階段式推行策略 (Phased Rollout)
1. **展示原型期 (Prototype)：** 現金成本 0 元，使用免費額度與假資料驗證衝堂、折疊與雙向黑洞邏輯。
2. **單校封閉試辦期 (Closed Beta)：** 啟動每月 1,000–2,000 元付費雲端基建，鎖定政大 3–5 門大班必修課試辦，驗證自動折疊準確率與輪值負擔。
3. **全校擴張決策期 (Scale Decision)：** 依試辦數據評估是否申請校方創新創業補助，支撐全校規模營運。

---

## 4. Activity Diagrams（活動圖）

### 4.1 流程一：隨需建課與衝堂互斥
```mermaid
flowchart TD
    A[使用者輸入課程關鍵字/代碼] --> B[前端觸發 Debounce 防抖]
    B --> C[查詢 Courses 顯示重複字推薦]
    C --> D{課程是否已存在?}
    D -- 是 --> E[使用者選取既有課程]
    D -- 否 --> F[填寫隨需建課表單: 課碼/名稱/教授/固定時段]
    E --> G[後端讀取使用者 User_Courses]
    F --> G
    G --> H[執行時間陣列交集比對]
    H --> I{是否發生時段衝堂?}
    I -- 是 --> J[回傳衝堂錯誤提示 / 拒絕加入]
    I -- 否 --> K[寫入 Courses/User_Courses 並更新個人課表]
```

### 4.2 流程二：匿名雙盲邀請與影子封鎖（黑洞）
```mermaid
flowchart TD
    A[使用者 A 於匿名串點擊對代號 B 發送交友邀請] --> B{檢查 A 本週配額是否已滿?}
    B -- 是 --> C[前端提示本週配額已用盡]
    B -- 否 --> D[後端透過 Thread_Tokens 解析 B 之真實 user_id]
    D --> E[查詢 Block_List 檢查 A 與 B 是否存在雙向任一封鎖]
    E --> F{存在封鎖關係?}
    F -- 是: 觸發黑洞 --> G[寫入 Matches_Invites 狀態為 Suppressed / 不通知 B]
    G --> H[前端對 A 顯示邀請已送出並維持假倒數]
    F -- 否: 正常流程 --> I[寫入 Pending 邀請並推播通知 B]
    I --> J{B 是否同意揭露實名?}
    J -- 是 --> K[狀態改為 Matched / 解鎖雙方實名卡片與私聊室]
    J -- 否/超時 --> L[邀請失效 / 不通知 A 避免尷尬]
```

---

## 5. ERD（實體關聯圖與資料表設計）

本 ERD 嚴格對齊系統 DFD 之資料儲存庫（D1–D9）：

```mermaid
erDiagram
    USERS ||--o{ USER_COURSES : enrolls
    COURSES ||--o{ USER_COURSES : contains
    COURSES ||--o{ THREADS : has
    THREADS ||--o{ POSTS : contains
    THREADS ||--o{ THREAD_TOKENS : generates
    USERS ||--o{ THREAD_TOKENS : owns
    THREAD_TOKENS ||--o{ POSTS : authors
    USERS ||--o{ MATCHES_INVITES : sends_or_receives
    MATCHES_INVITES ||--o{ MESSAGES : has
    USERS ||--o{ BLOCK_LIST : blocks_or_blocked
    POSTS ||--o{ REPORTS : reported_in
    USERS ||--o{ REPORTS : submits

    USERS {
        uuid user_id PK
        string nccu_email UK
        string department
        string avatar_url
        text bio
        string account_status
    }
    COURSES {
        uuid course_id PK
        string semester
        string course_code
        string course_name
        string professor
        jsonb time_slots
    }
    USER_COURSES {
        uuid user_id PK,FK
        uuid course_id PK,FK
        timestamp joined_at
    }
    THREADS {
        uuid thread_id PK
        uuid course_id FK
        string title
        timestamp created_at
    }
    THREAD_TOKENS {
        uuid token_id PK
        uuid thread_id FK
        uuid user_id FK
        string display_uuid
    }
    POSTS {
        uuid post_id PK
        uuid thread_id FK
        uuid token_id FK
        text content
        int upvotes
        int downvotes
        int report_count
        boolean is_folded
    }
    MATCHES_INVITES {
        uuid match_id PK
        uuid sender_id FK
        uuid receiver_id FK
        string source_type
        string status
        timestamp expires_at
    }
    MESSAGES {
        uuid msg_id PK
        uuid match_id FK
        uuid sender_id FK
        text content
        boolean is_shadow_blocked
        timestamp sent_at
    }
    BLOCK_LIST {
        uuid blocker_id PK,FK
        uuid blocked_id PK,FK
        string block_type
        string private_memo
    }
    REPORTS {
        uuid report_id PK
        uuid reporter_id FK
        uuid target_post_id FK
        string reason
        string status
    }
```

---

## 6. Test & Implementation Plans（測試與導入計畫）

### 6.1 系統測試計畫 (Test Plan)
1. **單元測試 (Unit Testing)：** 驗證衝堂時間交集演算法、敏感字遮蔽過濾（D8）、同串固定／跨串不重複之 UUID 生成。
2. **整合與邊界測試 (Integration & Edge-Case)：**
   * *影子封鎖測試：* A 封鎖 B 後，B 送出私訊與雙盲邀請，驗證後端 Transaction 是否 100% 標記 `is_shadow_blocked = true`／`Suppressed`，且 B 端畫面完全正常不報錯。
   * *折疊閾值測試：* 模擬 3 個獨立帳號檢舉或淨噓數達 5，驗證 `is_folded` 自動轉為 `true` 且資料庫保留原文。
3. **效能與資安測試：** 測試搜尋列 Debounce 是否有效節流；以 **OWASP ZAP** 進行基礎弱點掃描，驗證無 SQLi 與 XSS 漏洞，並透過瀏覽器 F12 驗證匿名 API 回傳絕不包含真實 `user_id`。
4. **使用者驗收測試 (UAT)：** 邀請 10–15 名政大學生實機測試註冊、建課、匿名發問與配對流程。

### 6.2 導入與上線計畫 (Implementation Plan)
1. **環境部署：** 部署前端至 Vercel，後端與資料庫託管於 Supabase Pro，綁定專屬網域與 Email API。
2. **備援機制：** 啟用 Supabase 7 日自動快照備份與異常監控警報，確保發生重大 Bug 可快速還原。
3. **封閉試辦：** 導入政大 3–5 門大班必修課進行 Closed Beta，同步啟動每週 4–8 小時團隊輪值審核。

---

## 7. Prototype / Demo 實作規劃

為確保期末發表（最優先進行 Live Demo）流暢且不翻車，MVP 實作鎖定 **4 個核心頁面**：
1. **登入與驗證頁 (`LoginPage`)：** 支援政大信箱 OTP 或 Google OAuth（限制 `@g.nccu.edu.tw`）。
2. **課表與隨需建課頁 (`CoursePage`)：** 搜尋課程（含 Debounce）、固定「星期×節次」勾選格建課、觸發衝堂紅色警告。
3. **課程匿名討論串 (`ThreadPage`)：** 顯示隨機代號（如 `匿名同學 A1`）、發文、推／噓／檢舉觸發自動折疊、點擊他人代號發送「雙盲交友邀請」。
4. **配對與私密聊天室 (`ChatPage`)：** 接收／同意雙盲邀請、解鎖實名卡片、一對一即時聊天、一鍵啟用「單向影子封鎖」。

> **Demo 簡化原則：** 管理員後台不另刻網頁，Demo 時直接展示 Supabase Table Editor 操作；實名滑卡先以「同課同學清單＋按讚」取代複雜動畫。

---

## 8. 給其他 AI Agent（如 Claude）的開發架構、協作說明與注意事項

### 8.1 推薦技術棧與專案骨架 (Single Source of Truth)
* **Frontend:** React (Vite) + Tailwind CSS + Lucide Icons
* **Backend / DB / Auth / Realtime:** Supabase (PostgreSQL + RLS + RPC + Realtime)
* **專案資料夾結構：**
```text
src/
├── lib/
│   └── supabaseClient.js     # 共用 Supabase 連線實例
├── context/
│   └── AuthContext.jsx       # 全站統一登入狀態 (user, profile)
├── pages/
│   ├── LoginPage.jsx         # 模組 1：認證
│   ├── CoursePage.jsx        # 模組 2：課表與衝堂
│   ├── ThreadPage.jsx        # 模組 3：匿名討論與自動折疊
│   └── ChatPage.jsx          # 模組 4：雙盲配對、私聊與影子封鎖
└── App.jsx                   # 路由與導覽列
```

### 8.2 實作必踩地雷與強制規範 (Critical Pitfalls)
請所有協作的 AI Agent 嚴格遵守以下 5 條技術底線：
1. **嚴禁匿名資料外洩：** 前端查詢匿名討論串時，**絕對不可直接 `SELECT` 包含 `user_id` 的表**。必須透過 PostgreSQL `VIEW` 或 `RPC` 過濾掉 `user_id`，僅回傳 `display_uuid`。
2. **影子封鎖必須在資料庫層完成：** 不可用前端 `if` 隱藏訊息。寫入 `Messages` 時須由 DB Trigger 或 RPC 檢查 `Block_List`，寫入 `is_shadow_blocked = true`，並於 RLS `SELECT` 政策中限制「封鎖者不可讀取 `is_shadow_blocked = true` 的資料」，但允許發送者自己讀取。
3. **時段格式標準化：** 課程時段一律儲存為標準化陣列（如 `["TUE_5", "TUE_6"]`），嚴禁開放自由文字輸入，確保衝堂比對 100% 準確。
4. **原子性操作 (RPC)：** 「檢舉累計＋判斷折疊」與「檢查每週配額＋寫入雙盲邀請（含黑洞判斷）」必須封裝為 PostgreSQL RPC 函式，防止競態條件（Race Condition）。
5. **Email 測試避坑：** Supabase 內建發信器有每小時極低限額，開發與 Demo 階段優先使用 Resend/SendGrid 或 Google OAuth 限網域。

### 8.3 AI 協作與省 Token 鐵則
1. **先骨架，後模組：** 對話 1 僅產出最終版 `schema.sql`（含 RLS/RPC）、`AuthContext.jsx` 與空白路由；確認無誤後，再分開開啟新對話逐一實作 4 個頁面。
2. **一模組一新對話：** 避免單一對話超過 15 輪造成上下文 Token 爆炸。開新對話時，僅貼上 `schema.sql` 與該頁面的任務需求。
3. **輸出限制指令：** 要求 AI Agent「禁止寒暄與逐行解釋；修改既有檔案時僅輸出變動的函式（Diff），嚴禁重印整個檔案；UI 僅用基礎 Tailwind class」。
