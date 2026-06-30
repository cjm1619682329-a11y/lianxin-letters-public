# Supabase 第一批数据库表执行前审查

## 1. 当前阶段说明

本阶段只整理第一批数据库 SQL 文件，没有执行 SQL，没有连接 Supabase，也没有把任何页面从 mock/localStorage 切换到数据库。

第一批范围只包含：

- `profiles`
- `mbti_results`
- `preferences`

本阶段准备的 SQL 文件是：

```text
supabase/migrations/001_profiles_mbti_preferences.sql
```

原来的全量草案 `001_initial_schema_draft.sql` 已移动到 `supabase/drafts/`，避免未来被误当成正式 migration 执行。

## 2. 为什么第一批只做三张表

`profiles`、`mbti_results`、`preferences` 是当前真实数据接入的最小闭环：

- 登录成功后需要有用户资料落点。
- MBTI 当前设定只能完成一次，适合先独立入库。
- 偏好设置是匹配前的必要数据，但暂时仍可不生成真实 match。

暂时不做以下表：

- `matches`
- `contact_consents`
- `reports`
- `blocks`
- `match_pauses`
- `admin_actions`
- `audit_logs`

原因是这些表涉及双方关系、完整邮箱展示、举报审核、拉黑排除、管理员权限和审计策略。它们的 RLS/RPC 设计必须更谨慎，不能和第一批资料写入混在一起执行。

## 3. 第一批表与前端页面对应关系

| 表 | 对应页面 | 当前 mock/localStorage 来源 | 说明 |
| --- | --- | --- | --- |
| `profiles` | `/profile`、`/account` | `sdut-match:user`、`sdut-match:profile` | 保存用户资料、学生邮箱、基础标签、自我描述等。 |
| `mbti_results` | `/mbti`、`/account` | `sdut-match:mbti` | 保存 MBTI 类型和 8 个维度分数。当前 MVP 只允许一次。 |
| `preferences` | `/preferences`、后续 `/match` | `sdut-match:preferences` | 保存匹配偏好、聊天节奏、理想中的 TA 等。 |

## 4. profiles 字段对应

| SQL 字段 | 前端/类型字段 | 说明 |
| --- | --- | --- |
| `user_id` | `User.id` / `Profile.userId` | 关联 `auth.users(id)`。 |
| `email` | `User.email` | 只允许 `@stumail.sdut.edu.cn`。普通用户只能读自己的完整邮箱。 |
| `email_verified` | `User.emailVerified` | Supabase Auth 登录后可记为已验证。 |
| `nickname` | `Profile.nickname` | 昵称。 |
| `gender` | `Profile.gender` | 男 / 女。 |
| `age` | `Profile.age` | 限制 18-35。 |
| `grade` | `Profile.grade` | 年级。 |
| `college` | `Profile.college` | 学院。 |
| `major` | 预留 | 当前前端未强制使用，可后续补充专业。 |
| `hometown` | 预留 | 当前前端未强制使用，可后续决定是否开放。 |
| `relationship_goal` | `Profile.relationshipGoal` | 当前交友期待。 |
| `height_cm` | `Profile.height` | 选填。 |
| `weight_kg` | `Profile.weight` | 选填，不作为完整度扣分项。 |
| `interests` | `Profile.interests` | 兴趣标签。 |
| `campus_scene_preferences` | `Profile.campusScenePreferences` | 喜欢的相处场景。 |
| `activity_preferences` | `Profile.activityPreferences` | 聊天节奏偏好。 |
| `self_description` | `Profile.bio` | 关于我 / 个人简介。 |
| `ideal_partner_description` | 预留/同步字段 | 如后续需要资料侧也显示理想中的 TA，可同步；偏好表仍是主要来源。 |
| `profile_completed_at` | 资料完成状态 | 后续用于判断资料是否完成。 |

## 5. mbti_results 字段对应

