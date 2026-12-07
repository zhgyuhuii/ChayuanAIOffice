# 发版测试报告 — ChaAI Office 1.0.24（六段 1.0.24.0.14.96）

> 2026-12-06。chaMind 思维导图编辑器**首发完整版**随轮发版（R47 快照吸收 + R48 上游同步 + R48x 复审补收终账）。
> 判定：**PASS**（全量门禁绿 + 四 pass 九件 ×2 轮 + 逐包直验 + 装机冒烟功能点清单真机验证 + 全渠道送达）。

## 本轮变更（1.0.23 → 1.0.24）

**全新第七编辑器：chaMind 思维导图（首发）**

| 领域 | 内容 |
|---|---|
| 文件保真 | .xmind 打开/保存逐字节写回（metadata 必写·警告桩·缩略图补种在 saveXmind）；标准 XMind 主题级联进 resolveTopicVisual（打开正版文件样式还原） |
| 结构 | 18 种导图结构（顺时针/right-number/树族/鱼骨/时间轴/矩阵/树表等）；pt=世界像素定位 |
| 视图 | 画布（G6 v5）/ 大纲 / 树表三视图同步；ZEN 专注模式与画布全屏 |
| 演说 | PitchShow 分镜引擎（扉页→总览→分支下钻，激光笔/计时器/抽屉/5 主题入 chamindConfig.pitch） |
| 样式池 | 骨架 36 / 配色 192 / 形状 18 / 标记 61 / 贴纸 38 / 场景模板 92（真实布局缩略图） |
| 元素 | 概要一等主题 / 外框 / 联系线（控制点箭头可调）/ 自由主题 / 任务进度徽章 / 90 标记 |
| 导出 | SVG 导出 / PNG 缩略图落盘 |
| i18n | 23 语界面（菜单/检查器/目录/模板名目；模板内文中英双语）；shell 侧窗控三键/打开失败 toast 补漏 21 语 |
| AI | 对话直改导图（布局/样式/增删主题）+ AI 面板停靠 + 搜索 IPC |

**上游吸收（R47 快照 + R48 同步）**

| 主题 | 内容 |
|---|---|
| Sheets Excel 观感族 | 灰色表头（选区加粗绿）/ 功能区浮起卡片 / 状态栏 就绪·输入·编辑 + 工作表标签 Excel 序 / 选区 2px 外框 / 灰轨滚动条 / 对齐按钮随选区 |
| Sheets 引擎 | 大流式 XLSX 响应性（xlsx-engine Rust 大改 2415 行，sidecar 三目标重编） |
| Docs Zotero | Quick Cite / 文献库面板 / 打开时刷新；MathType 公式编号与交叉引用保留 |
| 修复 | 网格越隐藏列与屏外末列 / 网格随宿主即时跟随 / xlsx-gateway 空白文本 / 引用与索引域指令 / 拖入文件插目标 tab 后 / 打印对话框双面打印 |

## 阶段 0 · 门禁 — PASS

| 项 | 结果 | 证据 |
|---|---|---|
| 全量 typecheck | ✅ | TYPECHECK_EXIT=0（38 工作区） |
| 全量 vitest | ✅ | TEST_EXIT=0，33,853 测试 0 真实失败（较上轮 +37，chaMind 新增） |
| shell 复检（修复后） | ✅ | SHELL_TC_EXIT=0 / SHELL_TEST_EXIT=0（142 文件 1549 测试） |

## 阶段 1 · 版本 — PASS

| 项 | 结果 | 证据 |
|---|---|---|
| 版本 Z+1 | ✅ | 1.0.23→1.0.24（五在册文件 sed + embedded 二件顺手） |
| 上游口径 | ✅ | chaofficeUpstreamVersion 0.14.96 不动；六段 **1.0.24.0.14.96** |
| 提交分组 | ✅ | 四批：chamind 终账（138 文件）/shell 接线/打包 fix/readme；+冒烟后修复一批 |

## 阶段 2 · sidecar 与九件打包 — PASS（×2 轮）

