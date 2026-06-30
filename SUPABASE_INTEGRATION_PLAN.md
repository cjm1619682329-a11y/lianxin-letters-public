# 莲心来信 Supabase 接入前规划

> 本文档只做接入前规划，不代表当前项目已经接入 Supabase。当前稳定版本仍是本地 mock MVP，不保存真实用户数据，不应承载真实注册、匹配或运营数据。

## 1. 当前稳定状态

当前项目已经完成“莲心来信 / SDUT Letters”的 mock MVP，稳定基线为头像 UI 提交 `2676aef`（用户口头简称 `267aef`）。当前已具备：

- `/login`：山东理工大学学生邮箱 mock 验证登录，邮箱规则为 `@stumail.sdut.edu.cn`，mock 验证码为 `123456`。
- `/email-help`：说明如何确认或获得山理工学生邮箱。
- `/profile`：资料填写，包含昵称、性别、年龄、学院、年级、相处期待、兴趣、校园场景、活动偏好等。
- `/mbti`：20 题左右的 MBTI 破冰测试，结果仅作聊天参考。
- `/preferences`：匹配偏好设置，包括性别、年龄、学院、照片倾向、兴趣、校园场景、活动偏好等。
- `/match`：基于 mock 用户生成本周匹配对象，展示匹配理由、资料可信度、安全提醒和校园邮箱联系同意流程。
- `/account`：个人中心，展示资料完整度、邮箱验证状态、MBTI 状态、暂停/恢复匹配、退出登录、注销本地 mock 数据。
- `/privacy`：隐私政策页，已采用正式卡片式页面。
- `/rules`：社区规则页，已采用正式卡片式页面。
- `/admin`：mock 管理后台，展示 mock 用户、邮箱验证、资料完整度、举报记录和允许邮箱域名。
- 首次匹配前“一封信”弹窗：第一次进入 `/match` 时通过 localStorage 只展示一次。
- 平台头像和默认用户头像：平台头像使用 `public/images/lianxin-letter-avatar.png`；用户默认头像由昵称首字生成，不上传真人照片。

当前版本仍是 mock MVP：

- 登录状态、用户资料、MBTI、偏好、匹配、暂停记录均保存在浏览器 localStorage 或 mock 数据中。
- 当前 MVP 不收集 QQ、微信、手机号等私人联系方式。
- 当前 MVP 不保存真实用户数据，不应直接开放给真实用户使用。
- 后续 Supabase 接入应保持 mock fallback，按小步迁移，不一次性替换全部逻辑。

## 2. 当前 mock/localStorage 数据审计

下表基于当前代码审计：`lib/mock/data.ts`、`lib/types.ts`、`lib/utils/auth.ts`、`lib/utils/storage.ts`、`lib/utils/matching.ts` 以及 `/login`、`/profile`、`/mbti`、`/preferences`、`/match`、`/account`、`/admin` 页面。

