# 測試規範

## 現況

專案目前**沒有安裝任何測試框架**（`package.json` 未列出 `jest`、`mocha`、`vitest`、`supertest` 等套件），也沒有 `test/` 或 `__tests__/` 目錄，`package.json` 內無 `test` script。這份文件先記錄未來導入測試時的建議規範；一旦實際導入，需回頭補上「測試檔案表」與「執行順序與依賴關係」等章節的真實內容。

## 測試檔案表

（尚無測試檔案）

## 執行順序與依賴關係

（尚無測試，無需求）

## 輔助函式說明

（尚無測試輔助函式）

## 導入測試框架的建議步驟

1. 與使用者確認測試框架選型（Express 生態常見組合：`jest` + `supertest`，或 `mocha` + `chai` + `supertest`）。
2. 安裝為 `devDependencies`（例如 `pnpm add -D jest supertest`）。
3. 在 `package.json` 新增 `"test": "jest"`（依選型調整），並更新 [README.md](./README.md) 的常用指令表。
4. 建立 `test/` 目錄，測試檔案命名建議與被測檔案對應，例如 `routes/index.js` → `test/routes/index.test.js`。
5. 針對現有兩個 placeholder 路由（`GET /`、`GET /test`）撰寫基本的 HTTP 層測試（使用 `supertest` 直接對 `app.js` export 的 app 實例發送請求，不需要真的啟動 `bin/www` 監聽埠號），驗證 status code 與回應內容。
6. 之後每新增一個路由/功能，同步新增對應測試，並在本文件的「測試檔案表」記錄檔案路徑與涵蓋範圍。

## 常見陷阱

- `app.js` 的 `module.exports = app` 已經是可直接注入 `supertest` 的物件，測試時不需要透過 `bin/www` 實際監聽埠號，避免測試之間搶埠號或忘記關閉 server 導致測試掛起。
- `views/error.jade` 會依 `app.get('env')` 是否為 `development` 決定要不要把完整 stack trace 傳給前端；測試錯誤處理路徑時要注意 `NODE_ENV` 設定會影響回應內容是否包含 stack trace。
- 目前 `routes/test.js` 的路由前綴是 `/test`，與測試框架的 `test/` 目錄命名無關，撰寫測試時避免混淆兩者。