| 项 | 结果 | 证据 |
|---|---|---|
| sidecar 重编 | ✅ | Rust 有变更（流式引擎）：zigbuild x64/arm64 + mingw win 三枚 EXIT 0/0/0，e_machine 0x3e/0xb7/PE 0x8664 三证；host mac universal 由 dist:mac 链内自动 |
| build:all | ✅ | 六编辑器 out 全过期→全量重建 EXIT=0（11:47-48 时间戳） |
| 第一轮四 pass | ✅ | mac/win/linux-x64/linux-arm64 全 EXIT=0 |
| **装机冒烟抓修两缺口后第二轮四 pass** | ✅ | 全 EXIT=0，九件 12:20-12:30 新鲜（详见阶段 4） |

## 阶段 3 · 九件直验 — PASS

| 件 | 直验内容 | 结果 |
|---|---|---|
| dmg | CFBundleVersion/ShortVersion 1.0.24 + app-update.yml(generic→aidooo) + **modules/chamind 三件套在包** + sidecar universal 双架构 | ✅ |
| zip | app-update.yml + chamind 65 件在包 | ✅ |
| deb ×2 | Version 1.0.24 + 在包 sidecar e_machine 0x3e/0xb7 + chamind 在包 | ✅ |
| AppImage ×2 | hsqs 切段→7z -tsquashfs→在包 sidecar 0x3e/0xb7 + chamind 在包 | ✅ |
| rpm ×2 | cpio 元数据 chaoffice-1.0.24-1.{x86_64,aarch64} | ✅ |
| exe | app-update.yml + asar package.json 1.0.24 + PE 0x8664 + chamind 在包 | ✅ |
| 源侧 | 交叉三枚 e_machine 直读双证 | ✅ |

## 阶段 4 · 装机冒烟 — PASS（功能点清单真机验证）

**回归面（历轮三项口径）**

| 项 | 结果 | 证据 |
|---|---|---|
| 隔离 profile | ✅ | asar 补丁 name+productName→ChaOfficeRelSmoke + ad-hoc 重签；进程参数 `--user-data-dir` 活体；启动日志无 devtools bind error |
| 版本六段桥 | ✅ | CDP `getAppVersion()` → **1.0.24.0.14.96** |
| 大文件面 | ✅ | 4.87MB 合成 markdown（保存目录内）openPath：tiptap 全文 DOM（`.editor-scroll` scrollHeight 2,335,832px） |
| 扫码登录面 | ✅ | `wxStatus()` → {loggedIn:false}；`wxQrStart()` 自动出码 mpqrcode 50KB dataURL 600s |

**chaMind 功能点（本轮主体）**

| # | 功能点 | 结果 | 证据 |
|---|---|---|---|
| A1 | 「+」新建导图 | ✅（修复后） | tab「未命名导图」；chamind target `chaoffice-app://chamind/index.html`（打包链补丁活体） |
| A2 | .xmind 打开 | ✅（修复后） | tab「rel24-smoke.xmind」落位；createXmind 合成件（2674B 正版同形） |
| A3 | 画布渲染 | ✅ | 截图：中心「ChaAI Office 1.0.24 冒烟」+三分支+子主题逐字对上；状态栏「冒烟导图」+「5 个主题 25 字」统计精确 |
| A4 | 大纲视图 | ✅ | 层级树全对 + 折叠钮 + 底部快捷键提示行（截图） |
| A5 | 演说模式 | ✅ | 弹层两连点进入：分镜 1/4 + 计时走表 + 扉页三分镜卡（截图）；Esc 退出 pitchTop=false |
| A6 | 检查器 | ✅ | 样式/演说/画布三 tab + 形状池 + 填充/边框/文本面板（截图） |
| A7 | 23 语 | ✅* | 界面中文渲染 + i18n-key-parity 单测 + untitledMindMap 23 语键全对齐；语言切换真机未抽查（*单测覆盖） |

**Sheets / Docs / 其他**

