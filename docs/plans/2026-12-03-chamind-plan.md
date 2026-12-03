# chaMind 绘图工具开发方案

> 日期：2026-12-03 · 状态：方案待共识（未动工）
> 参考：XMind（交互与格式基准）+ 外部 P0–P3 分阶段 MVP 路线图（已按本仓库架构适配）
> 基准底座：markdown 编辑器（`apps/markdown/`）整目录克隆

---

## 一、项目定位与命名

**chaMind**：察元AI Office 第七编辑器，对标 XMind 的绘图/思维导图工具。单一 `.xmind` 文档内可选 70+ 种绘图方式（结构），顶栏与其他编辑器保持一致，仅样式主题随结构切换。

命名建议 **chaMind**（推荐）：

- 系列命名一致（chaoffice / chayuan / chaMind）；
- 仓库已有预兆：`packages/ui/src/file-tiles/badge.tsx` 中 `mind/mindmap` 瓦片条目与 `file-mind.svg` 已存在（上游预留），`packages/agent-core/src/mind-map.ts`（SVG tidy-tree）已是现成思维导图资产；
- 对外主打「思维导图 + 70+ 图形」，与 XMind 正面定位。

备选：chaGraph（更泛「绘图」）、chaSketch、chaBoard。包名/目录名随之确定：

| 项 | 值 |
|---|---|
| 应用目录 | `apps/chamind/`（整目录 = 上游同步 B 区，零冲突成本） |
| 包名 | `@chaoffice/chamind` |
| 内核包 | `packages/chamind-core/`（无 UI 依赖，同构） |
| EditorKey / TabKind | `chamind` |
| 文件扩展名 | `.xmind`（原生直存，字节保真） |
| dev 端口 | `CHAMIND_DEV_PORT`（候选 5178，脚手架时实测定案；markdown=5177、docs=5173） |

---

## 二、与参考方案的关键差异（适配点）

外部参考方案假设从零新建 `apps/mind` + `packages/xmind-core`。本方案按仓库现实做了四处改造：

1. **底座 = 克隆 markdown 编辑器应用，而非新建空 app。**
   `cp -R apps/markdown apps/chamind` 后改包名/端口/通道常量，直接继承：App 外壳骨架、Ribbon 布局、IPC 三层（`shared/ipc.ts` → `preload/index.ts` → `main/*-main.ts`）、i18n 接线、AI 面板（AiPanel + EditQueueCard）骨架、atomic-write 保存链。内容区（TipTap 编辑器）整体替换为 G6 画布。
2. **注册点不是「两处」而是「三处 + 若干消费点」。** 六编辑器枚举存在于 `apps/web/src/editors.ts`、`apps/shell/src/main/app-routing.ts`、`scripts/build-web.mjs` 三份，另有 TabBar/DockPane 各自的 `KIND_ICONS`、`tabs-api.ts` 的 TabKind 等。第十二节给出完整接线清单（12 点）。
3. **同步共存是第一约束。** 本仓库每轮从上游 genoffice 同步（R37–R46 已 46 轮）。`apps/chamind/` 与 `packages/chamind-core/` 整目录天然是 B 区（上游没有的路径，零同步成本）；对上游文件的侵入收敛为「单行 LOCAL 标记 + adapted: 头」，严格遵循 `docs/upstream-coexistence.md` 四区模型与五条军规。
4. **渲染技术选型尊重现状。** 仓库目前零图依赖（无 g6/x6/reactflow），slides 用 Konva。chaMind 选 **@antv/g6 v5**（理由：内置树/鱼骨布局，正是 chaMind 需要的能力；Konva 是自由画布栈，不承担布局），两者互不迁移。

---

## 三、总体架构

