# 莲心来信 / SDUT Letters

“莲心来信 / SDUT Letters”（原“山理 Match”）是一个山东理工大学校园限定找对象/交友匹配网站 MVP。它面向真实在校学生，第一版通过 `@stumail.sdut.edu.cn` 学生邮箱进行 mock 验证，完成资料、MBTI、偏好后，每周为用户匹配一个更适合认真了解的人。

> 本平台为学生自发校园匹配项目，非山东理工大学官方平台。校名、校徽、校园图片等素材如需正式使用，请确认相关授权。

## 当前 MVP 已包含

- 首页、注册/登录、学生邮箱说明、资料填写、MBTI、偏好设置、本周匹配、个人中心、管理后台、隐私政策、社区规则。
- 山理工学生邮箱限制：仅允许 `@stumail.sdut.edu.cn`。
- `/email-help` 用于说明如何获得或确认山东理工大学学生邮箱；具体学校邮箱获取方式需后续根据学校官方说明补充。
- mock 验证码登录：默认验证码 `123456`。
- 资料填写：体重、照片为选填；当前 MVP 不收集 QQ/微信。
- 相处场景偏好与聊天节奏偏好。
- 简化版 20 题 MBTI，明确说明仅作破冰参考。
- 本周 mock 匹配、自然语言匹配理由、资料可信度提示。
- 首次进入匹配页会展示“一封信”提示，提醒真诚、尊重、安全和边界感。
- 本周匹配页支持“写给 TA 的第一句话”，仅在双方同意交换校园邮箱后以信封形式展示，不做站内聊天或消息记录。
- 完整校园邮箱默认隐藏，双方同意通过邮箱联系后展示。
- 举报、拉黑、继续了解、不再继续、考试周暂停匹配。
- Supabase client 预留、数据库 migration 与 RLS 草案。

## 当前 mock MVP 状态

当前 mock MVP 已完成并通过人工测试。此版本只用于本地演示和后续真实后端接入前的产品验证，不保存真实用户数据，也不接入真实邮件验证码、真实聊天、支付、身份证认证或学生证照片认证。

收尾验证命令：

```bash
npm run smoke
npm run lint
npm run build
```

## 本地运行

```bash
npm install
npm run dev
```

然后访问：

```text
http://localhost:3000
```

常用命令：

```bash
npm run lint
npm run build
npm run smoke
```

当前 Codex 环境里默认 `npm` 不在 PATH 中，内置运行时只有 `node.exe`。如果你的本机安装了 Node.js 和 npm，上述命令即可运行。

## 环境变量

复制 `.env.example` 为 `.env.local`：

```bash
cp .env.example .env.local
```

