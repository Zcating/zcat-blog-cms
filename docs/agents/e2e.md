# E2E 测试（端到端测试）

本仓库有三套 Playwright e2e，分别对应三个可独立构建的前端包。它们**互不依赖**：不需要真实后端、数据库或对象存储。

| 包              | 套件目录                   | 被测对象     | 端口                                                           |
| --------------- | -------------------------- | ------------ | -------------------------------------------------------------- |
| `apps/frontend` | `apps/frontend/tests/e2e/` | CMS 管理后台 | 每次运行随机分配（应用与 mock 后端**都**落在 `14000`–`17999`） |
| `apps/blog`     | `apps/blog/e2e/`           | 公开博客站点 | 应用 `1024`，mock 后端 `19080`                                 |
| `packages/ui`   | `packages/ui/e2e/`         | 组件库       | 组件台 `5199`                                                  |

## 运行

```bash
# 全部三套（顺序执行）
pnpm test:e2e

# 单套
pnpm --filter frontend run test:e2e
pnpm --filter blog run test:e2e
pnpm --filter ui run test:e2e
```

首次使用需要安装浏览器内核：

```bash
pnpm exec playwright install chromium
```

`apps/frontend` 与 `apps/blog` 的 e2e 会跑在**生产构建产物**上（`node .output/server/index.mjs`），因此各自的 `test:e2e` 脚本会先构建。被测组件库 `@zcat/ui` 以 `packages/ui/dist` 的形式进入产物，所以构建前会先重建它——直接跑 `pnpm test:e2e` 不会测到陈旧产物。

`packages/ui` 的 e2e 跑在 Vite 开发服务器上，始终针对当前源码。它的 Playwright 配置是 `reuseExistingServer: true`——`5199` 上已经有 dev server 时会直接复用，改完源码要先确认那个 server 已经热更新，或者先 `node scripts/kill-port.mjs 5199` 再跑。

组件库样式表 `packages/ui/src/index.css` 的**所有 `@import` 必须排在 `@plugin` 之前**。PostCSS 管线按 CSS 规范处理 `@import`，位置错误时 `tw-animate-css` 被**静默丢弃**（不报错，只是内容没了），于是它的动画工具类只在 e2e 台架上消失——`apps/frontend` 与 `apps/blog` 走 `@tailwindcss/vite` 插件路径，正式产物里 `@keyframes exit` 照常存在，不受影响。台架因此与生产环境不一致：组件在 e2e 里没有进入/退出过渡。

`ZDialog` 的关闭回落曾经绑在退出动画的 `animationend` 上，动画缺失就永远不 dismiss（portal 容器留在 `document.body`，`ZDialog.alert()` / `confirm()` 的 promise 不 resolve）。现在改成 `open → false` 之后 300ms 定时器兜底，动画只是过渡效果，不再是关闭的前提——见 `packages/ui/src/design/z-dialog/z-dialog-container.tsx`。定时器只依赖 `open`，回调经 ref 读取，所以宿主重渲染不会重启或拖住待触发的 dismiss。断言「弹窗已销毁」时必须等 portal 真正从 `document.body` 移除（300ms 之后），不能只看弹窗内容消失。这条行为由 `packages/ui/src/design/z-dialog/z-dialog.test.tsx` 单测锁住（jsdom 里没有 CSS 动画，正好覆盖「动画不触发」这条路径）。

**顺序执行是有意的**：三套 e2e 同时跑会争抢 CPU，导致 SSR 首屏与客户端 hydration 变慢，出现「点击在 hydration 完成前落到未绑定的按钮上」这类竞态。串行跑即可规避。

根脚本用 `pnpm -r --workspace-concurrency=1` 强制串行，原因是 `apps/frontend` 与 `apps/blog` 的 `test:e2e` 都要先重建 `packages/ui`（`tsup` 带 `clean: true`），并发执行会让两次构建互相删除对方的产物，报 `ENOENT: unlink packages/ui/dist/index.css`。

根脚本还会先用 `scripts/kill-port.mjs` 释放 e2e 占用的端口：固定端口 `1024` 与 `19080`，以及 `apps/frontend` 上一次运行用的随机端口（从 `apps/frontend/tests/e2e/.ports.json` 读）。套件被中断时，Playwright 启动的 webServer 可能残留下来，下次运行就会撞上 `port is already used`；`apps/frontend` 的端口每次都变，根脚本靠这个端口文件才能找到并回收残留进程。端口文件在 `apps/frontend/tests/e2e/e2e-ports.ts` 模块加载时就写入——早于任何服务启动，所以中断也留得下。文件不存在时 `kill-port.mjs` 打印一行跳过就继续，不会失败。

`apps/frontend` 的端口是**每次运行随机分配**的（应用与 mock 后端都落在 `14000`–`17999`，见 `apps/frontend/tests/e2e/e2e-ports.ts`），并写回 `process.env` 让配置文件与 worker 进程取到同一组端口。这样两个 Playwright 实例可以并存——固定端口会让两个实例共用同一个有状态 mock 后端，一方的 `beforeEach` 重置与「带外写入」会与另一方的读取交错，产生难以复现的假失败。设置 `E2E_APP_PORT` / `E2E_MOCK_BACKEND_PORT` 可以显式固定端口（两个都设时按 `±1` 配对）。

## Mock 后端

前端页面的数据来自 TanStack Start 的 server function，**在服务端 SSR 期间发起请求**，所以浏览器层的 `page.route()` 无法拦截。`apps/frontend` 与 `apps/blog` 两套因此各自带一个进程内 mock 后端，Playwright 以第二个 `webServer` 启动它，并把应用的 `BACKEND_API_URL` 指过去。两个 mock 是**两个独立进程、两组独立端口**，不共享状态。

