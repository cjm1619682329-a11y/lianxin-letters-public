# Phase K Synthetic Matching Dry-run Result

This document records the successful Phase K synthetic candidate dry-run result.

## Verified dry-run-real result

- totalProfiles = 2
- completeProfiles = 2
- eligibleUsers = 2
- previousMatchPairs = 0
- generatedDraftCount = 1
- oppositeGenderHardFilter = true
- dry-run-real did not write to matches

## Safety notes

- The generated draft came from synthetic profile / MBTI / preference data only.
- The dry-run result is for validation only and does not enable real match writes.
- `commit-real` remains disabled and must continue returning `MATCH_WRITE_DISABLED_PENDING_REVIEW` until a later manual approval stage.
- No complete email, user id, opening line, token, session, or refresh token should appear in dry-run output.
- The opposite-gender hard filter remains mandatory and is not a preference override.

## Cleanup draft

A cleanup draft has been added at:

- `supabase/drafts/005_cleanup_synthetic_matching_test_data.sql`

The cleanup draft is not a migration and must not be executed directly without replacing placeholders. It only deletes synthetic rows from:

- `preferences`
- `mbti_results`
- `profiles`

It does not delete Supabase Auth users and does not touch `matches`.

## Phase L payload preview and prewrite review

Phase L adds a read-only `preview-real-write` mode to the controlled match generation route. It reuses the real dry-run candidate path, builds future `matches` insert payloads in memory, and runs prewrite review without writing any table.

Confirmed boundaries:

- `preview-real-write` returns only sanitized summary fields.
- `commit-real` remains disabled and must keep returning `MATCH_WRITE_DISABLED_PENDING_REVIEW`.
- No `matches`, `match_decisions`, or contact exchange rows are written.
- No email, raw user id, opening line, token, session, or JWT is returned.
- The opposite-gender hard filter remains required before any payload can be constructed.

The Phase K result remains the current baseline: `generatedDraftCount=1`, `oppositeGenderHardFilter=true`, and dry-run did not write to `matches`.

## Phase M-0 follow-up

Phase K and L are now recorded as prerequisites for the M-0 write confirmation plan. The current verified baseline remains:

- `dry-run-real generatedDraftCount=1`
- `preview-real-write payloadCount=1`
- `preview-real-write reviewPassed=true`
- `oppositeGenderHardFilter=true`
- no write to `matches`

`commit-real` remains disabled.

## Phase M-1 follow-up

The Phase K/L baseline remains the prerequisite for the default-disabled M-1 write path. The code path now exists, but it has not been executed and has not written `matches`.

The synthetic result should still be checked with `dry-run-real` and `preview-real-write` before M-2.

## Phase M-2a follow-up

A later manual `commit-real` attempt returned `MATCH_WRITE_INSERT_FAILED`, and no `matches` row was inserted. This does not change the Phase K/L baseline.

M-2a only adds sanitized insert diagnostics and schema alignment. Re-run `preview-real-write` before any future commit attempt.

## Phase M-2 result

The later M-2 manual test inserted one synthetic match: `week_key=single-synthetic-test-2026-05-21`, `status=active`, `score=90`, with `insertedCount=1` and `verificationCount=1`.

This result is for the synthetic path only. M-3 cleanup is required before any launch-oriented state.
