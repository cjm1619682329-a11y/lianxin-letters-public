# 莲心来信 Supabase 第二批数据库表审查文档

## 1. 当前阶段说明

本阶段只准备第二批数据库 SQL 审查稿，没有执行 SQL，没有连接 Supabase，也没有修改页面逻辑。

新增 SQL 文件：

```text
supabase/migrations/002_match_contact_safety.sql
```

该文件顶部已标注：

```text
REVIEWED BUT DO NOT EXECUTE UNTIL MANUAL CONFIRMATION
```

执行前必须再次人工确认 RLS、联系方式展示和 opening line 暴露边界。

## 2. 第二批表范围

本阶段只设计以下表：

- `matches`
- `match_decisions`
- `contact_consents`
- `reports`
- `blocks`
- `match_pauses`

本阶段不包含：

- `admin_actions`
- `audit_logs`
- 站内消息表
- 聊天表
- seed 数据
- 真实用户数据

## 3. 为什么 match/contact 更谨慎

第一批 `profiles`、`mbti_results`、`preferences` 都是用户自己的数据，RLS 可以用 `auth.uid() = user_id` 做清晰隔离。

第二批涉及用户之间的关系，风险更高：

- `matches` 会暴露两个人之间的匹配关系。
- `contact_consents` 涉及完整校园邮箱和“写给 TA 的第一句话”。
- `reports` 涉及举报详情，不能让普通用户读取别人举报。
- `blocks` 涉及拉黑关系，不能让别人知道“谁拉黑了谁”。

因此第二批表不能简单开放整表读取，也不能依赖前端自行判断是否双方同意。

## 4. 表设计说明

### matches

用于保存系统或后端流程生成的匹配关系。

关键字段：

- `id`
- `week_key`
- `user_a_id`
- `user_b_id`
- `status`
- `score`
- `reasons`
- `created_at`
- `updated_at`

安全规则：

- `user_a_id` 和 `user_b_id` 不能相同。
- 普通用户只能读取自己参与的 match。
- 普通用户不能 insert/update/delete matches。
- 初期 match 记录应由后端或管理流程生成。

### match_decisions

用于记录用户对某个匹配的选择。

允许值：

- `undecided`
- `continue`
- `stop`

安全规则：

- `unique(match_id, user_id)`。
- 用户只能 select/insert/update 自己的 decision。
- 用户不能替别人做决定。
- 用户必须是该 match 的参与者。

### contact_consents

用于记录双方是否同意交换校园邮箱，并保存“写给 TA 的第一句话”。

安全重点：

- 用户只能 select 自己的 consent 记录。
- 用户只能 insert/update 自己的 consent 记录。
- 普通 select 不能读取对方 opening_line。
- 普通 select 不能读取对方完整邮箱。
- `opening_line` 限制在 120 字以内。

后续展示“对方校园邮箱 + 对方第一句话”时，不应该让前端直接查 `contact_consents` 和 `profiles.email`。

推荐后续单独设计安全 RPC 或受控 view，例如：

```text
get_mutual_contact_for_match(match_id)
```

该 RPC/view 必须满足：

- 调用者必须是 match 参与者。
- 双方都存在 consent 记录并且 `consented_at` 不为空。
- 只返回该 match 中对方的完整校园邮箱和 opening_line。
- 不返回无关用户信息。
- 不返回 token、session、JWT。

本阶段 SQL 没有实现该 RPC，只在 SQL 注释中保留安全要求。

### reports

用于举报。

安全规则：

- 用户只能 insert 自己作为 `reporter_id` 的举报。
- 用户只能 select 自己提交的举报。
- 普通用户不能 update status。
- 管理员处理策略暂不实现。
- 如携带 `match_id`，举报双方应与 match 参与者一致。

### blocks

用于拉黑。

安全规则：

- `blocker_id` 不能等于 `blocked_user_id`。
- `unique(blocker_id, blocked_user_id)`。
- 用户只能查看和管理自己创建的 block。
- 用户不能查看别人拉黑了谁。

### match_pauses

用于暂停匹配，例如考试周暂停。

安全规则：

- `unique(user_id)`。
- 用户只能 select/insert/update/delete 自己的暂停记录。

## 5. RLS 策略说明

所有第二批表都开启 RLS。

核心原则：

- 用户只能访问自己参与或自己创建的数据。
- `matches` 只允许参与者 select。
- `match_decisions` 只允许用户管理自己的 decision。
- `contact_consents` 只允许用户读写自己的 consent，不能直接读对方 opening_line。
- `reports` 普通用户只能创建和查看自己的举报。
- `blocks` 普通用户只能管理自己的拉黑记录。
- `match_pauses` 普通用户只能管理自己的暂停状态。
- 不设计管理员策略。
- 不使用 service_role。

