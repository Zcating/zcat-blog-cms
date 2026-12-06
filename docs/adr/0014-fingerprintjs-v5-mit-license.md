---
status: superseded
---

# 指纹库升到 FingerprintJS v5（MIT），以 deviceId 连续性为硬前提

`apps/blog/app/features/layouts/statistics-api.ts` 顶部静态 import `@fingerprintjs/fingerprintjs`，用它生成访客 `deviceId`。`apps/blog/package.json` 声明 `^4.6.2`；caret 不跨 major，因此安装与锁文件都停在 `4.6.2`，而该版本的 license 是 BUSL-1.1。BUSL 不是 OSI 许可，且这段代码进入博客客户端的产物，随每次访问下发。按 ADR-0010 立下的标准——许可证是唯一不可谈判的一维——它必须被移除；#16 记录了这个风险。

## 决策

依赖图里不得出现非 OSI 许可的指纹库。实现路径是把同一个包 `@fingerprintjs/fingerprintjs` 从 `^4.6.2` 升到 `^5.3.0`——v5 是 MIT，保留同包与既有 `load()` / `get()` / `visitorId` API，不换供应商。该路径成立的前提是 v5 的 `visitorId` 与 v4 的 `deviceId` 连续性成立；连续性不成立则路径作废，按后果段的 B 分支改用 MIT 供应商。

## 理由

许可证事实以 npm registry 的 `license` 字段为准（2026-12-03 查询）：

| 版本    | `license` 字段 | 发布时间   |
| ------- | -------------- | ---------- |
| `4.6.2` | `BUSL-1.1`     | 2025-04-10 |
| `5.0.0` | `MIT`          | 2025-10-22 |
| `5.3.0` | `MIT`          | 2026-10-07 |

同一个包自 5.0.0 起改为 MIT。仓库的 `^4.6.2` 不会自动跨到 5，因此现状不会因为一次 `pnpm install` 而变好；必须显式升 major。

**`deviceId` 的契约边界。** 它是本决策不可动的一维：后端 `recordVisitor` 原样落库，`getSummary` 以 `groupBy(['deviceId'])` 的去重条数作为总唯一访客与今日唯一访客；`deviceId` 同时是七个校验和字段之一。字段名、值类型与 `VarChar(255)` 上限、上报序列化顺序、以及同一浏览器下次访问得到同一个 `deviceId` 这四条都必须保持。

**为什么是升级而不是换供应商。** 许可证问题定位在 `@fingerprintjs/fingerprintjs@4.6.2` 这个构件，不在“指纹”这个概念，也不在 FingerprintJS 这个供应商名。v5 是同一 API、同一体积量级（min 37.1 KB，v4 为 39.2 KB）、零运行时依赖的 MIT 构件；换一个 MIT 供应商只会把同一份许可证收益再买一次，却额外引入一套新算法、新依赖与新的指纹稳定性风险。ADR-0010 已经做过同样的切分：`minio` 客户端 SDK 本身是 Apache-2.0，就不随服务端一起换。判据是构件的许可证，不是供应商的履历。

**为什么连续性要作为硬前提，而不是“上线后再看”。** `deviceId` 是唯一去重键，不是一条普通日志字段。v4→v5 是 major，而 FingerprintJS 自己的版本策略明确把指纹算法与熵源列表排除在 semver 之外：`fp.d.ts` 对 `sources` 的说明是它可以在不升 minor 或 major 的情况下变更，`version` 字段则被单独标为“指纹算法版本”，不承诺跨版本兼容。若 v5 对同一浏览器给出不同的 `visitorId`，切换当天所有回访者都会被算作新访客，总唯一访客与今日唯一访客一次性虚增，且这种虚增不可回滚——旧值仍在库里，新值不会与旧值相等。它不会报错，只会让面板数字悄悄偏高；正是 `CONTEXT.md` 在对象存储一节记录过的那类风险——不会报错，只让数据逐批失效。因此必须先在同一批设备上取 v4 与 v5 的 `visitorId` 做对照，再决定是否采用本路径。

**静态检查已经给出不利信号。** v5 的 `sources` 在哈希输入里新增了 `userAgentData`，而 `componentsToCanonicalString` 按 key 排序拼接每个组件，新增一个 key 就会改变摘要的输入。这不替代实测——组件的取值也可能随版本变化，结论只能由同一浏览器上的 v4/v5 对照给出——但它说明连续性不是顺手就能保住的：实现规格把 spike 放在最前面，失败即转 B 分支，不得用 v5 的组件自行重算 v4 的 canonical string 来伪造连续性。

曾考虑并否决的替代方案：

