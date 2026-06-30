# 莲心来信真实匹配生成权限方案

## 1. 为什么不能让普通前端直接生成 match

真实匹配生成需要读取较多用户资料，并最终写入 `matches`。这一步不能交给普通浏览器端完成，原因是：

- 普通用户不能读取全站 `profiles` / `mbti_results` / `preferences`。
- 不能把候选池暴露给浏览器，否则会泄露其他用户资料和匹配边界。
- 不能让前端决定 `matches` 写入，否则用户可以伪造候选、分数或理由。
- 不能把高权限服务端密钥暴露到客户端。
- 不能让普通用户绕过拉黑、暂停、近期已匹配、异性匹配等 hard filter。

因此，真实 match 生成必须在受控服务端流程中完成，普通前端只应读取自己参与的 match 结果。

## 2. 可选方案对比

### 方案 A：人工 SQL / 后台手动生成

优点：

- 早期内测最安全、最可控。
- 可以人工检查候选、理由和边界。
- 不需要马上引入高权限自动化流程。

缺点：

- 效率低。
- 不适合长期运营。
- 容易依赖人工步骤，需要严格记录。

适用阶段：当前阶段。推荐继续用于小范围验证。

### 方案 B：受控 server route 生成

要求：

- 只能在服务端运行。
- 必须有严格管理员校验。
- 如果未来使用 privileged key，只能 server-only。
- 该 key 绝不能以 `NEXT_PUBLIC_` 开头。
- 该 key 绝不能返回给前端、写入日志或提交仓库。
- 需要生成日志和审计记录。
- 写入 `matches` 前必须重新运行 hard filter。

适用阶段：小规模内测后。

### 方案 C：Supabase RPC / SECURITY DEFINER

优点：

- 可以把生成逻辑封装在数据库侧。
- 可通过数据库权限控制入口。

风险：

- RLS、函数权限、调用者身份都更复杂。
- 需要单独审查函数是否会泄露候选池、邮箱或 opening line。
- 一旦写错，可能绕过现有前端和 API 安全边界。

适用阶段：后续成熟阶段。当前不建议直接上。

## 3. 推荐路线

当前推荐：

- 短期：继续使用人工测试 match / 受控开发者操作。
- 中期：设计 server-only 受控生成 API，先做 dry-run，只返回将要生成的草案，不写库。
- 长期：再考虑管理员后台、审计日志、定时生成和更完整的回滚能力。

## 4. 服务端生成 API 必须满足

未来真实生成 API 至少需要满足：

- 不能被普通用户调用。
- 不能接受前端传来的候选列表作为信任来源。
- 不能接受前端传来的 `user_id` 作为写入依据。
- 不能生成同性匹配。
- 不能匹配性别缺失、未知或非预期值的用户。
- 不能匹配暂停用户。
- 不能匹配 block 关系。
- 不能重复生成近期已匹配关系。
- 写入 `matches` 前必须再次运行 hard filter。
- `reasons` 不得包含敏感信息。
- 不写入完整邮箱。
- 不写入 `opening_line`。
- 不返回 token、session、JWT 或内部密钥。

## 5. 环境变量安全规则

如果未来引入 server-only privileged key：

- 只能放在本地 `.env.local` 或部署平台的服务端环境变量中。
- 变量名不能以 `NEXT_PUBLIC_` 开头。
- 不能提交真实 key。
- `.env.example` 只能写空占位和说明。
- 不能在日志里打印 key。
- 不能在浏览器 bundle 中引用。
- 不能通过 API response 返回。

## 6. 当前 generate API 状态

当前 `app/api/matching/generate/route.ts` 仍然是安全占位：

- 不读取候选池。
- 不读取全站 profiles。
- 不写入 `matches`。
- 不返回其他用户资料。
- 不返回 email / opening line。
- 不返回 token/session/JWT。
- 不做真实匹配生成。

它的作用是明确未来入口位置，同时阻止误调用和误写库。

## 7. 下一步建议

- 第六阶段 F：只设计 server-only env 占位和检查脚本，不写真实 key。
- 第六阶段 G：开发受控生成 API 的 dry-run 模式，只返回将要生成的草案，不写数据库。
- 第六阶段 H：人工确认 dry-run 后，再考虑真实写入 `matches`。

## 8. 第六阶段 F：server-only 门禁占位与 fixture dry-run

本阶段在不读取真实候选池、不写入数据库的前提下，补充了未来受控生成需要的最小门禁准备。

已完成：

- `.env.example` 新增 `MATCH_GENERATION_ADMIN_SECRET=` 空占位。
- 该变量不以 `NEXT_PUBLIC_` 开头，只能用于未来服务端受控生成。
- 当前没有写入真实 secret，也没有读取或修改 `.env.local`。
- `app/api/matching/generate` 继续默认拒绝真实生成。
- 当请求体为 `{ "mode": "dry-run-fixture" }` 时，只使用内置假数据运行 `generateMatchDrafts`。
- fixture dry-run 不读取数据库、不读取全站 profiles、不写入 `matches`。
- dry-run 返回内容只包含模拟标签、分数和非敏感理由。

