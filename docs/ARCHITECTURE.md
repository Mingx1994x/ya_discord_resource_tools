# 架構文件

## 目錄結構

```
ya-resource-app-b2e/
├── app.js                       # Express app 組裝：middleware、view engine、路由掛載、錯誤處理
├── bin/
│   └── www                      # 進入點（executable）：建立 HTTP server、讀取 PORT、啟動監聽
├── config/
│   └── passport.js              # 註冊 passport-discord-auth strategy（CSRF state store 與登入 upsert 邏輯已移至 lib/）
├── lib/
│   ├── prisma.js                       # PrismaClient 單例
│   ├── jwt.js                          # JWT sign/verify + cookie 名稱/選項
│   ├── discordOAuthStateStore.js       # OAuth2 CSRF state 的短效 cookie store（store/verify）
│   ├── discordUserService.js           # upsertDiscordUser(profile)：依 discordId 為鍵 upsert User
│   ├── constants.js                    # DEFAULT_CATEGORY_NAME 等跨路由共用常數
│   ├── response.js                     # sendSuccess(res, data, statusCode)：統一成功回應 envelope
│   └── schemas.js                      # 共用請求驗證 schema（idParamsSchema/createGifBodySchema/updateGifBodySchema），routes/gifs.js、routes/categories.js 共用
├── middlewares/
│   ├── requireAuth.js            # 驗證 JWT cookie，設定 req.user，失敗則 next(createError(401))
│   └── zodValidate.js            # validateBody/validateParams：Zod schema 驗證失敗則 next(createError(400))
├── openapi/
│   ├── registry.js               # extendZodWithOpenApi(z) bootstrap + OpenAPIRegistry 單例 + cookieAuth security scheme
│   ├── schemas.js                # 回應用 Zod schema（User/Gif/Category/GifFavorite + 成功/失敗/錯誤 envelope），皆用 registry.register 註冊
│   └── document.js               # 匯入三個路由檔（觸發 registerPath 副作用），以 OpenApiGeneratorV3 產生 OpenAPI 3.0.0 文件
├── prisma/
│   ├── schema.prisma              # User / Gif / Category / GifFavorite model 定義
│   └── migrations/                # `prisma migrate dev` 產生，進版控
├── routes/
│   ├── index.js                 # 掛載於 "/"，回傳 Jade 渲染的首頁
│   ├── test.js                  # 掛載於 "/test"，回傳純文字（express-generator 預設 users route 改名而來）
│   ├── auth.js                  # 掛載於 "/auth"，Discord OAuth 登入/登出/使用者資訊
│   ├── gifs.js                  # 掛載於 "/gifs"，個人 GIF 收藏庫 CRUD（Phase 1）
│   └── categories.js            # 掛載於 "/categories"，列出目前使用者的分類
├── scripts/
│   ├── validate-openapi.js      # pnpm run openapi:validate：用 swagger-parser 驗證 openapi/document.js 產生的文件
│   ├── generate-openapi.js      # pnpm run openapi:generate：把 openapi/document.js 產生的文件寫成靜態 openapi.json
│   ├── export-postman.js        # pnpm run postman:export：把 openapi/document.js 產生的文件轉成 Postman collection
│   └── mint-test-token.js       # pnpm run mint-token：對資料庫裡的 User 簽發測試用 JWT，供 Postman 測試 requireAuth 端點
├── openapi.json                  # 由 generate-openapi.js 產生的靜態文件快照（暫定位置，未加入 .gitignore）
├── postman/                       # export-postman.js 產生 collection.json + 手刻 environment.json，已加入 .gitignore（本機產物，不進版控）
│   ├── collection.json
│   └── environment.json
├── views/
│   ├── layout.jade               # 共用 HTML layout，定義 <head> 與 block content
│   ├── index.jade                # 首頁內容，extends layout
│   └── error.jade                # 錯誤頁內容，extends layout
├── public/
│   └── stylesheets/
│       └── style.css             # 靜態樣式，由 express.static 提供
├── .env.example                   # 環境變數範本，進版控
├── .env                            # 本機密鑰，已 gitignore
├── docker-compose.yml              # 本機 PostgreSQL（開發用，不含正式環境機密）
├── package.json                  # 相依套件與 scripts
├── pnpm-lock.yaml                 # pnpm 鎖定檔
└── node_modules/                  # 已 gitignore
```

這是 `express-generator --view=jade` 產生的骨架，加上 `routes/test.js`（内容與 generator 預設的 `users.js` 相同，只是路由前綴改為 `/test`），並在實作 Discord OAuth 登入時新增了 `config/`、`lib/`、`middlewares/`、`prisma/` 分層目錄，之後加入 OpenAPI 文件時再新增 `openapi/`、`scripts/`。目前不使用 `models/`／`services/`／`controllers/`：Prisma schema 取代手寫 `models/`，路由數量還不到需要拆 service 層的程度。日後若邏輯持續增加，應在 `docs/plans/draft/` 先寫計畫再動工（見 [DEVELOPMENT.md](./DEVELOPMENT.md)）。

## 啟動流程

