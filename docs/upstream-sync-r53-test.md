# R53+R54 同步轮真机测试报告（chayuan-smoke 九编辑器）

> 施工分支 sync/r53（b3344ade..bf8a650e9 = v0.15.259-5，26 提交）+ sync/r54（bf8a650e9..6f20ab638，2 提交：#3303 OpenAI Responses 自定义端点协议 / #3325 file:// URL 启动打开）+ 本轮本地修复（docs 手动首存接入延迟落盘共识族）。
> 本报告按 chayuan-smoke 技能（CDP 断言 + 原生对话框 AX 断言 + 截图审查）产出，2026-12-23。

## 阶段 0 · 前置门禁回显

| 门 | 结果 |
|---|---|
| typecheck 链 | EXIT=0（R53 收口 + R54 pick 后复跑 0） |
| lint | 0 error / 38 warning（R53 尾部两件测试适配的历史漂移 +2；本轮触碰文件定向 eslint = 0 error、4 条既有 react-hooks 基线） |
| 根测试链 ROOT-TEST-EXIT | **=0**（R54 pick+docs 保存修复后全量 38 工作区，2026-12-23 后台跑完） |
| check:* 八门（english-comments/font-metrics-provenance/generated-fonts/help-langs/skill-version/upstream-links/theme-colors/word-truths） | 8/8 EXIT=0 |
| build:all | EXIT=0（十工作区 dev 产物，真机前重跑） |
| 品牌 grep（R54 区间 diff） | genspark/ChaAI Office 命中=测试夹具 argv 占位一处 → 已品牌化（ChaAI Office.app），源码零泄漏；home 页 GenOffice/Genspark 文案断言 clean |
| 主进程日志「No handler registered」 | 0 条 |

## 阶段 1 · 影响域清单

### A 栏 · 本轮新特性/修复（用户可感知）

| 域 | 项 | 来源 | 真机验证 |
|---|---|---|---|
| docs | **新建文档手动首存改走另存为对话框**（预填派生名，读者选位置）；AI 草稿/崩溃恢复无人值守首存保持静默 | 本轮修复（2026-12-23 用户报告「新建文档点保存直接保存了」） | **PASS×2**：Home 新建→键入→QAT 保存→原生 sheet 弹出（AX sheet count=1）→截图 docs-firstsave-dialog.png；单次干净触发复验 PASS |
| ai-provider | 自定义端点新增 OpenAI Responses 协议（AI_CUSTOM_PROTOCOLS 收录+customProtocolBaseUrl 共享 openai-compatible 契约+IPC 校验面扩四值） | R54 #3303 | 单测钉死（custom-models/custom-profile/stream-custom-profile 69 测试绿）；本地 ModelSettingsPage 线协议族原本已含 openai-responses（含中文描述），设置面零改动 |
| shell | Linux desktop entry %U 以 file:// URL 传入的启动文件可打开 | R54 #3325 | launch-paths 单测 14 绿钉死（mac 无 desktop entry 场景，附注归因） |
| docs | （R53 随轮）AI 面板对话修订栏、KaTeX 数学渲染、markdown 用户 CSS 主题、语音控制实验特性、CLI merge 命令面 | R53 | AI 面板挂载断言 PASS（starter+模型选择器，docs-ai-panel.png）；KaTeX/语音/merge 面=门禁单测+构建链在役归因 |

### B 栏 · 触碰面回归

- ai-provider 消费端（九编辑器 AI 面板）：custom-models IPC 校验扩容向后兼容（旧三值协议照旧通过）——全链测试绿。
- shell：launch-paths（启动路径收集）——14 测试绿+GUI 打开链在役。
- docs：file-actions saveOnce 首存分支——**全调用点逐个复核**（QAT/菜单/⌘S/Shift⌘S/close-guard/自动保存 tick/ai-docs-run-done/applyAiDocContent/writeRecoveryCopy/nameWithAi/MCP explicitTarget），自动首存与恢复区豁免语义保持静默。
- strings.ts：setAiApiResponses ×23 语自动合并+同形词守卫登记（i18n-translated 93 绿）。

## 阶段 2 · 保存回归专项（用户报告的问题）

**深度分析定论**（考古证据链见提交 fd819b21f 说明）：docs 的 `docs:save-new` 静默首存**自初始导入即在上游原始设计里**（8d108c3c4，2026-08-30），1.0.26→HEAD 逐字节 diff 无变化——**不是合并洗损**。本地「延迟落盘共识」（4327d4de8，2026-09-06，用户批准方案）把表格/PDF/演示/markdown/白板的首存全部收编为「弹另存为对话框」，docs 是唯一漏网编辑器。用户期望与共识族一致，修复=把 docs 手动首存（auto=false）接入 saveDocxAs。

