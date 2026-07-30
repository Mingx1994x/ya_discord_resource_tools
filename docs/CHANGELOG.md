# Changelog

## [Unreleased]

### Changed

- `ya-resource-app-f2e` 的 `GifManageDialog`（`src/components/gif-library/gif-manage-dialog.tsx`）分類勾選清單，讓「未分類」與其他分類互斥：勾選「未分類」自動清空其他勾選，勾選任一其他分類自動取消「未分類」，其餘分類（cats/cute/funny...）彼此仍可複選；`handleAddNewCategory`（輸入新分類名稱）改為共用同一套 `toggleCategory` 互斥邏輯，避免用文字輸入繞過限制。純前端 UI 引導，後端 `PATCH /gifs/:id` 的 `categories` 陣列本身無此限制。計畫文件：`docs/plans/archive/2026-07-30-gif-manage-uncategorized-exclusive.md`。
- `ya-resource-app-b2e` 的 `GET /categories` 排序調整：預設分類（`isDefault: true`）排最前面，其餘依名稱字母排序（原本單純依名稱排序）。`routes/categories.js` 的 `orderBy` 改為 `[{ isDefault: 'desc' }, { name: 'asc' }]`，`registerPath` 補上 `description` 說明排序規則並重新產生 `openapi.json`。前端 `CategoryTagBar`／`GifManageDialog` 皆直接依 API 回傳順序渲染，不需改動。計畫文件：`docs/plans/archive/2026-07-30-categories-default-first-sort.md`。
- `ya-resource-app-f2e` 新增路由保護（`RequireAuth`/`RequireGuest`）：
  - 新增 `src/components/auth-guard.tsx`：`RequireAuth` 包 `/admin`（含所有子路由），`useMe()` 解析中顯示置中 `Loader2`（`lucide-react`）spinner，401/未登入時 `<Navigate to="/login" replace />`；`RequireGuest` 包 `/login`，已登入時 `<Navigate to="/admin/gifs" replace />`。兩者共用既有 `useMe()` 的 React Query 快取，`app-sidebar.tsx` 不會因此重複發請求。
  - `src/router.tsx`：`/admin`、`/login` 的 route `element` 分別包上 `RequireAuth`／`RequireGuest`。
  - 手動驗證（真實 Discord 帳號 + 本機 Docker Postgres 已啟動，完整端到端跑過一次，補齊上一輪因 Postgres 未啟動而未測到的部分）：未登入訪問 `/admin/gifs` 導向 `/login`；未登入訪問 `/login` 正常顯示表單；走完 Discord OAuth 後訪問 `/login` 自動導向 `/admin/gifs`、側邊欄正確顯示真實頭像與暱稱；`/` 的導向鏈與登出流程皆正常，無 console 錯誤。
  - 計畫文件：`docs/plans/archive/2026-07-30-f2e-route-guard.md`。
- `ya-resource-app-f2e` 串接第一段真實登入流程（Discord 登入導向、側邊欄使用者資訊、真正登出）：
  - `src/pages/LoginPage.tsx`：「使用 Discord 登入」按鈕改成 `Button asChild` 包 `<a href={discordLoginUrl}>`（`src/api/auth.ts`），點擊會整頁導向 `GET /auth/discord`。
  - `src/components/app-sidebar.tsx`：`SidebarFooter` 呼叫 `useMe()` 顯示登入者的 Discord 頭像／暱稱（`globalName ?? username`），loading 顯示 `Skeleton` 佔位，401（未登入）時靜默不顯示這一列；既有的登出按鈕改呼叫真正的 `useLogout()`（`GET /auth/logout`），成功後才 `navigate('/login')`，處理中 `disabled`。
  - 新增 `src/lib/discord.ts`：`getDiscordAvatarUrl(user)` 組 Discord CDN 頭像網址（`https://cdn.discordapp.com/avatars/{discordId}/{avatar}.png`），無頭像時交給 `AvatarFallback` 顯示暱稱首字。
  - 新增 shadcn `avatar` 元件（`pnpm dlx shadcn@latest add avatar` → `src/components/ui/avatar.tsx`）。
  - 手動驗證：瀏覽器點擊 Discord 按鈕確認導向真實 `https://discord.com/oauth2/authorize`（`client_id`/`redirect_uri`/`scope` 皆與 `.env` 一致）；未登入狀態訪問 `/admin/gifs` 確認側邊欄靜默降級、無 console 錯誤。完整登入後的頭像顯示與登出流程因本機 Postgres 未啟動未能端到端驗證（`GET /auth/me` 500，`PrismaClientInitializationError: Can't reach database server`，屬環境限制非程式問題）。
  - 計畫文件：`docs/plans/archive/2026-07-30-f2e-discord-login-redirect.md`。