第一版使用本地 mock 数据，不需要 Supabase key。后续接入 Supabase 时填写：

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
```

不要把真实密钥写进代码仓库。`SUPABASE_SERVICE_ROLE_KEY` 只能用于可信服务端任务，例如后台审核、定时匹配或管理脚本，不能暴露到浏览器端代码。

Supabase client 预留在：

```text
lib/supabase/client.ts
```

## 数据存储说明

- 第一版本地 mock 数据只用于产品演示和本地开发，不能用于真实用户数据存储。
- 正式版登录认证使用 Supabase Auth，邮箱验证、登录态和认证身份由 Auth 管理。
- 正式版用户资料、MBTI、匹配偏好、匹配记录、校园邮箱联系同意请求、举报、拉黑、暂停记录等数据存储在 Supabase PostgreSQL。
- 当前 MVP 不收集 QQ/微信。数据库草案中的 `profiles.qq` / `profiles.wechat` 仅作为后续可选联系方式字段预留，默认不应在匹配资料卡中直接返回。
- 正式版统一使用 `contact_requests` 管理完整校园邮箱或其他联系方式的双向同意流程；只有双方同意后，可信服务端逻辑才返回完整联系方式。
- 当用户隐藏或删除联系方式时，后端需要清空对应联系方式字段，不应在 `contact_requests` 中重复保存联系方式内容。
- 用户照片存储在 Supabase Storage 或等价对象存储中，数据库只保存 `photo_url`，不要把照片二进制内容直接写入数据库。
- 建议使用私有 `profile-photos` bucket，匹配页需要展示照片时由服务端在完成权限检查后生成短期 signed URL。
- 完整校园邮箱默认隐藏；只有双方都同意通过邮箱联系后才允许展示。
- 当前 MVP 仅使用校园邮箱作为联系通道，不收集 QQ/微信或手机号等私人联系方式。
- 后续如需增加其他联系方式，应重新评估隐私和安全风险。
- 本项目不采集身份证、学生证照片、宿舍号、精确住址等高风险信息。
- 用户必须能删除账号、隐藏联系方式、删除照片、暂停匹配。
- 管理后台必须区分 `user/admin` 权限，普通用户不能访问举报审核、封禁、域名配置等管理能力。
- 上线前建议进一步完善隐私政策、用户协议、数据删除机制、照片删除流程和管理员审计记录。

## 数据库初始化

迁移文件：

```text
supabase/migrations/20260516000000_initial_schema.sql
```

包含以下表：

- `users`
- `profiles`
- `mbti_results`
- `preferences`
- `matches`
- `contact_requests`
- `reports`
- `blocks`
- `allowed_email_domains`
- `pause_logs`

`allowed_email_domains` 初始数据：

```text
domain: stumail.sdut.edu.cn
school_name: 山东理工大学
user_type: student
enabled: true
```

第一版前端使用 `@stumail.sdut.edu.cn` 后缀校验学生邮箱。正式上线前应再次确认学校邮箱策略，并按实际认证方案调整数据库约束。

RLS 草案已包含用户读取/更新自己资料、匹配关系读取、联系方式请求、举报、拉黑、暂停记录等策略。正式上线前需要进一步补充 admin role 策略、后台审核流程和 service role 定时匹配任务。

## 邮箱限制逻辑

核心函数：

```text
lib/utils/email.ts
```

函数：

```ts
isSdutStudentEmail(email: string): boolean
```

规则：

- 去除首尾空格。
- 转换为小写。
- 检查基础邮箱格式。
- 必须严格以 `@stumail.sdut.edu.cn` 结尾。
- 不要求邮箱前缀必须是纯数字，示例包括 `202300000000@stumail.sdut.edu.cn`、`test.name@stumail.sdut.edu.cn`、`abc123@stumail.sdut.edu.cn`。
- 前端登录页和服务端 mock API 都会校验。

服务端 API：

```text
app/api/auth/mock-code/route.ts
app/api/auth/mock-login/route.ts
```

错误提示：

```text
目前仅支持山东理工大学学生邮箱注册，请使用 @stumail.sdut.edu.cn 邮箱。
```

页面展示邮箱时使用脱敏格式，例如：

```text
2023****0000@stumail.sdut.edu.cn
```

## 匹配逻辑说明

mock 匹配算法位于：

```text
lib/utils/matching.ts
```

当前分值结构：

- 硬性条件符合：25 分
- 兴趣相似度：15 分
- 当前交友期待一致：15 分
- MBTI 相似/互补：10 分
- 年龄范围符合：10 分
- 学院/年级距离合适：10 分
- 相处场景偏好相似：8 分
- 聊天节奏偏好相似：7 分
- “理想中的 TA”与对方个人简介文本有自然重合：最多 5 分（加分项，最终仍封顶 100 分）

硬性排除：

- 非 `@stumail.sdut.edu.cn` 验证邮箱。
- 邮箱未验证。
- 未满 18 岁。
- 用户状态不是 `active`。
- 用户暂停匹配或被封禁。
- 性别偏好不符合。
- 年龄范围不符合。
- 不接受不同学院且双方学院不同。
- 不接受同年级且双方同年级。

新增的“理想中的 TA”偏好文本会和对方个人简介做本地 mock 关键词参考，只作为加分项，不作为硬性筛选，也不会展示对方填写的完整文本。

匹配理由不会只展示分数，会生成自然语言说明，例如：

- “你们都喜欢音乐、散步和电影。”
- “你们都选择了顺其自然，合适再发展，当前交友期待比较一致。”
- “你们都更喜欢先线上聊熟，聊天节奏比较一致。”
- “你们在个人简介和理想 TA 的描述上有一些自然重合。”
- “你们都喜欢在莲心湖边走走，线下见面压力较小。”

## 隐私保护设计

- 不强制填写体重、照片；当前 MVP 不收集 QQ/微信。
- 不采集身份证、学生证照片、宿舍楼、宿舍号、精确住址。
- 不默认公开用户照片。
- 用户照片正式版应存储在 Supabase Storage，数据库只保存 `photo_url`，用户需要能删除照片。
- 页面不公开完整邮箱。
- 完整校园邮箱默认隐藏，只有双方都同意通过邮箱联系后才展示。
- 用户需要能隐藏完整邮箱，普通匹配页默认只展示邮箱已验证状态或脱敏邮箱。
- 用户不得将对方校园邮箱转发给第三人，也不得通过邮箱骚扰、威胁、诱导转账或发送不当内容。
- MBTI 仅作破冰参考，不代表医学或心理诊断。
- 用户可以暂停匹配、恢复匹配、拉黑、举报、注销本地 mock 账号。
- 正式版账号删除应同时处理 Auth 用户、资料、偏好、照片对象、联系方式、匹配关系与必要的合规留存。
- 管理后台必须基于 `role=user/admin` 做权限区分，后台接口不能只依赖前端页面隐藏。
- 资料可信度只表示“学生邮箱已验证 + 资料完整度”，不代表人格、颜值或身材评价。

## 素材与授权说明

- 平台头像路径：`public/images/lianxin-letter-avatar.png`
- 校徽路径：`public/images/sdut-logo.png`
- 秋日校园背景图路径：`public/images/sdut-autumn-hero.jpg`
- 校园主图路径：`public/images/sdut-campus-hero.jpg`
- 校园图路径：`public/images/sdut-campus-lake.jpg`
- 校园图路径：`public/images/sdut-campus-spring.jpg`
- 当前项目不内置真实校徽和官方校园照片。
- 秋日校园背景图应使用本人拍摄或已获得授权的校园照片。
- 正式上线前需要确认学校标识和图片素材的使用授权。
- 如果没有授权，建议使用学生自己拍摄并获得授权的校园照片，或者使用抽象校园风格插画替代。
- 本平台为学生自发校园匹配项目，非山东理工大学官方平台。

## 后续可扩展功能

- 真实邮箱验证码。
- Supabase Auth。
- 每周一 20:00 自动匹配 cron job。
- 站内匿名聊天。
- 活动匹配，比如图书馆自习、操场散步、一起吃饭。
- 校园地图约见点，但不暴露宿舍位置。
- 举报审核后台。
- 用户实名认证增强，但不采集身份证。
- 移动端体验继续打磨。
- 更完善的管理员后台。
- 更细致的隐私设置。
