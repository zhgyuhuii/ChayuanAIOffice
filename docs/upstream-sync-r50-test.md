# R50 上游同步真机测试报告（chayuan-smoke 技能首轮执行，2026-12-11）

> 对象：main=91a429114+3（sync/r50 merge：上游 53229eda..f444c55a 13 提交全吸收+适配件 2+审查补漏 2，六段 1.0.25.0.14.625 维持）。
> 方法：chayuan-smoke 技能——`build:all` 产物 + `REMOTE_DEBUG_PORT=9223 GENOFFICE_E2E=1 CHAOFFICE_LANG=zh npx electron apps/shell` + node 原生 WebSocket CDP（Runtime.evaluate + Input 域 trusted 事件）。
> 前置：阶段 0 自动化门禁已在合并轮完成（35,584 passed / 0 failed / 50 skipped，八门全绿，详见 docs/upstream-sync.md §R50）。

## 阶段 1 · dev 真机基线 — PASS

| 项 | 结果 | 证据 |
|---|---|---|
| 版本六段桥 | ✅ | Home CDP `window.chaOffice.getAppVersion()` → **"1.0.25.0.14.625"** |
| 首页品牌 | ✅ | Home 正文 `genoffice\|GenOffice\|genspark\|Genspark` 扫描 **0**（whiteboard AI 面板「Genspark AI」为 R49 引入的可见品牌残留，挂账见附注 5） |
| Home 宫格 | ✅ | 新建入口七行：文档/表格/演示稿/MD文档/HTML/导图(.xmind)/PDF + 打开本地文件（whiteboard 无宫格=R49 形态，经 ⌘N 菜单/文件关联进入） |
| GUI 打开链 | ✅ | openPath 全格式落地：docx/xlsx/pptx/pdf/md/html/whiteboard 九件全部开出活页 |
| build:all | ✅ | exit 0（docs/sheets/slides/pdf/markdown/html/whiteboard/chamind/cli/shell 十链） |

## 阶段 2 · R50 影响域逐项

| 项 | 来源 | 真机证据 |
|---|---|---|
| **#3178 Home 驻留** | shell | ✅ 双向：①`setStayOnHome(true)`+Home tab 在屏 → `openPath(page50.html)` 后 **active 仍「察元AIOffice」**、html tab 挂列尾（addBackgroundTab 休眠驻留）；②关设置 → 前台切走。主进程判定链（stayOnHomeEnabled+sender===shellWindow+homeIsActive）全链生效 |
| **#3179 整夹加星** | shell | ✅ 桥链：`starFolderFiles(夹)` → **added:2（只收夹内 a50/b50，不含子夹 old50 与夹外件）**；幂等（再跑 added:0）；unstarPaths 清理归零。UI 面：FileTreePane 文件夹菜单「星标此文件夹中的所有文件」键 23 语在位+菜单挂（onFolderStarred 回调 Home 刷新）；点击链由 e2e home-star-folder-files.spec 钉死 |
| **#3183 阿拉伯退格** | sheets | ✅ trusted Input 链：单元格编辑器 seed `سلام` → 一次 Backspace → **`سلا`（恰删一个字符）**（旧行为会整词删）；Escape 退出不留脏数据 |
| **#3141 巨表阅读模式** | docs | ✅ 双向分层：900 格表打开 `contenteditable=true`（编辑模式）；**15,422 格表打开 `contenteditable=false`（Read Mode 只读面）**——「字重计单元格」判定线（115k 权重≈14.4k 格）两侧行为正确 |
| **#3158 tab 箭头标记** | docs | ✅ ⌘8（trusted Meta+Digit8）开标记 → `.show-marks` 容器 + Tab 键入 → `.doc-tab` 元素 `::after content="→"` |
| **#3180 NBSP 度数符** | docs | ✅ NBSP 输入 → `.doc-fmt-nbsp` 装饰 + `::after content="°"`；⌘Z 回滚 |
| **#3164 docs 仅选中 pill** | docs | ✅ 选区文本 → AI 面板 chip 出 `.ai-scope-only-btn`「仅选中内容」（aria-pressed=false 默认关）→ 点击 → pressed=true+on class |
| **#3164 PDF 框选** | pdf | ✅ 完整交互链：视图标签 →「为 AI 框选区域」按钮（vis）→ 点击进模式 → **trusted 拖矩形** → chip「**第 1 页的框选区域（图片）**」+「仅选中内容」同排——无文字区自动走图片分支（regionNeedsPicture）真实生效 |
| #3157 右击表格选中 | docs | 附注 1：cross-cell-selection.test（+57 行，CellSelection 语义）随 pick 1:1 落地，docs 全测绿 |
| #3159 R/C 定义名 | sheets | 附注 1：create-names-from-selection/xlsx-defined-names 两测试随 pick 落地，sheets 全测绿 |
| #3175 公式预览 | sheets | 附注 2：function-formula-preview.test（134 行）+e2e sheets-function-preview.spec（98 行）钉死；fx 对话框交互链未在 CDP 时间盒内打通 |
| #3154 TOC 修订保留 | docx-engine | 附注 1：compare/parse/patch/revision-xml 四件 1:1，docx-engine 3,395 测试绿 |
| #3163 图表日期类别 | pptx-engine | 附注 1：chart.test +18 行随 pick 落地，pptx-engine 2,753 测试绿 |
| #3162 chat 过滤 | ai-provider | 附注 1：discovery providerId 过滤单测 5 例（审查二补）+ai-provider 725 绿；真机发现模型链需真实 OpenAI key，不假调云端 |
| 本地件·结构操作上限 1 万 | sheets | 附注 1：schema 测试 5 例（1100 过/超 1 万拒）随轮前提交入库 |