- `ya-resource-app-f2e` 路由改為 Plain Object Router：新增 `src/router.tsx`（`RouteObject[]` 陣列 + `createBrowserRouter`），移除 `src/App.tsx`（原本用 JSX `<Routes>`/`<Route>` 宣告路由）；`main.tsx` 改用 `<RouterProvider router={router} />`，不再需要 `<BrowserRouter>`。路由對應本身不變（`/` 導向 `/login`、`/admin` 導向 `/admin/gifs`）。
- `ya-resource-app-f2e` 的 `LoginPage.tsx` 調整版面：`CardTitle`「登入」置中並移除 `CardDescription`（原「登入以管理你的 GIF 收藏庫」說明文字）；帳號密碼表單與「使用 Discord 登入」按鈕順序對調，改為表單在上、分隔線「或」、Discord 按鈕在下。

### Added

- 新增 Postman collection/environment 匯出（`ya-resource-app-b2e`）：把 `openapi/document.js` 產生的文件轉成可直接匯入 Postman 的 collection，取代原本只能在 Postman App 手動 Import 一次、無法版控分享的做法。
  - 新增 `scripts/export-postman.js`（`pnpm run postman:export`）：呼叫 `buildOpenApiDocument()`，覆寫文件副本的 `servers` 為 `{{baseUrl}}`，用 `openapi-to-postmanv2`（`^6.3.2`，新增 devDependency）轉成 Postman Collection v2.1，寫入 `postman/collection.json`。
  - **修正一個實測發現的轉換問題**：`openapi-to-postmanv2` 把 `openapi/registry.js` 的 `cookieAuth`（`in: cookie` 的 apiKey scheme）轉成 Postman 的 `apikey` auth 且固定 `in: header`（Postman 內建的 API Key 驗證類型不支援 `cookie` 放置位置），照原樣使用會送出一個叫 `token` 的 header 而非 `Cookie` header，跟 `requireAuth` 讀的 `req.cookies.token` 對不上，全部端點會回 `401`。已在 script 內後處理修正：拔掉每個 request 錯誤的 `request.auth`，改在 collection 層級加 `prerequest` script，透過 `pm.cookies.jar().set(baseUrl, 'token', token, cb)` 把 `token` 環境變數設成 `baseUrl` 網域下的 cookie。
  - 新增 `postman/environment.json`（手刻，非轉換產生）：只涵蓋本機開發，含 `baseUrl`（`http://localhost:3000`）與 `token`（預設空字串）兩個變數。
  - 新增 `scripts/mint-test-token.js`（`pnpm run mint-token [discordId]`）：直接呼叫 `lib/jwt.js` 的 `signToken()`，對資料庫裡一個真實存在的 `User` 簽發合法 JWT 印出，取代「開瀏覽器走 OAuth → DevTools 複製 cookie」的手動流程，貼進 Postman environment 的 `token` 變數即可測試需要登入的端點；僅供本機開發使用，絕不可對正式環境（Render）的 `JWT_SECRET` 執行。
  - `package.json` 新增 devDependency `openapi-to-postmanv2`（`^6.3.2`）、新增 script `postman:export`／`mint-token`。
  - `.gitignore` 新增 `ya-resource-app-b2e/postman/`：`postman/collection.json`、`postman/environment.json` 皆為本機產物，決定不進版控（`collection.json` 可隨時重新產生，`environment.json` 雖手刻但不含機密，比照 `docs/notes/`／`docs/plans/` 既有慣例處理）。
  - 手動驗證：`pnpm run postman:export` 產生合法 JSON；`pnpm run mint-token` 產生合法 JWT；用 curl 帶 `Cookie: token=<jwt>` 對 `GET /auth/me`、`GET /gifs`、`GET /categories` 皆回 `200` 且資料正確，不帶 cookie 則回 `401`，確認 collection 依賴的 cookie jar 驗證機制正確無誤。
  - 計畫文件：`docs/plans/draft/2026-07-27-postman-export.md`（完成後移至 `docs/plans/archive/`）。