安全边界继续保持：

- 当前不使用 service_role。
- 当前不连接 Supabase 数据库生成 match。
- 当前不返回 email / opening line / token / session / JWT。
- 当前不让普通前端控制候选池或写入结果。
- 只匹配异性仍然是 hard filter，真实写入前未来也必须再次校验。

下一步建议：第六阶段 G 先设计真实候选池读取的 server-only 权限审查，仍然只做 dry-run，不写库。

## 9. 第六阶段 G：generate API 门禁加固与候选池读取审查

本阶段继续保持不读取真实候选池、不写入数据库，只加固未来真实生成入口的服务端门禁。

已完成：

- 新增 `lib/matching/generation-gate.ts`。
- `dry-run-fixture` 现在必须通过 `x-lianxin-match-admin-secret` header 门禁。
- 门禁只读取 `process.env.MATCH_GENERATION_ADMIN_SECRET`，不读取 `.env.local` 文件内容。
- 如果 `MATCH_GENERATION_ADMIN_SECRET` 未配置，返回 `MATCH_GENERATION_ADMIN_SECRET_NOT_CONFIGURED`。
- 如果 header 不匹配，返回 `MATCH_GENERATION_UNAUTHORIZED`。
- 即使门禁通过，本阶段也只运行 fixture dry-run，不读取真实候选池，不写入 `matches`。
- 新增 `MATCH_CANDIDATE_POOL_SECURITY_REVIEW.md`，记录真实候选池读取权限审查。

当前仍然不会：

- 使用 service_role。
- 读取真实全站 `profiles`。
- 连接 Supabase 数据库生成 match。
- 写入 `matches`、`match_decisions` 或 `contact_consents`。
- 返回真实 email / opening line / token / session / JWT。

只匹配异性仍然是 hard filter。未来真实写入 `matches` 前必须再次执行该规则，不能由偏好字段覆盖。

下一步建议：第六阶段 H 设计真实 dry-run 候选池读取方案，但仍先不写库。

## 10. 第六阶段 H：server-only 高权限占位与真实 dry-run 准备

本阶段只为未来真实候选池 dry-run 做安全准备，不读取真实候选池，不写入 `matches`。

已完成：

- `.env.example` 新增 `SUPABASE_SERVICE_ROLE_KEY=` 空占位。
- 该变量仅限未来服务端受控匹配生成流程使用。
- 该变量绝不能暴露给前端，不能以 `NEXT_PUBLIC_` 开头。
- 新增 `lib/supabase/privileged-env.ts`，只提供安全状态检查，不创建 Supabase client。
- 新增 `MATCH_REAL_DRY_RUN_PLAN.md`，说明真实 dry-run 只能返回脱敏统计和非敏感草案。
- 新增 `scripts/check-privileged-env-safety.mjs`，检查高权限占位和客户端引用风险。

当前仍然不会：

- 读取或修改 `.env.local`。
- 真实使用 service role key。
- 创建高权限 Supabase client。
- 连接 Supabase 数据库读取全站候选。
- 写入 `matches`。
- 返回真实 email / opening line / token / session / JWT。

只匹配异性仍然是 hard filter。下一步如果进入第六阶段 I，只能先做真实候选池 dry-run，并且只返回脱敏统计，不写库。

## 11. 第六阶段 I：真实候选池 dry-run 安全边界

本阶段新增真实候选池 dry-run 路径，但该路径仍然是只读、脱敏、受控的。

安全要求已落实为：

- 需要 `MATCH_GENERATION_ADMIN_SECRET` 门禁。
- 需要 server-only `SUPABASE_SERVICE_ROLE_KEY` 配置。
- 不读取 `.env.local` 文件内容。
- 不打印 key。
- 不返回 key。
- 不读取 `contact_consents`。
- 不返回 email / user_id / opening_line / token / session / JWT。
- 不写入 `matches`。
- 不修改 `/match` 页面。

如果 service key 未配置，`dry-run-real` 返回 `SUPABASE_SERVICE_ROLE_KEY_NOT_CONFIGURED`。这不是错误状态，而是提醒当前尚未启用真实候选池 dry-run。

## ???? J??????????

????????????????????`/api/matching/generate` ?? `commit-real` ????????????? `MATCH_WRITE_DISABLED_PENDING_REVIEW`?????????????????

?????????

- ?????????????
- ?? payload ????????opening line?token?session?
- ??? `contact_consents`?
- ??? `matches`?`match_decisions`?`contact_consents`?
- `reasons` ?????????????????
- ???????????????? hard filter ????

## ???? K??????????????

???? K ??????????? seed ?????????????

?????

- seed ???? `supabase/drafts/004_synthetic_matching_test_seed.sql`??? `supabase/migrations`?
- seed ? upsert `profiles` / `mbti_results` / `preferences`?
- seed ??? `matches`????????????????????????????
- seed ?????????? UUID???????????
- ???????? Supabase Authentication ???????????????????
- ???????????????????????????? hard filter?
- ? seed ????? `dry-run-real` ??????????? 0 ???????????????

?????????? dry-run ????????? `matches` ??????? `commit-real` ?????????????

