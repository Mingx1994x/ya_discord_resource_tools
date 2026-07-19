# 功能清單

專案目前仍是 express-generator 產生的初始骨架，尚未開發任何實際業務功能。以下記錄目前存在的兩個 placeholder 端點，供後續替換/擴充時參考現況。

## 首頁（`GET /`）— 已完成（scaffold placeholder）

- **檔案**：`routes/index.js` + `views/index.jade`
- **行為**：無查詢參數、無 request body。呼叫 `res.render('index', { title: 'Express' })`，`views/index.jade` 會 extends `views/layout.jade`，輸出 `<h1>Express</h1>` 與 `<p>Welcome to Express</p>`。
- **回應格式**：`text/html`，非 JSON。
- **錯誤情境**：目前沒有任何條件分支會導致錯誤；若 view 渲染失敗（例如 jade 語法錯誤），會被 Express 預設機制丟給 `app.js` 底部的錯誤處理 middleware，渲染 `views/error.jade` 並回傳對應 status。
- **後續**：這是預設首頁，尚未決定實際產品用途（例如 API 服務通常首頁只回傳健康檢查資訊，或直接不需要此頁面）。

## 測試端點（`GET /test`）— 已完成（scaffold placeholder）

- **檔案**：`routes/test.js`
- **行為**：無查詢參數、無 request body。直接 `res.send('respond with a resource')`。
- **回應格式**：純文字字串，`Content-Type` 由 Express 依內容自動判定為 `text/html; charset=utf-8`（並非 JSON API 格式）。
- **錯誤情境**：無任何錯誤處理邏輯，因為沒有可能失敗的操作。
- **後續**：這是 express-generator 預設 `users` 路由改名而來的殘留範例端點，不對應任何實際「使用者」或「測試」邏輯，未來若不需要應直接移除或替換為真正的功能路由。

## 尚未開發

- 使用者系統（註冊/登入/認證）
- 資料庫串接與任一資料模型
- 任何形式的 API-first JSON 端點與統一回應格式
- 測試（單元/整合）
- 錯誤碼規範（目前錯誤處理僅依賴 `http-errors` 產生的通用 status/message，無自訂錯誤碼）

待與使用者確認具體開發目標後，此文件會逐步補齊實際功能的行為描述、查詢參數、必填欄位、業務邏輯與錯誤情境。
