# 我的薩提爾筆記：部署教學（GitHub＋瀏覽器版）

全程用瀏覽器完成，不用安裝任何軟體，也不用打指令。費用：GitHub 免費、Cloudflare 免費方案、Google 登入免費。

整個流程大約 30～40 分鐘，分成 6 步：

| 步驟 | 在哪裡做 | 做什麼 |
| --- | --- | --- |
| 1 | GitHub | 建立儲存庫，上傳網站檔案 |
| 2 | Cloudflare | 建立 D1 資料庫、建立資料表 |
| 3 | GitHub | 把資料庫 ID 貼進設定檔 |
| 4 | Cloudflare | 連接 GitHub，第一次部署，取得網址 |
| 5 | Google Cloud | 建立 Google 登入用的憑證 |
| 6 | Cloudflare | 填入三個密鑰，重新部署 |

> 小提醒：Cloudflare 和 Google 的後台介面偶爾會改版，按鈕名稱可能和這份說明略有不同，找意思相近的按鈕即可。如果是英文介面，括號裡附了英文名稱。

---

## 步驟 1：上傳到 GitHub

1. 打開 [github.com](https://github.com)，註冊並登入。
2. 右上角「＋」→「New repository」（新增儲存庫）。
   - Repository name：`satir-notes`
   - 選「Private」（私人），別人就看不到你的程式碼。
   - 其他保持預設，按「Create repository」。
3. 在新儲存庫的頁面，點「uploading an existing file」（上傳現有檔案）這行連結。
4. 把電腦上解壓縮後的 `satir-notes` 資料夾打開，**全選裡面的所有檔案和資料夾**（`public`、`functions`、`lib`、`README.md`、`wrangler.toml` 等），一起拖進瀏覽器的上傳區。
   - 注意：要拖「資料夾裡面的東西」，不是拖 `satir-notes` 資料夾本身。
   - 建議用 Chrome 或 Edge，拖曳資料夾比較穩定。
5. 等上傳清單跑完，按最下方綠色的「Commit changes」。
6. 確認：儲存庫首頁應該直接看到 `public`、`functions`、`lib` 三個資料夾和 `wrangler.toml`。如果只看到一個 `satir-notes` 資料夾，代表多包了一層，請刪掉重傳。

## 步驟 2：在 Cloudflare 建立資料庫

1. 打開 [dash.cloudflare.com](https://dash.cloudflare.com)，註冊並登入。
2. 左側選單：「儲存體與資料庫」（Storage & Databases）→「D1 SQL 資料庫」（D1 SQL Database）。
3. 按「建立資料庫」（Create Database）。
   - 名稱：`satir-notes`
   - 位置可保持預設，按「建立」。
4. 建好後會進到資料庫頁面。找到 **資料庫 ID**（Database ID，一長串像 `a1b2c3d4-....` 的文字），按旁邊的複製圖示，先貼到記事本備用。
5. 切到「主控台」（Console）分頁。
6. 回到 GitHub 你的儲存庫，點開 `schema.sql`，按右上角的複製圖示（Copy raw file），把全部內容複製起來。
7. 貼到 Cloudflare 主控台的輸入框，按「執行」（Execute）。
   - 如果一次執行出現錯誤，可以把每一段 `CREATE ...;` 分開，一段一段貼上執行。
8. 切到「資料表」（Tables）分頁，應該看到 4 個資料表：`users`、`sessions`、`records`、`login_attempts`。

## 步驟 3：把資料庫 ID 貼進設定檔

1. 回到 GitHub 儲存庫，點開 `wrangler.toml`。
2. 按右上角的鉛筆圖示（Edit this file）。
3. 找到這一行：
   ```
   database_id = "PASTE-YOUR-DATABASE-ID-HERE"
   ```
   把 `PASTE-YOUR-DATABASE-ID-HERE` 換成步驟 2 複製的資料庫 ID（保留前後的雙引號）。
4. 按右上角綠色的「Commit changes...」，再按一次「Commit changes」。

## 步驟 4：在 Cloudflare 連接 GitHub，第一次部署

1. Cloudflare 左側選單：「Workers 和 Pages」（Workers & Pages）。
2. 按「建立」（Create）→ 選「Pages」分頁 →「匯入現有的 Git 存放庫」（Import an existing Git repository）。
3. 選「GitHub」，按「連線 GitHub」。GitHub 會跳出授權頁：
   - 選「Only select repositories」，只勾 `satir-notes`，再按「Install & Authorize」。
4. 回到 Cloudflare，選 `satir-notes` 儲存庫，按「開始設定」（Begin setup）。
5. 設定組建（Build settings）：
   - 專案名稱：`satir-notes`（會決定網址，例如 `satir-notes.pages.dev`；如果名稱被用過，Cloudflare 會自動加上幾個字）
   - 生產分支：`main`
   - 架構預設（Framework preset）：**無**（None）
   - 組建命令（Build command）：**留空**
   - 組建輸出目錄（Build output directory）：`public`
6. 按「儲存並部署」（Save and Deploy），等 1～3 分鐘。
7. 完成後畫面會顯示網址，例如 `https://satir-notes.pages.dev`。**把這個網址記下來**，下一步會用到。
8. 打開網址，首頁應該可以看到了。這時「產生個人代碼」還不能用，要等步驟 6 完成。

## 步驟 5：建立 Google 登入憑證

1. 打開 [console.cloud.google.com](https://console.cloud.google.com)，用你的 Google 帳號登入。
2. 上方「選取專案」→「新增專案」，名稱填「我的薩提爾筆記」，按「建立」。建立後確認上方已切換到這個專案。
3. 左側選單：「API 和服務」→「OAuth 同意畫面」（新版介面叫「Google Auth Platform」→「品牌」）。
   - 應用程式名稱：我的薩提爾筆記
   - 使用者支援電子郵件：選你的 Email
   - 目標對象／使用者類型：**外部**（External）
   - 開發人員聯絡資訊：填你的 Email
   - 一路按「繼續」或「儲存」完成。
4. 找到「目標對象」（Audience）或「發布狀態」，按「發布應用程式」（Publish app），讓所有人都能登入。本站只用 `openid`、`email`、`profile` 三個基本權限，通常不需要等 Google 審查。
5. 左側：「用戶端」（Clients），或舊版的「憑證」→「建立憑證」→「OAuth 用戶端 ID」。
   - 應用程式類型：**網頁應用程式**
   - 名稱：薩提爾筆記
   - 已授權的重新導向 URI：按「新增 URI」，填入
     ```
     https://你的網址.pages.dev/api/auth/google/callback
     ```
     例如 `https://satir-notes.pages.dev/api/auth/google/callback`（要和步驟 4 的網址完全一樣，結尾不要多斜線）。
   - 按「建立」。
6. 畫面會顯示 **用戶端 ID** 和 **用戶端密鑰**，兩個都複製到記事本。用戶端密鑰之後可能看不到完整內容，請現在就存好。

## 步驟 6：填入密鑰，重新部署

1. 先準備一串隨機文字當 `APP_SECRET`：
   - 打開 [這個網址](https://www.random.org/strings/?num=2&len=20&digits=on&upperalpha=on&loweralpha=on&unique=on&format=html&rnd=new)，把產生的兩串接在一起，得到 40 個字元。
   - 或自己隨意亂打 40 個以上的英文字母和數字。
   - **這串文字設定後不要再改**，改了之後所有人的個人代碼和登入狀態都會失效。請另外存一份。
2. Cloudflare：「Workers 和 Pages」→ 點 `satir-notes` 專案 →「設定」（Settings）→「變數和密鑰」（Variables and Secrets）。
3. 在「生產」（Production）環境，按「新增」（Add），新增以下三個，類型都選 **密鑰**（Secret）：

   | 變數名稱 | 值 |
   | --- | --- |
   | `GOOGLE_CLIENT_ID` | 步驟 5 的用戶端 ID |
   | `GOOGLE_CLIENT_SECRET` | 步驟 5 的用戶端密鑰 |
   | `APP_SECRET` | 剛才準備的 40 個字元 |

   變數名稱要一字不差，全部大寫。按「儲存」。
4. 重新部署讓設定生效：專案頁面 →「部署」（Deployments）分頁 → 最上面那一筆右邊的「⋯」→「重試部署」（Retry deployment）。
5. 等 1～3 分鐘，打開你的網址測試：
   - 「登入」→「產生一組新代碼」：會顯示 12 碼代碼。
   - 做一個練習到最後一步，看到「已存入我的紀錄」。
   - 登出後按「用 Google 帳號繼續」，能回到網站並顯示「我的帳號」。

三項都成功就完成了！

---

## 之後怎麼更新網站

在 GitHub 改檔案（鉛筆圖示）或上傳新檔案，按「Commit changes」後，Cloudflare 會自動重新部署，大約 1～3 分鐘後網站就更新了。

常改的檔案：

- 練習內容（故事、示範對話、選項）：`public/assets/practices.js`
- 文章：`public/assets/articles.js`
- 顏色和字體：`public/assets/style.css`

修改前建議先在 GitHub 下載一份備份。改壞了也可以在 Cloudflare「部署」分頁，對之前的版本按「⋯」→「回復到此部署」（Rollback）。

## 常見問題

**部署失敗，記錄裡有 `database_id` 或 `D1` 的錯誤**
步驟 3 的資料庫 ID 沒貼對。回 GitHub 檢查 `wrangler.toml`，ID 要在雙引號裡、前後沒有空白。

**按「產生一組新代碼」出現「伺服器發生錯誤」**
通常是 `APP_SECRET` 沒設定，或設定後沒有重新部署。檢查步驟 6。

**Google 登入出現 `redirect_uri_mismatch`**
步驟 5 的重新導向 URI 和實際網址不一致。打開 Google 憑證，確認網址完全相同，包括 `https://` 和結尾的 `/api/auth/google/callback`。

**Google 登入出現「這個應用程式未經驗證」或只有自己能登入**
步驟 5 的第 4 點還沒「發布應用程式」，應用程式仍在測試模式。

**練習時顯示「已存入」，但我的紀錄是空的**
可能在不同瀏覽器或裝置登入了不同帳號。用同一個 Google 帳號或同一組個人代碼登入即可。

---

## 資料夾說明

```
public/            網站頁面與 assets（樣式、腳本、練習內容、文章）
functions/api/     後端 API（登入、紀錄）
lib/server.js      後端共用工具
schema.sql         D1 資料表
wrangler.toml      Cloudflare 設定
```

## 第二、三階段預留

- 新練習：在 `practices.js` 加一筆並加進 `PRACTICE_ORDER`，再到 `lib/server.js` 的 `PRACTICES` 加上它的 id。
- 新文章：在 `articles.js` 加一筆。
- 工具地圖的「即將推出」清單在 `practices.js` 的 `FUTURE_TOOLS`。
- 將來有自己的網域和付費方案時，可以再加上 Email 登入；現有帳號與紀錄不受影響。

## 附錄：用指令部署（進階）

會用終端機的話，也可以安裝 Node.js 後執行：

```bash
npm install
npx wrangler login
npx wrangler d1 create satir-notes          # 把 database_id 貼進 wrangler.toml
npx wrangler d1 execute satir-notes --remote --file schema.sql
npx wrangler pages deploy
```

本機測試：複製 `.dev.vars.example` 為 `.dev.vars` 並填入 `APP_SECRET`，執行 `npx wrangler d1 execute satir-notes --local --file schema.sql` 和 `npx wrangler pages dev`，打開 `http://localhost:8788`。

## 聲明

本站為心理教育內容，未經專業審閱，不能取代諮商或治療。
