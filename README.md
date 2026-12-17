# 校園雙軌制微型社群平台（TableMate 課伴）— 系統專案主規格書

* **專案名稱：** 校園雙軌制微型社群平台（TableMate 課伴）
* **執行團隊：** 國立政治大學（NCCU）115-1 系統分析專案小組（陳以珊、廖若羽）
* **期末交付規範：**
  * **課堂發表：** 15 分鐘簡報（**成品實作 / Prototype 展示置於最開頭優先報告**）＋ 5 分鐘評審組提問 ＋ 老師額外提問。
  * **書面報告（12/24 午夜 12:00 前繳交）：** 期末簡報檔（PPT/PDF）＋ 系統專案計畫提案書（PDF/DOCX，30 頁以內、1.5 倍行高、12pt 字體）。

---

## 一、 產品介紹 (Product Introduction)

### 1.1 背景與核心痛點
大學生在校園生活中面臨兩項相連的需求：

1. **課業求助缺乏低門檻管道：** 同修學生彼此不熟，遇到課程疑問時，可能不敢在實名群組發問，也不易找到同堂課同學交流。
2. **校園社交需要清楚的互動界線：** 學生希望認識同課夥伴，也需要保有拒絕、暫停互動與整理邀請的空間。校園熟人網絡讓直接拒絕或封鎖可能帶來尷尬。

### 1.2 雙軌制解決方案
TableMate 是以政大校園課程為情境的行動優先 Web App 原型，提供課業交流與同課社交兩條互相連結的使用路徑：

* **軌道一（匿名課程討論串）：** 以課程為入口，使用者匿名發問並以 `post_comments` 留言回覆；每位使用者在每個討論串各有一組匿名代號。推／噓、檢舉計數與敏感字遮蔽協助降低不友善內容的曝光；達門檻的貼文或留言會折疊，仍保留原始內容。
* **軌道二（雙向同意社交）：** 使用者可從同課成員卡片按讚，或對匿名發問者／留言者送出雙盲邀請。邀請經雙方同意或互相按讚後，建立聊天室並解鎖配對對象的實名資料與 LINE／Instagram 聯絡方式。使用者可將對象加入「靜音折疊」，隱藏對方聊天室、將其待確認邀請收進靜音夾，並為自己留下私有備忘錄。
* **安全關懷介面：** 發文、留言、聊天室訊息草稿／內容與靜音備忘錄會比對本機關鍵詞表，對命中內容顯示關懷資源提示。該提示是前端關鍵詞偵測與資源呈現，不會自動通報、判定危機或取代人工／專業協助。

### 1.3 專案價值假設 (Value Hypothesis)
* **中文版：**
  > 如果我們為**需要課業互助、也重視互動界線的政大學生**提供一款行動優先 Web App，讓他們能夠 **(1) 查看並管理一週課表、加入或隨需建立課程並檢查時段衝堂**、**(2) 在課程討論串匿名發問、留言並使用推噓檢舉與折疊機制**，以及 **(3) 透過同課卡片互讚或雙盲邀請，在雙方同意後開始聊天並查看聯絡方式**，他們將更容易取得同課學習協助並建立合意的校園連結；靜音折疊與私有備忘錄則提供可由使用者自行管理的互動界線。
* **英文版：**
  > If we provide **NCCU students who want academic peer support and clear social boundaries** with a mobile-first web app that lets them **(1) manage a weekly course schedule with on-demand course creation and time-conflict checks**, **(2) ask questions and reply anonymously in course threads with voting, reporting, and folding**, and **(3) connect through same-course likes or double-blind invitations, with chat and contact details unlocked after mutual consent**, they can get help from classmates and build campus connections while retaining control over unwanted interactions through mute folders and private notes.

---

## 二、 專案範疇與功能總覽 (Project Scope & Features)

### 2.1 專案範圍內 (In-Scope)
1. **校園身分認證與個人資料：** 登入頁固定顯示 `@g.nccu.edu.tw` 輸入後綴；驗證層接受 `@nccu.edu.tw` 與 `@g.nccu.edu.tw`。首次註冊以 Supabase Auth 密碼註冊並完成信箱驗證（輸入驗證碼或點驗證連結），之後可使用信箱與密碼登入。Supabase Client 啟用 `persistSession`、自動更新 Token 與 URL Session 偵測；另保留 6 位數 OTP 登入入口。首次登入若個人資料未完成，App 會開啟 Onboarding 個人資料表單。離線 Demo 提供快捷切換展示帳號。
2. **全週課表與課堂資訊卡：** 顯示週一至週五、08:00–21:00 的節次課表；課程搜尋可依課名、課碼、教師篩選，採 300ms 防抖。使用者可加入既有課程，或填寫課碼、課名、教師及固定時段隨需建課。`enroll_course_safe` 與 `create_and_enroll_course_safe` 以 `time_slots` 陣列交集檢查衝堂。點擊課程可開啟課堂資訊卡，檢視教師、時段、教室／課程資料、展開成員名單、開啟成員個人資料卡與關係狀態，或直達該課討論串。課堂成員也可由卡片送出同課按讚。
3. **匿名課程討論與留言：** 使用者必須先加入課程，才能在課程討論串發文或留言。貼文包含標題及內容；留言存於 `post_comments`。同一使用者在同一 `thread_id` 共用代號，不同討論串使用不同代號。貼文與留言均支援推、噓、檢舉；淨噓數達 5（`downvotes - upvotes >= 5`）或檢舉數達 3 時設為折疊，前端可展開檢視，資料不會因折疊而刪除。敏感字會以 `***` 遮蔽；貼文、留言與聊天室文字另可顯示危機關懷提示。此計數目前不是每位使用者限投一次的完整投票系統。
4. **雙軌配對：**「同課認識」頁依使用者已加入課程列出同課成員與關係狀態；單向按讚建立 `pending` 邀請，對方回讚後轉為 `matched`。討論串發問者或留言者可收到雙盲邀請；接收者同意後轉為配對並解鎖實名資料及 LINE／Instagram。接收者可靜默略過。現行 Schema 與測試未實作每週邀請配額。
5. **聊天室與聯絡方式揭露：**「配對解鎖」頁先列待確認、聊天室與靜音夾三區；使用者點擊聊天室名單後，才進入滿版三層 Flexbox 對話框（固定標頭、可捲動訊息區、固定輸入區），訊息以左右氣泡及時間呈現。聊天室支援文字訊息與敏感字遮蔽；配對成功後可查看／複製對方 LINE 與 Instagram。程式以一般資料讀寫載入訊息，未使用 Supabase Realtime 訂閱或推播。
6. **靜音折疊與私有備忘錄：** 以 `mute_list(muter_id, muted_id, private_memo)` 保存使用者自己的靜音對象和備忘錄。靜音後，對象從發起者的聊天室名單隱藏；對方送給發起者的待確認或後續邀請會以 `is_muted` 標記並收進靜音夾，不列入待確認紅點。使用者可以查看／編輯備忘錄、清除靜音邀請或解除靜音。這是由接收者端整理的靜音折疊，**不是**後端攔截對方訊息的「影子封鎖」：已配對聊天訊息沒有依 `mute_list` 靜默丟棄的實作。
7. **使用者介面與展示支援：** 四個主頁籤為「課表」、「討論串」、「同課認識」、「配對解鎖」。手機版全螢幕顯示；桌面版使用等比例手機框，視窗寬度達 900px 時顯示 E2E Demo 控制台，提供 Demo 帳號切換、資料重設與展示場景導覽。關懷提示會依自我傷害、暴力／威脅／性平、校園霸凌三類關鍵詞分類並顯示求助資源。

