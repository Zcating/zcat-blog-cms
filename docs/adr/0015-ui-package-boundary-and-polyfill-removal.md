---
status: accepted
---

# 组件库保留 shadcn 公共面，删除 polyfill 并修正包边界

`@zcat/ui` 的 `package.json` 声明了 `./shadcn/ui/*` 与 `./shadcn/lib/*` 两个子路径，但构建只产出单入口 `dist/index.js` 与 `dist/index.d.ts`。子路径的 `types` 指向不存在的文件，`default` 却加载整个 barrel，于是「深导入」既不能在构建期解析出类型，又会在运行时把整包带进来。这不是一次已经发生的故障，而是包边界对消费者的承诺与真实产物不一致。

同一个 `package.json` 还把 `./src/utils/polyfill.ts` 与整个 `./dist/index.js` 标成副作用。后者是 `cc0a26e` 为保住 `Promise` polyfill 所做的 module-level workaround：为了让一个副作用文件存活，整个包的 tree-shaking 被牺牲。库内另有 `@zcat/ui/design/*`、`@zcat/ui/hooks` 这类未声明自引用，靠 tsconfig paths 在构建期兜底；`carousel` 从根 barrel 取 `Button` 与 `cn`，形成 `root → shadcn → carousel → root` 的 ESM 循环。

## 决策

- **保留 shadcn 公共导出面。** 根入口继续导出 design、shadcn、animation、icons、hooks、utils；不隐藏、不改名 shadcn 层组件。
- **`exports` 只保留根入口与 CSS。** 删除 `./shadcn/ui/*` 与 `./shadcn/lib/*`；根入口的 `types` / `import` 继续指向 `dist/index.d.ts` / `dist/index.js`。
- **库内自引用全部改为相对导入。** `carousel` 直接相对导入 `Button` 与 `cn`，不再经过根 barrel；`z-sidebar` 等未声明子路径同样改相对导入。构建不再依赖 tsconfig paths。
- **`sideEffects` 只保留 CSS。** 删除 polyfill 与整个 `dist/index.js` 两条。
- **删除 `utils/polyfill` 及其在根入口的副作用导入。** 同时删除 `Promise.tick` 与 `Promise.withResolvers` 的全局声明；库不再在 import 时改写全局 `Promise`。`Promise.tick` 在生产代码中没有调用；`Promise.withResolvers` 改为依赖运行时原生实现。它的调用点**不只在 `z-dialog`**：生产代码共 4 处——`packages/ui/src/design/z-dialog/z-dialog.tsx` 两处、`apps/frontend/app/features/album/components/album/photo-card.tsx` 与 `apps/frontend/app/features/album/components/album/photo-selector.tsx` 各一处；测试代码另有 3 处，全在 `apps/frontend/app/features/album/hooks/use-albums.test.tsx`。因此受影响的不止对话框，CMS 的相册流程同样落在影响面内。
- **接受现代浏览器基线。** Chrome 119+ / Safari 17.4+ / Firefox 121+，与 `Promise.withResolvers` 原生支持的时间一致；基线写入 `CONTEXT.md` 与包 README，并作为**公开博客访客**的运行时要求公示。TypeScript `lib` 提升到 ES2024，使 `withResolvers` 的类型来自标准库而非自建声明。
- **测试不再用 alias 掩盖包自引用。** `packages/ui/vitest.config.ts` 删除 `@zcat/ui` 与 `@zcat/ui/shadcn` 两条 alias，`packages/ui/vitest.setup.ts` 删除以已删除子路径为键的 mock；包内测试改用相对导入。`@zcat/ui/...` 在包内测试中不再可解析，`src` 里出现自引用会立即让测试失败，而不是被 alias 悄悄解析掉。
- **构建后检查包边界。** `pnpm --filter ui build` 在 tsup 之后运行检查脚本：`main` / `types` / `exports` 的每个 target 必须存在；`exports` 只允许根入口与 CSS；`sideEffects` 只能含 CSS；`src` 不得出现 `@zcat/ui/` 自引用。任一条失败即构建失败。检查脚本自带一个合成失败夹具，防止它退化成永远通过的绿。

## 理由

