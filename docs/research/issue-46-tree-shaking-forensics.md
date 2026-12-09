# issue #46 取证报告 —— tree-shaking 阻断点的量化与方案定型

这是 ADR-0018 的证据材料：量化扁平单入口产物里 tree-shaking 失效的阻断点，对比三种原型方案（多模块产物 / 多模块 + 子路径 exports / 顶层调用补 `/*#__PURE__*/`）的消费产物体积，并给出 shadcn CLI 别名与包边界检查的实测结论。

- 仓库：`Zcating/zcat-blog-cms`
- 依赖：`npx pnpm@12`（本机 pnpm 10.27.0 会因 `engine-strict` 失败）

## 0. 结论速览

| 结论                                                                                                                                                               | 类型                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------- |
| 基线复现成功：最小 consumer 380 JS 文件 / 9,496,373 B / CSS 1,458,812 B / 入口 3,073,650 B                                                                         | **实测**                              |
| 阻断点是**产物形态**（单入口单文件）而非 `sideEffects`；判据是「从被导入绑定出发的可达图上有没有未注解顶层调用」                                                   | **实测 + 推断（机制沿用 issue #46）** |
| 原型 A（tsup 多模块输出，`bundle:false` + 每源文件一个 entry）：最小 consumer 9,496,373 → **88,983 B**（−99.06%），mermaid/katex **消失**，CSS **1,458,812 → 0 B** | **实测**                              |
| 原型 A 下根入口依然可裁剪（只导入 `Button`：165,974 B ≈ 深导入 165,834 B）                                                                                         | **实测**                              |
| 原型 B（在 A 上加真实子路径 `exports`）：深导入 `cn` 88,991 B、深导入 `Button` 165,834 B，均无 mermaid/katex                                                       | **实测**                              |
| 原型 C（顶层调用补 `/*#__PURE__*/`，32 处）：9,496,373 → 9,494,774 B（**−1,599 B / 0.017%**），mermaid/katex/react-syntax-highlighter **全部仍在**，CSS 不变       | **实测**                              |
| 原型 A/B 在真实应用里收益很小（blog 5,837,937 → 5,835,421 B），因为 blog/frontend **真的用了** `ZMarkdown`                                                         | **实测**                              |
| shadcn CLI 4.24.1 解析 `components` 别名靠 **tsconfig `paths` / package.json `imports`，不靠包的 `exports`**                                                       | **实测**                              |
| shadcn CLI 会把 `ui` 别名解析出的目录当写入目录 → `exports` 若指向 `./dist/**`，CLI 会把新组件写进构建产物目录                                                     | **实测**                              |
| ADR-0015 建议**部分修订**（只改「`exports` 只保留根入口与 CSS」一条），其余六条决策继续有效                                                                        | **建议（推断）**                      |

---

## 1. 现状基线（真实应用，不只是探针）

### 1.1 `packages/ui` 构建产物

命令：

```sh
cd packages/ui
node_modules/.bin/tsup.cmd --config tsup.config.ts
```

原始输出（尾部）：

```
[34mCLI[39m Building entry: src/index.ts
[34mCLI[39m Using tsconfig: tsconfig.build.json
[34mCLI[39m tsup v8.5.1
[34mCLI[39m Target: es2020
[34mESM[39m Build start
[32mESM[39m [1mdist\index.css [22m[32m129.08 KB[39m
[32mESM[39m [1mdist\index.js  [22m[32m174.57 KB[39m
[32mESM[39m 鈿★笍 Build success in 714ms
[32mDTS[39m Build success in 9322ms
[32mDTS[39m [1mdist\index.d.ts [22m[32m47.18 KB[39m
```

产物清单：

```
index.css                132180
index.d.ts                49107
index.js                 178814
```

顶层调用计数（`packages/ui/scripts/../tshake-test/measure-ui-dist.mjs`）：

```
--- top-level call counts in dist JS ---
forwardRef(: 12
cva(: 11
createContext(: 6
memo(: 3
React.memo(: 0
PURE annotation: 0
katex css import: 2
--- per-file top-level call counts (files with >=1) ---
  index.js: forwardRef=12 cva=11 createContext=6 memo=3 PURE=0
```

> 拼写更正（沿用 issue #46 的复核）：产物里写的是**裸 `memo(`**（tsup 把 `React.memo` 打成 `memo`），不是 `React.memo(`。
> `forwardRef` 在产物里有两种形态：`forwardRef(` 3 处（来自 `import { forwardRef } from 'react'`）与 `React18__default.forwardRef(` 9 处，合计 12。
> `createContext` 6 处全部是 `React18.createContext(` / `React18__default.createContext(`。
> `memo` 3 处全部是 `React18__default.memo(`。

### 1.2 真实应用构建产物

命令：

```sh
cd apps/blog  && ../../node_modules/.bin/vite.cmd build --mode production --sourcemap
cd apps/frontend && ../../node_modules/.bin/vite.cmd build --sourcemap
```

原始输出：

```
blog     -> JS files: 459  JS total: 5,858,374   (带 sourcemap)
           CSS files: 2   CSS total: 158,899
           不带 sourcemap 时: JS files: 459  JS total: 5,837,937 / CSS 146,484
frontend -> JS files: 546  JS total: 8,067,008
           CSS files: 3   CSS total: 205,039
```

### 1.3 `@zcat/ui` 在真实产物里的归因（按 sourcemap 逐行归到 npm 包）

工具：`apps/blog/tshake-test/attribute.mjs`（自写 sourcemap VLQ 解码器，见 §6 工具说明）。

`apps/blog`：

```
--- target packages detail ---
@zcat/ui: 65,076 B
          65,076  dist-DtTKnSia.js
mermaid: 1,233,211 B
         190,307  chunk-CSCIHK7Q-DB-a96gw.js
         113,221  sequenceDiagram-3UESZ5HK-BfWQE1fV.js
          97,902  chunk-3OPIFGDE-CY8WsTGp.js
          68,907  mermaid.core-DTLWclwH.js
          68,748  c4Diagram-3UESZ5HK-DYrMyefL.js
          67,960  blockDiagram-GPEHLZMM-B9CcBiN0.js
          56,919  flowDiagram-3UESZ5HK-BIGjqqRv.js
          45,514  chunk-727SXJPM-CBFj3xu_.js
cytoscape: 422,503 B
         422,503  cytoscape.esm-Bs36z6t1.js
katex: 243,057 B
         243,057  katex-Ckesh9eE.js
react-markdown: 2,747 B
           2,747  dist-DtTKnSia.js
react-syntax-highlighter: 64,139 B
          60,101  prism-async-light-DVocMkoc.js
rehype-katex: 1,082 B
           1,082  rehype-katex-CWFmGOER.js
remark-gfm: 239 B
           239  remark-gfm-BORgpSU0.js
refractor: 576,196 B   (react-syntax-highlighter 的全语言包)
sonner: 32,556 B / vaul: 27,091 B / gsap: 70,029 B
qrcode.react: 16,135 B / react-hook-form: 29,580 B / zod: 83,300 B
```

