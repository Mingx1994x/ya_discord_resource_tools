# Changelog

## [Unreleased]

### Added

- 新增 `scripts/generate-openapi.js`（`ya-resource-app-b2e`）：把 `openapi/document.js` 產生的文件寫成靜態檔案 `ya-resource-app-b2e/openapi.json`，透過新增的 `pnpm run openapi:generate` 手動執行；不需啟動伺服器即可取得目前文件內容。輸出位置暫定在 `ya-resource-app-b2e/` 根目錄，尚未決定是否加入 `.gitignore`。計畫文件：`docs/plans/draft/2026-07-29-generate-openapi-json.md`。
- 新增 OpenAPI 文件（`ya-resource-app-b2e`）：導入 `@asteasolutions/zod-to-openapi`、`swagger-ui-express`、`swagger-parser`，為 `/auth/*`、`/gifs`、`/categories` 產生可互動的 API 文件。
  - 新增 `openapi/registry.js`：`extendZodWithOpenApi(z)` 啟動 + 共用 `OpenAPIRegistry` 單例 + `cookieAuth` security scheme（對應 `requireAuth` 讀取的 `token` httpOnly cookie）。
  - 新增 `openapi/schemas.js`：回應用 Zod schema（`User`/`Gif`/`Category`/`GifFavorite` 及成功/失敗/錯誤 envelope），皆透過 `registry.register(...)` 註冊，欄位型別對齊 `prisma/schema.prisma`（UUID 欄位用 `z.uuid()`、時間戳用 `z.iso.datetime()`、可為 `null` 的欄位用 `.nullable()`）。
  - 抽出 `lib/schemas.js`：把原本重複定義在 `routes/gifs.js`／`routes/categories.js` 的 `idParamsSchema`，以及 `routes/gifs.js` 的 `createGifBodySchema`／`updateGifBodySchema`，集中為單一共用、有 `.openapi()` 標註的模組；`validateBody`/`validateParams` 行為不變（同一個 schema 物件，額外的 OpenAPI metadata 不影響 `.safeParse()`，已確認 `.openapi()` 回傳新實例、不會動到原本的驗證邏輯，並以 curl 迴歸測試 `GET /gifs/not-a-uuid`、`POST /gifs` 帶 `{}` 兩個案例的 400 訊息與改動前一致）。
  - `routes/auth.js`、`routes/gifs.js`、`routes/categories.js` 就地新增 `registry.registerPath(...)` 呼叫，緊鄰對應的路由定義；`GET /auth/discord`、`GET /auth/discord/callback`（瀏覽器導向的 OAuth 流程）收錄但只標註 summary/description + `302` 回應，`/`、`/test`（非 JSON scaffold）不收錄。
  - 新增 `openapi/document.js`：匯入三個路由檔（觸發其 `registerPath` 副作用）後，以 `OpenApiGeneratorV3` 產生 OpenAPI 3.0.0 文件；`app.js` 新增 `GET /openapi.json`（回傳文件 JSON）與 `/api-docs`（`swagger-ui-express` 渲染的互動文件，兩者皆公開不限制存取），置於既有路由掛載區塊之後、404 handler 之前。
  - 新增 `scripts/validate-openapi.js`：以 `swagger-parser` 驗證產生的文件符合 OpenAPI 3.0 schema，透過 `pnpm run openapi:validate` 手動執行（未接入啟動流程或 CI，因專案目前無測試框架/CI）。
  - `package.json` 新增 `dependencies`：`@asteasolutions/zod-to-openapi`（`^9.1.0`）、`swagger-ui-express`（`^5.0.1`）；新增第一個 `devDependencies` 區塊：`swagger-parser`（`^10.0.3`，僅供本機驗證腳本使用）；新增 script `openapi:validate`。
  - 手動驗證：`pnpm start` 確認伺服器正常啟動（eager document build，schema/registerPath 有誤會在啟動時就爆出來）；curl 確認 `/openapi.json` 回傳合法 JSON 且 `pnpm run openapi:validate` 通過；瀏覽器開啟 `/api-docs` 確認 Swagger UI 正常渲染；既有 `/gifs`、`/categories`、`/auth/*` 端點以 curl 迴歸測試（含未登入 401、Zod 驗證 400、跨使用者 403、404），確認行為與回應格式皆與改動前相同。
  - 計畫文件：`docs/plans/draft/2026-07-26-openapi-docs.md`。
