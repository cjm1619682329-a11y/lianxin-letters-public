# 第六阶段 M-0：真实写入 matches 前的单条人工确认方案

## 1. 为什么现在不能直接开放真实写入 matches

当前 `dry-run-real` 和 `preview-real-write` 已经能证明候选池读取、生成草案、payload 构造和 prewrite review 可以跑通，但这还不等于可以开放真实写入。

不能直接开放写入的原因：

- `SUPABASE_SERVICE_ROLE_KEY` 权限很高，只能在 server-only 受控流程里使用，不能被普通前端触发。
- 写入 `matches` 会影响真实匹配状态，用户进入 `/match` 后可能会看到真实结果。
- 写错 pair 会污染真实数据，也会影响后续联系方式交换、选择继续了解、举报和拉黑流程。
- 当前仍处于 synthetic test pair 验证阶段，必须先限定单条、限定测试用户、限定人工确认。
- 真实写入前必须确保只匹配异性的 hard filter 仍然生效，不能被偏好字段覆盖。

因此，第六阶段 M-0 只做方案和最终闸门设计，不开放真实写库。

## 2. 第六阶段 K / L 已验证结果

已验证：

- `dry-run-real generatedDraftCount=1`
- `preview-real-write payloadCount=1`
- `preview-real-write reviewPassed=true`
- `oppositeGenderHardFilter=true`
- `dry-run-real` 没有写入 `matches`
- `preview-real-write` 没有写入 `matches`
- `commit-real` 仍然 disabled，并返回 `MATCH_WRITE_DISABLED_PENDING_REVIEW`

这些结果说明生成链路可以进入写入前审查，但仍不能直接写库。

## 3. 第六阶段 M-1 才允许考虑的最小写入条件

未来如果开启真实写入，必须同时满足以下全部条件：

- admin secret 通过。
- service role 只在 server-only helper 中使用。
- 显式环境变量 `MATCH_WRITE_COMMIT_ENABLED=true`。
- 显式环境变量 `MATCH_WRITE_ALLOWED_TEST_USER_IDS` 只包含两个 synthetic 测试用户 UID。
- 请求必须包含确认短语：`CONFIRM_SINGLE_SYNTHETIC_MATCH_WRITE`。
- 只允许 `payloadCount=1`。
- 只允许 synthetic test pair。
- prewrite review 必须 passed。
- `previousMatchPairs` 必须为 0。
- payload 不能包含 email / opening_line / token / session。
- 只能异性匹配的 hard filter 必须为 true。
- `week_key` 必须由服务端生成或服务端固定，不信任前端输入。
- `status` 默认 `active`。
- 写入后必须立即查询 `matches`，验证只新增 1 条。
- 写入后必须关闭 `MATCH_WRITE_COMMIT_ENABLED`。
- 写入后必须注释或移除本地 `SUPABASE_SERVICE_ROLE_KEY`。

## 4. 明确禁止

现阶段和 M-1 之前明确禁止：

- 不允许批量写入。
- 不允许普通前端触发。
- 不允许传任意 `user_id` 写入。
- 不允许写入邮箱、opening_line、contact consent 内容。
- 不允许绕过 `preview-real-write` / prewrite review。
- 不允许把同性匹配作为测试数据。
- 不允许写入 `match_decisions` 或 `contact_consents`。
- 不允许返回 email / user_id / opening_line / token / session / JWT。
- 不允许读取 `contact_consents`。

## 5. 当前最终闸门状态

当前 `commit-real` 必须保持禁用：

```json
{
  "ok": false,
  "code": "MATCH_WRITE_DISABLED_PENDING_REVIEW"
}
```

即使 admin secret 正确，本阶段也不能写入 `matches`。

## 6. 下一步建议

- 第六阶段 M-1：实现单条 synthetic test pair 写入代码路径，但默认 disabled，不执行。
- 第六阶段 M-2：人工执行一次单条测试写入。
- 第六阶段 M-3：清理测试 `matches` / `profiles` / `preferences` / `mbti_results`。

M-1 之前，所有验证都应停留在 `dry-run-real` 和 `preview-real-write`，不得写库。

## 7. Phase M-1 implementation record

Phase M-1 adds the default-disabled single synthetic test pair commit path. This is code preparation only; no real write has been executed.

Current gates before any future write:

- `MATCH_WRITE_COMMIT_ENABLED` must be exactly `true`.
- `MATCH_WRITE_ALLOWED_TEST_USER_IDS` must contain exactly two UUID values.
- The request confirmation must equal `CONFIRM_SINGLE_SYNTHETIC_MATCH_WRITE`.
- The route must regenerate real dry-run output and rebuild the payload server-side.
- `generatedDraftCount` must equal 1.
- payload count must equal 1.
- prewrite review must pass.
- `previousMatchPairs` must equal 0.
- the payload pair must exactly match the two allowed synthetic test users.
- `commit-real` must not trust front-end week keys or user identifiers.

Default state remains closed. If `MATCH_WRITE_COMMIT_ENABLED` is missing or not `true`, `commit-real` returns `MATCH_WRITE_DISABLED_PENDING_REVIEW`.

## 8. Phase M-2a insert failure diagnostic alignment

A first manual `commit-real` attempt returned `MATCH_WRITE_INSERT_FAILED` at `COMMIT_SINGLE_SYNTHETIC_MATCH`, and a recent `matches` check showed no new rows. Do not retry the write immediately.

M-2a adds sanitized diagnostics and schema alignment only:

- insert errors may return `dbCode` and a fixed `dbHint` classification.
- raw Supabase errors, SQL, payloads, email, user ids, opening lines, tokens, and sessions must not be returned.
- the insert record is aligned to the `matches` schema: `week_key`, `user_a_id`, `user_b_id`, `status`, integer `score`, and JSON-compatible `reasons`.
- `score` is converted to an integer before insert because the current `matches.score` column is `integer`.

After this fix, the next manual attempt must run `preview-real-write` first and confirm the payload review again.

## 9. Phase M-2 result and M-3 cleanup plan

Phase M-2 completed one controlled synthetic test write. The result was `insertedCount=1`, `verificationCount=1`, `status=active`, `score=90`, and `oppositeGenderHardFilter=true`. A recent `matches` check confirmed only one row was added.

After the test write, `MATCH_WRITE_COMMIT_ENABLED` and `SUPABASE_SERVICE_ROLE_KEY` must be disabled or commented out. Do not run another write.

Phase M-3 is cleanup only. Before executing the cleanup draft, manually confirm `MATCH_ID_HERE`, `A_USER_ID_HERE`, and `B_USER_ID_HERE`. The cleanup draft must delete the test match first, then synthetic preferences, MBTI results, and profiles. It must not delete Auth users.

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
