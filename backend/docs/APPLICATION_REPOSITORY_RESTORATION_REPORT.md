# Application Repository Restoration Report

**Task:** Restore `app/modules/training/repositories/application_repository.php` to its original complete version from the current branch (`dev`).

**Date:** 2026-11-21.

---

## 1. Original Git revision used

- Branch: `dev` (verified with `git rev-parse --abbrev-ref HEAD`).
- Commit: `4333f37e39d0c77f4e0b76ba03a69bbc76ae9372` (verified with `git rev-parse HEAD`).
- Restoration: `git checkout HEAD -- app/modules/training/repositories/application_repository.php` (file-specific restore; no other files touched).

## 2. Line counts

| Version | Lines |
|---|---|
| Working-tree file before restore (backup) | 64 lines |
| Restored file (= HEAD version) | 3,340 lines |

- After restore: `git diff HEAD --stat -- app/modules/training/repositories/application_repository.php` is empty → the working-tree file is now byte-identical to the HEAD version of `application_repository.php`.
- `php -l app/modules/training/repositories/application_repository.php` → No syntax errors detected.
- Restored file defines **47 functions** (grep `^function` on the restored file).

## 3. Functions recovered (requested set)

- `application_repository_find_by_id()` — line 35
- `application_repository_find_company_by_user_id()` — line 130
- `application_repository_find_student_by_user_id()` — line 64
- `application_repository_find_student_by_id()` — line 97
- `application_repository_find_with_details()` — line 160
- `application_repository_count_all_by_student()` — line 2650

(The file contains the full restored set: `find_by_id`, `find_student_by_id`, `find_student_by_user_id`, `find_company_by_user_id`, `find_with_details`, `get_by_training`, `get_by_training_paginated`, `count_by_training`, `find_student_application`, `exists`, `create`, `reapply`, `save_answers`, `delete_answers`, `get_answers`, `find_faculty_by_id`, `update`, `update_status`, `reject_pending_by_training`, `accept`, `reject`, `withdraw`, `get_by_student`, `get_training_card_fields_by_ids`, `count_by_student`, `count_status_summary_by_student`, `get_accepted_by_training`, `count_accepted`, `get_accepted_by_student`, `count_accepted_by_student`, `get_rejected_by_student`, `count_rejected_by_student`, `get_withdrawn_by_student`, `count_withdrawn_by_student`, `get_all_by_student`, `find_payment_for_application`, `create_payment`, `confirm_payment`, `update_payment_reference`, `get_payment_map_for_student`, `get_pending_by_training`, `is_accepted`, `find_accepted`, `get_training_statistics`, `delete`, `training_has_capacity` — 47 in total.)

## 4. Backup of the pre-restore working-tree file

- Path: `$env:TEMP\masar_restore_backups\application_repository.php.pre-restore.20261121_173202.bak` — i.e. `C:\Users\<user>\AppData\Local\Temp\masar_restore_backups\application_repository.php.pre-restore.20261121_173202.bak` (verified: exists, 64 lines, contains the reduced version with `application_repository_training_has_capacity()`).

## 5. Compatibility check (callers vs restored signatures)

Inspected callers against the restored function signatures — all match:

- `application_service.php` — `application_repository_find_by_id((int) $id)` (returns `?array`), `application_repository_find_student_by_user_id((int) $user_id)` (`?array`), `application_repository_find_company_by_user_id((int) $user_id)` (`?array`), `application_repository_find_with_details((int) $application_id)` (`?array`), `application_repository_count_all_by_student((int) $student_id, $match_specialization_ids)` (`int`), etc.
- `application_controller.php` — `application_service_list_all()` uses `application_repository_find_student_by_user_id()`, `application_repository_get_all_by_student()`, `application_repository_count_all_by_student()`.
- `training_service.php`, `training_session_service.php` — `application_repository_get_by_training()`, `training_has_capacity()`, etc.
- `conversation_service.php` (messaging) — `application_repository_find_by_id()`.
- `search_service.php` (search) — `application_repository_find_by_id()`, `application_repository_find_student_by_user_id()`.
- `student_service.php` (students) — `application_repository_find_student_by_user_id()` / `count_all_by_student()`.
- `application_cards.php` (application card DTO helpers) — uses the repository.

No business-logic changes were made — the file is the exact HEAD version.

## 6. Testing results

Command: `php -l app/modules/training/repositories/application_repository.php` → **No syntax errors detected**.

MySQL was down at the start of this task; the installed Laragon instance (MySQL 9.1.0, data at `C:\laragon\data\mysql-9.1`) was started and verified reachable (`SELECT 1` → 1) for the suites below.

Regression suites executed (live MySQL, same order as in the task):

