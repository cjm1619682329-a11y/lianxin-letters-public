# 莲心来信内测前开发者检查清单

本清单用于进入 2～5 个熟人极小范围内测前的人工确认。当前目标是验证登录、资料填写、MBTI、偏好、页面流程、文案理解和反馈入口，不开放批量真实匹配。

## 1. 环境变量安全

- [ ] `.env.local` 不提交。
- [ ] `SUPABASE_SERVICE_ROLE_KEY 默认注释`。
- [ ] `MATCH_WRITE_COMMIT_ENABLED=false`。
- [ ] `MATCH_WRITE_ALLOWED_TEST_USER_IDS` 默认注释。
- [ ] 不存在 `NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY`。
- [ ] 不在日志、文档或页面中输出真实 URL、key、token、session。

## 2. 数据库状态

- [ ] synthetic test match 已清理。
- [ ] synthetic profiles / mbti_results / preferences 已清理。
- [ ] Auth 测试用户可保留，但不会参与匹配，除非重新填写资料。
- [ ] 不执行新的 SQL。
- [ ] 不新增 migration。
- [ ] 不写入新的 matches。

## 3. 功能状态

- [ ] 登录可用。
- [ ] profile 可保存。
- [ ] MBTI 可完成且只能做一次。
- [ ] preferences 可保存。
- [ ] match 页面不白屏。
- [ ] 建议反馈入口可见。
- [ ] privacy / rules 可访问。
- [ ] 页面级内测提示可见，关闭后不影响功能。

## 4. 匹配状态

- [ ] dry-run-real 只用于受控测试。
- [ ] preview-real-write 只用于受控测试。
- [ ] `commit-real 默认关闭`。
- [ ] `批量真实写入未开放`。
- [ ] `普通前端不能触发真实写入`。
- [ ] `异性匹配 hard filter` 仍保留。
- [ ] 不返回 email / user_id / opening_line / token / session。

## 5. 内测沟通

- [ ] 告知同学这是内测版。
- [ ] 告知这不是山东理工大学官方平台。
- [ ] 告知不要填写过度隐私内容。
- [ ] 告知不收集 QQ / 微信 / 手机号。
- [ ] 告知资料后续可能清理。
- [ ] 告知反馈方式：站内“建议反馈”按钮和 3628842458@qq.com。

## 第七阶段 B 页面提示

第七阶段 B 已新增页面级内测提示，内测用户进入页面时会看到内测状态说明。建议反馈入口用于收集登录、资料、MBTI、偏好、页面文案和 bug 反馈。

当前仍不开放批量真实匹配，不开放普通前端真实写入，`commit-real` 仍默认关闭，service_role 不应长期启用，异性匹配 hard filter 仍保留。

## Stable markers

- BETA_READINESS_CHECKLIST
- COMMIT_REAL_DEFAULT_CLOSED
- BULK_REAL_WRITE_NOT_OPEN
- FRONTEND_CANNOT_TRIGGER_REAL_WRITE
- OPPOSITE_GENDER_HARD_FILTER_RETAINED
- PHASE_7B_BETA_UI_NOTICE_ADDED
## 第七阶段 D：人工回归通过与熟人内测材料

第七阶段 C 已人工回归通过。已检查 `/login`、`/email-help`、`/profile`、`/mbti`、`/preferences`、`/account`、`/match`、`/privacy`、`/rules` 和顶部导航建议反馈入口，当前未发现阻塞内测的问题。

第七阶段 D 已准备熟人内测邀请与反馈材料。当前可以进入 2～5 人熟人内测，但仍不是正式上线。内测只验证登录、资料填写、MBTI、偏好、页面流程、文案理解和反馈入口。

当前仍不开放批量真实匹配，不开放普通前端真实写入，`commit-real` 仍默认关闭，service_role 不应长期启用，异性匹配 hard filter 仍保留。

Stable marker: PHASE_7C_MANUAL_REGRESSION_PASSED.
Stable marker: PHASE_7D_BETA_INVITATION_READY.