| 数据/字段 | 当前存在哪里 | 当前用途 | 未来是否进入 Supabase | 建议表名 | 优先级 |
|---|---|---|---|---|---|
| 登录状态 `sdut_match_auth` | localStorage，`lib/utils/auth.ts` | 判断用户是否完成 mock 邮箱验证，保护 `/profile`、`/mbti`、`/preferences`、`/match`、`/account` | 是，但应迁移为 Supabase Auth session，不直接建业务表 | Supabase Auth `auth.users` / session | P0 |
| 学生邮箱 `email` | `sdut_match_auth`、`sdut-match:user`、mock `User.email` | 登录验证、脱敏展示、联系同意后展示完整邮箱 | 是 | Auth user email；业务侧可建 `profiles.email_snapshot` 或 `users.email_domain` 只存必要冗余 | P0 |
| 邮箱域名 `emailDomain` | mock `User.emailDomain` | 验证 `stumail.sdut.edu.cn`，后台展示允许域名 | 是 | `users` 或 `profiles` 辅助字段；也可用 `allowed_email_domains` | P0 |
| 邮箱验证状态 `emailVerified` | mock `User.emailVerified` | 资料可信度、后台统计、匹配硬条件 | 是 | Supabase Auth confirmed state；业务表可冗余 `email_verified` | P0 |
| 用户角色 `role` | mock `User.role` | mock 后台区分 user/admin | 是 | `users.role` 或 `profiles.role`，建议独立 `users`/`user_roles` | P2 |
| 用户状态 `status` | `sdut-match:user`、mock `User.status` | 控制 active/paused/continuing/banned 等匹配资格 | 是 | `users.status` 或 `user_match_status` | P1 |
| 资料完成状态 | 当前由 `User.status` 和 `calculateProfileCompleteness(profile, mbti)` 推导 | 判断是否进入下一步、后台统计、资料可信度 | 是，优先推导，不建议只存死字段 | `profiles` + `mbti_results`，可加 `profile_completion_cache` | P1 |
| MBTI 完成状态 | `sdut-match:mbti` 是否有 `type` | 判断流程、可信度 badge、匹配理由 | 是 | `mbti_results` | P1 |
| 偏好完成状态 | `sdut-match:preferences` 是否存在及 `User.status` | 判断是否可进入匹配 | 是 | `preferences` | P1 |
| 首次来信已读状态 `lianxin_first_match_letter_seen` | localStorage，`FIRST_MATCH_LETTER_STORAGE_KEY` | 首次进入 `/match` 时只展示一次“一封信”弹窗 | 可选。若需要跨设备一致则进入 Supabase，否则可继续本地 | `user_onboarding_flags` 或 `profiles.first_match_letter_seen_at` | P3 |
| 用户基础资料 `Profile` | `sdut-match:profile`、mock `mockCurrentProfile`、`mockCandidates[].profile` | 资料页填写、匹配对象展示、完整度计算 | 是 | `profiles` | P1 |
| 昵称 `nickname` | `Profile.nickname` | 默认头像首字、展示名称、资料完整度 | 是 | `profiles.nickname` | P1 |
| 性别 `gender` | `Profile.gender` | 展示和性别偏好硬条件 | 是 | `profiles.gender` | P1 |
| 年龄 `age` | `Profile.age` | 展示、年龄偏好硬条件、未满 18 排除 | 是 | `profiles.age` | P1 |
| 学院 `college` | `Profile.college` | 展示、学院距离评分、后台资料完整度 | 是 | `profiles.college` | P1 |
| 年级 `grade` | `Profile.grade` | 展示、同年级偏好 | 是 | `profiles.grade` | P1 |
| 身高 `height` | `Profile.height` 可选 | 展示/偏好参考，不强制 | 是，可选 | `profiles.height` | P2 |
| 体重 `weight` | `Profile.weight` 可选 | 当前基本不用于匹配，不影响完整度 | 建议暂缓，若接入也必须可选且不参与可信度 | `profiles.weight` 可选或不建 | P3 |
| 个人简介 `bio` | `Profile.bio` 可选 | 展示、完整度加分 | 是，可选 | `profiles.bio` | P1 |
| 相处期待 `relationshipGoal` | `Profile.relationshipGoal` | 展示、匹配相处节奏评分 | 是 | `profiles.relationship_goal` | P1 |
| 兴趣标签 `interests` | `Profile.interests` | 展示、兴趣相似度评分 | 是 | `profiles.interests text[]` | P1 |
| 校园地点偏好 `campusScenePreferences` | `Profile.campusScenePreferences` | 展示、校园场景相似度评分 | 是 | `profiles.campus_scene_preferences text[]` | P1 |
| 活动式相处偏好 `activityPreferences` | `Profile.activityPreferences` | 展示、活动偏好相似度评分 | 是 | `profiles.activity_preferences text[]` | P1 |
| 照片路径 `photoUrl` | `Profile.photoUrl` 可选 | 当前仅作为可选展示路径，不上传 | 第三阶段再考虑；数据库只存 URL，不存图片二进制 | `profiles.photo_url` + Supabase Storage | P3 |
| 照片可见 `photoVisible` | `Profile.photoVisible` | 控制匹配卡是否展示照片 | 第三阶段再考虑 | `profiles.photo_visible` | P3 |
| 校园邮箱联系默认隐藏 | `Profile.contactVisibleAfterMutualConsent` + `MatchRecord.contact*Agreed` | 完整邮箱默认隐藏，双方同意后展示 | 是 | `contact_consents`，不建议放在 profile 中单独决定 | P2 |
| MBTI 结果 `MbtiResult` | `sdut-match:mbti`、mock `mockCurrentMbti` | 测试结果、破冰、匹配评分 | 是 | `mbti_results` | P1 |
| MBTI 各维度分数 | `MbtiResult.eScore/iScore/...` | 计算类型和结果展示 | 是 | `mbti_results` | P1 |
| MBTI 答案 `answers` | `MbtiResult.answers` | 可复盘测试；当前 mock 可为空 | 是，可选 JSONB | `mbti_results.answers_json` | P2 |
| 偏好设置 `Preferences` | `sdut-match:preferences`、mock `mockCurrentPreferences` | 偏好页保存、匹配硬条件和评分 | 是 | `preferences` | P1 |
| 目标性别 `targetGender` | `Preferences.targetGender` | 性别偏好硬条件 | 是 | `preferences.target_gender` | P1 |
| 年龄范围 `minAge/maxAge` | `Preferences` | 年龄偏好硬条件 | 是 | `preferences.min_age/max_age` | P1 |
| 身高范围 `minHeight/maxHeight` | `Preferences` 可选 | 未来偏好参考 | 是，可选 | `preferences.min_height/max_height` | P2 |
| 是否接受不同学院 | `Preferences.acceptDifferentCollege` | 学院硬条件 | 是 | `preferences.accept_different_college` | P1 |
| 是否希望对方有照片 | `Preferences.preferHasPhoto` | 当前参考字段，不作为硬排除 | 是，可选 | `preferences.prefer_has_photo` | P2 |
| 是否接受同年级 | `Preferences.acceptSameGrade` | 年级硬条件 | 是 | `preferences.accept_same_grade` | P1 |
| 偏好兴趣/场景/活动 | `Preferences.preferredInterests` 等 | 偏好设置展示，后续可用于匹配增强 | 是 | `preferences.preferred_interests` 等 | P1 |
| 相处期待偏好 | `Preferences.relationshipGoalPreference` | 相处节奏匹配评分 | 是 | `preferences.relationship_goal_preference` | P1 |
| 匹配结果 `MatchRecord` | `sdut-match:match`、mock `mockMatchRecord` | 本周匹配状态、双方选择、联系同意状态 | 是，第二阶段 | `matches` + `contact_consents` | P2 |
| 匹配分数 `score` | `MatchRecord.score` | 本周匹配参考分 | 是，注意不宜过度展示商品化评分 | `matches.score` | P2 |
| 匹配理由 `reasons` | `MatchRecord.reasons` / `generateMatchReasons` | 自然语言解释 | 是，JSONB | `matches.reasons_json` | P2 |
| 双方继续/停止选择 | `userADecision/userBDecision` | 决定 continuing/ended | 是 | `matches.user_a_decision/user_b_decision` | P2 |
| 双方同意后展示邮箱 | `contactRequesterAgreed/contactReceiverAgreed` | 完整邮箱展示条件 | 是，应拆为专表 | `contact_consents` | P2 |
| 拉黑 | 当前页面按钮只把当前 match status 改为 `blocked`，没有持久 blocks mock 表 | 阻断当前 mock 匹配；未来应阻止再次匹配 | 是 | `blocks` | P2 |
| 举报 | 当前页面按钮只把 match status 改为 `reported`；`/admin` 有静态 `reports` 数组 | mock 举报展示和结束当前匹配 | 是 | `reports` | P2 |
| 暂停匹配 | `sdut-match:user.status` + `sdut-match:pause-log` | 考试周暂停/恢复匹配 | 是 | `match_pause` 或 `pause_logs` | P2 |
| mock 后台用户 | `mockAdminUsers` + `mockCandidates` | 后台用户列表、统计 | 是，拆分到真实表 | `auth.users`、`profiles`、`users` | P3 |
| mock 后台举报数据 | `/admin` 页面本地 `reports` 数组 | 展示举报列表 | 是 | `reports` | P3 |