- `ya-resource-app-f2e` 的 `GifCard` 標示與目前篩選分類相同的 Badge：新增選填的 `activeCategory` prop（`GifLibraryPage` 傳入 `selectedCategory`），`favorite.categories` 中跟 `activeCategory` 同名的 `Badge` 疊加 `ring-2 ring-primary` 亮外框，區隔出「這張卡片是因為哪個分類被篩進來的」；沒有篩選（`activeCategory` 為 `undefined`）時所有 Badge 維持原樣。手動驗證：篩選「cats」時，同時掛 `funny`/`cute`/`cats` 的卡片只有「cats」Badge 亮外框；切回「全部」後全部恢復原樣。計畫文件：`docs/plans/archive/2026-07-30-gif-card-active-category-highlight.md`。
- `ya-resource-app-f2e` 的 `GifLibraryPage` 分類篩選同步到網址：`selectedCategory` 從 `useState` 改成 `react-router-dom` 的 `useSearchParams()`，點分類按鈕會變成 `/admin/gifs?category=<name>`（`useSearchParams` 的 functional updater，不影響其他 query string 參數），「全部」則移除該參數；可分享連結、重新整理後篩選狀態會還原。手動驗證：點擊分類確認網址變化與卡片篩選正確；直接開啟帶 `?category=cats` 的網址確認載入時分類按鈕與卡片皆正確還原。計畫文件：`docs/plans/archive/2026-07-30-gif-library-category-url-sync.md`。
- `ya-resource-app-f2e` 的 `CategoryTagBar` 按鈕視覺分出四個層級（原本只有「已選擇／未選擇」兩種）：新增 `getTagButtonVariant(isSelected, tier)` helper，把「已選擇 > 預設分類（未選擇）> 全部（未選擇）> 其他未選擇的分類」對應到 `Button` 既有的 `default`/`secondary`/`outline`/`ghost` 四種 variant，不新增任何 CSS。手動驗證：預設狀態「全部」`default`、「cute」（預設分類）`secondary`、其餘 `ghost`；點選「cats」後「cats」變 `default`、「全部」變 `outline`，其餘不變。計畫文件：`docs/plans/archive/2026-07-30-category-tag-button-tiers.md`。
- `ya-resource-app-f2e` 的 `CategoryTagBar` 新增「設定預設分類」按鈕：
  - 新增 `src/components/gif-library/default-category-dialog.tsx`：`Dialog` 列出所有分類，目前預設的一筆標示 `CheckIcon` 並停用，點擊其他分類呼叫既有的 `useSetDefaultCategory()`（`PATCH /categories/:id/default`，此 hook 先前已實作但沒有畫面呼叫），成功後 toast 提示並透過既有的 `invalidateQueries` 讓 Modal 清單與 Tags 篩選列即時反映最新預設分類。
  - `category-tag-bar.tsx`：在「+」新增分類按鈕後面加上這顆按鈕（`SettingsIcon`，齒輪；與 `GifCard` 的管理按鈕互換圖示後定案——卡片的「管理 GIF」用直排三點 `EllipsisVerticalIcon`〔更符合「這張卡片的更多操作」語意〕，這裡的「設定預設分類」改用齒輪〔更符合「設定」語意〕）。
  - 不需要後端改動——`PATCH /categories/:id/default` 與對應 hook 都已存在，純粹補上呼叫入口。
  - 手動驗證：開啟 Modal 確認目前預設分類（cute）正確標示；點「cats」設為預設，toast 成功、Modal 清單與 Tags 篩選列即時重排；再設回「cute」還原。
  - 計畫文件：`docs/plans/archive/2026-07-30-default-category-dialog.md`。