1. `pnpm start` 執行 `node ./bin/www`。
2. `bin/www` 載入 `../app.js`（取得已組裝好 middleware 與路由的 Express app 實例）；`app.js` 第一行以 `import 'dotenv/config'` 載入 `.env`（本機開發用，Render 正式環境由平台直接注入環境變數，`.env` 不存在時此行為 no-op）。
3. `bin/www` 從 `process.env.PORT` 讀取埠號，若未設定則預設 `3000`（`normalizePort` 處理字串/數字/named pipe 三種情況）。
4. 以 `http.createServer(app)` 建立 HTTP server 並呼叫 `server.listen(port)`。
5. 綁定 `error` 事件（處理 `EACCES`/`EADDRINUSE` 等常見錯誤並印出易讀訊息後 `process.exit(1)`）與 `listening` 事件（透過 `debug('ya-resource-app:server')` 印出監聽位址，預設不會顯示在一般 console，需設定 `DEBUG=ya-resource-app:server` 環境變數才會輸出）。

`app.js` 內的 middleware 掛載順序（此順序即實際執行順序，影響行為）：

1. `morgan('dev')` — 每個請求印出方法/路徑/狀態碼/耗時
2. `cors({ origin: frontendOrigin, credentials: true })` — 允許前端跨網域帶 cookie 呼叫 API，`frontendOrigin` 由 `new URL(process.env.REDIRECT_URL).origin` 解析而來（見下方「認證與授權機制」）
3. `express.json()` — 解析 `application/json` request body
4. `express.urlencoded({ extended: false })` — 解析 `application/x-www-form-urlencoded` body
5. `cookieParser()` — 解析 Cookie 到 `req.cookies`
6. `passport.initialize()` — 初始化 passport（不使用 `passport.session()`，登入狀態改用 JWT，見下方「認證與授權機制」）
7. `express.static(public/)` — 提供 `public/` 底下的靜態檔案（優先於後續路由）
8. `indexRouter`（掛載於 `/`）
9. `testRouter`（掛載於 `/test`）
10. `authRouter`（掛載於 `/auth`）
11. `gifsRouter`（掛載於 `/gifs`）
12. `categoriesRouter`（掛載於 `/categories`）
13. `GET /openapi.json` — 回傳 `openapi/document.js` 產生的 OpenAPI 3.0.0 文件 JSON（公開，不限制存取）
14. `/api-docs` — `swagger-ui-express` 渲染的互動式文件頁面（公開，不限制存取）
15. 404 handler — 任何未被上述路由攔截的請求，透過 `http-errors` 產生帶有訊息的 404（`createError(404, 'Route not found')`）並丟給錯誤處理 middleware
16. 錯誤處理 middleware — 唯一一個，全域適用（`/`、`/test`、`/auth/*`、`/gifs`、`/categories` 皆共用）；依 `err.status`（或 `err.statusCode`，兩者由 `createError` 一律設成同值，缺省時預設 `500`）判斷是 4xx 還是 5xx，一律回傳 JSON `{ status: "failed" | "error", message }`（見下方「API 路由總覽」的統一回應格式說明），不再渲染 `views/error.jade`；5xx 會先 `console.error(err)` 記錄完整錯誤，且開發模式（`app.get('env') === 'development'`）才會把 `err.message` 原文放進回應，否則回傳固定文字 `"Internal Server Error"`

## API 路由總覽