```
apps/chamind/                 ← 克隆自 apps/markdown（B 区）
  src/renderer/
    App.tsx                   ← 外壳骨架保留（dirty/自动保存/标题/AI 面板接线）
    canvas/                   ← 新增：G6 画布层（替代 TipTap 内容区）
      ChamindCanvas.tsx       ← Graph 实例生命周期/视口/主题注入
      node-factory.ts         ← @antv/g 原生图元（Rect+Text+Image）
      inline-editor.tsx       ← 双击时浮起的透明 React 输入框（唯一 DOM 节点）
      structures/             ← 布局适配器：G6 内置布局 + 自定义布局（timeline 等）
    structures-registry.ts    ← 70+ 结构注册表（消费者，事实源在 chamind-core）
    components/Ribbon.tsx     ← 克隆自 markdown Ribbon，结构切换下拉 + 主题选择
    ai/  tools.ts ops.ts edit-queue.ts EditQueueCard.tsx AiPanel.tsx
                              ← 沿用 markdown 模式，算子换成导图语义算子
  src/main/chamind-main.ts    ← 克隆 markdown-main：readFile(二进制)/save(atomic)/AI 内容注入
  src/shared/ipc.ts           ← CHAMIND_CHANNELS（克隆 MARKDOWN_CHANNELS 改名）
  src/preload/index.ts        ← window.chamindApi（克隆 markdownApi 形态）

packages/chamind-core/        ← 无 UI 依赖同构包（B 区）
  src/xmind/                  ← .xmind ZIP 解封装（fflate）+ content.json 读写 + 字节保真
  src/model/                  ← Topic 树模型 + 事务 Reducer（区间索引自动维护）
  src/structures.ts           ← 70+ 结构注册表（单一事实源：id/structureClass/布局映射/阶段）
  src/svg-export.ts           ← 纯净矢量 SVG 序列化辅助

复用资产（不克隆，直接 import）：
  packages/electron-utils/atomic-write.ts   ← 原子落盘（规范版；markdown 用的是镜像副本，chamind 直接用规范版）
  packages/ui  RibbonCollapseButton/useRibbonCollapse/Dropdown/ChayuanAiMark/FileTileBadge
  packages/ribbon TabStripArrows/useTabStripOverflow
  packages/agent-core/mind-map             ← P1+ 与 AI 导图卡互转（outline ↔ .xmind）
  apps/docs byte-handoff 模式              ← 大文件预留（P3+，MVP 用 IPC Buffer 足够）
```

### 与 shell / web 的装配形态

- **桌面形态**：shell 以 `WebContentsView` 装 tab——`apps/shell/src/main/tab-manager.ts` 增 `case 'chamind': createChamindView(...)`（克隆 markdown 分支 ~:643）。
- **浏览器形态**：`scripts/build-web.mjs` 的 `EDITORS` 数组追加 `'chamind'` → 构建 renderer → 收割进 dist/web；`packages/web-bridge/src/editor-shim.ts` 按 dsh shim 契约补 `consume*` 握手位；`apps/web/src/editors.ts` 注册 `editorForFile('.xmind')`。
- 注意 `apps/web` 的 AI 直连栈（CORS 逐家验、禁 CapacitorHttp）与文件 IO 本地化形态——chamind 的二进制读写桥在 web 形态走既有 editor-shim 约定，不新发明协议。

---

## 四、文件格式与存储：.xmind 字节保真

沿用参考方案的核心决策——**原生格式即 .xmind**（不做自有格式中转），价值是与 XMind 完全互操作。

- **读取**：fflate 解 ZIP → `content.json`（主题树）+ `manifest.json` + `metadata.json` + `resources/*`（插图二进制）。**索引签名保真**：解析时原样保留 XMind 官方写入的 `theme`、`style`、`extensions` 及未知字段（TS 索引签名 `[k: string]: unknown`），不认识的不丢。
- **保存**：仅重写 `content.json` 与 `manifest.json`（同步资源引用计数），其余成员**字节原样回写**；主进程 `atomicWriteFile` 原子落盘（直接 import `@chaoffice/electron-utils/atomic-write`）。
- **字节链路**：.xmind 典型 KB–MB 级，MVP 用 IPC Buffer 直传（chamind 的 readFile 通道收二进制，与 markdown 的文本通道同形不同载）。超过预算门禁（复用 1GB 方案的预算/门禁思路）时再切 byte-handoff token-URL 协议，接口预留。
- **插图**：`resources/*` 解出为 data-URI 喂 G6 Image 节点；保存时未变更资源不重编码。

---

## 五、70+ 结构注册表与新建选择器

### 5.1 注册表（单一事实源 `packages/chamind-core/src/structures.ts`）