## Phase 6L security note

`preview-real-write` is intentionally read-only. It may build payloads in memory and run prewrite review, but it must not call `.from("matches").insert`, SQL `insert into matches`, or any contact-consent read path.

The preview response must stay sanitized: no email, no raw user id, no opening line, no token/session/JWT, and no contact exchange content. `commit-real` remains disabled even when the admin gate passes.

Real writing can only be discussed after manual review confirms that server-only secrets stay server-only, payloads contain only allowed `matches` fields, reasons are non-sensitive, pairs are unique, and the opposite-gender hard filter is still enforced.

## Phase 6M-0: final gate before any write implementation

Phase 6M-0 keeps real writes disabled and documents the final gate. A future write path must require `MATCH_WRITE_COMMIT_ENABLED=true`, `MATCH_WRITE_ALLOWED_TEST_USER_IDS`, and the confirmation phrase `CONFIRM_SINGLE_SYNTHETIC_MATCH_WRITE`.

The route must not trust front-end identifiers or week keys, must not batch write, and must never include email, opening_line, token, session, or contact exchange content in the payload. The opposite-gender hard filter remains mandatory.

## Phase 6M-1 security note

The single synthetic write helper exists for a future manual test only. It is server-only, accepts one already reviewed payload, validates the allowed test pair again, inserts only `matches`, and verifies exactly one row after insert. It does not write decisions or contact exchange data.

The default gate is still closed through `MATCH_WRITE_COMMIT_ENABLED`. Without that explicit server-side flag, `commit-real` returns `MATCH_WRITE_DISABLED_PENDING_REVIEW`.

## Phase M-2a safe insert diagnostics

`MATCH_WRITE_INSERT_FAILED` must remain safe to inspect. The route may return `dbCode` and `dbHint`, but must not return raw errors, SQL, payloads, email, user id, opening line, token, or session data.

The future insert payload is restricted to existing `matches` fields only. `score` is integer-aligned before insert and `reasons` remains JSON-compatible. Do not retry `commit-real` until `preview-real-write` passes again.

## Phase M-2/M-3 security status

M-2 proved the single-write path once. Keep batch writes disabled, keep ordinary front-end access disabled, and disable server-only write env after the test.

M-3 cleanup must be constrained by `MATCH_ID_HERE` plus the two synthetic UIDs. It must not delete Auth users and must not touch real user data.

## Phase M-3 cleanup completed

M-3 cleanup has been completed and this synthetic test loop is closed. The single test `matches` row was deleted, synthetic `profiles` / `mbti_results` / `preferences` rows were removed, and Supabase Auth users were not deleted.

Current safety state remains:

- bulk write is not open
- normal frontend cannot trigger real writes
- `commit-real` should remain default-closed
- service_role must remain server-only
- opposite-gender matching remains a hard filter
- responses must not include email / user_id / opening_line

Stable marker: PHASE_M3_CLEANUP_COMPLETED.

## Phase 7A beta readiness safety closure

Phase 7A begins the pre-beta safety closure for a very small familiar-student test group. The beta scope is limited to login, profile, MBTI, preferences, page flow, copy comprehension, and feedback entry verification.

Current safety state:

- beta may be prepared only for 2 to 5 familiar real classmates
- batch real match writing is not open
- normal frontend cannot trigger real writes
- `commit-real` remains default-closed
- service_role should not stay enabled and must remain server-only
- opposite-gender matching remains a hard filter
- responses must not include email / user_id / opening_line
- Phase 7B should handle page-level beta notices and final manual regression

Stable marker: PHASE_7A_BETA_READINESS_STARTED.
## 第七阶段 B：页面级内测提示

第七阶段 B 已新增页面级内测提示。内测用户进入页面时会看到当前是内测版、非山东理工大学官方平台、不建议填写过度隐私内容、匹配功能仍在受控测试中的说明。

建议反馈入口用于收集内测反馈，包括登录、资料、MBTI、偏好、页面文案和 bug。当前仍不开放批量真实匹配，不开放普通前端真实写入，`commit-real` 仍默认关闭，service_role 不应长期启用，异性匹配 hard filter 仍保留。

Stable marker: PHASE_7B_BETA_UI_NOTICE_ADDED.
## 第七阶段 D：人工回归通过与熟人内测材料

第七阶段 C 已人工回归通过。已检查 `/login`、`/email-help`、`/profile`、`/mbti`、`/preferences`、`/account`、`/match`、`/privacy`、`/rules` 和顶部导航建议反馈入口，当前未发现阻塞内测的问题。

第七阶段 D 已准备熟人内测邀请与反馈材料。当前可以进入 2～5 人熟人内测，但仍不是正式上线。内测只验证登录、资料填写、MBTI、偏好、页面流程、文案理解和反馈入口。

当前仍不开放批量真实匹配，不开放普通前端真实写入，`commit-real` 仍默认关闭，service_role 不应长期启用，异性匹配 hard filter 仍保留。

Stable marker: PHASE_7C_MANUAL_REGRESSION_PASSED.
Stable marker: PHASE_7D_BETA_INVITATION_READY.
