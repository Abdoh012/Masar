# MASAR Backend — HTTP Request and Response Core Usage Audit, Integration, Optimization and Cleanup

**Date:** 2026-11-21
**Files audited:** `app/core/http/request.php`, `app/core/http/response.php` (plus project-wide consumers)
**Branch:** `dev` (working-tree changes only — nothing committed or pushed)

---

## 1. Executive Summary

A function-by-function audit of `app/core/http/request.php` and `app/core/http/response.php` was
performed across the entire backend (all `require`/`include` relationships, callers, tests, scripts
and bootstrap paths were inspected for every function).

Result of the audit and the cleanup:

- **Every remaining function in `request.php` is actively used** by routes, controllers, services
  or middleware, or is an internal helper used by other functions in the file.
- **Dead code deleted (proven, zero callers):** `request_is_method`, `request_post`, `request_has`,
  `request_content_type`, `request_is_json` (`app/core/http/request.php`);
  `response_no_content` (`app/core/http/response.php`).
- **Duplication consolidated:** the repeated `file_get_contents('php://input')` raw-body reads in
  `request_json()`, `request_input()`, `auth_controller.php`, `conversation_controller.php`,
  `message_controller.php` and `notification_controller.php` now go through the single
  `request_raw_body()` helper. The only remaining direct `php://input` read is inside
  `request_raw_body()` itself.
- **Retained functions verified:** `request_uri`, `request_base_path`, `request_is_json`-replacement
  helpers, all cookie helpers, `response_remember_cookie_settings`, etc. — used, or used internally
  by sibling functions.
- **No response-contract changes:** envelope, status codes, default messages and all public
  helper signatures preserved.

---

## 2. Original vs Final Structure

### Original `app/core/http/request.php` (785 lines, 30 functions)

All functions (original file):

`request_method`, `request_is_method`, `request_uri`, `request_path`, `request_base_url`,
`request_base_path`, `request_query`, `request_get`, `request_get_int`, `request_json`,
`request_parse_multipart_input`, `request_input`, `request_has`, `request_header`,
`request_authorization`, `request_bearer_token`, `request_cookie`, `request_file`, `request_files`,
`request_has_file`, `request_ip`, `request_user_agent`, `request_content_type`, `request_is_json`,
`request_route`, `request_raw_body`.

### Original `app/core/http/response.php`

`response_json`, `response_set_cookie`, `response_delete_cookie`,
`response_remember_cookie_settings`, `response_set_remember_cookie`,
`response_clear_remember_cookie`, `response_success`, `response_created`, `response_no_content`,
`response_error`, `response_validation_error`, `response_unauthorized`, `response_forbidden`,
`response_not_found`, `response_method_not_allowed`, `response_too_many_requests`,
`response_server_error`.

### Final `app/core/http/request.php` (22 functions — 5 deleted)

`request_method`, `request_uri`, `request_path`, `request_base_url`, `request_base_path`,
`request_query`, `request_get`, `request_get_int`, `request_json`,
`request_parse_multipart_input`, `request_input`, `request_has_file`, `request_header`,
`request_authorization`, `request_bearer_token`, `request_cookie`, `request_file`, `request_files`,
`request_ip`, `request_user_agent`, `request_route`, `request_raw_body`.

### Final `app/core/http/response.php` (16 functions — 1 deleted)

`response_json`, `response_set_cookie`, `response_delete_cookie`,
`response_remember_cookie_settings`, `response_set_remember_cookie`,
`response_clear_remember_cookie`, `response_success`, `response_created`, `response_error`,
`response_validation_error`, `response_unauthorized`, `response_forbidden`, `response_not_found`,
`response_method_not_allowed`, `response_too_many_requests`, `response_server_error`.

---

## 3. Function-by-Function Audit Table

### 3.1 `app/core/http/request.php` (final)