每条目声明：`id` / `structureClass`（XMind 官方常量，实现期逐项对拍官方清单）/ 布局映射（G6 内置布局 or 自定义布局 or React 表格投影）/ 所属阶段 / 默认主题。**「70+ 可选」的计数口径 = 结构 × 方向镜像 × 皮肤（普通/手绘）组合后的可选模板条目**；去重后原生 structureClass 约 30 个。分族：

| 结构族 | 代表 structureClass | 布局实现 | 阶段 | 点亮数（累计） |
|---|---|---|---|---|
| 树图族 | map.unbalanced.clockwise / counter-clockwise、logic.right / left、org-chart.down / up、tree.right / left（垂直缩进） | G6 内置 MindmapLayout / CompactBoxLayout / IndentedLayout | P0 | ~45 例（48%） |
| 括号/概要/外框族 | brace.right / left、summaries、boundaries | 自定义边 xmind-brace（父节点子跨度 $[y_{min},y_{max}]$ 单条三次贝塞尔）+ Hull 插件 | P1 | ~70 例（75%，**达成「70+ 可选」**） |
| 因果/时间/流程族 | fishbone.clockwise / counter、timeline.horizontal / vertical × ascent / descent、process 线性 / 回环 / 环形 | FishboneLayout + 自定义 xmind-timeline 布局（~100 行） | P1 | ↑ |
| 树表族 | treetable、spreadsheet | **双视图路由**：卸载 G6，切 React 树表投影（rowSpan=叶子数/colSpan=深度补齐）；大数据量选配 @visactor/react-vtable | P2 | ~84 例（90%） |
| 矩阵/象限/宫格族 | 风险矩阵、课程表、四象限、九宫格、BCG 散点 | React 网格投影 + children.detached 浮动坐标 + 背景十字象限轴 | P2–P3 | ↑ |
| 白板/引注/皮肤族 | 自由主题、实物解剖图文引注、手绘皮肤（Rough.js 全结构叠加维度） | 宏节点 + Rough.js | P3 | 93 例（100%） |

> 注：structureClass 具体常量以 P0 期「官方清单对拍」产出为准，上表为参考方案已证实的 id；注册表建档即验收（每条含一张样例图快照进 visual-baselines）。

### 5.2 新建文档选择器

- **入口**：Home 竖排新建列表（`apps/shell/src/renderer/src/Home.tsx` NEW_ITEMS ~:1938，`renderSideActions` ~:1950，行高 26px 规范）新增「导图」行。单击 → 弹出 **chaMind 模板画廊**（新组件，放 `apps/chamind/` 或壳层 `home-zcode/` 式 B 区组件 + 单行挂载，参照 `ProjectCreationDialog.tsx` 先例）。
- **画廊**：按 5.1 结构族分组，缩略图 + 名称 + 阶段徽标；双击/Enter = 经典思维导图（默认，零选择成本）；最近使用 3 项置顶（project-store 记忆）。
- **编辑器内切换**：Ribbon「结构」下拉按 Sheet/分支切换 structureClass，与新建画廊共用注册表——**同一份数据在导图/逻辑图/括号图/鱼骨图间一键无损切换**（P1 里程碑）。

---

## 六、分阶段路线图

> 周期沿用参考方案估算；每阶段含「接线任务」（仓库特有）与「画布任务」（参考方案）。

### P0：底座克隆与单树核心闭环（2~3 周）

**接线任务（仓库特有，详见第十二节清单）**
1. 克隆 `apps/markdown` → `apps/chamind`：改包名/端口/通道常量/i18n 目录名；删 TipTap 内容区，立 G6 画布占位（先渲染居中单主题节点）。
2. 12 点注册接线 + 两份守卫测试矩阵更新（`app-routing.test.ts` / `editors.test.ts`，带 `adapted:` 头）。
3. `packages/chamind-core` 起包：.xmind 解封装 + 字节保真读写 + atomic-write 接入；`vitest alias` 尾部 LOCAL 段登记。