## 3. Supabase 表结构规划

### 3.1 Auth

用途：处理登录认证、学生邮箱验证、session 管理。

主要字段：

- 使用 Supabase Auth 内置 `auth.users.id uuid`。
- `auth.users.email text`：必须是 `@stumail.sdut.edu.cn`。
- `auth.users.email_confirmed_at timestamptz`：邮箱是否已验证。
- `auth.users.created_at timestamptz`。

是否第一阶段实现：是。

对应现有 mock：`sdut_match_auth`、`User.email`、`User.emailVerified`、`app/api/auth/mock-*`。

注意：第一阶段建议仍保留 mock fallback，新增 Supabase Auth 时不要一次性删除 mock 登录逻辑。

### 3.2 users / user_roles（可选但推荐）

用途：保存业务侧角色、匹配状态、封禁状态、邮箱域名冗余等 Auth 不适合直接表达的字段。

字段建议：

- `id uuid primary key references auth.users(id) on delete cascade`
- `email_domain text not null default 'stumail.sdut.edu.cn'`
- `role text not null default 'user' check (role in ('user','admin'))`
- `status text not null default 'incomplete_profile' check (status in ('unverified_email','incomplete_profile','needs_mbti','needs_preferences','active','paused','matched','continuing','banned'))`
- `created_at timestamptz default now()`
- `updated_at timestamptz default now()`