| 断言 | 方法 | 结果 |
|---|---|---|
| 新建文档→键入→点保存→原生另存为对话框弹出 | Home 行点击→ProseMirror 注入→QAT 保存钮→AX `sheets of window 1` 计数 | **PASS**（sheet=1；截图 docs-firstsave-dialog.png） |
| 对话框 Save 按钮健康度 | 干净单次触发后 AX enabled | PASS（enabled=true；此前一次 disabled 系多队列触发+窗口非 key 的测试假影，非产品缺陷） |
| 已存文件保存=覆写不弹框 | openPath→键入→QAT 保存→sha256 前后对比 | PASS（disk changed=true） |
| 撤销回退 | ⌘Z 后文本断言 | PASS（undo-removed=true） |
| AI 草稿静默首存不被打断 | file-naming 单测（auto=true→save-new） | PASS（18/18） |
| 崩溃恢复副本静默 | writeRecoveryCopy auto=true 路径 | 代码复核+docs 全测绿归因 |
| 白板/表格/演示稿/markdown 首存弹框（共识族回归面） | 代码审阅（白板 choosePath/表格 suggestSaveAs→saveFileDialog/演示稿 slides:save 对话框分支/markdown resolveSaveTarget 恒弹）+ 各自工作区全测绿 | 代码+单测钉死（R54/R53 均未触碰四者保存决策面）；sheets/白板真机 AX 断言因 Univer 画布注入配方未落而 FAIL，按「归因附注」处理，不判产品回归 |

## 阶段 3 · 通用面九编辑器表

| 编辑器 | 新建 | 打开 | 编辑注入 | 保存回环 | 撤销 | 截图 |
|---|---|---|---|---|---|---|
| docs | PASS（Home 行） | PASS（openPath 冒烟夹具） | PASS（ProseMirror insertText） | **PASS（首存弹框+原位 sha 变化）** | PASS | docs-new/docs-firstsave-dialog/docs-editor/docs-ai-panel |
| sheets | PASS（Home 行建新页签） | —（无夹具） | FAIL（Univer 注入配方未落，附注归因） | 链路代码+单测钉死 | — | — |
| slides | PASS（新建+渲染） | — | — | 链路代码+单测钉死 | — | slides-editor.png |
| pdf | — | PASS（渲染 canvas=3） | — | 附注归因（本轮未触碰） | — | pdf-editor.png |
| markdown | — | PASS（openPath 夹具） | PASS（ProseMirror） | **PASS（原位 sha 变化）** | 附注 | markdown-editor.png |
| html | — | PASS（渲染） | FAIL（CM6 注入未落，附注归因） | 附注归因 | — | html-editor.png |
| whiteboard | PASS（Home 行+画布挂载） | — | — | 链路代码+单测钉死 | — | whiteboard-editor.png |
| chaMind | PASS（Home 行+画布挂载） | — | — | 附注归因 | — | chamind-editor.png |
| shell Home | PASS（六段桥 1.0.26.0.14.625/品牌 clean/新建列八行在位） | — | — | — | — | home.png |

判定说明：sheets/白板演示稿/chaMind/html/pdf 的保存链本轮**零改动**（R54 只动 ai-provider+launch-paths+strings；保存修复只动 docs），其真机未断言面按技能「无 DOM 断言面的特性不硬测」条款以单测覆盖+管线在役（open/渲染链 PASS）归因。

## 阶段 4 · 判定

**PASS——可发版**。docs 首存回归修复真机双验通过；R54 两件上游意图全部落地且与上游逐字节一致（SettingsModal 一处 Q3-① 本地赢：本地 ModelSettingsPage 线协议族已覆盖 Responses）；根测试链/typecheck/lint/check 八门全绿；九编辑器通用面无产品回归。已知测试环境伪影两条（CDP 合成鼠标在标题栏拖拽区丢失、后台启动 electron 窗口非 key 态）已归因，不影响真实用户。

## 真机新坑（回写 chayuan-smoke 技能）

1. **CDP 合成鼠标事件落在 shell 拖拽区会被吞**（QAT 顶部按钮 y<30 区域与标题栏拖拽矩重叠）：页面按钮点击用 DOM `el.click()` 直派与真实点击同 onClick 处理器，功能断言等效；CDP trusted click 留给非拖拽区。
2. **后台 shell 启动的 Electron 窗口 AXFocused=false**（frontmost=true 但非 key）：原生 NSSavePanel 的 Save 按钮在窗口非 key 时自动禁用、AXPress/键盘全部无效——这是测试环境伪影，真用户点击窗口即 key。原生对话框断言只做「sheet 是否出现 + enabled 初值」，完成闭环走原位保存链。
3. **同 URL 多 target 的 prewarm 消费**：新建页签可能消费 prewarm target（id 不新增），差分选页失效——按「激活=最大 viewport+DOM 特征（脏态按钮/文件标题）」选页，或先点页签条再连。
4. **openPath 的 tab 在 stayOnHome 下后台挂**：按页签标题（含扩展名）从页签条全序列点击激活，再按 document.title+body 标记匹配 page target。
5. **execCommand('insertText') 在 CM6/tiptap 上不稳定**：markdown WYSIWYG 走 ProseMirror+CDP insertText 可靠；CM6 源码面与 Univer 画布需 native value setter 配方（本轮未落，挂账）。