| SQL 字段 | 前端/类型字段 | 说明 |
| --- | --- | --- |
| `user_id` | `MbtiResult.userId` | 每个用户只能一条。 |
| `mbti_type` | `MbtiResult.type` | 如 INFP / ENTJ。 |
| `e_score` / `i_score` | `eScore` / `iScore` | E/I 维度分数。 |
| `s_score` / `n_score` | `sScore` / `nScore` | S/N 维度分数。 |
| `t_score` / `f_score` | `tScore` / `fScore` | T/F 维度分数。 |
| `j_score` / `p_score` | `jScore` / `pScore` | J/P 维度分数。 |
| `completed_at` | MBTI 完成状态 | 当前 MVP 不支持重复测试。 |

## 6. preferences 字段对应

| SQL 字段 | 前端/类型字段 | 说明 |
| --- | --- | --- |
| `user_id` | `Preferences.userId` | 关联 `auth.users(id)`。 |
| `preferred_gender` | `targetGender` | 希望匹配的性别。 |
| `min_age` / `max_age` | `minAge` / `maxAge` | 年龄范围。 |
| `min_height_cm` / `max_height_cm` | `minHeight` / `maxHeight` | 身高范围，选填。 |
| `preferred_grades` | 预留 | 当前页面可后续扩展。 |
| `preferred_colleges` | 预留 | 当前页面可后续扩展。 |
| `accept_different_college` | `acceptDifferentCollege` | 是否接受不同学院。 |
| `accept_same_grade` | `acceptSameGrade` | 是否接受同年级。 |
| `prefer_has_photo` | `preferHasPhoto` | 是否希望对方有照片。当前不做照片上传。 |
| `preferred_interests` | `preferredInterests` | 兴趣偏好。 |
| `preferred_scenes` | `preferredCampusScenes` | 期待对方喜欢的相处场景。 |
| `preferred_activities` | `preferredActivities` | 当前前端的聊天节奏偏好数组。 |
| `relationship_goal` | `relationshipGoalPreference` | 当前交友期待偏好。 |
| `chat_pace` | 聊天节奏偏好/后续别名 | 后续如果拆分聊天节奏，可使用此字段。 |
| `meeting_preference` | 相处/见面偏好 | 后续如果拆分线下偏好，可使用此字段。 |
| `dealbreakers` | 预留 | 后续谨慎开放，避免商品化筛选。 |
| `ideal_partner_description` | `idealPartnerDescription` | 理想中的 TA。只作为软参考，不做硬筛选。 |

## 7. RLS 策略说明

第一批 SQL 的 RLS 原则非常保守：

- `profiles`：用户只能 `select / insert / update` 自己的资料。
- `mbti_results`：用户只能 `select / insert` 自己的结果，不提供普通用户 update/delete policy，避免覆盖 MBTI。
- `preferences`：用户只能 `select / insert / update` 自己的偏好。
- 不设计管理员策略。
- 不设计跨用户读取。
- 不让普通用户读取其他人的完整邮箱。
- 不使用 service_role。

后续如果 `/match` 需要读取匹配对象的有限资料，不应直接开放 `profiles` 整表读取，而应通过受控 view/RPC 只返回允许展示的字段。

## 8. 执行前人工检查清单

- [ ] 确认当前文件仍未执行。
- [ ] 确认 Supabase 项目已经启用 Auth。
- [ ] 确认 `auth.users(id)` 可用。
- [ ] 确认 `@stumail.sdut.edu.cn` 邮箱限制符合当前产品设定。
- [ ] 确认不需要在第一批存 QQ、微信、手机号。
- [ ] 确认 `profiles.email` 不会被对方直接读取。
- [ ] 确认 MBTI 当前仍只能做一次。
- [ ] 确认标签类字段默认空数组，不自动默认选中。
- [ ] 确认 `preferences` 的字段命名后续接页面时有映射方案。
- [ ] 确认本文件不包含 `matches/contact_consents/reports/blocks/admin` 等后续表。
- [ ] 确认 RLS 已对三张表开启。
- [ ] 确认执行前已备份 Supabase 项目配置。