| 前綴 | 檔案 | 方法 | 認證 | 說明 |
| --- | --- | --- | --- | --- |
| `/` | `routes/index.js` | GET | 無 | 渲染 `views/index.jade`，傳入 `{ title: 'Express' }`，回傳 HTML |
| `/test` | `routes/test.js` | GET | 無 | 直接 `res.send('respond with a resource')`，回傳純文字（`Content-Type: text/html`，非 JSON） |
| `/auth/discord` | `routes/auth.js` | GET | 無 | 導向 Discord OAuth2 授權頁（`passport.authenticate('discord', { session: false })`），同時設定短效 `discord_oauth_state` cookie（CSRF 防護，見下方） |
| `/auth/discord/callback` | `routes/auth.js` | GET | 無 | Discord 導回；驗證 `state`、換 access token、upsert `User`、簽發 JWT 寫入 `token` cookie，最後導向 `REDIRECT_URL`（前端頁面） |
| `/auth/logout` | `routes/auth.js` | GET | 無 | 清除 `token` cookie，回傳 `{ status: "success" }` |
| `/auth/me` | `routes/auth.js` | GET | 需要有效 `token` cookie | 依 JWT payload 的 `sub`（User.id）重查 Postgres，回傳 `{ status: "success", data: { user: {...} } }`；未登入回傳 401 JSON `{ status: "failed", message: "Not authenticated" }` |
| `/gifs` | `routes/gifs.js` | POST | 需要 | body 經 Zod 驗證（`name`/`gifUrl` 必填非空字串，`categories` 若帶則陣列每個元素都必須是非空字串，否則整個請求 `400`）。建立一支 Gif，同一 transaction 內自動生成建立者的 `GifFavorite`（含初始 `categories`，依名稱 upsert），成功回傳 `201`，`{ status: "success", data: { favorite: {...} } }` |
| `/gifs` | `routes/gifs.js` | GET | 需要 | 列出目前使用者的收藏庫（`GifFavorite` join `Gif` + `Category`），支援 `?category=<name>` 篩選（不驗證格式），依 `addedAt` 新到舊排序，回傳 `{ status: "success", data: { favorites: [...] } }` |
| `/gifs/:id` | `routes/gifs.js` | GET | 需要 | `:id` 經 Zod 驗證須為合法 UUID，否則 `400`。取得單一 Gif，須為目前使用者收藏庫內的項目，否則 `404`；成功回傳 `{ status: "success", data: { favorite: {...} } }` |
| `/gifs/:id` | `routes/gifs.js` | PATCH | 需要 | `:id` 須為合法 UUID，否則 `400`；body 經 Zod 驗證（`name`/`gifUrl`/`isPublished`/`categories` 皆選填，帶了就要符合對應型別，`categories` 同 `POST` 的嚴格規則），空物件 `{}` 仍是合法的 no-op。只更新有帶的欄位；若帶 `categories` 則整批取代（非增量）；僅建立者可操作，否則 `403`；`isBlocked` 不可透過此端點修改；成功回傳 `{ status: "success", data: { favorite: {...} } }` |
| `/gifs/:id` | `routes/gifs.js` | DELETE | 需要 | `:id` 須為合法 UUID，否則 `400`。刪除 Gif，僅建立者可操作（否則 `403`），cascade 刪除對應 `GifFavorite` 與分類關聯，`Category` 本身保留；成功回傳 `{ status: "success" }`（無 `data`） |
| `/categories` | `routes/categories.js` | GET | 需要 | 列出目前使用者名下所有分類，回傳 `{ status: "success", data: { categories: [...] } }` |
| `/categories/:id/default` | `routes/categories.js` | PATCH | 需要 | `:id` 經 Zod 驗證須為合法 UUID，否則 `400`。把指定分類設為目前使用者的預設分類（自動取消原本的預設），僅該分類擁有者可操作，否則 `403`；不存在則 `404`；成功回傳 `{ status: "success", data: { category: {...} } }` |
| `/openapi.json` | `app.js` | GET | 無 | 回傳 `openapi/document.js` 產生的 OpenAPI 3.0.0 文件（JSON） |
| `/api-docs` | `app.js` | GET | 無 | 由 `swagger-ui-express` 提供，渲染互動式 API 文件頁面（含多個靜態資源子路徑） |

**統一回應格式**：`/auth/*`、`/gifs`、`/categories` 皆已套用統一 envelope。成功：`{ status: "success" }`，若有資料則加上 `data` 欄位（例如 `/auth/me` 的 `data: { user }`、`/gifs` 的 `data: { favorite }`），實際實作為 `lib/response.js` 的 `sendSuccess(res, data, statusCode)`。錯誤：`res.status(statusCode).json({ status, message })`，4xx（用戶端錯誤，含 Zod 驗證失敗）`status` 為 `"failed"`，5xx（伺服端錯誤）`status` 為 `"error"`，由 `app.js` 底部唯一的錯誤處理 middleware 統一產生（見上方「啟動流程」第 14 點）；`/`、`/test` 的成功回應仍為 HTML／純文字（範圍外，兩者目前都沒有實際會出錯的分支），但錯誤路徑（含頂層 404 catch-all）也一併改為同一個 JSON handler，不再有兩套錯誤格式並存。`views/error.jade` 因此不再被任何地方引用，是未清理的死碼。目前仍**沒有**自訂機器可讀的錯誤碼（例如 `AUTH_001`），`message` 是唯一可用的錯誤描述欄位。

### 請求驗證（Zod）

用 `zod`（`^4.4.3`）驗證 request body／路由參數，透過 `middlewares/zodValidate.js` 的 `validateBody(schema)`／`validateParams(schema)` 套用：驗證失敗會把 `ZodError` 的 `issues` 陣列組成單一字串，經 `next(createError(400, message))` 丟給既有的全域錯誤處理 middleware，跟其他手動 `next(createError(400, ...))` 走同一種錯誤形狀，不需要額外的錯誤格式邏輯。

- Schema 統一定義在 `lib/schemas.js`（`idParamsSchema`／`createGifBodySchema`／`updateGifBodySchema`），由 `routes/gifs.js`、`routes/categories.js` 共用匯入。原本兩個檔案各自重複定義 `idParamsSchema` 一份，加入 OpenAPI 文件時因為 `registry.registerPath()` 需要引用同一個 schema 實例（避免 OpenAPI component 命名衝突），才把它們抽到共用模組——詳見下方「OpenAPI 文件」小節。
- **`:id` 路由參數規則**：任何對應 Prisma `@db.Uuid` 欄位的路由參數（`Gif.id`、`Category.id`），一律要用 `z.object({ id: z.uuid() })` + `validateParams` 驗證。這是為了修掉一個實測發現的問題：非合法 UUID 的 `:id`（例如 `GET /gifs/not-a-uuid`）會讓 Prisma 丟出沒有 `.status` 的 `PrismaClientKnownRequestError`（code `P2023`），未驗證時會落到全域錯誤處理的 500 分支，把 DB 內部錯誤訊息洩漏給呼叫端；驗證後改回乾淨的 `400`。
- Middleware 順序統一為 `requireAuth` → `validateParams` → `validateBody` → handler。
- `categories` 陣列（`POST /gifs`、`PATCH /gifs/:id`）採**嚴格驗證**：只要有任一元素不是 trim 後非空的字串，整個請求 `400`；陣列內合法字串之間的去重仍由 `routes/gifs.js` 的 `normalizeCategoryNames` 處理（去重不是 shape 驗證的責任）。
- 本專案用 zod **v4**：`z.uuid()` 是目前正確的頂層寫法，`z.string().uuid()` 是舊版（v3）寫法，雖然 4.4.3 仍相容但不建議使用。

