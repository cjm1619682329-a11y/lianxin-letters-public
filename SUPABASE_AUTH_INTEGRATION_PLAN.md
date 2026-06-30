# 莲心来信 Supabase Auth 接入规划

## 1. 当前 mock 登录流程梳理

当前项目仍是 mock MVP，登录、资料、匹配状态都依赖本地浏览器状态，不连接 Supabase，不保存真实用户数据。

### 1.1 学生邮箱输入

- 登录页：`app/login/page.tsx`
- 邮箱校验：`isSdutStudentEmail(email)`
- 当前规则：只允许 `@stumail.sdut.edu.cn`
- 登录页会将输入邮箱标准化为小写并去除首尾空格。
- 不合法邮箱会显示当前统一错误提示。

### 1.2 mock 验证码

- 获取验证码接口：`app/api/auth/mock-code/route.ts`
- 登录接口：`app/api/auth/mock-login/route.ts`
- 当前 mock 验证码固定为：`123456`
- `mock-code` 只做邮箱格式校验并返回模拟发送成功。
- `mock-login` 会校验邮箱、验证码、年满 18 岁、在校学生、同意社区规则和隐私政策。

### 1.3 登录成功后的进入路径

登录成功后：

- `app/login/page.tsx` 写入 `sdut-match:user`
- 调用 `saveMockAuth(normalizedEmail)` 写入 `sdut_match_auth`
- 页面跳转到 `/profile`

后续流程为：

1. `/profile` 保存资料后进入 `/mbti`
2. `/mbti` 首次完成测试后进入 `/preferences`
3. `/preferences` 保存偏好后进入 `/match`
4. `/account` 作为档案总览与编辑入口

受保护页面通过 `useRequireMockAuth()` 检查本地登录状态。未通过时跳转到：

```text
/login?reason=auth
```

### 1.4 当前依赖 localStorage 的状态

当前主要 localStorage key：

| key | 当前用途 | 后续 Supabase 对应 |
| --- | --- | --- |
| `sdut_match_auth` | mock 登录状态，包含 email、emailVerified、loginAt | Supabase Auth session |
| `sdut-match:user` | 当前 mock 用户基础状态 | `auth.users` + `profiles` |
| `sdut-match:profile` | 当前用户资料 | `profiles` |
| `sdut-match:mbti` | MBTI 结果 | `mbti_results` |
| `sdut-match:preferences` | 匹配偏好 | `preferences` |
| `sdut-match:match` | 当前 mock 匹配记录 | `matches` |
| `sdut-match:pause-log` | 暂停匹配记录 | `match_pauses` 或后续日志表 |
| `lianxin_profile_intro_letter_seen` | 资料填写前提醒是否已读 | 可继续保留本地 |
| `lianxin_first_match_letter_seen` | 首次进入匹配页的一封信是否已读 | 可继续保留本地 |
| `lianxin_match_opening_line_{matchId}` | 写给 TA 的第一句话 | `contact_consents.opening_line` |
| `lianxin_contact_exchange_letter_seen_{matchId}` | 交换邮箱后弹窗是否已看过 | 可继续保留本地或记录到 consent 状态 |

建议：弹窗已读状态可以继续保留在本地，不必第一批入库。真实身份、资料、MBTI、偏好和联系方式同意状态应逐步迁移到 Supabase。

## 2. Supabase Auth 目标流程

### 2.1 学生邮箱限制

Supabase Auth 接入后仍必须保留：

- 只允许 `@stumail.sdut.edu.cn`
- 前端提交前校验
- 服务端/数据库层二次校验
- 不允许 `@sdut.edu.cn`、QQ、163、Gmail、Outlook 等邮箱

前端校验只能作为体验优化，不能作为唯一安全边界。

### 2.2 邮箱验证码 / magic link / OTP 方案选择

推荐优先考虑 Supabase Email OTP：

- 用户输入学生邮箱
- Supabase 发送一次性验证码或 magic link
- 用户完成验证后建立 Supabase Auth session
- 登录页视觉和交互可以尽量保持现状

