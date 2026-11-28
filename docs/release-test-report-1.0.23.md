# 发版测试报告 — ChaAI Office 1.0.23（六段 1.0.23.0.13.886）

> 2026-11-28。R46 同步加固批（23 提交）随轮发版 + mac 未签名更新修复随轮送达。
> 判定：**PASS**（全量门禁绿 + 四 pass 九件 + 逐包直验 + 装机冒烟三面 + 全渠道送达 + 官网真下载 sha 全等）。

## 本轮变更（1.0.22 → 1.0.23 共 34 提交）

**上游加固批吸收**（zip/pdf/pptx/xlsx/docx/hwp/slides/sheets/ui）：

| 主题 | 提交 |
|---|---|
| zip-gate EOCD 防伪（注释区假签名忽略）+ 与本地 zip64 融合 | dcded5d82、77ab03648 |
| xlsx 非有限值防护（图表轴/密码旋转计数）、CSV 引号空字段 | 72c9b4e12、44ad0da4c、f852bdd52 |
| pdf 校验加固（markup quads/colors、Bates 字号、页索引去重） | 33f3a8c5c、2d2c6c6d6、ca2fbbcf6 |
| pptx 3D 边界溢出拒绝 + Default 扩展比较 | e51b7afb2、e3bdbbecf |
| docx 引擎（customXml 解包、EMF/WMF 光栅上限、页眉图片保留、$ 字面量、非有限字段号） | 30e51e8f3、3ee8a13a、b17644cee、19cb4c099、aa839a1d4、d3f011547 |
| hwp 最小 JPEG 头尺寸、slides BYOK 生成图 origin 修复 | 8f64a2f54、0afa74c82、4ac65bc80 |
| sheets 网格线/滚动、滚轮缩放手势、ScreenTips 遮挡 | 5df5b33a6、1d056fc39、ee3e44b81 |
| 超链接导入保留框架与文档位置 | c594780b7 |
| RUSTSEC 依赖升级（xlsx-engine crates） | d1810f798 |

**本地 adapted/随轮**：

| 提交 | 内容 |
|---|---|
| 71e8c30bd | shared_strings.rs 本地 mmap 架构随 #2893 迁移（quick-xml 0.42 API + 非UTF-8解码） |
| 5a609def9 | Cargo.lock 回补本地 memmap2 条目 |
| 7129a5da1 | mac 未签名包自动更新结构性失效修复（探测降级手动引导+feed 链接修复；1.0.22 打包后落地，本轮随轮送达） |
| 6175a5dd0 | 大文件战役存量 lint 债清零（门禁基线） |
| 129a59f81 | 版本 Z+1：1.0.23（五在册文件） |

## 阶段 1 · 门禁与版本 — PASS

| 项 | 结果 | 证据 |
|---|---|---|
| 全量 typecheck | ✅ | TYPECHECK_EXIT=0（38 工作区） |
| 全量 vitest | ✅ | TEST_EXIT=0，逐工作区 passed 汇总，0 真实失败 |
| 版本 Z+1 | ✅ | 1.0.22→1.0.23（七文件 sed：三 package.json+双 lock+embedded 双件；129a59f81） |
| 上游口径 | ✅ | chaofficeUpstreamVersion 0.13.886 不动；六段 **1.0.23.0.13.886** |

## 阶段 2 · sidecar 与九件打包 — PASS