### OpenAPI 文件

用 `@asteasolutions/zod-to-openapi`（`^9.1.0`，peer dep `zod: ^4.0.0`，與本專案安裝的 zod v4 相容）直接從既有的 Zod schema 產生 OpenAPI 3.0.0 文件，`swagger-ui-express`（`^5.0.1`）掛載互動頁面，`swagger-parser`（`^10.0.3`，devDependency）本機驗證產生的文件是否符合 OpenAPI 3.0 schema。

- **`openapi/registry.js`**：呼叫一次 `extendZodWithOpenApi(z)`（幫 `zod.ZodType.prototype` 加上 `.openapi()` 方法，回傳新實例、不影響原本的 `.safeParse()` 行為），並建立整個專案共用的 `OpenAPIRegistry` 單例，同時註冊 `cookieAuth` security scheme（對應 `requireAuth` 讀取的 `token` httpOnly cookie）。
- **`lib/schemas.js`**：請求驗證 schema（`idParamsSchema`／`createGifBodySchema`／`updateGifBodySchema`）加上 `.openapi()` 標註，同一個 schema 實例同時供 `validateBody`/`validateParams` 驗證與 OpenAPI 文件使用，兩者不會不同步。
- **`openapi/schemas.js`**：回應用 schema（`User`/`Gif`/`Category`/`GifFavorite` 及成功/失敗/錯誤 envelope），皆透過 `registry.register(name, schema)` 註冊進 `components.schemas`。欄位型別對齊 `prisma/schema.prisma`：UUID 欄位用 `z.uuid()`，時間戳用 `z.iso.datetime()`，可為 `null` 的欄位用 `.nullable()`（Prisma 回傳 JSON `null`，不是省略欄位）。
- **路徑註冊方式**：`registry.registerPath({...})` 就地寫在各路由檔對應的 `router.METHOD(...)` 呼叫正上方（不集中管理），與專案「路由數量還不到需要拆 service 層」的既有慣例一致；注意 OpenAPI 路徑語法用 `{id}`，Express 路由用 `:id`，兩者需手動保持一致。
- **`openapi/document.js`**：匯入 `routes/auth.js`／`routes/gifs.js`／`routes/categories.js`（觸發其模組頂層的 `registerPath` 副作用）後，用 `OpenApiGeneratorV3` 產生文件；文件在模組頂層即建立完成，若 schema/registerPath 定義有誤，伺服器會在啟動時（`app.js` import 階段）就丟出例外而無法啟動（刻意 fail-fast）。新增路由檔時需記得把它加進這裡的 import 清單，否則其端點不會出現在文件裡。
- **收錄範圍**：`/`、`/test`（非 JSON scaffold）不收錄；`GET /auth/discord`、`GET /auth/discord/callback`（瀏覽器導向的 OAuth 流程）收錄但只寫 summary/description + `302` 回應，並註明 Swagger UI 的 Try it out 無法完成真實登入。
- **`scripts/validate-openapi.js`**：用 `swagger-parser` 的 `SwaggerParser.validate()` 驗證 `openapi/document.js` 產生的文件，透過 `pnpm run openapi:validate` 手動執行。刻意不做成啟動時的強制檢查——專案目前沒有 CI，文件品質檢查不該變成 production 啟動的硬性關卡。
- **`scripts/generate-openapi.js`**：把 `buildOpenApiDocument()` 的結果以 2 空格縮排寫成靜態檔案 `ya-resource-app-b2e/openapi.json`，透過 `pnpm run openapi:generate` 手動執行；用途是不啟動伺服器也能取得目前文件內容（例如餵給其他工具）。輸出位置暫定在 `ya-resource-app-b2e/` 根目錄，尚未決定是否加入 `.gitignore`——它是可隨時從程式碼重新產生的建置產物，若不重新產生會與最新的 schema/registerPath 定義不同步。
- **存取權限**：`/openapi.json`、`/api-docs` 皆公開、不限制存取（不加 `requireAuth`）；文件本身不含機密資訊，實際資料仍受各端點既有的 `requireAuth` 保護。

### Postman 匯出

把 `openapi/document.js` 產生的文件轉成可直接匯入 Postman 的 collection/environment，取代原本只能在 Postman App 手動 Import 一次、無法版控分享的做法。

