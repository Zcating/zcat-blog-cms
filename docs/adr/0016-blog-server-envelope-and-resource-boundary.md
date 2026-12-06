---
status: accepted
---

# blog 服务端信封与后端资源收成两个深模块

blog 的服务端边界把「后端响应信封」与「资源请求」拆成了多份互不拥有的实现。同一个 `{ code, message, data }` 信封被三处各解析一次：`transport` 先做结构检查，成功分支再用 `successEnvelopeSchema`，错误分支再用 `envelopeSchema`。成功码 `'0000'` 在生产代码里硬编码多处：blog 内是 `result`、`transport`、`errors` 三处，加上客户端的 `statistics-api`；blog 之外，`apps/frontend/app/server/` 下的 `result.ts`、`errors.ts`、`transport.ts` 与 `article-tags/article-tags-helpers.ts` 也各自硬编码了它。四个 JSON 资源（article、gallery、photo、user）各自复制一份 `FetchOptions` 与 `defaultEnv`；article、gallery、photo 的 input 在 server function 的 validator 与 helper 里各 parse 一次，photo 与 user 的 helper 几乎只剩配置。visitor 不是普通资源：它要任意 method 与 body、原样返回 `Response`、只转发三个头，而 `getJson` 只支持 GET，因此它本就不能被折进同一个工厂。transport 里「非成功码无映射」的分支实际不可达，因为没有映射的码已被上游吞成 `UnknownError`。同时没有任何测试覆盖非法 JSON、未知错误码与 `code` 类型错误，现有测试只对 helper 逐个注入 `fetch`。

## 决策

- **envelope 是拥有信封协议的唯一深模块。** 它同时持有成功与失败两套 zod schema、`SUCCESS_CODE`、`ApiErrorTag` 联合、`ApiError` 接口、`mapResultCodeToTag`、`decodeEnvelope`、`ResponseValidationError` 与 `DataSchema` 类型。`decodeEnvelope(payload, dataSchema?)` 返回判别联合：成功为 `{ ok: true, data }`，失败为 `{ ok: false, error: ApiError }`。结构畸形或成功数据不合法抛 `ResponseValidationError`；非成功且未知的码降级为 `UnknownError`。同一个信封只 parse 一次。
- **errors 只保留异常与判断。** `errors` 仅剩 `ApiErrorException` 与 `isNotFoundError`，从 envelope 导入 `ApiError` 类型，不 import 任何 schema、不做解析。依赖方向固定为 `envelope ← errors ← transport`（transport 依赖 errors，errors 依赖 envelope），无环。
- **transport 只做传输。** 它只负责 URL 拼接、fetch、JSON 解析与组合，不含成功码字面量、不复制 schema、不保留不可达的「无映射」分支。组合顺序是 `decodeEnvelope` → 失败则抛 `ApiErrorException` → 成功则返回 data；非法 JSON 仍抛 `ResponseValidationError`。
- **`defineBackendResource` 拥有资源形状。** 它接收由已解析 input 生成的 path、可选 query、input schema、output schema 与默认 env，只返回一个 typed fetcher；input 在 fetcher 内只 parse 一次，随后调用 transport 并按 output schema 校验。article、gallery、photo、user 四个资源迁移到它，新增端点不再复制 `FetchOptions` 与 `defaultEnv`。
- **`createServerFn` 保持每个端点一个顶层变量。** validator 只做类型透传，handler 调用资源 fetcher。工厂**不得**返回 serverFn：TanStack Start 1.168.x 的编译器只扫描模块顶层的变量声明，嵌套调用会被静默漏转换，客户端可能直接执行 handler，造成服务端代码泄漏。这是安全边界，不是风格问题（见 TanStack issue #5892）。
- **visitor 保持 raw adapter。** 它需要任意 method 与 body、原样返回 `Response`，与 JSON 信封解码是两条不同的 seam；它不解析信封，也不需要 envelope 的 schema 或成功码常量，不强行塞进 JSON 工厂。
- **新增 oxlint 本地 JS 插件规则。** 规则要求 `createServerFn` 必须是顶层变量初始化，出现在工厂、条件、循环或 return 内即报错；通过 `.oxlintrc.json` 的 `jsPlugins` 加载，作用域覆盖 `apps/*/app/server/**`。oxlint 1.67 的 `jsPlugins` 仍是 alpha、不受 semver 保护，因此规则保持极简，升级 oxlint 时先跑 fixture。规则按绑定识别 `createServerFn`：字面标识符、从 `@tanstack/react-start` 具名导入的别名、命名空间导入均视为命中，绑定来源限定在 `@tanstack/react-start`。

## 理由

信封的唯一 owner 放在 envelope 而不是 transport，是因为解码结果需要同时服务成功与失败两条路径：成功时要按 data schema 校验，失败时要产出领域错误。若继续留在 transport，`errors` 就不得不反向依赖传输层的 schema，依赖方向随之成环。收进 envelope 后，协议词汇与错误词汇在同一处闭合，transport 退回纯 HTTP。

`errors` 只保留异常类型与 `isNotFoundError`，是为了把「领域语义」（这个错误是不是不存在）与「协议解码」（这段 JSON 是不是合法信封）分开。两者此前混在同一个文件里，新增错误码要同时改 tag union、映射 switch、`CONTEXT.md` 与测试；收拢后只需改 envelope 的 union 与 switch，以及 `CONTEXT.md`。

`defineBackendResource` 只返回 fetcher、不返回 serverFn，是为了避免出现两个 input parse 入口。issue 的取舍是「fetcher 内唯一 parse」优先于「validator 里的类型好看」：一旦把 parse 搬回 validator，直接调用 fetcher 的测试与 server function 就会走出不同行为。

`createServerFn` 必须在顶层，是编译器实现而非偏好。TanStack Start 只转换模块顶层的变量声明，工厂返回的调用不会被识别；它不会报错，而是静默保留原始函数，于是客户端包可能带上本应只存在于服务端的 handler。把这条约束交给 lint 规则固定。

visitor 不迁进工厂，是因为它的契约是「转发任意请求并原样返回响应」，不是「解码 JSON 信封」。它不参与信封解码，也不需要成功码常量；强行统一会逼工厂支持任意 method/body，反而模糊两条 seam。

## 后果

- blog 服务端的 `result.ts` 被 envelope 吸收并删除，blog 内不再有第二套信封 schema；`apps/frontend` 的同名实现不在本次范围内。
- 成功码在 blog 内只在一个地方定义：blog server 的 envelope 模块。blog 不跨应用 import 后端 `ResultCode` 源码；`statistics-api` 的 `'0000'` 字面量本次保持本地不改。
- blog 内新增一个错误码只需改 envelope 的 union 与 switch，再同步 `CONTEXT.md`，不再改三个解析器；`apps/frontend` 仍保留自己的映射，其 parity 测试会要求同步更新，前端迁移不在本次范围内。
- 公开 server function 的导出名与响应形状不变，页面代码零改动。
- 结构畸形的响应现在抛 `ResponseValidationError`，不再在错误信封路径降级为 `UnknownError`。这是有意的收紧：协议违约不是后端业务错误，不应伪装成未知错误。
- lint 规则的覆盖范围同时包含 `apps/frontend` 的 server function，即使本次不迁移它们；因此 frontend 中任何嵌套 `createServerFn` 都会开始报错。
- 规则配有一组 fixture（顶层声明通过、工厂内声明失败）并断言 oxlint 退出码，防止规则在 oxlint 升级后退化为空转。