### 2.2 專案範圍外 (Out-of-Scope)
* 不串接政大校務選課系統 API；課程資料由 Schema Seed 與使用者隨需建立維護，並非校務課程資料的即時同步。
* 不支援語音／視訊通話、原生 iOS／Android App、即時訊息推播或即時 Realtime 聊天。
* 不含獨立管理後台、完整檢舉裁決工作流程、帳號停權介面或人工審核派工；Schema 有 `reports` 與 `account_status` 欄位，但目前前端沒有管理者操作頁面。
* 不含正式外部 SMTP 服務採購、正式網域部署、付費資料庫託管或正式營運承諾；驗證信是否可寄送取決於部署環境的 Supabase Auth 郵件設定。
* 不把關鍵詞偵測視為 AI 語意理解、危機通報或醫療／法律服務；偵測結果僅觸發畫面上的關懷提示。

### 2.3 雙模式執行架構（離線 Demo 與 Supabase 雲端）
`src/lib/supabaseClient.js` 以 `VITE_SUPABASE_URL` 與 `VITE_SUPABASE_ANON_KEY` 是否同時存在決定 `isSupabaseEnabled`：

| 模式 | 資料來源與登入 | 用途與限制 |
| :--- | :--- | :--- |
| 離線 Demo | `demoStore.js` 以 `localStorage` 保存種子資料與操作結果；支援快速切換內建展示帳號及重設資料。OTP Demo 為流程展示，不寄送真實郵件。 | 無需 Supabase 專案即可展示主要業務流程；資料留在目前瀏覽器，不代表雲端同步或多裝置資料。 |
| Supabase 雲端 | Supabase Auth、PostgreSQL、RLS、View 與 RPC；前端透過 `track1Repo.js`、`track2Repo.js` 存取。 | 需先設定環境變數並套用 `supabase/final_mvp_schema.sql`；真實郵件能力依 Supabase Auth 設定。此 Prototype 未實作 Realtime 推播。 |

兩種模式共用頁面和 Repository 介面，但儲存、身分驗證及部分操作由各自實作提供；測試檔目前主要驗證 Demo Repository。跨模式資料自動同步並未實作。

### 2.4 安全與危機關懷防護機制
* **校園信箱格式檢查：** 前端 AuthContext 與資料庫 `users.nccu_email` 限定政大網域；此為信箱網域格式及 Auth 驗證流程，不代表專案已與校務學籍系統核實在學身分。
* **匿名顯示與資料存取：** Schema 提供 `thread_tokens`、`anonymous_posts_view`、`anonymous_comments_view`，匿名留言 View 限同課修課者檢視；課程操作、發文、留言、配對、回覆、傳訊與靜音也有 RPC／RLS 規則。離線 Demo 使用本機資料，不具有雲端 RLS 保護。
* **安全界線：** `final_mvp_schema.sql` 中 `users_read_all` 允許所有已驗證使用者 SELECT `users` 全列欄位，包含 LINE／Instagram 欄位；雖然前端 Repository 只在配對後請求聯絡方式，單靠現有 RLS 無法保證欄位層級保密。正式上線前應收緊資料表欄位權限（例如拆分私密聯絡資訊或以受控 RPC 提供），並實際驗證匿名 View、RPC 權限和所有 RLS 政策。
* **敏感字及危機關懷：** `src/config/keywords.js` 的不雅詞表會在發文、留言、個人資料、備忘錄、訊息等適用流程遮蔽文字；危機詞依 `SELF_HARM > ABUSE > BULLYING` 順序做字串比對，顯示專線與校內資源。這是提示性前端功能，非自動內容審查或通報。
* **靜音行為：** 靜音資料僅由 `muter_id` 管理，`private_memo` 僅供本人介面查看。其目前控制配對名單及邀請顯示，不宣稱能阻斷已配對訊息送達或其他資料庫直接查詢。

---

## 三、 可行性、成本與效益分析

### 3.1 四大可行性統整 (Feasibility Analysis)
1. **技術可行性（原型可行）：** React、Vite、Tailwind 與 Supabase JS 組成單頁 Web App；Repository 將 Demo 與雲端資料路徑分開。固定時段使用字串陣列並由 RPC 交集檢查衝堂；課表搜尋採前端 300ms 防抖。實作不依賴校務 API。Prototype 已涵蓋課表、匿名互動、同課配對、邀請與聊天室主要操作。
2. **營運可行性（需補管理流程）：** 敏感字遮蔽、貼文／留言折疊和關懷提示可提供初步使用者回饋；折疊不刪除資料。惟目前沒有管理後台或人工裁決工作流程，`reports` 資料表不能視為已完成社群審核營運機制；若試辦，需另行安排申訴受理、資料查閱權限與人工處理流程。
3. **經濟可行性（Prototype 成本低，營運費待估）：** Vite 靜態前端與 Supabase BaaS 可降低原型建置成本；實際託管、郵件派發、網域、備份、流量與維運費須依選用方案及用量重新估算。現有程式與文件沒有承諾每月固定費用、備份天數或服務等級，應在正式試辦前另行確認。
4. **資安與隱私可行性（具基礎設計，需上線前補強）：** Schema 啟用 RLS，部分匿名資料透過 View，敏感操作設有 RPC，前端文字使用 React 一般文字節點顯示。仍須檢查權限最小化、使用者欄位曝露、RPC 授權、錯誤與濫用情境；本專案測試不是滲透測試，尚無 OWASP ZAP 或正式資安稽核結果。