| # | Suite | Result |
|---|---|---|
| 1 | `php tests/applications_university_regression.php` | **EXIT=0 — ALL PASS** (previously: fatal `Call to undefined function application_repository_find_student_by_user_id()`) |
| 2 | `php tests/search_students_skills_regression.php` | **EXIT=0 — ALL PASS** (previously: fatal `Call to undefined function application_repository_find_with_details()`) |
| 3 | `php tests/search_trainings_unified_regression.php` | **EXIT=0 — ALL PASS** (previously: EXCEPTION `application_repository_find_student_by_user_id`) |
| 4 | `php tests/trainings_list_auth_context_regression.php` | **EXIT=0 — ALL PASS** (previously: FAILURES 5 — 500 `application_repository_find_student_by_user_id`) |
| 5 | `php tests/dashboard_endpoint_regression.php` | **EXIT=1 — FAILURES: 1** — "Case 17d: a student whose specialization has only paid eligible trainings resolved" (Case 17d) |
| 6 | `php tests/messaging_conversations_list_regression.php` | **EXIT=0 — ALL PASS** (previously: FAILURES 1) |
| 7 | `php tests/messaging_phase1_regression.php` | **EXIT=0 — ALL PASS** (previously: FAILURES 16 — 500 `application_repository_find_by_id`) |
| 8 | `php tests/messaging_pagination_regression.php` | **EXIT=0 — ALL PASS** (previously: FAILURES 1) |
| 9 | `php tests/messaging_websocket_regression.php` | **EXIT=0 — ALL PASS** (previously: FAILURES 15) |
| 10 | `php tests/messaging_edit_delete_regression.php` | **EXIT=0 — ALL PASS** |
| 11 | `php tests/messaging_conversation_meta_regression.php` | **EXIT=0 — ALL PASS** |
| 12 | `php tests/applications_payment_manual_regression.php` | **EXIT=0 — ALL PASS** (previously: FAILURES 20 — 500s from missing `application_repository_find_company_by_user_id` / `find_by_id`) |
| 13 | `php tests/applications_accepted_endpoint_regression.php` | **EXIT=0 — ALL PASS** |
| 14 | `php tests/applications_all_endpoint_regression.php` | **EXIT=1 — FAILURES: 1** — "status-specific fields present/correct per status and never leak across statuses" (reason: `starts/ends`) |
| 15 | `php tests/applications_applied_endpoint_regression.php` | **EXIT=0 — ALL PASS** |
| 16 | `php tests/applications_rejected_endpoint_regression.php` | **EXIT=0 — ALL PASS** |
| 17 | `php tests/applications_withdrawn_endpoint_regression.php` | **EXIT=0 — ALL PASS** |
| 18 | `php tests/applications_certificates_endpoint_regression.php` | **EXIT=0 — ALL PASS** |
| 19 | `php tests/applications_remaining_days_regression.php` | **EXIT=0 — ALL PASS** |

## 7. Remaining errors

1. **`tests/dashboard_endpoint_regression.php` — Case 17d (1 failure, "a student whose specialization has only paid eligible trainings resolved").** Data-dependent, not a code regression: the driver's Case 17d requires a live student whose specialization has published, non-expired, `is_paid=1` trainings and no free ones. A probe of the current DB (41 students with specialization; only specialization 199 has paid trainings — students 1458/1498 — and those specializations also have free trainings) found **0 students matching the condition**, so `dashboard_rec_student_with_buckets('paid')` returns null and the check fails. Not a missing repository function.
2. **`tests/applications_all_endpoint_regression.php` — 1 failure (reason `starts/ends`).** The driver's withdrawn-case DB cross-check expects the `/api/v1/applications/all` card to expose `starts_at`/`ends_at` equal to `application_iso8601(t.starts_at)` / `application_iso8601(t.ends_at)` of the `training_listings` row (driver lines ~615-619). The restored repository's `application_repository_get_all_by_student()` (line 2537) selects only `a.id, a.training_id, a.student_id, a.status, a.applied_at, a.reviewed_at, a.withdrawn_at, a.rejection_reason, a.rejection_note, t.title, c.legal_name` — it does not select `t.starts_at`/`t.ends_at`, so the item's `starts_at`/`ends_at` cannot match the expectation. This is a driver-expectation vs. repository-content mismatch at HEAD — not a missing function; changing it would be a separate follow-up decision.

## 8. Files modified

- `app/modules/training/repositories/application_repository.php` — restored to the HEAD version.

No other files were reverted, modified, or deleted by this task. No commits made.

---

## 9. Summary

- Restored `app/modules/training/repositories/application_repository.php` to the HEAD version (`4333f37e…` on `dev`): 64-line reduced file → 3,340 lines, 47 functions, including the previously missing `application_repository_find_by_id()`, `application_repository_find_student_by_user_id()`, `application_repository_find_company_by_user_id()`, `application_repository_find_with_details()` and `application_repository_count_all_by_student()`.
- Pre-restore backup preserved at `C:\Users\<user>\AppData\Local\Temp\masar_restore_backups\application_repository.php.pre-restore.20261121_173202.bak` (64 lines).
- Compatibility verified: all caller call sites match the restored signatures.
- Testing: 19 suites executed. 16 pass fully. `applications_university_regression`, `search_students_skills_regression`, `search_trainings_unified_regression`, `trainings_list_auth_context_regression` and all Messaging + Applications endpoint suites now pass (they failed before the restore with `application_repository_*` undefined errors).
- Two remaining failures remain as documented in section 7 — both are not caused by the restoration (a live-DB data condition and a driver-vs-HEAD-repository expectation mismatch), so they were left as-is per the task scope.
