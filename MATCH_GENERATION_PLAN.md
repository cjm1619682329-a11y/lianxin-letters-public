# 真实匹配生成方案设计

## 1. 目标

第六阶段目标是设计真实 match 生成流程，但暂不实现真实算法代码。

未来真实匹配生成应做到：

- 从 `profiles`、`mbti_results`、`preferences` 读取用户资料。
- 根据偏好和基础兼容度计算候选匹配。
- 将生成结果写入 `matches` 表。
- 每个用户每个周期最多获得有限数量匹配。
- 保留人工审核、开发者触发或管理员受控生成空间。
- 不把完整邮箱、联系方式或敏感偏好文本写入 `matches`。
- 继续由 `contact_consents` / `contact-mutual` 控制联系方式展示。

## 2. 数据来源

真实匹配生成可参考以下数据：

- `profiles`
  - 基础资料、学院、年级、身高、兴趣标签、相处场景、聊天节奏、个人简介等。
- `mbti_results`
  - MBTI 类型与维度分数。
- `preferences`
  - 目标性别、身高范围、学院/年级接受度、关系期待、理想中的 TA 等。
- `blocks`
  - 排除拉黑关系。
- `match_pauses`
  - 排除暂停匹配用户。
- existing `matches`
  - 避免近期重复匹配。
- `match_decisions`
  - 参考历史 stop / continue 决策，避免反复打扰。

## 3. 排除规则

真实生成前，应先过滤掉明显不应参与匹配的用户：

- 未完成 profile 的用户不参与。
- 未完成 MBTI 的用户可暂缓参与，或后续作为低优先级候选。
- 已暂停匹配的用户不参与。
- 被封禁或限制匹配的用户不参与。
- 拉黑关系双方不匹配。
- 同一用户不能匹配自己。
- 近期已经匹配过的双方不重复匹配。
- 已经处于 continuing 关系中的用户暂不进入新匹配。
- 不满足明确硬性偏好的候选应排除。
- 年龄、年级、学院等弱偏好可先降权，不建议全部硬筛。

## 4. 评分维度

第一版真实评分可以保持可解释、克制，不做复杂 AI 推荐。

建议维度：

- 双方偏好匹配。
- MBTI 兼容度或破冰参考。
- 兴趣标签重合。
- 喜欢的相处场景重合。
- 聊天节奏偏好重合。
- 年级、学院、身高等偏好匹配。
- 当前交友期待是否接近。
- 个人简介与理想中的 TA 的文本相似度后续再做，初期可不实现。

评分注意事项：

- 不要把用户做成商品化评分。
- 不要输出“你符合对方要求”这类文案。
- `matches.reasons` 只保存自然、非敏感、可展示的匹配理由。
- 不要把完整 `ideal_partner_description` 或完整 `bio` 写入 `matches.reasons`。

## 5. 生成策略

### 方案 A：手动生成

适合早期内测。

流程：

1. 开发者或管理员在受控环境触发生成。
2. 服务端读取候选用户。
3. 执行过滤与评分。
4. 写入 `matches`。
5. 人工检查生成结果是否合理。
6. 再开放给测试用户查看。

优点：

- 风险可控。
- 方便早期调参。
- 适合小范围测试。

缺点：

- 需要人工触发。
- 不适合长期运营。

### 方案 B：定时生成

适合后续稳定阶段。

流程：

1. 每周固定时间触发。
2. 自动排除暂停、拉黑、已 continuing 用户。
3. 为每个活跃用户生成有限数量 match。
4. 写入 `matches`。
5. 保留日志与异常告警。

优点：

- 更接近产品目标。
- 每周节奏稳定。

缺点：

- 需要更完整的权限、日志、回滚和异常处理。
- 需要更严格的隐私审查。

## 6. 安全边界

- 普通用户不能 insert/update/delete `matches`。
- 生成 match 的服务端流程不能暴露 service_role 到前端。
- 如果使用 service_role，只能放在服务端受控任务中，并且不能出现在浏览器代码、日志或公开仓库。
- 不能把完整邮箱写进 `matches`。
- 不能把 QQ、微信、手机号写入 match 数据。
- `matches.reasons` 只能写非敏感匹配理由。
- `contact_consents` 仍然控制联系方式展示。
- 对方完整邮箱和 opening line 仍必须通过 `contact-mutual` 安全接口/RPC 展示。
- 举报、拉黑、暂停匹配必须在候选过滤阶段生效。