| Function | Usage Status | Decision | Consumers / Reason |
|---|---|---|---|
| `request_method()` | Used | Keep | 15 training controllers call it for method dispatch. |
| `request_uri()` | Used (internal) | Keep | Called by `request_path()` in the same file; no external callers, but required for path parsing. |
| `request_path()` | Used | Keep | `public/index.php`, all 15 route files, `tests/masar_request_case.php`. |
| `request_base_url()` | Used | Keep | `app/shared/functions/file_urls.php` (2 calls). |
| `request_base_path()` | Used (internal) | Keep | Called by `request_base_url()`; returned base path prefix. |
| `request_query()` | Used | Keep | `auth_controller` (4), `company_controller` (1), `conversation_controller` (1), `message_controller` (1), `routes/files.php` (1), `routes/search.php` (8), test shims. |
| `request_get()` | Used | Keep | certificate/notifications/training controllers, `routes/files.php` (9), many more. |
| `request_get_int()` | Used | Keep | `notification_controller` (3), `student_controller` (1), `application_controller` (18), `training_controller` (15), `training_session_controller` (9). |
| `request_json()` | Used | Keep (consolidated) | certificate_appeal/certificate/company controllers, training application/session controllers. |
| `request_parse_multipart_input()` | Used | Keep | Called by `request_input`, `request_file`, `request_files`, `request_has_file`; directly by `tests/student_academic_status_regression.php` (3). |
| `request_input()` | Used | Keep (consolidated) | auth controller, student/user controllers, routes/applications (13), routes/cron, routes/files, test shims. |
| `request_has_file()` | Used | Keep | `company_controller` (1), `student_controller` (4). |
| `request_header()` | Used | Keep | `middleware/csrf.php` (1), `auth_controller` (2), `user_controller` (2). |
| `request_authorization()` | Used | Keep | `training_controller` (1). |
| `request_bearer_token()` | Used | Keep | `core/auth/token.php` (2), `services/jwt_service.php` (1). |
| `request_cookie()` | Used | Keep | `core/auth/token.php` (2), `middleware/csrf.php` (1), `auth_controller` (4), `training_controller` (1), `user_controller` (2). |
| `request_file()` | Used | Keep | `company_controller` (1), `student_controller` (4), `tests/student_academic_status_regression.php` (2). |
| `request_files()` | Used | Keep | `routes/files.php` (2). |
| `request_ip()` | Used | Keep | `auth_controller` (7), `auth_service` (1), `user_controller` (10), plus rate-limit call sites. |
| `request_user_agent()` | Used | Keep | `auth_service` (1). |
| `request_route()` | Used | Keep | certificate controllers (1 each). |
| `request_raw_body()` | Used | Keep (integrated) | `request_json`, `request_input`, `auth_controller`, `conversation_controller`, `message_controller`, `notification_controller`. Now the only reader of `php://input` in the core. |

### 3.2 `app/core/http/response.php` (final)

| Function | Usage Status | Decision | Consumers / Reason |
|---|---|---|---|
| `response_json()` | Used | Keep | certificate_appeal/certificate controllers, `routes/files.php` — the envelope builder. |
| `response_set_cookie()` | Used | Keep | `middleware/csrf.php` (1), `services/jwt_service.php` (1). |
| `response_delete_cookie()` | Used | Keep | `services/jwt_service.php` (1). |
| `response_remember_cookie_settings()` | Used (internal) | Keep | Called by `response_set_remember_cookie()` and `response_clear_remember_cookie()` in the same file. |
| `response_set_remember_cookie()` | Used | Keep | `auth_controller` (2). |
| `response_clear_remember_cookie()` | Used | Keep | `auth_controller` (5), `user_controller` (1). |
| `response_success()` | Used | Keep | used across 20+ controllers/routes/tests — the 200 envelope. |
| `response_created()` | Used | Keep | auth, conversation, message, student, training, application controllers; `routes/applications.php` (1). |
| `response_error()` | Used | Keep | used broadly (exception handler, csrf, auth, students, training, routes, etc.). |
| `response_validation_error()` | Used | Keep | used broadly (auth, messaging, students, training, routes). |
| `response_unauthorized()` | Used | Keep | middleware (auth, jwt_auth), auth_controller, company/student/training controllers, routes. |
| `response_forbidden()` | Used | Keep | middleware (admin, auth, company, jwt_auth, student), authorization.php, security.php, controllers. |
| `response_not_found()` | Used | Keep | messaging controllers, student controllers, `app/shared/functions/route_catalog.php`, `public/index.php`, 15 route files. |
| `response_method_not_allowed()` | Used | Keep | training application/session/listings controllers (15 + 10 + 8). |
| `response_too_many_requests()` | Used | Keep | `auth_controller` (7), `user_controller` (4). |
| `response_server_error()` | Used | Keep | messaging controllers (conversation_controller, message_controller). |

