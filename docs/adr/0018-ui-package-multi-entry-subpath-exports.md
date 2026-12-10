---
status: accepted
supersedes: null
related: ['0015']
---

# 组件库多入口产物与子路径 exports —— 恢复扁平单入口产物的 tree-shaking 边界

## 背景

`@zcat/ui` 用 tsup 单入口构建，产出单一 `dist/index.js`（174.57 KB / 178,814 B，241 个导出）与 `dist/index.d.ts`。该文件把所有源码模块拍平进**同一个顶层作用域**，产物头部有 **37 个静态 import**（另有 24 个唯一动态 `import()` 说明符、38 处出现），外加一条裸副作用 import `import 'katex/dist/katex.min.css'`。

**阻断点是这 37 个静态 import，不是「顶层副作用表达式」。** 草稿阶段曾把 `cva(`（×11）、`forwardRef(`（×12）、`createContext(`（×6）、`memo(`（×3，产物里是裸 `memo(`，不是 `React.memo(`）这些顶层调用当成阻断点讲，那是把**下游受害者**误认成**根因**：真正的原因是所有导出共享同一个顶层作用域、产物里存在 37 条静态 import，bundler（Vite 8 / rolldown）对未加 `/*#__PURE__*/` 的顶层调用按「有副作用」保守保留，于是从任一被导入绑定出发的可达图上，只要能走到这些调用，其全部传递依赖就无法被裁剪。

**`sideEffects` 的边界也要写准。** `sideEffects` 只控制「整模块在无人引用时能否丢弃」，**不控制模块内部的语句级裁剪**。实测把 `sideEffects` 改成 `false` 只缩小 0.6%（−51,730 B），不是阻断点。`sideEffects: ["**/*.css"]` 仍然正确且必须保留（`import 'katex/dist/katex.min.css'` 是真实 CSS 副作用）。

**判据是「从被导入的那个绑定出发，可达图上有没有未加 `/*#__PURE__*/` 的顶层调用」，不是「这个文件是不是纯函数声明」。** 同一文件里不同导出绑定结局不同——`packages/ui/src/shadcn/ui/select.tsx` 的 `Select` 之所以 0 命中 `cva(`，靠的是语句级 DCE：`triggerVariants` 只被 `SelectTrigger` 引用，consumer 只导入 `Select` 时 `SelectTrigger` 连同 `triggerVariants` 一起被丢掉；consumer 若导入 `SelectTrigger`，那个 `cva(` 存活，整条传递依赖跟着留下。

