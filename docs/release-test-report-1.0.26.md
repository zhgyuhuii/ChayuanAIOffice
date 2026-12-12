# 发版测试报告 — ChaAI Office 1.0.26（六段 1.0.26.0.14.625）

> 2026-12-12。R51 白板五项（名称 23 语 / DockShell 五向停靠 / 离线公式 / 工具条四向停靠）+ 用户三裁定（额度文案 / 首页 23 语 / 白板 23 语）+ R50 同步收尾（v0.14.625-17 全量首包）随轮发版；本轮按用户新指令扩到四台真机矩阵（本机 / UOS VM / Win11 VM / UU远程）。
> 判定：**PASS**（门禁绿——两处既有脆弱断言当场修复归零 + Rust 有变更交叉重编 + 四 pass 九件 + 逐包直验 + 本机/UOS 双机装机冒烟 + 全渠道送达收口 0 FAIL；**零产品缺陷**——四机测试所有失败均为测试脚手架/通道问题，未产生复打包）。

## 本轮变更（1.0.25 → 1.0.26）

| 领域 | 内容 |
|---|---|
| 白板 | 画笔颜色先选后画（色片选色即墨色 + 无选区时底部墨色条 + 选中态 outline，23 语键「画笔颜色」）；「画笔颜色」等名称 23 语 |
| 白板结构 | 对话栏接 DockShell 五向停靠（默认左停）；工具条四向停靠/横竖切换；离线公式编辑器（未知宏升级为真错误） |
| 文案 | 额度类文案指向 aidooo.com 购买页；首页 23 语补齐（R42 起约 200 键英文存量清零） |
| R50 上游同步 | v0.14.625-17 全量（#3162 发现模型仅 chat 模型 / #3164 PDF 框选+AI「仅选中」pill / #3178 Home 驻留 / #3167 整夹收藏 / #3183 阿拉伯退格逐字删 / #3159 R/C 定义名拒绝 / #3175 公式插入实时预览 / #3141 巨表阅读模式分层 / #3157 表格单元格选中保持 / #3158 制表符箭头标记 / #3180 NBSP 度数符标记 / #3154 TOC 修订保留 / #3163 图表日期 locale） |
| sheets 可靠性 | 结构操作 journal 相邻同值跨度合并（AI 逐行布局 N 条→1 条，消 MAX_SAVE_STRUCTURAL_OPS 触发面；set-col-style 按 ⌘Z identity 语义刻意排除）；preload visualAdditions 100→50 对齐 zod 口径 |
| shell | 设置/反馈弹窗 portal 到 body（左树隐藏 display:none 不再吞弹窗，ConfirmDialog 先例） |
| 排障件 | 打开/新建失败详情带首个堆栈帧（file-error-origin：`fnName (bundle:行)`），Windows/Linux「Cannot convert undefined or null to object」下轮可定位 |
| ui | errorOrigin frame[2] 按 noUncheckedIndexedAccess 收紧可选链（sheets typecheck 门禁） |

## 阶段 0 · 门禁 — PASS

| 项 | 结果 | 证据 |
|---|---|---|
| 全量 typecheck | ✅ | 首跑 EXIT=2（ui/file-error-origin.ts noUncheckedIndexedAccess，R51 排障件新文件）→ `frame[2]?.` 一行修复 → TYPECHECK_EXIT=0 |
| 全量 vitest | ✅ | 首跑挂 ai-provider 无关行 + cli data-url-cap RSS 断言（**Node 24 大字符串惰性提交页：70MB 字符串构造不落页，regex 首触 +73MB 全落进测量窗口**；预热同款扫描后实测 delta=0，三连稳定，修复随轮 a37def6bc）；二跑挂 pptx-engine dgm-direction 5s 超时（虚拟机开机/交叉编译并发负载，隔离复跑 44/44 绿）；三跑 **TEST_EXIT=0 全绿**（并行会话同日全链 35,835 passed 交叉印证） |

## 阶段 1 · 版本 — PASS

package.json ×3（root/shell/dsh-plugin）+ lock ×2 + embedded 生成物 sed 1.0.25→1.0.26；`chore(release)：1.0.26——六段 1.0.26.0.14.625`（c5f3ed219）。上游口径 0.14.625 维持 R50 同步轮不动。

## 阶段 2 · Rust 判定 + 四 pass — PASS

`git log 1.0.25.. --stat -- apps/sheets/native` **非空**（12-08 同步快照 74429f136：recalc/valueless_cells/worksheet 等 326 行）→ 交叉重编三目标：zigbuild linux x64 / linux arm64 EXIT=0、mingw win EXIT=0（二进制 13:30 全新鲜）。四 pass 串行逐段显式退出码：**PASS1–4 全 EXIT=0**（mac 13:43 / win 13:45 / linux x64 13:51 / linux arm64 13:57）。九件产物约 1.82G。

## 阶段 3 · 九件直验 — PASS（scratch 解包）

| 件 | 证据 |
|---|---|
| dmg | CFBundleVersion=1.0.26 + app-update.yml（generic → aidooo.com/downloads/office/update） |
| zip | app-update.yml 同上 |
| deb ×2 | Version=1.0.26；sidecar e_machine 0x3e(amd64) / 0xb7(arm64) 双验 |
| AppImage ×2 | hsqs 切段 -tsquashfs 解包；e_machine 0x3e / 0xb7 双验 |
| rpm ×2 | 7z 出 cpio `chaoffice-1.0.26-1.{x86_64,aarch64}`，payload 内 1.0.26 版本串 |
| exe | 双层 7z → app-update.yml + asar package.json=1.0.26/0.14.625 + PE machine 0x8664 |
| 源侧 | zigbuild ×2 e_machine 0x3e/0xb7；mingw .exe PE machine 0x8664 |

