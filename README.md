# 校園雙軌制微型社群平台（TableMate 課伴）— 系統專案主規格書

* **專案名稱：** 校園雙軌制微型社群平台（TableMate 課伴）
* **執行團隊：** 國立政治大學（NCCU）115-1 系統分析專案小組（陳以珊、廖若羽）
* **期末交付規範：**
  * **課堂發表：** 15 分鐘簡報（**成品實作 / Prototype 展示置於最開頭優先報告**）＋ 5 分鐘評審組提問 ＋ 老師額外提問。
  * **書面報告（12/24 午夜 12:00 前繳交）：** 期末簡報檔（PPT/PDF）＋ 系統專案計畫提案書（PDF/DOCX，30 頁以內、1.5 倍行高、12pt 字體）。

---

## 一、 產品介紹 (Product Introduction)

### 1.1 背景與核心痛點
大學生在校園生活中面臨兩大矛盾的社交與學習痛點：
1. **課業求助缺乏低門檻管道：** 選修同一門課的同學彼此不認識，遇到課程吸收不良或作業疑問時，既不敢在實名群組發問，也難以找到同堂課同學討論。
2. **傳統交友缺乏校園安全感與互動界線：** 市面交友軟體充斥校外人士與詐騙風險；而在緊密的校園生活圈中，直接拒絕或封鎖認識的同學容易引發尷尬與社交報復壓力。

### 1.2 雙軌制解決方案
本專案打造一款專屬於校內學生的「雙軌制微型社群 Web App」：
* **軌道一（匿名課程討論串）：** 以「課程」為單位，每篇討論串動態配發隨機代號，讓同堂課學生無壓力發問、互相解答，並透過「推噓計數與軟性折疊」維持討論品質。
* **軌道二（雙向同意實名社交）：** 透過校園信箱認證確保 100% 在校生身分；支援同課名片互讚，以及在匿名討論串發起「雙盲交友邀請」，唯有雙方皆同意後才揭露實名卡片並開啟私聊，並搭配「單向影子封鎖」消除一切人情摩擦。

### 1.3 專案價值假設 (Value Hypothesis)
* **中文版：**
  > 如果我們提供給**渴望同堂課業互助、且重視互動界線的在校大學生（初期以政大在校生為主）**一款行動應用程式（Mobile Web App），讓他們能夠 **(1) 透過衝堂互斥機制隨需建立並加入專屬課表**、**(2) 在單串動態匿名的課程討論區安心發問並享有自動折疊防護**，以及 **(3) 透過雙盲邀請與單向影子封鎖自由掌控實名交友界線**，他們將會使用它，因為**它能打造一個 100% 校園認證、零人情壓力且高安全感的雙軌社群，讓學生既能低門檻獲得課業解答，又能安心拓展同課人脈，徹底消除外部詐騙與拒絕他人的社交摩擦**。
* **英文版：**
  > If we provide **verified university students (starting with NCCU students) who want academic peer support and safe campus networking** with a mobile app that allows them to **join or create conflict-free course schedules on demand**, **discuss coursework anonymously in course-specific threads protected by soft auto-moderation**, and **transition to real-name chats via double-blind invitations with one-way shadowbanning**, they will use it because **it offers a 100% campus-verified, low-pressure space where they can freely get academic help from real classmates and build meaningful connections without the fear of scams, awkward rejections, or social retaliation**.

---

## 二、 專案範疇與功能總覽 (Project Scope & Features)

### 2.1 專案範圍內 (In-Scope)
1. **校園身分認證模組：** 透過 `@nccu.edu.tw` / `@g.nccu.edu.tw` 校園信箱 OTP 驗證（或限網域 Google OAuth），確保 100% 在校學生。
2. **隨需課表與衝堂防呆模組：**
   * 支援課程代碼與關鍵字檢索（前端內建 Debounce 防抖與重複字推薦，匯流同課學生）。
   * 若系統尚無該課程，支援學生填寫課碼、課名、教授與固定上課時段「隨需建課」。
   * **衝堂互斥限制：** 強制同一時段僅能加入一門課程，防堵幽靈帳號亂加課。