### 3.2 成本結構分析 (Cost Analysis)
| 成本類別 | 項目名稱 | 預估／現況 | 說明 |
| :--- | :--- | :--- | :--- |
| 原型建置 | React/Vite 前端與業務邏輯 | 已由學生團隊完成 Prototype | 以現有程式為準；本表不把估算人月視為已核實工時。 |
| 雲端服務 | Supabase Auth／PostgreSQL／前端部署 | 依實際方案及用量估算 | 專案支援 Supabase 雲端模式，但程式碼不代表已購買 Pro 方案、備份或 SLA。 |
| 信件服務 | Supabase Auth 驗證信 | 依 Supabase 郵件設定與用量估算 | 目前未在程式碼中串接獨立 SMTP 供應商。 |
| 網域與營運 | 專屬網域、推廣、客服與人工審核 | 尚未納入 Prototype | 若封閉試辦再估列預算、人力及資料保存責任。 |
| 維護成本 | 缺陷修正、Schema 維護、權限檢查 | 持續性團隊工時 | 雙模式 Repository、資料遷移、雲端政策和用戶回饋都需維護。 |

### 3.3 效益分析與試辦 KPIs (Benefits & KPIs)
* **預期量化指標（需於試辦蒐集基準值）：** 週活躍使用者（WAU）、每門課發文／留言數、發問至首則回覆時間、雙盲邀請及同課按讚的接受／配對率、課程加入衝堂拒絕次數、折疊與檢舉量、靜音使用量。現階段沒有足夠使用者資料證明固定改善百分比或校園覆蓋率。
* **質化效益：** 匿名討論降低首次提問的心理門檻；課堂資訊卡讓課表、同課成員與討論入口串連；雙向同意降低未經同意揭露聯絡方式；靜音折疊及私人備忘錄讓使用者整理互動界線；關懷提示提供可見的求助資源入口。
* **評估方式：** 試辦前定義事件與去識別化統計方式，避免將學籍、匿名代號或私人備忘錄直接納入公開分析；在確認隱私政策和權限前不啟動正式校園大規模試辦。

---

## 四、 Activity Diagrams（系統活動圖）

### 4.1 隨需建課與時段衝堂互斥流程
```mermaid
flowchart TD
    A([開始：開啟課表]) --> B[輸入課名、課碼或教師關鍵字]
    B --> C[前端等待 300ms 防抖並篩選課程]
    C --> D{找到課程？}
    D -- 是 --> E[選擇課程並加入課表]
    D -- 否 --> F[填寫課碼、課名、教師與固定時段]
    F --> G[送出隨需建課]
    E --> H[呼叫 enroll_course_safe]
    G --> I[呼叫 create_and_enroll_course_safe]
    H --> J{與既有課程 time_slots 重疊？}
    I --> J
    J -- 是 --> K[回傳衝堂錯誤並顯示前端提示]
    J -- 否 --> L[寫入或取得 courses，新增 user_courses]
    L --> M[重新載入課表並顯示成功回饋]
    K --> Z([結束])
    M --> N[點擊課程開啟課堂資訊卡或討論串]
    N --> Z
```

### 4.2 匿名雙盲邀請、同課互讚與靜音折疊流程
```mermaid
flowchart TD
    A([開始：從討論串或同課成員發起認識]) --> B{邀請來源？}
    B -- 匿名發言者 --> C[以 thread_tokens.token_id 送出雙盲邀請]
    B -- 同課成員 --> D[送出 card_like]
    C --> E[建立 matches_invites，status=pending]
    D --> E
    E --> F{接收者已將發起者靜音？}
    F -- 是 --> G[標記 is_muted=true，收進靜音夾，不列待確認紅點]
    F -- 否 --> H[顯示於待確認邀請]
    H --> I{接收者同意？}
    I -- 否 --> J[status=declined；不建立聊天室]
    I -- 是 --> K[status=matched，解除 is_muted]
    D --> L{對方已有送出的 pending 按讚？}
    L -- 是 --> K
    L -- 否 --> E
    K --> M[雙方解鎖配對資料與聊天室]
    M --> N[使用者點選名單進入對話框並載入 match_messages]
    N --> O[傳送文字；僅已配對成員可寫入]
    G --> P[靜音者可在靜音夾查看或清除邀請]
    J --> Z([結束])
    O --> Z
    P --> Z
```

### 4.3 註冊驗證與首次登入 Onboarding 流程
```mermaid
flowchart TD
    A([開啟 App]) --> B{Supabase 環境變數齊全？}
    B -- 否 --> C[進入離線 Demo；可選展示帳號]
    B -- 是 --> D[輸入政大信箱前綴與密碼]
    D --> E{選擇登入或首次註冊？}
    E -- 註冊 --> F[Supabase Auth signUp 並寄驗證信]
    F --> G[輸入驗證碼或點信件連結]
    G --> H[Auth Session 建立並載入／建立 users Profile]
    E -- 登入 --> I[signInWithPassword；persistSession 保留 Session]
    I --> H
    D --> J[可改用 OTP 寄送與驗證碼登入]
    J --> H
    C --> K[載入 Demo 使用者與 localStorage 資料]
    H --> L{基本個人資料已完成？}
    K --> L
    L -- 否 --> M[開啟 ProfileModal 填寫 Onboarding 資料]
    L -- 是 --> N[顯示四個主頁籤]
    M --> N
    N --> Z([結束])
```

---

## 五、 ERD（實體關聯圖與資料字典）

以下 ERD 以 `supabase/final_mvp_schema.sql` 的實際資料表、主鍵及外鍵為準。`thread_id` 是貼文、留言與匿名代號的識別欄位，不存在獨立 `threads` 表；配對資料表名為 `matches_invites`，訊息表名為 `match_messages`。`reports` 目前只關聯貼文，留言檢舉以留言上的 `report_count` 計數。

