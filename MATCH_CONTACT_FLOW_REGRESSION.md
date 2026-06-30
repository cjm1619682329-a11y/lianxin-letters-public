# 匹配与联系方式交换安全回归记录

## 1. 当前阶段说明

本记录对应第五阶段 G，用于整理第二批数据库表、`/match` 页面小范围数据库接入、以及测试 match 联调后的安全回归结论。

当前仍然保留 mock/localStorage fallback。本文档只记录测试与风险边界，不执行 SQL，不连接 Supabase，不实现真实匹配算法。

## 2. 已验证内容

- 第二批表已创建：`matches`、`match_decisions`、`contact_consents`、`reports`、`blocks`、`match_pauses`。
- 测试 `matches` 记录已通过人工方式插入成功。
- `/match` 页面在 Supabase 模式下可以进入数据库 match 路径。
- 没有数据库 match、没有 Supabase session、API 失败或数据不完整时，`/match` 仍能 fallback 到 mock，不白屏。
- 匹配选择流程无明显报错。
- 交换邮箱流程没有提前暴露对方完整邮箱。
- 交换邮箱流程没有提前暴露对方 `opening_line`。
- mock 模式仍然可用。
- 当前仍未新增站内聊天、消息列表或实时消息系统。

## 3. 安全结论

- 普通 `contact-consent` API 只读写当前用户自己的 consent。
- 普通 `contact-consent` API 不返回对方校园邮箱。
- 普通 `contact-consent` API 不返回对方 `opening_line`。
- 双方同意后展示联系方式必须通过 `contact-mutual` 安全接口。
- `contact-mutual` 未准备好、无 Supabase session、当前用户不是 match 参与者、或双方未同意时，不展示完整联系方式。
- 前端不得直接从 `profiles`、`auth.users`、`matches` 或本地拼接逻辑推断对方完整邮箱。
- `matches.reasons` 只应保存非敏感匹配理由，不应写入完整偏好文本、联系方式或隐私信息。
- 前端不保存 access token、refresh token、session 或 JWT。
- 当前仍不使用 service_role，也不把 service_role 暴露给前端。

## 4. 已知限制

- 当前测试 match 是人工 seed，不是系统自动生成。
- 当前还没有真实匹配算法。
- 当前还没有管理员生成 match 的后台能力。
- 当前还没有正式举报审核流程。
- 当前还没有真实联系交换闭环的完整双用户测试。
- 当前 `contact-mutual` 安全展示接口/RPC 仍需要单独设计和审查。
- 当前 `/match` 数据库路径里的对方展示资料仍可使用 mock 作为视觉 fallback，真实 profile 展示策略后续需要单独设计。

## 5. 后续测试清单

- [ ] A 用户同意，B 用户未同意：不展示完整邮箱。
- [ ] A 用户同意，B 用户未同意：不展示对方 `opening_line`。
- [ ] A/B 双方都同意：只通过 `contact-mutual` 展示完整邮箱。
- [ ] A/B 双方都同意：只通过 `contact-mutual` 展示对方 `opening_line`。
- [ ] A 用户选择 `continue`：写入 `match_decisions`。
- [ ] A 用户选择 `stop`：写入 `match_decisions`。
- [ ] 非 match 参与者尝试写 decision：应被拒绝。
- [ ] 举报 report 写入当前用户自己的举报记录。
- [ ] 拉黑 block 写入当前用户自己的拉黑记录。
- [ ] 暂停匹配 match_pause 写入当前用户自己的暂停记录。
- [ ] 无 Supabase session 时 `/match` 继续 fallback 到 mock。
- [ ] 数据库 API 失败时 `/match` 不白屏。

## 6. 下一步建议

1. 先设计并审查 `contact-mutual` 安全 RPC/view。
2. 再进行真实双用户联系交换闭环测试。
3. 进入第六阶段真实匹配生成方案设计与纯 TypeScript 评分模块设计。
4. 在真实匹配生成前，不扩大测试范围。