**画布任务**
4. G6 v5 接入（首个图依赖，进 `apps/chamind/package.json` 尾部 LOCAL deps 段，锁小版本）：MindmapLayout / CompactBoxLayout(LR·RL·TB) / IndentedLayout 四基础树。
5. .xmind 无损往返验收：官方样例集（含 theme/插图/summaries/boundaries 噪声字段）打开→保存→与原文件 diff，**非 content.json/manifest.json 成员 sha 全等**。
6. 高频快捷键对齐 XMind：Tab（子节点）/ Enter（同级）/ Space（内联编辑）/ Ctrl+Cmd+/（折叠展开）；双击空白新建浮动中心主题。
7. 纯净矢量 SVG 导出（对齐 `shape-svg.ts` 矢量规范，导出不含 foreignObject）。

**里程碑验收**：新建竖排出「导图」入口并可直接建文档；打开/保存 .xmind 不丢原版主题与插图；快捷键增删改折全通；守卫测试与 build:web 门禁全绿；`git cherry-pick` 一轮上游提交演练零冲突。

### P1：特色图形与 AI 协同（2~3 周）

1. xmind-brace 自定义边（括号图 + summaries 同函数反向复用）；boundaries 虚线外框（Hull）；跨分支 relationships 有向曲线边（控制点 + 「加剧/抑制」因果标签）。
2. FishboneLayout 鱼骨 + xmind-timeline 自定义布局（水平/垂直主轴、双侧交替）。
3. **结构一键无损切换**：同一棵树在导图/逻辑图/括号图/鱼骨图间切换，坐标重排、数据零损。
4. 模板画廊点亮至 ~70 例（75%）；新建选择器完整版交付。
5. **AI 语义算子**（克隆 markdown `ai/ops.ts` 的 `OP_SPECS + buildOpsGuide` 模式）：`create_mindmap_from_outline` / `set_topic_structure` / `link_causal_topics` / `add_summary_brace` / `apply_mindmap_ops` 等；向模型隐藏 style 与坐标噪音；结果进 EditQueueCard 修订队列逐条接受/拒绝。
6. MCP：`apps/shell/src/main/mcp/tools/` 增 `chamind-tools.ts`（create_mindmap / read_mindmap / apply_mindmap_ops），挂入 `app-mcp.ts` 的 `buildTools()`。

**里程碑验收**：AI 流式生成因果分析图并经队列确认落图；70+ 新建可选；MCP 三工具经 CLI 通道真机验证。

### P2：树型表格与二维矩阵（2 周）

1. 双视图路由：编辑器容器检测 `rootTopic.structureClass` ∈ {treetable, spreadsheet, 矩阵族} → 卸载 G6 挂 React 树表组件（避免拓扑矩形硬拼表格导致边框错位）。
2. 纯函数先序遍历：叶子数 → `<td rowSpan>`，最大树深 → 浅层叶子 `colSpan` 补齐；《个人简历》《SWOT》《风险管理矩阵》紧凑排版还原。
3. 单元格双击编辑直接回写底层树 AST（表格即树的投影，无第二数据源）。
4. 一键转标准表格插入 apps/docs（复用 markdown→docs 的既有联动通道形态）。

**里程碑验收**：treetable/spreadsheet 打开零误差渲染共享边框合并表；表格↔画布结构互转不丢内容。

### P3：异构混排与白板收尾（2~3 周）

1. 自底向上 Bounding Box 异构子树预排版器：后序遍历，遇显式异构 `structureClass` 子分支先独立布局出局部坐标 + 外接矩形，折叠为虚拟宏节点参与父树排版，再叠加回全局坐标；单画布内任意分支独立切结构 + 自动防碰撞（左逻辑图 + 右树表混排）。
2. 局部树表经 `@antv/g6-extension-react` 挂为定尺寸 ReactNode。
3. 象限坐标（`children.detached` 自由主题 + 背景十字轴 + 中心 Image 插画）覆盖 BCG 散点/九宫格/实物解剖引注图。
4. Rough.js 手绘皮肤（皮肤是注册表的叠加维度，覆盖全部结构）。
5. apps/docs 正文嵌入：插入 .xmind 矢量快照（SVG 块），双击原位弹窗唤起 chaMind 编辑。
6. web 形态（build:web）与 dsh 形态全链真机验收。

**里程碑验收**：93 例全覆盖 100%；混排文档分支级结构切换防碰撞；docs 嵌入块双击可编辑。

---

## 七、AI 与 MCP 工具链（沿用仓库既有模式）

