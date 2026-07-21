# CLAUDE.md

## 專案概述

ya-resource-app — 個人 monorepo，目前包含：

- `ya-resource-app-b2e/` — 後端服務（Node.js + Express 4 + Jade），目前為 express-generator 產生的初始骨架，尚未實作任何商業邏輯、資料庫或認證機制。這是目前唯一有實際內容的專案。
- `ya-resource-app-f2e/` — 前端服務，目錄目前為空，尚未初始化。

部署目標平台為 Render，採 monorepo 內每個子專案各自對應一個 Render service（透過 Root Directory 指定），前後端可獨立部署、互不影響。

## 常用指令

所有指令皆須在 `ya-resource-app-b2e/` 目錄下執行：

| 指令 | 說明 |
| --- | --- |
| `pnpm install` | 安裝相依套件 |
| `pnpm start` | 啟動伺服器（`node ./bin/www`），預設監聽 `PORT` 環境變數或 3000 |

目前 `package.json` 尚未定義 `test`、`lint`、`dev`（自動重啟）等 script，詳見 [docs/DEVELOPMENT.md](./docs/DEVELOPMENT.md)。

## 關鍵規則

- 本專案採 monorepo 結構，`b2e` 與 `f2e` 為獨立部署單位，切勿讓兩者的相依套件或設定互相耦合。
- `.claude/` 資料夾不進版控（見 `.gitignore`），內含的 skill/settings 僅供本機使用。
- 本專案自 2026-07-21 起改用 **ES Modules**（`import`/`export`），`package.json` 已設定 `"type": "module"`；新增檔案請延用 `import`/`export` 語法，相對路徑 import 需帶副檔名（例如 `./routes/index.js`）。
- 變數宣告自 2026-07-21 起改用 **`const`**（不會重新賦值時一律用 `const`；若後續有需要重新賦值的情境才用 `let`），不再使用 `var`。函式風格仍維持 `function` 表達式，除非使用者明確要求升級為箭頭函式。
- 功能開發前先在 `docs/plans/draft/` 記錄計畫；完成後移至 `docs/plans/archive/`，並同步更新 `docs/FEATURES.md` 與 `docs/CHANGELOG.md`。
- 目前沒有資料庫、認證機制、測試框架，新增這些基礎建設前應先與使用者確認技術選型，不要自行假設。

## 詳細文件

- ./docs/README.md — 項目介紹與快速開始
- ./docs/ARCHITECTURE.md — 架構、目錄結構、資料流
- ./docs/DEVELOPMENT.md — 開發規範、命名規則
- ./docs/FEATURES.md — 功能列表與完成狀態
- ./docs/TESTING.md — 測試規範與指南
- ./docs/CHANGELOG.md — 更新日誌