```mermaid
erDiagram
    USERS ||--o{ USER_COURSES : enrolls
    COURSES ||--o{ USER_COURSES : has_enrollments
    USERS ||--o{ THREAD_TOKENS : owns_per_thread_token
    THREAD_TOKENS ||--o{ POSTS : identifies_author
    COURSES ||--o{ POSTS : contains
    POSTS ||--o{ POST_COMMENTS : has_comments
    THREAD_TOKENS ||--o{ POST_COMMENTS : identifies_commenter
    USERS ||--o{ MATCHES_INVITES : sends
    USERS ||--o{ MATCHES_INVITES : receives
    THREAD_TOKENS o|--o{ MATCHES_INVITES : target_token
    MATCHES_INVITES ||--o{ MATCH_MESSAGES : has_messages
    USERS ||--o{ MATCH_MESSAGES : sends_message
    USERS ||--o{ MUTE_LIST : muter
    USERS ||--o{ MUTE_LIST : muted_user
    USERS ||--o{ REPORTS : reports
    POSTS ||--o{ REPORTS : reported_post

    USERS {
        uuid user_id PK
        text nccu_email UK
        text nickname
        text department
        text avatar_url
        text bio
        text_array interests
        text line_id
        text ig_account
        text account_status
        timestamptz created_at
    }
    COURSES {
        uuid course_id PK
        text semester
        text course_code
        text course_name
        text professor
        text_array time_slots
        uuid created_by FK
        timestamptz created_at
    }
    USER_COURSES {
        uuid user_id PK, FK
        uuid course_id PK, FK
        timestamptz joined_at
    }
    THREAD_TOKENS {
        uuid token_id PK
        uuid thread_id
        uuid user_id FK
        text display_uuid
    }
    POSTS {
        uuid post_id PK
        uuid thread_id
        uuid course_id FK
        uuid token_id FK
        text title
        text content
        int upvotes
        int downvotes
        int report_count
        boolean is_folded
        timestamptz created_at
    }
    POST_COMMENTS {
        uuid comment_id PK
        uuid post_id FK
        uuid thread_id
        uuid token_id FK
        text content
        int upvotes
        int downvotes
        int report_count
        boolean is_folded
        timestamptz created_at
    }
    MATCHES_INVITES {
        uuid match_id PK
        uuid sender_id FK
        uuid receiver_id FK
        text source_type
        text status
        boolean is_muted
        uuid target_token_id FK
        timestamptz created_at
    }
    MATCH_MESSAGES {
        uuid message_id PK
        uuid match_id FK
        uuid sender_id FK
        text content
        timestamptz created_at
    }
    MUTE_LIST {
        uuid muter_id PK, FK
        uuid muted_id PK, FK
        text private_memo
        timestamptz created_at
    }
    REPORTS {
        uuid report_id PK
        uuid reporter_id FK
        uuid target_post_id FK
        text reason
        text status
        timestamptz created_at
    }
    SENSITIVE_KEYWORDS {
        text keyword PK
    }
```

* `users.user_id` 對應 `auth.users.id`；`users.nccu_email` 唯一且以資料庫 CHECK 限定政大網域。
* `courses` 以 `(semester, course_code, time_slots)` 唯一；`user_courses` 以 `(user_id, course_id)` 複合主鍵。
* `thread_tokens` 以 `(thread_id, user_id)` 唯一；貼文、留言都只存 `token_id`，不直接存作者 `user_id`。
* `matches_invites.source_type` 為 `card_like`／`double_blind`；`status` 為 `pending`／`matched`／`declined`。`is_muted` 是邀請折疊旗標，不是訊息封鎖欄位。
* `mute_list` 以 `(muter_id, muted_id)` 為複合主鍵；`private_memo` 供發起靜音的使用者自行備註。
* `sensitive_keywords` 為關鍵字資料表；目前前端也有 `src/config/keywords.js` 本機詞表。兩者不是自動同步機制。

---

## 六、 Test & Implementation Plans（測試與導入計畫）

### 6.1 系統測試計畫 (Test Plan)
現有自動化測試由 `npm test` 執行 `node tests/domain.test.mjs`，使用 Node.js 內建 `node:assert/strict`，並以記憶體替身模擬 `localStorage`。目前 21 項測試全數通過；測試覆蓋的是 Demo 業務邏輯，不是瀏覽器 UI、Supabase 雲端或端對端整合測試。

| 測試範圍 | 現有案例 |
| :--- | :--- |
| 課程與衝堂 | 重疊時段拒絕加課、不衝堂課程加入成功、隨需建課後立即加入且回傳相同課程 ID。 |
| 敏感字與關懷偵測 | 貼文標題／內容、自介與聊天文字遮蔽；自我傷害、暴力／威脅、霸凌分類；多類同時命中時按風險優先序回傳。 |
| 貼文與留言互動 | 貼文檢舉 3 次或淨噓達 5 折疊並保留內容；留言跨頁持久化、沿用同串匿名代號、敏感字遮蔽、檢舉 3 次及淨噓達 5 折疊。 |
| 配對與邀請 | Demo 邀請無每週 3 次配額；對發起者靜音者送出邀請時標記 `is_muted`；同意後配對並解除旗標；同課互讚狀態同步、單向邀請不誤顯示發起方狀態、配對後才回傳 LINE／IG；可對匿名留言者發雙盲邀請。 |
| 聊天與靜音 | 已配對成員才可送訊息、訊息持久化及敏感字遮蔽；加入新課不遺失既有訊息；`mute_list` 使用 `muter_id`／`muted_id` 欄位並可解除持久化。 |

目前沒有專用 Vitest/Jest、元件測試、瀏覽器自動化、Supabase 測試專案、雲端聯調測試、效能測試、OWASP ZAP 掃描或外部使用者 UAT 紀錄。這些項目如未來實際執行，應另行記錄結果，不列作既有測試成果。

### 6.2 分階段導入計畫 (Implementation Plan)
1. **第一階段（已完成 Prototype）：** 已完成離線 Demo 與 Supabase 雲端雙模式原型；包含四個主頁籤、核心課程與社交流程、Supabase Schema／RLS／RPC 定案檔，以及 21 項 Demo 業務邏輯測試。雲端環境需由部署者提供 URL、Anon Key 並套用 Schema；目前測試結果不代表已完成雲端正式驗收或正式營運部署。
2. **第二階段（封閉試辦規劃）：** 待完成隱私權限補強、Supabase 雲端聯調、管理與檢舉處理流程、正式郵件服務、資料保存政策及試辦同意流程後，再選擇少量課程進行受控測試。
3. **第三階段（擴大評估）：** 依試辦的活躍、回覆、配對、檢舉與靜音指標，以及維運負荷和隱私檢核結果，評估是否擴大課程與使用者範圍；不得在缺少實際數據時宣稱覆蓋率或效益已達標。