是否第一阶段实现：可以和 Auth 同步创建，但管理后台真实化放第三阶段。

对应现有 mock：`User.role`、`User.status`、`mockAdminUsers`。

### 3.3 profiles

用途：保存用户公开/半公开资料，支撑资料页、个人中心、匹配对象展示、资料完整度计算。

字段建议：

- `user_id uuid primary key references auth.users(id) on delete cascade`
- `nickname text not null`
- `gender text not null check (gender in ('男','女'))`
- `age int not null check (age >= 18 and age <= 35)`
- `college text not null`
- `grade text not null`
- `height int null`
- `weight int null`（建议暂缓或继续可选）
- `bio text null`
- `relationship_goal text not null`
- `interests text[] not null default '{}'`
- `campus_scene_preferences text[] not null default '{}'`
- `activity_preferences text[] not null default '{}'`
- `photo_url text null`（第三阶段 Storage 后再真正使用）
- `photo_visible boolean not null default false`
- `created_at timestamptz default now()`
- `updated_at timestamptz default now()`

是否第一阶段实现：是。

对应现有 mock：`Profile`、`sdut-match:profile`、`mockCurrentProfile`、`mockCandidates[].profile`。

### 3.4 mbti_results

用途：保存 MBTI 结果和答题记录，支撑 MBTI 页、资料可信度和匹配理由。

字段建议：

- `user_id uuid primary key references auth.users(id) on delete cascade`
- `type text not null`
- `e_score int not null default 0`
- `i_score int not null default 0`
- `s_score int not null default 0`
- `n_score int not null default 0`
- `t_score int not null default 0`
- `f_score int not null default 0`
- `j_score int not null default 0`
- `p_score int not null default 0`
- `answers_json jsonb not null default '{}'::jsonb`
- `created_at timestamptz default now()`
- `updated_at timestamptz default now()`

是否第一阶段实现：是。

对应现有 mock：`MbtiResult`、`sdut-match:mbti`、`mockCurrentMbti`。

### 3.5 preferences

用途：保存匹配偏好，支撑偏好页和匹配流程。

字段建议：

- `user_id uuid primary key references auth.users(id) on delete cascade`
- `target_gender text not null default '不限'`
- `min_age int not null default 18`
- `max_age int not null default 35`
- `min_height int null`
- `max_height int null`
- `accept_different_college boolean not null default true`
- `prefer_has_photo boolean not null default false`
- `accept_same_grade boolean not null default true`
- `preferred_interests text[] not null default '{}'`
- `preferred_campus_scenes text[] not null default '{}'`
- `preferred_activities text[] not null default '{}'`
- `relationship_goal_preference text[] not null default '{}'`
- `created_at timestamptz default now()`
- `updated_at timestamptz default now()`

是否第一阶段实现：是。

对应现有 mock：`Preferences`、`sdut-match:preferences`、`mockCurrentPreferences`。

### 3.6 matches

用途：保存每周匹配记录、分数、理由、双方继续/停止选择、匹配状态。

字段建议：