- `apps/frontend/tests/e2e/mock-backend.ts`：CMS 管理接口（`/api/auth/*`、`/api/cms/*`）、对象存储桶的 `GET`/`PUT`，以及测试控制端点：
  - `POST /api/test/reset` 重置全部状态。
  - `GET /api/test/state` 回读服务端状态（乐观更新的断言依赖它）。
  - `POST /api/test/invalidate-auth`、`POST /api/test/reject-token` 切换认证失效；带 `?value=false` 可以关掉。
  - `POST /api/test/seed` 批量灌入某个集合（`collection` + `count`），用来造出多页数据。
  - `POST /api/test/fail-endpoint`、`POST /api/test/fail-endpoint/clear` 让指定端点返回错误信封，用来覆盖客户端的异常分支；`path` / `code` / `message` / `status` 走查询参数。
  - mock **校验这些端点的 HTTP 方法**：方法不对返回 `405` 与 `Allow` 头，body 是 `{ code: '4050', message: ... }`（无 `data` 键）。文档写的是 `POST`，测试就必须发 `POST`——否则「方法写错」这种错误会一路绿灯。
- `apps/blog/e2e/mock-backend.ts`：公开博客接口（`/api/blog/user-info`、`/api/blog/article/*`、`/api/blog/gallery*`、`/api/blog/photo/list`、`/api/blog/visitor`），以及按裸 key 提供对象字节的 `GET /{key}`。它只服务只读接口，**没有测试控制端点**，blog 套件的 spec 之间没有共享可变状态。

两个 mock 都遵守后端的响应信封：成功为 `{ code: '0000', message, data }`，失败时 `code` 非 `'0000'`。**无载荷的成功响应不得带 `data` 键**——后端的 `ResultData<T>` 把 `data` 声明为可选，`JSON.stringify` 会在值为 `undefined` 时直接丢掉该键；写成 `data: null` 会让「必须存在该键」的客户端误判通过。

**「资源不存在」也是错误信封**：真实后端对缺失的行返回 `code: 'ERR0007'`（`ResultCode.ResourceNotFound`）、不带 `data` 键，mock 必须一致。把「不存在」写成「成功 + `data: null`」会让异常分支在 e2e 里根本走不到——这是 mock 与真实后端漂移最常见的一种。

响应体会被 zod 校验（博客侧尤其严格），形状对不上会让 SSR 直接 500。

## 对象存储契约

后端把对象的**裸 key**（`photos/1.jpg`）和**签名 URL**分开返回：

- `url` / `thumbnailUrl`：裸 key。
- `signedUrl` / `signedThumbnailUrl` / `signedAvatar`：绝对地址，带 `X-Amz-Signature` 查询参数，其 **pathname 必须正好等于裸 key**。

签名 URL 的 pathname 不带桶前缀，是 ADR-0012 要求的形态：同一个签名只能覆盖一个 key，改写 key 会导致 `SignatureDoesNotMatch`。缩略图与原图各有独立签名。

两个 mock 对这条契约的实现并不相同，差异面写在这里：

- `apps/blog` 的 mock **如实实现**：对象按裸 key 挂在 `GET /{key}` 上，签名 URL 带 `X-Amz-Signature`，pathname 正好等于裸 key。`apps/blog/e2e/oss-image-contract.spec.ts` 就对着这个形态断言（pathname 等于裸 key、缩略图与原图签名不同、页面只请求该请求的对象）。它的签名值是 `sha256('blog-e2e:' + key)`——不是真的 OSS 签名，但是**按 key 算出来的**，所以「缩略图与原图签名不同」这条性质成立。
- `apps/frontend` 的 mock **只提供字节**：对象放在本地桶前缀 `/mock-bucket/<key>` 下，签名参数是 `x-oss-signature`，值是固定占位串。CMS 后台只把签名 URL 原样塞进 `<img src>`、从不解析它，所以这条差异不会掩盖后台侧的缺陷；但也意味着**签名路径形态由 blog 套件独家守护**，后台套件不重复验证。
- 两个 mock 都**不校验签名**，e2e 也不会因为签名失效而失败。

## 约定

- 文件名 kebab-case，与被测文件同级或就近存放。
- `apps/frontend` 的每个 spec 在 `beforeEach` 里 `POST /api/test/reset` 重置共享 mock 状态。mock 有共享可变状态，因此这套**串行执行**（`workers: 1`、`fullyParallel: false`）。`apps/blog` 的 mock 只服务只读接口，没有共享可变状态，那套可以并行；`packages/ui` 没有 mock 后端，也不受这条约束。
- 乐观更新只断言「行消失了」是不够的——必须回读 mock 状态或真实接口确认后端真的变了，用 `expect.poll`。
- 优先用无障碍定位：`getByRole` / `getByLabel` / `getByText`；确实没有可访问名称的元素才退回 CSS（例如侧边栏 footer 里的退出按钮只有一个图标、没有可访问名称）。
- 全页加载后必须等 hydration 完成再交互，否则点击会落到尚未绑定的处理器上。`apps/frontend` 用 `waitForHydration(page)` 等到 DOM 上出现 React fiber/props 句柄为止。
- `apps/frontend` 的公共测试动作放 `apps/frontend/tests/e2e/helpers.ts`：`login(page)`（**先等 hydration 再点登录**）与 `readBackendState(request)` + `TestStateData`。spec 里不要各写一份登录流程，也不要各写一份状态读取——登录流程的复制品正是「点了但还没绑定」的来源。