方案比较：

| 方案 | 优点 | 风险/成本 | 建议 |
| --- | --- | --- | --- |
| Email OTP 验证码 | 接近当前 mock 验证码体验，改动较小 | 需要配置邮件模板和域名发送能力 | 优先 |
| Magic link | 实现简单，安全性较好 | 用户需要跳转邮箱链接，移动端体验需测试 | 可备选 |
| 密码登录 | 常规但更重 | 要处理密码重置和账号安全 | 暂不优先 |

### 2.3 登录成功后如何建立用户身份

Supabase Auth 登录成功后：

1. Supabase 建立 session。
2. 通过 `auth.user.id` 获取稳定用户 id。
3. 检查或创建 `profiles` 记录。
4. 将邮箱写入 `profiles.email`，并记录 `email_verified`。
5. 后续 `profiles`、`mbti_results`、`preferences` 都以 `auth.users(id)` 作为关联主键。

### 2.4 和 profiles / mbti_results / preferences 的关联

建议关联方式：

- `profiles.id = auth.users.id`
- `mbti_results.user_id = auth.users.id`
- `preferences.user_id = auth.users.id`

迁移初期不要一次性替换所有页面。可以先在 Auth 层建立身份，再逐步把页面读写从 localStorage 切到 Supabase。

### 2.5 保留 mock fallback

为了避免一次性改坏当前 mock MVP，建议前期保留 mock fallback：

- 默认仍走当前 mock 登录流程。
- 新增一个明确开关控制 Supabase Auth。
- Supabase 配置缺失时自动保持 mock 流程，不影响 build。
- 每次只切一个页面或一个数据模块。

## 3. 分阶段接入路线

### 3C：Supabase Auth 最小连通性检查

目标：

- 不改 UI。
- 不替换登录页。
- 只新增最小测试 helper 或脚本，确认 client 能创建、env 能读取。
- 不打印 token，不打印 key。
- 不创建真实用户。

### 3D：新增 Auth helper，不接页面

目标：

- 新增 `lib/auth/supabase-auth.ts` 或类似 helper。
- 封装发送 OTP、验证 OTP、读取 session、退出登录等函数。
- 暂不在页面调用。
- 保留 mock auth helper。

### 3E：登录页增加可控开关，默认仍 mock

目标：

- 增加内部开关，例如 `NEXT_PUBLIC_AUTH_MODE=mock|supabase`。
- 默认值仍为 `mock`。
- 登录页 UI 不变，逻辑根据开关走不同实现。
- Supabase Auth 未配置时不能破坏 mock 流程。

### 3F：小范围接入 Supabase Auth

目标：

- 在本地或测试环境中启用 Supabase Auth。
- 只接学生邮箱登录，不迁移资料。
- 登录成功后仍可暂时写 localStorage，确保旧页面流程不坏。
- 逐步用 Supabase session 替代 `sdut_match_auth`。

### 3G：再考虑把资料迁到数据库

目标：

- 先接 `profiles`
- 再接 `mbti_results`
- 再接 `preferences`
- 最后接 `matches`、`contact_consents`、`reports`、`blocks`、`match_pauses`

## 4. 风险清单

- 不要暴露 service-role key。
- 不要提交 `.env.local`。
- 不要在前端打印 token、URL key、session、refresh token。
- 不要让普通用户读写别人的 `profiles`、`preferences`、`mbti_results`。
- 不要在双方同意前暴露完整校园邮箱。
- 不要把 `contact_consents.opening_line` 做成单方可读。
- 不要绕过 `@stumail.sdut.edu.cn` 校验。
- 不要让 Supabase 配置缺失导致当前 mock MVP 无法 build。
- 不要一次性替换 mock/localStorage，避免稳定版本大面积回退。
- 不要把 Auth 接入和资料、匹配、举报、后台真实化混在一个提交里。

## 5. 下一步建议

下一步建议只做第三阶段 C：Supabase Auth 最小连通性检查。