3. **課程匿名討論串與三層過濾模組：**
   * **單串動態 UUID：** 同一使用者在不同討論串擁有獨立隨機代號，阻斷跨貼文肉搜。
   * **軟性自動審核（先折疊、不刪除）：** 結合敏感字詞遮蔽、群眾推噓與檢舉計數；當「淨噓數達 5 次」或「檢舉達 3 次」時自動折疊掩蔽畫面，保留資料庫原始紀錄並由管理員人工裁決是否永久刪除，防堵惡意揪團檢舉。
4. **雙軌配對與私密聊天室模組：**
   * **實名互讚配對：** 瀏覽同課或興趣推薦卡片，雙方互讚即解鎖一對一私聊。
   * **匿名雙盲邀請：** 可對匿名討論串中的優質回答者發送「交個朋友」邀請（受每週配額限制），雙方皆同意才揭露實名卡片。
5. **黑名單與黑洞防禦模組：**
   * **單向影子封鎖（Shadowban）：** 封鎖者立即隱藏聊天室；被封鎖者仍可正常發送訊息且畫面顯示送出，但後端靜默中斷推送。
   * **邀請石沉大海（黑洞引擎）：** 黑名單狀態下發送的交友邀請會被標記為靜默抑制（維持假倒數），對方完全不會收到推播通知。
   * **私有社交備忘錄：** 瀏覽檔案時提示已加入黑名單與個人備忘標籤，避免誤按讚。

### 2.2 專案範圍外 (Out-of-Scope)
* **不串接校務選課系統 API：** 避免高昂授權成本與系統綁定，改以「隨需建課＋時段衝堂互斥」取代。
* **不支援即時語音 / 視訊通話：** 聚焦於輕量化文字與討論串互動，降低頻寬與伺服器負載。
* **不開發獨立網頁版管理後台（MVP 階段）：** 初期檢舉裁決與帳號停權直接透過雲端資料庫（Supabase Table Editor）與預設 RPC 執行，節省前端開發工時。

---

## 三、 可行性、成本與效益分析

### 3.1 四大可行性統整 (Feasibility Analysis)
1. **技術可行性（高 — 以產品邏輯取代技術壁壘）：**
   * 捨棄難以取得授權的校務 API，利用「學期＋課碼＋時段」的衝堂互斥物理限制，自然防堵未修課的幽靈帳號。
   * 搜尋欄導入前端防抖（Debounce）與重複字推薦，從源頭截斷無效連線，確保開學季選課高峰期資料庫不被查詢風暴擊垮。
2. **營運可行性（中高 — 社群自治與零人工防護網）：**
   * 不花大錢串接 AI 語意審查，改以簡單計數規則（淨噓 5 次或檢舉 3 次）完成第一輪自動折疊過濾。
   * 主打「先折疊、不刪除」，既能迅速掩蔽有毒言論，又能完美迴避「惡意揪團檢舉」導致正確解答被錯殺的爭議，最終刪除權保留由團隊人工裁決。
3. **經濟可行性（極高 — 雲端資料庫四效合一與精準投資）：**
   * 採用 Web App 營運（省下 App Store $99/年 與 Google Play $25 費用），每月僅需千元採用付費雲端資料庫託管（BaaS），單一月費即同時解決「伺服器防休眠、Transaction 交易穩定、自動 7 日快照備份、流量監控」四大需求。
   * 每年投入小額預算購買專屬網域（如 `nccu-course.tw`），建立校園平台信任感，並避免在 Dcard、LINE 等社群張貼推廣網址時被系統判定為垃圾訊息（Spam）。
4. **資安合規可行性（中高 — 基本功即防禦力）：**
   * 符合學生專案預算，不採購昂貴商用資安設備，改用免費開源工具（如 OWASP ZAP）進行上線前基礎弱點掃描，並沿用開源隱私權條款範本。
   * 從程式碼與資料庫層級落實基本防禦（參數化查詢防 SQL Injection、輸入跳脫防 XSS、RLS 權限隔離真實身分映射表）。

