# ya-resource-app

個人開發的全端 monorepo，包含 `ya-resource-app-b2e`（後端）與 `ya-resource-app-f2e`（前端）。

## 專案結構

```
ya-resource-app/
├── .gitignore
├── CLAUDE.md
├── docs/                       # 本文件所在目錄
├── ya-resource-app-b2e/        # 後端服務（詳見下方）
└── ya-resource-app-f2e/        # 前端服務（詳見下方）
```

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
| 資料庫 | PostgreSQL | - |
| ORM | Prisma | ^6.19.3 |
| 認證（第三方登入） | passport + passport-discord-auth | ^0.7.0 / ^1.2.0 |
| 登入狀態 | JWT（httpOnly cookie） | jsonwebtoken ^9.0.3 |
| 環境變數管理 | dotenv | ^17.4.2 |

目前**沒有**：測試框架、Linter、TypeScript。這些是後續依實際開發目標決定的技術選型，尚未動工。

### 前端（ya-resource-app-f2e）

| 項目 | 選型 |
| --- | --- |
| 建置工具 | Vite 8 |
| 框架 | React 19 + TypeScript 6 |
| CSS | Tailwind CSS v4 |
| UI 元件庫 | shadcn/ui |
| 路由 | react-router-dom v7 |

已建立登入頁（`/login`）與後台管理頁（`/admin/gifs`，GIF 收藏庫）的畫面骨架，**尚未串接任何 API**。詳見 [ARCHITECTURE.md](./ARCHITECTURE.md#前端ya-resource-app-f2e)。

## 快速開始

```bash
cd ya-resource-app-b2e
cp .env.example .env   # 填入 DISCORD_CLIENT_ID/SECRET、JWT_SECRET 等變數（DATABASE_URL 預設值已對齊 docker-compose.yml）
docker compose up -d   # 啟動本機 PostgreSQL（需要 Docker Desktop 已啟動）
pnpm install
pnpm exec prisma migrate dev --name init_user   # 首次執行，建立資料表
pnpm start
```

伺服器預設監聽 `http://localhost:3000`（可用 `PORT` 環境變數覆寫）。啟動後可驗證：

```bash
curl http://localhost:3000/        # 回傳 Jade 渲染的首頁（HTML）
curl http://localhost:3000/test    # 回傳純文字 "respond with a resource"
```

Discord 登入流程需在瀏覽器開啟 `http://localhost:3000/auth/discord` 手動測試（見 [ARCHITECTURE.md](./ARCHITECTURE.md#認證與授權機制)）。

```bash
cd ya-resource-app-f2e
pnpm install
pnpm dev
```

前端預設於 `http://localhost:5173` 開啟，畫面骨架已完成但**尚未串接** `b2e` 的 API。

## 常用指令

### 後端（ya-resource-app-b2e）

| 指令 | 說明 |
| --- | --- |
| `pnpm install` | 安裝相依套件（`postinstall` 會自動執行 `prisma generate`） |
| `pnpm start` | 啟動伺服器（`node ./bin/www`） |
| `pnpm exec prisma generate` | 依 `prisma/schema.prisma` 產生 Prisma Client |
| `pnpm exec prisma migrate dev --name <name>` | 本機開發：建立並套用新 migration |
| `pnpm exec prisma migrate deploy` | 正式環境：套用既有 migration（不產生新 migration） |
| `pnpm exec prisma studio` | 開啟資料庫瀏覽 GUI（`http://localhost:5555`） |
| `docker compose up -d` | 啟動本機 PostgreSQL（`docker-compose.yml`，資料存於 named volume `pgdata`） |
| `docker compose down` | 停止本機 PostgreSQL（不加 `-v` 的話 volume 資料仍保留） |

### 前端（ya-resource-app-f2e）

| 指令 | 說明 |
| --- | --- |
| `pnpm install` | 安裝相依套件 |
| `pnpm dev` | 啟動 Vite 開發伺服器 |
| `pnpm build` | `tsc -b && vite build` |
| `pnpm lint` | ESLint |
| `pnpm preview` | 預覽 production build |

## 文件索引

| 文件 | 內容 |
| --- | --- |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | 目錄結構、啟動流程、路由總覽 |
| [DEVELOPMENT.md](./DEVELOPMENT.md) | 開發規範、命名規則、計畫歸檔流程 |
| [FEATURES.md](./FEATURES.md) | 功能清單與完成狀態 |
| [TESTING.md](./TESTING.md) | 測試規範與指南 |
| [CHANGELOG.md](./CHANGELOG.md) | 更新日誌 |