`apps/frontend`：

```
@zcat/ui: 70,764 B (dist-CI7gQDNe.js)
mermaid: 1,233,126 B / @mermaid-js/parser: 598,658 B / refractor: 576,188 B
cytoscape: 422,495 B / katex: 243,057 B / react-syntax-highlighter: 64,139 B
sonner: 32,568 B / vaul: 27,108 B / gsap: 70,031 B / qrcode.react: 16,135 B
react-hook-form: 29,593 B / zod: 85,686 B
```

**归因结论（实测）**：mermaid 全家桶（mermaid 1.23 MB + @mermaid-js/parser 0.60 MB + cytoscape 0.42 MB + layout-base/cose-base/dagre 等 ~0.26 MB + 全部 diagram 子模块）合计约 **2.55 MB**；katex 243 KB；react-syntax-highlighter + refractor 全语言包约 **640 KB**；这三组全部只被 `packages/ui` 引用：

```
$ git grep -n -E "from '(mermaid|katex|react-markdown|react-syntax-highlighter|rehype-katex|remark-gfm|remark-math|cytoscape)'" -- apps packages
packages/ui/src/design/z-markdown/z-markdown.tsx:2:import ReactMarkdown, { type Components } from 'react-markdown';
packages/ui/src/design/z-markdown/z-markdown.tsx:3:import rehypeKatex from 'rehype-katex';
packages/ui/src/design/z-markdown/z-markdown.tsx:4:import remarkGfm from 'remark-gfm';
packages/ui/src/design/z-markdown/z-markdown.tsx:5:import remarkMath from 'remark-math';
packages/ui/src/design/z-markdown/z-mermaid.tsx:10:import type { Mermaid } from 'mermaid';
packages/ui/src/design/z-markdown/z-syntax-highlighter.tsx:6:} from 'react-syntax-highlighter';
```

> **重要限定**：blog/frontend **真的用了** `ZMarkdown`（`apps/blog/app/features/posts/components/post-content-view.tsx:1` `import { ZMarkdown, ZView } from '@zcat/ui'`），所以它们身上带 mermaid/katex 是**合法依赖**，不是浪费。体积收益落在不使用 markdown 的页面/路由与第三方消费方上。

---

## 2. 测量工具

放在 `apps/blog/tshake-test/`（`apps/blog` 是消费 `@zcat/ui` 的包，所以探针放在这里才能解析到 workspace 链接）：

| 文件                              | 作用                                                                                   |
| --------------------------------- | -------------------------------------------------------------------------------------- |
| `vite.config.mjs`                 | lib 模式最小 consumer 构建，`PROBE_ENTRY` / `PROBE_OUT` 两个环境变量切换入口与输出目录 |
| `main.mjs`                        | 只 `import { cn } from '@zcat/ui'`                                                     |
| `main-root-button.mjs`            | 只 `import { Button } from '@zcat/ui'`                                                 |
| `main-with-markdown.mjs`          | `import { cn, ZMarkdown } from '@zcat/ui'`                                             |
| `main-deep-cn.mjs`                | `import { cn } from '@zcat/ui/shadcn/lib/utils'`                                       |
| `main-deep-button.mjs`            | `import { Button } from '@zcat/ui/shadcn/ui/button'`                                   |
| `measure.mjs`                     | 文件数 / JS 总量 / CSS 总量 / 入口 chunk + 依赖存在性探针                              |
| `measure-ui-dist.mjs`             | `packages/ui/dist` 的文件数 / 分项体积 / 顶层调用计数                                  |
| `attribute.mjs` + `sourcemap.mjs` | sourcemap VLQ 解码 + 逐行归因到 npm 包                                                 |

> 探针入口文件用 `.mjs` 而不是 `.ts`：`apps/blog/tsconfig.json` 的 `include` 是 `["**/*"]`，`.ts` 探针会被 `pnpm --filter blog typecheck` 扫到（实测报 `TS2307: Cannot find module '@zcat/ui/shadcn/ui/button'`，因为基线 `exports` 没有这些子路径）。改 `.mjs` 后 `apps/blog` typecheck 恢复 RC 0。

---

## 3. 原型 A —— 多模块产物（`preserveModules` 的 tsup 等价物）

### 3.1 工具事实：tsup/esbuild 没有 `preserveModules`

先试 issue #46 写的 `preserveModules: true`：

```
packages/ui/tsup.prototype-a.config.ts:
  esbuildOptions(options) { options.preserveModules = true; options.outbase = 'src'; }
```

原始输出：

```
X [ERROR] Invalid option in build() call: "preserveModules"
    .../esbuild/lib/main.js:259:12
      throw new Error(`Invalid option ${where}: ${quote(key)}`);
```

`preserveModules` 是 **Rollup** 的选项；tsup 8.5.1 底层是 esbuild 0.27.2，没有这个选项。

tsup 的等价物是 **`bundle: false` + 每个源文件一个 entry**（esbuild 的 transpile-only 模式，一个源文件一个产物，模块图 1:1 保留）：

```
packages/ui/tsup.prototype-a.config.ts:
  entry: ['src/**/*.ts', 'src/**/*.tsx', 'src/index.css'],
  bundle: false, splitting: false, treeshake: false, dts: false
```

### 3.2 构建产物

```
$ node_modules/.bin/tsup.cmd --config tsup.prototype-a.config.ts
[32mESM[39m [1mdist\animation\fold.animation.js [22m[32m1.02 KB[39m
[32mESM[39m [1mdist\design\index.js [22m[32m823.00 B[39m
[32mESM[39m [1mdist\shadcn\ui\button.js [22m[32m1.44 KB[39m
...
[32mESM[39m 鈿★笍 Build success in 290ms

dist files: 187     (186 个 JS + 1 个 CSS)
dist/index.css: 132160
```

vs 基线 `dist files: 3`（`index.js` / `index.css` / `index.d.ts`）。

**原型 A 的第一个坑（实测）**：只把 `entry` 换成多文件而**不**把 `src/index.css` 也列为 entry 时，`dist` 里**没有任何 CSS**，`dist/index.js` 却仍然写着 `import "./index.css";` → consumer 构建直接失败：

```
[31m[UNRESOLVED_IMPORT] [0mCould not resolve './index.css' in ../../packages/ui/dist/index.js
```

把 `src/index.css` 也列为 entry 后，`dist/index.css`（132,160 B）正常产出。

**原型 A 的第二个坑（实测）**：`dts: true` 在多入口下 **OOM**：

```
Error [ERR_WORKER_OUT_OF_MEMORY]: Worker terminated due to reaching memory limit: JS heap out of memory
    at [kOnExit] (node:internal/worker:403:26)
```