3C 仍然不替换登录页，不改变当前 mock 登录流程，不改 `/profile`、`/mbti`、`/preferences`、`/match`、`/account` 的数据来源。它只应验证：

- `.env.local` 在本地存在时 Supabase public env 可以被读取。
- `createSupabaseBrowserClient()` 和 `createSupabaseServerClient()` 可以按需创建 client。
- 缺少 env 时不会影响当前 mock MVP build。
- 不输出真实 key，不执行 SQL，不创建真实用户。

只有 3C 检查稳定后，再进入 3D 新增 Auth helper。
## 6. 3D Auth helper 已完成的准备

本阶段只完成 Auth helper 的准备工作，不接登录页，不替换当前 mock/localStorage 流程。

已完成：

- 新增 `lib/auth/student-email.ts`，集中维护山东理工大学学生邮箱规则。
- 学生邮箱域名统一为 `stumail.sdut.edu.cn`。
- 提供 `normalizeStudentEmail`、`isSdutStudentEmail`、`assertSdutStudentEmail`、`maskStudentEmail`。
- 新增 `lib/auth/supabase-auth.ts`，作为未来 Supabase Auth 接入的工具入口。
- 提供 `validateStudentEmailForAuth`、`getStudentAuthRedirectPath`、`createAuthErrorMessage` 等轻量 helper。

仍然没有做：

- 未接入 `/login`。
- 未发送真实验证码。
- 未调用 `signInWithOtp`。
- 未读取或修改 `.env.local`。
- 未创建 Supabase client。
- 未替换当前 mock 登录状态。
- 当前页面仍然全部使用 mock/localStorage 流程。

下一阶段如果继续推进，应先在不改 UI 的前提下增加可控开关，默认仍保持 mock 模式，再小范围验证 Supabase Auth。
## 7. 3E Auth 模式开关

本阶段新增了 Auth mode 开关，但默认仍然是 `mock`，当前登录页默认行为不变。

已完成：

- 新增 `NEXT_PUBLIC_LIANXIN_AUTH_MODE=mock` 示例配置。
- 新增 `lib/auth/auth-mode.ts`，集中判断当前 Auth 模式。
- 支持 `mock` 和 `supabase` 两种模式。
- 环境变量为空、缺失或非法时，一律回退到 `mock`。
- 登录页在默认 `mock` 模式下仍然使用现有 mock-code / mock-login 流程。

仍然没有做：

- 未发送真实验证码邮件。
- 未调用 `signInWithOtp`。
- 未替换当前 mock/localStorage 登录流程。
- 未接入 Supabase Auth。
- 未修改资料、MBTI、偏好、匹配、个人中心等业务页面逻辑。

下一步才是 3F：在受控环境中小范围接入 Supabase Auth。3F 也应继续保持可回退到 mock，避免一次性破坏当前稳定 MVP。
## 8. 3F-1 Supabase Auth API 路由准备

本阶段只新增 Supabase Auth API route，为后续登录页接入做准备。当前默认 Auth mode 仍为 `mock`，所以这些接口默认不会发送真实验证码邮件。

已完成：

- 新增 `app/api/auth/supabase-code/route.ts`。
- 新增 `app/api/auth/supabase-login/route.ts`。
- 两个接口都会先校验 `@stumail.sdut.edu.cn` 学生邮箱。
- 两个接口都会先检查 Auth mode。
- 当 Auth mode 不是 `supabase` 时，直接返回 `Supabase Auth is not enabled`。
- 只有 Auth mode 明确为 `supabase` 时，才允许进入 Supabase Auth 调用分支。

仍然没有做：

- 登录页仍未接入 Supabase Auth。
- 当前 mock/localStorage 流程不变。
- 默认不会发送真实验证码邮件。
- 默认不会调用 Supabase OTP 验证。
- 不返回 access token、refresh token 或 session。
- 不执行 SQL，不创建数据库表。

下一步 F-2 才考虑在 `supabase` 模式下把登录页接到这些 API；默认 `mock` 模式仍应保持当前稳定 MVP 流程。
## 9. 3F-2 登录页受控分流