| # | 功能点 | 结果 | 证据 |
|---|---|---|---|
| B1/B2 | Excel 灰表头+选区绿框 / 状态栏「就绪」+Sheet1 标签 | ✅ | 截图（新建工作簿活体） |
| B3 | 功能区浮卡/灰轨滚动条/缩放条 | ✅ | 同上截图 |
| C1 | Zotero 引用入口 | ✅ | docs 功能区「引用」入口探得 |
| C2/D | MathType 保留/域指令/网格修复/空白文本 | ✅* | 单测+上游已验（*未真机逐一） |

**真机抓修两缺口（冒烟的核心价值，修复后二次重打包全链）**

| 缺口 | 根因 | 修复 |
|---|---|---|
| 新建导图 tab 标题错成「未命名表格」 | `untitledTitleFor` 三元链漏 chamind 分支 → 兜底串到 sheets 键（23 语键都加了没接线） | main/index.ts 链补 `kind === 'chamind' ? tm('untitledMindMap')` |
| .xmind 打开被拒「不支持的文件」 | `routeDocumentPath` dock/顶层两分支均止于 HTML_RE → notifyUnsupportedFile；双击/打开对话框/拖入/会话恢复四条路全断 | 补 MIND_RE 双分支 + tab-manager `findChamindTabByPath` + MIND_RE import（755ae5fec） |

**发布日「已损坏」事件与治本（34d822e72）**：用户反馈 dmg 装出的 app「已损坏」。实证定位——签名状态各轮一致（主二进制 linker-signed、bundle 无 _CodeSignature/CodeResources），差异在**安装路径**：dmg 挂载卷里的 app 无隔离标记（历史装法=拖拽，Gatekeeper 从不评估→一直能开）；zip 解压会把 Chrome 打的隔离标记传播到 app，首次评估即「已损坏」死路。治本=afterPack 补 mac 深签名钩子（`codesign --force --deep --sign -`）：重打后 dmg/zip 双件 STRICT_VERIFY_OK、flags=0x2(adhoc) 完整封签、spctl 判定降级为「无法验证开发者」（右键可放行）；重打件无隔离启动+版本桥 1.0.24.0.14.96 复验过；aidooo 槽位/DB/manifest/feed 与 GH 两资产已换货（FINAL 9 + MAC_SIZE_MATCH true）。治本仍为 Developer ID 签名+公证（凭证到位时 build/notarize-dmg.js 自动公证）。

**发布日勘误三（同日：用户复装换货件后首启弹「Apple 无法验证」）**：换货件 64018dbf（ad-hoc 完整封签）拖拽安装后首启即弹上文「无法验证开发者」级弹窗。上文「拖拽装法从不评估→一直能开」判例在 macOS 27.0.1 被证伪——实证链：①浏览器下载的 DMG 带隔离标记（0081，Chrome）；②挂载卷内 app 确无隔离标记（xattr 仅 provenance）；③但拷出挂载卷装进 /Applications 的副本实测带隔离标记（01c1，同一 Chrome 事件 UUID）——系统按 provenance 谱系在拷出时补打标记，首次 Gatekeeper 评估照跑；④封签完整 → 判定「无法验证开发者」（非死路，原始件 bb5745d0 无封签 + 带标记才是「已损坏」死路）。绕行入口在 macOS 26+ 有变：右键「打开」已移除，改为 **系统设置→隐私与安全性→「仍要打开」**，或终端 `xattr -dr com.apple.quarantine "/Applications/ChaAI Office.app"`（实测清除后正常启动）。影响面：macOS 26+/27 全部浏览器下载 DMG 的用户首启均撞此弹窗；ad-hoc 无法通过任何隔离评估（硬墙），治本唯一=Developer ID 签名+公证。

**冒烟方法论坑（新增）**：① 渲染断言路径必须在真实保存目录（~/Documents/ChayuanAIOffice），/tmp 触发 #2758 isRevealablePath 守卫静默拒开；② WebContentsView 后景/休眠 target 的 Runtime.evaluate 与 captureScreenshot 超时——先经 home DOM 激活 tab 再连；③ 多个同 URL target（prewarm+新建）按 id 差分定位；④ pkill 模式要匹配二进制路径（rel-smoke-app），productName 不在命令行。