改用 `tsc --emitDeclarationOnly` 可行（产出 154 个 `.d.ts`），但报 6 个类型错误：

```
$ node_modules/.bin/tsc.cmd -p tsconfig.build.json --emitDeclarationOnly --declaration --outDir dist
src/design/z-form/form-control-contract.test-utils.tsx(163,26): error TS2339: Property 'toHaveAttribute' does not exist on type 'Assertion<HTMLElement>'.
src/design/z-form/form-control-contract.test-utils.tsx(170,48): error TS2339: Property 'toHaveAttribute' does not exist on type 'Assertion<HTMLElement>'.
src/design/z-form/form-control-contract.test-utils.tsx(269,54): error TS2339: Property 'toHaveTextContent' does not exist on type 'Assertion<HTMLElement>'.
src/design/z-form/form-control-contract.test-utils.tsx(284,48): error TS2339: Property 'toHaveAttribute' does not exist on type 'Assertion<HTMLElement>'.
src/design/z-form/form-control-contract.test-utils.tsx(292,56): error TS2339: Property 'toHaveTextContent' does not exist on type 'Assertion<HTMLElement>'.
src/design/z-form/form-control-contract.test-utils.tsx(299,58): error TS2339: Property 'toHaveTextContent' does not exist on type 'Assertion<HTMLElement>'.
```

**成因（实测）**：`tsconfig.build.json` 的 `exclude` 是 `["**/*.test.ts", "**/*.test.tsx", ...]`，而文件名是 `form-control-contract.test-utils.tsx` —— 不匹配 `**/*.test.tsx`（它是 `.test-utils.tsx`）。这是**既有排除规则的漏洞**，基线用 tsup 的 dts 管线所以没暴露；多入口形态把它暴露出来。

### 3.3 consumer 产物对比

命令：

```sh
cd apps/blog
PROBE_ENTRY=main.mjs PROBE_OUT=dist-cn ../../node_modules/.bin/vite.cmd build --config tshake-test/vite.config.mjs
node tshake-test/measure.mjs tshake-test/dist-cn
```

原始输出：

```
=== BASELINE main.mjs ===
distDir: tshake-test/dist-cn
JS files: 380  JS total: 9496374
CSS files: 1  CSS total: 1458812
entry chunk: bundle.js = 3073650
--- presence probes (content match across all JS) ---
mermaid: js=true css=false
cytoscape: js=true css=false
katex: js=true css=true
react-markdown: js=true css=false
react-syntax-highlighter: js=true css=false
rehype-katex: js=true css=false
remark-gfm: js=true css=false
sonner: js=true css=false
vaul: js=true css=false
gsap: js=true css=true
qrcode: js=true css=false

=== PROTOA main.mjs ===
distDir: tshake-test/dist-cn
JS files: 1  JS total: 88983
CSS files: 0  CSS total: 0
entry chunk: bundle.js = 88983
--- presence probes (content match across all JS) ---
mermaid: js=false css=false
cytoscape: js=false css=false
katex: js=false css=false
react-markdown: js=false css=false
react-syntax-highlighter: js=false css=false
rehype-katex: js=false css=false
remark-gfm: js=false css=false
sonner: js=false css=false
vaul: js=false css=false
gsap: js=false css=false
qrcode: js=false css=false
```

产物内容（只剩 4 个模块）：

```
//#region ../../node_modules/.pnpm/clsx@2.1.1/node_modules/clsx/dist/clsx.mjs
//#region ../../node_modules/.pnpm/tailwind-merge@3.6.0/node_modules/tailwind-merge/dist/bundle-mjs.mjs
//#region ../../packages/ui/dist/shadcn/lib/utils.js
//#region tshake-test/main.mjs
```

**CSS 的关键实测（这是原型 A 最重要的副产品）**：

| consumer                   | 基线 CSS    | 原型 A CSS                  |
| -------------------------- | ----------- | --------------------------- |
| 只 `import { cn }`         | 1,458,812 B | **0 B**                     |
| `import { cn, ZMarkdown }` | 1,458,812 B | 1,458,812 B（`katex` 仍在） |
| 只 `import { Button }`     | 1,458,812 B | **0 B**                     |

原因（实测）：`import 'katex/dist/katex.min.css'` 在基线里被 esbuild 提升进单文件 `dist/index.js` 的顶层 → 不导入 markdown 也会带上 katex CSS（1.46 MB 里绝大部分是 katex 的 base64 内嵌字体）；多模块形态下它留在 `dist/design/z-markdown/z-markdown.js` 内，与模块同生共死。

### 3.4 根入口在原型 A 下仍然可裁剪（实测）

```
=== PROTOA main-root-button.mjs ===
distDir: tshake-test/dist-btn
JS files: 1  JS total: 165974
CSS files: 0  CSS total: 0
entry chunk: bundle.js = 165974
mermaid: js=false  katex: js=false  sonner: js=false  vaul: js=false
```

根入口 165,974 B vs 深导入 165,834 B → **barrel 不再是阻断点**。这直接推翻了「必须让消费者改用子路径才能受益」的前提。

### 3.5 真实应用（原型 A）

```
blog     protoA -> JS files: 493  JS total: 5,835,421   CSS files: 2  CSS total: 157,475
frontend protoA -> JS files: 557  JS total: 8,013,017   CSS files: 3  CSS total: 205,039
```

归因（blog，原型 A）：

```
@zcat/ui: 187,900 B   (分散到多个 chunk: id-card-generator 136,488 / z-markdown 9,636 / index 5,862 / z-select 4,197 / ...)
mermaid: 1,233,211 B   cytoscape: 422,503 B   katex: 243,057 B
sonner: 32,431 B   vaul: 0   qrcode.react: 16,096 B   react-hook-form: 29,285 B
```

**实测结论**：真实应用总量只降 2,516 B（blog）/ 53,991 B（frontend），因为 blog/frontend 真的用了 `ZMarkdown`。原型 A 的收益集中在**不用 markdown 的页面/路由**与**第三方消费方**。

### 3.6 校验（原型 A）

```
$ node_modules/.bin/tsc.cmd -p tsconfig.json --noEmit
TYPECHECK_RC=0

$ node_modules/.bin/vitest.cmd run
 Test Files  33 passed (33)
      Tests  254 passed (254)
   Duration  25.15s
TEST_RC=0
```

e2e（`packages/ui` 的 Playwright，**基线与原型 A 表现一致**）：

```
$ node_modules/.bin/playwright.cmd test --config playwright.config.ts --reporter=line
Running 32 tests using 6 workers
  2 failed
  30 passed (1.3m)
Error: locator.click: Test timeout of 60000ms exceeded.  (z-collapsible, z-tree)
```