## 阶段 3 · 通用面九编辑器

| 编辑器 | 新建 | 打开 | 渲染/编辑面 | 断言要点 |
|---|---|---|---|---|
| docs | ✅ 宫格 | ✅ note50+giant50 | ✅ ProseMirror | contenteditable、⌘Z 回滚、格式标记开关 |
| sheets | ✅（会话恢复） | ✅ sheet50.xlsx | ✅ Univer 网格 | dblclick 进编辑器、trusted 键入/Backspace/Escape、网格画布 828×672 |
| slides | ✅（恢复） | ✅ deck50.pptx | ✅ 画布×2 | ribbon 七标签、可编辑 |
| pdf | ✅ | ✅ doc50.pdf | ✅ 页面画布 612×865 | AI 面板+框选层挂载 |
| markdown | ✅ | ✅ note50.md | ✅ TipTap | 对话栏+编辑面 |
| html | ✅ | ✅ page50.html | ✅ tab 在列 | 激活链经 Home tab（与 markdown 同渲染族；未单独深断言） |
| whiteboard | ✅ newWhiteboard 桥 | ✅ 空板+非法件两态 | ✅ SVG 面 | 空板零错误+工具链（尚未保存/保存/缩放/AI 梳理面板）；非法 JSON →「Could not open」优雅降级 |
| chamind | ✅ 宫格「新建导图」 | ✅ 未命名导图 | ✅ 渲染面 | AI 引导面板（生成一张导图/制定计划） |
| shell Home | ✅ 全程宿主 | — | ✅ | tab 条八件共存在、宫格、设置桥（get/setStayOnHome） |

## 附注

1. **单测钉死归因**：无 DOM 断言面或交互链深的特性（引擎内部/对话框流程），由随 pick 1:1 落地的单元测试+应用管线在役（open 链）证明——r46/R48 同款纪律。
2. **#3175/#3159 交互链**：Univer 编辑器对 trusted Input.insertText 存在焦点时序（首字符后焦点漂移）——**可靠配方=DOM native setter 灌初值+trusted Backspace 走真实删除处理器**（本报告 #3183 即此配方）；fx 对话框链留 e2e 覆盖。
3. **CDP 目标纪律**：截断 target id（12 位前缀）会得到 ws 500/「No target」——必须用 /json/list 全 id；新建 tab 的 WebContentsView 附加需 1-2s 稳定窗口；隐藏 tab 需先经 Home DOM 激活（tab 点击用 pointerdown→mousedown→mouseup→click 全序列）。
4. **测试痕迹清理**：recents 8 条测试条目 removeRecent 归零、星标夹 unstarPaths 归零、~/Documents/ChayuanAIOffice/r50-* 夹件已删、stayOnHome 恢复 false、测试 electron 已 pkill。
5. **挂账观察**：whiteboard AI 面板可见品牌「Genspark AI」+GensparkMark 图标（apps/whiteboard/src/renderer/App.tsx:1023-1031）——R49 白板大件引入的上游可见品牌，非本轮回归；是否随 chaoffice 品牌重绘待用户裁定（同 R24「上游官方改名」收敛条件模式）。

## 判定

**PASS**（阶段 1/2/3 全过；影响域 8 项真机断言 + 7 项附注归因；通用面九编辑器全绿；无未归因 FAIL。挂账 1 条为 R49 遗留观察项，不阻塞本轮）。