### 3.2 成本結構分析 (Cost Analysis)

| 成本類別 | 項目名稱 | 預估金額 / 工時 | 說明與必要性評估 |
| :--- | :--- | :--- | :--- |
| **顯性成本**<br>(每月約 NT$1,000–2,000) | **雲端資料庫與主機託管 (BaaS)** | **NT$800–1,500 / 月** | 採用 Supabase Pro / Firebase Blaze。確保 WebSocket 毫秒級不斷線與 Transaction 原子性（防止黑名單與影子封鎖狀態出錯的底線），並內建 7 日備份與監控。 |
| **顯性成本** | **專屬網域名稱** | **NT$500–1,000 / 年** | 建立校園安全信任門檻，避免免費子網域引發釣魚疑慮，並防止社群推廣連結遭擋。 |
| **顯性成本** | **驗證信派發與資安工具** | **NT$0（初期）** | 善用 SendGrid / Resend 免費額度派發 OTP，搭配 OWASP ZAP 開源掃描。 |
| **隱性成本**<br>(團隊無形投資) | **開發與工程時間成本** | **商業等值 15–28 人月**<br>*(學生團隊 10 週實際約 2.5 人月)* | 若依業界全職工程師規格實作完整狀態交易與黑洞機制，商業機會成本破百萬；學生團隊於 10 週課餘時間透過 BaaS 服務吸收此開發心力。 |
| **隱性成本** | **輪值審核與情緒勞動** | **每週 4–8 小時** | 自動折疊後，遇重大霸凌或申訴案件需由團隊成員輪值人工調閱與裁決停權。 |
| **隱性成本** | **冷啟動推廣耗損** | **課餘地推心力** | 匿名討論區需跨越最低人數門檻，初期需投入時間與系學會及大班課程宣傳突破網路效應。 |

### 3.3 效益分析與試辦 KPIs (Benefits & KPIs)
* **量化效益 (Quantitative Benefits)：**
  * **管理工時驟降：** 透過前置敏感字攔截與計數自動折疊，預期降低管理員 **80%** 的人工審核工時。
  * **校園覆蓋率：** 上線首月目標透過隨需建課機制，覆蓋政大 **30%** 核心熱門通識與必修課程。
  * **核心追蹤指標 (KPIs)：** 週活躍使用者數（WAU）、發問至獲得首個有效回覆的平均時間、雙盲交友「成功解鎖率」、後端黑洞引擎「無效請求攔截次數」。
* **質化效益 (Qualitative Benefits)：**
  * **學生端（極致心理防護）：** 影子封鎖與邀請石沉大海徹底拔除拒絕他人的尷尬與報復隱患，打造無摩擦社交。
  * **教學端（知識庫永續）：** 「折疊取代刪除」保障優質解答與考古題不致消失；同儕互助有效降低重複性基礎問題寄到教授或助教信箱的頻率。
  * **社群端（自治共創風氣）：** 隨需建課與推噓隱藏機制將管理權下放，培養學生對數位校園空間的自治責任感。
  * **商業端（無邊界跨校擴張力）：** 無校務 API 綁定，未來僅需修改「信箱網域後綴（如 `@ntu.edu.tw`）」，即可近乎零成本橫向複製至全台大專院校。

---

## 四、 Activity Diagrams（系統活動圖）

### 4.1 隨需建課與時段衝堂互斥流程
```mermaid
flowchart TD
    subgraph User [一般學生用戶]
        A([開始：進入課表管理]) --> B[輸入課程代碼或關鍵字]
        B --> C{搜尋結果有該課程?}
        C -- 是 --> D[點選既有課程]
        C -- 否 --> E[填寫隨需建課表單：課碼/課名/教授/固定時段]
        H[檢視衝堂錯誤提示] --> Z([結束])
        J[檢視已更新個人課表] --> Z
    end

    subgraph Frontend [前端介面]
        B --> B1[觸發 Debounce 防抖與重複字推薦]
        B1 --> C
    end

    subgraph Backend [後端與雲端資料庫]
        D --> F[讀取使用者既有修課清單 User_Courses]
        E --> F
        F --> G{執行時段陣列交集比對：是否衝堂?}
        G -- 是：時段重疊 --> H
        G -- 否：無衝堂 --> I[寫入 Courses 若為新建 與 User_Courses]
        I --> J
    end
```