## 7. 第六阶段 B 回归记录：纯评分模块不影响联系方式安全

本阶段新增的是纯 TypeScript 匹配评分模块，不读写 Supabase，不读写 localStorage，不调用 `/match` 页面，也不生成真实 `matches`。

已确认的安全边界：

- 当前模块不会接触 `contact_consents`。
- 当前模块不会读取或返回对方完整邮箱。
- 当前模块不会读取或返回对方 `opening_line`。
- 当前模块不会改变 `contact-mutual` 的安全展示路径。
- 当前模块不会新增站内聊天、消息表或消息发送逻辑。
- 当前模块只生成候选可用的 `score`、`eligible`、`reasons` 和 `hardBlockReasons`。

后续如果把评分结果写入 `matches.reasons`，仍需遵守：

- 只写非敏感匹配理由。
- 不写完整邮箱。
- 不写完整个人简介。
- 不写完整理想 TA 文本。
- 不写任何 token、session 或内部 user id。
## 8. 第六阶段 C 回归记录：候选读取不暴露全站资料

本阶段新增了数据库行转换层和候选读取安全边界草案，但没有改变 `/match` 页面，也没有生成真实 `matches`。

已确认边界：

- `lib/matching/db-adapter.ts` 是纯转换层，不访问 Supabase、不访问 localStorage、不调用 fetch。
- `app/api/matching/candidates` 不返回候选列表，不返回其他用户 profile，不返回 email 列表。
- 当前候选池不会暴露给普通用户或前端。
- 真实候选读取必须留给后续受控服务端生成流程。
- 当前仍不会提前暴露对方完整邮箱或 `opening_line`。
- 当前仍不会绕过 `contact-mutual` 展示联系方式。
- 当前仍不会写入 `matches`。

本地校验新增：

- `scripts/check-match-db-adapter.mjs` 使用假数据模拟数据库行。
- 校验异性候选可进入正常评分。
- 校验同性候选、性别缺失候选、profile 未完成候选均为 `eligible:false`。
## 9. 第六阶段 D 回归记录：生成器只产出内存草案

本阶段新增纯 match 生成器和受控生成 API 占位，不改变 `/match` 页面，也不写入数据库。

安全结论：

- `generateMatchDrafts` 只接收内存对象，不连接 Supabase。
- 生成结果只是 `MatchDraft[]`，不会写入 `matches`。
- API 占位 `app/api/matching/generate` 当前只返回 `MATCH_GENERATION_REQUIRES_CONTROLLED_SERVER_FLOW`。
- 当前没有读取全站 profiles。
- 当前没有暴露完整邮箱或 `opening_line`。
- 当前没有新增站内聊天或消息系统。
- 当前仍然要求真实匹配只支持异性，这是生成草案前的 hard filter。

本地模拟校验覆盖：

- 正常异性匹配可以生成草案。
- 同性候选被 hard filter。
- profile 未完成候选不生成草案。
- paused 候选不生成草案。
- 存在 block 关系的 pair 不生成草案。
- 近期已匹配过的 pair 不生成草案。
- 默认每个用户最多进入一个 match。
## 10. 第六阶段 E 回归记录：generate API 仍是安全门禁

本阶段没有让 generate API 读取候选池，也没有写入数据库。

已确认：

- `app/api/matching/generate` 仍返回 `MATCH_GENERATION_REQUIRES_CONTROLLED_SERVER_FLOW`。
- generate route 不包含 `service_role` 字面量。
- 当前没有读取全站 profiles。
- 当前没有写入 `matches`。
- 当前没有暴露完整邮箱或 `opening_line`。
- 当前没有修改 `/match` 页面。
- 当前只补充权限方案和本地安全脚本。

本地安全检查覆盖：

- generate route 仍是占位门禁。
- 同性候选不会生成 match 草案。
- match reasons 不包含 email / token / session / JWT / opening_line 等敏感词。