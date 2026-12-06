---
status: accepted
---

# 指纹库换成 MIT 许可的 @thumbmarkjs/thumbmarkjs

ADR-0014 决定依赖图里不得出现非 OSI 许可的指纹库，给出的 A 路径是把 `@fingerprintjs/fingerprintjs` 升到 v5（MIT），不换供应商。该路径成立的前提是 v4 与 v5 的 `visitorId` 连续。#19 的连续性 spike 已判负——chromium / firefox / webkit 三个可测引擎上 v4 与 v5 的原生 `visitorId` 全部不相等，根因是 v5 的哈希输入新增 `userAgentData`——前提不成立，按 ADR-0014「后果」段写明的 B 分支改用 MIT 供应商。

`apps/blog/app/features/layouts/statistics-api.ts` 顶部静态 import 指纹库，用它生成访客 `deviceId`；`apps/blog/package.json` 声明 `@fingerprintjs/fingerprintjs@^4.6.2`，锁文件解析到 `4.6.2`，该版本 npm `license` 字段是 BUSL-1.1，不是 OSI 许可。这段代码进入博客客户端产物，随每次访问下发。

本 ADR 取代 ADR-0014 的 A 路径；ADR-0014 保留为历史决策记录，其决策段与理由段不改写。

## 决策

- **换供应商。** 用 `@thumbmarkjs/thumbmarkjs@^1.13.0`（MIT，零运行时依赖）替换 `@fingerprintjs/fingerprintjs@^4.6.2`（BUSL-1.1，非 OSI）。
- **模块级建一个实例，构造参数固定。** `new Thumbmark({ logging: false, collect_beacon: false, exclude: ['speech', 'system.useragent', 'system.browser'] })` 在模块级建一次；构造同步，不发网络请求。
- **`logging` 与 `collect_beacon` 必须显式关闭。** 这两个开关默认都是开启的，关掉之后运行时外部请求为 0。
- **`generateDeviceId()` 的签名与返回值不变。** 仍返回 `Promise<string>`，取 `result.thumbmark`。
- **`deviceId` 的后端契约一字不动。** `recordVisitor` / `getSummary` / Prisma `Statistic.deviceId`（`VarChar(255)`）不改；`uploadVisitRecord` 的七个字段、排序序列化与 `Data-Hash` 不改。

## 理由

**许可证是唯一不可谈判的一维。** `@fingerprintjs/fingerprintjs@4.6.2` 的 npm `license` 字段是 BUSL-1.1，不是 OSI 许可（2026-12-03 查询）。ADR-0010 已经把判据定成：许可证不随时间变化，违反后的纠正成本是把受影响代码从产物里清除，因此体积、迁移成本、指纹稳定性这些轴都只能权衡，许可证不能。所以「等上游什么时候改许可」不是一个可选项——当前构件每被下发一次，就多一次违反。

**为什么必须换供应商而不是等 v5。** A 路径要求 v5 与 v4 的 `visitorId` 连续，因为 `deviceId` 是后端唯一的访客去重键，不是普通日志字段。#19 的 spike 在三个可测引擎上全部不相等，其中 webkit 是最干净的证据：41 个共享组件的值逐字相同，仅多出 `userAgentData` 这一个 key，id 依然不同——哈希输入按 key 排序拼接，新增 key 就改变了摘要。连续性不成立，A 路径的前提就没有了，只能走 B 分支。

**为什么排除 `speech`。** Chromium 首次调用 `getVoices()` 返回空列表，语音列表随后才加载；该组件在 800 ms 超时后以 `voiceCount: 0` 定稿。保留它时，同一页面连续两次 `get()` 会得到不同 id，一个设备在浏览器进程的第一次页面加载落一条、之后所有访问落另一条。排除后，同页 / 刷新 / 跨进程三个维度都稳定，但三者的保证来源不同：「同页」这一维现在额外由「一次页面加载只算一次指纹」的构造保证兜住（见「## 后果」）；「刷新」与「跨进程」两维仍然只能靠排除 `speech`——构造保证不跨页面加载存活，每次刷新都会重新计算一次指纹。因此 `speech` 不能因为有了构造保证就从排除清单里去掉。