基线实测（最小 consumer，只 `import { cn } from '@zcat/ui'`，详见 [issue #46 取证报告](../research/issue-46-tree-shaking-forensics.md)）：

| 口径         | 度量           | 数值                                                                           |
| ------------ | -------------- | ------------------------------------------------------------------------------ |
| 文件数口径   | JS 文件        | 380 个 / 9,496,374 B（issue #46 原始记录 9,473,117 B，差异来自依赖小版本漂移） |
| 文件数口径   | CSS            | 1,458,812 B                                                                    |
| 文件数口径   | 首屏入口 chunk | 3,073,650 B                                                                    |
| chunk 数口径 | 总产出         | 419 chunks / 9,153,479 B                                                       |
| chunk 数口径 | 首屏           | 4 chunks / 1,991,117 B                                                         |
| chunk 数口径 | 懒加载         | 415 chunks / 6.83 MiB                                                          |

两套口径差约 4%，**不可混写**，每处数字必须标明是文件数口径还是 chunk 数口径。产物里仍含 mermaid + cytoscape + @mermaid-js/parser + graphlib + 全部 diagram 子模块、react-markdown + remark-gfm + remark-math + rehype-katex + katex、react-syntax-highlighter + refractor 全语言包、sonner、vaul、qrcode.react、gsap、react-hook-form + zod。

ADR-0015 的决策「消费者从根入口导入并由 bundler 裁剪」因此被证伪——不是 `sideEffects` 的语义错了，而是单入口产物形态让 bundler 无从裁剪。

## 决策

- **产物改为按源文件多模块输出。** tsup 配置从「单入口 bundle」改为「每个源文件各自成模块」，使顶层作用域从「整包一个」变成「每文件一个」。判据随之从语句级 DCE 变成模块级 DCE：consumer 不导入某个模块，整个模块（含它自己的顶层调用与传递依赖）直接不进入可达图。**产物形态必须是真多模块，单文件形态无论加多少注解都不可接受。**
- **子路径 `exports` 在多模块产物落地后以「真承诺」形式加回。** 本次**不改 `exports`**（见「与 PR #51 的边界」）。ADR-0015 删除 `./shadcn/**` 子路径的理由是「`types` 指向不存在的文件、`default` 加载整包」；一旦产物变成真多模块，同一批子路径的 `types` 与 `import` 才能指向真实存在的产物文件，那时才以真承诺加回。**这是 issue #46 的后续实现，本次不加。**
- **根入口保留兼容导出。** `src/index.ts` 继续导出 design / shadcn / animation / icons / hooks / utils，不隐藏、不改名 shadcn 层组件。根入口在多模块产物下**同样可裁剪**——实测 consumer 只导入 `Button` 时产物为 165,974 B，与深导入 `Button` 的 165,834 B 基本一致，说明 barrel 不再是阻断点。根入口是兼容面，子路径是可选优化面。
- **`sideEffects` 语义边界写清并保留现状。** 声明 `sideEffects: ["**/*.css"]` 是正确且必须保留的，但它不能替代多模块产物；`sideEffects: false` 不是阻断点（只省 0.6%）。
- **CSS 副作用随模块走。** `import 'katex/dist/katex.min.css'` 留在 `z-markdown` 模块内，consumer 不导入 `z-markdown` 就不加载 katex CSS。实测：只导入 `cn` 的 consumer，CSS 总量从 1,458,812 B 降到 **0 B**；导入 `ZMarkdown` 的 consumer 仍是 1,458,812 B——katex CSS 没有丢失，也没有重复。
- **以语义断言而非绝对字节数作回归断言。** 见「回归断言」一节。

## 理由

**为什么必须是多模块，而不是给顶层调用补 `/*#__PURE__*/`。** 给全部 32 个顶层调用补 `/*#__PURE__*/` 注解后，只导入 `cn` 的 consumer 只省 **−1,599 B / 0.017%**（复核口径 −1,835 B / 0.02%，同一量级），mermaid / katex / react-syntax-highlighter **全部仍在**，CSS 仍是不降。原因有二：其一，`/*#__PURE__*/` 只能让 bundler 在**该调用的结果未被使用**时丢弃它，而单入口产物里所有导出共享同一个顶层作用域，从被导入绑定出发的可达图上依然能走到 `ZMarkdown = memo(...)` 与 `var triggerVariants = cva(...)`；其二，`import 'katex/dist/katex.min.css'` 是真实 CSS 副作用，任何注解都不能消除它。注解只解决「纯函数调用被误判」，不解决「单模块内所有导出共享同一个顶层作用域」的根本形态问题。**因此补 PURE 注解不是候选方案。**

**为什么深子路径是可选项，不是必选项。** 实测多模块产物下根入口已经可裁剪（只导入 `Button` 165,974 B ≈ 深导入 165,834 B），所以子路径**不是修 tree-shaking 的必要条件**。加回子路径的理由独立于体积：它是 shadcn CLI 生成 import 的合法目标形式，也给了消费者一个「明确知道自己在要什么」的写法，避免根 barrel 将来再长出新副作用。

**为什么根入口保留。** 仓库内 `@zcat/ui` 引用全部是根入口形式（`git grep -h -o -E "from '@zcat/ui[^']*'" -- apps packages` 的唯一结果是 `from '@zcat/ui'`，共 124 处，其中 72 处为 `.ts/.tsx/.mjs` 源码消费、52 处为 `packages/doc` 文档站的 `.md` 示例），包括 `packages/doc` 的 `import * as ZcatUi`。保留根入口意味着这些消费点一行都不用改。

**为什么 CSS 副作用必须留在模块内。** 把 `import 'katex/dist/katex.min.css'` 提到根入口或集中到某个 CSS 聚合文件，会让「不用 markdown 的页面」也加载 katex CSS（实测 1,458,812 B，其中绝大部分是 katex 的 base64 内嵌字体）。多模块形态天然给出正确语义：CSS 与需要它的模块同生共死。

## 与 PR #51 的边界（shadcn CLI 别名）

草稿阶段曾写「shadcn 子路径的 `exports` 目标必须指向 `./src/**` + 补 tsconfig `paths`」，这条路**已被实测否掉**。PR #51（`https://github.com/Zcating/zcat-blog-cms/pull/51`，head `312f38b1`，闸门全绿）实际落地的是另一条路：

- 在 `packages/ui/package.json` 增加 **`imports`** 映射：`#components` → `./src/shadcn`、`#ui` → `./src/shadcn/ui`、`#lib` → `./src/shadcn/lib`、`#hooks` → `./src/shadcn/hooks`、`#utils` → `./src/shadcn/lib/utils`。
- `packages/ui/components.json` 的五条 alias 改成 `#components` / `#utils` / `#ui` / `#lib` / `#hooks`。
- **`exports` 仍然只有 `.` 与 `./index.css`，没动。**

机制（shadcn CLI 4.24.1 实测）：`#` **精确**（不含 `*`）alias 会让 CLI 的 `toPackageImport` 返回 null → 回退 `toRelativeImport` → **生成同包相对 import**（实测产出 `./button`、`../hooks/use-mobile`）；`#` 通配或 tsconfig `paths` 形态才生成 alias 形式 import。CLI 解析别名靠 `package.json#imports` → workspace `exports` → tsconfig `paths` 三级解析。

由此：

- **ADR-0018 与 PR #51 不冲突。** PR #51 解决的是「shadcn CLI 生成的 import 能落进包边界内」，本 ADR 解决的是「单入口产物让 tree-shaking 失效」，两者互不覆盖。本 ADR **不改 `exports`**。
- **子路径 `exports` 不是 tree-shaking 的必要条件。** 它只有在**多模块产物落地后**才可能以「真承诺」形式加回（产物里真有对应文件），那时 ADR-0015 删除它们时的原始理由（「`types` 指向不存在的文件」）不再成立——但那是 issue #46 的后续实现，本次不加。
- **PR #51 刻意没有把 `./shadcn/*` 加回 `exports`**，因为那会与 ADR-0015 的 tree-shaking 决策冲突，也与「别名不是运行时导入路径」的事实冲突。ADR 应写明这个边界：`components.json` 的 `#` alias 只服务于 CLI 生成，不是包对外承诺的运行时子路径。

## ADR-0015 的处置

**部分修订，不 supersede。** ADR-0015 六条决策（保留 shadcn 公共导出面 / 库内自引用改相对导入 / 删除 polyfill / `sideEffects` 只保留 CSS / 测试不再用 alias 掩盖包自引用 / 构建后检查包边界）**全部继续有效**；被修订的只有「`exports` 只保留根入口与 CSS」这一条，且修订是**条件式**的——多模块产物落地后才以真承诺加回。ADR-0015 另一条理由（「当前没有消费者使用这些子路径，为不存在的用法维持一套多入口产物只会扩大漂移面」）**仍然成立**：深子路径是可选优化面，不是必选项；本 ADR 只是让它将来成为**可用**的选项，而不是强迫消费者迁移过去。

## 后果

- `packages/ui` 产物从 3 个文件变成约 187 个（每源文件一个 JS + 对应 `.d.ts`）。发布体积变大，但**消费体积变小**——这是本决策要换的东西。
- 构建链要换：`tsup` 的 `dts: true` 在多入口下实测 **OOM**（`ERR_WORKER_OUT_OF_MEMORY`），改用 `tsc --emitDeclarationOnly` 出 `.d.ts` 可行（154 个 `.d.ts`），但 `tsconfig.build.json` 的 `exclude` 漏了 `src/design/z-form/form-control-contract.test-utils.tsx`（文件名是 `.test-utils.tsx`，不匹配 `**/*.test.tsx`），导致 `tsc` 报 6 个 `toHaveAttribute` / `toHaveTextContent` 类型错误——**这是既有排除规则的漏洞，多入口形态把它暴露出来，必须补 exclude**。
- `packages/ui/scripts/check-package-boundary.ts` 必须扩展：`exports` 允许清单要加新子路径；「目标存在」检查要支持 `*` 通配（否则 `./dist/shadcn/ui/*.d.ts` 这种字面量永远 `existsSync === false`）。实测在扩展前，proto-B 的 `exports` 会让该检查报 15 条错误并使 `pnpm --filter ui build` 非零退出。
- `packages/ui/e2e` **不受影响**：`packages/ui/e2e/test-app.tsx` 与 `e2e/vite.config.ts` 走 `../src/**` 相对导入与 `@zcat/ui → ../src` 的 alias，不经过 `dist`。但 `apps/blog` 与 `apps/frontend` 的 `test:e2e` 脚本会先跑 `pnpm --filter @zcat/ui run build`，因此**构建链的改动会传导到这两个 app 的 e2e**。
- `apps/blog` 与 `apps/frontend` 的 `@zcat/ui` 导入**一行都不用改**。实测两者的构建产物总量变化很小（blog 5,837,937 → 5,835,421 B；frontend 8,067,008 → 8,013,017 B），因为这两个应用**真的用了** `ZMarkdown`（`apps/blog/app/features/posts/components/post-content-view.tsx` 等），mermaid / katex 在它们身上是合法依赖。体积收益主要落在**不使用 markdown 的页面/路由**与**第三方消费方**上——这正是本 ADR 的目标面，但收益不应被夸大成「全站减 9 MB」。

## 回归断言

体积回归不能钉绝对字节数（依赖升级会漂移）。采用**语义断言为主 + 带余量的体积上限为辅**：

- **主断言（语义，稳定）**：构建一个最小 consumer（只 `import { cn } from '@zcat/ui'`）并打包，断言产物中**不含** `mermaid`、`cytoscape`、`katex`、`react-syntax-highlighter`、`rehype-katex`、`remark-gfm`、`remark-math` 的标识；断言 CSS 产物为 0 字节（`cn` 不需要任何 CSS）。
- **辅断言（体积，带余量）**：同一 consumer 的 JS 总量上限设为 **1 MiB**（实测 88,983 B，余量约 11 倍）。这个上限远低于基线的 ~9.5 MB，能抓住回归；又远高于实测值，不会因依赖小版本升级而抖动。
- **落点**：新增 `packages/ui/scripts/check-tree-shaking.ts`，在 `packages/ui/scripts/build.ts` 里于 tsup 之后调用（与现有 `check-package-boundary.ts` 同一位置、同一种失败语义）；同时新增 `packages/ui/scripts/check-tree-shaking.test.ts`，用**合成的失败夹具**证明断言真的会红（与 `check-package-boundary.test.ts` 现有做法一致，防止退化成永远通过的绿）。`pnpm --filter ui test` 的 vitest `include` 已经在 `dev` 上覆盖 `scripts/**/*.{test,spec}.ts`（`packages/ui/vitest.config.ts`），无需改测试入口。**本次只写进 ADR，不实现。**

## 不在本次范围

- consumer 侧按路由拆 UI chunk（issue #46 候选 4）。它只缩小首屏 chunk，不改包内阻断，属于第二层优化，应在本 ADR 落地后单独评估。
- `packages/doc` 的文档站。它用 `import * as ZcatUi` 的根入口形式消费，根入口保留即无需改动。
- `shadcn` 层组件的目录布局调整（`packages/ui/src/shadcn/**` 现有 34 个文件按 shadcn 目录布局维护）。本 ADR 不动目录布局。
- **多入口构建本身**（多模块产物、`exports` 真承诺子路径、包边界检查扩展、`check-tree-shaking.ts`）。这些是 issue #46 的后续实现，本次只落 ADR，不实现。issue #46 保持 open。

## 附录：复测命令与数字

本轮用草稿留下的原型配置与探针自行复测了关键数字，命令与结果如下（本机 `npx pnpm` 会被根 `.npmrc` 的 `engine-strict=true` 挡，构建直接调用各包 `node_modules\.bin` 下的可执行文件）。

构建基线 `packages/ui`：

```sh
cd packages/ui
node_modules/.bin/tsup.cmd --config tsup.config.ts
```

产物（tsup 输出）：`dist/index.css` 129.08 KB、`dist/index.js` **174.57 KB**、`dist/index.d.ts` 47.18 KB。文件字节数与导出数：

```
dist/index.js  = 178,814 B（tsup 显示 174.57 KB）
dist/index.css = 132,180 B
dist/index.d.ts = 49,107 B
导出数（index.d.ts 末尾 export { ... } 块内名称数）= 241
```

统计 `dist/index.js` 的 import（`apps/blog/tshake-test/count-imports.mjs`）：

```
STATIC import（行锚定、仅顶层）：38 条 = 37 条带绑定 + 1 条裸副作用 import（katex/dist/katex.min.css）
DYNAMIC import()：38 处 occurrence，24 个唯一说明符（mermaid + 22 个 prism 语言 + prism-async-light + styles/prism/vs）
```

最小 consumer（只 `import { cn }`）打包与测量：

```sh
cd apps/blog
$env:PROBE_ENTRY="main.mjs"; $env:PROBE_OUT="tshake-test/dist-cn"
..\..\node_modules\.bin\vite.cmd build --config tshake-test\vite.config.mjs
node tshake-test\measure.mjs tshake-test\dist-cn
```

基线结果：

```
JS files: 380  JS total: 9496374
CSS files: 1  CSS total: 1458812
entry chunk: bundle.js = 3073650
mermaid/katex/react-syntax-highlighter/rehype-katex/remark-gfm: 全部仍在（js=true）
```

原型 C（补 `/*#__PURE__*/` 注解，32 处）：

```sh
cd packages/ui
..\..\node_modules\.bin\tsx.cmd scripts\annotate-pure.ts dist   # 输出 "total annotated call sites: 32"
cd ..\..\apps\blog
$env:PROBE_ENTRY="main.mjs"; $env:PROBE_OUT="tshake-test/dist-cn-pure"
..\..\node_modules\.bin\vite.cmd build --config tshake-test\vite.config.mjs
node tshake-test\measure.mjs tshake-test\dist-cn-pure
```

结果：

```
JS files: 380  JS total: 9494775   （基线 9496374，仅省 1599 B / 0.017%）
CSS files: 1  CSS total: 1458812   （不降）
entry chunk: bundle.js = 3072051
mermaid/katex/react-syntax-highlighter: 全部仍在
```

> 数字随依赖小版本漂移（mermaid 11.12.2 → 11.15.0、katex 0.16.23 → 0.16.47 等）。issue #46 原始记录的最小 consumer 为 380 文件 / 9,473,117 B / 入口 3,071,975 B，与本轮实测（9,496,374 B / 3,073,650 B）差约 23 KB；PURE 注解的收益在两种依赖状态下分别在 1,599 B / 1,835 B 量级，结论（< 0.02%、heavy deps 仍在、CSS 不降）不变。chunk 数口径（419 chunks / 9,153,479 B，首屏 4 chunks / 1,991,117 B，懒加载 6.83 MiB / 415 chunks）来自真实应用构建按 chunk 图计数的复核，与文件数口径差约 4%，不可混写。

## 实现落地记录（2026-12-10）

本节只记录 issue #46 的实现结果，不改写上文任何决策与实测数字。

- **产物形态**：`packages/ui/tsup.config.ts` 改为 `bundle: false` + 每个源文件一个 entry（`src/**/*.ts`、`src/**/*.tsx`、`src/**/*.css`，排除 `*.test.*`、`*.test-utils.*`、`*.spec.*`），`splitting` 与 `treeshake` 关闭。`dist` 从 3 个文件变成 461 个：153 个 `.js`（206,663 B）、153 个 `.d.ts`（70,127 B）与对应 153 个 `.d.ts.map`（73,499 B）、1 个 `index.css`（132,201 B），外加 `tsconfig.tsbuildinfo`。源目录 186 个 `.ts/.tsx` 里有 33 个测试文件，不进产物。
- **类型声明**：`dts: true` 的多入口 OOM 按上文所述存在，构建链改为 `tsc -p tsconfig.build.json --emitDeclarationOnly --declaration --outDir dist`。`tsconfig.build.json` 的 exclude 补上 `**/*.test-utils.ts` 与 `**/*.test-utils.tsx`，那 6 个 `toHaveAttribute` / `toHaveTextContent` 错误随之消失。
- **子路径 exports**：`.` 与 `./index.css` 原样保留，新增 `./design/*`、`./shadcn/ui/*`、`./shadcn/lib/utils`、`./shadcn/lib/*`、`./shadcn/hooks/*`、`./utils`，`types` 与 `import` 全部指向 `dist` 中真实存在的文件。`package.json#imports` 的 `#` alias 未动。
- **包边界检查**：`scripts/check-package-boundary.ts` 的允许清单同步扩展；「目标存在」检查改为按 `*` 展开，带通配的 target 至少命中一个真实文件。真实产物上该检查通过（`RC=0`）。
- **回归断言**：新增 `scripts/check-tree-shaking.ts`，在 `scripts/build.ts` 中于 tsc 之后、与包边界检查同一位置执行，失败语义一致。最小 consumer（只 `import { cn } from '@zcat/ui'`）实测 **1 个 JS 文件 / 88,949 B、CSS 0 文件 / 0 B、7 个 heavy 标识全部缺席**；断言为「不含 mermaid / cytoscape / katex / react-syntax-highlighter / rehype-katex / remark-gfm / remark-math + CSS 0 B + JS ≤ 1 MiB」。`scripts/check-tree-shaking.test.ts` 用合成夹具锁住四条失败路径。
- **断言会红的实证**：同一套检查对 `import { ZMarkdown } from '@zcat/ui'` 的 consumer 实测 `js 380 file(s) / 7,807,802 B, css 1 file(s) / 1,458,812 B, forbidden 7` → `RC=1`；单入口基线产物下只导入 `cn` 同样是 380 文件 / 9,469,571 B、CSS 1,458,812 B、7 个标识全中。
- **最小 consumer 前后对比（文件数口径，同一依赖状态自测）**：改前 380 文件 / 9,469,571 B / CSS 1,458,812 B / heavy 全在；改后 1 文件 / 88,949 B / CSS 0 B / heavy 全无。
- **真实应用（文件数口径，`apps/*/.output/public`）**：blog 493 文件 / 5,813,392 B（改前 459 / 5,837,937 B）、frontend 557 文件 / 7,988,350 B（改前 546 / 8,067,008 B）。mermaid / katex 仍在，因为两者真的用了 `ZMarkdown`，与上文「收益不应被夸大成全站减 9 MB」一致。
- **消费侧零改动**：`apps/**` 与 `packages/doc` 的 `@zcat/ui` 导入一行未改；`apps/blog`、`apps/frontend` 的 build / typecheck / test / test:e2e 与 `packages/ui` 的 test / typecheck / lint / test:e2e 均已实测（`packages/ui` e2e 仍是既有的 `z-collapsible`、`z-tree` 两个失败，与本次改动无关）。