本阶段让登录页具备 Auth mode 分流能力，但默认仍然是 `mock`，当前稳定登录流程不变。

已完成：

- 登录页已支持根据 Auth mode 选择请求接口。
- `mock` 模式仍为默认。
- `mock` 模式获取验证码仍调用 `/api/auth/mock-code`。
- `mock` 模式提交验证码仍调用 `/api/auth/mock-login`。
- `mock` 模式验证码仍然是 `123456`。
- `supabase` 模式下获取验证码会调用 `/api/auth/supabase-code`。
- `supabase` 模式下提交验证码会调用 `/api/auth/supabase-login`。
- 前端不会直接创建 Supabase client。
- 前端不会直接调用 `signInWithOtp` 或 `verifyOtp`。

仍然没有做：

- 未执行 SQL。
- 未迁移 `profiles`、`mbti_results`、`preferences`。
- 未修改匹配、联系方式同意、举报、拉黑等业务逻辑。
- 未修改 `/profile`、`/mbti`、`/preferences`、`/account`、`/match` 等业务页面。
- 未返回或展示 access token、refresh token、session。

下一步建议是在本地手动切换 `NEXT_PUBLIC_LIANXIN_AUTH_MODE=supabase`，只用真实山东理工大学学生邮箱小范围测试验证码链路。测试前仍应确认不要打印 URL、key、token、session，且随时可以切回 `mock` 模式。
## 10. 3G 本地身份状态统一

本阶段统一了 mock / Supabase 登录成功后的本地身份状态写入方式，但仍然没有把资料、MBTI、偏好或匹配数据迁移到数据库。

已完成：

- 新增 `lib/auth/local-session.ts`，集中管理本地登录状态 key 和读写函数。
- 登录成功后统一写入 `sdut_match_auth`，兼容当前受保护页面的本地登录检查。
- 本地身份状态只保存：`authMode`、`userId`、`email`、`emailVerified`、`loggedInAt`。
- mock 登录成功后写入 `authMode: "mock"`。
- Supabase 登录成功后写入 `authMode: "supabase"`，并保存 Supabase 返回的 `user.id` 和学生邮箱。
- 退出登录继续清理同一个本地身份状态 key。
- `app/api/auth/supabase-login/route.ts` 成功时只返回最小用户信息：`id` 和 `email`。

明确没有做：

- 没有保存 `access_token`、`refresh_token`、`session`、`JWT` 或任何敏感 token。
- 没有读取、打印或修改 `.env.local`。
- 没有执行 SQL。
- 没有创建数据库表。
- 没有迁移 `profiles`、`mbti_results`、`preferences`、`matches` 到 Supabase。
- 没有修改资料、MBTI、偏好、匹配等业务页面的数据来源。

下一步建议：设计 `profiles`、`mbti_results`、`preferences` 的最小数据库写入方案，并继续保留 mock/localStorage fallback，避免一次性替换导致当前 MVP 不稳定。

## 3H 第一批数据库表接入记录

第四阶段 D 已经在不替换 mock/localStorage 的前提下，把第一批 Supabase 表接入到受控 API route：

- `app/api/auth/session/route.ts`：只返回当前 Supabase session 的最小用户信息 `{ id, email }`，不返回 token/session/JWT。
- `app/api/db/profile/route.ts`：读取和 upsert 当前用户自己的 `profiles` 记录。
- `app/api/db/mbti-result/route.ts`：读取和 upsert 当前用户自己的 `mbti_results` 记录。
- `app/api/db/preferences/route.ts`：读取和 upsert 当前用户自己的 `preferences` 记录。
- `lib/db/phase1.ts`：提供前端 fetch helper，页面失败时继续 fallback 到 localStorage。

当前登录页和 Auth 行为仍保持受控：

- 默认 auth mode 仍可使用 mock。
- Supabase Auth 登录成功后，本地只保存 `userId`、`email`、`authMode`、`emailVerified`、`loggedInAt`。
- 不把 access_token、refresh_token、session、JWT 保存到 localStorage。
- 页面仍未迁移 matches/contact/reports/blocks/admin。