## 9. 执行后下一步计划

执行并人工验证第一批表之后，建议按小步继续：

1. 新增只读/写 profile 的数据 helper，但暂不替换页面。
2. 在 Supabase 模式下把 `/profile` 保存接入 `profiles`，保留 localStorage fallback。
3. 接入 `/mbti` 写入 `mbti_results`。
4. 接入 `/preferences` 写入 `preferences`。
5. 完整跑一次 Supabase 模式流程。
6. 再设计 `matches` 和 `contact_consents`，尤其是双方同意后展示完整邮箱的 RPC/view。

## 10. 明确暂不执行的事项

- 不执行 SQL。
- 不运行 Supabase CLI。
- 不连接远程数据库。
- 不迁移现有 localStorage 数据。
- 不接真实匹配表。
- 不接联系方式同意表。
- 不做后台真实审核。
- 不做照片上传。
- 不做站内聊天。

## 11. 第四阶段 B 人工审查结果

本阶段只审查并微调 SQL 与文档，没有执行 SQL，没有运行 Supabase CLI，也没有连接数据库。

### 11.1 表范围审查

`supabase/migrations/001_profiles_mbti_preferences.sql` 当前只创建三张第一批表：

- `profiles`
- `mbti_results`
- `preferences`

SQL 文件未创建后续关系、安全和后台表。`matches`、`contact_consents`、`reports`、`blocks`、`match_pauses`、`admin_actions`、`audit_logs` 继续留到后续阶段单独设计。

### 11.2 user_id 与 RLS 审查

三张表均使用：

- `user_id uuid not null primary key references auth.users(id) on delete cascade`
- `alter table ... enable row level security`
- `select` policy：`auth.uid() = user_id`
- `insert` policy：`auth.uid() = user_id`

其中：

- `profiles` 允许用户 update 自己的数据。
- `preferences` 允许用户 update 自己的数据。
- `mbti_results` 暂不开放普通用户 update/delete policy，这是为了保留“MBTI 只能做一次”的 MVP 规则；它比“只能 update 自己”更严格。若未来允许重测，应新增历史表或专门 RPC，而不是直接开放覆盖更新。

### 11.3 字段审查

已确认：

- `profiles` 覆盖邮箱、昵称、性别、年龄、年级、学院、专业/家乡预留、当前交友期待、身高/体重、兴趣、相处场景、聊天节奏、自我描述、理想中的 TA、完成时间、创建/更新时间。
- `mbti_results` 覆盖 MBTI 类型、8 个维度分数、完成时间、创建/更新时间。
- `preferences` 覆盖匹配性别、年龄范围、身高范围、年级/学院偏好、是否接受不同学院/同年级、是否偏好照片、兴趣偏好、相处场景偏好、聊天节奏偏好、当前交友期待偏好、理想中的 TA、创建/更新时间。

标签类字段默认值均为空数组，避免系统替用户默认选中匹配相关标签。

### 11.4 updated_at 审查

已补充一个简洁通用的 `updated_at` trigger/function：

- `public.set_current_updated_at()`
- `set_profiles_updated_at`
- `set_mbti_results_updated_at`
- `set_preferences_updated_at`

该 trigger 只在 update 时把 `updated_at` 设置为 `now()`，不包含复杂业务逻辑。

### 11.5 幂等性审查

当前 SQL 适合人工审查后执行一次，并尽量做了可重复保护：

- `create extension if not exists`
- `create table if not exists`
- `drop policy if exists` 后再 `create policy`
- `drop trigger if exists` 后再 `create trigger`
- `create or replace function`

注意：`create table if not exists` 不会自动补齐已存在表的缺失字段。因此如果未来数据库里已经存在同名表，这份 SQL 不应被当成自动升级脚本使用，需要拆成明确的 `alter table` migration。

### 11.6 建议执行顺序

人工确认后，如需执行，建议顺序为：

