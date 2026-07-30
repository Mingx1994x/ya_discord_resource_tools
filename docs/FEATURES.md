# 功能清單

專案骨架仍是 express-generator 產生，另外實作了 Discord OAuth 第三方登入與 GIF 個人收藏庫（Phase 1）。以下記錄各功能的行為描述，供後續替換/擴充時參考現況。

## 首頁（`GET /`）— 已完成（scaffold placeholder）

- **檔案**：`routes/index.js` + `views/index.jade`
- **行為**：無查詢參數、無 request body。呼叫 `res.render('index', { title: 'Express' })`，`views/index.jade` 會 extends `views/layout.jade`，輸出 `<h1>Express</h1>` 與 `<p>Welcome to Express</p>`。
- **回應格式**：`text/html`，非 JSON。
- **錯誤情境**：目前沒有任何條件分支會導致錯誤；若 view 渲染失敗（例如 jade 語法錯誤），會被 Express 預設機制丟給 `app.js` 底部的錯誤處理 middleware，回傳 JSON `{ status: "error", message }`（而非渲染 `views/error.jade`，見 [ARCHITECTURE.md](./ARCHITECTURE.md#api-路由總覽) 的統一回應格式說明；此路由成功時仍為 HTML，僅錯誤路徑走 JSON）。
- **後續**：這是預設首頁，尚未決定實際產品用途（例如 API 服務通常首頁只回傳健康檢查資訊，或直接不需要此頁面）。

## 測試端點（`GET /test`）— 已完成（scaffold placeholder）

- **檔案**：`routes/test.js`
- **行為**：無查詢參數、無 request body。直接 `res.send('respond with a resource')`。
- **回應格式**：純文字字串，`Content-Type` 由 Express 依內容自動判定為 `text/html; charset=utf-8`（並非 JSON API 格式）。
- **錯誤情境**：無任何錯誤處理邏輯，因為沒有可能失敗的操作。
- **後續**：這是 express-generator 預設 `users` 路由改名而來的殘留範例端點，不對應任何實際「使用者」或「測試」邏輯，未來若不需要應直接移除或替換為真正的功能路由。

## Discord OAuth 登入 — 已完成

- **檔案**：`routes/auth.js` + `config/passport.js` + `lib/discordOAuthStateStore.js` + `lib/discordUserService.js` + `lib/jwt.js` + `lib/prisma.js` + `middlewares/requireAuth.js` + `prisma/schema.prisma`
- **技術選型**：PostgreSQL + Prisma、passport + passport-discord-auth、JWT（httpOnly cookie，不使用 `passport.session()`）。選型討論筆記：[`docs/notes/session-vs-jwt.md`](./notes/session-vs-jwt.md)、[`docs/notes/oauth-manual-vs-passport.md`](./notes/oauth-manual-vs-passport.md)（僅本機保存，不進版控）。

### `GET /auth/discord`

- **行為**：無查詢參數、無 request body。呼叫 `passport.authenticate('discord', { session: false })`，導向 Discord OAuth2 授權頁；同時設定 `discord_oauth_state` cookie（隨機值，5 分鐘過期，`httpOnly`），供 callback 驗證 CSRF `state`。
- **回應格式**：`302` 重新導向，`Location` 指向 `https://discord.com/api/oauth2/authorize?...`。
- **錯誤情境**：`DISCORD_CLIENT_ID`／`DISCORD_CLIENT_SECRET` 未設定時，導向的 URL 會帶入空值，Discord 端會回應錯誤（不是本服務主動偵測）。

### `GET /auth/discord/callback`

- **行為**：無查詢參數（由 Discord 帶 `code`／`state`）。`passport.authenticate('discord', { session: false, failureRedirect: '/' })` 驗證 `state`（比對 `discord_oauth_state` cookie）、用 `code` 換 access token、取得 Discord profile，接著在 verify callback 內以 `discordId` 為鍵 `upsert` `User` 資料表。成功後簽發 JWT（payload：`{ sub, discordId, username }`）寫入 `token` cookie，導向 `REDIRECT_URL`（前端頁面，例如 `/admin/gifs`）。
- **回應格式**：`302` 重新導向。
- **錯誤情境**：`state` 不符或 cookie 遺失 → passport 驗證失敗 → `failureRedirect: '/'`（導回首頁，不會有明確錯誤訊息，屬已知限制）；Discord 回傳的 code 交換失敗、或 Prisma upsert 失敗 → `next(err)` 交由共用錯誤 middleware 處理。

### `GET /auth/logout`

- **行為**：無查詢參數、無 request body。清除 `token` cookie。
- **回應格式**：JSON `{ "status": "success" }`。
- **錯誤情境**：無（冪等操作，即使原本沒有登入也會回傳成功）。

### `GET /auth/me`

- **行為**：無查詢參數、無 request body。需帶有效 `token` cookie；`middlewares/requireAuth.js` 驗證通過後，依 JWT payload 的 `sub`（`User.id`）查詢 Postgres，回傳完整使用者資料（重查資料庫而非直接回傳 JWT payload，用於同時驗證「JWT 有效」與「資料庫有寫入」）。
- **回應格式**：JSON `{ "status": "success", "data": { "user": { "id", "discordId", "username", "discriminator", "globalName", "avatar", "email", "createdAt", "updatedAt" } } }`。
- **錯誤情境**：無 `token` cookie 或 token 無效/過期 → `401` JSON `{ "status": "failed", "message": "Not authenticated" }` 或 `{ "status": "failed", "message": "Invalid or expired token" }`；JWT 有效但對應使用者已被刪除 → `404` JSON `{ "status": "failed", "message": "User not found" }`。

## GIF 個人收藏庫（Phase 1）— 已完成

- **檔案**：`routes/gifs.js` + `routes/categories.js` + `middlewares/requireAuth.js` + `middlewares/zodValidate.js` + `lib/prisma.js` + `lib/response.js` + `prisma/schema.prisma`（`Gif`/`Category`/`GifFavorite` model，`User` 新增 `role` 欄位）
- **背景**：Discord 官方的 GIF 收藏／星號功能沒有對應的 API 可供第三方存取（本專案只做過 OAuth2 登入，從未建立 Bot，見 [`docs/notes/discord-developer-portal-setup.md`](./notes/discord-developer-portal-setup.md)），故自建可分類的個人 GIF 庫。所有端點都需要登入（`requireAuth`）。

### `POST /gifs`

- **行為**：body 經 `zod` 驗證（`middlewares/zodValidate.js` 的 `validateBody`）：`name`、`gifUrl` 必填非空字串，否則 `400`；可選填 `categories`（字串陣列），**若帶了 `categories`，陣列中任一元素不是 trim 後非空的字串就整個請求 `400`**（例如混入數字、空字串）。通過驗證後，`categories` 陣列內合法字串之間的去重仍由 `normalizeCategoryNames` 處理。同一個 transaction 內建立 `Gif`（`creatorId` 為目前使用者）與對應的 `GifFavorite`，`categories` 依 `(userId, name)` upsert（沒有分類會自動建立，同名分類會沿用）。**若沒帶 `categories` 或清理後為空陣列，自動掛上目前使用者的預設分類**（`Category.isDefault`，可透過 `PATCH /categories/:id/default` 自訂；預設是「未分類」），讓建立 GIF 可以完全不填分類就送出。
- **回應格式**：`201`，JSON `{ "status": "success", "data": { "favorite": { "id", "userId", "gifId", "addedAt", "gif": {...}, "categories": [...] } } }`。
- **錯誤情境**：`name`/`gifUrl` 缺漏或空白、或 `categories` 陣列含非法元素 → `400`；未登入 → `401`。

### `GET /gifs`

- **行為**：列出目前使用者的收藏庫，依 `addedAt` 新到舊排序。可帶 `?category=<name>` 篩選只回傳掛有該分類的項目（同一支 GIF 若同時掛多個分類，會出現在每個分類各自的篩選結果裡；此查詢參數不做格式驗證，純字串比對）。
- **回應格式**：JSON `{ "status": "success", "data": { "favorites": [{ "id", "gif": {...}, "categories": [...], ... }] } }`；找不到符合條件的項目回傳空陣列，不是錯誤。
- **錯誤情境**：未登入 → `401`。

### `GET /gifs/:id`

- **行為**：`:id` 為 `Gif.id`，經 Zod 驗證須為合法 UUID 格式（否則 `400`，修掉舊版直接讓 Prisma 對非法 UUID 丟出未分類 500 的問題）。取得單一 GIF 詳細資料，須為目前使用者收藏庫內的項目。
- **回應格式**：JSON `{ "status": "success", "data": { "favorite": {...} } }`。
- **錯誤情境**：`:id` 非合法 UUID 格式 → `400`；存在但不屬於目前使用者、或不存在 → `404`；未登入 → `401`。

### `PATCH /gifs/:id`

- **行為**：`:id` 經 Zod 驗證須為合法 UUID（否則 `400`）；body 經 Zod 驗證，`name`/`gifUrl`/`isPublished`/`categories` 皆選填（空物件 `{}` 仍是合法的 no-op），只更新有帶的欄位；若帶 `categories` 則**整批取代**目前的分類（非增量新增/移除，陣列元素驗證規則同 `POST /gifs`），清理後為空陣列時會自動掛上目前使用者的預設分類（與 `POST /gifs` 一致，每支 GIF 至少保留一個分類）。僅建立者（`gif.creatorId`）可操作。`isBlocked` 不在可寫欄位清單內，即使 body 帶了也會被忽略。
- **回應格式**：JSON `{ "status": "success", "data": { "favorite": {...} } }`（更新後的完整資料）。
- **錯誤情境**：`:id` 非合法 UUID、或 body 型別不符（例如 `isPublished` 不是布林值）→ `400`；Gif 不存在 → `404`；非建立者操作 → `403`；未登入 → `401`。

### `DELETE /gifs/:id`

- **行為**：`:id` 經 Zod 驗證須為合法 UUID（否則 `400`）。刪除該 Gif，僅建立者可操作。DB 層 cascade 刪除對應的 `GifFavorite` 與分類關聯（隱藏 join table），`Category` 本身不受影響（分類是使用者獨立管理的資源）。
- **回應格式**：JSON `{ "status": "success" }`（無 `data`，與舊版 `{ "success": true }` 不同）。
- **錯誤情境**：`:id` 非合法 UUID → `400`；Gif 不存在 → `404`；非建立者操作 → `403`；未登入 → `401`。

### `GET /categories`

- **行為**：列出目前使用者名下所有分類（預設分類 `isDefault: true` 排最前面，其餘依名稱字母排序），供前端下拉/自動完成使用。分類本身沒有獨立的建立/改名/刪除端點——建立/更新 GIF 時帶分類名稱即自動建立或沿用既有分類。每個使用者登入時（`lib/discordUserService.js` 的 `upsertDiscordUser`）都會自動 upsert 一筆「未分類」分類，所以即使還沒建立任何 GIF，這裡也會至少回傳這一筆；回傳的每筆分類都帶 `isDefault`，同時間恰好一筆為 `true`（不一定是「未分類」——使用者可透過 `PATCH /categories/:id/default` 改成任一分類）。
- **回應格式**：JSON `{ "status": "success", "data": { "categories": [{ "id", "name", "userId", "isDefault", "createdAt" }] } }`。
- **錯誤情境**：未登入 → `401`。

### `PATCH /categories/:id/default`

- **行為**：`:id` 經 Zod 驗證須為合法 UUID（否則 `400`）。把 `:id` 指定的分類設為目前使用者的預設分類——之後 `POST /gifs`／`PATCH /gifs/:id` 沒帶分類時就會 fallback 到這一筆，不再固定是「未分類」。同一個 transaction 內先把該使用者原本 `isDefault: true` 的分類取消，再把指定分類設為 `true`，確保永遠只有一筆是預設。僅該分類擁有者可操作。
- **回應格式**：JSON `{ "status": "success", "data": { "category": {...} } }`（更新後的分類，`isDefault: true`）。
- **錯誤情境**：`:id` 非合法 UUID → `400`；分類不存在 → `404`；分類存在但不屬於目前使用者 → `403`；未登入 → `401`。

## OpenAPI 文件 — 已完成

- **檔案**：`openapi/registry.js` + `openapi/schemas.js` + `openapi/document.js` + `lib/schemas.js` + `scripts/validate-openapi.js`，`routes/auth.js`／`routes/gifs.js`／`routes/categories.js` 新增 `registerPath` 呼叫，`app.js` 掛載 `/openapi.json`、`/api-docs`。
- **技術選型**：`@asteasolutions/zod-to-openapi`（從既有 Zod schema 產生 OpenAPI 文件）、`swagger-ui-express`（互動式文件頁面）、`swagger-parser`（驗證產生的文件），皆為使用者指定。技術細節見 [ARCHITECTURE.md「OpenAPI 文件」](./ARCHITECTURE.md#openapi-文件)。
- **背景**：`/auth`、`/gifs`、`/categories` 的 API 規格原本只存在於 `docs/ARCHITECTURE.md` 的文字表格與程式碼本身，沒有機器可讀、可互動測試的文件；本功能讓既有的 Zod 驗證 schema 直接成為文件來源（單一事實來源），同時抽出 `lib/schemas.js` 消除 `routes/gifs.js`／`routes/categories.js` 原本重複定義的 `idParamsSchema`。

### `GET /openapi.json`

- **行為**：無查詢參數、無 request body。回傳 `openapi/document.js` 在模組載入時建立好的 OpenAPI 3.0.0 文件物件。公開，不限制存取。
- **回應格式**：JSON，符合 OpenAPI 3.0 規格（`openapi`/`info`/`paths`/`components.schemas` 等欄位）。
- **錯誤情境**：無（文件在伺服器啟動時就已建立完成；若 schema/registerPath 定義有誤，會在啟動階段丟出例外導致伺服器無法啟動，不會有「執行期才發現文件損壞」的情況）。

### `GET /api-docs`

- **行為**：無查詢參數、無 request body。由 `swagger-ui-express` 讀取 `openApiDocument` 渲染互動式文件頁面，含「Try it out」可直接送出請求（同源，會自動帶上 `token` httpOnly cookie）。公開，不限制存取。
- **回應格式**：`text/html`（Swagger UI 頁面），底下另有數個靜態資源子路徑（JS/CSS）。
- **錯誤情境**：無。

- **收錄範圍**：`/auth/me`、`/auth/logout`、`/gifs`（含 `:id` 的四個端點）、`/categories`（含 `:id/default`）完整收錄；`GET /auth/discord`、`GET /auth/discord/callback` 收錄但只標註 summary/description 與 `302` 回應（瀏覽器導向流程，Try it out 無法完成真實登入）；`/`、`/test`（非 JSON scaffold）不收錄。
- **驗證方式**：`pnpm run openapi:validate`（`scripts/validate-openapi.js`，用 `swagger-parser` 驗證文件符合 OpenAPI 3.0 schema）於本機手動執行，尚未接入啟動流程或 CI（專案目前無測試框架/CI，見 [TESTING.md](./TESTING.md)）。
- **靜態文件匯出**：`pnpm run openapi:generate`（`scripts/generate-openapi.js`）把文件寫成靜態檔案 `ya-resource-app-b2e/openapi.json`，不需啟動伺服器即可取得目前文件內容；輸出位置暫定，尚未決定是否加入版控。

## Postman 匯出 — 已完成

- **檔案**：`scripts/export-postman.js` + `scripts/mint-test-token.js`，`package.json` 新增 `postman:export`／`mint-token` script，新增 `postman/`（`.gitignore`，本機產物不進版控）。
- **技術選型**：`openapi-to-postmanv2`（`^6.3.2`，Postman 官方 OSS，使用者指定），把既有的 `openapi/document.js` 轉成 Postman Collection v2.1，取代原本只能在 Postman App 手動 Import 一次、無法版控分享的做法。技術細節見 [ARCHITECTURE.md「Postman 匯出」](./ARCHITECTURE.md#postman-匯出)。
- **背景**：`/openapi.json`、`/api-docs` 已經有機器可讀的 API 文件，但實際拿去 Postman 測試時，每次都要重新手動 Import，且無法把「已經設定好、可直接用」的狀態分享給未來可能加入的協作者。

### `pnpm run postman:export`

- **行為**：呼叫 `buildOpenApiDocument()`，覆寫文件副本的 `servers` 為 `{{baseUrl}}`，轉換後對每個 request 的 auth 設定做後處理（詳見下方「已知限制」），寫成 `postman/collection.json`。
- **已知限制與修正**：`openapi-to-postmanv2` 把 `cookieAuth`（`in: cookie` 的 apiKey scheme）轉成 Postman 的 `apikey` auth 且固定 `in: header`，實際會送出一個叫 `token` 的 header 而非 `Cookie` header，跟 `requireAuth` 讀 `req.cookies.token` 對不上，直接用會全部 `401`。已在 script 內後處理修正：拔掉每個 request 錯誤的 `auth` 設定，改用 collection 層級的 `prerequest` script 呼叫 Postman 內建的 `pm.cookies.jar().set(...)`，把 environment 的 `token` 變數設成 `baseUrl` 網域下的 cookie，效果等同真的登入過。
- **手動驗證**：用 curl 帶 `Cookie: token=<mint-token 產生的 JWT>` 對 `GET /auth/me`、`GET /gifs`、`GET /categories` 皆回 `200` 且資料正確，不帶 cookie 則回 `401`，確認 collection 依賴的底層驗證機制正確無誤。

### `postman/environment.json`

- **行為**：手刻（非轉換產生），只涵蓋本機開發，內含 `baseUrl`（`http://localhost:3000`）與 `token`（預設空字串，由 `mint-token` 產生的 JWT 手動貼入）兩個變數。

### `pnpm run mint-token [discordId]`

- **行為**：直接呼叫 `lib/jwt.js` 的 `signToken()`，對資料庫裡一個真實存在的 `User`（帶 `discordId` 參數則指定使用者，否則取 `prisma.user.findFirst()`）簽發合法 JWT 並印出，貼進 Postman environment 的 `token` 變數即可測試需要登入的端點，不必每次都開瀏覽器走一次 Discord OAuth。
- **已知限制**：僅供本機開發使用，能對資料庫裡任何一個使用者簽出合法 token（等同取得該使用者完整權限），**絕不可對正式環境（Render）的 `JWT_SECRET` 執行**；需要本機 Postgres 已啟動，且至少有一名使用者透過 `/auth/discord` 登入過。

## f2e：登入頁與後台管理頁畫面骨架 — 已完成

- **檔案**：`src/router.tsx`（路由，plain object router）、`src/pages/LoginPage.tsx`、`src/layouts/AdminLayout.tsx`、`src/components/app-sidebar.tsx`、`src/pages/admin/GifLibraryPage.tsx`、`src/components/gif-library/{category-tag-bar,gif-card,gif-manage-dialog}.tsx`、`src/components/app-toaster.tsx`、`src/components/icons/discord-icon.tsx`、`src/lib/discord.ts`
- **技術選型**：Tailwind CSS v4 + shadcn/ui（preset: `nova`，base color: `neutral`，另新增 `avatar`、`dialog`、`alert-dialog`、`badge`、`checkbox`、`sonner` 元件）+ react-router-dom v7，詳見 [ARCHITECTURE.md](./ARCHITECTURE.md#前端ya-resource-app-f2e)。`sonner` 元件由 shadcn CLI 產生時預設吃 `next-themes` 的 `useTheme()`（Next.js 慣例），但本專案是 Vite + 自訂 `src/hooks/use-theme.ts`，並沒有掛 `next-themes` 的 Provider；為了不手動改 CLI 產生的 `src/components/ui/sonner.tsx`（見 CLAUDE.md 規則），另包一層 `src/components/app-toaster.tsx`，改讀專案自己的 `useTheme()` 並以 prop 覆蓋掉 `Toaster` 內部的 `next-themes` 讀值。
- **行為**：
  - `/login`：置中卡片，標題「登入」置中；由上而下依序為靜態帳號密碼表單（`onSubmit` 僅 `preventDefault`，無實際邏輯——後端目前無本機帳密機制）、分隔線「或」、「使用 Discord 登入」按鈕——已串接，`Button asChild` 包一個 `<a href={discordLoginUrl}>`（`src/api/auth.ts`），點擊會整頁導向 `GET /auth/discord`（瀏覽器導向的 OAuth flow，不是 XHR）。
  - `/admin/gifs`：後台管理頁，左側為可收合展開的側邊欄（shadcn `sidebar`，`collapsible="icon"`，收合狀態以 cookie 記憶）；頂部標題收合時顯示 `LayoutDashboard` icon（展開時顯示「後台管理」文字），導覽項目僅「GIF 收藏庫」一項；側邊欄 Footer 呼叫 `useMe()`（`src/hooks/api/use-auth.ts`）顯示登入者的 Discord 頭像（`getDiscordAvatarUrl`，`src/lib/discord.ts`，組 `https://cdn.discordapp.com/avatars/{discordId}/{avatar}.png`，沒有頭像時 `AvatarFallback` 顯示暱稱首字）與暱稱（`globalName ?? username`），收合時只剩頭像；載入中顯示 `Skeleton` 佔位，`useMe()` 失敗（未登入）時靜默不顯示這一列。「登出」項目改呼叫真正的 `useLogout()`（`GET /auth/logout`），成功後才 `navigate('/login')`，處理中 `disabled` 避免重複點擊。主內容區為 GIF 收藏庫：
    - **分類 Tags 篩選列**（`CategoryTagBar`）：依 `useCategories()` 動態渲染「全部」+ 使用者名下每個分類（依 `GET /categories` 回傳資料渲染，不寫死分類名稱字串；後端已將預設分類排最前面，前端不額外排序）一顆按鈕，點擊切換 `useGifs(category)` 的 `?category=` 篩選；篩選狀態同步到瀏覽器網址（`GifLibraryPage` 用 `react-router-dom` 的 `useSearchParams()` 取代原本的 `useState`，選了分類會變成 `/admin/gifs?category=<name>`，「全部」則移除該參數），可分享連結、重新整理後也會還原篩選狀態；接著一顆「+」按鈕目前僅 `toast.info` 提示「分類建立功能尚未串接後端 API」，不送出任何 request（後端目前沒有 `POST /categories`，見下方「尚未開發」）；尾端一顆齒輪（`SettingsIcon`）按鈕開啟「設定預設分類」`Dialog`（`DefaultCategoryDialog`），列出所有分類，目前預設的一筆標示 `CheckIcon` 且不可點，點擊其他分類呼叫 `useSetDefaultCategory()`（`PATCH /categories/:id/default`），成功後 `invalidateQueries` 讓 Modal 清單、Tags 篩選列（依 isDefault 排序）都即時反映最新的預設分類。按鈕視覺分四個層級（`getTagButtonVariant` helper，皆用 `Button` 既有 variant 表達，不新增 CSS）：已選擇（`default`，實心）> 預設分類且未選擇（`secondary`，實心次要色）> 「全部」且未選擇（`outline`，僅邊框）> 其他未選擇的分類（`ghost`，無邊框/底色）。
    - **3 欄 GIF 卡片**（`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`，`GifCard`）：每張卡片顯示縮圖（`<img src={gif.gifUrl}>`）、標題、目前分類 `Badge`、複製連結按鈕（`navigator.clipboard.writeText(gif.gifUrl)` + toast）、管理按鈕（直排三點 `EllipsisVerticalIcon`，開啟 `GifManageDialog`）。一支 GIF 可能同時掛多個分類，`GifCard` 接收 `activeCategory`（即 `GifLibraryPage` 目前的 `selectedCategory`）：跟目前篩選分類同名的 Badge 疊加 `ring-2 ring-primary` 亮外框（`ring` 走 box-shadow 不佔版面空間，不影響 Badge 尺寸），標示「這張卡片是因為哪個分類被篩進來的」；沒有篩選時所有 Badge 皆維持原樣不特別標示。
    - **管理 Modal**（`GifManageDialog`）：可編輯名稱、勾選/新增分類標籤（新分類名稱透過既有 `PATCH /gifs/:id` 對未知分類名稱自動 upsert 建立的行為加入，不需要新 API），按下「儲存」整批送出 `PATCH /gifs/:id`；「刪除收藏」按鈕經 `AlertDialog` 二次確認後呼叫 `DELETE /gifs/:id`。分類勾選清單中「未分類」與其他分類互斥（純前端 UI 邏輯，比對名稱字串 `'未分類'`）：勾選「未分類」會自動清空其他勾選，勾選任一其他分類則自動取消「未分類」，其餘分類彼此仍可自由複選；後端 `categories` 陣列本身沒有此限制，歷史資料若已同時存在也不會被自動修正。
    - 載入中以 `Skeleton` 佔位卡片顯示；無資料時顯示空狀態文案（依是否有篩選分類顯示不同文案）。
  - `/`、`/admin` 皆為導向用的空路由（分別導向 `/login`、`/admin/gifs`）。
  - 路由保護（`src/components/auth-guard.tsx`）：`/admin`（含所有子路由）包一層 `RequireAuth`，`useMe()` 解析中顯示置中 `Loader2` spinner，失敗（401/未登入）時 `<Navigate to="/login" replace />`；`/login` 包一層 `RequireGuest`，已登入時 `<Navigate to="/admin/gifs" replace />`，避免已登入使用者又看到登入表單。兩者與 `app-sidebar.tsx` 共用同一個 `useMe()` query cache，不會重複發請求。
- **回應格式**：`GET /auth/me`、`GET /auth/logout`、`GET /gifs`、`GET /categories`、`PATCH /gifs/:id`、`DELETE /gifs/:id` 皆走既有的 `SuccessResponse`/`FailedResponse` 格式（見上方「f2e：API／Hook 層基礎建設」）。
- **錯誤情境**：`useMe()` 401（未登入）→ `RequireAuth` 導向 `/login`（訪問 `/admin/gifs` 不再能繞過）；`GifLibraryPage` 的 `GET /gifs` 失敗時顯示錯誤狀態卡片；`GifManageDialog` 的更新/刪除 mutation 失敗時以 `toast.error` 顯示錯誤訊息，不中斷頁面、Modal 保持開啟讓使用者重試。
- **不做的事**：沒有「新增 GIF」UI——依 `docs/plans/draft/2026-07-25-bot-gif-ingestion.md` 的方向，未來 GIF 新增會改走 Discord bot，屆時網站 `POST /gifs` 會整支移除，這次維持管理專用。

## f2e：API／Hook 層基礎建設 — 已完成

- **檔案**：`src/lib/api-client.ts`（axios 實例）、`src/lib/query-client.ts`（`QueryClient`）、`src/types/api.ts`（手寫型別）、`src/api/{auth,gifs,categories,query-keys}.ts`（API 呼叫層）、`src/hooks/api/{use-auth,use-gifs,use-categories}.ts`（React Query hooks）、`src/main.tsx`（掛 `QueryClientProvider` + `ReactQueryDevtools`）
- **技術選型**：`axios`（`withCredentials: true`，對應後端 httpOnly cookie 驗證）+ `@tanstack/react-query` v5 + `@tanstack/react-query-devtools`（僅 `import.meta.env.DEV` 掛載）；型別對照 `ya-resource-app-b2e/openapi.json` 手寫，不使用 codegen 工具。`VITE_API_BASE_URL` 環境變數（新增 `.env.example`）指向後端絕對網址，因前後端是各自獨立的 Render service，無法用 Vite dev proxy 或相對路徑。
- **行為**：對應 `openapi.json` 全部端點——`getMe`/`logout`（`auth.ts`，`GET /auth/discord` 因是瀏覽器整頁導向的 OAuth flow，只提供 `discordLoginUrl` 常數不走 axios）、`listGifs`/`getGif`/`createGif`/`updateGif`/`deleteGif`（`gifs.ts`）、`listCategories`/`setDefaultCategory`（`categories.ts`）。錯誤處理：`api-client.ts` 的 response interceptor 把 axios 錯誤正規化成 `ApiError`（帶 `status`，訊息取後端 `FailedResponse`/`ErrorResponse` 的 `message`），成功回應不在這層 unwrap，由各 API 函式自行用 `SuccessResponse<T>` 泛型解開 `data.data`。Mutation hooks（`useCreateGif`/`useUpdateGif`/`useDeleteGif`/`useSetDefaultCategory`）成功後會 `invalidateQueries` 對應的 query key。
- **回應格式**：`use-auth.ts` 的 `useMe`/`useLogout` 被 `app-sidebar.tsx` 呼叫；`use-gifs.ts`（`useGifs`/`useUpdateGif`/`useDeleteGif`）與 `use-categories.ts`（`useCategories`/`useSetDefaultCategory`）現被 `GifLibraryPage` 與其底下的 `CategoryTagBar`/`GifCard`/`GifManageDialog`/`DefaultCategoryDialog` 呼叫（見「f2e：登入頁與後台管理頁畫面骨架」）；`useCreateGif` 已實作但尚未有任何畫面呼叫（對應「不做的事」：沒有新增 GIF UI）。
- **錯誤情境**：`useMe()` 401 時 `retry: false` 不重試，交給呼叫端（側邊欄）決定如何降級顯示。

## f2e：暗黑模式切換 — 已完成

- **檔案**：`src/hooks/use-theme.ts`（Context + `useTheme`）、`src/components/theme-provider.tsx`、`src/components/theme-toggle.tsx`、`index.html`（防閃爍 inline script）
- **行為**：`/login`、`/admin/gifs` 右上角皆有一顆 icon 按鈕可切換淺色/深色（僅二態，無「跟隨系統」選單）。首次造訪以 `prefers-color-scheme` 系統偏好為預設值；使用者手動切換後寫入 `localStorage`（key: `f2e-theme`），之後以手動選擇為準，並附一段 inline script 在 React 掛載前提早套用 class，避免載入瞬間閃錯誤主題。
- **回應格式**：純前端狀態，無 API 呼叫。
- **錯誤情境**：無。

## 尚未開發

- **Phase 2（GIF 收藏庫）**：公開瀏覽其他使用者已上架（`isPublished: true`）且未被管理者封鎖（`isBlocked: false`）的 GIF；把別人已上架的 GIF 收藏進自己的庫（新增一筆指向同一個 `Gif.id` 的 `GifFavorite`，不複製 Gif 資料）；管理者封鎖 GIF 的 `requireAdmin` 端點（`User.role` 欄位已就緒，尚無中介層/端點）
- **分類獨立 CRUD**：目前分類只能透過建立/編輯 GIF 時「順便」建立（`upsertCategories`），沒有獨立的建立/改名/刪除端點。`GifLibraryPage` 的 Tags 篩選列已有「+ 新增分類」按鈕 UI，但只顯示提示、不呼叫 API（見「f2e：登入頁與後台管理頁畫面骨架」）。之後若要讓這顆按鈕真正可用，需要新增：
  - `POST /categories`（建立空分類，body 僅 `name`）
  - `PATCH /categories/:id`（改名，需處理與既有分類同名的衝突）
  - `DELETE /categories/:id`（刪除，需設計刪除時底下的 GIF 如何轉移歸屬——例如強制轉移到使用者的預設分類，或禁止刪除非空分類）
- `GET /gifs` 目前只能單一 `?category=` 篩選、無分頁/排序/搜尋，收藏變多後會需要 `?search=`、`?sort=`、`limit`/`offset` 或 cursor 分頁
- 批次操作：批次刪除、批次改分類
- 測試（單元/整合）
- 錯誤碼規範（目前錯誤處理僅依賴 `http-errors` 產生的通用 status/message，無自訂錯誤碼）

待與使用者確認具體開發目標後，此文件會逐步補齊實際功能的行為描述、查詢參數、必填欄位、業務邏輯與錯誤情境。
