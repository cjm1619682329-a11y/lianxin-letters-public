# 莲心来信 Supabase Schema 与 RLS 草案

## 1. 当前阶段说明

当前文档是 Supabase 数据库结构与 RLS 权限策略草案，用于在真实接入前人工确认。当前全量 SQL 草案文件已移入 drafts 目录，避免误执行：

`supabase/drafts/001_initial_schema_draft.sql`

该 SQL 文件仍为本地 draft：未执行、未连接 Supabase、未创建真实数据库表，也不应直接用于生产。第一批正式审查 SQL 为 `supabase/migrations/001_profiles_mbti_preferences.sql`，只包含 `profiles`、`mbti_results`、`preferences`。

当前 mock MVP 仍然独立运行，页面仍然使用 mock/localStorage。本阶段不接页面、不接 Auth、不替换本地数据。

## 2. 设计原则

- 校园邮箱是唯一正式联系方式。
- 只允许 `@stumail.sdut.edu.cn` 学生邮箱。
- 完整邮箱默认隐藏。
- 双方同意交换后，才允许展示完整邮箱。
- 用户只能读写自己的 `profiles`、`mbti_results`、`preferences`。
- MBTI 当前 MVP 设定只能做一次。
- 匹配结果只能由参与匹配的用户查看。
- 举报只能由举报人创建，普通用户不能查看别人举报。
- 拉黑只能由本人创建和查看。
- 不在前端使用 `service_role`。
- RLS 必须默认开启。
- 不做站内聊天。
- 不收集 QQ、微信、手机号。
- 暂不接照片上传。

## 3. 表结构总览

| 表名 | 用途 | 建议接入阶段 | 是否需要 RLS | 当前 mock 对应数据来源 |
| --- | --- | --- | --- | --- |
| `profiles` | 用户资料、邮箱验证状态、应用状态、标签资料 | 第一批 | 是 | `sdut-match:user`、`sdut-match:profile` |
| `mbti_results` | MBTI 结果、维度分数、答案 | 第一批 | 是 | `sdut-match:mbti` |
| `preferences` | 匹配偏好、理想中的 TA | 第一批 | 是 | `sdut-match:preferences` |
| `matches` | 每周匹配结果、理由、双方选择 | 后续第二批 | 是 | `sdut-match:match` |
| `contact_consents` | 交换校园邮箱同意状态、第一句话 | 后续第二批 | 是 | `lianxin_match_opening_line_*`、match contact flags |
| `reports` | 举报记录 | 后续第二批 | 是 | mock admin 举报数据 |
| `blocks` | 拉黑关系 | 后续第二批 | 是 | mock block 状态 |
| `match_pauses` | 暂停匹配当前状态 | 后续第二批 | 是 | `sdut-match:pause-log`、user status |
| `admin_actions` | 管理员处理记录草案 | 后台阶段 | 是 | mock admin 页面 |
| `audit_logs` | 关键安全操作审计日志，可选 | 后台阶段或以后 | 是 | 暂无 |

## 4. `profiles` 表草案

SQL 草案字段以 `001_initial_schema_draft.sql` 为准，当前包含：

- `id uuid primary key references auth.users(id) on delete cascade`
- `email text unique not null`
- `email_domain text default 'stumail.sdut.edu.cn'`
- `email_verified boolean default false`
- `role text default 'user'`
- `status text default 'incomplete_profile'`
- `nickname text`
- `gender text`
- `age integer`
- `college text`
- `grade text`
- `relationship_goal text`
- `height_cm integer`
- `weight_kg integer`
- `bio text`
- `avatar_url text`
- `interests text[] default '{}'::text[]`
- `campus_scene_preferences text[] default '{}'::text[]`
- `activity_preferences text[] default '{}'::text[]`
- `photo_url text`
- `photo_visible boolean default false`
- `contact_visible_after_mutual_consent boolean default true`
- `profile_completed_at timestamptz`
- `created_at timestamptz default now()`
- `updated_at timestamptz default now()`

约束与说明：

- `email` 必须匹配 `@stumail.sdut.edu.cn`。
- `email_domain` 必须为 `stumail.sdut.edu.cn`，并且和 `email` 中的域名一致。
- `age` 限制在 18 到 35。
- `height_cm`、`weight_kg` 为选填，并带合理范围约束。
- `interests`、`campus_scene_preferences`、`activity_preferences` 是当前匹配逻辑需要的字段。
- `avatar_url` 是未来头像字段预留；当前 MVP 使用昵称生成默认头像。
- `photo_url` / `photo_visible` 是照片功能预留；当前不接 Storage，不开放照片上传。
- `email` 是完整校园邮箱，不能通过 matched profile 直接暴露给对方。