### 4.2 匿名雙盲邀請與單向影子封鎖（黑洞引擎）流程
```mermaid
flowchart TD
    subgraph UserA [發起者 A]
        A([開始：於匿名串點擊交個朋友]) --> B[發送雙盲交友邀請給代號 B]
        D1[畫面顯示：邀請已送出並維持假倒數] --> Z([結束])
        F1[解鎖雙方實名卡片並開啟私聊] --> Z
    end

    subgraph Backend [後端 Transaction 與黑洞引擎]
        B --> C{檢查 A 本週邀請配額是否已滿?}
        C -- 是 --> C1[回傳配額已達上限提示] --> Z
        C -- 否 --> D{查詢 Thread_Tokens 並比對 Block_List：雙方有任一封鎖?}
        D -- 是：觸發黑洞 --> D2[寫入狀態 Suppressed，不推播通知給 B]
        D2 --> D1
        D -- 否：正常流程 --> E[寫入狀態 Pending 並推播匿名邀請給 B]
    end

    subgraph UserB [接收者 B]
        E --> F{B 是否同意揭露實名?}
        F -- 同意 --> F2[更新狀態為 Matched] --> F1
        F -- 拒絕或逾時 --> F3[靜默關閉邀請，不通知 A] --> Z
    end
```

---

## 五、 ERD（實體關聯圖與資料字典）

本 ERD 與系統 DFD 資料儲存庫（`D1`–`D9`）完全對齊：

```mermaid
erDiagram
    USERS ||--o{ USER_COURSES : "enrolls (D1)"
    COURSES ||--o{ USER_COURSES : "has_students (D6)"
    COURSES ||--o{ THREADS_POSTS : "contains (D7)"
    USERS ||--o{ THREAD_TOKENS : "maps_anonymously"
    THREADS_POSTS ||--o{ THREAD_TOKENS : "assigns_uuid"
    USERS ||--o{ MATCHES_INVITES : "sends_or_receives (D2)"
    MATCHES_INVITES ||--o{ MESSAGES : "hosts_chat (D4)"
    USERS ||--o{ BLOCK_LIST : "blocks_or_blocked (D9)"
    USERS ||--o{ REPORTS_KEYWORDS : "submits_report (D5)"
    THREADS_POSTS ||--o{ REPORTS_KEYWORDS : "reported_target"

    USERS {
        uuid user_id PK
        string nccu_email UK "政大信箱"
        string department "系所"
        string nickname "實名暱稱"
        jsonb interests "興趣標籤"
        string account_status "active / suspended"
    }

    COURSES {
        uuid course_id PK
        string semester "學期 (複合唯一鍵)"
        string course_code "課程代碼 (複合唯一鍵)"
        jsonb time_slots "固定時段陣列如 TUE_5 (複合唯一鍵)"
        string course_name "課程名稱"
        string professor "授課教師"
    }

    USER_COURSES {
        uuid user_id PK, FK
        uuid course_id PK, FK
        timestamp joined_at
    }

    THREADS_POSTS {
        uuid post_id PK
        uuid thread_id "所屬討論串 ID"
        uuid course_id FK
        uuid token_id FK "僅關聯匿名 Token，隔離 user_id"
        text content "留言內容"
        int upvotes "推數"
        int downvotes "噓數"
        int report_count "檢舉次數"
        boolean is_folded "達閾值自動折疊"
    }

    THREAD_TOKENS {
        uuid token_id PK
        uuid thread_id
        uuid user_id FK "受 RLS 嚴格限閱"
        string display_uuid "單串動態隨機代號"
    }

    MATCHES_INVITES {
        uuid match_id PK
        uuid sender_id FK
        uuid receiver_id FK
        string source_type "card_like / double_blind"
        string status "pending / matched / suppressed"
    }

    MESSAGES {
        uuid msg_id PK
        uuid match_id FK
        uuid sender_id FK
        text content
        boolean is_shadow_blocked "影子封鎖標記"
        timestamp created_at
    }

    BLOCK_LIST {
        uuid blocker_id PK, FK
        uuid blocked_id PK, FK
        string block_type "shadow_block / thread_mute"
        string private_memo "個人備忘標籤"
    }

    REPORTS_KEYWORDS {
        uuid report_id PK
        uuid reporter_id FK
        uuid target_post_id FK
        string reason
        string status "pending / folded_kept / deleted"
    }
```