重跑同样 2 个 spec 仍失败（`2 failed / 3 passed`）→ **是既有失败，与原型无关**（`packages/ui/e2e/test-app.tsx` 与 `e2e/vite.config.ts` 走 `../src/**` 相对导入与 `@zcat/ui → ../src` alias，不经过 `dist`；本轮未改动 `packages/ui/src`）。

---

## 4. 原型 B —— 多入口 + 真实子路径 `exports`

### 4.1 exports 改动（原型 A 之上）

```jsonc
"exports": {
  ".":            { "types": "./dist/index.d.ts",            "import": "./dist/index.js" },
  "./index.css":  { "style": "./src/index.css",              "default": "./src/index.css" },
  "./shadcn/ui/*": { "types": "./dist/shadcn/ui/*.d.ts",      "import": "./dist/shadcn/ui/*.js" },
  "./shadcn/lib/utils": { "types": "./dist/shadcn/lib/utils.d.ts", "import": "./dist/shadcn/lib/utils.js" },
  "./shadcn/lib/*": { "types": "./dist/shadcn/lib/*.d.ts",   "import": "./dist/shadcn/lib/*.js" },
  "./shadcn/hooks/*": { "types": "./dist/shadcn/hooks/*.d.ts", "import": "./dist/shadcn/hooks/*.js" },
  "./design/*":   { "types": "./dist/design/*/index.d.ts",    "import": "./dist/design/*/index.js" },
  "./utils":      { "types": "./dist/utils/index.d.ts",       "import": "./dist/utils/index.js" }
}
```

### 4.2 Node ESM 解析器实测（`apps/blog/tshake-test/resolve-check.mjs`）

```
OK    @zcat/ui                                   -> packages/ui/dist/index.js
OK    @zcat/ui/index.css                         -> packages/ui/src/index.css
OK    @zcat/ui/shadcn/ui/button                  -> packages/ui/dist/shadcn/ui/button.js
OK    @zcat/ui/shadcn/ui/card                    -> packages/ui/dist/shadcn/ui/card.js
OK    @zcat/ui/shadcn/lib/utils                  -> packages/ui/dist/shadcn/lib/utils.js
OK    @zcat/ui/shadcn/hooks/use-mobile           -> packages/ui/dist/shadcn/hooks/use-mobile.js
OK    @zcat/ui/design/z-button                   -> packages/ui/dist/design/z-button/index.js
OK    @zcat/ui/design/z-avatar                   -> packages/ui/dist/design/z-avatar/index.js
OK    @zcat/ui/utils                             -> packages/ui/dist/utils/index.js
FAIL  @zcat/ui/shadcn/ui                         -> ERR_PACKAGE_PATH_NOT_EXPORTED
FAIL  @zcat/ui/shadcn                            -> ERR_PACKAGE_PATH_NOT_EXPORTED
FAIL  @zcat/ui/shadcn/lib                        -> ERR_PACKAGE_PATH_NOT_EXPORTED
OK    @zcat/ui/shadcn/ui/does-not-exist          -> packages/ui/dist/shadcn/ui/does-not-exist.js
```

> 注意最后一行：带 `*` 的 exports 对**不存在的文件也「解析成功」**（Node 只做模式匹配，不查文件系统）。所以「子路径一定能用」必须靠 §4.4 的包边界检查兜底，不能靠解析器。

### 4.3 consumer 产物体积

```
=== PROTOB main-deep-cn.mjs ===
distDir: tshake-test/dist-deep-cn
JS files: 1  JS total: 88991
CSS files: 0  CSS total: 0
entry chunk: bundle.js = 88991
mermaid: js=false  cytoscape: js=false  katex: js=false  react-markdown: js=false
react-syntax-highlighter: js=false  sonner: js=false  vaul: js=false  gsap: js=false

=== PROTOB main-deep-button.mjs ===
distDir: tshake-test/dist-deep-btn
JS files: 1  JS total: 165834
CSS files: 0  CSS total: 0
entry chunk: bundle.js = 165834
mermaid: js=false  katex: js=false  react-syntax-highlighter: js=false  ...
```

深导入 Button 的产物内容（确认只拉到需要的模块）：

```
//#region ../../node_modules/.pnpm/react@19.2.3/node_modules/react/cjs/react-jsx-runtime.production.js
//#region ../../node_modules/.pnpm/react@19.2.3/node_modules/react/cjs/react.production.js
//#region ../../node_modules/.pnpm/@radix-ui+react-compose-refs@.../dist/index.mjs
//#region ../../node_modules/.pnpm/@radix-ui+react-slot@1.2.5_.../dist/index.mjs
//#region ../../node_modules/.pnpm/clsx@2.1.1/node_modules/clsx/dist/clsx.mjs
//#region ../../node_modules/.pnpm/class-variance-authority@0.7.1/.../dist/index.mjs
//#region ../../node_modules/.pnpm/tailwind-merge@3.6.0/.../dist/bundle-mjs.mjs
//#region ../../packages/ui/dist/shadcn/lib/utils.js
//#region ../../packages/ui/dist/shadcn/ui/button.js
//#region tshake-test/main-deep-button.mjs
```

### 4.4 包边界检查在原型 B 下会失败（实测）

```
$ node_modules/.bin/tsx.cmd ./scripts/check-package-boundary.ts .
[package-boundary] missing build target: ./dist/index.d.ts
[package-boundary] missing build target: ./dist/shadcn/ui/*.d.ts
[package-boundary] missing build target: ./dist/shadcn/ui/*.js
[package-boundary] missing build target: ./dist/shadcn/lib/utils.d.ts
[package-boundary] missing build target: ./dist/shadcn/lib/*.d.ts
[package-boundary] missing build target: ./dist/shadcn/lib/*.js
[package-boundary] missing build target: ./dist/shadcn/hooks/*.d.ts
[package-boundary] missing build target: ./dist/shadcn/hooks/*.js
[package-boundary] missing build target: ./dist/design/*/index.d.ts
[package-boundary] missing build target: ./dist/design/*/index.js
[package-boundary] missing build target: ./dist/utils/index.d.ts
[package-boundary] unexpected export subpath: ./shadcn/ui/*
[package-boundary] unexpected export subpath: ./shadcn/lib/utils
[package-boundary] unexpected export subpath: ./shadcn/lib/*
[package-boundary] unexpected export subpath: ./shadcn/hooks/*
[package-boundary] unexpected export subpath: ./design/*
[package-boundary] unexpected export subpath: ./utils
BOUNDARY_RC=1
```

两类问题：(a) `allowedExportKeys` 白名单只有 `{'.', './index.css'}`；(b) 「目标存在」检查用字面量 `fs.existsSync`，带 `*` 的目标永远判不存在。

对照：基线 `exports` + 基线产物下检查通过（`BOUNDARY_RC=0`，无输出）：