| 项 | 结果 | 证据 |
|---|---|---|
| sidecar 重编 | ✅ | Rust 有变更（71e8c30bd+5a609def9）：zigbuild x64/arm64 + mingw win 三枚 08:16-08:17 全新 EXIT 0/0/0；host mac universal 由 dist:mac 链内自动 |
| 四 pass | ✅ 全 EXIT=0 | mac dmg+zip（08:19）→win exe（08:21）→CHAOFFICE_LINUX_X64=1 linux x64（08:23-25）→linux arm64（08:27-30） |
| app-update.yml | ✅ | dmg 挂载直读 + zip 解包 + exe 内嵌三路：generic → aidooo.com/downloads/office/update |
| 逐包直验 | ✅ | deb 双架在包 sidecar 0x3e/0xb7；AppImage 双架在包 0x3e/0xb7（hsqs 切段 7z -tsquashfs）；rpm 双架元数据 1.0.23；exe asar package.json 1.0.23 + PE 0x8664；dmg CFBundleVersion/ShortVersion 1.0.23；源侧三枚 e_machine 双证 |

## 阶段 3 · 装机冒烟 — PASS（三面）

| 项 | 结果 | 证据 |
|---|---|---|
| 隔离 profile | ✅ | asar 补丁 name+productName→ad-hoc 重签；进程参数活体确认 `--user-data-dir=/tmp/rel-smoke-profile` |
| 版本六段桥 | ✅ | CDP `getAppVersion()` → **1.0.23.0.13.886** |
| 大文件面 | ✅ | 3.8MB 合成 markdown openPath：全文渲染（bodyLen=3,800,195；`.editor-scroll` scrollHeight **5,600,236px**；tiptap ProseMirror 全量 DOM）——注意 3.8MB 走常规编辑器非 CM6 巨件路径，断言选择器与巨件轮不同 |
| 扫码登录面 | ✅ | `wxStatus()` → {}（未登录）；`wxQrStart()` 自动出码 mode=mpqrcode，**430×430** data:image/jpg（51,174 字节），600s 有效期 |
| 清理 | ✅ | 实例 pkill 零残留；合成件/隔离 profile/冒烟 app 全删 |

## 阶段 4 · aidooo.com 发布 — PASS

| 项 | 结果 | 证据 |
|---|---|---|
| 磁盘预检 | ✅ | 6.5G 可用（94%）；九件 1.76G 峰值预算内 |
| 传输完整性 | ✅ | 九件 rsync 后双端 sha256 集合全等（本地 glob 误带 blockmap 的假差异经精确九名+排序排除） |
| 硬链接十槽位 | ✅ | mac×2/win×2（exe 复用）/linux×6，link=2 活体确认 |
| 旧版清理 | ✅ | 1.0.22 槽位九件删净 + 旧 staging 删除，磁盘回到 6.5G |
| DB 入库 | ✅ | office['1.0.23'] 五条目（variant 沿例；sha256+size 槽位真算；备份 .bak-1.0.22） |
| **publishManifest** | ✅ | 容器内补跑（1.0.22 缺口 SOP 化后首次随轮执行）；releases.json 五平台全 1.0.23 |
| 升级链验收 | ✅ | `/api/version/office` latest=1.0.23；五平台 1.0.22→1.0.23 updateAvailable 全 True；Range **206**；1MB 段本地=公网一致（459dc583…） |
| feed 重发 | ✅ | latest-mac/win/linux.yml → version **1.0.23**（三平台自校验全过） |

## 阶段 5 · tag 与 GitHub Release — PASS

| 项 | 结果 | 证据 |
|---|---|---|
| tag 三仓 | ✅ | origin main dacbab231→129a59f81 + tag 1.0.23；gitee 同步；pubmirror 只 tag——**首推被拒（见附注③），-f 纠正 981f63ad0→129a59f81** |
| GitHub Release | ✅ | release **461194981** 九资产全 201 首次成功、FINAL assets=9 uploaded=9、**SIZE_MATCH_ALL: true**；body 按「无上游品牌」规范撰写（中继脚本 /root/gh-upload-1.0.23.mjs） |

## 阶段 6 · dsh 形态送达 — PASS