## 6. 执行前人工检查清单

- [ ] 确认第一批 SQL 已执行，且 `public.set_current_updated_at()` 已存在。
- [ ] 确认第二批 SQL 只包含六张表。
- [ ] 确认没有 chat/message 表。
- [ ] 确认没有 seed 数据或真实用户数据。
- [ ] 确认 `matches` 没有普通用户 insert/update/delete policy。
- [ ] 确认 `contact_consents` 普通 select 只能读自己的 consent。
- [ ] 确认没有任何策略会在单方同意时暴露对方完整邮箱。
- [ ] 确认没有任何策略会在单方同意时暴露对方 opening_line。
- [ ] 确认 reports 普通用户不能更新 status。
- [ ] 确认 blocks 不能查看别人的拉黑关系。
- [ ] 确认 match_pauses 只能操作自己的暂停记录。

## 7. 执行后下一步计划

如果未来人工确认并执行第二批 SQL，下一步建议仍然不要直接改 `/match` 页面。

推荐顺序：

1. 新增只读/写 helper 草案。
2. 先做 `matches` 当前用户读取 API。
3. 再做 `match_decisions` API。
4. 单独设计 `contact_consents` 的 mutual consent RPC/view。
5. 人工测试双方同意前不会展示完整邮箱和 opening_line。
6. 最后才把 `/match` 页面接入数据库。

## 8. 本阶段明确未做

- 未执行 SQL。
- 未运行 Supabase CLI。
- 未连接 Supabase 数据库。
- 未修改 `app/match/page.tsx`。
- 未迁移 localStorage 数据。
- 未接入 matches/contact/reports/blocks 到页面。
- 未设计管理员真实审核。
- 未新增站内聊天或消息系统。

## 9. 第五阶段 B：人工审查结果

本次只审查 SQL 和文档，没有执行 SQL，没有运行 Supabase CLI，也没有修改页面。

审查结论：

- `002_match_contact_safety.sql` 的表范围正确，只包含 `matches`、`match_decisions`、`contact_consents`、`reports`、`blocks`、`match_pauses`。
- SQL 中没有 `profiles`、`mbti_results`、`preferences`、`admin_actions`、`audit_logs`、消息表、聊天表、seed 数据或真实用户数据。
- `matches` 已限制普通用户只能 select 自己参与的 match；未给普通用户 insert/update/delete policy。
- `match_decisions` 已限制用户只能 select/insert/update 自己的 decision，并通过 match 参与关系校验防止替别人或替无关 match 做决定。
- `contact_consents` 已限制普通用户只能 select/insert/update 自己的 consent；不会通过普通 select 读取对方 `opening_line`。
- `contact_consents` 没有任何策略会提前暴露对方完整邮箱；完整邮箱也不在该表中。
- `reports` 已限制普通用户只能 insert/select 自己作为 reporter 的举报；未开放普通用户 update status。
- `blocks` 已限制用户只能 select/insert/delete 自己作为 blocker 的记录；不能查看别人拉黑了谁。
- `match_pauses` 已限制用户只能 select/insert/update/delete 自己的暂停记录。
- 所有第二批表均开启 RLS，没有公开读取策略，没有 authenticated 全表读取策略，没有普通用户全表 update 策略。
- 管理员策略暂未实现，后续需要 custom claims、独立 admin 表或服务端审核流程单独设计。

## 10. contact_consents 最终安全结论

当前 SQL 草案不会让普通用户提前看到对方完整邮箱或对方 `opening_line`。

原因：

- 普通用户只能 select `auth.uid() = user_id` 的 consent 记录。
- 对方的 consent 记录不会通过普通 select 暴露。
- 完整邮箱存放在 `profiles.email`，第一批 RLS 也只允许用户读取自己的 profile。
- 本阶段没有创建任何会返回对方邮箱或 opening line 的 view/RPC。

后续如果要在双方同意后展示联系方式，不能让前端直接查询 `contact_consents` 与 `profiles`。必须先设计并审查安全 API/RPC，例如：

```text
get_mutual_contact_for_match(match_id)
```

该 API/RPC 必须同时验证：

- 调用者是该 match 的参与者。
- match 中双方都存在 `contact_consents` 记录。
- 双方的 `consented_at` 都不为空。
- 只返回该 match 中“对方”的校园邮箱和 opening_line。
- 不返回 token、session、JWT 或无关用户数据。

## 11. 幂等性与执行说明

当前 SQL 在 policy 和 trigger 层面使用了 `drop policy if exists` 与 `drop trigger if exists`，便于人工重复审查时减少重复创建错误。

但仍建议把该 SQL 视为“执行一次”的 migration：

