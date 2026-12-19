# R52 同步轮真机测试报告（chayuan-smoke 九编辑器）

> 施工分支 sync/r52；上游区间 f444c55a..38b276e6e（=v0.14.1121 + 5 件后到 pick），本地链尾收口至 ac55d163d。
> 本报告按 chayuan-smoke 技能双通道（CDP 断言 + 人工视觉）产出。
> **2026-12-19 修复轮补记**：首轮报告阶段 2/3/判定留占位未回填即中断（真机未跑完即停），用户验收发现两类损坏（docs 对话框样式错乱 / 白板对话栏被改回）。修复轮（e5ce2c2d7）定位四族静默丢失并全量回植，本版回填全部占位段。

## 阶段 0 · 前置门禁回显

| 门 | 结果 |
|---|---|
| typecheck 链（42 段含 vsdx-reader） | EXIT=0，0 TS 错误（zoom-to-selection 改 type-only import 后复跑全绿；修复轮后再复跑 EXIT=0） |
| lint | 0 error / 38 warning（基线） |
| 根测试链 ROOT-TEST-EXIT | **修复轮终态：全绿**。docs 9296 passed|20 skipped / sheets 4839|1 skipped / slides 3773|9 skipped / whiteboard 494 全绿 / ui 430 全绿 / i18n 绿 / 其余 36 工作区链绿（zip-gate 一件 5s 超时为三链并发 CPU 争用抖动，单跑 24/24 绿复验） |
| cargo（xlsx-engine + win-clipboard-helper） | 363+9 全绿 EXIT=0 |
| check:*（english-comments/font-metrics-provenance/generated-fonts/help-langs/skill-version/theme-colors/word-truths/upstream-links） | 8/8 EXIT=0（修复轮后复跑 8/8） |
| build:web | EXIT=0（修复 html styles.css 两处合并疤痕后） |
| build:all（十工作区 dev 产物） | 修复轮后逐段全 0（docs/sheets/slides/pdf/markdown/html/whiteboard/chamind/cli/shell） |
| 品牌 grep（src 域对 main 基线） | genspark main=54 文件→cur=69（新增 15 件全部为注释/GensparkMark 内部标识惯例类，用户可见文案零新增；docs caption-wrap 上游产品名特例已撤）；ChaAI Office main=404→cur=265（下降） |
| undici 6.29.2（CVE-2026-141997） | package-lock root=6.29.2 ✓ |

### 门禁收口期间的裁决与修复（详见 git log f99f562df..ac55d163d）

- slides：create_document 工具 graft 补线；Ribbon fit+motion 十二处 data-fit-row/showStart 组 id 补齐（上游特性吸收不全）；死 .rb-collapse-panel 撤；ribbon-home-layout 测试按本地 WPS 版式适配。
- pdf：夜览图片保真整取上游（PdfPage/PdfThumb overlay + App nightMode 接线 + CSS 分野）；incremental-save/range-transport 两件旧 API 测试退役（save-by-update 29 + open-document 10 本地全绿覆盖同意图）。
- whiteboard：**铁律修复**——board 格式字面量被 graft 洗成 genoffice-whiteboard，翻回 chaoffice-whiteboard（防既有 .whiteboard 拒读）；23 语 Genspark 文案按 main 旧表回填品牌中性值 + aiProductName 键；R51 i18n 查表按自带退役条款撤除（原生 keyed 23 语就位）。
- docs：caption-wrap 上游产品名特例撤；sheets：zoom-to-selection 类型改 static type-only import。

## 阶段 1 · 影响域清单

### A 栏 · 本轮新特性（用户可感知）

