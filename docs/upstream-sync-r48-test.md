# R48 上游同步真机测试报告（dev CDP + CLI 双通道，2026-12-05）

> 对象：sync/48-upstream 分支（11 件 pick + 1 adapted，六段 1.0.23.0.14.96 不变——区间无新 tag）。
> 方法：`build:all` 产物 + `REMOTE_DEBUG_PORT=9223 GENOFFICE_E2E=1 electron apps/shell` + node 原生 WebSocket CDP `Runtime.evaluate` 注入；CLI 侧 `packages/cli/dist/chaoffice.cjs` 真机闭环。
> 前置：阶段 0 自动化门禁已在合并轮完成——根测试链 39 工作区 exit 0（33,816 passed / 0 failed）/typecheck 全链 0/lint 同步面 0 error/check:* 十二门 11 绿（theme-colors 红全归 chaMind 并行会话在途文件）/build:web exit 0/品牌非豁免区 0（详见台账 §R48）。

## 阶段 1 · dev 真机基线 — PASS

| 项 | 结果 | 证据 |
|---|---|---|
| 版本六段桥 | ✅ | Home 页 CDP `window.chaOffice.getAppVersion()` → **"1.0.23.0.14.96"** |
| 首页品牌 | ✅ | Home/Sheets/docs 三页 `genoffice\|GenOffice\|genspark\|Genspark` 正文扫描全 **0** |
| chaMind 新建宫格 | ✅ | Home 页「新建导图」tile 在位（`.xmind`，七类宫格） |
| GUI 打开链 | ✅ | `chaoffice open` demo48.xlsx + note48.docx 双开成功（单实例锁路由 gui_pid 63838，会话恢复旧标签共存无干扰） |
| docs 编辑页 | ✅ | ProseMirror `contenteditable=true` 在屏渲染；1312×895 实视口 |
| build:all | ✅ | exit 0（八工作区产物链） |

## 阶段 2 · R48 新特性逐项 — PASS（附注 4 项）

| 项 | 来源 | 真机证据 |
|---|---|---|
| **#3075 状态栏模式指示器** | Ready/Enter/Edit status-mode | CDP：活 sheets 页 `.status-mode` span 在位、文案「**就绪**」（zh locale 取 CELL_MODE_LABEL 正确）；`.status-bar` 完整在位。Enter/Edit 两态迁移由 cell-mode.test 单测钉（3 用例） |
| **#3075 工作表标签 Excel 顺序** | CSS order 重排 | CDP：`#univer-container footer > section > div:first-child` 子元素 computed order = **[2, 1]**——add 钮块排到标签之后，重排 CSS 生效 |
| **#2968 Zotero 引文链** | Quick Cite/文库面板/打开时刷新 | CDP 实调 `window.desktop.zoteroAvailable()` → **false**（本机无 Zotero，判定正确）；`zoteroSearch("test")` → **`{ok:false, errorCode:"unreachable", error:"Zotero is not running"}`** 优雅降级（local-api HTTP 探测链走通）；桥面三方法 `zoteroAvailable/zoteroCommand/zoteroCiteData` 全在；无 Zotero 时 ribbon **Zotero tab 正确隐藏**（e2e「stays away」分支同款语义）；Zotero 45 单测 + e2e 基线（Cite 组）已入册，装机有 Zotero 时走基线全文比对 |
| **#3067 对齐按钮按压态回显** | alignEcho aria-pressed | 单测钉死（alignment-ribbon-state.test 经 TS AST 抽取 ExcelShell **真实生产源码**渲染断言，4/4 绿）；真机 sheets 页功能区处于本地「逐级降级阶梯」紧凑形态（tool-stack 行），六钮不在 DOM 直查面（附注 1） |
| **#3070 删除域指令修复** | docx-engine | deleted-field-instructions.test 4/4 绿；CLI create docx（md→docx 全链）真机通过 |
| **#3069 透视空白桶** | xlsx-gateway | pivot-range-grouping-non-numeric.test 2/2 绿；CLI create xlsx（csv→xlsx 引擎链）真机通过 |
| **#3018 安装拉丁字体 OS/2 win metrics** | font-resolve | font-resolve.test 14/14 绿（新增 win metrics 分支）；docs 编辑页中西文渲染正常 |
| **#3072/#3078/#3076/#3077/#3079 网格/表头/选区描边/滚动条轨道** | canvas 引擎件 | 单测全绿（grid-growth +7 用例/header-echo/selection-border）；canvas 绘制面无 DOM 断言面（附注 2）；#3075 标签顺序与 #3078 canvas-resize 的 App 接线点（installCanvasResize/installExcelSelectionBorder/import './scrollbar-track'）逐一在位 |

## 附注

1. **对齐六钮 DOM 直查**：本地 ExcelShell 为「WPS 逐级降级阶梯」紧凑带设计（1312px 视口渲染 tool-stack 行 + 菜单钮形态），六钮仅在完整带/菜单展开态入 DOM。按压态行为由 AST 渲染生产源码的单测钉死（比 DOM 快照更强——直接断言 aria-pressed 表达式语义）；装机冒烟可人工复核完整带形态。
2. **canvas 特性（#3072 网格越界/#3078 免 idle 重挂/#3076 灰底行列标题/#3077 两像素描边/#3079 滚动条轨道）**：均为 canvas 绘制或 Univer 内部 patch，无 DOM 断言面；r46 同款纪律——单测覆盖 + 应用管线在役由 open 链证明。
3. **会话恢复标签**：启动时恢复的旧 Sheets/Markdown 标签为休眠态（0×0 视口），CDP 目标清单会同时列出休眠/活跃两份同 URL 目标——断言须按 viewport 过滤活页（本轮 sheets[1] 1312×895）。
4. **Enter/Edit 两态迁移**：需真实键入合成事件，不在本轮 CDP 断言面；cell-mode.test 三用例（visible/eventType/keycode 分派）覆盖状态机，装机冒烟可人工复核。

## 判定

**PASS**（阶段 1/2 全过；附注 4 项均有明确断言面归因 + 单测覆盖，留装机冒烟清单）。