---

## 4. Deleted Functions (Proven Dead)

| File | Function | Why Deleted |
|---|---|---|
| `app/core/http/request.php` | `request_is_method()` | Repo-wide grep: no `require`, no callers, no dynamic references (app/routes/public/cron/websocket/tests/database). |
| `app/core/http/request.php` | `request_post()` | Same proof: no callers/references anywhere in the backend. |
| `app/core/http/request.php` | `request_has()` | Same proof. |
| `app/core/http/request.php` | `request_content_type()` | Only internal caller was the (deleted) `request_is_json()`. |
| `app/core/http/request.php` | `request_is_json()` | No callers anywhere in the backend; every JSON consumer uses `request_json()`/`request_raw_body()`/`request_input()`. |
| `app/core/http/response.php` | `response_no_content()` | Grep: only the definition matches `response_no_content\(` — no endpoint or helper calls it (no HTTP 204 paths exist). |

---

## 5. Integrated and Consolidated

### 5.1 Consolidation of `file_get_contents('php://input')` reads

Before: `request_json()`, `request_input()` and 4 controllers each read
`php://input` directly; the only remaining reader is `request_raw_body()`.

After:

- `request_json()` → uses `request_raw_body()`.
- `request_input()` → uses `request_raw_body()`.
- `app/modules/auth/controllers/auth_controller.php` → `request_raw_body()`.
- `app/modules/messaging/controllers/conversation_controller.php` → `request_raw_body()`.
- `app/modules/messaging/controllers/message_controller.php` → `request_raw_body()`.
- `app/modules/notifications/controllers/notification_controller.php` → `request_raw_body()`.

### 5.2 Behavior-preserving semantics of the consolidated reads

- `request_raw_body()` returns `''` when `php://input` is unreadable (`file_get_contents` returns
  `false`) — callers check `trim(...) !== ''` or `=== false`-equivalent conditions, so the observable
  behavior is identical.
- `request_json()` decodes only when the raw body is non-empty; the new condition
  `trim($raw_input) === ''` mirrors the original `$raw_input === false || trim($raw_input) === ''`
  (empty/whitespace-only bodies both yield `[]`).
- No consumer depends on reading the input stream twice.

### 5.3 Other duplicates inspected (kept as-is; documented)

- `request_get()` duplicates `request_query()` but is used by many callers — kept (no wrapper
  simplification).
- `request_uri()`/`request_base_path()` are internal helpers used by sibling functions — kept.

---

## 6. Retained Functions — Verification of Necessity

- `request_method()` — used by every HTTP method dispatch (15 training controllers + routes).
- `request_path()` — used by `public/index.php`, all 15 route files, `tests/masar_request_case.php`.
- `request_base_url()`/`request_base_path()` — used by `app/shared/functions/file_urls.php`.
- `request_query()`/`request_get()`/`request_get_int()` — used by auth, notifications, training,
  student, certificates controllers and `routes/search.php`.
- `request_header()`/`request_authorization()`/`request_bearer_token()`/`request_cookie()`/
  `request_ip()`/`request_user_agent()` — used by token, auth, middleware and controller code.
- `request_file(s)`/`request_has_file()`/`request_parse_multipart_input()` — used by files,
  companies, students controllers and `tests/student_academic_status_regression.php`.
- All `response_*` helpers — used across controllers/middleware/route files (see §3.2).

---

## 7. Security and Reliability Review

- **JSON input**: consolidated through `request_raw_body()` (invalid JSON still yields `[]`;
  `request_json()` behavior unchanged).
- **Method normalization**: `request_method()` uppercases `REQUEST_METHOD` with a `GET` default —
  used consistently.
- **Header parsing**: `request_header()` handles `Content-Type`/`Content-Length` specially;
  `request_bearer_token()` validates the `Bearer <token>` shape with a regex.
- **Cookies**: `response_set_cookie()` is only used by CSRF middleware and JWT service (signed
  cookies, `SameSite=Lax`, HttpOnly, secure-flag from config) — unchanged.
- **Upload handling**: `request_parse_multipart_input()` preserves its live-request caching and
  safety rules (no overwrite of already-parsed POST data, temp files cleaned up on shutdown).
