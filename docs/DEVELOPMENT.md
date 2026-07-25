# 開發規範

## 模組系統

專案自 2026-07-21 起改用 **ES Modules**（`import` / `export`），`package.json` 已設定 `"type": "module"`。新增程式碼請使用 `import`/`export` 語法（例如 `routes/index.js`、`routes/test.js` 的寫法），相對路徑 import **必須帶副檔名**（例如 `import indexRouter from './routes/index.js'`，不能省略 `.js`，這是 Node.js ESM 的硬性規定，與 CommonJS 的 `require()` 不同）。

變數宣告自 2026-07-21 起改用 **`const`**：不會重新賦值的變數一律用 `const`，只有需要重新賦值時才用 `let`；不再使用 `var`。函式風格仍維持 `function` 表達式，除非使用者明確要求升級為箭頭函式。

`__dirname`/`__filename` 在 ESM 下不是全域變數，需要自行推導（見 `app.js`）：

```js
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
```

CommonJS-only 套件（例如 `debug`）在 ESM 下透過 default import 使用：`import Debug from 'debug'; const debug = Debug('namespace');`。

## 命名規則對照表

| 對象 | 規則 | 範例 |
| --- | --- | --- |
| 路由檔案 | 小寫、對應資源名稱、`routes/` 目錄下 | `routes/test.js` |
| 路由掛載前綴 | 與檔名對應，於 `app.js` 用 `app.use('/前綴', xxxRouter)` 掛載 | `app.use('/test', testRouter)` |
| View 檔案 | 小寫、`.jade` 副檔名、`views/` 目錄下 | `views/index.jade` |
| 靜態資源 | `public/` 底下依類型分子目錄 | `public/stylesheets/style.css` |
| 環境變數 | 全大寫、底線分隔 | `PORT` |
| Prisma model | PascalCase、單數 | `User` |
| Prisma 欄位 | camelCase | `discordId`、`createdAt` |
| `config/`／`lib/`／`middlewares/` 檔案 | 小寫或 camelCase，對應功能名稱 | `middlewares/requireAuth.js` |

## 新增一個 API 路由的步驟

1. 在 `routes/` 新增檔案，例如 `routes/foo.js`，內容遵循現有 `routes/index.js` 的結構（`express.Router()` + `export default router`）。
2. 在 `app.js` 頂部 `import` 該路由檔（記得帶 `.js` 副檔名），並在路由掛載區塊加入 `app.use('/foo', fooRouter)`。掛載順序會影響何時被 404 handler 攔截，需放在 404 handler **之前**。
3. 若該路由需要回傳 JSON，成功回應用 `lib/response.js` 的 `sendSuccess(res, data, statusCode)`（統一 envelope `{ status: "success"[, data] }`），錯誤一律 `next(createError(...))` 交給全域錯誤處理 middleware（見下方「新增 Middleware 的步驟」）；若需要渲染頁面，在 `views/` 新增對應 `.jade` 檔並用 `res.render('foo', { ... })`。
4. 更新 [ARCHITECTURE.md](./ARCHITECTURE.md) 的「API 路由總覽」表格。
5. 若功能較完整，先依「計畫歸檔流程」（見下方）在 `docs/plans/draft/` 寫計畫。

## 新增 Middleware 的步驟

1. 若是全域 middleware（例如驗證、CORS），在 `app.js` 中以 `app.use(...)` 加入，注意插入位置——會影響其之後所有路由是否套用該邏輯。
2. 若是單一路由專屬，直接作為 `router.get('/path', middlewareFn, handlerFn)` 的中間參數傳入。
3. middleware 內若有例外情況需中斷請求，呼叫 `next(err)` 交由 `app.js` 底部的錯誤處理 middleware 統一處理，不要在各處自行 `res.status(...).send(...)`，以維持錯誤處理路徑一致。

## 新增請求驗證（Zod）的慣例

輸入驗證用 `zod`（目前為 **v4**，注意 API 寫法：`z.uuid()` 是 v4 正確的頂層寫法，`z.string().uuid()` 是舊版 v3 寫法，雖然目前版本仍相容但不建議使用）。

