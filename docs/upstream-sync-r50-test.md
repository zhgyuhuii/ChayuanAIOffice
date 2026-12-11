# R50 上游同步真机测试报告（chayuan-smoke 技能首轮执行，2026-12-11）

> 对象：main=91a429114（sync/r50 merge：上游 53229eda..f444c55a 13 提交全吸收+适配件 2+审查补漏 2，六段 1.0.25.0.14.625 维持）。
> 方法：chayuan-smoke 技能——`build:all` 产物 + `REMOTE_DEBUG_PORT=9223 GENOFFICE_E2E=1 npx electron apps/shell` + node 原生 WebSocket CDP `Runtime.evaluate` 注入；通用面九编辑器 + R50 影响域逐项。
> 前置：阶段 0 自动化门禁已在合并轮完成（终态见 docs/upstream-sync.md §R50）。

## 阶段 1 · dev 真机基线

| 项 | 结果 | 证据 |
|---|---|---|

## 阶段 2 · R50 影响域逐项

| 项 | 来源 | 真机证据 |
|---|---|---|

## 阶段 3 · 通用面九编辑器

| 编辑器 | 新建 | 打开 | 编辑 | 插入 | 保存回环 | 撤销重做 |
|---|---|---|---|---|---|---|

## 附注

## 判定