后续建议：

- 先人工验证 Supabase 模式下前三张表读写。
- 再进入第二批 `matches` / `contact_consents` 的 schema 与 RLS 单独审查。
- 不建议在同一阶段把匹配、联系方式同意、举报、拉黑一起接入。

## 第四阶段 E：第一批数据库接入回归检查

本阶段对 Auth 与第一批数据库接入之间的安全边界做了回归检查：

- `app/api/auth/session/route.ts` 只返回 `{ id, email }`，不返回 token、session 或 JWT。
- `app/api/auth/supabase-login/route.ts` 仍只返回最小用户信息，不把 Supabase session 写入前端 localStorage。
- `lib/auth/local-session.ts` 仍只保存 `authMode`、`userId`、`email`、`emailVerified`、`loggedInAt`。
- `/profile`、`/mbti`、`/preferences` 仍保持 localStorage fallback；数据库读写失败不会阻断用户流程。
- `mbti_results` 的服务端写入路径已进一步贴合“只能做一次”，已有结果时不覆盖。
- `supabase-code` route 已补充安全错误码，OTP 限流会以 `OTP_RATE_LIMITED` 返回，而不是被伪装为普通格式错误。

当前仍未改变：

- mock auth 默认模式仍可用。
- mock 验证码仍为 `123456`。
- match/contact/report/block/admin 仍未接入 Supabase。
- 完整邮箱交换逻辑仍未迁移到数据库。

下一步建议进入第二批表设计前检查，重点是 `matches` / `contact_consents` 的 RLS、RPC/view、以及双方同意后展示完整邮箱和 opening line 的安全路径。

## 第五阶段 D：第二批数据库 API/helper 准备

第二批表已在 Supabase SQL Editor 中执行成功后，本阶段新增了第二批 API route 与前端 helper，但没有接入 `app/match/page.tsx`。

新增 API 范围：

- `matches`
- `match_decisions`
- `contact_consents`
- `reports`
- `blocks`
- `match_pauses`

新增 helper：

```text
lib/db/match-phase.ts
```

当前安全状态：

- 所有 API 使用 `auth.getUser()` 获取当前用户。
- 不信任前端传来的 `user_id`。
- 不使用 service_role。
- 不返回 token/session/JWT。
- `contact-consent` 不返回对方完整邮箱或 opening_line。
- `contact-mutual` 在安全 RPC/view 未准备前只返回 `MUTUAL_CONTACT_RPC_NOT_READY`。
- 当前仍未实现真实匹配生成逻辑。
- 当前仍保留 mock/localStorage fallback。
- `/match` 页面尚未接入这些 API。

下一步建议：先单独设计 mutual contact RPC/view，再考虑把 `/match` 页面从 mock/localStorage 小步迁移到第二批 API。

## 第五阶段 E：/match 小范围接入第二批 API

`/match` 页面已开始小范围接入第二批数据库 API，但仍然保留 mock/localStorage fallback。

当前行为：

- 页面会优先尝试读取当前 Supabase session 用户参与的 `matches`。
- 没有数据库 match、没有 Supabase session、API 失败或数据不完整时，继续使用 mock 匹配结果。
- 匹配选择会继续保存本地状态；如果当前 match 来自数据库，会额外尝试写入 `match_decisions`。
- 交换校园邮箱同意会继续保存本地状态；如果当前 match 来自数据库，会额外尝试写入 `contact_consents`。
- 对方完整邮箱和对方 opening line 只能通过 `contact-mutual` 安全接口返回。
- 如果 `contact-mutual` 未准备好或双方未同意，不展示对方完整邮箱和 opening line。

仍未实现：

- 没有真实匹配生成逻辑。
- 没有站内聊天。
- 没有消息数据库。
- 没有移除 mock/localStorage fallback。
- 没有把 match/contact 逻辑完全迁移到 Supabase。

下一步建议：