- **编辑器内**：克隆 markdown 的 `ai/tools.ts`（`AGENT_TOOLS + executeTool`）与 `AiPanel/EditQueueCard/edit-queue` 骨架；语义算子走 `OP_SPECS` 注册表 + `buildOpsGuide()` 防漂移。**AI 只见树语义（outline/structure/summary/boundary/link），不见坐标与样式**——坐标是布局器的输出，不是模型的输入。
- **编辑器外（MCP，默认端口 52588）**：`chamind-tools.ts` 三工具对齐现有 25 工具族的 zod inputSchema 模式；`open_in_chaoffice` 天然覆盖 .xmind。
- **与 `agent-core/mind-map` 的关系**：现有 MindMapCard（SVG tidy-tree）保持不动；P1 起提供 outline ↔ .xmind 双向转换，AI 导图卡可「升级为 chaMind 文档」继续深编。

---

## 八、顶栏与交互一致性

- **顶栏统一**：chaMind Ribbon 克隆自 `apps/markdown/src/renderer/components/Ribbon.tsx`（回调式 props 形态一致），用户感知「顶部都一样，只是样式不一样」。结构/皮肤差异全部落在**主题**（颜色/线条/形状/背景）与内容区，不改 Ribbon 信息架构；新增的「结构」「主题」下拉放入既有分区。
- 中期可选：`packages/ribbon` 的 schema 驱动 `DesktopRibbon`（上游尚未迁移，六编辑器均未用）——若上游启动 Ribbon 统一迁移，chaMind 届时跟随，避免先行引入第三形态。
- **快捷键**：克隆 markdown `blockKeymap` 的接线方式 + shell 原生菜单 accelerator 登记；对齐 XMind 键位表（P0 任务 6）。

---

## 九、工程红线（三条，启动前锁定）

1. **原生图元渲染，拒绝全量 DOM。** 常规节点用 G6 原生 `@antv/g` 矢量图元（Rect+Text+Image）；仅双击编辑文字时在节点屏幕坐标浮起透明 React 输入框。全图 HTML `<foreignObject>` 会导致千级节点缩放卡顿、SVG 嵌 docx/转 PDF 丢字体。唯一例外：P2/P3 的表格/混排宏节点（g6-extension-react，定尺寸、数量少）。
2. **状态变更统一收口。** 所有 `children.attached` 的插入/删除/拖拽换位收敛到单一纯函数事务 Reducer（`chamind-core/src/model/`），变更数组同时自动平移/裁剪同级 `summaries` 与 `boundaries` 的 `(start,end)` 闭区间索引——防概要大括号与外框错位越界。Reducer 是 chamind-core 测试覆盖的重心（区间索引性质测试）。
3. **协议与版本锁定。** 全链路仅引入与主仓库 Apache-2.0 兼容的 MIT/BSD 包：`@antv/g6` v5、`@antv/g6-extension-react`、`fflate`、`@visactor/react-vtable`（P2 选配）、`roughjs`；锁小版本号，集中在 chamind 自身 package.json（B 区文件）+ 根 package.json 尾部 `LOCAL deps` 段；桌面端离线构建可复现。

---

## 十、门禁与测试

| 层 | 内容 |
|---|---|
| chamind-core 单测 | .xmind 往返字节保真（官方样例集 sha 对拍）、事务 Reducer 区间索引性质测试、结构注册表完整性（每条必有布局映射与阶段） |
| 守卫测试（adapted:） | `apps/shell/tests/app-routing.test.ts`：.xmind → chamind 路由矩阵 + 改名留在 chamind + Home 卡片一致性；`apps/web/tests/editors.test.ts`：七编辑器顺序与扩展名映射 |
| 视觉基线 | 70+ 结构每条一张样例快照进 e2e visual-baselines（防布局回归） |
| e2e | playwright electron 真机：新建画廊 → 建文档 → 快捷键增删改折 → 保存重开 → SVG 导出；web 形态 build:web 冒烟 |
| 发版门禁 | test + typecheck + lint + 品牌 grep 全绿（既有同步合并前门禁沿用）；`npm run build:web` 全编辑器构建通过 |

---

## 十一、上游同步共存设计（12 点接线 × 同步策略）

新增一种文档类型的完整接线点（现状实测），每点标注同步策略：