---

## 六、 Test & Implementation Plans（測試與導入計畫）

### 6.1 系統測試計畫 (Test Plan)
1. **單元測試 (Unit Testing)：**
   * 驗證時段交集演算法（如 `["TUE_5", "TUE_6"]` 與 `["TUE_6", "TUE_7"]` 必須精準判定衝堂）。
   * 驗證敏感字庫過濾器與單串動態 UUID 生成（同討論串固定代號、跨討論串完全不同）。
2. **邊界與狀態一致性整合測試 (Integration & Edge-Case Testing)：**
   * **影子封鎖與黑洞測試：** 模擬 A 封鎖 B 後，B 立即發送私訊與雙盲邀請，驗證後端 RPC 與 RLS 是否 100% 阻斷對 A 的推送，且 B 前端維持正常送出不報錯。
   * **軟性折疊閾值測試：** 模擬 3 名獨立帳號檢舉同一則留言，驗證 `is_folded` 自動轉為 `true`，前端掩蔽內容但資料庫原始紀錄完整保留。
3. **效能與基礎資安測試 (Performance & Security Testing)：**
   * 測試搜尋列 Debounce（300ms）在高頻輸入時是否有效合併 API 請求。
   * 使用 **OWASP ZAP** 進行基礎弱點掃描，驗證參數化查詢（防 SQLi）、輸入跳脫（防 XSS）以及前端 Network 封包絕無外洩匿名發文者之 `user_id`。
4. **使用者驗收測試 (UAT)：** 邀請 10–15 位政大學生進行實機操作，驗證信箱驗證、隨需建課與匿名互動體驗。

### 6.2 分階段導入計畫 (Implementation Plan)
1. **第一階段（展示原型期 Prototype — 期末 Demo 階段）：** 部署於雲端測試環境，使用模擬帳號與真實政大課表資料進行功能驗證與課堂發表。
2. **第二階段（單校封閉試辦期 Closed Beta）：** 啟用付費雲端資料庫託管、綁定專屬網域與 7 日自動快照備份；鎖定政大 3–5 門大班必修或熱門通識課進行地推試辦，同步啟動團隊每週 4–8 小時輪值審核。
3. **第三階段（全校擴張決策期 Scale Decision）：** 依據試辦期的 WAU、檢舉量與輪值負荷，評估申請校方創新創業補助並擴展至全校課程。

---

## 七、 期末 Prototype 展示規劃（置於簡報最開頭 3.5 分鐘）

為符合期末發表「**成品實作或 Prototype 展示最優先報告**」之規定，建議開頭直接展示以下三個核心操作場景（建議預錄流暢操作影片並備妥 Live 環境）：
1. **場景一（課表防呆）：** 輸入關鍵字搜尋課程 $\rightarrow$ 演示隨需建課並故意勾選「衝堂時段」$\rightarrow$ 系統即時跳出衝堂阻擋提示。
2. **場景二（匿名討論與軟性折疊）：** 以隨機代號於課程討論串發問 $\rightarrow$ 演示累積檢舉/噓數達標後，留言自動折疊為警告提示（點擊可展開或保留紀錄不誤刪）。
3. **場景三（雙盲邀請與影子封鎖）：** 發送雙盲邀請並雙方同意解鎖實名卡片 $\rightarrow$ 演示 A 啟動「單向影子封鎖」後，B 畫面仍可正常傳訊，但 A 的聊天室完全不會收到任何訊息與通知。