1. 打开 Supabase SQL Editor。
2. 再次确认当前项目是正确的测试/目标项目。
3. 粘贴 `supabase/migrations/001_profiles_mbti_preferences.sql` 内容。
4. 先阅读 SQL，确认只包含 `profiles`、`mbti_results`、`preferences`。
5. 执行 SQL。
6. 打开 Table Editor，确认三张表存在。
7. 打开 Authentication，确认 Auth 用户仍正常。
8. 在 Table Editor 中检查三张表 RLS 均为 enabled。
9. 暂时不要改页面，不要立即接 profile/mbti/preferences。
10. 下一步先写数据库 helper，并继续保留 localStorage fallback。

### 11.7 执行后 Table Editor 检查

执行后应在 Supabase Table Editor 看到：

- `profiles`
- `mbti_results`
- `preferences`

并检查：

- 每张表都有 `user_id`。
- `user_id` 关联 `auth.users(id)`。
- `profiles.email` 有学生邮箱约束。
- `mbti_results.user_id` 是主键，确保每人一条。
- `preferences.user_id` 是主键，确保每人一条。
- RLS 已启用。
- 没有出现后续阶段表。

### 11.8 下一步建议

执行 SQL 并人工确认三张表存在后，下一步不要直接改页面。建议先做：

- 新增 `lib/supabase/profile.ts` / `mbti.ts` / `preferences.ts` helper 草案。
- 只做 helper 层最小读写函数。
- 继续保留 mock/localStorage fallback。
- 再选择 `/profile` 一个页面小范围接入。

## 第四阶段 D：第一批数据库接入加速版记录

本阶段开始把第一批已创建表接入应用，但仍然保留 localStorage/mock fallback。

已接入范围：

- `profiles`：`/profile` 初始化时优先尝试读取当前 Supabase session 用户自己的资料；保存时继续写 localStorage，并在 Supabase session 可用时 upsert 到数据库。
- `mbti_results`：`/mbti` 初始化时优先尝试读取当前用户自己的 MBTI 结果；完成测试后继续写 localStorage，并在 Supabase session 可用时 upsert 到数据库。当前页面仍保持 MBTI 只能做一次的产品逻辑。
- `preferences`：`/preferences` 初始化时优先尝试读取当前用户自己的偏好；保存时继续写 localStorage，并在 Supabase session 可用时 upsert 到数据库。

安全边界：

- 新增 API 都通过 Supabase server client 的 `auth.getUser()` 获取当前用户。
- API 写入时使用 `auth.getUser()` 返回的 `user.id` 作为 `user_id`，不信任前端传来的 `user_id`。
- API 不返回 access_token、refresh_token、session 或 JWT。
- 前端 helper 只调用项目自己的 API route，不直接读取 Supabase key，也不创建 Supabase client。
- localStorage 仍只保存本地身份状态和 mock/MVP 数据，不保存 token/session/JWT。
- 数据库不可用、无 Supabase session 或请求失败时，页面继续使用 localStorage fallback，不阻断当前 mock MVP 流程。

本阶段仍未接入：

- `matches`
- `contact_consents`
- `reports`
- `blocks`
- `match_pauses`
- `admin_actions`
- `audit_logs`

下一步建议：

1. 手动在 mock 模式下完整走一遍 `/profile`、`/mbti`、`/preferences`，确认 fallback 未受影响。
2. 手动在 Supabase 模式登录后保存资料、MBTI、偏好，在 Supabase Table Editor 中确认三张表只写入当前用户自己的记录。
3. 暂时不要接 `/match` 和联系方式交换表，等第二批 match/contact schema 单独审查后再做。

## 第四阶段 E：字段对齐与安全回归记录

本阶段对第四阶段 D 的第一批数据库接入做了回归检查和小修复，未执行 SQL，未修改数据库结构。

检查结论：