- 導入 `zod`（`^4.4.3`）做請求驗證（`ya-resource-app-b2e`）：
  - 新增 `middlewares/zodValidate.js`：`validateBody(schema)`／`validateParams(schema)`，驗證失敗轉 `next(createError(400, ...))`，套用既有的統一錯誤格式。
  - `routes/gifs.js`、`routes/categories.js` 所有帶 `:id` 的端點（`GET /gifs/:id`、`PATCH /gifs/:id`、`DELETE /gifs/:id`、`PATCH /categories/:id/default`）補上 UUID 格式驗證，修掉一個實測發現的 bug：非合法 UUID 的 `:id` 會讓 Prisma 丟出沒有 `.status` 的 `PrismaClientKnownRequestError`（code `P2023`），先前會落到全域錯誤處理的 500 分支、把 DB 內部錯誤訊息洩漏給呼叫端，現在改回乾淨的 `400`。
  - `POST /gifs`／`PATCH /gifs/:id` 的 body 改用 Zod schema 驗證（取代原本手動的 `if (!name || !gifUrl)` 判斷）；`categories` 陣列改為**嚴格驗證**：任一元素不是 trim 後非空字串就整個請求 `400`（先前是靜默過濾髒資料，這是使用者明確要求的行為變更，確保前端送的資料本身就是正確的）。
  - 計畫文件：`docs/plans/draft/2026-07-25-gif-category-response-and-validation.md`。
- 新增 GIF 個人收藏庫 Phase 1（`ya-resource-app-b2e`）：個人 GIF 的新增/列表/查詢/編輯/刪除、可多選的分類管理、上架開關。
  - `prisma/schema.prisma` 新增 `Gif`（`name`/`gifUrl`/`isPublished`/`isBlocked`/`creatorId`）、`Category`（每個使用者各自獨立管理，`@@unique([userId, name])`）、`GifFavorite`（收藏 join model，與 `Category` 多對多，讓一支 GIF 可同時掛多個分類）三個 model；`User` 新增 `role` 欄位（管理者身分判斷，供 Phase 2 使用，目前無晉升 UI）。Migration：`prisma/migrations/20260723095450_add_gif_library_models`。
  - `isBlocked` 為管理者專用封鎖欄位（與擁有者自己的 `isPublished` 分開），Phase 1 只加 schema 欄位，不做任何讀寫端點；Phase 2 做公開搜尋時才會一併做 `requireAdmin` 端點。
  - 新增 `routes/gifs.js`：`POST /`、`GET /`（支援 `?category=` 篩選）、`GET /:id`、`PATCH /:id`（`categories` 為整批取代）、`DELETE /:id`（cascade 刪除 `GifFavorite` 與分類關聯，`Category` 本身保留），皆掛 `requireAuth`。
  - 新增 `routes/categories.js`：`GET /`，列出目前使用者的分類；分類本身走「依名稱 upsert」自動建立，無獨立建立/改名/刪除端點。
  - 新增預設分類機制：`Category` 新增 `isDefault` 欄位（migration `20260723102204_add_category_is_default`），同一使用者同時間只會有一筆 `true`（由應用層以 transaction／`updateMany` 維護，非 DB 約束）。`lib/discordUserService.js` 的 `upsertDiscordUser` 登入時 upsert「未分類」（`lib/constants.js` 的 `DEFAULT_CATEGORY_NAME`）給該使用者，並在使用者目前沒有任何預設分類時自動把它設為預設（自我修復邏輯，涵蓋首次登入與欄位剛新增時的既有使用者，不需額外的一次性遷移腳本）。新增 `PATCH /categories/:id/default`，讓使用者可以把自己名下任一分類改設為預設。`routes/gifs.js` 建立/更新 GIF 時若沒帶分類或清理後為空，改為查詢並掛上目前使用者的預設分類（不再寫死「未分類」）。
  - `app.js` 掛載 `gifsRouter` 於 `/gifs`、`categoriesRouter` 於 `/categories`。
  - 手動以 curl + Prisma Studio 驗證：建立帶多分類的 GIF、依分類篩選、`PATCH` 整批取代分類與重複分類去重、跨使用者 `PATCH`/`DELETE` 回 `403`、刪除後 `GifFavorite` 與分類關聯消失但 `Category` 保留、未登入呼叫任一端點回 `401`。
  - 計畫文件：`docs/plans/draft/2026-07-23-gif-library.md`。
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

- `ya-resource-app-b2e` 修正 `.env`／`.env.example` 的 `REDIRECT_URL`：`http://localhost:5173/gifs` → `http://localhost:5173/admin/gifs`（前端路由早已改成 `/admin/gifs`，舊值是 `f2e` Plain Object Router 上線前留下的過期路徑）。`app.js` 的 CORS origin 只取 `REDIRECT_URL` 的 scheme+host+port，已用 `curl` 確認改路徑不影響 CORS 設定。
- 統一回應格式擴大到 `routes/gifs.js`／`routes/categories.js`（`ya-resource-app-b2e`）：新增 `lib/response.js` 的 `sendSuccess(res, data, statusCode)`，7 個成功回應點（`POST /gifs`、`GET /gifs`、`GET /gifs/:id`、`PATCH /gifs/:id`、`DELETE /gifs/:id`、`GET /categories`、`PATCH /categories/:id/default`）全部改用，`data` 沿用「巢狀在原本資源鍵下」的既有慣例。同時把 `routes/auth.js` 的 `/logout`、`/me` 也 retrofit 成呼叫同一個 `sendSuccess`（原本是手寫 `res.json(...)`），避免出現「有的路由用 helper、有的手寫」的不一致。**回應形狀變動**：`DELETE /gifs/:id` 原本回傳 `{ "success": true }`，現在是 `{ "status": "success" }`（不含 `data`）。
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