| 项 | 结果 | 证据 |
|---|---|---|
| dsh 产物 | ✅ | dist/chatop-chaoffice-1.0.23 + chaoffice-1.0.23.tgz（177.8M）全 EXIT 0 |
| 形态坐实 | ✅ | vendor/chaoffice-sidecar（5,429 文件）⊂ dsh-plugin/embedded（15,996）且 **0 多余**（comm 双向比对） |
| 重铺双落位 | ✅ | harness desktop/resources/chatoffice 与 /Applications/察元AI OS.app/…/chatoffice 均 **1.0.23**（两落位 lsof 零占用+OS app 0 进程核实后 rsync -a --delete；harness dev 实例仅内存持有旧码，lsof 实证不读盘） |
| 三方 sha 同源 | ✅ | harness=OS app=dsh-plugin 的 dist/host.js 一致（070a24ac…）；三方 package.json 全 1.0.23；三方内嵌 xlsx-sidecar 二进制 sha 唯一 |
| 内嵌链接 | ✅ | vendor/chaoffice-sidecar/node_modules 36 符号链接经 rsync -a 存活（.bin + @chaoffice/*） |

## 终验 · 官网可下载（用户指定）— PASS

| 项 | 结果 | 证据 |
|---|---|---|
| 首页版本 | ✅ | https://aidooo.com/ 渲染含 **1.0.23** |
| 十槽位公网 | ✅ | HEAD 全 **200**（zip/dmg/exe×2/AppImage×2/deb×2/rpm×2） |
| **真下载 sha 全等** | ✅ | 完整下载 mac zip **232,717,103 字节**，sha256 `4f352cda…` 与本地原件/槽位/DB 四方全等 |
| GitHub 资产 | ✅ | 抽查 dmg/exe/AppImage 公网 200 |

## 附注（本轮新坑五则）

1. **CDP 端口被 harness dev 实例抢占**：`--remote-debugging-port=9223` bind 失败（`Cannot start http server for devtools`），CDP 端点实为遗留 harness dev 实例（node_modules 察元AIOffice）——表现为「恢复出旧会话 tab + 无 home 桥」，极易误判。**冒烟启动后必须 grep 应用日志确认无 bind error**；冲突时换端口（本轮 9225）。harness dev 实例是用户环境，不 pkill。
2. **CDP 僵尸会话**：对同一 page target 反复连+超时未干净关闭（onerror 分支漏 close）→ 该 target 后续连接被 1000 立即关闭。恢复=重启实例；预防=每条连接成功/失败路径都 close + 单次持久连接内多次 eval。
3. **GH Release CREATE 抢建 tag**：上传脚本 CREATE（tag 不存在时 GitHub 自动建 tag，指向 pubmirror 默认分支 HEAD=镜像史 981f63ad0）先于本地 tag 推送 → 本地 `git push pubmirror 1.0.23` 被拒「already exists」。**修复=`git push -f pubmirror <tag>` 纠正指向版本提交**；技能顺序（阶段6→7）下此坑必现，已固化为流程内动作。
4. **tgz vendor 缺 node_modules**：npm pack 的 tgz 里 vendor/chaoffice-sidecar 无 node_modules（打包剔除）——按 tgz 组装落位会让 sidecar 起不来。落位 vendor 必须从 **dsh-plugin/embedded/** 取（技能已有规定，本轮实测再证）；tgz 只取 dist/package.json/cordis.patch.yml/README/genoffice-sidecar。
5. **markdown 中型文件断言口径**：3.8MB markdown 走常规 tiptap 编辑器（全文 DOM，`.editor-scroll`），非 CM6 巨件路径（`.cm-scroller` 不存在）。大文件冒烟断言先探 DOM 形态再选选择器；微信出码本轮实测为 **JPG 430×430**（上轮记录为 PNG 640px——按实际返回断言，勿硬编码格式）。

- 官网下载页为客户端渲染（读 releases.json），curl 抓 HTML 不含直链属预期；可下载性以 releases.json+API+真下载为准。
- 1.0.22 已装用户将经应用内更新链收 1.0.23（mac 含未签名降级引导修复首次随轮送达）。