- `id uuid primary key default gen_random_uuid()`
- `user_a_id uuid references auth.users(id) on delete cascade`
- `user_b_id uuid references auth.users(id) on delete cascade`
- `week_start date not null`
- `score int not null default 0`
- `reasons_json jsonb not null default '[]'::jsonb`
- `status text not null default 'active' check (status in ('active','continuing','ended','blocked','reported'))`
- `user_a_decision text not null default 'undecided'`
- `user_b_decision text not null default 'undecided'`
- `created_at timestamptz default now()`
- `updated_at timestamptz default now()`
- `unique (user_a_id, week_start)` 和 `unique (user_b_id, week_start)` 或通过生成任务保证每人每周最多一个匹配。

是否第一阶段实现：否，第二阶段。

对应现有 mock：`MatchRecord`、`sdut-match:match`、`mockMatchRecord`、`findBestMatch`、`scoreCandidate`。

### 3.7 contact_consents

用途：保存双方是否同意通过校园邮箱联系。不要用 profile 字段直接决定是否展示完整邮箱。

字段建议：

- `id uuid primary key default gen_random_uuid()`
- `match_id uuid not null references matches(id) on delete cascade`
- `requester_id uuid not null references auth.users(id) on delete cascade`
- `receiver_id uuid not null references auth.users(id) on delete cascade`
- `requester_agreed boolean not null default true`
- `receiver_agreed boolean not null default false`
- `status text not null default 'pending' check (status in ('pending','accepted','declined'))`
- `created_at timestamptz default now()`
- `updated_at timestamptz default now()`

是否第一阶段实现：否，第二阶段。

对应现有 mock：`MatchRecord.contactRequesterAgreed`、`MatchRecord.contactReceiverAgreed`。

### 3.8 reports

用途：保存举报记录，支持安全处理和后台审核。

字段建议：

- `id uuid primary key default gen_random_uuid()`
- `reporter_id uuid not null references auth.users(id) on delete cascade`
- `reported_user_id uuid not null references auth.users(id) on delete cascade`
- `match_id uuid null references matches(id) on delete set null`
- `reason text not null`
- `detail text null`
- `status text not null default 'pending' check (status in ('pending','reviewed','resolved','rejected'))`
- `admin_note text null`
- `reviewed_by uuid null references auth.users(id)`
- `reviewed_at timestamptz null`
- `created_at timestamptz default now()`

是否第一阶段实现：否，第二阶段或第三阶段。

对应现有 mock：`/admin` 静态 `reports` 数组、`/match` 举报按钮。

### 3.9 blocks

用途：保存拉黑关系，拉黑后双方不再匹配。

字段建议：

- `id uuid primary key default gen_random_uuid()`
- `blocker_id uuid not null references auth.users(id) on delete cascade`
- `blocked_user_id uuid not null references auth.users(id) on delete cascade`
- `match_id uuid null references matches(id) on delete set null`
- `created_at timestamptz default now()`
- `unique (blocker_id, blocked_user_id)`

是否第一阶段实现：否，第二阶段。

对应现有 mock：`/match` 拉黑按钮当前只把 match status 改成 `blocked`。

### 3.10 match_pause

用途：记录暂停匹配、恢复匹配历史，支持考试周暂停和后台观察。

字段建议：

- `id uuid primary key default gen_random_uuid()`
- `user_id uuid not null references auth.users(id) on delete cascade`
- `reason text not null default 'manual_pause'`
- `started_at timestamptz not null default now()`
- `ended_at timestamptz null`
- `created_at timestamptz default now()`

是否第一阶段实现：否，第二阶段。

对应现有 mock：`sdut-match:pause-log`、`User.status = paused`。

### 3.11 admin 审核相关字段

用途：支撑第三阶段真实后台管理、举报处理、封禁/解除封禁。

字段建议：

- `users.role`：`user/admin`。
- `users.status`：`active/paused/continuing/banned` 等。
- `reports.status/admin_note/reviewed_by/reviewed_at`。
- `user_safety_flags` 可选：记录多次举报、高风险行为、限制匹配到期时间。
- `audit_logs` 可选：记录管理员操作。

是否第一阶段实现：否，第三阶段。

对应现有 mock：`/admin` 页用户列表、举报列表、暂停/封禁统计。

## 4. 分阶段接入建议

### 第一阶段：只接认证和三张核心资料表

只建议接：

- Supabase client。
- Supabase Auth 学生邮箱登录。
- `profiles`。
- `mbti_results`。
- `preferences`。

目标：让用户从登录到资料、MBTI、偏好设置能够真实保存，但保留 mock fallback，降低风险。