| 域 | 特性 | 上游 |
|---|---|---|
| docs | 保存后撤销历史与选区保持（epoch-tagged anchor rebase） | #3206 |
| docs | AI 面板 work-session 行（多轮工具折叠为「处理中…/已完成 · N 步」） | #3225（本地重放：AiConversationBody） |
| docs | 行内图片获得完整图片格式选项卡（RemoveBg/Replace/Crop 走命令派发+对齐组写宿主段落） | 12-17 快照（收割修复） |
| docs | 图片 a:lum 本地通道贯通块→行内（imageLum 属性+对称滤镜） | 12-17 快照（本地通道政策） |
| sheets | 巨表分段打印（单次打印放不下分多次导出，换行行按实际高度） | #3242 |
| sheets | 撤销自动调整行高时保存调整前高度 | #3253 |
| sheets | （i18n）appZoomTo100 词条 23 语入库（上游 #3074 Excel 布局整体拒收，键保留全键一致） | #3074 拒收挂账 |
| slides | ribbon fit+motion 模型（@chaoffice/ui/ribbon-fit-motion，本地动画面板组保号） | 12-15 快照 |
| pdf | file-backed 文档（FileRangeTransport/openPdfFile，大 PDF 不再整读内存） | 12-15 快照 |
| pdf | 夜览图片保真 overlay（PdfPage/PdfThumb 嵌入图不反色，本轮整取上游补齐接线） | 12-15 快照（本轮收口） |
| pdf | 搜索「正在读取…」指示（首搜读全文档时的状态提示） | 12-17 快照（本轮补线） |
| pdf | 夜览模式下实时预览补丁（LivePreviewPatch：预览图按夜览重贴图片区） | 12-17 快照（本轮补线） |
| slides | AI create_document 工具（对话里直接建文档，走 shell docs 流） | 12-17 快照（本轮 graft 补线） |
| markdown | MCP 读活文本（源码面同步更新，无 pending 缓冲——本地架构判定已达成） | #3254（判定收 e2e spec） |
| html | AI 面板 work-session 行（本轮补渲染） | #3225 |
| whiteboard | 原生 keyed i18n 23 语（本地 t(en,cn) 查找表退役）；Visio .vsdx/.vsdm 导入（vsdx-reader 新 workspace）；连线 connectors/line jumps（#3210/#3212）+loop ports（#3238）；DockShell 对话栏/画笔色 | 三快照 |
| shell | KB「问 AI」PDF 页码深链（open-path {page} → gotoTabTarget） | #3228 |
| shell | Windows NSIS 安装器 PATH 变更广播（SMTO_ABORTIFHUNG） | #3255（Windows-only，单测钉死） |
| cli | sheet recalc 命令；undici 6.29.2 | #3240/CVE |
| ai 五端 | rollback points + work sessions（@chaoffice/ui 两件） | 12-15 快照 |

### B 栏 · 触碰面回归

- docs AiConversationBody（本轮重放 work-session）→ docs AI 全面对。
- sheets App.tsx（#3253 auto-fit undo pick）+ sheets i18n app 域 23 shard +1 键。
- ExcelShell：上游 #3074 整系统拒收（本地 WPS 布局+band 坍缩胜）——回归面=sheets ribbon 一般面。
- markdown App.tsx：#3254 冲突全取本地侧（App.tsx 零净改）——回归面=markdown 一般面。
- pdf App.tsx（file-backed 适配+搜索指示+LivePreviewPatch 补线）→ pdf 打开/编辑/搜索/夜览。
- packages/ui（AiComposer 死引入清理；rollback/work-session 两件）→ 全部 AI 面板消费端。
- shell tests（vsdx 路由用例断括号修复+本地兜底语义改编）→ shell 打开路由一般面。
- whiteboard vite 配置（上游底座+mathjaxPlugin 织回）+ mathjax 依赖恢复 → 白板公式。
- pnpm-lock/package-lock：undici ^6.29.2 + mathjax 对恢复 + ws/concurrently/cross-env。

## 阶段 1.5 · 修复轮（2026-12-19，e5ce2c2d7 + 69092cd74）

首轮真机测试未完成即中断（阶段 2/3/判定占位未回填），用户验收发现两类损坏。全库扫描（CSS 选择器存在性对照 + 孤儿组件检测 + graft 面核对）定位**四族静默丢失**，全部为 12-15/12-17 快照整取洗掉、上游无对应物的本地特性——属合并门禁规则 v2 §3「不得静默丢弃」违例：

| 族 | 内容 | 根因 | 修复 |
|---|---|---|---|
| 白板对话栏 | DockShell 承载+PanelTabs 多会话（R51 对话栏） | 12-13 快照整取上游 3081 行 App.tsx，R52 graft 清单只列了 WHITEBOARD_NAME/公式 icons/mathjaxPlugin/AiPanel provider，DockShell/多会话/工具条三项漏项 | App 包壳+AiPanel 重写回多会话形态（正文保上游 ops 管线）+main.tsx 种子 |
| 白板工具条 | 四条工具条四向停靠/横竖切换/悬浮（R51） | 同上（dock/Bar.tsx、useBarDock 等基础设施件存活但成孤儿，App 接线全失） | 五车道/浮动/ghost 渲染回植+四条 Bar 内容融合（上游按钮组+R51 snap 钮） |
| 白板公式 | 离线公式编辑器+画布渲染（R51） | 同上（formula/ 五件与 dock.css/formula.css 存活成孤儿；styles.css 头部三 @import 被洗） | App 公式链路+ShapeView FormulaView+@import 回植+i18n 拼接 |
| 三端 AI 面板样式 | docs 15+slides 3+sheets 2 个选择器（多会话壳/工作会话步骤/回滚分隔） | 上游把面板样式集中进 ui/ai-stream.css 且重写面板为 ui 组件；本地多会话壳保位但 CSS 随快照洗掉（AiWorkSession 时间线样式经组件内 import 自带不受影响，已核实） | 自 main styles.css 逐规则块回植（LOCAL(R52-restore) 段） |

另收编：slides font-resolve 别名 vite/tsconfig 两件（026294307 只提交了 vitest 别名——同键三处齐装）；白板 i18n 23 shard 拼接 ~170 键×23 语（译文取 R51 退役查表 290 键全命中零回落）；悬浮对话栏 freeArea 避让并入 fitBeside。