## 阶段 5 · aidooo.com 发布 — PASS

| 项 | 结果 | 证据 |
|---|---|---|
| 磁盘预检 | ✅ | 94%（5.8G 足够）；旧 staging link=2（共享槽位） |
| rsync 九件 | ✅ | /data/installers/chaoffice-1.0.24/ 九件齐 |
| 硬链接十槽位 | ✅ | mac×2/win×2/linux×6；删 1.0.23 槽位+staging（Setup 中缀 glob 坑补删二件） |
| DB 入库 | ✅ | sha256/size 槽位真算；备份先行；旧键删（office 仅剩 1.0.24） |
| **发布日勘误：mac 下载主推切 dmg** | ✅ | 首发误沿 1.0.23「mac 只挂 zip 包」旧例（官网 mac 按钮直出 zip）；已补 dmg「默认版」primary:true + zip 降次要，publishManifest 重跑后 `/api/version/office` primaryUrl=**dmg**、双变体齐、dmg 全量 sha256 本地=槽位全等（bb5745d0…）；自动更新链不受影响（latest-mac.yml 机制仍指 zip，updateAvailable True） |
| publishManifest | ✅ | 容器内补跑 ×2 MANIFEST_OK；清单 `office.default.<platform>` schema 1.0.24 在列 |
| 升级链 | ✅ | /api/version/office latest=1.0.24；五平台 update/check True；Range 206；1MB 段本地=公网 sha256 全等 |
| feed | ✅ | 三 yml 上传+自校验 → 1.0.24 live |

## 阶段 6 · GitHub Release — PASS

| 项 | 结果 | 证据 |
|---|---|---|
| Release | ✅ | zhgyuhuii/ChayuanAIOffice tag 1.0.24，body 无上游品牌口径 |
| 九资产 | ✅ | FINAL assets=9 uploaded=9 + SIZE_MATCH_ALL: true |

## 阶段 7 · tag 三仓 — PASS

origin/gitee main+tag 1.0.24（63f39b448→755ae5fec / 4f51b9d6a→755ae5fec）；pubmirror 只 tag——**首推被拒（GH CREATE 抢建，981f63ad0 指向镜像史）判例再现**，`-f` 强推纠正后 remote refs/tags/1.0.24 = 755ae5fec = 本地版本提交，ls-remote 直证一致。

## 阶段 8 · dsh 形态 — PASS

dist:chatop + package:plugin 双 EXIT=0（tgz 188,703,534B）；harness 落位重铺（五件套 {README.md, cordis.patch.yml, package.json, dist/, vendor/{chaoffice-sidecar, genoffice-sidecar}}；chaoffice-sidecar←dsh-plugin/embedded rsync -a，16,418 文件 comm 比对 0 多余；node_modules/.bin 链接在位；genoffice-sidecar←tgz 1,120 文件）；重铺前 `lsof +D` 零占用（harness dev 实例内存持有旧码不阻塞，下次启动生效）。**三方 sha 同源**：harness 落位/dsh-plugin dist/tgz 三处 host.js sha256 全等（070a24ac），三处 package.json 1.0.24 一致。OS app 本机未装（察元AI OS.app 不在 /Applications）——该落位本轮跳过，下次 OS app 安装后随轮补。

## 附注 · 已知限制（下轮候选）

1. OS 级 .xmind 文件关联未注册（缺 per-ext 图标资产 icns/ico；electron-builder FILE_ASSOCIATIONS + file-associations 守卫测试需同步）——应用内打开对话框/拖入/Home 打开已全通。
2. chaMind 树表视图入口未在真机抽查（ribbon 视图组只见 适应画布/大纲/演示；树表入口待查——冻结实例+单测已覆盖树表功能本身）。
3. chaMind 音频备注/公式 provider 键/画布 LaTeX 排版/color-list 槽语义四项仍挂账（字段证据不足，R48x 遗留）。
4. 察元AI OS app 本机未装，OS app 落位待补。