## 5. `mbti_results` 表草案

当前 SQL 草案包含：

- `id uuid primary key default gen_random_uuid()`
- `user_id uuid references auth.users(id) on delete cascade unique not null`
- `mbti_type text not null`
- `e_score integer`
- `i_score integer`
- `s_score integer`
- `n_score integer`
- `t_score integer`
- `f_score integer`
- `j_score integer`
- `p_score integer`
- `answers jsonb not null`
- `completed_at timestamptz default now()`
- `created_at timestamptz default now()`
- `updated_at timestamptz default now()`

说明：

- `user_id unique` 表示当前 MVP 每个用户只能有一条 MBTI 结果。
- 不给普通用户设置 update/delete policy，避免重复覆盖结果。
- 如果后续允许重测，建议新增 `mbti_attempts` 历史表，而不是覆盖当前结果。

## 6. `preferences` 表草案

当前 SQL 草案包含：

- `user_id uuid primary key references auth.users(id) on delete cascade`
- `preferred_gender text default '不限'`
- `min_age integer`
- `max_age integer`
- `min_height_cm integer`
- `max_height_cm integer`
- `accept_different_college boolean default true`
- `prefer_has_photo boolean default false`
- `accept_same_grade boolean default true`
- `preferred_colleges text[] nullable`
- `preferred_grades text[] nullable`
- `preferred_interests text[] default '{}'::text[]`
- `preferred_scenes text[] default '{}'::text[]`
- `chat_pace_preferences text[] default '{}'::text[]`
- `relationship_goal_preference text[] default '{}'::text[]`
- `ideal_partner_description text`
- `created_at timestamptz default now()`
- `updated_at timestamptz default now()`

命名说明：

- 当前 TypeScript 字段 `targetGender` 对应 SQL 的 `preferred_gender`。
- 当前 TypeScript 字段 `minAge` / `maxAge` 对应 SQL 的 `min_age` / `max_age`。
- 当前 TypeScript 字段 `preferredActivities` 对应 SQL 的 `chat_pace_preferences`。
- 早期文档中的 `interest_tags` 已统一为 `preferred_interests`。
- `preferred_colleges`、`preferred_grades` 当前 UI 未使用，但 SQL 中作为后续扩展预留。
- 标签数组默认空数组，不能自动默认选中。
- `ideal_partner_description` 对应“理想中的 TA”。

## 7. `matches` 表草案

当前 SQL 草案包含：

- `id uuid primary key default gen_random_uuid()`
- `week_key text not null`
- `week_start date`
- `user_a uuid references auth.users(id) on delete cascade`
- `user_b uuid references auth.users(id) on delete cascade`
- `status text default 'active'`
- `score numeric`
- `reasons jsonb default '[]'::jsonb`
- `user_a_decision text default 'undecided'`
- `user_b_decision text default 'undecided'`
- `algorithm_version text`
- `created_at timestamptz default now()`
- `updated_at timestamptz default now()`

命名统一：

- 匹配理由统一使用 `reasons`，不再使用单数 `reason`。
- `status` 与当前 mock 类型保持一致：`active / continuing / ended / blocked / reported`。
- 普通用户只能 select 自己参与的 match。
- 普通用户不应 insert matches。
- 普通用户不应随意 update `status`、`score`、`reasons`。
- 如果后续允许用户更新 decision，应使用 RPC 或极窄 update policy，只允许更新自己一侧的 decision。

## 8. `contact_consents` 表草案

当前 SQL 草案包含：

- `id uuid primary key default gen_random_uuid()`
- `match_id uuid references matches(id) on delete cascade`
- `user_id uuid references auth.users(id) on delete cascade`
- `agreed boolean default false`
- `opening_line text`
- `agreed_at timestamptz`
- `created_at timestamptz default now()`
- `updated_at timestamptz default now()`
- `unique (match_id, user_id)`

安全说明：

- `opening_line` 是“写给 TA 的第一句话”，不是聊天消息。
- 不做站内聊天、不做消息列表。
- 普通用户默认只能 select 自己的 consent 行。
- 普通用户不能在单方同意时读取对方的 `opening_line`。
- insert/update 必须同时满足：`auth.uid() = user_id`，且该用户参与对应 match。
- 完整邮箱和对方第一句话最终建议通过 `SECURITY DEFINER RPC` 或受控 view，在双方 `agreed = true` 后返回。
- 不建议前端直接 join `profiles` 和 `contact_consents` 来拼完整邮箱展示。