1. Schema **就地定義在該路由檔頂部**（例如 `routes/gifs.js`），不要另外拆一個共用 schema 模組——路由檔案數量還不到需要抽共用模組的程度，重複幾行 schema 定義比多一層抽象更符合本專案的最小化慣例（見 `docs/ARCHITECTURE.md` 對 `models/`／`services/` 的相同取捨）。
2. 用 `middlewares/zodValidate.js` 匯出的 `validateBody(schema)`／`validateParams(schema)` 當作路由的中間 middleware，驗證失敗會自動 `next(createError(400, ...))`，套用已有的統一錯誤格式，不需要另外處理。
3. Middleware 順序固定為：`requireAuth` → `validateParams` → `validateBody` → 實際的 handler。
4. **任何路由參數若對應 Prisma `@db.Uuid` 欄位（例如 `:id` 對到 `Gif.id`／`Category.id`），一律要用 `z.object({ id: z.uuid() })` + `validateParams` 驗證**——沒驗證的話，非法格式的 id 會讓 Prisma 丟出沒有 `.status` 的錯誤，落到全域錯誤處理的 500 分支，把 DB 內部錯誤訊息洩漏給呼叫端（`routes/gifs.js`／`routes/categories.js` 已修過這個問題，新路由請比照辦理）。

## 新增資料庫 model 的步驟

資料庫已串接 PostgreSQL + Prisma（見 [ARCHITECTURE.md](./ARCHITECTURE.md#資料庫)）。新增 model 時：

1. 在 `prisma/schema.prisma` 新增／修改 model 定義。
2. 執行 `pnpm exec prisma migrate dev --name <描述性名稱>` 產生並套用 migration（本機需要可連線的 PostgreSQL）。
3. `prisma/migrations/` 底下新產生的檔案需進版控。
4. 完成後更新 [ARCHITECTURE.md](./ARCHITECTURE.md) 的「資料庫」章節，記錄新增/異動的欄位、型別、約束。

## 環境變數表

| 變數 | 用途 | 必要性 | 預設值 |
| --- | --- | --- | --- |
| `PORT` | HTTP server 監聽埠號（`bin/www` 讀取） | 選填 | `3000` |
| `DEBUG` | 設為 `ya-resource-app:server` 可輸出啟動除錯訊息（`debug` 套件） | 選填 | 無輸出 |
| `NODE_ENV` | 控制 cookie flags、Express env、錯誤詳細度；`development`／`production` | production 環境必填（Render 不會自動設定，需手動於 dashboard 加上） | `development` |
| `DATABASE_URL` | PostgreSQL 連線字串，Prisma 讀取 | 必填 | 無 |
| `DISCORD_CLIENT_ID` | Discord OAuth2 app client id | 必填 | 無 |
| `DISCORD_CLIENT_SECRET` | Discord OAuth2 app client secret | 必填 | 無 |
| `DISCORD_CALLBACK_URL` | 註冊在 Discord Developer Portal 的 callback URL | 必填 | 無 |
| `JWT_SECRET` | JWT 簽章密鑰 | 必填 | 無 |
| `JWT_EXPIRES_IN` | JWT 有效期（`jsonwebtoken` 的 `expiresIn` 格式） | 選填 | `7d` |

`.env.example` 記錄上述變數的 placeholder，本機開發時複製為 `.env`（已被根目錄 `.gitignore` 排除，不進版控）。`app.js` 第一行 `import 'dotenv/config'` 會自動載入 `.env`。

## JSDoc 格式說明

目前程式碼**沒有** JSDoc 註解（express-generator 骨架未附）。新增函式時，若邏輯非顯而易見（例如涉及特定業務規則、非標準參數順序），建議採用以下格式，只在「為什麼」不明顯時才寫，不要重複描述函式名稱已表達的內容：

```js
/**
 * @param {string} userId
 * @param {number} amount - 以最小貨幣單位（分）計算，避免浮點數誤差
 * @returns {Promise<Order>}
 */
async function createOrder(userId, amount) {
  // ...
}
```

## 計畫歸檔流程

1. 計畫檔案命名格式：`YYYY-MM-DD-<feature-name>.md`，開發前先存放於 `docs/plans/draft/`。
2. 計畫文件結構：User Story → Spec → Tasks。
3. 功能完成後：移至 `docs/plans/archive/`。
4. 更新 `docs/FEATURES.md` 和 `docs/CHANGELOG.md`。

`docs/plans/draft/` 與 `docs/plans/archive/` 已加入 `.gitignore`，僅保存在本機，不會進版控。