不建议在第一阶段接真实每周匹配、举报、拉黑、后台管理或 Storage。

### 第二阶段：接匹配与安全交互

再接：

- `matches`。
- 双方同意后展示完整校园邮箱，即 `contact_consents`。
- 暂停匹配，即 `match_pause` + 用户状态。
- 拉黑 `blocks`。
- 举报 `reports`。

目标：让 `/match` 页面从 localStorage 迁移到真实后端，但仍保留每一步 UI 的现有体验。

### 第三阶段：接后台和更完整运营能力

再接：

- 后台真实管理。
- 举报审核、状态流转。
- 封禁/限制匹配。
- 数据导出/删除账号。
- Supabase Storage 照片功能。

注意：Storage 和照片上传属于隐私风险更高的功能，应最后做，并且要有明确照片删除、可见性、审核和授权策略。

## 5. RLS 权限原则

核心原则：默认最小权限，前端只使用 anon key，永远不要在前端暴露 `service_role`。

建议规则：

- 用户只能读写自己的 `profiles`。
- 用户只能读写自己的 `mbti_results`。
- 用户只能读写自己的 `preferences`。
- 用户不能随便读取别人完整资料。
- 匹配成功后，用户只能读取自己参与的 `matches`。
- 匹配对象资料应通过受控视图或 RPC 返回，只返回必要字段：昵称、性别、年龄、学院、年级、相处期待、兴趣、校园场景、活动偏好、MBTI 类型、资料完整度提示等。
- 完整邮箱默认隐藏。匹配成功后默认只展示邮箱已验证状态或脱敏邮箱。
- 只有 `contact_consents` 中双方都同意后，才允许返回完整校园邮箱。
- 举报只能本人创建，普通用户不能读取别人举报详情。
- 举报详情仅管理员通过安全服务端接口或 admin RLS 读取。
- 拉黑只能本人创建和读取自己的 block 记录。
- 任何用户不得读取自己无关的 `blocks`、`reports`、`match_pause` 细节。
- `service_role` 只能放服务端环境变量或受控后台任务中，不能进入浏览器包、不能写到 `.env.local` 以外、不能提交 Git。

## 6. 环境变量规划

未来 Supabase 接入需要：