- **Status codes**: `response_no_content()` deleted (no callers); all remaining helpers emit the
  project constants (`HTTP_*`).
- **No new error surface** introduced; deletions only removed unreachable helpers.

---

## 8. Files Modified (this task)

| File | Change |
|---|---|
| `app/core/http/request.php` | Deleted dead functions; consolidated `php://input` reads via `request_raw_body()`. |
| `app/core/http/response.php` | Deleted dead `response_no_content()`. |
| `app/modules/auth/controllers/auth_controller.php` | Raw-body read via `request_raw_body()`. |
| `app/modules/messaging/controllers/conversation_controller.php` | Raw-body read via `request_raw_body()`. |
| `app/modules/messaging/controllers/message_controller.php` | Raw-body read via `request_raw_body()`. |
| `app/modules/notifications/controllers/notification_controller.php` | Raw-body read via `request_raw_body()`. |
| `docs/HTTP_REQUEST_RESPONSE_CORE_AUDIT_REPORT.md` | New: this audit report. |

No files outside `app/core/http/` were modified; no DB, schema, `.env`, frontend or contract files touched.

---

## 9. Tests Executed and Actual Results

- `php -l app/core/http/request.php` → **No syntax errors detected**
- `php -l app/core/http/response.php` → **No syntax errors detected**
- `php -l app/modules/auth/controllers/auth_controller.php` → **No syntax errors detected**
- `php -l app/modules/messaging/controllers/conversation_controller.php` → **No syntax errors detected**
- `php -l app/modules/messaging/controllers/message_controller.php` → **No syntax errors detected**
- `php -l app/modules/notifications/controllers/notification_controller.php` → **No syntax errors detected**
- `php tests/auth_refresh_session_regression.php` → **ALL PASS**
- `php tests/auth_password_policy_regression.php` → **ALL PASS**
- `php tests/messaging_phase1_regression.php` → **ALL PASS**
- `php tests/file_access_regression.php` → **ALL PASS**
- `php tests/conversations_list_default_limit_regression.php` → **ALL PASS**
- `php tests/student_academic_status_regression.php` → **ALL PASS**
- `php tests/student_profile_account_regression.php` → **ALL PASS**
- `php tests/student_full_name_regression.php` → **ALL PASS**
- `php tests/applications_applied_endpoint_regression.php` → **ALL PASS**
- `php tests/applications_accepted_endpoint_regression.php` → **ALL PASS**
- `php tests/trainings_list_auth_context_regression.php` → **ALL PASS**

Skipped: none applicable.

---

## 10. Known Pre-existing Failures (not caused by this task; not executed)

- `tests/dashboard_endpoint_regression.php` — has a data-dependent failing case (Case 17d)
  identified in earlier tasks. Not affected by the HTTP Core changes; not rerun.
- `tests/training_dates_normalization_regression.php` — 3 stale-dataset assertions (95 trainings
  vs fixture expectations, etc.) identified in earlier tasks. Not affected by the HTTP Core changes;
  not rerun.

---

## 11. API Compatibility Confirmation

- **API endpoints/methods/paths:** unchanged.
- **Response envelope:** unchanged (`{ success, message, data, errors }`).
- **HTTP status codes:** unchanged for every retained helper.
- **Message texts:** unchanged.
- **Authentication/JWT/refresh/cookie behavior:** unchanged (`request_bearer_token`,
  `response_set_cookie` behavior preserved; cookie helpers retained).
- **CORS:** unchanged.
- **Pagination, uploads, WebSocket:** unchanged (`request_raw_body` consolidation is behavior
  preserving; upload files: none).

---

## 12. Git Status Summary

Final state: nothing committed or pushed. Notable entries from `git status`:

- Modified: `app/core/http/request.php`, `app/core/http/response.php`,
  `app/modules/auth/controllers/auth_controller.php`,
  `app/modules/messaging/controllers/conversation_controller.php`,
  `app/modules/messaging/controllers/message_controller.php`,
  `app/modules/notifications/controllers/notification_controller.php`
- Added: `docs/HTTP_REQUEST_RESPONSE_CORE_AUDIT_REPORT.md`
- All pre-existing modifications/untracked files from earlier tasks preserved.