```
$ node_modules/.bin/tsx.cmd ./scripts/check-package-boundary.ts .
BOUNDARY_RC=0
```

---

## 5. 原型 C —— 顶层调用补 `/*#__PURE__*/`

### 5.1 tsup 的 `pure` 选项无效（实测）

```
packages/ui/tsup.prototype-c.config.ts:
  pure: ['forwardRef', 'cva', 'createContext', 'memo'],
  esbuildOptions(options) { options.pure = [...] }
```

两次构建产物都**没有** `#__PURE__` 注解：

```
[32mESM[39m [1mdist\index.js  [22m[32m174.57 KB[39m
dist/index.js size: 178814
#__PURE__ count: 0
@__PURE__ count: 468        (esbuild 自带的 jsx 标记，与本任务无关)
```

原因（实测 tsup 源码）：`tsup/dist/index.js:592` 的 `pure:` 只传给 **DTS** 那条 esbuild 调用；JS 构建那条（`index.js:525` 起的 `_esbuild.build.call`）没有传 `pure`。

### 5.2 post-build 注解脚本（issue #46 建议的做法）

新增 `packages/ui/scripts/annotate-pure.ts`：扫 `dist/**/*.js`，对**行首是 `var|const|let` 的顶层赋值语句**里的 `cva(` / `forwardRef(` / `createContext(` / `memo(` 补 `/*#__PURE__*/`。

```
$ node_modules/.bin/tsx.cmd ./scripts/annotate-pure.ts dist
[pure] index.js: 32
[pure] total annotated call sites: 32

#__PURE__ count: 32
dist/index.js size: 179262
```

32 处 = 11 `cva(` + 12 `forwardRef(` + 6 `createContext(` + 3 `memo(`，与 issue #46 记录的计数逐项吻合。样本：

```
44: var triggerVariants = /*#__PURE__*/ cva(
1551: var SidebarContext = /*#__PURE__*/ React18.createContext(null);
3214: var ZView = /*#__PURE__*/ React18__default.forwardRef(
4398: var ZMarkdown = /*#__PURE__*/ React18__default.memo(function ZMarkdown2({
```

### 5.3 consumer 产物

```
=== PROTO C main.mjs ===
distDir: tshake-test/dist-cn
JS files: 380  JS total: 9494774
CSS files: 1  CSS total: 1458812
entry chunk: bundle.js = 3072050
mermaid: js=true  cytoscape: js=true  katex: js=true
react-markdown: js=true  react-syntax-highlighter: js=true  rehype-katex: js=true
sonner: js=true  vaul: js=true  gsap: js=true  qrcode: js=true
```

**−1,599 B（0.017%）**。产物里 `ZMarkdown` 仍在：

```
tshake-test/dist/bundle.js:91664:var ZMarkdown = /*#__PURE__*/ import_react.memo(function ZMarkdown2({ content, style, className, placeholder, components }) {
tshake-test/dist/bundle.js:91675:			remarkPlugins: [remarkGfm, remarkMath],
tshake-test/dist/bundle.js:91676:			rehypePlugins: [rehypeKatex],
```

CSS 仍含 katex（`bundle.css` 里 `KaTeX_Main` / `katex-display` 都在）。

**原型 C 解决不了什么（实测 + 机制）**：

1. 不解决「单模块内所有导出共享同一个顶层作用域」——`ZMarkdown` 是被导出的绑定，`memo()` 虽已标纯，但它的可达图仍把它与 `react-markdown` / `rehype-katex` / `remark-gfm` 连在一起。
2. 不解决真实 CSS 副作用——`import 'katex/dist/katex.min.css'` 是裸 import，任何注解都无效。
3. 不解决动态 import——`z-mermaid.tsx` 的 `await import('mermaid')` 与 `z-syntax-highlighter.tsx` 的 `await import('react-syntax-highlighter/dist/esm/prism-async-light')` 是运行时可达路径。
4. 注解脚本本身是**对产物文本做正则改写**的 post-build hack：它依赖 esbuild 当前的产物形态（`var X = cva(` 这类行首形态），esbuild 改一次输出形态就得重写脚本；且它改的是**产物**不是源码，`dist` 与 `src` 不再一一对应。

---

## 6. 前后对比表

### 6.1 最小 consumer（`apps/blog/tshake-test`，lib 模式，rolldown 打包）

| 配置                         | consumer              | JS 文件 |       JS 总量 |      CSS 总量 | 入口 chunk | mermaid | katex  | react-syntax-highlighter |
| ---------------------------- | --------------------- | ------: | ------------: | ------------: | ---------: | :-----: | :----: | :----------------------: |
| 基线（dev，单入口）          | 只 `cn`               |     380 | **9,496,374** | **1,458,812** |  3,073,650 |   在    |   在   |            在            |
| 基线                         | 只 `Button`（根入口） |     380 |     9,496,362 |     1,458,812 |  3,073,638 |   在    |   在   |            在            |
| 基线                         | `cn` + `ZMarkdown`    |     380 |     9,496,411 |     1,458,812 |  3,073,687 |   在    |   在   |            在            |
| 原型 A（多模块）             | 只 `cn`               |   **1** |    **88,983** |         **0** |     88,983 | **无**  | **无** |          **无**          |
| 原型 A                       | 只 `Button`（根入口） |   **1** |   **165,974** |         **0** |    165,974 | **无**  | **无** |          **无**          |
| 原型 A                       | `cn` + `ZMarkdown`    |     380 |     7,835,004 |     1,458,812 |  1,412,280 |   在    |   在   |            在            |
| 原型 B（A + 子路径 exports） | 深导入 `cn`           |       1 |        88,991 |             0 |     88,991 |   无    |   无   |            无            |
| 原型 B                       | 深导入 `Button`       |       1 |       165,834 |             0 |    165,834 |   无    |   无   |            无            |
| 原型 C（PURE 注解）          | 只 `cn`               |     380 |     9,494,774 |     1,458,812 |  3,072,050 | **在**  | **在** |          **在**          |

### 6.2 `packages/ui` 产物

| 配置   |    dist 文件数 |        JS 总量 |             CSS |                                 `.d.ts` | 顶层调用注解 |
| ------ | -------------: | -------------: | --------------: | --------------------------------------: | ------------ |
| 基线   |              3 |        178,814 |         132,180 |                        1 个（49,107 B） | 0            |
| 原型 A |            187 | 186 个 JS 文件 | 132,160（1 个） | tsup OOM；`tsc` 可出 154 个（71,380 B） | 0            |
| 原型 B | 同 A + exports |           同 A |            同 A |                                    同 A | 0            |
| 原型 C |              3 |        179,262 |         132,180 |                                    1 个 | **32**       |

### 6.3 真实应用

