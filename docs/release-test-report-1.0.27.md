# 1.0.27 发版测试报告

> 版本决策：Z+1=1.0.27；六段 1.0.27.0.15.259（chaofficeUpstreamVersion 0.14.625→0.15.259，随 R53/R54 同步轮）。
> 随轮内容：R53（26 提交：语音控制实验特性/docs AI 修订栏/KaTeX/白板 vsdx 等）+ R54（2 提交：#3303 OpenAI Responses 协议/#3325 file:// 启动打开）+ docs 手动首存共识族修复 + 版本六段。
> 施工分支 sync/r53、sync/r54 已合 main（6bba1094b / a46cf805d）并推三仓。

## 阶段 0 · 门禁

| 门 | 结果 |
|---|---|
| typecheck 链 | EXIT=0 |
| lint | 0 error / 38 warning |
| 根测试链 | ROOT-TEST-EXIT=0（38 工作区） |
| check:* 八门 | 8/8 EXIT=0 |
| cargo（host mac） | 363+9 全绿 |
| 品牌 grep | 豁免外零命中 |
| build:all | EXIT=0 |

## 阶段 1 · 版本 bump

root/shell/dsh-plugin 三 package.json + 两 lock：1.0.26→1.0.27；chaofficeUpstreamVersion 0.14.625→0.15.259。提交 c306f32d5 推三仓。

## 阶段 2 · sidecar 判定 + 四 pass

**Rust 判定**：xlsx-engine 自 1.0.26 以来 4 个 .rs 变更（ods_layout.rs 新 +1277 行）→ 三目标交叉重编全过；win-clipboard-helper 零变更 → 跳过。

| pass | 结果 | 直验 |
|---|---|---|
| dist:mac | EXIT=0（21:01 完成） | dmg CFBundleVersion=1.0.27 ✓；zip app-update.yml→aidooo ✓；装机 /Applications + 打包冒烟（六段桥/首存弹框/品牌）全 PASS |
| dist:win | EXIT=0 | exe：内层 app-64.7z 解包 asar version=1.0.27 ✓ + app-update.yml→aidooo ✓ + PE machine 0x8664 ✓ |
| dist:linux x64 | EXIT=0 | deb Version=1.0.27+sidecar e_machine 0x3e ✓；AppImage 选择性抽取 sidecar 0x3e ✓；rpm 元数据 chaoffice-1.0.27-1.x86_64 ✓ |
| dist:linux arm64 | EXIT=0 | deb 1.0.27+0xb7 ✓；AppImage 0xb7 ✓；rpm chaoffice-1.0.27-1.aarch64 ✓ |

源侧三枚交叉产物 e_machine 直读：linux x64=0x3e / linux arm64=0xb7 / win PE machine=0x8664 全 OK（打包前预验）。

## 阶段 3 · 九件直验（9/9 PASS）

| 件 | 直验内容 | 结果 |
|---|---|---|
| dmg | CFBundleVersion | 1.0.27 ✓ |
| zip | app-update.yml | provider generic→aidooo ✓ |
| deb amd64 | Version + 在包 sidecar e_machine | 1.0.27 + 0x3e ✓ |
| deb arm64 | 同上 | 1.0.27 + 0xb7 ✓ |
| AppImage x86_64 | hsqs 切段→7z -tsquashfs 选择性抽取 sidecar | 0x3e ✓ |
| AppImage arm64 | 同上 | 0xb7 ✓ |
| rpm ×2 | 元数据版本（7z l） | chaoffice-1.0.27-1.{x86_64,aarch64} ✓ |
| exe | 7z 两层解→asar package.json + app-update.yml + PE machine | 1.0.27 + aidooo + 0x8664 ✓ |

## 阶段 4 · 装机冒烟（mac 打包版，隔离 profile）

- 启动：`--user-data-dir=/tmp/r54-pack-profile` 隔离成功；无 devtools bind 错误。
- 六段桥：`getAppVersion()` = **1.0.27.0.15.259** ✓
- 品牌：Home 页 GenOffice/Genspark 文案 clean ✓
- **首存弹框回归**：新建文档→键入→保存 → 原生另存为 sheet 弹出（AX sheet=1）**PASS**——本次发版的核心修复在打包件上验证通过。
- 新建列 10 行在位；主进程日志无「No handler registered」。
- 截图：/tmp/r54-smoke/shots/pack-home.png、pack-docs-save.png

## 阶段 5 · aidooo 送达（三步收口全过）

- 磁盘预检 /data 9.8G 可用；rsync 九件 1.70GB（exe 首轮 code 23 断点，单独重传成功）
- 硬链接十槽位（mac dmg+zip / win exe×2 复用 / linux AppImage+deb+rpm ×2）→ 删旧 1.0.26 槽位与 staging，残留 0
- DB 入库 releases-admin.json（备份先行；mac dmg「默认版」primary:true + zip；linux AppImage 主推+deb/rpm；删 1.0.26 键）
- publishManifest 容器内补跑 → releases.json 五平台全 1.0.27、mac dmg 排首位
- **verify-downloads.sh：10 项 PASS B/C、0 FAIL、VERIFY-EXIT=0**
- 升级链：/api/version/office latest=1.0.27 ✓；update/check 1.0.26→1.0.27 updateAvailable（dmg URL）✓；槽位 Range 206 ✓
- feed 重发：latest-mac.yml / latest.yml / latest-linux.yml 全部 → 1.0.27（electron-updater 链 live）

## 阶段 6 · GitHub Release（服务器中继）

- /root/gh-upload-1.0.27.mjs（nohup + `< /dev/null` 纪律）；body=无上游品牌文案（首存弹框/语音控制/KaTeX/AI 修订栏/OpenAI Responses/七项修复）
- **FINAL assets=9 uploaded=9 SIZE_MATCH_ALL: true**；release 页资产 9 件核对一致

## 阶段 7 · tag 三仓

- tag 1.0.27 → c306f32d5（版本提交）；origin/gitee 直落，pubmirror 报 up-to-date——ls-remote 三仓复核**全部指向 c306f32d5**（本轮 pubmirror main 先推，GH CREATE 自动建 tag 恰在同点，无分叉史冲突）

## 阶段 8 · dsh 形态

- dist:chatop EXIT=0 → dist/chatop-chaoffice-1.0.27；package:plugin EXIT=0 → chaoffice-1.0.27.tgz（202MB）
- 双落位重铺（lsof 双目录 0 占用 + OS app 0 进程核实后）：五件套 {README.md, cordis.patch.yml, package.json, dist/, vendor/{chaoffice,genoffice}-sidecar}；tgz 取 dist/package.json/cordis.patch.yml/README，vendor 双别名 ← dsh-plugin/embedded/（rsync -a 保 node_modules+符号链接）
- 落位 vendor 内 runtime 会话文件（apps/server/data/home-chat-sessions.json）备份后还原
- **三方 sha 同源：dist/host.js shasum 唯一值（dsh-plugin/harness/OS）+ 三处 package.json=1.0.27**

## 附注

- DMG 未公证（无 Apple 凭证，沿例）；macOS 27 拷出装法补打隔离标记的绕行说明已挂在官网下载页口径。
- lint 38 warning 为 R53 尾部漂移基线（本轮触碰文件定向 0）。
