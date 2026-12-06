# @zcat/ui

blog、CMS 与文档站共用的 React 组件库。ESM-only，类型随包发布。

## 使用

从根入口导入：

```tsx
import { Button, ZButton, ZDialog, cn } from '@zcat/ui';
import '@zcat/ui/index.css';
```

包只提供根入口与 `./index.css` 两个公共入口。`./shadcn/ui/*` 与 `./shadcn/lib/*` 子路径已删除；深导入会在构建期失败，请从根入口导入并由 bundler 裁剪未使用的组件。

## 浏览器基线

Chrome 119+、Safari 17.4+、Firefox 121+。

库不再提供 `Promise` polyfill，也不再在 import 时改写全局对象。`ZDialog` 等组件依赖原生 `Promise.withResolvers`；低于上述基线的浏览器不保证可用，需要消费方自行提供 polyfill。

这条基线同时是公开博客访客的运行时要求：部署环境决定不了访客用什么浏览器，因此基线只能公示，不能靠部署兜底。

## 开发

```bash
pnpm --filter ui build
pnpm --filter ui typecheck
pnpm --filter ui test
```

`build` 在 tsup 之后运行包边界检查：exports 目标必须存在、`sideEffects` 只能含 CSS、`src` 不得出现 `@zcat/ui/` 自引用。