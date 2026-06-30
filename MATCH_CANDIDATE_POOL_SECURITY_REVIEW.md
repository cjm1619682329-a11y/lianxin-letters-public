# 莲心来信真实候选池读取权限审查

## 1. 当前为什么不能读取真实候选池

当前 `profiles`、`mbti_results`、`preferences` 的 RLS 设计只允许普通用户读取和修改自己的数据。真实候选池会包含大量其他用户资料，如果直接暴露给浏览器，会带来这些风险：

- 普通用户可能读取全站 profiles / MBTI / preferences。
- 候选池一旦进入前端，就很难避免被保存、抓包或二次传播。
- 前端不能决定哪些用户被写入 `matches`。
- 前端不能绕过暂停匹配、拉黑、近期已匹配、异性匹配 hard filter。
- 前端不能拿到完整邮箱、opening line 或其他敏感字段。

因此，真实候选池读取不能放在普通用户 API 或浏览器代码中。

## 2. 后续真实候选池读取的可选路线

### 路线 A：人工内测继续手动插入 matches

适合当前阶段。开发者在人工审查后插入少量测试 match，用来验证页面路径、邮箱交换、举报、拉黑和暂停流程。

优点：最安全、最可控。
缺点：效率低，不适合长期使用。

### 路线 B：server-only 受控 route + privileged key

由服务端 route 在严格门禁下读取候选池并生成 match 草案。若未来引入 privileged key，只能在服务端环境变量中保存，不能以 `NEXT_PUBLIC_` 开头，不能返回给前端，不能写入日志。

适合后续小规模内测，但必须先完成 dry-run、审计和权限审查。

### 路线 C：Supabase RPC / SECURITY DEFINER

通过数据库函数封装候选读取和生成逻辑。该方式权限更集中，但 RLS、函数权限和返回字段都需要单独审查。

当前阶段不建议直接使用。

### 路线 D：管理员后台触发

由管理员后台触发受控生成。后台仍应调用 server-only 流程，而不是让浏览器直接读取全站候选池。

适合未来有真实审核和运维需求后再做。

## 3. 当前推荐

当前推荐继续保持保守策略：

- 继续用 server-only gate 做 fixture dry-run。
- 暂不引入 privileged key。
- 暂不读取真实全站 profiles。
- 暂不写入 `matches`。
- 等权限方案再次审查后，再决定是否进入真实候选池 dry-run。

## 4. 真实生成前必须满足

真实生成 `matches` 前至少要满足：

- 只匹配异性 hard filter 必须在写入前再次执行。
- 排除暂停匹配用户。
- 排除 block 关系。
- 排除近期已匹配用户。
- 不写入完整邮箱。
- 不写入 opening line。
- `reasons` 只能包含非敏感、温和、可展示的理由。
- 普通用户不能调用真实生成接口。
- 需要审计日志或至少可追踪记录。
- 生成失败时不能影响现有 mock/localStorage fallback。

## 5. 第六阶段 G 当前结论

第六阶段 G 只加固 generate API 门禁，并新增真实候选池读取权限审查。当前仍然：

- 不读取真实候选池。
- 不连接 Supabase 数据库生成 match。
- 不写入 `matches`。
- 不使用 service_role。
- 不暴露完整邮箱或 opening line。
- 不修改 `/match` 页面。

下一步建议是第六阶段 H：设计真实 dry-run 候选池读取方案，但仍先不写库。

## 6. 第六阶段 H 补充：高权限占位仍不等于真实候选池读取

第六阶段 H 新增了 `SUPABASE_SERVICE_ROLE_KEY=` 空占位，但这只是为后续 server-only 权限审查预留名称，并不代表当前已经启用高权限读取。

当前结论：

- 不读取 `.env.local`。
- 不写真实 key。
- 不创建高权限 Supabase client。
- 不读取全站 `profiles`。
- 不写入 `matches`。
- 不把候选池暴露给浏览器。

如果后续进入真实候选池 dry-run，必须先确保返回内容脱敏，只允许统计摘要、hard block 统计、分数区间和非敏感 reasons 示例，不允许返回完整邮箱、user id、opening line 或可反推出身份的信息。

## 7. 第六阶段 I 补充：真实候选池 dry-run 已实现但不写库

第六阶段 I 已实现 `dry-run-real` 的服务端路径。它可以在通过门禁且配置 server-only key 后读取最小候选池数据，并生成脱敏统计。

当前仍然禁止：

- 普通用户调用真实候选池读取。
- 前端读取全站 profiles。
- 返回完整邮箱。
- 返回真实 user id。
- 返回 opening line。
- 写入 `matches`。
- 读取 `contact_consents`。

输出仅用于人工审查真实候选池规模、hard block 分布、草案数量、分数范围和非敏感 reasons 示例。

## ???? J??? matches ????

????? dry-run ????????????????????????? J ??? matches payload ????? prewrite review???????????????????

?????

- `commit-real` ????
- ????? user id ??????
- ??????opening line?token?session?
- ???????
- ????????????????????? dry-run ??? 0 ???????? payload summary?