- `ya-resource-app-f2e` 的 `GifLibraryPage` 串接 `/gifs`、`/categories` API：分類 Tags 篩選列 + 3 欄 GIF 卡片 + 管理 Modal（改名、調整分類、刪除收藏）：
  - 新增 `src/components/gif-library/category-tag-bar.tsx`：依 `useCategories()` 動態渲染「全部」+ 使用者名下每個分類的篩選按鈕（切換 `useGifs(category)` 的 `?category=`），尾端「+」按鈕僅 `toast.info` 提示尚未串接（後端目前沒有 `POST /categories`，見 `docs/FEATURES.md`「尚未開發」）。
  - 新增 `src/components/gif-library/gif-card.tsx`：3 欄卡片（`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`），縮圖、標題、分類 `Badge`、複製連結按鈕（`navigator.clipboard.writeText`）、管理按鈕。
  - 新增 `src/components/gif-library/gif-manage-dialog.tsx`：編輯名稱 + 分類多選 `Checkbox`（可直接輸入新分類名稱加入，沿用既有 `PATCH /gifs/:id` 對未知分類名稱自動 upsert 建立的行為）+ 儲存（`useUpdateGif`）；「刪除收藏」按鈕經 `AlertDialog` 二次確認後呼叫 `useDeleteGif`。
  - 重寫 `src/pages/admin/GifLibraryPage.tsx`：組合上述元件，`useCategories()`/`useGifs(selectedCategory)` 驅動篩選與資料，loading 用 `Skeleton`、error/empty 各自的狀態文案。
  - 新增 shadcn `dialog`、`alert-dialog`、`badge`、`checkbox`、`sonner` 元件（`pnpm dlx shadcn@latest add dialog alert-dialog badge checkbox sonner`）；新增 `src/components/app-toaster.tsx` 包一層讀專案自己 `useTheme()` 的 `Toaster`（CLI 產生的 `src/components/ui/sonner.tsx` 預設吃 Next.js 的 `next-themes`，本專案沒有掛對應 Provider，改以 prop 覆蓋，不手動修改 CLI 產生的檔案），`src/main.tsx` 掛上 `<AppToaster />`。
  - `package.json` 新增 `next-themes`、`sonner`（shadcn CLI 安裝 `sonner` 元件時自動帶入的依賴）。
  - 範圍決策：不加「新增 GIF」UI（依 `docs/plans/draft/2026-07-25-bot-gif-ingestion.md`，未來 GIF 新增會改走 Discord bot，網站以後只做管理）；分類「+」按鈕先做 UI、不串 API（後端刻意沒有分類獨立 CRUD）。
  - 手動驗證（真實登入的瀏覽器 session + 本機資料）：Tags 列篩選（含空分類的空狀態）、複製連結寫入剪貼簿並跳 toast、管理 Modal 調整分類後 `PATCH /gifs/:id` 成功並即時反映在卡片上（測試後已改回原本的分類）、「+」按鈕僅顯示提示且未送出任何 request（以 Network 分頁確認）；`pnpm run lint`、`pnpm run build` 皆通過。刪除收藏的 `DELETE /gifs/:id` 因會永久刪除使用者現有測試資料，未在瀏覽器中實際觸發，僅走過程式碼審閱與既有 `useDeleteGif` mutation 的既有慣例確認。
  - 計畫文件：`docs/plans/archive/2026-07-30-f2e-gif-library-page.md`。