### 6.3 Alpha / Beta 測試紀錄（更新於 2026-12-17）

#### Alpha 測試（自動化業務邏輯單元測試）

* **執行指令：** `npm test`（`node tests/domain.test.mjs`；使用記憶體替身模擬 `localStorage`）。
* **執行狀態：** 通過，Exit Code 0；21 項測試全數通過。
* **測試覆蓋：**
  1. **課表與衝堂互斥：** 重疊時段拒絕加課、不衝堂課程可加入、隨需建課後立即加入並回傳一致課程 ID。
  2. **敏感字與危機關懷：** 貼文標題／內文、留言、自介及聊天文字遮蔽；危機關鍵詞分類及優先序。
  3. **貼文與留言折疊：** 檢舉達 3 次或淨噓達 5 時折疊並保留內容。
  4. **配對與邀請：** 單方按讚為 `pending`、互讚為 `matched`；配對前不回傳 LINE／IG；涵蓋雙盲邀請及匿名留言者邀請。
  5. **聊天室與靜音：** 只有配對成員可送訊息、訊息持久化、加入新課後訊息保留，以及 `mute_list` 欄位和解除靜音行為。

**`npm test` 終端機輸出摘要：**

```text
PASS: 1. 衝堂互斥：加入重疊時段課程（TUE_8）應阻擋
PASS: 2. 正常加課：加入不衝堂課程（資料結構、晚間課）應成功
PASS: 3. 敏感字過濾：標題與內文敏感字皆自動遮蔽為 *** 且回傳 filtered=true
PASS: 4. 軟性折疊（檢舉 3 次）：自動折疊但保留原內容
PASS: 5. 軟性折疊（淨噓 >= 5）：連續按噓達閾值觸發折疊
PASS: 6. 移除雙盲配額上限：連續發送邀請不受 3 次限制
PASS: 7. 靜音折疊隔離：被靜音者發送邀請標記 is_muted=true
PASS: 8. 頭貼與個人資料更新：可修改 LINE、IG、頭貼、標籤並過濾自介敏感字
PASS: 9. 同意邀請解鎖：respondInvite(true) 後狀態轉為 matched 且解除 is_muted
PASS: 10. 危機關鍵詞分類檢測：精準識別 SELF_HARM / ABUSE / BULLYING 並忽略一般對話
PASS: 11. 危機關鍵詞優先序：同時命中多類時優先回傳最高風險分類（SELF_HARM > ABUSE > BULLYING）
PASS: 12. 留言跨頁持久化：匿名留言使用同串代號並遮蔽敏感詞
PASS: 13. 留言檢舉達標後自動折疊
PASS: 14. 聊天訊息持久化：只有配對成員可傳送並套用敏感字遮蔽
PASS: 15. Demo 靜音欄位與資料庫命名一致，解除後資料持久化更新
PASS: 16. 跨課配對狀態同步，聯絡方式只在 matched 時回傳
PASS: 17. 隨需建課後立即寫入課表並回傳相同 course_id
PASS: 18. 留言淨噓達標（>= 5）後自動折疊
PASS: 19. 加入新課程後，既有配對聊天室訊息應完整保留不遺失
PASS: 20. 單方卡片按讚時，接收方不誤顯示為已申請且未解鎖聯絡方式
PASS: 21. 針對討論串匿名留言者發起雙盲認識邀請

全部 21 項 TableMate 業務邏輯與安全檢測測試皆通過！
```

#### Beta 測試（兩台手機、兩組真實帳號雲端人工驗收）

* **環境：** 手機 A、手機 B；各自註冊並驗證一組 `@nccu.edu.tw` 或 `@g.nccu.edu.tw` 帳號；使用相同已部署網站與 Supabase 雲端環境。
* **雲端前置條件：** `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY` 已設定；`supabase/final_mvp_schema.sql` 已套用；雙方驗證信可正常收取；手機可同時維持網路連線。
* **測試目的：** 驗證跨裝置註冊、資料同步、雲端資料讀寫、RLS／RPC 權限及手機實際操作結果。
* **目前狀態：** AI 已完成離線 Demo 的直接測試與單元測試，但尚未取得雲端部署與兩組真實帳號，因此以下雲端 Beta 項目均不得自行標記為已通過。
* **狀態定義：**「已通過」表示兩台手機完整操作後兩端結果皆已觀察；「部分通過」表示僅驗證部分子項；「待補測」表示尚未執行雲端操作。

| 案例編號 | 測試情境 | 精確操作／預期結果 | 狀態與觀察 |
| :--- | :--- | :--- | :--- |
| **BETA-01** | 課程搜尋與衝堂阻擋 | 在課表開啟加課面板，手機先加入「系統分析與設計」，再嘗試加入「財務管理（測試衝堂用）」；預期衝堂阻擋。 | **待補測（雲端需兩台手機）**；離線 Demo 已由 AI 驗證重疊時段阻擋及正常加課邏輯，不代表雲端 RPC／RLS 已驗證。 |
| **BETA-02** | 課堂資訊卡與成員檢視 | 從已加入課程開啟資訊卡、展開成員、查看個人卡並直達討論串。 | **待補測（雲端需兩台手機）**；離線 Demo 已由 AI 驗證 UI 節點，不代表雲端課程成員查詢已驗證。 |
| **BETA-03** | 匿名發文、留言與敏感字遮蔽 | 在課程討論串以手機各發文／留言敏感字；預期匿名代號一致且文字遮蔽為 `***`。 | **待補測（雲端需兩台手機）**；離線 Demo 已由 AI 驗證遮蔽 UI，不代表雲端匿名 View／RPC／資料儲存已驗證。 |
| **BETA-04** | 折疊展開與危機關懷提示 | 嘗試讓貼文／留言達檢舉或淨噓門檻；輸入危機關鍵詞並確認資源提示。 | **待補測（雲端需兩台手機）**；離線 Demo 已由 AI 驗證折疊與危機詞分類，不代表雲端計數／權限已驗證。 |
| **BETA-05** | 單向按讚與雙向配對解鎖 | 手機 A 對手機 B 的同課成員按讚，手機 B 回讚；預期雙方配對並解鎖聯絡方式。 | **待補測（雲端需兩台手機）**；離線 Demo 已由 AI 驗證互讚狀態，不代表雲端邀請及欄位權限已驗證。 |
| **BETA-06** | 雙盲邀請與聊天室持久化 | 手機 A、B 從匿名貼文／留言雙盲配對並互傳訊息；預期跨裝置同步且重新整理後保留。 | **待補測（雲端需兩台手機）**；目前尚未測得跨裝置雲端狀態。 |
| **BETA-07** | 靜音折疊與私有備忘錄 | 手機 A 靜音手機 B 並設定備忘錄；確認名單、靜音夾、邀請紅點及解除靜音。 | **待補測（雲端需兩台手機）**；目前尚未測得跨裝置靜音資料及邀請折疊。 |