| 应用          | 配置     | JS 文件 |   JS 总量 | CSS 文件 | CSS 总量 | @zcat/ui 自身字节 |   mermaid |   katex |
| ------------- | -------- | ------: | --------: | -------: | -------: | ----------------: | --------: | ------: |
| apps/blog     | 基线     |     459 | 5,858,374 |        2 |  158,899 |            65,076 | 1,233,211 | 243,057 |
| apps/blog     | 原型 A/B |     493 | 5,835,421 |        2 |  157,475 |   187,900（分散） | 1,233,211 | 243,057 |
| apps/frontend | 基线     |     546 | 8,067,008 |        3 |  205,039 |            70,764 | 1,233,126 | 243,057 |
| apps/frontend | 原型 A/B |     557 | 8,013,017 |        3 |  205,039 |                 — | 1,233,126 | 243,057 |

> blog/frontend 的总量变化小是**实测且可解释**的：它们真的用了 `ZMarkdown`。原型 A/B 的收益面是「不用 markdown 的路由」与「第三方消费方」，实测证据是 §3.3 的最小 consumer（−99.06%）与 §3.5 的 `vaul: 32,556 → 0`（原型 A 下 blog 不再拖入 vaul）。

---

## 7. 影响面清单（逐条 grep，不凭印象）

### 7.1 `packages/ui/package.json` 的 `exports`

- **要改什么**：`exports` 从 `{'.', './index.css'}` 扩到 §4.1 的 8 条。
- **会不会破坏现有用法**：**不会**。根入口 `.` 与 `./index.css` 原样保留，全部现有消费者不受影响。
- **连带**：`packages/ui/scripts/check-package-boundary.ts` 的 `allowedExportKeys`（第 12 行）必须同步扩展，且「目标存在」检查（第 64-67 行的 `fs.existsSync`）必须改成支持 `*` 的匹配，否则 build 会以 15 条错误非零退出（§4.4 实测）。
- `packages/ui/package.json` 的 `main` / `types` 保持 `./dist/index.js` / `./dist/index.d.ts`（原型 A 下 `dist/index.js` 仍存在，是 barrel；`dist/index.d.ts` 需由 `tsc` 产出）。

### 7.2 `packages/ui/src/index.ts` 的导出面

- **现状**：`export * from './design' / './animation' / './icons' / './shadcn' / './hooks' / './utils'; import './index.css';`
- **要改什么**：**不需要改**。根入口保留兼容导出；原型 A 实测根入口下 barrel 已可裁剪（只导入 `Button` → 165,974 B）。
- **会不会破坏现有用法**：不会。

### 7.3 `packages/ui/e2e`（`test-app.tsx` 怎么导入）

- **现状**：`packages/ui/e2e/test-app.tsx` 全部走相对导入（`import { ZAvatar } from '../src/design/z-avatar';` …），`packages/ui/e2e/vite.config.ts` 里 `@zcat/ui` → `path.resolve(__dirname, '../src')`。
- **要改什么**：**不需要改**。
- **会不会破坏现有用法**：不会。e2e 完全不经过 `dist`。
- **但要注意**：`apps/blog` 与 `apps/frontend` 的 `test:e2e` 脚本是 `pnpm --filter @zcat/ui run build && vite build && playwright test` → **构建链的改动会传导到这两个 app 的 e2e**。实测 `packages/ui` 自身 e2e：`30 passed / 2 failed`（`z-collapsible`、`z-tree` 的 `locator.click` 超时），**基线同样失败**（重跑仍 `2 failed / 3 passed`），与原型无关。

### 7.4 `apps/blog` 与 `apps/frontend` 的消费点

- **全部 124 处导入都是根入口**：

```
$ git grep -h -o -E "from '@zcat/ui[^']*'" -- apps packages | Sort-Object -Unique
from '@zcat/ui'
```

涉及 100 个文件（apps/blog 37、apps/frontend 22、packages/doc 25、packages/ui/README 1，其余为测试）。

- **要改什么**：**一行都不用改**。
- **会不会破坏现有用法**：不会。根入口保留。
- **CSS**：`apps/blog/app/app.css:3`、`apps/frontend/app/app.css:3`、`packages/doc/app/app.css:2` 都是 `@import '@zcat/ui/index.css';` → 走 `./index.css` export → 指向 `./src/index.css`，**不受产物形态影响**。

### 7.5 shadcn CLI 的 alias（`packages/ui/components.json`）

- **现状**：五条 alias 全部指向 `@zcat/ui/shadcn/*` 深导入路径，而 ADR-0015 已删除这些子路径。
- **实测（shadcn CLI 4.24.1，本地 registry 代替被墙的 ui.shadcn.com）**：

| alias 形态                                                         | CLI 解析 `components`                                                  | 写入目录                    | 生成的 import               | 判定                            |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------- | --------------------------- | --------------------------- | ------------------------------- |
| 现状 `@zcat/ui/shadcn/*`                                           | **失败**：`Could not resolve the following aliases in ...: components` | —                           | —                           | 死路，与 `exports` 无关         |
| `@zcat/ui/shadcn/*` + tsconfig `paths`                             | 成功                                                                   | `dist/shadcn/ui/button.tsx` | `@zcat/ui/shadcn/lib/utils` | 写进**构建产物**                |
| 相对路径 `src/shadcn/*`                                            | 成功                                                                   | `src/shadcn/ui/button.tsx`  | `src/shadcn/lib/utils`      | 文件位置对，import **不可解析** |
| `@zcat/ui/shadcn/*` + `exports` 指向 `./src/**` + tsconfig `paths` | 成功                                                                   | `src/shadcn/ui/button.tsx`  | `@zcat/ui/shadcn/lib/utils` | **两项都对**                    |

原始输出（最后一行那组）：

```
[?]shadcn add @internal/button (dry run)
[?]src\shadcn\ui\button.tsx (overwrite) 12 lines
[?]import { cva } from 'class-variance-authority';
[?]import { cn } from '@zcat/ui/shadcn/lib/utils';
[?]const buttonVariants = cva('inline-flex items-center justify-center');
[?]function Button({ className, ...props }: React.ComponentProps<'button'>) {
[?]  return <button className={cn(buttonVariants(), className)} {...props} />;
[?]export { Button };
```

- **要改什么**：`components.json` 的 alias 与 `exports` 目标必须**同时**调整：shadcn 子路径的 `exports` 目标指向 `./src/**`（与现有 `./index.css → ./src/index.css` 一致），并补 tsconfig `paths` 让 CLI 能解析 `components` 别名。
- **会不会破坏现有用法**：不会——仓库内没有消费者走这些路径（`git grep "@zcat/ui/shadcn"` 只命中 `components.json` 5 行）。

### 7.6 `CONTEXT.md` 与 ADR