- `ya-resource-app-f2e` 導入 `axios` + `@tanstack/react-query`，拆分出 API 層與 Hook 層（僅基礎建設，`LoginPage`／`GifLibraryPage` 畫面尚未串接）：
  - 新增 `src/lib/api-client.ts`：axios 實例（`withCredentials: true`，對應後端 httpOnly cookie 驗證），response interceptor 把錯誤正規化成 `ApiError`（訊息取後端 `FailedResponse`/`ErrorResponse` 的 `message`）；成功回應不在這層 unwrap，由各 API 函式自行解開。
  - 新增 `src/lib/query-client.ts`：`QueryClient` 實例；`main.tsx` 包上 `<QueryClientProvider>`，並在 `import.meta.env.DEV` 時掛 `<ReactQueryDevtools>`。
  - 新增 `src/types/api.ts`：對照 `ya-resource-app-b2e/openapi.json` 的 `components.schemas` 手寫的型別（`User`/`Gif`/`Category`/`GifFavorite`/`CreateGifBody`/`UpdateGifBody`/`SuccessResponse<T>` 等），不使用 codegen 工具。
  - 新增 `src/api/`：`auth.ts`（`getMe`/`logout`/`discordLoginUrl`）、`gifs.ts`（`listGifs`/`getGif`/`createGif`/`updateGif`/`deleteGif`）、`categories.ts`（`listCategories`/`setDefaultCategory`）、`query-keys.ts`（query key 工廠）。
  - 新增 `src/hooks/api/`：`use-auth.ts`（`useMe`/`useLogout`）、`use-gifs.ts`（`useGifs`/`useGif`/`useCreateGif`/`useUpdateGif`/`useDeleteGif`）、`use-categories.ts`（`useCategories`/`useSetDefaultCategory`），mutation 成功後皆 `invalidateQueries` 對應的 query key。
  - 新增 `.env.example`（`VITE_API_BASE_URL`），`.gitignore` 補上 `.env`（前後端是各自獨立的 Render service，用絕對網址而非 dev proxy 呼叫後端）。
  - `package.json` 新增 `axios`、`@tanstack/react-query`；`devDependencies` 新增 `@tanstack/react-query-devtools`。
  - 計畫文件：`docs/plans/archive/2026-07-30-f2e-axios-react-query.md`。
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
- `ya-resource-app-f2e` 導入 Tailwind CSS v4 + shadcn/ui，並建立登入頁與後台管理頁（GIF 收藏庫）的畫面骨架：
  - 安裝 `tailwindcss`、`@tailwindcss/vite`；`vite.config.ts` 新增 `tailwindcss()` plugin 與 `@/*` → `./src` 的 `resolve.alias`；`tsconfig.json`／`tsconfig.app.json` 同步新增 `paths` 別名（TypeScript 6 已棄用 `baseUrl`，僅設定 `paths`）。
  - 以 `pnpm dlx shadcn@latest init`（preset: `nova`、base color: `neutral`、CSS variables）初始化 shadcn/ui，新增 `components.json`、`src/lib/utils.ts`；並新增 `sidebar`、`button`、`card`、`input`、`label`、`separator` 等元件（`src/components/ui/`，CLI 自動產生，不手動修改）。
  - 安裝 `react-router-dom`，`src/main.tsx` 包上 `<BrowserRouter>`，`src/App.tsx` 定義路由：`/` 導向 `/login`、`/login` → `LoginPage`、`/admin` → `AdminLayout`（`/admin/gifs` → `GifLibraryPage`）。
  - 新增 `src/pages/LoginPage.tsx`（Discord 登入按鈕 + 靜態帳密表單，皆為純 UI）、`src/components/icons/discord-icon.tsx`（shadcn/lucide 無 Discord 品牌圖示，手刻 inline SVG）、`src/layouts/AdminLayout.tsx` + `src/components/app-sidebar.tsx`（`collapsible="icon"` 側邊欄，目前僅「GIF 收藏庫」一個導覽項目）、`src/pages/admin/GifLibraryPage.tsx`（空狀態佔位頁）。
  - 移除預設 Vite 模板檔案：`src/App.css`、`src/assets/{hero.png,react.svg,vite.svg}`、`public/icons.svg`。
  - `eslint.config.js` 的 `globalIgnores` 新增 `src/components/ui`、`src/hooks/use-mobile.ts`（shadcn CLI 自動產生的程式碼觸發既有 `react-hooks`/`react-refresh` 規則，非本次變更引入的問題）。
  - 本次**不含**任何 API 串接（`/auth/*`、`/gifs`、`/categories`）或路由保護。計畫文件：`docs/plans/draft/2026-07-29-f2e-tailwind-shadcn-init.md`。
- `ya-resource-app-f2e` 新增暗黑模式切換：`src/hooks/use-theme.ts`（Context + `useTheme`，與元件分檔以符合 `react-refresh/only-export-components`）、`src/components/theme-provider.tsx`、`src/components/theme-toggle.tsx`；`index.html` 新增防閃爍 inline script（React 掛載前依 `localStorage`/`prefers-color-scheme` 提早套用 `dark` class）；`AdminLayout.tsx`、`LoginPage.tsx` 右上角加上切換按鈕。僅二態（淺色/深色），無「跟隨系統」選單；shadcn init 時已產生的 `.dark` CSS variables 與 Tailwind v4 `@custom-variant dark` 沿用不動。計畫文件：`docs/plans/draft/2026-07-30-f2e-dark-mode.md`。
- `ya-resource-app-f2e` 的 `app-sidebar.tsx` 補上兩項：側邊欄收合（icon-only）時，頂部標題改用 `LayoutDashboard` icon 取代原本的「後」字佔位；側邊欄底部新增 `SidebarFooter` 登出項目（`LogOut` icon），點擊以 `useNavigate` 導回 `/login`（純前端路由，不呼叫 `GET /auth/logout`，因尚未串接登入狀態）。計畫文件：`docs/plans/draft/2026-07-30-f2e-sidebar-logout-and-icon.md`。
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
