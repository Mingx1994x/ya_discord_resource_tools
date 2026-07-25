# 功能清單

專案骨架仍是 express-generator 產生，另外實作了 Discord OAuth 第三方登入。以下記錄各功能的行為描述，供後續替換/擴充時參考現況。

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

- **行為**：無查詢參數（由 Discord 帶 `code`／`state`）。`passport.authenticate('discord', { session: false, failureRedirect: '/' })` 驗證 `state`（比對 `discord_oauth_state` cookie）、用 `code` 換 access token、取得 Discord profile，接著在 verify callback 內以 `discordId` 為鍵 `upsert` `User` 資料表。成功後簽發 JWT（payload：`{ sub, discordId, username }`）寫入 `token` cookie，導向 `REDIRECT_URL`（前端頁面，例如 `/gifs`）。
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

## 尚未開發

- 資料庫串接目前僅有 `User` 一張表，其餘業務資料模型待開發
- 測試（單元/整合）
- 錯誤碼規範（目前錯誤處理僅依賴 `http-errors` 產生的通用 status/message，無自訂錯誤碼）
- `f2e` 前端尚未初始化，目前僅能透過瀏覽器直接造訪 `/auth/discord` 手動驗證登入流程（`app.js` 已加上 CORS 設定，前端建置後可直接用 `fetch(..., { credentials: 'include' })` 跨網域呼叫 `/auth/*`，見 [ARCHITECTURE.md](./ARCHITECTURE.md#認證與授權機制)）

待與使用者確認具體開發目標後，此文件會逐步補齊實際功能的行為描述、查詢參數、必填欄位、業務邏輯與錯誤情境。