## 7. 第六阶段建议拆分

- 6B：新增纯 TypeScript 匹配评分模块，不写数据库。
- 6C：新增匹配候选读取 API 草案，不返回敏感信息。
- 6D：新增受控 match 生成 API，仅开发/管理员可用。
- 6E：小范围生成测试 match。
- 6F：`/match` 页面真实 match 回归测试。

## 8. 暂时不做

- 不做复杂 AI 推荐。
- 不接站内聊天。
- 不生成无限滑动列表。
- 不自动公开联系方式。
- 不把完整邮箱写入 match reasons。
- 不做公开大规模上线。
- 不做照片上传或 Storage。

## 9. 进入实现前的判断标准

只有当 `contact-mutual` 安全展示路径确认、举报/拉黑/暂停匹配能进入过滤规则、普通用户无法写入 `matches`，并且生成流程不会泄露联系方式时，才适合进入真实 match 生成实现阶段。

## 10. 第六阶段 B：纯 TypeScript 匹配评分模块

本阶段已新增纯函数式匹配评分模块，作为后续真实匹配生成的前置准备。

新增范围：

- `lib/matching/types.ts`：定义 `MatchingProfile`、`MatchingMbtiResult`、`MatchingPreferences`、`MatchingUserInput`、`MatchScoreResult` 等纯输入/输出类型。
- `lib/matching/scoring.ts`：提供 `isCandidateEligible`、`scoreCandidatePair`、`rankCandidates`。
- `scripts/check-match-scoring.mjs`：提供本地样例校验，不连接数据库，不读取 `.env.local`。

当前评分模块只接收已经准备好的对象，不读取 Supabase、不读取 localStorage、不调用 API，也不会写入 `matches`。

评分维度保持 100 分制：

- 偏好匹配：30 分，包含性别、年级、学院、身高、是否接受不同学院/同年级、照片偏好等。
- 兴趣与校园生活重合：25 分，包含兴趣标签、喜欢的相处场景、聊天节奏/活动偏好。
- MBTI 兼容度：20 分，只作为温和破冰参考，不做绝对判断。
- 关系目标与相处方式：15 分，参考当前交友期待、聊天节奏和见面偏好。
- 资料完整度与稳定性：10 分，参考资料完成状态、个人简介、理想中的 TA、兴趣标签完整度。

硬性过滤规则包括：

- 不能匹配自己。
- profile 未完成的用户不参与。
- 已暂停匹配的用户不参与。
- 双方存在 block 关系时不匹配。
- 近期已匹配过的候选暂不重复匹配。
- 明确性别偏好不匹配时过滤。
- 明确不接受不同学院且双方不同学院时过滤。

安全边界：

- `reasons` 只能输出非敏感、温和、可展示的理由。
- 不输出完整邮箱、user id、token、session。
- 不输出完整 `ideal_partner_description` 或完整个人简介。
- 不生成真实 matches。
- 不影响当前 `/match` 页面和 mock/localStorage fallback。

下一步建议是第六阶段 C：把数据库中的 `profiles`、`mbti_results`、`preferences` 转换为评分输入对象，但仍不写入 `matches`。
## 11. 异性匹配硬性规则补充

莲心来信当前阶段的真实匹配生成只支持异性匹配，这是生成 `matches` 前必须执行的硬性过滤规则，而不是评分项。

规则要求：

- `currentUser.profile.gender` 与 `candidate.profile.gender` 必须是一男一女。
- 如果双方为同性，直接返回 `eligible:false`，不进入后续评分。
- 如果任一方性别为空、未知、未填写或不是当前预期值，暂不参与真实匹配。
- `preferred_gender` 不能覆盖这条硬性规则；即使偏好字段允许其他值，最终候选过滤仍必须遵守异性匹配。
- 被过滤的候选不生成推荐理由，不写入 `matches`。

代码侧已在纯评分模块中把该规则放入 hard filter，并在样例校验中增加同性候选，确认其 `eligible:false`。
## 12. 第六阶段 C：数据库行转换层与候选读取边界

本阶段已新增数据库行到评分输入对象的纯转换层，作为后续真实匹配生成前的字段对齐准备。

新增范围：