- `create table if not exists` 不会自动补齐已存在表的字段差异。
- 如果手动改过同名表结构，重复执行前必须人工比对 schema。
- 该 SQL 依赖第一批 SQL 中的 `public.set_current_updated_at()` 函数。
- 执行前必须确认第一批 `001_profiles_mbti_preferences.sql` 已执行，且 updated_at helper 存在。

结论：本 SQL 可以进入人工执行前检查，但不应在未确认第一批 helper 和 RLS 策略前直接执行。

## 12. 执行前最终检查清单

- [ ] 第一批 `profiles` / `mbti_results` / `preferences` 已存在。
- [ ] `public.set_current_updated_at()` 已存在。
- [ ] 确认本 SQL 只创建六张第二批表。
- [ ] 确认没有 chat/message/admin/audit 表。
- [ ] 确认没有 seed 数据。
- [ ] 确认 `matches` 没有普通用户 insert/update/delete policy。
- [ ] 确认 `contact_consents_select_own` 只能读取自己的 consent。
- [ ] 确认没有 view/RPC 会提前返回对方完整邮箱。
- [ ] 确认没有 view/RPC 会提前返回对方 opening_line。
- [ ] 确认 reports 普通用户不能 update status。
- [ ] 确认 blocks 普通用户不能查看别人的拉黑关系。
- [ ] 确认 match_pauses 只能操作自己的记录。

## 13. 执行后 Table Editor 检查

如果人工确认后执行 SQL，请在 Supabase Table Editor 中检查是否出现以下表：

- `matches`
- `match_decisions`
- `contact_consents`
- `reports`
- `blocks`
- `match_pauses`

每张表还需要检查：

- RLS 是否开启。
- policy 名称是否存在。
- `updated_at` trigger 是否存在于需要更新的表。
- `contact_consents` 是否没有公开读取对方记录的策略。
- `matches` 是否没有普通用户写入策略。

执行后仍然不要立刻接 `app/match/page.tsx`。下一步应先做 API/helper 草案，并单独测试双方同意前的邮箱和 opening line 不可见。

## 14. 第五阶段 D：第二批 API/helper 准备记录

本阶段在第二批 SQL 已由人工通过 Supabase SQL Editor 执行成功的前提下，新增了受控 API route 和前端 helper，但仍未接入 `app/match/page.tsx`。

已准备 API：

- `GET /api/db/matches`：读取当前 Supabase session 用户参与的 matches。
- `GET /api/db/match-decision?matchId=...`：读取当前用户自己对 match 的 decision。
- `POST /api/db/match-decision`：upsert 当前用户自己的 decision。
- `GET /api/db/contact-consent?matchId=...`：读取当前用户自己的 consent 状态，不返回对方 opening_line 或完整邮箱。
- `POST /api/db/contact-consent`：upsert 当前用户自己的 consent 与 opening_line。
- `GET /api/db/contact-mutual?matchId=...`：当前仅验证 session 和 match 参与关系；在安全 RPC/view 未准备前返回 `MUTUAL_CONTACT_RPC_NOT_READY`，不返回对方邮箱或 opening_line。
- `GET /api/db/report`：读取当前用户自己提交的 reports。
- `POST /api/db/report`：当前用户提交举报，`reporter_id` 来自 Supabase session。
- `GET /api/db/block`：读取当前用户自己的 block 列表。
- `POST /api/db/block`：当前用户拉黑某个用户。
- `DELETE /api/db/block?blockedUserId=...`：当前用户取消自己的拉黑记录。
- `GET /api/db/match-pause`：读取当前用户自己的暂停匹配记录。
- `POST /api/db/match-pause`：upsert 当前用户自己的暂停匹配记录。
- `DELETE /api/db/match-pause`：删除当前用户自己的暂停匹配记录。

已准备 helper：

```text
lib/db/match-phase.ts
```

安全边界：

- 所有 API 都使用 Supabase `auth.getUser()` 获取当前用户。
- 所有写入都不信任前端传来的 `user_id`。
- 普通用户不能创建或更新 `matches`。
- `contact-consent` 普通接口只读写当前用户自己的 consent。
- `contact-mutual` 在安全 RPC/view 未实现前不会返回对方完整邮箱或 opening_line。
- API 不返回 access_token、refresh_token、session 或 JWT。
- 当前仍未实现真实匹配生成逻辑。
- 当前仍保留 mock/localStorage fallback。

下一步建议：

1. 单独设计并审查 mutual contact RPC/view。
2. 在不改 UI 的前提下，为 `/match` 做只读数据探针或开发开关。
3. 确认双方同意前无法读取对方完整邮箱和 opening_line。
4. 再小步接入 `app/match/page.tsx`。

## 15. 第五阶段 E：/match 小范围接入记录

本阶段开始把 `/match` 页面小范围接入第二批 API，但仍保留 mock/localStorage fallback。

已接入范围：