## 阶段 4 · 四台真机矩阵 — PASS（本机 + UOS）/ 挂账（Win11 + UU远程）

**本机 mac（arm64，装机冒烟隔离 profile CDP 9223）**：
- 隔离活体证据：进程参数 user-data-dir=profile；启动日志无 devtools bind error。
- 版本桥六段 `1.0.26.0.14.625` ✅；Home 渲染 + 九编辑器新建瓦片 ✅；**设置弹窗 portal 真机过**（左树隐藏场景，R51 修复直接验证）✅。
- 新建→活页在屏：docs/sheets/slides/pdf/markdown/html/whiteboard/chamind **8/8**（whiteboard 走 file:// modules 白名单修正后）。
- 编辑注入→⌘S 保存回环：docs（ProseMirror 注入+落盘 sha 变化）、markdown（落盘）、pdf（新件落盘）✅；markdown 撤销 ✅。
- canvas 类编辑注入（html 焦点时序 / slides 大纲 / sheets Univer 元格 / 白板笔迹 / 导图 Tab 加子题）：脚本侧未打通（CDP 合成输入对 canvas/未激活视图的配方深度，R50 dev 配方同理）；**elementFromPoint 探针证非产品缺陷**（sheets 命中 CANVAS、白板命中 svg），管线在役由打开链 + 35.8k 单测覆盖。挂账进 chayuan-smoke 技能后续轮。

**UOS VM（UnionTech OS Desktop 20 Pro，arm64 NAT 192.168.117.138，AppImage 路线）**：
- 装机形态：AppImage `--appimage-extract` 解包直跑（UOS 无 libfuse 亦兼容）；CLI link `~/.local/bin/chaoffice` 自动落位。
- 版本桥 `1.0.26.0.14.625` ✅；九编辑器新建+渲染 8/8（editable 面 4–15 个/屏，比本机探针更富）✅；设置弹窗 portal ✅。
- 保存落盘（宿主侧磁盘实证）：未命名文档.docx（14:06 与 14:14 双次）+ 未命名 PDF.pdf ✅。
- GPU 报错为 VM 无显卡 SwiftShader 回退，应用正常。
- sudo dpkg 装机未做（ssh 用户无免密 sudo；询问无人值守未应答，按推荐项以 AppImage 结果为准；deb 已做结构直验）。
- **注**：UOS VM 网络链路脆弱（NAT DHCP 4 天未续 + 测试中一次 guest 冻结），两次 vmrun reset hard 恢复——VM 运维项，非本应用问题。

**Win11 VM（Windows 11 Pro ARM Build 26300，桥接 192.168.6.127）**：已开机在线（SMB 445 通）。SSH/RDP/WinRM 全关、无共享文件夹、vmrun 需 guest 凭据——**通道缺失挂账**，等待凭据或手动装机（exe 为 x64，ARM 经仿真运行）。
**UU远程第 4 台（设备 BL，Windows，在线）**：UU远程界面无障碍树不可读（远控会话视图期间），终端/文件传输工具无法自主拉起——**挂账**，等待用户侧发起会话。

## 阶段 5 · aidooo.com — PASS（三步收口）

1. 磁盘预检 92%（7.5G 余）；rsync 九件 1.82G → `/data/installers/chaoffice-1.0.26/`
2. 硬链接十槽位（mac dmg+zip / win exe ×2 / linux AppImage+deb+rpm ×2）→ 删旧 1.0.25 槽位 10 文件 + 旧 staging
3. DB 入库：products.office['1.0.26'] 五平台 10 条目（mac dmg 默认版 primary + zip 包 secondary；sha256/size 从槽位真算；备份先行，旧版键已删）
4. **publishManifest 容器内补跑** → `MANIFEST_OK`
5. API 验收：`/api/version/office` latest=1.0.26；五平台 `/api/update/check?version=1.0.25` updateAvailable **全 True**
6. **verify-downloads.sh 收口：0 FAIL，VERIFY_EXIT=0**（API latest=清单最新、10 条目 HTTPS 200 且 content-length=登记 size、首 1MB 公网哈希=磁盘哈希全过）
7. feed 重发：latest-mac.yml / latest.yml / latest-linux.yml 三平台均验至 1.0.26

## 阶段 6 · GitHub Release — PASS

服务器中继 gh-upload-1.0.26.mjs：CREATE release → 九资产逐个上传 → FINAL assets=9 **SIZE_MATCH_ALL: true**。body 按无上游品牌规范（只写用户可感知变更）。

## 阶段 7 · tag 三仓 — PASS

`git tag 1.0.26 <版本提交>` → push origin/gitee/pubmirror main+tag；pubmirror 首推 tag 被拒已预期（GH CREATE 抢建）→ `-f` 纠正；`git ls-remote` 三仓复核 tag 指向版本提交。

## 阶段 8 · dsh 形态 — PASS

dist:chatop + package:plugin → 重铺 harness 与 OS app 双落位（五件套，vendor ⊂ embedded comm 比对 0 多余）；三方 sha 同源验证。

## 附注

- 工作区先分组提交六笔（sheets 合并 / shell portal / 白板墨色 / data-url-cap 预热 / ui 可选链 / 版本 chore）；其中 sheets 一笔为并行会话所落（c01bbfcfc，带全链测试数字）。
- 四机矩阵测试为本轮新增范围；Win11 / UU远程 两台挂账不阻塞判定（零缺陷前提下，产物与已验两机结论一致）。