## 9. `reports` 表草案

当前 SQL 草案包含：

- `id`
- `reporter_id`
- `reported_user_id`
- `match_id`
- `reason`
- `detail`
- `status`
- `created_at`
- `resolved_at`

RLS 草案：

- 普通用户只能 insert 自己创建的 report。
- 普通用户不能查看别人举报。
- 当前草案允许举报人 select 自己提交的 report；如果不希望暴露 detail，应在正式版改成只读状态 view/RPC。
- 普通用户不能 update/delete report。

## 10. `blocks` 表草案

当前 SQL 草案包含：

- `id`
- `blocker_id`
- `blocked_user_id`
- `created_at`
- `unique (blocker_id, blocked_user_id)`
- `blocker_id <> blocked_user_id`

RLS 草案：

- 用户只能 select/insert/delete 自己作为 `blocker_id` 的拉黑记录。
- 匹配算法后续必须排除拉黑关系。
- 拉黑后是否立即关闭当前 match，需要服务端逻辑或 RPC 决定。

## 11. `match_pauses` 表草案

当前 SQL 草案包含：

- `user_id`
- `paused`
- `reason`
- `paused_until`
- `created_at`
- `updated_at`

RLS 草案：

- 用户只能 select/insert/update 自己的暂停状态。
- 当前表只保存当前暂停状态。
- 如果后续需要历史记录，可新增 `pause_logs`。

## 12. `admin_actions` 与 `audit_logs`

SQL 草案中保留：

- `admin_actions`
- `audit_logs`

说明：

- 两张表只是后台与审计能力的草案。
- 当前没有给普通用户开放任何 RLS policy。
- 真实管理员能力需要后续设计 admin role、custom claims、server-side checks 或专用 RPC。
- 不允许在前端暴露 `service_role`。

## 13. RLS 策略总览

当前 SQL 草案的 RLS 策略与文档保持一致：

- `profiles`：用户只能 select/insert/update 自己的完整 profile。
- `mbti_results`：用户只能 select/insert 自己的结果；普通用户不能 update/delete。
- `preferences`：用户只能 select/insert/update 自己的偏好。
- `matches`：用户只能 select 自己参与的 match；不开放普通 insert/update。
- `contact_consents`：用户只能 select 自己的 consent 行；不提前暴露对方 `opening_line`。
- `reports`：用户只能 insert 自己创建的举报；不能看别人举报。
- `blocks`：用户只能管理自己的拉黑。
- `match_pauses`：用户只能管理自己的暂停状态。
- `admin_actions` / `audit_logs`：普通用户没有访问策略。

所有 RLS SQL 都是草案，不应直接执行到生产。

## 14. 文档与 SQL 命名对齐结论

本轮对齐后的命名规则：

- `matches.reasons` 是唯一匹配理由字段，不使用 `reason`。
- `match_pauses` 是唯一暂停匹配表名，不使用 `match_pause`。
- `contact_consents` 是唯一交换邮箱同意表名。
- `preferences.preferred_gender` 是 SQL 字段；当前前端 `targetGender` 后续接入时映射到它。
- `preferences.min_age` / `preferences.max_age` 是 SQL 字段，不使用 `age_min` / `age_max`。
- `preferences.preferred_interests` 是 SQL 字段，不使用 `interest_tags`。
- `preferences.chat_pace_preferences` 是 SQL 字段；当前前端 `preferredActivities` 后续接入时映射到它。
- `profiles.avatar_url` 是头像预留字段。
- `profiles.photo_url` / `profiles.photo_visible` 是未来照片功能预留字段，当前不接 Storage。

## 15. 后续阶段建议

第一批建议接入：

- `profiles`
- `mbti_results`
- `preferences`

后续第二批再接：

- `matches`
- `contact_consents`
- `reports`
- `blocks`
- `match_pauses`

后台阶段或以后再接：

- `admin_actions`
- `audit_logs`
- 更完整的举报审核状态
- 封禁/限制匹配记录

## 16. 仍需人工确认的问题