- `profiles` API 继续使用 `auth.getUser()` 的 `user.id` 写入 `user_id`，不信任前端传入的用户标识。
- `profiles` 写入覆盖当前 `/profile` 页面已有字段：邮箱、性别、年龄、年级、学院、当前交友期待、身高、体重、兴趣标签、相处场景、聊天节奏、个人简介、完成时间。
- `profiles.major`、`profiles.hometown` 当前前端没有输入项，本阶段不写入，避免伪造默认值或覆盖未来数据。
- `profiles.ideal_partner_description` 当前由 `preferences.ideal_partner_description` 作为主要来源。`/profile` 保存时不再写入 `null`，避免覆盖后续可能保留的同名字段。
- `profile` 页面从数据库读取时，继续保留 localStorage 中仅 mock 使用的照片展示字段，避免第一批数据库没有照片字段时把本地状态清空。
- `mbti_results` API 读取和写入字段已对齐 `mbti_type`、8 个维度分数、`completed_at`。
- `mbti_results` POST 在写入前会先检查当前用户是否已有结果；已有结果时直接返回已有数据，不覆盖，保持当前 MVP “MBTI 只能做一次”的规则。
- `preferences` API 写入覆盖偏好性别、年龄、身高、是否接受不同学院、是否接受同年级、是否偏好照片、兴趣偏好、相处场景、聊天节奏、当前交友期待偏好、理想中的 TA。
- `preferences.preferred_grades`、`preferences.preferred_colleges`、`preferences.dealbreakers` 当前 UI 尚未提供独立输入，本阶段写入空数组并保留后续扩展空间。
- 所有第一批数据库 API 均不返回 token、session、JWT。
- localStorage fallback 仍保留；数据库不可用或无 Supabase session 时，页面继续按 mock/localStorage 流程运行。

本阶段仍未接入：

- `matches`
- `contact_consents`
- `reports`
- `blocks`
- `match_pauses`
- `admin_actions`
- `audit_logs`

后续建议：

1. 在 Supabase 模式下人工验证 `/profile`、`/mbti`、`/preferences` 保存后 Table Editor 中字段是否符合预期。
2. 验证 mock 模式和清空 localStorage 后的新用户流程仍可跑通。
3. 第二批表设计前，先单独审查 `matches` 与 `contact_consents` 的 RLS 和 RPC/view 方案，避免未同意前泄露完整邮箱或 opening line。

## 第五阶段 A：第二批数据库表设计与安全审查

第五阶段 A 已新增第二批 SQL 审查稿，但仍未执行 SQL，未运行 Supabase CLI，未修改 `app/match/page.tsx`。

新增 SQL 文件：

```text
supabase/migrations/002_match_contact_safety.sql
```

第二批仅覆盖：

- `matches`
- `match_decisions`
- `contact_consents`
- `reports`
- `blocks`
- `match_pauses`

当前仍未接入页面，`/match` 仍然使用 mock/localStorage 逻辑。

安全重点：

- 普通用户只能读取自己参与的 `matches`。
- 普通用户不能创建或随意更新 `matches`。
- `contact_consents` 普通 select 只允许读取自己的 consent 记录。
- 对方完整校园邮箱和 opening_line 不通过普通表 select 暴露。
- 后续展示双方同意后的联系方式，必须单独设计并审查 SECURITY DEFINER RPC 或受控 view。
- `reports`、`blocks`、`match_pauses` 均限制为用户自己的记录。

第二批审查文档：

```text
SUPABASE_DB_PHASE_2_REVIEW.md
```

## MBTI 题库扩充记录

本次仅扩充前端 MBTI 题库，不修改数据库结构。

- 在现有题库基础上新增 20 道原创校园语境题目。
- 四个维度均衡新增：E/I 5 题、S/N 5 题、T/F 5 题、J/P 5 题。
- `mbti_results` 表结构不变，仍保存 MBTI 类型、维度分数和 answers。
- 已完成 MBTI 的用户仍保持当前 MVP 的“只能做一次”逻辑，不强制重测。
- mock/localStorage fallback 与 Supabase `mbti_results` 保存路径不变。