- `NEXT_PUBLIC_SUPABASE_URL`：Supabase 项目 URL，可暴露给前端。
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`：Supabase anon key，可暴露给前端，但必须配合正确 RLS。
- `SUPABASE_SERVICE_ROLE_KEY`：高权限密钥，只允许服务端使用，不能暴露给前端，不能提交 Git。

约束：

- `.env.local` 不能提交 Git。
- 不要把真实密钥写进 README、测试文件、截图或聊天记录。
- 可以后续新增或更新 `.env.example`，但本次规划不改 `.env.example`。
- 本次不创建 `.env.local`。

## 7. 代码接入点

未来可能改动的文件和职责：

| 文件/模块 | 未来职责 |
|---|---|
| `lib/supabase/client.ts` | 浏览器 Supabase client，使用 anon key。 |
| `lib/supabase/server.ts` | 如果引入服务端组件/API，可创建 server client。 |
| `lib/auth.ts` 或 `lib/utils/auth.ts` | 从 mock auth 迁移到 Supabase Auth session；保留 mock fallback。 |
| `lib/profile.ts` | 封装 `profiles` 查询、保存、完整度所需字段。 |
| `lib/mbti.ts` | 封装 MBTI 结果保存、读取。 |
| `lib/preferences.ts` | 封装匹配偏好保存、读取。 |
| `lib/matches.ts` | 第二阶段封装匹配记录、联系同意、继续/停止选择。 |
| `app/login/page.tsx` | 从 mock 验证码逐步接 Supabase Auth；不要改登录页视觉。 |
| `app/profile/page.tsx` | 从 localStorage 读写迁移到 `profiles`。 |
| `app/mbti/page.tsx` | 从 localStorage 读写迁移到 `mbti_results`。 |
| `app/preferences/page.tsx` | 从 localStorage 读写迁移到 `preferences`。 |
| `app/match/page.tsx` | 第二阶段迁移到 `matches`、`contact_consents`、`reports`、`blocks`。 |
| `app/account/page.tsx` | 接入真实账号状态、暂停匹配、删除账号/资料入口。 |
| `app/admin/page.tsx` | 第三阶段接真实后台，必须区分 admin 权限。 |
| `middleware.ts` | 可选，用于基于 Supabase session 做路由保护；初期也可继续客户端保护。 |
| `supabase/migrations/*.sql` | 维护真实 schema、RLS 策略、索引、触发器。 |

## 8. 风险清单

- RLS 配错：可能导致用户读取别人完整资料、邮箱、举报或拉黑记录。
- `service_role` 泄露：一旦进入前端或 Git，等同绕过所有 RLS。
- 邮箱验证绕过：如果只靠前端校验 `@stumail.sdut.edu.cn`，攻击者可能绕过；后端/Auth 侧也必须校验。
- localStorage 和 Supabase 状态不同步：迁移期可能出现页面读本地旧状态、数据库读新状态的错乱。
- mock 数据结构和数据库结构不一致：例如 `MatchRecord.contactRequesterAgreed` 未来拆成 `contact_consents`，需要适配层。
- 一次性改太多导致项目不稳定：登录、资料、MBTI、偏好、匹配不应同一次全部替换。
- Next.js `.next` 缓存干扰测试：本地预览前应使用 `npm run clean` 或手动删除 `.next` 后重启。
- 真实邮箱验证码体验：邮件延迟、垃圾箱、学校邮箱限制都可能影响登录转化。
- 管理后台权限边界：后台页面不能只靠前端隐藏，必须有服务端/RLS 权限控制。
- 数据删除不完整：删除账号时需要同步删除 profiles、preferences、mbti_results、matches 关联视图、Storage 对象等。

## 9. 推荐执行顺序

从稳定提交 `2676aef`（用户口头简称 `267aef`）开始，按小步提交：

1. Step 0：确认稳定状态。
   - `git status` 干净。
   - `npm.cmd run smoke`、`npm.cmd run lint`、`npm.cmd run build` 通过。
   - 人工确认 `/login` 到 `/match` 全流程仍正常。

2. Step 1：只新增 Supabase client 和 `.env.example`。
   - 不接任何页面。
   - 不改登录页视觉。
   - 不创建 `.env.local`，只说明变量。

3. Step 2：接 Auth。
   - 保留 mock fallback。
   - 后端和前端都校验 `@stumail.sdut.edu.cn`。
   - 登录成功后统一 session 来源，避免 localStorage/Auth 双状态冲突。

4. Step 3：接 profile。
   - `/profile` 保存到 `profiles`。
   - `/account` 读取 `profiles`。
   - 资料完整度继续用现有 `calculateProfileCompleteness`。

5. Step 4：接 MBTI。
   - `/mbti` 保存到 `mbti_results`。
   - `/account` 和 `/match` 读取 MBTI 类型。

6. Step 5：接 preferences。
   - `/preferences` 保存到 `preferences`。
   - 暂时不改变匹配算法，只替换数据来源。

7. Step 6：人工完整流程检查。
   - 新用户登录、填资料、做 MBTI、设偏好、进入匹配页。
   - 退出登录、重新登录、刷新页面。
   - `npm.cmd run build` 和正式预览检查。

8. Step 7：再考虑 matches。
   - 设计每周匹配生成任务或服务端 RPC。
   - 接 `matches`、`contact_consents`、`match_pause`、`reports`、`blocks`。

## 10. 明确不要做的事

现阶段不要做：

- 不接 Supabase Storage。
- 不做真人照片上传。
- 不做真实匹配算法或自动 cron 匹配。
- 不做后台真实管理。
- 不做举报封禁真实处理。
- 不一次性替换全部 mock。
- 不删除 mock fallback。
- 不提交真实密钥。
- 不创建或提交 `.env.local`。
- 不改登录页视觉。
- 不恢复 QQ/微信等私人联系方式。
- 不采集身份证、学生证照片、宿舍号、精确住址、手机号等高风险信息。

## 结论

Supabase 接入应从“认证 + 个人资料 + MBTI + 偏好”开始，先把当前完整 mock 流程的数据保存从 localStorage 平稳迁移到云端，再考虑真实匹配、联系同意、安全操作和后台管理。这样能最大程度保留当前稳定 MVP 的体验，同时逐步降低隐私和权限风险。