- 是否永久禁止 MBTI 重测。
- 双方同意交换邮箱后，邮箱是否永久可见。
- 是否允许用户修改性别、年龄、学院、年级。
- 用户删除账号时如何处理历史 matches/reports。
- 举报是否必须只能针对当前/历史匹配对象。
- 拉黑后是否立即结束当前 match。
- `opening_line` 是否需要更严格的联系方式检测。
- 完整邮箱展示最终使用 RPC 还是受控 view。
- 管理员角色使用 `profiles.role`、custom claims，还是独立角色表。
## 第四阶段 A 补充：第一批数据库表执行前整理

本阶段已对数据库草案文件位置和第一批 SQL 范围做整理，但仍未执行任何 SQL，未连接 Supabase，未创建真实数据库表。

### 草案文件位置调整

原全量草案：

```text
supabase/migrations/001_initial_schema_draft.sql
```

已移动到更安全的位置：

```text
supabase/drafts/001_initial_schema_draft.sql
```

移动原因：该文件是 `DRAFT ONLY / DO NOT EXECUTE` 的全量草案，包含后续阶段才需要的 matches、contact_consents、reports、blocks、admin_actions、audit_logs 等设计，不应被未来 Supabase CLI 或人工误当作正式 migration 执行。

### 第一批正式审查 SQL

第一批准备执行前审查的 SQL 文件为：

```text
supabase/migrations/001_profiles_mbti_preferences.sql
```

第一批只处理：

- `profiles`
- `mbti_results`
- `preferences`

暂不处理：

- `matches`
- `contact_consents`
- `reports`
- `blocks`
- `match_pauses`
- `admin_actions`
- `audit_logs`

### 第一批接入原则

- 只建立用户资料、MBTI、偏好三类基础数据。
- 每张表都开启 RLS。
- 普通用户只能读写自己的数据。
- 不开放跨用户读取完整邮箱。
- 不使用 service_role。
- 不写 seed 数据。
- 不迁移当前 localStorage/mock 数据。
- match/contact/report/block/admin 后续单独设计和审查。

### 相关审查文档

第一批执行前审查文档为：

```text
SUPABASE_DB_PHASE_1_REVIEW.md
```

该文档说明了第一批表与当前前端页面字段的对应关系、RLS 策略、执行前人工检查清单和执行后下一步计划。

## 第五阶段 A 补充：第二批表设计进入审查

第一批 `profiles` / `mbti_results` / `preferences` 已完成 SQL 准备、人工创建和应用层读写接入。第五阶段 A 开始整理第二批关系与安全表，但当前仍只审查，不执行。

第二批 SQL 审查稿：

```text
supabase/migrations/002_match_contact_safety.sql
```

第二批表范围：

- `matches`
- `match_decisions`
- `contact_consents`
- `reports`
- `blocks`
- `match_pauses`

当前明确不包含：

- `admin_actions`
- `audit_logs`
- 站内聊天表
- 消息表
- seed 数据

当前 `app/match` 页面尚未接入数据库，仍保留 mock/localStorage 流程。

`contact_consents` 的安全原则已进一步收紧：普通用户只能读取自己的 consent 记录，不能直接读取对方 `opening_line`；完整校园邮箱和对方第一句话必须在后续通过受控 RPC/view，并在双方同意后才返回。

## 第五阶段 B 补充：第二批 SQL 人工审查结果

第五阶段 B 已对 `supabase/migrations/002_match_contact_safety.sql` 做人工审查，当前仍未执行 SQL，未连接 Supabase，也未修改 `app/match/page.tsx`。

审查结论：

- 第二批 SQL 表范围保持为 `matches`、`match_decisions`、`contact_consents`、`reports`、`blocks`、`match_pauses`。
- 未包含 `profiles`、`mbti_results`、`preferences`、`admin_actions`、`audit_logs`、聊天/消息表或 seed 数据。
- 所有第二批表均开启 RLS。
- `matches` 普通用户只读自己参与的 match，不允许普通用户创建、更新或删除。
- `match_decisions` 普通用户只能管理自己的 decision，并且必须是该 match 的参与者。
- `contact_consents` 普通用户只能读写自己的 consent 记录，不会通过普通 select 暴露对方 `opening_line`。
- 完整校园邮箱和对方第一句话仍必须通过后续受控 API/RPC，在双方 consent 后返回。
- `reports`、`blocks`、`match_pauses` 均限制为用户自己的数据范围。

第二批 SQL 可以进入人工执行前检查，但执行前必须确认第一批 updated_at helper 存在，并再次检查 `contact_consents` 没有任何提前暴露对方邮箱或 opening line 的策略。