- 单独设计并审查 mutual contact RPC/view。
- 人工验证双方同意前无法读取对方完整邮箱和 opening line。
- 再决定是否继续把 report/block/pause 的 UI 操作接入数据库。

## 第五阶段 E 合并版：匹配页数据库联调 + 测试 seed 模板

`/match` 页面已具备数据库联调能力，但仍保留 mock/localStorage fallback。

当前能力：

- 有 Supabase session 且数据库存在当前用户参与的 match 时，页面优先使用数据库 match 的 `id`、`status`、`score`、`reasons` 等记录。
- 对方展示资料暂时仍可以使用 mock 候选人作为视觉 fallback，避免真实资料联调前白屏。
- 没有数据库 match、没有 session、API 失败或数据不完整时，页面继续显示 mock 匹配。
- 匹配选择会尝试写入 `match_decisions`。
- 交换校园邮箱同意会尝试写入 `contact_consents`，并携带当前用户的 opening line。
- 对方完整邮箱和 opening line 只能通过 `contact-mutual` 返回；未双方同意或安全接口未准备时不展示。

新增测试模板：

```text
supabase/drafts/003_match_test_seed_template.sql
```

该文件仅用于人工联调：

- 不在 migrations 目录。
- 不可直接执行。
- 需要从 Supabase Authentication -> Users 手动复制两个测试用户 UUID 后替换占位符。
- 只插入一条 `matches` 测试数据。
- 不插入 `contact_consents` 或真实邮箱。

下一步建议：

- 用测试账号人工插入一条 match，验证 `/match` 数据库路径。
- 继续保持 `contact-mutual` 的安全边界，先不要绕过它展示完整邮箱。
- 后续再单独设计 mutual contact RPC/view，使双方同意后可以安全返回对方邮箱和 opening line。

## 第五阶段 G + 第六阶段 A：匹配安全回归与真实匹配生成方案

已新增匹配与联系方式交换安全回归记录：

```text
MATCH_CONTACT_FLOW_REGRESSION.md
```

该记录确认：

- 已人工插入测试 match。
- `/match` 数据库路径已可用。
- 无数据库 match 时仍可 fallback 到 mock。
- 匹配选择和交换邮箱流程无明显报错。
- 当前没有提前暴露对方完整邮箱或 opening line。

已新增真实匹配生成方案：

```text
MATCH_GENERATION_PLAN.md
```

下一阶段方向：

- 先设计纯 TypeScript 匹配评分模块。
- 再设计受控候选读取 API。
- 再设计仅开发/管理员可用的 match 生成 API。
- 在真实匹配生成完成前，继续保留 mock/localStorage fallback。
- 在 `contact-mutual` 安全路径确认前，不允许绕过它展示完整邮箱或 opening line。

## 第六阶段 B：纯匹配评分模块准备

本阶段新增了真实匹配生成前的纯 TypeScript 评分模块，但没有改变 Auth、数据库写入或页面流程。

已完成：

- 新增 `lib/matching/types.ts`，用于定义后续匹配评分输入和输出类型。
- 新增 `lib/matching/scoring.ts`，用于执行候选过滤、评分和排序。
- 新增 `scripts/check-match-scoring.mjs`，用于本地样例校验。

当前仍然没有做：

- 没有读取 `.env.local`。
- 没有执行 SQL。
- 没有连接 Supabase 数据库。
- 没有使用 service_role。
- 没有生成真实 `matches`。
- 没有修改 `/match` 页面。
- 没有改变 mock/localStorage fallback。
- 没有保存或输出 access token、refresh token、session、JWT。

评分模块的输出理由只允许作为非敏感展示文案参考。后续若进入数据库写入阶段，仍需要由服务端受控流程生成 `matches`，并继续通过 `contact-mutual` 控制完整邮箱和 opening line 的展示。

下一步建议：第六阶段 C 只做数据库资料到评分输入对象的转换层，继续不写 `matches`，确认字段映射稳定后再考虑受控生成 API。
## 第六阶段 C：数据库行转换层与候选读取安全边界

