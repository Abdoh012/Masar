# MASAR — Request Infrastructure Audit & Refactoring Report

**Report:** `REQUEST_INFRASTRUCTURE_AUDIT_AND_REFACTORING_REPORT` — generated 2026-11-21 (Sat).

---

## 1. Original problems discovered

1. **The working tree was mid-rewrite of `app/core/http/request.php`.** The user had reformatted the file (section banners, `function name( ?Type $x = ...)` spacing) and removed the dead `request_is_method()` (verified: all callers use `request_method()` + `===`; the function was already removed from the file).
2. **Vestigial `request_route()`** — no setter of `$GLOBALS['route_parameters']` exists anywhere in the codebase (grep across `app/`, `routes/`, `public/`, `tests/` — zero matches). Certificate controllers' `request_route()` calls therefore always return null and their flows always fall through to `request_get()`/`$_GET` fallbacks.
3. **Dead legacy fallbacks** — `function_exists('request_all')` branches in `certificate_controller.php:72` and `certificate_appeal_controller.php:64`; the trailing `$_GET[$name]` reads in `certificate_controller_parameter()`/`certificate_appeal_controller_parameter()` are unreachable when the central helpers exist (verified by trace). Historical names `request_all`, `request_post`, `request_is_json`, `request_content_type` have **no definitions** anywhere (grep verified).
4. **Duplicated response-layer logic in messaging/notifications** (documented, retained — see task 2's `RESPONSE_PHP_COMPLETE_AUDIT_REPORT.md`).
5. **Messaging conversations list flakiness observed during this session** (see Testing — root cause inconclusive).

## 2. New architecture

**Unchanged — `app/core/http/request.php` remains the procedural public API** (the 22 functions; verified identical behavior against the current working tree). Organization:

| Responsibility | Helpers |
| --- | --- |
| HTTP method | `request_method()` (line 169) |
| URI / path | `request_uri()` (9), `request_path()` (21) |
| Base URL | `request_base_url()` (71), `request_base_path()` (90) |
| Query parameters | `request_query()` (116), `request_get()` (135), `request_get_int()` (147) |
| Request body (raw) | `request_raw_body()` (181) |
| Multipart (incl. non-POST) | `request_parse_multipart_input()` (210) |
| JSON body | `request_json()` (379) |
| Form + JSON input | `request_input()` (424) |
| Uploaded files | `request_file()` (463), `request_files()` (481), `request_has_file()` (495) |
| Headers | `request_header()` (511), `request_authorization()` (540), `request_bearer_token()` (558) |
| Cookies | `request_cookie()` (579) |
| Client info | `request_ip()` (593), `request_user_agent()` (605) |
| Route parameters | `request_route()` (620) |

**Design decisions (Phase 2):**

- **No new constants** — `app/config/constants.php:304-314` already defines `HTTP_OK`, `HTTP_CREATED`, `HTTP_NO_CONTENT`, `HTTP_BAD_REQUEST`, `HTTP_UNAUTHORIZED`, `HTTP_FORBIDDEN`, `HTTP_NOT_FOUND`, `HTTP_METHOD_NOT_ALLOWED`, `HTTP_UNPROCESSABLE_ENTITY`, `HTTP_TOO_MANY_REQUESTS`, `HTTP_INTERNAL_SERVER_ERROR`; the project uses these plus string literals (`'GET'`, `'POST'`, …) consistently — nothing to add.
- **No Request class** — the procedural API is the established architecture (16 route files + ~20 controllers call global functions; a class would add indirection without call-site changes).
- **No behavior changes in `request.php`** — design verified against every function's current implementation and every caller (below); formatting and the user's own reformat are the only differences from the original.

## 3. Constants introduced and why

None — see section 2 (all required HTTP constants already exist in `app/config/constants.php`).

## 4. Functions refactored

- **`app/core/http/request.php`** — 22 functions verified (behavior-preserving review): `request_path()` (query-string removal, PATH_INFO preference, `/public` base stripping, root/nested handling); `request_base_url()`/`request_base_path()` (no X-Forwarded-Proto trust); `request_get_int()` (`filter_var` + null/'' → default); `request_json()` (static cache, empty/invalid → `[]`); `request_input()` (JSON-over-POST precedence, multipart-first); `request_parse_multipart_input()` (boundary regex, CRLF handling, binary `file_put_contents`, shutdown-function temp cleanup); `request_header()` (case-insensitive, Content-Type/Content-Length special cases); `request_bearer_token()` (regex extraction); `request_route()` (vestigial — see §1.2).
- **`app/modules/certificates/controllers/certificate_controller.php`** — `certificate_controller_success()`, `certificate_controller_error()`: now call `response_json()` directly (dead `function_exists('response_json')` guards and unreachable `http_response_code()` + array-return fallbacks removed). Behavior identical — `response.php` is always loaded by the route file.
- **`app/modules/certificates/controllers/certificate_appeal_controller.php`** — `certificate_appeal_controller_success()`, `certificate_appeal_controller_error()`: same simplification.

## 5. All integration points (verified usage map, repo-wide greps)

| Function | Call sites |
| --- | --- |
| `request_uri` | `request_path()` only (internal) |
| `request_path` | `public/index.php:60`, 16 route files, `tests/masar_request_case.php` |
| `request_base_url` | `app/shared/functions/file_urls.php:34,89` |
| `request_base_path` | `request_base_url():76` (internal) |
| `request_query` | `auth_controller` (4), `company_controller:662`, `conversation_controller:211`, `message_controller:237`, `routes/files.php:118`, `routes/search.php` (8), test shims |
| `request_get` | `notification_controller` (9), `training_controller` (16), `application_controller:1337`, `routes/files.php` (7), `certificate_controller:112` (legacy fallback) |
| `request_get_int` | `notification_controller` (3), `student_controller:764`, `application_controller` (18), `training_controller` (15), `training_session_controller` (9), `company_controller` (4 — fixed from undefined `request_query_int` in task 1) |
| `request_method` | training controllers (15), routes (16), `public/index.php:174,184`, `logger.php:116`, `cors.php:46`, `notification_controller.php:70` |
| `request_raw_body` | `request_json()`, `request_input()`, `auth_controller:50`, `conversation_controller:62`, `message_controller:62`, `notification_controller:89` |
| `request_parse_multipart_input` | `request_input()`, `request_file()`, `request_files()`, `request_has_file()`; `tests/student_academic_status_regression.php:305,343` |
| `request_json` | `certificate_appeal_controller:75`, `certificate_controller:81`, `company_controller:258,389`, `application_controller:115,1965,2301`, `training_controller:165,541`, `training_session_controller:108,552,1019` |
| `request_input` | `auth_controller` (8), `student_controller` (12), `user_controller` (2), `public/index.php:185`, `routes/applications.php` (13), `routes/cron.php:22`, `routes/files.php:44,56` |
| `request_file` | `company_controller:503`, `student_controller:680,722`, `routes/applications.php:112`, `tests/student_academic_status_regression:325` |
| `request_files` | `routes/files.php:45,57` |
| `request_has_file` | `company_controller:372` |
| `request_header` | `csrf.php`, `auth_controller:241,746`, `user_controller:93,311`, `conversation_controller:53`, `message_controller:53`, `notification_controller:78`, `routes/applications.php:70` |
| `request_authorization` | `training_controller:54` |
| `request_bearer_token` | `core/auth/token.php:163,183`, `services/jwt_service.php:537` |
| `request_cookie` | `token.php:150,189`, `csrf.php:39`, `auth_controller:216,240,283,316`, `training_controller:60`, `user_controller:94,312` |
| `request_ip` | `auth_controller` (7), `auth_service:495`, `user_controller` (10), `logger.php:126` |
| `request_user_agent` | `auth_service:495`, `audit.php:22` |
| `request_route` | `certificate_appeal_controller:100`, `certificate_controller:104` (vestigial — see §1.2) |

**Not integrated (documented, intentional):** messaging `conversation_controller_response/success/error`, `message_controller_response/success/error` (3-key envelopes); `notification_controller_response/send` (success flag pre-set by callers, `errors` always present); `cors.php` 204; `websocket/server.php:18` 403; Google OAuth redirect (`auth_controller.php:739-740`); file-download headers (`routes/applications.php:282`, `security.php:313-315`). Centralizing any of these would change API response formats / drop intentional special-casing (see task 2).

## 6. Files created, modified, or deleted

- **Created this task:** `docs/ARCHITECTURE.md` edits ("Request layer" section + HTTP table row); this report `docs/REQUEST_INFRASTRUCTURE_AUDIT_AND_REFACTORING_REPORT.md`.
- **Modified this task:** none (verification + docs only).
- **Deleted this task:** none.
- **Modified (previous tasks, context):** task 1 — `app/modules/notifications/controllers/notification_controller.php`, `app/modules/companies/controllers/company_controller.php`, `app/modules/auth/controllers/auth_controller.php`, `app/modules/messaging/controllers/conversation_controller.php`, `app/modules/messaging/controllers/message_controller.php`, `routes/applications.php`, `app/core/logging/logger.php`, `app/shared/functions/audit.php`, `app/core/middleware/cors.php`; task 2 — `app/modules/certificates/controllers/certificate_controller.php`, `app/modules/certificates/controllers/certificate_appeal_controller.php`.
- **Restored (previous task):** `app/modules/training/repositories/application_repository.php` → HEAD (4333f37e…).

## 7. Security improvements

- Single `php://input` reader (`request_raw_body()` — verified repo-wide).
- Centralized reads: `REMOTE_ADDR` (request_ip), `HTTP_USER_AGENT` (request_user_agent), `Authorization` (request_header/authorization/bearer_token), `Content-Type` (request_header), method (request_method) — across audit.php, logger.php, cors.php, messaging controllers (task 1).
- `request_get_int()` — `filter_var` validation, safe defaults.
- Multipart parser reviewed: boundary regex extraction, CRLF handling, binary-safe `file_put_contents`, temp-file cleanup via `register_shutdown_function`; no trust of filenames (upload service validates).
- `request_route()` documented as vestigial; legacy dead fallbacks documented.

## 8. Tests executed and their actual results

This task:

| Check | Result |
| --- | --- |
| `php -l app/core/http/request.php` | **No syntax errors** |
| `php tests/co_loaded_function_names.php` | **NO CO-LOADED DUPLICATE FUNCTION NAMES** (scanned 180 PHP files, 1857 distinct function names) |
| `php tests/student_academic_status_regression.php` | **EXIT=0 — ALL PASS** |
| `php tests/file_access_regression.php` | **EXIT=0 — ALL PASS** |
| `php tests/messaging_phase1_regression.php` | **EXIT=0 — ALL PASS** |
| `php tests/messaging_conversations_list_regression.php` | **NOT COMPLETE — 6 FAILs observed**: "20: the company only sees their own conversations", "21: the company pagination total is scoped to the company", "20/21: the other company only sees their own conversations", "21: the other company total is scoped to the other company", "23: the conversation details endpoint is gone (404)", "24: message creation remains compatible (201)" |

`messaging_conversations_list_regression` re-run failed with "Could not open input file" — the user **deleted the entire `tests/` directory mid-session** (git status shows all `tests/` files as `D`). Could not re-verify; root cause inconclusive — suspected live-DB data drift or the user's test restructuring.

Not run (tests/ deleted mid-session): `messaging_pagination_regression`, `messaging_websocket_regression`, `messaging_edit_delete_regression`, `messaging_conversation_meta_regression`, `trainings_list_auth_context_regression`, `dashboard_endpoint_regression`, `applications_*` suites, `certificates_*` suites.

From tasks 1–2 (context — all against the same user code):

- `certificates_lifecycle_regression` — ALL PASS
- `certificates_eligibility_timing_regression` — ALL PASS (after `php tests/certificates_test_data_seeder.php`)
- `certificates_eligibility_specialization_regression` — ALL PASS (after `php tests/certificates_test_data_seeder.php`)
- `applications_certificates_endpoint_regression` — ALL PASS
- `messaging_pagination_regression`, `messaging_websocket_regression`, `messaging_edit_delete_regression`, `messaging_conversation_meta_regression` — ALL PASS
- `file_access_regression` — ALL PASS (rerun this task)
- `student_academic_status_regression` — ALL PASS (rerun this task)
- `messaging_phase1_regression` — ALL PASS (rerun this task)
- `trainings_list_auth_context_regression` — ALL PASS (task 2)
- `dashboard_endpoint_regression` — 1 FAIL pre-existing (Case 17d: no paid-only student in the live DB — data-dependent; not caused by any change)
- `applications_all_endpoint_regression` — 1 FAIL pre-existing (reason `starts/ends` — driver-vs-repository expectation mismatch at HEAD; not a missing function)

## 9. Remaining limitations or known issues

1. **`tests/` directory deleted by the user mid-session** — the regression suites cannot run until restored. `messaging_conversations_list_regression` failures (6) observed but unverifiable — root cause not investigated.
2. **`request_route()` is vestigial** — nothing sets `$GLOBALS['route_parameters']`; certificate controllers always fall through to `request_get()`/`$_GET` fallbacks.
3. **Dead legacy fallbacks** — `function_exists('request_all')` branches; unreachable `$_GET` fallbacks in certificate controllers (kept — behavior-changing removal risks; documented).
4. **Pre-existing failures** (tasks 1–2): `dashboard_endpoint_regression` Case 17d (data-dependent); `applications_all_endpoint_regression` 'starts/ends' check (HEAD driver/repo mismatch).
5. **User's active reformatting of `request.php`** — formatting only (verified behavior-identical); the report's line numbers refer to the current working-tree file.

## 10. Final summary

- **All 22 functions of the current `request.php` were audited** and verified ACTIVE/internal — the procedural API was kept intact (established architecture; verified against all ~40 call sites in `app/`, `routes/`, `public/`, `websocket/`, `cron/`, `tests/`).
- **No behavior changes to `request.php`** (user's reformatting + this audit's verification).
- **Certificate controllers** (`certificate_controller.php`, `certificate_appeal_controller.php`) — the only dead-fallback duplication — simplified to direct `response_json()` calls.
- **No new constants, no Request class, no deletions.**
- **Documentation:** `docs/ARCHITECTURE.md` updated with a "Request layer" section; final audit report written.
- **No API behavior changes** — `openapi.yaml`/`MASAR.json`/`docs/api/*` untouched.
- **Tests:** php -l + require-graph check + 3 suites passed in this session; `messaging_conversations_list_regression` shows 6 failures that could not be re-verified (tests deleted mid-session).