- **`CONTEXT.md`**：需要补「组件库产物体形态 = 多模块」这一条，以及浏览器基线等既有内容不变。本轮未改（只出 ADR 草案）。
- **ADR-0015**：**部分修订，不 supersede**（理由见 §9 与 ADR 草案）。被修订的只有「`exports` 只保留根入口与 CSS」一条；「保留 shadcn 公共导出面」「库内自引用改相对导入」「删除 polyfill」「sideEffects 只保留 CSS」「测试不再用 alias 掩盖包自引用」「构建后检查包边界」六条继续有效。
- **ADR-0018**：`docs/adr/0018-ui-package-multi-entry-subpath-exports.md`，是本报告的决策落点。

---

## 8. 与 issue #48 的交互（必须说清）

issue #48 列了四个修法：**(a)** alias 改包内相对路径、**(b)** import 说明符指向根入口、**(c)** 把 `./shadcn/*` 加回 `exports`、**(d)** 加一道守卫检查。

**#46 让 (c) 从「与 ADR-0015 冲突」变成「可选」**：

- 原来的反对理由是「深子路径导出会破坏 tree-shaking」——这在**单入口产物**下成立，因为 `default` 只能加载整包。
- 多模块产物下（实测），根入口 barrel **已经可裁剪**（只导入 `Button` → 165,974 B ≈ 深导入 165,834 B），深子路径**不再是修 tree-shaking 的必要条件**，所以 (c) 不再与「恢复 tree-shaking」冲突。
- 但 (c) 也**不是修 tree-shaking 的必要条件**——它只是让深导入成为可用选项。真正的治本项是「产物形态改多模块」。

**同时实测出两个 #48 没记录的新事实**：

1. shadcn CLI 解析 `components` 别名靠 **tsconfig `paths` / package.json `imports`，不靠包的 `exports`**。所以「把 `./shadcn/*` 加回 `exports`」**并不能**让现状的 alias 变可用（现状 CLI 直接报 `Could not resolve the following aliases: components`）。
2. CLI 用 `ui` 别名解析出的路径当**写入目录**。所以若 `exports` 的 shadcn 子路径指向 `./dist/**`，CLI 会把新组件写进 `dist/`（构建产物，下一次 `tsup` 的 `clean: true` 就冲掉）。要让 (c) 真正可用，shadcn 子路径的 `exports` 目标必须指向 `./src/**`，并补 tsconfig `paths`。

**给 #48 的建议**：选 **(c) + exports 目标指向 `./src/**`+ 补 tsconfig`paths`**，并把 (d) 守卫检查做进 `check-package-boundary.ts`（一条检查同时覆盖「`exports` 每个 target 真实存在」和「`components.json`的每条 alias 能被本包的`exports`或 tsconfig`paths` 解析」）。

---

## 9. 每个原型的代价

### 原型 A（多模块产物）

- **改动面**：`packages/ui/tsup.config.ts`（entry/bundle/splitting/treeshake）、`packages/ui/tsconfig.build.json`（补 `form-control-contract.test-utils.tsx` 的 exclude）、`packages/ui/scripts/build.ts`（dts 从 tsup 改成 `tsc --emitDeclarationOnly`）、`packages/ui/scripts/check-package-boundary.ts`（若同时做 B）。**应用侧零改动。**
- **破坏风险**：低。根入口与 `./index.css` 不变，124 处导入零改动。风险集中在构建链（dts OOM → 换 tsc；exclude 漏洞）。
- **e2e 影响**：`packages/ui` 自身 e2e 不受影响（走 `../src`）。`apps/blog`/`apps/frontend` 的 e2e 会经由 `pnpm --filter @zcat/ui run build` 受影响。
- **体积代价**：`dist` 从 3 个文件变 187 个。消费体积降，发布体积升。

### 原型 B（A + 真实子路径 exports）

- **改动面**：A 的全部 + `packages/ui/package.json` 的 `exports` + `packages/ui/scripts/check-package-boundary.ts`（白名单 + 通配目标存在检查）+ `packages/ui/components.json`（alias）+ `packages/ui/tsconfig.json`（`paths`，给 CLI 解析别名用）。
- **破坏风险**：低到中。**现有用法零破坏**（根入口保留）。风险是新引入的 `exports` 通配目标「对不存在的文件也解析成功」（实测 `@zcat/ui/shadcn/ui/does-not-exist` 解析 OK）→ 必须靠包边界检查兜底；以及 `components.json` 的 alias 改动会让 shadcn CLI 的写入目录从「无法解析」变成「写到 `dist/` 或 `src/`」，需要一次人工确认。
- **e2e 影响**：同 A。`packages/ui/e2e` 零改动。
- **额外收益**：不修 tree-shaking，但提供「消费者明确知道自己在要什么」的写法 + 修掉 #48 的死路。

### 原型 C（PURE 注解）

- **改动面**：新增一个 post-build 注解脚本 + 在 `build.ts` 里串起来。
- **破坏风险**：中。注解脚本是对**产物文本**做正则改写，依赖 esbuild 当前的输出形态（`var X = cva(` 这类行首形态）；esbuild 升级改输出形态就可能漏标或错标（漏标 = 静默失去 tree-shaking，不报错）。
- **e2e 影响**：无（不改 `src`）。
- **收益**：实测 **−1,599 B（0.017%）**，mermaid/katex/react-syntax-highlighter **全部仍在**，CSS 不变。**不足以收尾。**

---

## 10. 推荐的落地顺序

| 优先级            | 项                                                                       | 判定                              | 理由（实测数字）                                                                                                                                                                                                        |
| ----------------- | ------------------------------------------------------------------------ | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **P0 必须做**     | 产物形态改多模块（原型 A 的核心）                                        | **必须**                          | 唯一能让 mermaid/katex/react-syntax-highlighter 真正离开 consumer 产物的手段。最小 consumer 9,496,374 → 88,983 B（−99.06%），CSS 1,458,812 → 0 B                                                                        |
| **P0 必须做**     | 顺带修 `tsconfig.build.json` 的 exclude 漏洞 + dts 换 `tsc`              | **必须**                          | 否则 `tsc --emitDeclarationOnly` 报 6 个类型错误，build 链走不通（实测）                                                                                                                                                |
| **P0 必须做**     | 包边界检查扩展（exports 白名单 + 通配目标存在检查）                      | **必须**                          | 否则原型 B 让 build 非零退出（实测 15 条错误）                                                                                                                                                                          |
| **P1 应该做**     | 真实子路径 `exports`（原型 B）+ shadcn CLI alias 修正 + tsconfig `paths` | **应该做，但不阻塞 tree-shaking** | 实测根入口在多模块产物下已可裁剪（165,974 ≈ 165,834），子路径是「可用选项」；但它是 #48 的唯一可行解（实测 CLI 靠 tsconfig `paths` 解析别名，且 `exports` 目标须指向 `./src/**` 才能让 CLI 写进 `src/` 而不是 `dist/`） |
| **P2 可以不做**   | 顶层 `/*#__PURE__*/` 注解（原型 C）                                      | **可以不做**                      | 实测 −1,599 B / 0.017%，heavy deps 全部仍在；且引入「正则改写产物」的维护风险。**若采纳多模块，它不再需要**——多模块已经让每个文件的顶层调用只在本文件被导入时才进入可达图                                               |
| **P2 第二层优化** | consumer 按路由拆 UI chunk（issue #46 候选 4）                           | **第二层**                        | 只缩小首屏 chunk，不改包内阻断；应在 P0 落地后单独评估                                                                                                                                                                  |
| **P2 第二层优化** | `CONTEXT.md` 补「多模块产物」说明                                        | **第二层**                        | 文档同步                                                                                                                                                                                                                |

