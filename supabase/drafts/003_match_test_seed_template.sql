-- DO NOT EXECUTE DIRECTLY
-- 仅用于本地人工测试数据库 match 流程。
-- 执行前必须手动替换 user_a_id / user_b_id，占位 UUID 不能直接使用。
-- 本文件应保留在 supabase/drafts/，不要移动到 migrations/。
-- 不插入 contact_consents，不插入真实邮箱，不使用 service_role。
--
-- 使用方式：
-- 1. 在 Supabase Authentication -> Users 中准备两个测试用户。
-- 2. 复制两个测试用户的 UUID。
-- 3. 手动替换下面两个占位 UUID。
-- 4. 确认两个 UUID 不相同，再在 SQL Editor 中人工执行。
-- 5. 执行后访问 /match，验证页面能读取数据库 match，并在没有 mutual contact 时继续隐藏完整邮箱和 opening_line。

insert into public.matches (
  week_key,
  user_a_id,
  user_b_id,
  status,
  score,
  reasons
) values (
  'manual-test-week',
  '00000000-0000-0000-0000-000000000000'::uuid,
  '11111111-1111-1111-1111-111111111111'::uuid,
  'active',
  88,
  '["测试用匹配：用于验证 /match 数据库读取路径。", "双方同意前不应展示完整邮箱或 opening_line。"]'::jsonb
);