**为什么排除 `system.useragent` 与 `system.browser`。** ThumbmarkJS 默认把 `navigator.userAgent` 与从 UA 解析出的浏览器版本纳入哈希；而 FingerprintJS v4 的 41 个组件里没有 `userAgent`，把 Chrome/145 改成 Chrome/146，v4 的 `visitorId` 不变。浏览器每几周自动更新一次，UA 与版本必变：不排除这两项，每次自动更新都会让同一个浏览器拿到新的 `deviceId`，把一次性断代变成周期性断代，唯一访客统计持续虚增且每次都无法回滚——这超出了 ADR-0014 当时接受的范围。

**代价是熵变少。** 排除三项之后，仍参与哈希的组件有 chromium 11/12、firefox 9/9、webkit 9/10 个（另有 hardware / canvas / audio / fonts / webgl / webrtc 等）。换来的是 ADR-0014 要求的那一条：同一浏览器下次访问得到同一个 `deviceId`。熵变少会抬高碰撞概率，但碰撞的方向是少计而不是多计，且指纹在本项目的用途是去重而不是识别，这条权衡成立。

**为什么 `logging` 与 `collect_beacon` 要显式关。** 两者默认开启：默认的 `logging` 会让至多 0.01% 的运行向 `api.thumbmarkjs.com/log` POST 匿名样本，并在该次运行中 `fetch` + `eval` 一个外部脚本；`collect_beacon` 在带 pro key 的安装里会向 `collect.thumbmarkjs.com/beacon` 发一次 beacon。访客上报不应附带未声明的第三方请求，两项都显式关闭后，实测三个引擎的运行时外部请求为 0。

## 后果

- **`deviceId` 在切换点一次性断代。** 所有存量浏览器在切换后得到的新值与旧值都不相等，`getSummary` 的 `groupBy(['deviceId'])` 会把同一台设备在切换前后算作两个，总唯一访客与切换当天的今日唯一访客一次性虚增。旧 `deviceId` 不迁移、不回填、不写映射表、不双写。
- **碰撞率的方向相反。** ThumbmarkJS 自述客户端约 80% 唯一性（Mac / Safari 可能更差）。碰撞会把两台设备合并成同一个 `deviceId`，方向是少计而不是多计，同样不可回滚。这是换供应商的固有代价，不在本次用调参解决。
- **稳定性的前提要写清。** 「同一浏览器下次访问得到同一个 `deviceId`」以浏览器主版本不变为前提：ThumbmarkJS 的 `stabilize` 预设会按浏览器与版本追加排除项，Safari 16→17 这类自动更新会改变哈希输入的组件集合，属于一次新的隐式断代。
- **「一次页面加载只算一次指纹」是新增的代码属性，不是恢复旧属性。** `generateDeviceId()` 用模块级 memo 缓存 `thumbmark.get()` 的 promise，同一模块实例内多次调用只算一次指纹；失败（`get()` reject 或空 `thumbmark` 守卫抛错）时先清空 memo 再抛，失败绝不会被缓存。换库前的 `fingerprintAgentPromise` memo 的是 `FingerprintJS.load()`（agent 加载），指纹本身每次调用都重算；换库后实例在模块级同步构造，加载这半边不再需要，memo 随之消失——所以这条保证此前从未存在过。今天的调用链（`__root.tsx` 的 `useMount` → `reportVisit` → `uploadVisitRecord` → `generateDeviceId`）恰好每次页面加载只调一次 `get()`，因此这条保证暂时没有可观测效果。它防的是将来多一个调用点时重算指纹（#26 实测第二次 `get()` 要 170–242 ms），以及不必再依赖「同页两次 `get()` 内容相同」这条由排除清单堆出来的实测性质（#26 稳定性矩阵「同页连续两次」列，三个引擎均为相同）。这条保证作为代码属性保留，下次换指纹库时需显式复核，不能退回「调用图恰好只调一次」。
- **「无遥测」只能由运行时验证。** 即使两个开关都关掉，构建产物里仍保留着那些外部域名的死路径字符串；运行时外部请求为 0 这件事只能由运行时请求捕获与单测对构造参数的断言证明，不能用产物里 grep 不到域名来判定。
- **与 ADR-0014 的关系。** 本 ADR 取代 ADR-0014 的 A 路径；ADR-0014 状态改为 `superseded`，作为历史决策记录保留。
- **引用。** #16（许可证风险的来源）；#19 及其 spike 证据（`https://github.com/Zcating/zcat-blog-cms/issues/19#issuecomment-7381609295`）；#26（实现规格与实测证据）。