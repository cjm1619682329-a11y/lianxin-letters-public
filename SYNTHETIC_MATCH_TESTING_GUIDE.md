# Synthetic matching test seed guide

## Purpose

This guide explains how to use `supabase/drafts/004_synthetic_matching_test_seed.sql` to prepare two synthetic complete candidates for `dry-run-real` testing.

`generatedDraftCount=0` can simply mean the real candidate pool is too small. It does not necessarily mean the scoring or generation logic is broken.

## Before running the seed

Do not run the template directly. You must replace every placeholder first:

- `A_USER_ID_HERE`
- `B_USER_ID_HERE`
- `A_TEST_EMAIL_HERE`
- `B_TEST_EMAIL_HERE`

Create two test users manually in Supabase Authentication -> Users, then copy their UID values into the SQL template.

Do not use real student emails. The replacement emails still need to satisfy the `profiles` table email check, so use synthetic test addresses with the required `@stumail.sdut.edu.cn` shape.

## Gender values

The current database constraint allows only these `profiles.gender` values:

- `男`
- `女`

Do not use `t`, `f`, `true`, or `false` as gender values.

The two synthetic users must be opposite gender, because real matching currently supports opposite-gender matching only as a hard filter.

## What the seed may touch

The seed only upserts:

- `profiles`
- `mbti_results`
- `preferences`

All array values in the template intentionally use simple ASCII slugs, such as `no-pressure-replies`, `slow-paced-chat`, `campus-walk`, and `library-study`. Keep them simple if you edit the template.

It must not insert `matches`, contact exchange records, first-message records, credentials, or browser auth data.

## Verification flow

1. Replace all placeholders in a local copy of the SQL.
2. Execute the replaced SQL manually in Supabase SQL Editor.
3. Confirm the three rows exist in Table Editor for `profiles`, `mbti_results`, and `preferences`.
4. Run `/api/matching/generate` with `{ "mode": "dry-run-real" }`.
5. Expect `generatedDraftCount >= 1` if there are no pause/block/recent-match records filtering the pair.
6. Confirm the response does not include email, user id, opening line, or credential data.
7. Confirm the `matches` table did not receive new records.

## Cleanup

Before any real launch, remove synthetic test data from the project. Do not commit `.env.local`, and do not keep server-only privileged keys enabled longer than needed for local testing.

## If the guard raises P0001

If the temporary SQL still raises `P0001` with `Replace all synthetic seed placeholders before executing this template.`, stop and check the temporary SQL before continuing.

It means at least one placeholder was not replaced correctly, one replacement is empty, the two user ids/emails are duplicated, or the guard block is still using stale placeholder logic. Do not continue executing the seed until all four placeholders have been replaced with valid test values.

## If profiles_gender_check still fails

If SQL execution reports `profiles_gender_check` and the DETAIL output appears to show gender as `t`, stop immediately and inspect the seed template.

In PostgreSQL row DETAIL output, the `t` after email can also be the `email_verified` boolean column, because the real table order is `user_id, email, email_verified, nickname, gender...`. The seed now uses explicit column names and a named `seed_profile(...)` value list to avoid relying on table order.

The actual gender values must resolve to the database-allowed values `?` and `?`. If the template was copied through a terminal that corrupts Chinese characters, use the committed template directly instead of copying from garbled console output.

## If preferences_preferred_gender_check fails

If SQL execution reports `preferences_preferred_gender_check` and the DETAIL output contains mojibake such as `???`, stop immediately.

That means `preferred_gender` was copied or encoded incorrectly. The seed template should use PostgreSQL Unicode escape for this field:

- A user preferred gender: `U&'\5973'::text`
- B user preferred gender: `U&'\7537'::text`

Do not replace those two expressions with raw Chinese characters when preparing the temporary SQL.

## Phase L preview after synthetic seed

After the synthetic two-candidate seed produces `generatedDraftCount >= 1` in `dry-run-real`, call `preview-real-write` only to preview payload construction and prewrite review.

Expected safety behavior:

- It does not insert into `matches`.
- It does not create decisions or contact-consent rows.
- It does not return email, raw user id, opening line, token, session, or JWT.
- It reports payload count and prewrite review issue counts only.
- `commit-real` must still return `MATCH_WRITE_DISABLED_PENDING_REVIEW`.

Do not treat a successful preview as permission to write real matches. The write path remains a later manual-confirmation stage.

## Phase M-0 after preview

After synthetic seed and `preview-real-write` succeed, do not run a real write. The M-0 plan only defines the conditions for a later single synthetic match write.

Before any M-1/M-2 work, confirm that `commit-real` still returns `MATCH_WRITE_DISABLED_PENDING_REVIEW`, the preview payload count is exactly 1, prewrite review passes, and the opposite-gender hard filter is true.

## Phase M-1 note

The codebase now contains a default-disabled single synthetic match write path. Do not call it for real until Phase M-2.

Before M-2, confirm again that the synthetic seed still produces exactly one draft, `preview-real-write` produces exactly one reviewed payload, and `commit-real` returns `MATCH_WRITE_DISABLED_PENDING_REVIEW` while the write flag is not enabled.

## Phase M-3 cleanup guide

After a successful single synthetic write, use `supabase/drafts/005_cleanup_synthetic_matching_test_data.sql` only after replacing `MATCH_ID_HERE`, `A_USER_ID_HERE`, and `B_USER_ID_HERE`.

The cleanup draft must delete the one test match by id and pair, then delete synthetic preferences, MBTI results, and profiles. It does not delete Supabase Auth users. After cleanup, manually confirm the test rows are gone from `matches`, `preferences`, `mbti_results`, and `profiles`.

## Phase M-3 cleanup completed

M-3 cleanup has been completed and this synthetic test loop is closed. The single test `matches` row was deleted, synthetic `profiles` / `mbti_results` / `preferences` rows were removed, and Supabase Auth users were not deleted.

Current safety state remains:

- bulk write is not open
- normal frontend cannot trigger real writes
- `commit-real` should remain default-closed
- service_role must remain server-only
- opposite-gender matching remains a hard filter
- responses must not include email / user_id / opening_line

Stable marker: PHASE_M3_CLEANUP_COMPLETED.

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