- 页面加载时先尝试读取 `GET /api/db/matches`。
- 如果没有 Supabase session、没有数据库 match、数据库数据不完整，页面继续使用现有 mock 匹配。
- 用户选择“继续了解 / 不再继续”时，先保留本地状态；如果当前 match 来自数据库，再尝试写入 `match_decisions`。
- 用户请求交换校园邮箱时，先保留本地状态；如果当前 match 来自数据库，再尝试写入自己的 `contact_consents` 和 opening line。
- 双方同意后的完整邮箱和对方 opening line 只通过 `contact-mutual` 安全接口返回；如果接口未准备好或未双方同意，不展示完整邮箱和对方 opening line。

仍然没有改变：

- 没有实现真实匹配生成逻辑。
- 没有接入站内聊天或消息系统。
- 没有从前端直接读取对方 profile/email。
- 没有绕过 `contact-mutual` 展示完整邮箱。
- 没有移除 mock/localStorage fallback。

当前安全结论：

- `/match` 可以在数据库不可用时继续展示 mock 匹配。
- `contact_consents` 普通接口仍不会返回对方完整邮箱或 opening line。
- 如果 `contact-mutual` 返回 `MUTUAL_CONTACT_RPC_NOT_READY`、`MUTUAL_CONTACT_NOT_READY`、`NO_SUPABASE_SESSION` 或任何失败状态，前端不会展示对方完整联系方式。

## 16. 第五阶段 E 合并版：匹配页数据库联调与测试 seed 模板

本阶段继续完善 `/match` 的数据库联调能力，并新增仅供人工测试的 seed 模板。

页面接入边界：

- `/match` 页面加载后会优先尝试读取 `GET /api/db/matches`。
- 如果存在数据库 match，即使对方 UUID 暂时没有完整前端展示资料，也会使用 mock 展示卡作为视觉 fallback，同时保留真实 `matchId` 用于联调 `match_decisions` 与 `contact_consents`。
- 如果没有 Supabase session、没有数据库 match、API 失败或数据不完整，页面继续显示原有 mock 匹配，不白屏。
- 匹配选择继续保留 localStorage 行为；数据库 match 会额外尝试写入 `match_decisions`。
- 请求/同意交换校园邮箱继续保留本地流程；数据库 match 会额外尝试写入 `contact_consents`，并携带当前用户填写的 opening line。
- 双方同意后的完整邮箱和对方 opening line 仍只允许通过 `contact-mutual` 安全接口返回。
- 如果 `contact-mutual` 未准备好、未双方同意或返回任何失败状态，前端不会展示对方完整邮箱或 opening line。

新增测试模板：

```text
supabase/drafts/003_match_test_seed_template.sql
```

该模板只用于人工测试 `matches` 表读取路径：

- 不在 `migrations/` 目录中。
- 不可直接执行。
- 执行前必须手动替换两个测试用户 UUID。
- 只插入一条 `matches` 测试数据。
- 不插入 `contact_consents`。
- 不插入真实邮箱。
- 不使用 service_role。

人工联调建议：

1. 使用两个测试学生邮箱账号完成 Supabase Auth 登录。
2. 在 Supabase Authentication -> Users 中复制两个测试用户 UUID。
3. 手动替换 `003_match_test_seed_template.sql` 中的占位 UUID。
4. 人工执行插入后，用其中一个账号打开 `/match`。
5. 确认页面优先进入数据库 match 路径。
6. 点击匹配选择，确认 `match_decisions` 写入。
7. 点击交换邮箱同意，确认 `contact_consents` 写入。
8. 在 `contact-mutual` 安全接口未准备或未双方同意时，确认页面不展示对方完整邮箱和 opening line。

## 17. 第五阶段 G 与第六阶段 A：安全回归和匹配生成方案

第五阶段 G 已补充匹配与联系方式交换安全回归记录：

```text
MATCH_CONTACT_FLOW_REGRESSION.md
```

记录内容包括：

- 第二批表已创建。
- 测试 `matches` 记录已人工插入成功。
- `/match` 页面数据库路径可用。
- 无数据库 match 时仍可 fallback 到 mock。
- 匹配选择与交换邮箱流程无明显报错。
- 当前没有提前暴露对方完整邮箱。
- 当前没有提前暴露对方 opening line。
- mock 模式仍然可用。

第六阶段 A 已新增真实匹配生成方案：

```text
MATCH_GENERATION_PLAN.md
```

当前结论：

- 真实匹配算法尚未实现。
- 自动生成 `matches` 的后台流程尚未实现。
- 下一阶段应先做纯 TypeScript 评分模块设计，再考虑受控生成 API。
- `contact_consents` 仍不直接暴露邮箱或 opening line。
- 双方同意后的展示仍必须通过 `contact-mutual` 安全接口/RPC。