- `lib/matching/db-adapter.ts`：把 `profiles`、`mbti_results`、`preferences` 行转换为 `MatchingUserInput`。
- `scripts/check-match-db-adapter.mjs`：用假数据验证数据库行转换后可以进入评分模块。
- `app/api/matching/candidates/route.ts`：候选读取安全边界草案，只验证当前 session 和当前用户完成状态，不暴露候选池。

当前仍然不会：

- 读取全站 `profiles`。
- 返回候选列表。
- 生成真实 `matches`。
- 写入 `matches`、`match_decisions` 或 `contact_consents`。
- 使用 service_role。
- 绕过 RLS。

候选池安全原则：

- 普通用户不能通过前端 API 拉取全站资料。
- 真实候选池必须由后续受控服务端生成流程处理。
- 当前 RLS 只允许用户读写自己的 profile / MBTI / preferences，不应为了前端候选读取而放宽。
- `app/api/matching/candidates` 当前只返回 `CANDIDATE_POOL_REQUIRES_CONTROLLED_GENERATION`，提醒后续需要受控生成。

异性匹配规则继续保持 hard filter：

- 当前阶段莲心来信只支持异性匹配。
- 性别缺失、未知或非预期值时，暂不参与真实匹配。
- `preferred_gender` 不能覆盖该规则。
- 不满足该规则时直接 `eligible:false`，不进入评分，也不写入 `matches`。

下一步建议是第六阶段 D：设计受控 match 生成 API。该阶段仍需先做安全审查，再决定是否使用 server-only privileged key；任何 privileged key 都不能进入前端。
## 13. 第六阶段 D：纯 match 生成器与受控生成入口占位

本阶段新增纯 match 生成器，用于把内存中的 `MatchingUserInput[]` 转成候选 match 草案，但仍然不读写数据库。

新增范围：

- `lib/matching/generator.ts`：提供 `generateMatchDrafts` 与 `generateMatchesForUser`。
- `app/api/matching/generate/route.ts`：受控生成 API 安全占位，当前只返回拒绝状态，不读取候选池，不写入 `matches`。
- `scripts/check-match-generation.mjs`：本地模拟生成校验，不读取 `.env.local`，不连接数据库。

当前生成器行为：

- 只调用 `scoreCandidatePair` 等纯评分函数。
- 只输出 `eligible:true` 的候选。
- 默认同一轮中每个用户最多进入一个 match，可通过 options 调整。
- 不生成重复 pair。
- 不输出完整邮箱、token、session、opening line 或完整联系方式。
- 不访问 Supabase，不访问 localStorage，不调用 fetch。

继续保留的硬性边界：

- 当前阶段只支持异性匹配。
- 同性、性别缺失、未知性别都不会生成 match 草案。
- profile 未完成、暂停匹配、存在 block、近期已匹配的 pair 不会进入草案。
- `preferred_gender` 不能覆盖异性匹配 hard filter。

`/api/matching/generate` 当前只是未来入口位置，不执行真实生成。真实生成 `matches` 仍需第六阶段 E 继续设计权限方案，再决定是否引入 server-only privileged key 或 RPC。
## 14. 第六阶段 E：受控生成权限方案与生成 API 门禁

本阶段完成真实 match 生成的权限方案设计，并继续保持 generate API 为安全占位。

新增文档：

- `MATCH_GENERATION_SECURITY_PLAN.md`

核心结论：

- 普通前端不能读取全站 `profiles` / `mbti_results` / `preferences`。
- 普通前端不能决定 `matches` 写入。
- 候选池不能暴露给浏览器。
- 高权限服务端密钥不能进入客户端，也不能以 `NEXT_PUBLIC_` 开头。
- 当前推荐继续使用人工测试 match / 受控开发者操作。
- 后续如果要做自动生成，应先实现 server-only dry-run，只返回草案，不写数据库。

`app/api/matching/generate` 当前仍然只返回安全占位结果，不读取候选池、不写 `matches`、不返回其他用户资料。

真实生成前必须再次执行 hard filter，包括：

- 只匹配异性。
- 不匹配暂停用户。
- 不匹配 block 关系。
- 不重复生成近期已匹配关系。
- 不写入完整邮箱或 opening line。
- `reasons` 只保存非敏感理由。

下一步建议是第六阶段 F：只设计 server-only env 占位和检查脚本，不写真实 key。