#### Beta 手動操作流程（兩台手機與雲端帳號）

**測試前置準備**

1. 部署者確認網站可由手機瀏覽器開啟，且環境使用 Supabase 雲端而非離線 Demo。
2. 手機 A 使用帳號 A 註冊並完成政大信箱驗證、密碼設定及個人資料。
3. 手機 B 使用帳號 B 依相同方式註冊、驗證及填寫個人資料。
4. 兩台手機確認相同課程可加入，例如先在兩台手機加入「系統分析與設計」。
5. 手機 A 設定 LINE／IG 測試資料；手機 B 設定另一組不同的 LINE／IG 測試資料。
6. 測試期間記錄手機型號、網站版本、帳號代號、操作時間、預期與實際結果；不要把真實驗證信、密碼或隱私聯絡資訊貼入文件。

**BETA-01 課程搜尋與衝堂阻擋**

1. 手機 A／B 分別進入「課表」並加入「系統分析與設計」。
2. 在加課搜尋框輸入「財務管理」，等待約 300ms 後確認出現「財務管理（測試衝堂用）」。
3. 嘗試加入此課程，確認手機顯示與已修課程重疊的衝堂提示。
4. 清除課表或選擇不衝堂課程，再確認正常課程可加入且課表立即更新。
5. 手機 B 刷新或重新開啟頁面，確認課表資料仍保留。

**BETA-02 課堂資訊卡與成員檢視**

1. 手機 A 在課表點選「系統分析與設計」。
2. 確認課堂資訊卡顯示教師、時段及課程代碼；展開課堂成員名單。
3. 找到手機 B 帳號並開啟個人資料卡，確認可以看到已公開的暱稱、系級、標籤及關係狀態。
4. 點「進入課堂討論串」，確認進入的是相同課程的雲端討論串。
5. 手機 B 可從課堂資訊卡或討論串確認手機 A 的成員／發言入口是否同步出現。

**BETA-03 匿名發文、留言與敏感字遮蔽**

1. 手機 A 進入「系統分析與設計」討論串。
2. 發布標題「雲端敏感字測試」，內容「這垃圾考題好難」。
3. 確認手機 A 顯示遮蔽後文字及敏感字提示。
4. 手機 B 刷新或重新載入討論串，確認能看到手機 A 的貼文，但不能看到作者真實帳號。
5. 手機 B 留言「這垃圾題目我也不會」，確認訊息在手機 B 顯示遮蔽，並在手機 A 刷新後可見。
6. 手機 A 看到手機 B 留言時，確認每人在此討論串使用固定匿名代號，而不顯示真實姓名或帳號。

**BETA-04 折疊展開與危機關懷提示**

1. 手機 B 在手機 A 的雲端留言上連續點 3 次「檢舉」，確認留言達門檻後折疊。
2. 手機 A／B 分別開啟「檢視」確認原文仍保留，再操作「重新折疊」。
3. 建立另一則測試留言，從不同操作或兩台手機累積淨噓達 5 次，確認留言折疊。
4. 在貼文或留言輸入「最近活著好累想消失」，確認畫面顯示緊急關懷資源 Banner。
5. 確認內容只作為前端關懷提示，不以通報、醫療判斷或危機處置完成為文案宣稱。

**BETA-05 單向按讚與雙向配對解鎖**

1. 手機 A 在「同課認識」找到手機 B，開啟個人資料卡並按「互讚認識」。
2. 確認手機 A 顯示「已申請」，配對成功前不得顯示手機 B 的 LINE／IG。
3. 手機 B 重整或重新進入「同課認識」，確認收到對手機 A 的回讚／待確認邀請。
4. 手機 B 回按或在「配對解鎖」同意配對。
5. 手機 A／B 分別確認關係變為「已認識」，聊天室出現在兩端並可查看對方 LINE／IG。
6. 手機 A／B 各複製一次測試 LINE／IG，確認揭露資料在配對後才出現。

**BETA-06 雙盲邀請與聊天室持久化**

1. 手機 A 在雲端討論串找到手機 B 發布的貼文或留言，點其匿名頭像。
2. 確認彈窗說明雙盲送出規則後，按「送出雙盲認識」。
3. 手機 B 重新載入或進入「配對解鎖」，確認待確認區出現匿名邀請。
4. 手機 B 按「同意並建立聊天室」。
5. 手機 A／B 分別進入新聊天室、傳送至少一則文字並確認兩端都可讀到。
6. 手機 A／B 分別關閉 App 或重新整理，再重新登入確認聊天室與訊息仍存在。
7. 確認配對成功後才揭露實名卡片及 LINE／IG，未配對時不顯示。

**BETA-07 靜音折疊與私有備忘錄**

1. 確認手機 A／B 已配對並有可用聊天室。
2. 手機 A 開啟與手機 B 的對話，點「靜音折疊」並輸入僅限本人可見的私有備忘錄。
3. 確認手機 A 的聊天室名單隱藏手機 B，對話不再列在一般名單。
4. 手機 A 進入「靜音夾」，確認手機 B、私有備忘錄及靜音邀請區可見。
5. 手機 B 嘗試從討論串或成員卡再次送出邀請給手機 A。
6. 手機 A 開啟「待確認」及「靜音夾」，確認新邀請進入靜音夾而不是觸發一般紅點。
7. 手機 A 在靜音夾操作「解除靜音」，確認名單恢復、私有備忘可移除。
8. 確認靜音只代表接收者整理名單與邀請，不宣稱能阻擋已配對訊息。