---

## 八、 給其他 AI Agent 的架構、協作說明與注意事項

若後續使用 Claude 或其他 AI Coding Agent 進行實作，請嚴格遵守以下「樂高式骨架開發規範」，避免跨對話合併衝突並最大化節省 Token：

### 8.1 技術棧與標準資料夾結構
* **前端：** React (Vite) + Tailwind CSS + React Router
* **後端與資料庫：** Supabase (PostgreSQL + Auth + Realtime + RLS + RPC)
* **專案目錄結構（Single Source of Truth）：**
  ```text
  src/
  ├── lib/
  │   └── supabaseClient.js      # 唯一 Supabase 連線實例
  ├── context/
  │   └── AuthContext.jsx        # 全站統一取得登入者 user 與 profile
  ├── pages/
  │   ├── LoginPage.jsx          # 頁面 1：政大信箱驗證登入
  │   ├── CoursePage.jsx         # 頁面 2：課程搜尋、隨需建課、衝堂檢查
  │   ├── ThreadPage.jsx         # 頁面 3：單串匿名討論、折疊、發送雙盲邀請
  │   └── ChatPage.jsx           # 頁面 4：配對清單、一對一私聊、單向影子封鎖
  └── App.jsx                    # 路由與導覽列骨架
  ```

### 8.2 開發協作與 5 大避坑注意事項
1. **骨架先決原則：** 對話 1 僅建立 `schema.sql`、`AuthContext.jsx` 與 4 個空白頁面路由；確認資料庫與登入跑通後，再開獨立新對話分別實作 `CoursePage`、`ThreadPage`、`ChatPage`。
2. **嚴防匿名 UUID 外洩：** 前端 `ThreadPage` **嚴禁直接查詢含 `user_id` 的資料表**，必須透過 PostgreSQL `VIEW` 或 `RPC` 僅回傳 `display_uuid` 與留言內容，確保瀏覽器 F12 無法肉搜真實身分。
3. **影子封鎖與 Realtime 權限隔離：** 不可僅在前端隱藏被封鎖者的訊息；必須在寫入 `Messages` 時透過 Trigger 或 RPC 檢查 `Block_List` 並寫入 `is_shadow_blocked = true`，再由 Supabase RLS 規則阻斷對封鎖者的 `SELECT` 與 Realtime 推播。
4. **時段格式標準化：** 建課時段強制使用「星期 × 節次」固定陣列（如 `["TUE_5", "TUE_6"]`），嚴禁自由文字輸入，確保衝堂交集邏輯 100% 準確。
5. **雙盲配額與折疊計數原子化：** 「檢查每週邀請配額＋建立邀請」與「累計噓數/檢舉＋更新 `is_folded`」皆須包成 PostgreSQL RPC 函式，避免併發操作的競態條件（Race Condition）。

### 8.3 省 Token 標準前置指令模板（開新對話直接貼上）
```text
你是一位資深全端工程師，正在協助我開發校園雙軌社群 Web App（React + Tailwind + Supabase）。

【嚴格輸出規則（節省 Token）】
1. 極簡回答：禁止寒暄、禁止總結、不要逐行解釋程式碼，除非我主動詢問。
2. 局部修改：修改既有檔案時，只輸出「有變動的函式」或「修改前後對照」，嚴禁重印整個未修改的檔案。
3. 資料庫優先：匿名隔離、衝堂檢查、影子封鎖優先用 Supabase RLS 與 PostgreSQL RPC 實作。
4. 介面極簡：使用基礎 Tailwind class 即可，不需複雜動畫。

【共用架構與 Schema】
(貼上第五章之 ERD / schema.sql 與 AuthContext 用法)

【本次對話唯一任務】
請僅實作「(填入單一頁面，例如：CoursePage.jsx 與衝堂檢查 RPC)」。
```