| # | 位置 | 改动 | 同步策略 |
|---|---|---|---|
| ① | `apps/shell/src/renderer/src/Home.tsx` NEW_ITEMS + handler | 新增「导图」行 | 单行 LOCAL 标记（四要素：日期/base commit/意图/上游动向），handler 实体在 B 区 |
| ② | `Home.tsx` `OPEN_LOCAL_EXTENSIONS` + main `OPEN_DIALOG_EXTENSIONS` | 加 `.xmind` | 单行 LOCAL |
| ③ | `apps/shell/src/shared/home-api.ts` + preload | newChamind 通道 | 单行 LOCAL |
| ④ | `apps/shell/src/main/index.ts` ipcMain.handle + `newChamindTab()` | 新分支 | 实体进 tab-manager B 区辅助文件，壳内一行 LOCAL 调用 |
| ⑤ | `apps/shell/src/main/app-routing.ts` `MIND_RE` + `appForPath()` + `renameStaysInApp()` | 新正则与分支 | 单行 LOCAL；守卫测试强制「不得内联第三份 RE」 |
| ⑥ | `apps/shell/src/shared/tabs-api.ts` TabKind | 加 `'chamind'` | 单行 LOCAL |
| ⑦ | `apps/web/src/editors.ts`（EditorKey/editorForFile） | 七编辑器 | 单行 LOCAL + adapted: 测试 |
| ⑧ | `scripts/build-web.mjs` `EDITORS` | 追加 `'chamind'` | 单行 LOCAL |
| ⑨ | `packages/ui/src/file-tiles/badge.tsx` + 新 svg | 映射条目（`file-mind.svg` 已存在，核对 `.xmind` 命中） | 一行 LOCAL；svg 为新文件（B 区）；`tools/gen-file-association-icons.mjs` 自动跟随 |
| ⑩ | TabBar / DockPane 两份 `KIND_ICONS` | 各加一条 | 各一行 LOCAL |
| ⑪ | 根 package.json dev / build:all 脚本 | 加 chamind | LOCAL deps/scripts 段 |
| ⑫ | 两份守卫测试矩阵 | 更新用例 | `adapted:` 文件头（先例：`underline-ribbon-state.test.ts:2`） |

**原则**：`apps/chamind/`、`packages/chamind-core/` 整目录零上游足迹；i18n 自带目录（克隆形态），壳层菜单串进 `i18n-local-strings.ts`；CSS 进 chamind 自身文件；上游同步时本方案的预期冲突面 = 上表 12 处单行标记处的 hunk 级合并，均为机械裁决。

---

## 十二、风险与开放问题

**已识别风险**
1. **克隆漂移**：markdown 底座随上游演进（R41 曾单轮 120 提交），chamind 克隆版会渐行渐远。缓解：克隆只取「外壳骨架」（App 骨架/IPC 三层/Ribbon 布局/AI 面板接线），内容区自研；骨架层的上游修复在同步轮按需人工搬运（B 区无自动合并，属可接受维护成本），并在文件头 LOCAL 标记中注明克隆基点 commit。
2. **G6 布局与 XMind 坐标语义的落差**：XMind structureClass 带方向/镜像/紧凑变体，G6 内置布局未必逐项对得上。缓解：注册表逐项对拍验收 + 样例快照基线；对不上的写自定义布局（参考方案预估 timeline 类仅 ~100 行）。
3. **.xmind 版本差异**：XMind Zen（content.json）与旧版（content.xml）两种归档形态。P0 明确只保 content.json 形态往返，content.xml 旧档 P2 前只读导入（转 JSON），不做 XML 回写。

**开放问题（均附建议答案，共识后动工）**
1. **命名**：chaMind（建议）vs chaGraph vs 其他。——建议 chaMind，理由见第一节。
2. **原生格式**：.xmind 直存（建议，XMind 互操作 + 参考方案 P0 核心价值）vs 自有 .chamind + 导入导出。
3. **新建选择器形态**：建议 P0 先做「新建即经典导图 + 编辑器内切换」，P1 交付完整模板画廊（避免 P0 拖画廊工期）。
4. **P2 表格技术**：建议先自研 rowSpan/colSpan 投影（纯函数可控、零新依赖），数据量压力实测后再选配 @visactor/react-vtable。