本阶段只为后续真实匹配生成补齐数据转换和安全边界，不改变登录、资料、MBTI、偏好或 `/match` 页面流程。

已完成：

- 新增 `lib/matching/db-adapter.ts`，把 `profiles`、`mbti_results`、`preferences` 行转换为评分模块需要的 `MatchingUserInput`。
- 新增 `app/api/matching/candidates/route.ts`，作为候选读取安全边界草案。
- 新增 `scripts/check-match-db-adapter.mjs`，用假数据验证转换层和 hard filter。

安全边界：

- 不读取 `.env.local`。
- 不执行 SQL。
- 不连接 Supabase 读取全站候选。
- 不使用 service_role。
- 不返回其他用户资料。
- 不返回完整邮箱、opening line、token、session 或 JWT。
- 不生成真实 `matches`。
- 不修改 `/match` 页面。

候选读取原则：

- 普通用户不能通过 API 获取全站 profiles。
- 当前候选 API 只返回候选池需要受控生成的状态说明。
- 后续真实候选读取必须在 server-only 的受控生成流程中进行。
- 只匹配异性仍是 hard filter，不是偏好项；性别缺失或未知时不进入真实匹配。

下一步建议：第六阶段 D 设计受控 match 生成 API，但在实现前必须继续审查权限、RLS、service_role 使用边界和联系方式泄露风险。
## 第六阶段 D：纯 match 生成器与受控生成 API 占位

本阶段新增了真实匹配生成前的纯内存生成器，但没有把它接入 Supabase，也没有生成真实数据库记录。

已完成：

- 新增 `lib/matching/generator.ts`，根据纯输入用户列表生成 match 草案。
- 新增 `app/api/matching/generate/route.ts`，作为未来受控生成入口的安全占位。
- 新增 `scripts/check-match-generation.mjs`，用假数据做本地模拟校验。

安全边界：

- 没有读取 `.env.local`。
- 没有执行 SQL。
- 没有连接 Supabase 数据库。
- 没有使用 service_role。
- 没有修改 `/match` 页面。
- 没有写入 `matches`、`match_decisions`、`contact_consents`。
- 没有返回或保存 token/session/JWT。
- 没有暴露完整邮箱或 opening line。

下一步建议：第六阶段 E 只设计受控生成权限方案，重点审查是否需要 server-only privileged key、如何限制触发者、如何避免普通前端读取候选池，以及如何确保 reasons 只包含非敏感内容。
## 第六阶段 E：受控生成权限方案

本阶段只完成真实 match 生成的权限方案设计和 generate API 安全门禁加固，没有接入真实生成。

已完成：

- 新增 `MATCH_GENERATION_SECURITY_PLAN.md`。
- 加固 `app/api/matching/generate/route.ts` 注释，明确当前不读取候选池、不写 `matches`。
- 新增 `scripts/check-match-generation-security.mjs`，检查 generate route 仍是安全占位，并验证同性候选不会生成 match。

仍未做：

- 没有读取 `.env.local`。
- 没有执行 SQL。
- 没有连接 Supabase 数据库。
- 没有使用高权限服务端密钥。
- 没有生成真实 `matches`。
- 没有修改 `/match` 页面。
- 没有暴露完整邮箱或 opening line。

下一步建议：第六阶段 F 只设计 server-only env 占位和检查脚本，不写真实 key；第六阶段 G 再考虑 dry-run 生成 API。

## 第六阶段 F：match 生成 server-only 门禁占位

本阶段与登录 Auth 本身无直接改动，但为后续真实 match 生成补充了服务端门禁准备。

当前状态：

- `.env.example` 已新增 `MATCH_GENERATION_ADMIN_SECRET=` 空占位。
- 该变量不是 `NEXT_PUBLIC_`，不得进入浏览器端。
- 当前没有写入真实 secret，也没有读取或修改 `.env.local`。
- `app/api/matching/generate` 默认仍拒绝真实生成。
- `mode: "dry-run-fixture"` 只运行内置假数据，不读取真实 Supabase 候选池。
- 当前不使用 service_role，不写入 `matches`。
- 当前仍不影响 mock 登录、Supabase Auth 登录、profiles / mbti_results / preferences 读写。

