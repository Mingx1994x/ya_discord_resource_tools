# ya-resource-app

個人開發的全端 monorepo。目前僅 `ya-resource-app-b2e`（後端）有實際內容，`ya-resource-app-f2e`（前端）尚未初始化。

## 專案結構

```
ya-resource-app/
├── .gitignore
├── CLAUDE.md
├── docs/                       # 本文件所在目錄
└── ya-resource-app-b2e/        # 後端服務（詳見下方）
    └── ya-resource-app-f2e/    # 前端服務（尚未初始化，目前為空目錄）
```

> 注意：`ya-resource-app-f2e/` 與 `ya-resource-app-b2e/` 實際上是同一層的手足目錄，而非巢狀關係，此處僅示意 monorepo 內的兩個子專案。

## 技術棧

### 後端（ya-resource-app-b2e）

| 項目 | 選型 | 版本 |
| --- | --- | --- |
| 執行環境 | Node.js | v22.17.1（開發機版本，專案未鎖定 `engines`） |
| 套件管理 | pnpm | 10.x（有 `pnpm-lock.yaml`） |
| Web 框架 | Express | ~4.16.1 |
| View Engine | Jade（已更名為 Pug，但專案仍使用舊版 `jade` 套件） | ~1.11.0 |
| HTTP 日誌 | morgan | ~1.9.1 |
| Cookie 解析 | cookie-parser | ~1.4.4 |
| 錯誤處理 | http-errors | ~1.6.3 |
| 除錯輸出 | debug | ~2.6.9 |

目前**沒有**：資料庫、ORM、認證機制（JWT/Session）、測試框架、Linter、TypeScript、環境變數管理套件（如 dotenv）。這些都是後續依實際開發目標決定的技術選型，尚未動工。

### 前端（ya-resource-app-f2e）

尚未初始化，技術棧待定。

## 快速開始

```bash
cd ya-resource-app-b2e
pnpm install
pnpm start
```

伺服器預設監聽 `http://localhost:3000`（可用 `PORT` 環境變數覆寫）。啟動後可驗證：

```bash
curl http://localhost:3000/        # 回傳 Jade 渲染的首頁（HTML）
curl http://localhost:3000/test    # 回傳純文字 "respond with a resource"
```

## 常用指令

| 指令 | 說明 |
| --- | --- |
| `pnpm install` | 安裝相依套件 |
| `pnpm start` | 啟動伺服器（`node ./bin/www`） |

## 文件索引

| 文件 | 內容 |
| --- | --- |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | 目錄結構、啟動流程、路由總覽 |
| [DEVELOPMENT.md](./DEVELOPMENT.md) | 開發規範、命名規則、計畫歸檔流程 |
| [FEATURES.md](./FEATURES.md) | 功能清單與完成狀態 |
| [TESTING.md](./TESTING.md) | 測試規範與指南 |
| [CHANGELOG.md](./CHANGELOG.md) | 更新日誌 |