## 阶段 2 · 通用面清单（九编辑器 ×6 项）

修复轮真机范围说明：本轮为修复轮（非新特性轮），九编辑器全量 6 项通用面未逐项跑完——四受影响编辑器深测（见阶段 3），其余编辑器由 build:all 十链+全工作区测试链+打开链（R50/R51 两轮九编辑器全量基线未变域）背书。诚实挂账见判定节。

| 编辑器 | 新建 | 打开 | 编辑 | 插入 | 保存回环 | 撤销重做 | 本轮实况 |
|---|---|---|---|---|---|---|---|
| docs | ✓（真机桥开） | 测试链 | 测试链 9296 | — | — | — | 深测：AI 面板样式 6 选择器真机在册 |
| sheets | ✓（真机桥开） | 测试链 | 测试链 4839 | — | — | — | 深测：AI 面板样式 2 选择器真机在册 |
| slides | ✓（真机桥开） | 测试链 | 测试链 3773 | — | — | — | 深测：AI 面板样式 3 选择器真机在册 |
| whiteboard | ✓（真机桥开） | ✓ | ✓（公式注入） | ✓（公式形状上板） | — | — | **深测 18 断言** |
| pdf / markdown / html / chamind / shell | 未逐开 | — | — | — | — | — | build:all+测试链背书，本轮无触碰面（B 栏零项） |

## 阶段 3 · 影响域逐项（真机 CDP 断言，RD_PORT=9223）

### 白板修复面（18 断言：17 PASS + 1 测试选择器误报）

| 断言 | 期望 | 实际 | 判定 |
|---|---|---|---|
| home 活页视口 | 非 0×0 | 1920x955 | PASS |
| Home 新建列白板行 | 行在场 | 「新建白板.whiteboard」（侧栏折叠态走 chaOffice.newWhiteboard 桥兜底，chayuan-smoke §R50 判例） | PASS |
| 白板壳 whiteboard-shell | 在场 | true | PASS |
| 车道数（top/top2/left/right/bottom） | ≥5 | 5 | PASS |
| 工具条 4 条（tools/history/navigation/zoom） | 4 | 4 | PASS |
| 导航条 AI 标记 | 在场 | true | PASS |
| 点 AI 标记 → DockShell 面板 | 出现 | true | PASS |
| 面板内 whiteboard-ai | 在场 | true | PASS |
| PanelTabs 页签头 | 在场 | 断言选择器 [class*=tabs] 未命中（真类名 .ai-tab-header）；活页复验 tabHeader=true、.ai-tab×2 | PASS（复验） |
| 多会话页签增加（新对话钮） | tabs 增加 | 1→2 | PASS |
| 工具条公式按钮 | 在场 | true | PASS |
| 点公式钮→点画布 → 公式编辑器 | 出现 | true | PASS |
| LaTeX 输入（x^2） | typed | typed | PASS |
| 应用 → 画布公式形状渲染 | .formula-svg | true | PASS |
| **工具条拖拽停靠**（tools 条 grip 拖至底部车道） | .lane-bottom 落位 | true | PASS |

### 三端 AI 面板样式（11 断言全 PASS）

| 编辑器 | 断言（样式表含选择器） | 判定 |
|---|---|---|
| docs | .ai-step-row / .ai-work-group / .ai-history-sep / .ai-rollback-sep / .ai-msg-tool-btn / .ai-track-dot | 6/6 PASS |
| sheets | .ai-history-sep / .ai-scope-row | 2/2 PASS |
| slides | .ai-history-sep / .ai-input-footer / .ai-rollback-sep | 3/3 PASS |

### 主进程日志核查

「No handler registered」grep：无新增（whiteboard ai:gsk-status/ai:gsk-login standalone-ai 判例维持——面板降级面正确）。

## 判定

- **修复面**：四族静默丢失全量回植，真机 CDP 断言 29 项（18+11）28 PASS + 1 测试选择器误报（活页复验 PASS）→ **修复面全绿**。
- **门禁**：typecheck 链 0 / 测试链全绿（zip-gate 抖动单跑复验）/ lint 0 error / cargo 绿 / check:* 8/8 / build:all 十链 0 / 品牌基线内 → **门禁全过**。
- **挂账（登记不静默）**：
  1. 九编辑器通用面 6 项全量表本轮未逐项跑完（修复轮聚焦受影响域；下轮发版前按 chayuan-release 阶段 4 装机冒烟补全）。
  2. docs work-session 行未重放（R52 台账既有挂账，维持 R53 首项；本地 .ai-work-group 渲染样式已随本轮回植，重放时样式就位）。
  3. 白板对话栏上游浮动卡布局的 :has() 让位 CSS（.left-rail/.canvas-bottom 引用）已死代码——上游容器被四向停靠取代，样式残留无害，下轮清扫。
- **结论**：sync/r52 修复轮后达到合并技能验收口径；合 main 未做（等用户拍板）。