- **`scripts/export-postman.js`**：呼叫 `buildOpenApiDocument()`，就地覆寫回傳文件副本的 `servers` 為 `[{ url: '{{baseUrl}}' }]`（原本的 `servers: [{ url: '/' }]` 對 Swagger UI 沒問題，但 Postman 沒有「目前頁面」這個相對基準可以套用），再用 `openapi-to-postmanv2`（`^6.3.2`，devDependency）的 `convert()` 轉成 Postman Collection v2.1，寫入 `postman/collection.json`，透過 `pnpm run postman:export` 手動執行。
- **已知轉換限制與修正**：`openapi-to-postmanv2` 會把 OpenAPI 的 `in: cookie` apiKey security scheme（`openapi/registry.js` 的 `cookieAuth`）轉成 Postman 的 `apikey` auth、且固定 `in: header`（Postman 內建的 API Key 驗證類型本身不支援 `cookie` 這個放置位置）；若原樣使用，Postman 實際送出的會是一個叫 `token` 的**header**，而不是 `Cookie` header，`requireAuth` 只認 `req.cookies.token`，兩者對不上，直接用會全部回 `401`。`export-postman.js` 因此在轉換完成後做後處理：拔掉每個 request 自動產生的 `request.auth`（`type: apikey`），改在 collection 層級加一個 `prerequest` script，透過 Postman 內建的 `pm.cookies.jar().set(baseUrl, 'token', token, cb)` API 把 environment 的 `token` 變數設成 `baseUrl` 網域下的 cookie，效果等同瀏覽器登入後拿到的 `token` cookie（比手動在 Headers 分頁塞一個 `Cookie` header 可靠——新版 Postman 會擋掉手動設定的 `Cookie` header）。已用 curl 帶 `Cookie: token=<jwt>` header 對 `/auth/me`、`/gifs`、`/categories` 驗證同一機制皆正確回應（見 [FEATURES.md](./FEATURES.md#postman-匯出)）。
- **`postman/environment.json`**：手刻，非轉換產生，只涵蓋本機開發（`baseUrl: http://localhost:3000`）；`token` 變數預設空字串，由 `mint-token` 產生的 JWT 手動貼入。
- **`scripts/mint-test-token.js`**：直接 import `lib/jwt.js` 的 `signToken()`，對資料庫裡一個真實存在的 `User`（`pnpm run mint-token [discordId]`，不帶參數則取第一筆）簽發合法 JWT 印出，取代「開瀏覽器走 OAuth → DevTools 複製 cookie」的手動流程；`httpOnly` 只擋瀏覽器 JS 讀 `document.cookie`，不擋 Postman 的 cookie jar API 或 curl 手動帶 `Cookie` header。**僅供本機開發使用**：這支 script 能對資料庫裡任何一個使用者簽出合法 token，等同取得該使用者完整權限，絕不可對正式環境（Render）的 `JWT_SECRET` 執行。
- **版控範圍**：`postman/collection.json`、`postman/environment.json` 皆已加入 `.gitignore`——`collection.json` 可隨時用 `pnpm run postman:export` 從程式碼重新產生，`environment.json` 雖是手刻但只含固定的本機值與空白 `token`，不含機密，仍決定比照 `docs/notes/`／`docs/plans/` 的既有慣例（本機輔助產物不進版控）處理。`scripts/export-postman.js`、`scripts/mint-test-token.js` 兩支 script 本身照常進版控。

## 認證與授權機制

**Discord OAuth2 第三方登入**，套件為 `passport` + `passport-discord-auth`（`passport-discord` 已 deprecated，故改用仍在維護的替代套件）。

- **登入狀態**：JWT，存於 httpOnly cookie（cookie 名稱 `token`），**不使用** `passport.session()`／`serializeUser`/`deserializeUser`——`passport.authenticate('discord', { session: false })`，登入成功後由 `routes/auth.js` 手動簽發 JWT。
- **JWT payload**：`{ sub: User.id, discordId, username }`，簽章密鑰 `JWT_SECRET`，有效期 `JWT_EXPIRES_IN`（預設 `7d`）。
- **Cookie flags**（`lib/jwt.js` 的 `getCookieOptions()`，依 `NODE_ENV` 切換）：

  | Flag | 本機開發 | Render production |
  | --- | --- | --- |
  | `httpOnly` | `true` | `true` |
  | `secure` | `false` | `true` |
  | `sameSite` | `'lax'` | `'none'`（`b2e`/`f2e` 未來為不同網域，屬 cross-site，`f2e` 呼叫 `b2e` API 時 cookie 才會被送出） |

  **注意**：Render 不會自動設定 `NODE_ENV`，正式環境需手動於 Render dashboard 設定 `NODE_ENV=production`，否則會套用開發模式的 cookie flags（且會連帶讓錯誤處理 middleware 洩漏完整 stack trace）。
- **CSRF `state` 防護**：`passport-discord-auth` 底層是 `passport-oauth2`，預設不會自動處理 OAuth2 的 `state` 參數；標準做法（`state: true`）預設又需要 `express-session`（`req.session`），本專案刻意不用 session。因此 `lib/discordOAuthStateStore.js` 自訂了一個以短效 cookie（`discord_oauth_state`，5 分鐘過期，`httpOnly`）儲存/驗證 `state` 值的 `store`/`verify`，`config/passport.js` 將其匯入並傳給 DiscordStrategy 的 `store` 選項，取得同等的 CSRF 防護且不需引入 `express-session`。
- **登入時的 upsert**：Discord profile → `User` 的 upsert（依 `discordId` 為鍵）獨立於 `lib/discordUserService.js`（`upsertDiscordUser(profile)`），由 `config/passport.js` 的 verify callback 呼叫，回傳的 Promise 直接接到 `done(null, user)`／`done(err)`。
- **受保護路由**：目前僅 `/auth/me`，透過 `middlewares/requireAuth.js` 驗證 `token` cookie 並將解碼後的 payload 設進 `req.user`；驗證失敗一律 `next(createError(401))`。之後其他路由要求登入時，直接掛上 `requireAuth` middleware 即可。
- **CORS**：`app.js` 用 `cors` 套件全域掛載（`app.use(cors({ origin: frontendOrigin, credentials: true }))`），允許的 origin 從 `new URL(process.env.REDIRECT_URL).origin` 解析而來——不另外新增 CORS 專用環境變數，因為 `REDIRECT_URL` 本來就是前端網址，兩者必然一致，用同一個值可避免部署新環境時忘記同步兩個變數。`credentials: true` 是必要的，否則瀏覽器不會在跨網域 `fetch` 請求上夾帶 `token` cookie。**已知限制**：目前只支援單一 origin；若未來需要同時允許多個前端來源（例如 Render preview URL），`origin` 選項需從靜態字串改成檢查 allow-list 的函式。**附帶效果**：`REDIRECT_URL` 未設定時，app 會在啟動時就直接噴錯（`new URL(undefined)` 丟例外），而不是等到有人登入才在 callback 出錯。

## 資料庫

**PostgreSQL**，透過 **Prisma**（`prisma/schema.prisma`）存取，連線字串由 `DATABASE_URL` 環境變數提供。

### `User` model

| 欄位 | 型別 | 約束 | 說明 |
| --- | --- | --- | --- |
| `id` | `String` | `@id @default(uuid()) @db.Uuid` | 內部主鍵，UUID v4，由 Prisma Client 產生（非資料庫端 `dbgenerated`），欄位存成 Postgres 原生 `uuid` 型別 |
| `discordId` | `String` | `@unique` | Discord snowflake（64-bit，超過 JS 安全整數範圍故存字串）；登入識別鍵，`upsert` 的 `where` 條件 |
| `username` | `String` | - | Discord 使用者名稱，不加 unique（登入鍵是 `discordId`） |
| `discriminator` | `String?` | nullable | 4 碼識別碼；Discord 帳號遷移後固定回傳 `"0"`，舊帳號回傳真實 4 碼 |
| `globalName` | `String?` | nullable | 對應 Discord `global_name`（新顯示名稱欄位） |
| `avatar` | `String?` | nullable | 頭像 hash，預設頭像時為 `null` |
| `email` | `String?` | nullable | 需要 `email` scope 才有值 |
| `role` | `String` | `@default("user")` | 管理者身分判斷欄位，值為 `"user"`／`"admin"`；目前沒有晉升 UI，需要時透過 `pnpm exec prisma studio` 手動修改。Phase 1 沒有任何端點讀取此欄位，是為 Phase 2「管理者封鎖 GIF」預留的 schema |
| `createdAt` | `DateTime` | `@default(now())` | 建立時間 |
| `updatedAt` | `DateTime` | `@updatedAt` | 最後更新時間，每次 `upsert` 的 `update` 都會刷新 |

### `Gif` model

GIF 資源本體，代表一支可被收藏的 GIF。

| 欄位 | 型別 | 約束 | 說明 |
| --- | --- | --- | --- |
| `id` | `String` | `@id @default(uuid()) @db.Uuid` | 主鍵，UUID v4 |
| `name` | `String` | - | 名稱 |
| `gifUrl` | `String` | - | GIF 連結，不驗證格式（個人小工具，貼錯網址最壞情況只是圖片顯示不出來） |
| `isPublished` | `Boolean` | `@default(false)` | 擁有者自己的上架意願；Phase 1 只是可切換欄位，不影響任何查詢邏輯，Phase 2 公開瀏覽功能才會依此篩選 |
| `isBlocked` | `Boolean` | `@default(false)` | 管理者專用封鎖欄位，與 `isPublished` 分開（`isPublished` 是擁有者的意願，`isBlocked` 是管理者的否決權）；Phase 1 沒有任何端點可以讀寫它，Phase 2 做公開搜尋時才會有 `requireAdmin` 端點可以切換、也才會有查詢真的檢查它 |
| `creatorId` | `String` | FK → `User.id` | 建立者，也是唯一能編輯/刪除這支 Gif 的人（`ON DELETE RESTRICT`，目前沒有刪除使用者的功能） |
| `createdAt` / `updatedAt` | `DateTime` | | 建立/更新時間 |

### `Category` model

每個使用者各自獨立管理的分類清單，同一支 GIF 在收藏庫裡可以同時掛多個分類。

| 欄位 | 型別 | 約束 | 說明 |
| --- | --- | --- | --- |
| `id` | `String` | `@id @default(uuid()) @db.Uuid` | 主鍵 |
| `name` | `String` | - | 分類名稱 |
| `userId` | `String` | FK → `User.id`，`@@unique([userId, name])` | 分類擁有者；不同使用者可各自擁有同名分類，同一人不能重複建立同名分類 |
| `isDefault` | `Boolean` | `@default(false)` | 是否為該使用者目前的「預設分類」；新增/編輯 GIF 沒帶分類時的 fallback 對象。同一使用者同時間只會有一筆是 `true`，此唯一性只在應用層維護（`routes/categories.js`／`lib/discordUserService.js` 內以 transaction／`updateMany` 保證），schema 沒有額外的 DB 層限制 |
| `createdAt` | `DateTime` | `@default(now())` | 建立時間 |

分類採「依 `(userId, name)` upsert」建立，沒有獨立的建立/改名/刪除端點——新增/編輯 Gif 時帶分類名稱即自動建立或沿用既有分類。

**預設分類「未分類」與可自訂的 `isDefault`**：`lib/discordUserService.js` 的 `upsertDiscordUser` 在 upsert `User` 之後，會順便以相同的 `(userId, name)` upsert 幫該使用者建立一筆 `name: '未分類'`（`lib/constants.js` 的 `DEFAULT_CATEGORY_NAME`）的 `Category`；接著檢查該使用者目前是否已有任一分類 `isDefault: true`——若沒有（第一次登入、或 `isDefault` 欄位剛新增時的既有使用者），就把「未分類」設為預設。這個「自我修復」邏輯每次登入都會跑，確保每個使用者永遠恰好有一筆預設分類，不需要額外的一次性資料遷移腳本。

使用者可透過 `PATCH /categories/:id/default` 把自己名下任一分類改設為預設（`routes/categories.js`，見下方 API 路由總覽），該端點會在同一個 transaction 內先把該使用者原本的預設分類取消，再把指定分類設為預設，維持「同時間只有一筆預設」的不變量。

`routes/gifs.js` 建立/更新 GIF 時，若沒有帶分類或分類清單清理後為空，會查詢目前使用者的預設分類（`isDefault: true`）並自動掛上，讓新增 GIF 可以完全不填分類就送出，且保證每支 GIF 至少有一個分類；若查無預設分類（理論上不會發生，防禦性 fallback），退回硬編碼的「未分類」這個名稱。

### `GifFavorite` model

Join model，代表「這支 GIF 在這個使用者的收藏庫裡」，是 `Gif` 與使用者個人收藏庫之間的關聯，也是 `Category` 的多對多掛載點。

| 欄位 | 型別 | 約束 | 說明 |
| --- | --- | --- | --- |
| `id` | `String` | `@id @default(uuid()) @db.Uuid` | 主鍵 |
| `userId` | `String` | FK → `User.id` | 收藏者 |
| `gifId` | `String` | FK → `Gif.id`，`onDelete: Cascade` | 被收藏的 Gif；Gif 被刪除時這筆連帶刪除 |
| `categories` | `Category[]` | 多對多（implicit m:n，隱藏 join table `_CategoryToGifFavorite`） | 這筆收藏掛的分類，可同時掛多個；刪除 `GifFavorite` 時隱藏 join table 裡的關聯列一併清掉，但 `Category` 本身不受影響 |
| `addedAt` | `DateTime` | `@default(now())` | 收藏時間 |

`@@unique([userId, gifId])` 確保同一使用者不會重複收藏同一支 Gif。Phase 1 每支 `Gif` 建立時，會在同一個 transaction 內自動生成建立者自己的一筆 `GifFavorite`；Phase 2 才會有「收藏別人已上架的 Gif」這個跨使用者情境。

### Migration 指令

| 指令 | 用途 |
| --- | --- |
| `pnpm exec prisma generate` | 依 schema 產生 Prisma Client（`postinstall` 會自動執行） |
| `pnpm exec prisma migrate dev --name <name>` | 本機開發：建立並套用新 migration |
| `pnpm exec prisma migrate deploy` | 正式環境：套用既有 migration，不產生新的（Render 設為 Pre-Deploy Command） |
| `pnpm exec prisma studio` | 開啟 `http://localhost:5555` 瀏覽資料 |

`prisma/migrations/` 目錄需進版控——Render 的 `prisma migrate deploy` 是依部署當下 commit 裡的 migration 檔案來套用，沒進版控就沒東西可套用。

## 第三方整合

**Discord OAuth2**（`passport-discord-auth`），用途為第三方登入。

- 所需 scope：`identify`（取得 `id`/`username`/`avatar` 等基本資料）、`email`（取得 `email`，若使用者未提供則為 `null`）。
- Callback URL 需與 [Discord Developer Portal](https://discord.com/developers/applications) 的 OAuth2 Redirects 設定完全一致（本機 `http://localhost:3000/auth/discord/callback`，Render 為對應的 `onrender.com` URL）。
- **維護狀態注意事項**：`passport-discord-auth` 是社群套件，非 Discord 官方維護；若 Discord API 未來調整，可能需要自行修正或更換套件。

## 部署（Render）

`ya-resource-app-b2e` 對應一個 Render Web Service（Root Directory 指向 `ya-resource-app-b2e/`），採**原生 Node runtime**，不使用 Docker/`Dockerfile`。

- **Build Command**：預設 `pnpm install`（`postinstall` 會自動執行 `prisma generate`）。
- **Start Command**：`pnpm start`（`node ./bin/www`）。
- **Pre-Deploy Command**：`pnpm exec prisma migrate deploy`（Render 專屬欄位，會在新版本接流量前執行，套用 `prisma/migrations/` 裡已進版控的 migration）。
- **資料庫**：另建一個獨立的 **Render Postgres**（managed 服務，Render 自己維運備份/連線池），**不是**自己在 Render 上用 Docker 起 Postgres。`DATABASE_URL` 設為該 Postgres 的 **Internal Database URL**（同 region 私有網路，不需對外開放）。
- **需在 Render dashboard 手動設定的環境變數**：`NODE_ENV=production`（Render **不會自動設定**，見上方「認證與授權機制」的 cookie flags 說明）、`DATABASE_URL`、`DISCORD_CLIENT_ID`、`DISCORD_CLIENT_SECRET`、`DISCORD_CALLBACK_URL`（改為 Render 服務的 `onrender.com` 網址，且需回頭在 Discord Developer Portal 的 Redirects 補登記）、`JWT_SECRET`、`JWT_EXPIRES_IN`、`REDIRECT_URL`（改為 `f2e` 部署後的實際網址；因為 CORS 允許的 origin 是從這個值解析出來的，改這一個變數會同時修正登入後導向與 CORS 允許來源，兩者不會不同步）。

**`docker-compose.yml` 與此部署流程無關**：它只是本機開發用來起一個本機 Postgres 的工具，Render 不會讀取也不會執行它。本機與 Render 兩邊之所以能共用同一份 Prisma schema／程式碼，是因為連線字串完全透過 `DATABASE_URL` 環境變數注入，從未寫死在程式碼或 compose 設定裡——本機接 `docker-compose.yml` 起的 Postgres，Render 接 Render Postgres，程式碼本身不需要因為部署環境而改動。

## 前端（ya-resource-app-f2e）

### 技術棧

| 項目 | 選型 |
| --- | --- |
| 建置工具 | Vite 8 |
| 框架 | React 19 + TypeScript 6 |
| CSS | Tailwind CSS v4（CSS-first，`@tailwindcss/vite` 外掛，無 `tailwind.config.js`/`postcss.config.js`） |
| UI 元件庫 | shadcn/ui（preset: `nova`，base color: `neutral`，CSS variables 啟用；元件安裝於 `src/components/ui/`） |
| 路由 | react-router-dom v7，物件路由（`createBrowserRouter` + `RouteObject[]`，非 JSX `<Routes>`）+ `<RouterProvider>` |
| 路徑別名 | `@/*` → `./src`（`tsconfig.json`/`tsconfig.app.json` 的 `paths` + `vite.config.ts` 的 `resolve.alias`） |

### 目錄結構

```
ya-resource-app-f2e/
├── components.json              # shadcn CLI 設定
├── vite.config.ts               # react() + tailwindcss() plugin、@/* alias
├── index.html                   # 防閃爍 inline script（React 掛載前依 localStorage/系統偏好套用 dark class）
├── src/
│   ├── main.tsx                 # ReactDOM root，<RouterProvider router={router} />
│   ├── router.tsx               # RouteObject[] 路由定義（plain object router）+ createBrowserRouter
│   ├── index.css                # @import "tailwindcss" + shadcn CSS variables（含 .dark）
│   ├── lib/utils.ts             # shadcn cn() helper
│   ├── hooks/
│   │   ├── use-mobile.ts        # shadcn CLI 自動產生，不手動修改
│   │   └── use-theme.ts         # ThemeProviderContext + useTheme（與 theme-provider.tsx 分檔以符合 react-refresh/only-export-components）
│   ├── components/
│   │   ├── ui/                  # shadcn CLI 自動產生，不手動修改
│   │   ├── app-sidebar.tsx      # 後台側邊欄組合元件（含收合圖示、登出項目）
│   │   ├── theme-provider.tsx   # 暗黑模式 Context Provider
│   │   ├── theme-toggle.tsx     # 暗黑模式切換按鈕
│   │   └── icons/discord-icon.tsx
│   ├── layouts/AdminLayout.tsx  # SidebarProvider + AppSidebar + SidebarInset + <Outlet />
│   └── pages/
│       ├── LoginPage.tsx
│       └── admin/GifLibraryPage.tsx
```

### 路由對應

| 路徑 | 頁面 | 說明 |
| --- | --- | --- |
| `/` | - | 導向 `/login` |
| `/login` | `LoginPage` | Discord 登入按鈕 + 靜態帳密表單（純 UI，未 wiring） |
| `/admin` | `AdminLayout` | Layout route，`index` 導向 `/admin/gifs` |
| `/admin/gifs` | `GifLibraryPage` | GIF 收藏庫佔位頁（空狀態卡片） |

### 目前限制

畫面骨架已完成，**尚未串接任何 API**：登入頁的 Discord 按鈕、帳密表單，以及 GIF 收藏庫頁面皆為靜態 UI，不會呼叫 `b2e` 的 `/auth/*`、`/gifs`、`/categories` 端點，也沒有路由保護（auth guard）。後端 CORS 已針對前端網域設定完成（見上方「認證與授權機制」），串接時可直接用 `fetch(..., { credentials: 'include' })` 呼叫。