安全原则：

- 真实候选池读取不能放给普通前端。
- 真实生成前必须再次执行只匹配异性的 hard filter。
- 生成结果不能包含完整邮箱、opening line、token、session 或 JWT。
- 下一步如进入真实候选池 dry-run，必须先审查 server-only 权限边界。

## 第六阶段 G：generate API 门禁加固

本阶段没有修改 Supabase Auth 登录流程，也没有修改页面业务逻辑，只加固未来 match 生成入口的服务端门禁。

当前状态：

- `MATCH_GENERATION_ADMIN_SECRET` 仍只是 server-only 占位。
- 当前没有配置真实 secret，也没有读取或修改 `.env.local`。
- `dry-run-fixture` 需要通过 `x-lianxin-match-admin-secret` header 门禁才会执行。
- 当前仍不使用 service_role。
- 当前仍不读取真实候选池。
- 当前仍不写入 `matches`。
- 当前仍不返回 email / opening line / token / session / JWT。
- 只匹配异性仍是 hard filter。

下一步如果设计真实候选池 dry-run，必须先确认 server-only 权限、候选字段最小化、审计记录和不写库策略。

## 第六阶段 H：高权限占位安全准备

本阶段没有修改 Supabase Auth 登录流程，也没有修改页面业务逻辑，只为未来真实候选池 dry-run 增加 server-only 高权限占位和安全检查。

当前状态：

- `.env.example` 已新增 `SUPABASE_SERVICE_ROLE_KEY=` 空占位。
- 当前没有写真实 key，也没有读取或修改 `.env.local`。
- `SUPABASE_SERVICE_ROLE_KEY` 只能用于未来 server-only 受控流程，不能以 `NEXT_PUBLIC_` 开头。
- 当前没有真实使用 service role。
- 当前没有创建高权限 Supabase client。
- 当前没有读取真实候选池。
- 当前没有写入 `matches`。
- 当前没有影响 mock 登录、Supabase Auth 登录或现有页面。

下一步如果进入真实 dry-run，仍应先只返回脱敏统计，不写库，不暴露用户身份信息。

## 第六阶段 I：真实 dry-run 候选池读取

本阶段没有修改 Supabase Auth 登录流程，也没有修改页面业务逻辑。新增内容只服务于受控 match 生成预演。

当前状态：

- `dry-run-real` 需要 admin secret + server-only service key。
- 当前不写入 `matches`。
- 当前不读取 `contact_consents`。
- 当前不返回 email / user_id / opening_line / token / session / JWT。
- 当前不修改 `/match` 页面。
- 当前不影响 mock fallback。
- 只匹配异性仍然是 hard filter。

下一步建议：人工配置本地 server-only key 后，只测试 `dry-run-real` 的脱敏统计输出；通过后再考虑真实写入 `matches` 前的安全审查。

## ???? J?matches ?????

????????? payload ??? prewrite review????????????????? `matches` ?????????? `match_decisions` ? `contact_consents` ??????

?????

- ??? token/session/JWT ? localStorage?
- ??? email?user id?opening line?
- `commit-real` ??? `MATCH_WRITE_DISABLED_PENDING_REVIEW`?
- ??????? match ?????? hard filter?

## ???? K????? seed ? Auth ????

?????????????????????????????????????????? K ???????? seed ??????????????? dry-run?

?????

- ?? Supabase Authentication -> Users ????????????
- ??????????
- ?? `supabase/drafts/004_synthetic_matching_test_seed.sql` ?? UID ???????
- seed ?? `profiles` / `mbti_results` / `preferences`?
- seed ?? `matches`????????????????????
- `dry-run-real` ????????????? email / user id / opening line?
- ???????? hard filter?

?? `generatedDraftCount=0`??????????????????????????????/??/?? match???????? Auth ??????