**Beta 雲端人工測試結果記錄表**

| 案例 | 測試者 A | 測試者 B | 測試日期／時間 | 手機／瀏覽器 | 狀態 | 實際結果／阻擋原因 | 截圖／錄影 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| BETA-01 |  |  |  |  | 待補測 |  |  |
| BETA-02 |  |  |  |  | 待補測 |  |  |
| BETA-03 |  |  |  |  | 待補測 |  |  |
| BETA-04 |  |  |  |  | 待補測 |  |  |
| BETA-05 |  |  |  |  | 待補測 |  |  |
| BETA-06 |  |  |  |  | 待補測 |  |  |
| BETA-07 |  |  |  |  | 待補測 |  |  |

#### 建置檢查與驗收界線

* **建置狀態：** `npm run build` 成功，Exit Code 0。
* **建置提醒：** 建置輸出指出 `package.json` 有重複 `"scripts"` key；產出的 JavaScript chunk 為 526.30 kB（gzip 148.25 kB），超過 500 kB 提醒門檻。
* **驗收界線：** Alpha 為離線 Demo 業務邏輯測試；AI 可直接驗證離線 Demo 的部分 UI 與操作，但兩台手機、兩組真實帳號的雲端 Beta 尚未執行。尚未驗證 Supabase 雲端 RPC／RLS、跨裝置同步、驗證信或外部使用者 UAT。

---

## 七、 期末 Prototype 展示規劃（置於簡報最開頭 3.5 分鐘）

以桌面版 E2E Demo 控制台及兩個離線展示帳號演示；畫面寬度達 900px 時控制台可快速切換帳號及重設 Demo 資料。建議三段操作合計約 3.5 分鐘：

1. **場景一（課表到課堂入口，約 60 秒）：** 登入展示帳號，展示週一至週五課表及 300ms 課程搜尋；開啟一門課的課堂資訊卡，展開成員、打開個人資料卡，再直達該課討論串。可用種子課程與重疊時段展示加課錯誤提示。
2. **場景二（匿名發問、回覆及安全回饋，約 75 秒）：** 在討論串匿名發問並新增留言，輸入測試敏感詞確認以 `***` 遮蔽；以 Demo 點擊累積檢舉或噓數，展示折疊提示及檢視／重新折疊；可輸入測試危機關鍵詞，展示關懷資源 Banner。避免將提示描述成自動通報。
3. **場景三（雙軌配對、聊天及靜音，約 75 秒）：** 由同課認識頁對成員按讚，透過控制台切換另一 Demo 帳號在「待確認」同意，確認解鎖後進入聊天室、查看配對資料及 LINE／IG；再展示靜音備忘錄、聊天室名單隱藏與靜音夾中的邀請。說明此機制是靜音折疊，不是訊息影子封鎖。

如雲端模式展示，需事先確認 Supabase Auth、Schema、Seed、RLS／RPC、驗證信與兩組帳號；核心展示建議使用離線 Demo，避免外部郵件或網路延遲影響流程。課堂資訊卡、成員卡及聊天室均為目前 UI 可操作的展示節點。

---

## 八、 給其他 AI Agent 的架構、協作說明與注意事項

後續協作者應以目前程式碼與 `supabase/final_mvp_schema.sql` 為準，先閱讀相關頁面、Repository 和測試，再提出局部變更；下列項目描述現行架構及需要維持的約束，不代表尚未存在的機制已完成。

### 8.1 技術棧與標準資料夾結構
* **前端：** React 18、Vite 5、Tailwind CSS 3、Lucide React；單頁 App 以 `App.jsx` state 切換頁籤，沒有 React Router。
* **雲端服務：** `@supabase/supabase-js` 2.x；Supabase Auth、PostgreSQL、RLS、View 與 RPC。前端使用 anon key；不得將 service-role key 放在瀏覽器。
* **測試：** Node.js 內建測試腳本與 `node:assert/strict`，目前無額外測試框架。
* **專案目錄（依目前檔案）：**
  ```text
  .
  ├── index.html
  ├── package.json
  ├── vite.config.js
  ├── tailwind.config.js
  ├── postcss.config.js
  ├── tests/
  │   └── domain.test.mjs
  ├── docs/
  │   ├── DEMO_DESIGN.md
  │   └── team/                 # 團隊工作與驗收文件
  ├── supabase/
  │   ├── final_mvp_schema.sql  # 定案 Schema、RLS、View、RPC、Seed
  │   └── schema.sql            # 早期 Schema；以定案檔為準
  └── src/
      ├── App.jsx               # 主殼層、四頁籤、全域課堂資訊卡
      ├── main.jsx              # React 入口與 AuthProvider
      ├── index.css
      ├── config/
      │   └── keywords.js       # 敏感詞與危機關懷詞表
      ├── context/
      │   └── AuthContext.jsx   # Demo／Supabase Auth、Profile
      ├── components/
      │   ├── MemberDetailModal.jsx
      │   ├── MobileTableMateApp.jsx # 備用／舊版行動 UI 元件
      │   ├── PhoneFrame.jsx    # 手機框與 E2E Demo 控制台
      │   ├── ProfileModal.jsx
      │   └── SafetyAlertBanner.jsx
      ├── lib/
      │   ├── demoStore.js      # localStorage Demo Repository 實作
      │   ├── safetyService.js  # 危機詞分類與關懷文案
      │   ├── supabaseClient.js # 唯一 Supabase Client
      │   ├── track1Repo.js     # 課程、貼文、留言、同課配對
      │   └── track2Repo.js     # 邀請、聊天室、靜音折疊
      └── pages/
          ├── CardMatchPage.jsx
          ├── ChatPage.jsx
          ├── CoursePage.jsx
          ├── LoginPage.jsx
          └── ThreadPage.jsx
  ```