**一句话方案**：**先做「产物改多模块」（原型 A 核心）+ 构建链配套修复 + 包边界检查扩展；顺带把子路径 `exports` 与 shadcn CLI alias 一起修（原型 B + #48），因为它们共享同一次 `exports` 改动；PURE 注解不做。**

---

## 11. 回归断言怎么落地

### 11.1 为什么不能钉绝对字节数

依赖升级会漂移：本次实测的最小 consumer 在 issue #46 记录（9,473,117 B）与本轮（9,496,374 B）之间就差 23,257 B，**而基线形态完全没变**（mermaid 11.12.2 → 11.15.0，katex 0.16.23 → 0.16.47 等）。所以绝对字节数断言会假红。

### 11.2 建议的断言（语义为主 + 余量为辅）

**主断言（语义，稳定）** —— 最小 consumer（只 `import { cn } from '@zcat/ui'`）打包后断言：

- 产物中**不含** `mermaid`、`cytoscape`、`katex`、`react-syntax-highlighter`、`rehype-katex`、`remark-gfm`、`remark-math` 的标识；
- **CSS 产物为 0 字节**（`cn` 不需要任何 CSS）。

这两个断言不随依赖版本漂移：只要 mermaid/katex 还在产物里就红。

**辅断言（体积，带余量）** —— 同一 consumer 的 JS 总量上限 **1 MiB（1,048,576 B）**。实测 88,983 B，余量约 11.8 倍；基线 9,496,374 B 是它的 9.06 倍 → 能抓住回归，又不会被依赖小版本升级抖红。

**落点**：

- 新增 `packages/ui/scripts/check-tree-shaking.ts`（打包 + 断言 + 打印实测数字）。
- 在 `packages/ui/scripts/build.ts` 里于 tsup 之后调用，与现有 `check-package-boundary.ts` **同一位置、同一种失败语义**（非零退出 + `[tree-shaking]` 前缀报错）。
- 新增 `packages/ui/scripts/check-tree-shaking.test.ts`，用**合成的失败夹具**证明断言会红（沿用 `check-package-boundary.test.ts` 已有做法：造一个含 mermaid 的假产物，断言 check 返回非 0），防止退化成永远通过的绿。
- **测试入口无需改动**：`packages/ui/vitest.config.ts` 的 `include` 在 `dev` 上已经是 `['src/**/*.{test,spec}.tsx', 'src/**/*.{test,spec}.ts', 'scripts/**/*.{test,spec}.ts']` → `scripts/check-tree-shaking.test.ts` 自动被 `pnpm --filter ui test` 覆盖。

**可选的第二个断言（子路径存在性）** —— 对 `exports` 里每个带 `*` 的 target，断言至少有一个真实文件匹配（用 glob 展开），防止「通配 target 指向不存在的目录」这种静默失败。

---

## 12. 实测 / 推断分界

**实测**（本机跑过命令、贴过原始输出）：

- 基线全部数字（`packages/ui` 产物、最小 consumer 380 文件 / 9,496,374 B / CSS 1,458,812 B / 入口 3,073,650 B）。
- 真实应用归因（blog 459 文件 / 5,858,374 B；frontend 546 文件 / 8,067,008 B；mermaid 1,233,211 B、katex 243,057 B、cytoscape 422,503 B、refractor 576,196 B 等）。
- 原型 A 全部数字（含 CSS 1,458,812 → 0、md consumer 7,835,004 B、根入口 Button 165,974 B、blog 5,835,421 B、frontend 8,013,017 B、typecheck RC 0、vitest 33/254 全绿、e2e 30/2 与基线同）。
- 原型 B 全部数字（深导入 cn 88,991 B、Button 165,834 B、Node 解析矩阵、包边界检查 15 条错误）。
- 原型 C 全部数字（32 处注解、9,494,774 B、−1,599 B、heavy deps 仍在、CSS 不变、tsup `pure` 选项无效）。
- tsup/esbuild 无 `preserveModules`；tsup 的 `pure` 只作用于 DTS；tsup dts 多入口 OOM；`tsc --emitDeclarationOnly` 的 6 个类型错误及其 exclude 漏洞。
- shadcn CLI 4.24.1 的四种 alias 形态行为（失败 / 写 `dist/` / 写 `src/` 但 import 不可解析 / 两项都对）。
- 124 处 `@zcat/ui` 导入全部是根入口形式。

**推断 / 沿用 issue #46 的机制结论（未重新推导）**：

- 「bundler 对未注解顶层调用保守保留」这一 bundler 行为本身。
- 「`sideEffects` 只控制整模块丢弃、不控制模块内语句级裁剪」这一字段语义边界。
- ADR-0015「消费者从根入口导入并由 bundler 裁剪」被证伪的**归因**（本轮只复现了现象，未独立验证 rolldown 的内部决策路径）。
- ADR-0015 的处置建议（部分修订）——属判断，非实测。
- 「原型 A/B 在真实应用里收益集中在不用 markdown 的路由」——由「blog/frontend 真的用了 ZMarkdown」+「最小 consumer 收益 99%」推出，属**推断**（本轮没有逐路由量化首屏 chunk 收益）。

---

## 13. 测量脚手架清单

本报告的测量依赖以下一次性脚手架（位于 `packages/ui` 与 `apps/blog` 下，用于复现原型构建与探针测量）：

```
apps/blog/tshake-test/                     测量探针（vite.config.mjs / *.mjs / measure*.mjs / attribute*.mjs / sourcemap.mjs）
apps/blog/tshake-test/dist*                探针输出产物
packages/ui/tsup.prototype-a.config.ts     原型 A 构建配置
packages/ui/tsup.prototype-c.config.ts     原型 C 构建配置（实测无效，留作证据）
packages/ui/scripts/annotate-pure.ts       原型 C 的 post-build 注解脚本
packages/ui/package.json.proto-baseline    原型实验前的 package.json 备份
```

测量期间的临时改动（`packages/ui/package.json` 的 `exports`、`components.json`、`tsconfig.json`、`apps/frontend/app/routeTree.gen.ts`）均已还原为基线。