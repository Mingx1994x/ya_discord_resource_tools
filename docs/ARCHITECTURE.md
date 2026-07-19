# 架構文件

## 目錄結構

```
ya-resource-app-b2e/
├── app.js                       # Express app 組裝：middleware、view engine、路由掛載、錯誤處理
├── bin/
│   └── www                      # 進入點（executable）：建立 HTTP server、讀取 PORT、啟動監聽
├── routes/
│   ├── index.js                 # 掛載於 "/"，回傳 Jade 渲染的首頁
│   └── test.js                  # 掛載於 "/test"，回傳純文字（express-generator 預設 users route 改名而來）
├── views/
│   ├── layout.jade               # 共用 HTML layout，定義 <head> 與 block content
│   ├── index.jade                # 首頁內容，extends layout
│   └── error.jade                # 錯誤頁內容，extends layout
├── public/
│   └── stylesheets/
│       └── style.css             # 靜態樣式，由 express.static 提供
├── package.json                  # 相依套件與 start script
├── pnpm-lock.yaml                 # pnpm 鎖定檔
└── node_modules/                  # 已 gitignore
```

這是 `express-generator --view=jade` 產生的標準骨架，額外加上一支 `routes/test.js`（內容與 generator 預設的 `users.js` 相同，只是路由前綴改為 `/test`）。目前沒有 `models/`、`controllers/`、`services/`、`middlewares/`、`config/` 等分層目錄——所有邏輯都直接寫在 route handler 裡。當功能開始增加、需要拆分邏輯層時，應在 `docs/plans/draft/` 先寫計畫再動工（見 [DEVELOPMENT.md](./DEVELOPMENT.md)）。

## 啟動流程

1. `pnpm start` 執行 `node ./bin/www`。
2. `bin/www` 載入 `../app.js`（取得已組裝好 middleware 與路由的 Express app 實例）。
3. `bin/www` 從 `process.env.PORT` 讀取埠號，若未設定則預設 `3000`（`normalizePort` 處理字串/數字/named pipe 三種情況）。
4. 以 `http.createServer(app)` 建立 HTTP server 並呼叫 `server.listen(port)`。
5. 綁定 `error` 事件（處理 `EACCES`/`EADDRINUSE` 等常見錯誤並印出易讀訊息後 `process.exit(1)`）與 `listening` 事件（透過 `debug('ya-resource-app:server')` 印出監聽位址，預設不會顯示在一般 console，需設定 `DEBUG=ya-resource-app:server` 環境變數才會輸出）。

`app.js` 內的 middleware 掛載順序（此順序即實際執行順序，影響行為）：

1. `morgan('dev')` — 每個請求印出方法/路徑/狀態碼/耗時
2. `express.json()` — 解析 `application/json` request body
3. `express.urlencoded({ extended: false })` — 解析 `application/x-www-form-urlencoded` body
4. `cookieParser()` — 解析 Cookie 到 `req.cookies`
5. `express.static(public/)` — 提供 `public/` 底下的靜態檔案（優先於後續路由）
6. `indexRouter`（掛載於 `/`）
7. `testRouter`（掛載於 `/test`）
8. 404 handler — 任何未被上述路由攔截的請求，透過 `http-errors` 產生 404 並丟給錯誤處理 middleware
9. 錯誤處理 middleware — 開發模式（`app.get('env') === 'development'`）下會把完整 error 物件傳給 view，否則只給空物件；一律渲染 `views/error.jade`

## API 路由總覽

| 前綴 | 檔案 | 方法 | 認證 | 說明 |
| --- | --- | --- | --- | --- |
| `/` | `routes/index.js` | GET | 無 | 渲染 `views/index.jade`，傳入 `{ title: 'Express' }`，回傳 HTML |
| `/test` | `routes/test.js` | GET | 無 | 直接 `res.send('respond with a resource')`，回傳純文字（`Content-Type: text/html`，非 JSON） |

目前沒有任何路由要求認證，也沒有任何路由回傳 JSON API 格式——兩者都是渲染 HTML 或回傳純文字。**尚未定義統一回應格式**（例如 `{ success, data, error }` 這類 envelope）；若之後要開發 API-first 的後端，這是需要優先制定的規範，並應同步記錄於本文件。

## 認證與授權機制

**尚未實作。** 目前沒有任何 middleware 檢查身份或權限，所有路由對外皆為公開。若後續加入認證，需在此補充：使用的機制（JWT / Session / OAuth）、token 存放位置（Header / Cookie）、有效期、refresh 流程、以及哪些路由受保護。

## 資料庫

**尚未串接。** 目前沒有任何資料庫連線、ORM 或 migration 工具。若後續選型（例如 PostgreSQL + Prisma，或 MongoDB + Mongoose），需在此補充：連線設定方式、schema 定義（每張表/collection 的欄位、型別、約束、索引）、migration 執行方式。

## 第三方整合

目前無任何第三方服務整合（金流、通知、雲端儲存等）。