## 15. 第六阶段 F：server-only 门禁占位与 dry-run 预演

本阶段新增 server-only 生成门禁占位和 fixture dry-run 能力，但仍不生成真实 `matches`。

新增范围：

- `.env.example`：新增 `MATCH_GENERATION_ADMIN_SECRET=` 空占位，明确只能用于未来服务端受控生成，不能暴露给前端。
- `lib/matching/generation-fixtures.ts`：提供本地假数据，用于 dry-run 和安全检查。
- `app/api/matching/generate/route.ts`：默认继续拒绝真实生成；仅在 `mode: "dry-run-fixture"` 时使用假数据返回预演结果。
- `scripts/check-match-generation-dry-run.mjs`：验证 fixture dry-run 不生成同性匹配、每个用户默认最多一个 match、分数在 0-100、理由不含敏感信息。
- `scripts/check-match-generation-security.mjs`：检查 env 占位、generate route 门禁、fixture 敏感信息和异性 hard filter。

当前仍然不会：

- 读取真实候选池。
- 读取全站 `profiles`。
- 写入 `matches`。
- 使用 service_role。
- 返回真实邮箱、opening line、token、session 或 JWT。
- 影响 `/match` 页面现有 mock fallback。

只匹配异性仍然是 hard filter。fixture 中包含同性、暂停、资料未完成、拉黑、近期已匹配等场景，用于确保后续真实生成前的边界不会被弱化。

下一步建议是第六阶段 G：设计真实候选池读取的 server-only 权限审查，仍先 dry-run，不写库。

## 16. 第六阶段 G：真实候选池读取权限审查

本阶段加固了 generate API 的 server-only 门禁，并补充真实候选池读取权限审查，但仍然不读取真实候选池、不写入数据库。

新增范围：

- `lib/matching/generation-gate.ts`：集中处理 `MATCH_GENERATION_ADMIN_SECRET` 门禁。
- `scripts/check-match-generation-gate.mjs`：检查门禁、generate route 和 hard filter 安全边界。
- `MATCH_CANDIDATE_POOL_SECURITY_REVIEW.md`：说明为什么当前不能让普通前端读取全站候选池。

当前 `dry-run-fixture` 行为：

- 必须携带 `x-lianxin-match-admin-secret` header 并通过门禁。
- 如果门禁未配置或不通过，直接返回安全错误。
- 通过后仍只运行内置假数据 fixture。
- 不读取真实 `profiles` / `mbti_results` / `preferences`。
- 不写入 `matches`。

真实候选池读取仍需后续审查。普通用户不能读取全站资料，真实生成必须走 server-only 受控流程，并在写入前再次执行只匹配异性、暂停、拉黑、近期已匹配等 hard filter。

下一步建议是第六阶段 H：设计真实候选池读取的 dry-run 方案，仍然先不写库。

## 17. 第六阶段 H：真实候选池 dry-run 方案准备

本阶段新增真实候选池 dry-run 方案文档和 server-only 高权限占位安全检查，但仍然不读取真实候选池、不写入数据库。

新增范围：

- `.env.example`：新增 `SUPABASE_SERVICE_ROLE_KEY=` 空占位，明确只能 server-only，不能 `NEXT_PUBLIC_`。
- `lib/supabase/privileged-env.ts`：只提供高权限 env 状态检查，不创建 Supabase client。
- `MATCH_REAL_DRY_RUN_PLAN.md`：设计未来真实 dry-run 的脱敏返回边界。
- `scripts/check-privileged-env-safety.mjs`：检查页面不引用高权限变量、generate route 不创建高权限 client、不读取 profiles、不写 matches。

当前仍然不会：

- 使用真实 service role key。
- 连接 Supabase 数据库读取全站候选。
- 写入 `matches`。
- 修改 `/match` 页面。
- 返回完整邮箱、user id、opening line、token 或 session。

真实 dry-run 的下一步只能返回脱敏统计，包括总候选数、eligible 数量、hard block 统计、草案数量、分数区间和非敏感 reasons 示例。只匹配异性仍然是 hard filter。

## 18. 第六阶段 I：真实候选池 dry-run 只读实现

本阶段实现了 `dry-run-real`，用于未来人工验证真实候选池生成效果，但不会写入数据库。

新增范围：

