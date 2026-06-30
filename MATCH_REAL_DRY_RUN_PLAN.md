# 莲心来信真实候选池 dry-run 方案

## 1. 真实 dry-run 的目标

真实 dry-run 的目标不是立刻写入 `matches`，而是在受控服务端流程中验证候选池读取、过滤、评分和生成草案是否合理。

未来 dry-run 应做到：

- 读取真实 `profiles` / `mbti_results` / `preferences`。
- 运行现有评分模块和 match 生成器。
- 只返回统计摘要和脱敏草案。
- 不写入 `matches`。
- 不写入 `match_decisions` / `contact_consents`。
- 不返回完整邮箱、opening line、token、session 或 JWT。

## 2. 为什么需要 server-only 权限

当前 RLS 只允许普通用户读取自己的资料。真实候选池需要跨用户读取资料，因此不能放在普通前端完成。

必须使用 server-only 受控流程的原因：

- 普通前端不能读取全站候选池。
- 浏览器不应看到其他用户完整资料。
- 前端不能决定 match 写入结果。
- 高权限 key 不能进入客户端 bundle。
- 真实生成前必须由服务端再次执行 hard filter。

## 3. dry-run 返回内容必须脱敏

允许返回：

- 总候选数。
- eligible 数量。
- hard block 统计。
- 生成草案数量。
- 分数区间。
- 非敏感 reasons 示例。
- 匿名化或标签化的草案编号。

不允许返回：

- 完整邮箱。
- user id。
- opening_line。
- token / session / JWT。
- 可反推出个人身份的信息。
- 完整个人简介或完整理想 TA 文本。

## 4. 真实 dry-run 必须再次执行 hard filter

真实 dry-run 即使不写数据库，也必须执行与真实生成一致的 hard filter：

- 只匹配异性。
- profile 未完成用户排除。
- paused 用户排除。
- block 关系排除。
- 近期已匹配用户排除。
- 不生成同性 match。
- 不生成自己与自己的 match。
- 不生成性别缺失或未知用户的 match。

其中“只匹配异性”是 hard filter，不是偏好加权，也不能被 `preferred_gender` 覆盖。

## 5. 第六阶段 H 当前边界

本阶段只新增 server-only 高权限占位和安全检查：

- `.env.example` 新增 `SUPABASE_SERVICE_ROLE_KEY=` 空占位。
- 当前没有读取或修改 `.env.local`。
- 当前没有真实使用高权限 key。
- 当前没有创建高权限 Supabase client。
- 当前没有读取真实候选池。
- 当前没有写入 `matches`。

## 6. 下一阶段建议

- 第六阶段 I：实现真实 dry-run 候选池读取，但只返回脱敏统计，不写 `matches`。
- 第六阶段 J：人工审查 dry-run 输出后，再考虑真实写入 `matches`。
- 进入真实写入前，应补充审计日志、回滚策略和最小权限说明。

## 7. 第六阶段 I：真实 dry-run 路径实现记录

本阶段实现了真实候选池 dry-run 的服务端路径，但仍然不写入 `matches`。

当前行为：

- `mode: "dry-run-real"` 必须先通过 `MATCH_GENERATION_ADMIN_SECRET` 门禁。
- 必须存在 server-only `SUPABASE_SERVICE_ROLE_KEY` 才会尝试读取候选池。
- 读取范围仅限 `profiles`、`mbti_results`、`preferences`、`blocks`、`match_pauses`、`matches`。
- 不读取 `contact_consents`。
- 不读取或返回 `opening_line`。
- 不返回完整邮箱。
- 不返回真实 user id。
- 不写入 `matches`。
- 返回内容仅为脱敏统计、匿名 draft 标签、分数和非敏感 reasons。

真实 dry-run 仍必须遵守 hard filter，包括只匹配异性、排除 paused、block、近期已匹配和资料未完成用户。

## ???? J???? payload ???????

??? `lib/matching/match-payload.ts` ? `lib/matching/prewrite-review.ts`???????? `matches` ????????? payload??????????????

- `commit-real` ?????? `MATCH_WRITE_DISABLED_PENDING_REVIEW`?
- payload ????? `week_key`?`user_a_id`?`user_b_id`?`status`?`score`?`reasons`?
- payload ????????opening line?token?session ? contact consent ???
- ??????? prewrite review????? pair???????????? reasons ? forbidden keys?
- ???????? hard filter?payload ???????????????????

## ???? K????????? seed ??

????? `supabase/drafts/004_synthetic_matching_test_seed.sql`?????????????????????????????? `dry-run-real` ?????? 0 ??????

?????????

- seed ??? `profiles` / `mbti_results` / `preferences`?
- seed ??? `matches`?
- seed ????????????
- seed ????????
- seed ???????????? UUID????????????
- `generatedDraftCount=0` ????????????????????
- ???????? hard filter????????

???? `SYNTHETIC_MATCH_TESTING_GUIDE.md`?????? Supabase Authentication ????????????? seed ????????????????? `dry-run-real`??????????????? Auth ????? seed ??????????? `generatedDraftCount >= 1`????? `matches` ????????

## Phase 6L: preview-real-write

`preview-real-write` is a read-only bridge between `dry-run-real` and a future write path. It constructs future `matches` payloads in memory, then runs prewrite review. It does not write to the database.

Allowed output remains sanitized:

- total profiles, complete profiles, eligible users
- generated draft count and payload count
- prewrite review pass/fail and issue counts
- score range and up to three non-sensitive reasons
- next action text stating that `commit-real` remains disabled

It must not return email, raw user id, opening line, tokens, sessions, or contact consent content.

## Phase 6M-0: write remains disabled after preview

The successful real dry-run and payload preview are not authorization to write `matches`. Phase 6M-0 only adds the manual confirmation plan. `commit-real` still returns `MATCH_WRITE_DISABLED_PENDING_REVIEW`.

A future single write must be restricted to one synthetic test pair and must be preceded by `preview-real-write` plus prewrite review.

## Phase 6M-1 relation to dry-run

`commit-real` now reuses the real dry-run path internally when all gates are enabled, so future writes cannot bypass candidate generation, payload construction, or prewrite review. This stage did not execute the write path.

`dry-run-real` and `preview-real-write` remain read-only and continue to be the required checks before any later M-2 manual write.

## Phase M-2a insert failure diagnostic note

The first `commit-real` attempt failed before inserting a row. M-2a does not retry. It only improves sanitized diagnostics and aligns the future insert shape with the current `matches` schema.

If another insert failure occurs, the response should include `dbCode` when available and a fixed `dbHint` such as `DB_COLUMN_OR_SCHEMA_MISMATCH`, `DB_CHECK_CONSTRAINT`, or `DB_PERMISSION_OR_RLS`, without exposing raw SQL or user data.

## Phase M-2/M-3 note

The dry-run and preview path led to one successful synthetic test write. Do not repeat commit-real as a normal workflow. M-3 cleanup should remove the single test match and synthetic candidate data only after manual id confirmation.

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
