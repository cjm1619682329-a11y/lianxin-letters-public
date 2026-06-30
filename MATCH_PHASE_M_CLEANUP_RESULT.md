# 第六阶段 M-3：synthetic test 数据清理完成记录

## 1. M-3 已完成

本文件记录第六阶段 M-3 清理结果。M-3 只用于结束本轮 synthetic test 闭环，不代表开放真实批量匹配写入。

已确认：

- M-3 cleanup completed。
- 测试 `public.matches` 记录已删除。
- `public.matches` 中本轮测试 `MATCH_ID` 已不存在。
- `public.profiles` 中两个 synthetic test `user_id` 剩余数量为 0。
- `public.mbti_results` 中两个 synthetic test `user_id` 剩余数量为 0。
- `public.preferences` 中两个 synthetic test `user_id` 剩余数量为 0。
- Supabase Auth users were not deleted。
- 当前数据库不再残留本轮 synthetic 测试业务数据。

## 2. 安全边界

本轮清理后仍需保持以下边界：

- 真实写入能力只完成单条 synthetic test 验证。
- 批量写入仍未开放。
- 普通前端仍不能触发真实写入。
- `commit-real` 默认仍应关闭。
- service_role 只能在 server-only 受控路径中使用。
- 不返回 email / user_id / opening_line / token / session。
- 只匹配异性仍是 hard filter。

## 3. 当前状态

- M-2 单条 synthetic test match 写入已验证。
- M-3 清理已完成。
- 本轮 synthetic 测试闭环已结束。
- 本轮测试业务数据已清理。
- Supabase Auth 测试用户未删除，后续如需删除应在 Supabase Authentication 后台人工处理。

## 4. 后续真实内测前必须重新确认

如果后续进入真实小范围内测，必须重新设计和审查：

- 批量生成策略。
- 人工审核机制。
- 回滚方案。
- 运营流程。
- 举报、拉黑、暂停匹配如何参与候选过滤。
- service_role 是否仍只在服务端使用。
- `commit-real` 是否默认关闭。
- 批量写入是否仍未开放。
- 异性匹配 hard filter 是否仍保留。
- 是否仍不返回 email / user_id / opening_line。

## 5. Stable markers for checks

- PHASE_M3_CLEANUP_COMPLETED
- MATCHES_TEST_ROW_CLEANED
- PROFILES_SYNTHETIC_ROWS_ZERO
- MBTI_SYNTHETIC_ROWS_ZERO
- PREFERENCES_SYNTHETIC_ROWS_ZERO
- AUTH_USERS_NOT_DELETED
- BULK_WRITE_NOT_OPEN
- FRONTEND_CANNOT_TRIGGER_REAL_WRITE
- OPPOSITE_GENDER_HARD_FILTER_RETAINED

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