- `lib/supabase/privileged-server.ts`：server-only 高权限 Supabase client 工厂，未配置 key 时返回安全错误。
- `lib/matching/real-dry-run.ts`：读取最小候选池并输出脱敏统计。
- `scripts/check-real-dry-run-safety.mjs`：扫描真实 dry-run 不读取 `contact_consents`、不返回 email/user_id/opening_line、不写 matches。
- `app/api/matching/generate/route.ts`：新增 `mode: "dry-run-real"`。

`dry-run-real` 返回摘要包括：总 profiles、完成资料数、可参与用户数、暂停用户数、block pair 数、近期 match pair 数、生成草案数、分数区间、hard block 统计和非敏感 reasons 示例。

只匹配异性仍然是 hard filter。下一步建议是在本地配置 server-only key 后，人工测试脱敏输出；通过后再进入真实写入前审查。

## ???? J?payload ??????

???? J ??? matches ?? payload ?????????????????????? `MatchDraft`???? Supabase???? localStorage???? fetch????????

????????????

- `commit-real` ??? `MATCH_WRITE_DISABLED_PENDING_REVIEW`?
- `buildMatchInsertPayload` ???? `oppositeGenderHardFilterVerified`????????????? hard filter?
- `reviewMatchPayloadsBeforeWrite` ?????????????????????
- ???????????????? dry-run??????????

## 20. ???? K????????? seed ??

???? K ?????????????? `matches`??????????? seed ?????????????????? `profiles` / `mbti_results` / `preferences`??????? `dry-run-real` ???? 0 ? match ???

?????

- `supabase/drafts/004_synthetic_matching_test_seed.sql`??????????????????
- `SYNTHETIC_MATCH_TESTING_GUIDE.md`??????????? Auth ??????????? dry-run?
- `scripts/check-synthetic-match-seed.mjs`??? seed ?? migrations ????????????? `matches`?????????????

???

- ???????????????????
- seed ???????????????? UUID?
- ???????? hard filter?seed ???????????????
- ?? `generatedDraftCount=0`???????????????????/??/????????????????????
- ???????????? seed????? `dry-run-real`?

## Phase 6L: payload preview before any real write

Phase 6L adds `preview-real-write`, a controlled preview mode that reuses real dry-run output, builds future insert payloads with `lib/matching/match-payload.ts`, and reviews them with `lib/matching/prewrite-review.ts`.

This stage still does not write `matches`. `commit-real` remains disabled with `MATCH_WRITE_DISABLED_PENDING_REVIEW`. Before any future write, an operator must confirm the week key, active status, score range, non-sensitive reasons, no duplicate pair, no same-user pair, and the opposite-gender hard filter.

The next possible stage is Phase 6M: a single-row real write plan that still requires explicit manual confirmation.

## Phase 6M-0: single-write confirmation plan only

Phase 6M-0 records the manual confirmation plan for a future single synthetic match write. It does not enable writes. `commit-real` remains disabled with `MATCH_WRITE_DISABLED_PENDING_REVIEW`.

Before any future write, the project must pass `preview-real-write` and prewrite review, keep payload count to 1, use only the synthetic test pair, verify previousMatchPairs is 0, and keep the opposite-gender hard filter true. The next possible step is M-1, which may implement a default-disabled single-test write path without executing it.

## Phase 6M-1: default-disabled single synthetic write path

Phase 6M-1 implements the future `commit-real` code path for one synthetic test pair, but the path is closed by default. The route requires `MATCH_WRITE_COMMIT_ENABLED=true`, `MATCH_WRITE_ALLOWED_TEST_USER_IDS`, the confirmation phrase `CONFIRM_SINGLE_SYNTHETIC_MATCH_WRITE`, one generated draft, one reviewed payload, no previous pair, and an allowed synthetic pair before it can call the server-only write helper.

This stage did not execute the route and did not write `matches`. `dry-run-real` and `preview-real-write` remain read-only. Phase 6M-2 is the earliest stage where a single manual test write may be executed.

## Phase M-2/M-3 status

The single synthetic test write has succeeded once and added exactly one `matches` row. This does not permit bulk generation or normal front-end triggering.

The next step is M-3 cleanup: remove the test match and synthetic profile/preference/MBTI rows using a draft SQL file after manually confirming the match id and two synthetic user ids.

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