- **接受 BUSL**——与 ADR-0010 直接冲突。BUSL 的非 OSI 性质不因用量小、只在客户端或只用于统计而改变。
- **换一个 MIT/Apache-2.0 供应商**——许可证收益与升级 v5 相同，但额外引入新算法与新依赖；仅作为连续性不成立时的 B 分支。
- **移除设备指纹，改用本地随机持久 ID**（#16 的选项 3）——`deviceId` 的含义从设备指纹变成一个可被用户清除的本地存储键，去重语义随之改变；这不属于许可证替换，需要单独决策。

## 后果

下面第 1 至第 5 条与第 9 条属于 A 路径（升到 v5），随本 ADR 被取代而作废；第 6 条（B 分支）即本 ADR 最终走的那一条，已由 ADR-0017 承接；第 7 条（不得用 v5 的组件自行重算 v4 的摘要）与第 8 条（与 #12、#14 的顺序）仍然有效。

- `apps/blog/package.json` 的 `@fingerprintjs/fingerprintjs` 由 `^4.6.2` 升到 `^5.3.0`，锁文件必须解析到 5.x；`pnpm-lock.yaml` 里残留的 `4.6.2` 条目消失是验收的一部分。
- `statistics-api.ts` 的 import 路径不变，`generateDeviceId()` 的签名与返回值不变；唯一必要的源码改动是在 `load()` 处显式传 `{ monitoring: false }`。
- **monitoring 必须显式关闭。** v4 与 v5 都默认开启 installation statistics 请求（`m1.openfpcdn.io`）；上游文档未公开具体频率，此处按保守假设记录。访客上报不应附带未声明的第三方请求。这不是 v5 引入的回归，而是借这次改动关掉既有行为。
- v5 的构建目标是 ES2018（v4 是 ES5）。博客由 Vite 构建、面向现代浏览器，无需额外转译；若未来要支持 ES5，必须自行转译该包。
- 体积不构成理由：v5 min 37.1 KB 略小于 v4 的 39.2 KB，零依赖不变。真正的体积问题在 #14（把 fingerprint 与 crypto-wasm 移出首屏入口），不在版本。
- **连续性不成立时的替代分支（B）：** 放弃 v5，改用 MIT 供应商方案，首选 `@thumbmarkjs/thumbmarkjs`（MIT，1.13.0，2026-11-21 仍在发布；备选 `clientjs`，Apache-2.0，但最后一个版本发布于 2021-10，已停滞）。该分支必须同时承认并记录：`deviceId` 在此切换点断代，唯一访客统计出现一次性虚增，旧 `deviceId` 不迁移，也不做数据库回填。走这条分支要另开规格，不在 v5 的规格里静默混入。
- **不得用 v5 的组件自行重算 v4 的摘要。** v5 暴露了 `hashComponents`、`sources` 与 `loadSources`，拼出 v4 的 canonical string 在技术上可行；但那是把一份指纹算法复制进本仓库并让它与两个上游版本同时耦合，不是“升级到 v5”。连续性只接受“同一浏览器上 v4 与 v5 原生 `visitorId` 相等”这一种证据。
- **与 #12、#14 的顺序。** #12 改同文件的 UA 解析，与本决策正交；#14 改的是 `statistics-api` 的加载边界，把 fingerprint 移出首屏。三者不应并行开 PR。#12 → #14 → 本规格是推荐顺序；#14 先合，或与本规格在同一次改动里处理。若两者分开，本规格只改版本与 `load` 选项，不重排 import 边界；也不把 fingerprint 留在入口当作可接受状态。
- 实现规格见 #19（A 路径，已关闭且判负）；实际落地的实现规格见 #26。许可证、锁文件与 spike 证据是合并闸门：`npm view @fingerprintjs/fingerprintjs@5.3.0 license` 必须为 MIT，锁文件不得再有 4.6.2，spike 表格必须覆盖规格列出的浏览器且全部相等。

## 变更记录

- **2026-12-03：连续性判负，A 路径作废。** #19 的 v4→v5 `visitorId` 连续性 spike 在 chromium / firefox / webkit 三个可测引擎上全部给出 v4 ≠ v5，合并闸门失败；根因是 v5 的哈希输入新增 `userAgentData`。证据见 [#19 的 spike 结论](https://github.com/Zcating/zcat-blog-cms/issues/19#issuecomment-7381609295)。因此本 ADR 的 A 路径（升到 v5）作废，状态由 `accepted` 改为 `superseded`。
- **实际落地走的是 B 分支。** 本 ADR「后果」段写明的 B 分支（换 MIT 供应商）才是最终执行的那一条，决策记录见 `docs/adr/0017-thumbmarkjs-fingerprint-vendor-switch.md`。
- **代价口径的修订。** 本 ADR 原文给 B 分支记的代价只有「一次性虚增」。实际情况是 B 分支还必须额外排除 UA 与浏览器版本，否则一次性断代会变成每次浏览器自动更新都发生的周期性断代，超出本 ADR 当时接受的范围。这条附加约束与实测证据记在 ADR-0017。
- 本 ADR 的决策段与理由段保留为当时的判断，不改写历史。