### 8.2 開發協作與 5 大避坑注意事項
1. **雙模式一致：** 業務頁面透過 `track1Repo`／`track2Repo` 存取資料；若新增操作，應同時評估 Demo (`demoStore.js`) 與 Supabase RPC／Query 路徑，避免兩模式互動結果不同。Demo 資料由 `localStorage` 儲存，不會自動同步至雲端。
2. **Schema 變更需可重複套用：** 優先修改 `supabase/final_mvp_schema.sql`，提供相容既有資料的 `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`／遷移步驟，並在套用後執行 `NOTIFY pgrst, 'reload schema';` 重新載入 PostgREST Schema Cache。同步更新 Repo、Demo Store、測試及本文件 ERD；不要將 `schema.sql` 舊版當成現況。
3. **匿名與欄位最小權限：** 貼文／留言使用 `thread_tokens` 和匿名 View；不得在匿名畫面顯示對應的 `user_id`。新增雲端查詢時檢查 RLS、View 欄位和 RPC 權限，尤其注意現有 `users_read_all` 可讓已驗證用戶查詢全列（含聯絡方式）的限制；配對後才在 UI 顯示不是資料庫欄位隔離的替代品。只使用 anon key，不在前端使用 service-role key。
4. **靜音語意及狀態：** `mute_list` 欄位為 `muter_id`／`muted_id`／`private_memo`；`is_muted` 表示邀請進入靜音夾，不等同訊息阻擋、黑洞、推播抑制服務或 Shadowban。任何文案、RPC 或政策若改變此語意，須同步更新 Demo、測試和文件。
5. **介面層級與狀態回饋：** 維持頁面標頭 `z-30`、底部導覽 `z-20`、全域課堂資訊卡／模態 `z-[60]`、聊天室選單 `z-40` 的層級關係；新增浮層前檢查手機框、底部導覽與已開啟對話框的覆蓋。操作結果需呈現成功、錯誤或載入狀態，不以假成功取代 Repository 回傳。

另：`.env` 與部署環境金鑰不可提交版控；前端只設定 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_ANON_KEY`。正式環境必須限制網域、Auth 設定及資料庫政策並進行權限驗證。

### 8.3 省 Token 標準前置指令模板（開新對話直接貼上）
```text
你是一位資深全端工程師，正在協助我維護 TableMate 課伴（React 18 + Vite + Tailwind + Supabase JS）的既有 Prototype。

【協作規則】
1. 修改前先閱讀目標頁面、track1Repo.js／track2Repo.js、demoStore.js、相關測試與 supabase/final_mvp_schema.sql。
2. 以目前程式與定案 Schema 為準；不要假設存在 React Router、Realtime 推播、管理後台、每週配額或影子封鎖。
3. 新增業務功能時，同步檢查 Demo 與 Supabase 雙模式、錯誤／載入回饋、匿名欄位與 RLS 權限；聯絡方式僅應在配對後的介面流程揭露，並檢查雲端欄位權限。
4. Schema 有變更時提供可重複套用的 ALTER／遷移 SQL，並補上 NOTIFY pgrst, 'reload schema'; 同步更新資料存取層、測試與 README ERD。
5. 盡量局部修改並說明修改檔案與驗證結果；不得把未執行的雲端聯調、瀏覽器測試或資安檢查寫成已通過。

【共用架構】
- 主入口：src/App.jsx；四個頁籤：CoursePage、ThreadPage、CardMatchPage、ChatPage。
- 身分：src/context/AuthContext.jsx；Supabase 設定：src/lib/supabaseClient.js。
- 資料層：src/lib/track1Repo.js、src/lib/track2Repo.js、src/lib/demoStore.js。
- 安全提示：src/lib/safetyService.js、src/config/keywords.js、SafetyAlertBanner.jsx。
- 定案資料庫：supabase/final_mvp_schema.sql；測試：npm test（tests/domain.test.mjs）。

【本次唯一任務】
請在此填入單一、可驗收的任務範圍。
```

---

## 本次主要修訂對照清單

### 既有章節修訂重點
* **第一章：** 將產品價值由「影子封鎖／假黑洞」調整為現有同課按讚、雙盲邀請、靜音折疊與私有備忘錄；補入 `post_comments`、危機關懷提示及其實際限制。
* **第二章：** 對齊政大信箱固定後綴、密碼註冊及信箱驗證、OTP 備案、Onboarding、整週課表、課堂資訊卡、雙模式架構與四個頁籤；明確說明靜音不是訊息影子封鎖、雲端未做 Realtime、管理介面與 SMTP 等仍不在範圍。
* **第三章：** 移除未由程式支援的費用、服務等級、備份與效益承諾；補述原型已完成事項及資安限制。
* **第四章：** 更新課程與配對流程為實際 RPC／表名及 UI 狀態；新增註冊與首次登入流程圖，修正 Mermaid 節點及連線。
* **第五章：** 以定案 Schema 重繪 ERD，涵蓋 11 張實際資料表、欄位、鍵與關聯；移除不存在的 `BLOCK_LIST`、`THREADS_POSTS`、`MESSAGES`、`MATCHES_INVITES` 舊命名混用，改列 `posts`、`post_comments`、`matches_invites`、`match_messages`、`mute_list` 等實際名稱。
* **第六章：** 納入 `npm test` 執行結果與 21 項測試範圍，界定 Demo 單元業務邏輯測試和雲端／UI／E2E 測試的差異；第一階段改為已完成雙模式 Prototype。
* **第七章：** 將展示情境改為可操作的課表資訊卡、匿名發問留言及安全提示、同課配對／聊天室／靜音夾動線，利用現有 E2E Demo 控制台和切換帳號。
* **第八章：** 依 package 與實際目錄修正技術棧（移除 React Router、Realtime 已完成等錯誤描述），更新完整檔案樹、雙模式協作、Schema 遷移、匿名權限、靜音語意及 UI z-index 指引。

### 本次新增的子標題／章節與新增原因
* **2.3 雙模式執行架構（離線 Demo 與 Supabase 雲端）：** 說明 URL／Anon Key 開關、Demo 本機資料與雲端 Repo 路徑，避免將兩種模式及測試範圍混為一談。
* **2.4 安全與危機關懷防護機制：** 整理關鍵詞過濾、關懷提示、匿名資料路徑及現有 `users_read_all` 欄位權限限制，避免宣稱未實作的保護。
* **4.3 註冊驗證與首次登入 Onboarding 流程：** 補足實際登入、註冊、OTP 與個人資料流程。
* **文件末尾「本次主要修訂對照清單」：** 依需求逐章列出內容校正及新增章節理由，供期末提案書與簡報審稿對齊。
