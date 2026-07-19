# Changelog

## [Unreleased]

### Added

- 以 `express-generator --view=jade` 建立 `ya-resource-app-b2e` 後端骨架，包含 `app.js`、`bin/www`、`routes/index.js`、`views/*.jade`、`public/stylesheets/style.css`。
- 額外新增 `routes/test.js`（掛載於 `/test`，回傳純文字回應）。
- 建立 monorepo 版控：於專案根目錄執行 `git init`，設定 `.gitignore`（排除 `node_modules/`、`.pnpm-store/`、`.claude/`、`docs/plans/draft/`、`docs/plans/archive/` 等）。
- 建立 `ya-resource-app-f2e` 前端目錄（目前為空，尚未初始化）。
- 建立專案文件結構：`CLAUDE.md` 與 `docs/`（README、ARCHITECTURE、DEVELOPMENT、FEATURES、TESTING、CHANGELOG）。
