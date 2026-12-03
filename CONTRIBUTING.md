# 贡献指南

感谢你愿意为 MINDSPACE 花时间。这份文档说明怎么把改动安全地并进来。

## 开发环境

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck  # vue-tsc --noEmit
npm run build      # 类型检查 + 生产构建
```

Node.js >= 20。

## 提交前请确认

1. `npm run typecheck` 无错误。
2. `npm run build` 通过。
3. 若改动涉及界面或交互，在 `.qa/` 里跑一遍相关脚本（见 README「质量保障」）。
4. 不要提交 `node_modules/`、`dist/`、`.qa/profiles/`、`.qa/downloads*/`、`.qa/tmp/`、`.qa/*.log`。

## 代码约定

- **单一数据源**：所有业务状态写入 `src/stores/workspace.ts`，不要在组件里另建一份副本。
- **持久化**：新增业务集合时，在 `src/utils/storageRegistry.ts` 注册存储键与版本号，不要绕过现有信封机制。
- **图片**：图片资源走 IndexedDB，笔记正文只保存资源 id（`mindspace:image/<id>`），不要把 Base64 写进笔记内容。
- **清洗**：任何进入 `v-html` 或编辑器的 HTML 都必须经过 `src/utils/noteRichText.ts` 的 `sanitizeRichHtml`，新增标签或属性要同步更新白名单。
- **样式**：颜色、圆角、间距等一律走 `src/styles/tokens.css` 的令牌，不要在组件里写死色值。
- **注释**：解释「为什么」，而不是「做了什么」。

## 提交信息

用中文或英文均可，保持简洁清晰：

```
feat(notes): 支持笔记正文图片拖拽调整尺寸
fix(backup): 恢复失败时逐层回滚界面状态
docs(readme): 补充自动化验收脚本说明
```

常用前缀：`feat` / `fix` / `refactor` / `docs` / `test` / `chore` / `perf`。

## 不接受的改动

- 引入后端、账号体系或云端同步（当前定位是纯本地单机应用）。
- 引入重量级 UI 组件库或状态管理插件。
- 与主分支大幅冲突的大规模重构（先开 Issue 讨论）。

## 报告问题

提交 Issue 时请附上：复现步骤、期望结果、实际结果、浏览器与系统版本。界面问题附截图会更好定位。