**为什么保留 shadcn，而不是把它降为内部 adapter。** blog、CMS 与文档站实际使用约 70 个符号，并直接使用 `Card`、`Button`、`Label`、`Textarea` 等 shadcn 层组件。design 层全部以 `Z*` 前缀命名，241 个导出里没有同名冲突。把 shadcn 隐藏会破坏三个消费者的既有导入，收益只是分层上的整齐，代价是真实的破坏性迁移。本规格拒绝架构评审候选 02 的「把 shadcn 降为内部」框架，只修正真正缺陷：包边界描述与产物不一致、整包 sideEffects。

**为什么删除 polyfill，而不是保留显式 polyfill entry。** 保留显式入口需要所有应用入口迁移到它，并持续解释「为什么这个包需要一个副作用入口」；而 polyfill 只补了两个 API，其中一个（`Promise.tick`）在生产代码零调用。删除后只需要把类型 `lib` 提升到 ES2024，成本更低，且组件库不再在 import 时改写全局对象——这本身就是更好的默认行为。仓库要求 Node >= 22.4，浏览器基线也已选定，运行时前提成立。

**为什么深导入子路径要删除，而不是为每个组件做多入口构建。** 当前没有消费者使用这些子路径，为不存在的用法维持一套多入口产物只会扩大漂移面。保留单入口、删除假承诺，消费者从根入口导入并由 bundler 裁剪，是当前需求下最小的正确边界。

## 后果

- 旧的 `@zcat/ui/shadcn/...` 深导入会在构建期失败，而不是静默加载整包；仓库内没有消费者使用它们。
- 现有根入口导入不需要改动；`packages/doc` 的 `import * as ZcatUi` 保持不变，tree-shaking 交给 bundler。
- 删除 polyfill 后，`Promise.withResolvers` 依赖浏览器原生实现。风险归属于**访客的浏览器**，不是部署环境：部署环境决定服务端 Node 版本与能否注入 polyfill，决定不了访客用什么浏览器。本 PR 因此有意把公开博客的浏览器基线抬到 Chrome 119+ / Safari 17.4+ / Firefox 121+，低于该基线的浏览器**不保证可用**——公开博客的访客第一次点开图片（`ZDialog`）或在 CMS 相册流程中走到 `Promise.withResolvers` 时会抛 `TypeError`。库不再提供 polyfill；消费方若要支持更低基线，需自行提供。需要 `lib` 包含 ES2024 的包是 `packages/ui` 与 `apps/frontend`。
- 构建多了一道真实的失败条件：exports 目标缺失、sideEffects 回流、库内自引用再次出现都会让 `pnpm --filter ui build` 非零退出。

## 不在本次范围内

- **`packages/ui/components.json` 的 shadcn CLI 别名。** 它仍写 `@zcat/ui/shadcn`、`@zcat/ui/shadcn/lib/utils`、`@zcat/ui/shadcn/ui`、`@zcat/ui/shadcn/lib`、`@zcat/ui/shadcn/hooks`。这些是 shadcn CLI 的**生成配置**，不是运行时导入路径：CLI 用它们决定新组件文件里写什么 import。因此现在用 CLI 装一个新组件，生成的正是 `@zcat/ui/shadcn/...` 形式的 import，会被新的包边界检查判失败。
- **本 PR 不改它。** 别名在这里的语义是「import 说明符」，不是「磁盘路径」；把它换成一个新造的仓库内相对路径会让 CLI 生成跨包解析不了的 import，属于发明一个可能让 CLI 失效的值。这里只记录问题与目标形态，改法留给上游在后续 PR 决定。
- **目标形态（后续）。** CLI 生成的组件 import 必须落在新的包边界内：要么 CLI 支持生成相对仓库内路径，要么 CLI 生成 `@zcat/ui` 根入口导入并交给 bundler 裁剪。验收口径是装完新组件后 `pnpm --filter ui build` 的包边界检查仍然通过。
- **本 PR 已先拆掉掩盖。** `packages/ui/vitest.config.ts` 不再 alias `@zcat/ui`，包内测试中 `@zcat/ui/...` 不可解析，`src` 出现自引用会先让测试失败；`packages/ui/vitest.setup.ts` 中以已删除子路径为键的 mock 已清空。