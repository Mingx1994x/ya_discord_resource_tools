# Changelog

## [Unreleased]

### Added

- 新增 CORS 設定（`ya-resource-app-b2e`）：`app.js` 新增 `cors` middleware（`dependencies`），允許的 origin 由 `new URL(process.env.REDIRECT_URL).origin` 解析而來、`credentials: true`，讓前端未來可用 `fetch(..., { credentials: 'include' })` 跨網域呼叫 `/auth/*` 並帶上 `token` cookie。手動用 claude-in-chrome 驗證：走完 Discord 登入後，在前端頁面 context 呼叫 `/auth/me` 成功取回使用者 JSON（先前無 CORS 設定時會被瀏覽器擋下）。
- 新增 Discord OAuth2 第三方登入（`ya-resource-app-b2e`）：
  - 新增 PostgreSQL + Prisma（`prisma/schema.prisma` 定義 `User` model：`discordId`、`username`、`discriminator`、`globalName`、`avatar`、`email` 等欄位）。
  - 新增 `config/passport.js`：註冊 `passport-discord-auth` strategy，並自訂以短效 cookie（`discord_oauth_state`）實作的 OAuth2 CSRF `state` store/verify（因專案不使用 `express-session`，無法用套件預設的 session-based state store）。
  - 新增 `lib/jwt.js`（JWT sign/verify + cookie 選項）、`lib/prisma.js`（PrismaClient 單例）、`middlewares/requireAuth.js`（JWT cookie 驗證 middleware）。
  - 新增 `routes/auth.js`：`GET /auth/discord`、`GET /auth/discord/callback`、`GET /auth/logout`、`GET /auth/me`。
  - `app.js` 新增 `dotenv/config` 載入、`passport.initialize()` middleware、掛載 `authRouter` 於 `/auth`。
  - 新增依賴：`dotenv`、`jsonwebtoken`、`passport`、`passport-discord-auth`、`prisma`（釘選 6.x，非最新 7.x）、`@prisma/client`；`package.json` 新增 `postinstall: prisma generate`。
  - 新增 `.env.example`。
  - 新增 `docker-compose.yml`：本機 PostgreSQL（`postgres:16-alpine`，named volume `pgdata` 持久化），`.env.example` 的 `DATABASE_URL` 預設值已對齊此設定。
  - `ARCHITECTURE.md` 新增「部署（Render）」章節：Build/Start/Pre-Deploy Command、需手動設定的環境變數、Render Postgres（managed 服務）與本機 `docker-compose.yml` 的關係（兩者互不相干，僅透過 `DATABASE_URL` 環境變數切換）。
- 建立 `docs/notes/`（本機開發備註，不進版控）：`session-vs-jwt.md`、`oauth-manual-vs-passport.md`、`discord-developer-portal-setup.md`、`prisma-postgres-docker.md`。
- 建立 `.claude/skills/commit/`（本機專用，不進版控）：專案 commit message 規範（gitmoji + 英文 type(scope) + 中文標題）。

### Changed

- 統一 `ya-resource-app-b2e` 的 API 回應格式：`app.js` 底部的錯誤處理 middleware 改為一律回傳 JSON `{ status: "failed" | "error", message }`（依 `err.status`/`err.statusCode` 判斷，4xx 用 `"failed"`、5xx 用 `"error"`；5xx 另外 `console.error(err)` 記錄完整錯誤，且訊息依 `NODE_ENV` gate，production 回傳固定文字 `"Internal Server Error"`、development 顯示 `err.message`），不再渲染 `views/error.jade`（`/`、`/test` 成功回應仍為 HTML／純文字不變，僅錯誤路徑改為 JSON，兩者目前皆無實際會觸發錯誤的分支）；頂層 404 catch-all 的 `createError(404)` 補上明確訊息 `'Route not found'`。`routes/auth.js` 的 `GET /auth/logout`、`GET /auth/me` 成功回應改為 `{ status: "success" }`／`{ status: "success", data: { user } }`。`views/error.jade` 因此成為未被引用的死碼，本次保留檔案未刪除。計畫文件：`docs/plans/draft/2026-07-25-unified-api-response-format.md`。
- 重構 `ya-resource-app-b2e` 的 `config/passport.js`：拆出兩個原本內嵌的關注點至 `lib/`——新增 `lib/discordOAuthStateStore.js`（OAuth2 CSRF `state` 短效 cookie store/verify，含原本的 `crypto` 依賴）、`lib/discordUserService.js`（`upsertDiscordUser(profile)`，依 Discord profile 以 `discordId` 為鍵 upsert `User`，含原本的 `lib/prisma.js` 依賴）；`config/passport.js` 之後只保留 `DiscordStrategy` 的註冊與組裝，不再直接依賴 `crypto`／`lib/prisma.js`。純重組、無行為變化（`discord_oauth_state` cookie 恆定 `sameSite: 'lax'`、與 `lib/jwt.js` 的 `getCookieOptions()` 依 `NODE_ENV` 切換 `sameSite` 不一致的既有落差原樣保留，不在本次範圍內修正）；`routes/auth.js`、`app.js` 未變更。
- `routes/auth.js` 的 `/auth/discord/callback` 登入成功後導向目標，由固定的 `/auth/me` 改為 `process.env.REDIRECT_URL`（前端頁面，例如 `/gifs`），並新增對應的 `.env.example` 說明；`ARCHITECTURE.md`／`FEATURES.md` 同步更新。
- `User.id` 由 `Int @default(autoincrement())` 改為 `String @default(uuid()) @db.Uuid`：改用 Prisma 內建 UUID v4 產生器（應用程式端產生，非資料庫端 `dbgenerated`），欄位存成 Postgres 原生 `uuid` 型別。因型別變更無自然轉換規則，本機 dev DB 執行 migration 前已清空既有測試資料（`prisma/migrations/20260721130916_change_user_id_to_uuid`）。
- `ya-resource-app-b2e` 由 CommonJS 改為 **ES Modules**：`package.json` 新增 `"type": "module"`，`app.js`、`bin/www`、`routes/index.js`、`routes/test.js` 改用 `import`/`export` 語法；`app.js` 改用 `fileURLToPath(import.meta.url)` 推導 `__dirname`（ESM 下無此全域變數）。
- 同批次將既有 `var` 宣告全數改為 `const`（`app.js`、`bin/www`、`routes/index.js`、`routes/test.js`）；函式風格（`function` 表達式）不變。

### Added

- 以 `express-generator --view=jade` 建立 `ya-resource-app-b2e` 後端骨架，包含 `app.js`、`bin/www`、`routes/index.js`、`views/*.jade`、`public/stylesheets/style.css`。
- 額外新增 `routes/test.js`（掛載於 `/test`，回傳純文字回應）。
- 建立 monorepo 版控：於專案根目錄執行 `git init`，設定 `.gitignore`（排除 `node_modules/`、`.pnpm-store/`、`.claude/`、`docs/plans/draft/`、`docs/plans/archive/` 等）。
- 建立 `ya-resource-app-f2e` 前端目錄（目前為空，尚未初始化）。
- 建立專案文件結構：`CLAUDE.md` 與 `docs/`（README、ARCHITECTURE、DEVELOPMENT、FEATURES、TESTING、CHANGELOG）。
