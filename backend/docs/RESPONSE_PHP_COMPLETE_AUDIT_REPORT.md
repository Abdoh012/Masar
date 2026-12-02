# MASAR — HTTP Response Functions Complete Audit (`backend/app/core/http/response.php`)

**Report:** `RESPONSE_PHP_COMPLETE_AUDIT_REPORT` — generated 2026-11-21 (Sat).

---

## 0. Environment, baseline and safety

- Repo: the backend is a git repository on branch `dev` (path `C:\laragon\www\Masar\backend`). No commit, revert or branch operation was performed. The working tree carries many uncommitted changes by the user — they are preserved.
- `git` was not on the system `PATH`; Laragon's git (`C:\laragon\bin\git\bin\git.exe`, v2.47.1) was used.
- MySQL/MariaDB server was down at the start; the installed Laragon instance (MySQL 9.1.0, data at `C:\laragon\data\mysql-9.1`) was started and verified reachable (`SELECT 1` → 1) for the regression suites below.
- `response.php` was a **read-only target** of the audit (not modified) except for the integrations documented in sections 3–4.

---

## A. Initial inventory

`backend/app/core/http/response.php` defines **16 functions** (the complete list, with line numbers):

| # | Function | Line | Purpose (audit summary) |
|---|----------|------|--------------------------|
| 1 | `response_json(mixed $data = null, int $status_code = HTTP_OK, ?string $message = null, array $errors = [], array $meta = [])` | 16 | Builds the canonical JSON envelope `{success, message, data, errors}` — keys are configurable via `$app_config['response']` — sets the status code + `Content-Type: application/json; charset=UTF-8` (+ `security_apply_http_headers()` when available), echoes the body and `exit`s (`: never`). `success` is derived from the status code (2xx). |
| 2 | `response_set_cookie(string $name, string $value, int $expires = 0, string $path = '/', string $domain = '', bool $secure = false, bool $http_only = true, string $same_site = 'Lax'): void` | 69 | Thin wrapper over PHP `setcookie()` with the project's cookie defaults. |
| 3 | `response_delete_cookie(string $name, string $path = '/', string $domain = '', bool $secure = false, bool $http_only = true, string $same_site = 'Lax'): void` | 100 | Re-sets the cookie with an already-expired timestamp via `response_set_cookie()`. |
| 4 | `response_remember_cookie_settings(): array` | 121 | Reads the cookie name/path/secure/http_only/same_site from `$app_config['auth']` (with fallbacks). |
| 5 | `response_set_remember_cookie(string $value, int $expires): void` | 134 | Sets the "remember me" cookie via `response_set_cookie()` using `response_remember_cookie_settings()`. |
| 6 | `response_clear_remember_cookie(): void` | 152 | Clears the remember-me cookie via `response_delete_cookie()` using `response_remember_cookie_settings()`. |
| 7 | `response_success(mixed $data = null, ?string $message = null, int $status_code = HTTP_OK, array $meta = [])` | 173 | 200 JSON envelope — delegates to `response_json()`. |
| 8 | `response_created(mixed $data = null, ?string $message = null): never` | 196 | 201 JSON envelope — delegates to `response_json()`. |
| 9 | `response_error(string $message, int $status_code = HTTP_BAD_REQUEST, array $errors = [], mixed $data = null)` | 215 | Generic error envelope — delegates to `response_json()` (default status 400). |
| 10 | `response_validation_error(array $errors, string $message = MSG_GENERAL_VALIDATION_FAILED)` | 237 | 422 validation envelope — delegates to `response_error()` (HTTP_UNPROCESSABLE_ENTITY). |
| 11 | `response_unauthorized(string $message = MSG_AUTH_AUTHENTICATION_REQUIRED)` | 256 | 401 — delegates to `response_error()`. |
| 12 | `response_forbidden(string $message = MSG_AUTH_PERMISSION_DENIED)` | 273 | 403 — delegates to `response_error()`. |
| 13 | `response_not_found(string $message = MSG_GENERAL_NOT_FOUND)` | 290 | 404 — delegates to `response_error()`. |
| 14 | `response_method_not_allowed(string $message = 'HTTP method not allowed.')` | 307 | 405 — delegates to `response_error()`. |
| 15 | `response_too_many_requests(string $message = 'Too many requests.')` | 324 | 429 — delegates to `response_error()`. |
| 16 | `response_server_error(string $message = 'Internal server error.')` | 341 | 500 — delegates to `response_error()`. |

Notes on behavior:
- `response_json` calls `security_apply_http_headers()` when it exists, sets `http_response_code($status_code)`, emits `Content-Type: application/json; charset=UTF-8`, echoes `json_encode($response, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)` and `exit`s.
- The envelope keys are configurable through `$app_config['response']` (`success_key`, `message_key`, `data_key`, `errors_key`) — defaults are `success`/`message`/`data`/`errors`, with `errors` set to `null` when the errors array is empty.
- `response_set_cookie`/`response_delete_cookie` are used by CSRF middleware and JWT service; `response_set_remember_cookie`/`response_clear_remember_cookie` by auth controller + user controller.

---

## B. Usage audit

| Function | Classification | Existing Usage | Integration Performed | Final Decision |
|---|---|---|---|---|
| `response_json` | ACTIVE | `response_success`, `response_created`, `response_error`, `response_validation_error`, `response_unauthorized`, `response_forbidden`, `response_not_found`, `response_method_not_allowed`, `response_too_many_requests`, `response_server_error` (all internal callers); `certificate_controller` (2, updated); `certificate_appeal_controller` (2, updated); `routes/files.php` (1). | `certificate_controller_success/error` and `certificate_appeal_controller_success/error` now call `response_json()` directly (dead `function_exists('response_json')` guards and unreachable `http_response_code` + array-return fallbacks removed). | KEEP |
| `response_set_cookie` | ACTIVE | `app/core/middleware/csrf.php:25`, `app/services/jwt_service.php:582` (+`response_set_remember_cookie`). | — | KEEP |
| `response_delete_cookie` | ACTIVE | `app/services/jwt_service.php:596` (+`response_clear_remember_cookie`). | — | KEEP |
| `response_remember_cookie_settings` | INDIRECT (internal) | Called only by `response_set_remember_cookie()` and `response_clear_remember_cookie()` in the same file. | — | KEEP (required by the two public cookie helpers) |
| `response_set_remember_cookie` | ACTIVE | `app/modules/auth/controllers/auth_controller.php:173,285`. | — | KEEP |
| `response_clear_remember_cookie` | ACTIVE | `app/modules/auth/controllers/auth_controller.php:169,348,371,469,610`; `app/modules/users/controllers/user_controller.php:420`. | — | KEEP |
| `response_success` | ACTIVE | ~25 callers across auth/messaging/students/training/users/routes/public + tests (e.g. `auth_controller` x11, `training_controller` x9, `training_session_controller` x7, `message_controller` x3, `student_controller` x9, `user_controller` x4, `company_controller` x8, `routes/admin.php`, `routes/api.php`, `routes/cron.php`, `public/index.php:102`, …). | — | KEEP |
| `response_created` | ACTIVE | `auth_controller:115`, `conversation_controller:331`, `message_controller:569`, `student_controller:114,235,438`, `application_controller:169`, `training_controller:194`, `training_session_controller:158`, `routes/applications.php:184`. | — | KEEP |
| `response_error` | ACTIVE | `exception_handler.php:72,114`, `csrf.php:52`, `auth_controller` x9, `company_controller` x17, `lookup_controller`, `messaging` controllers, `student_admin_controller`, `student_controller` x9, `application_controller` x15, `training_controller` x10, `training_session_controller` x8, `user_controller` x9, `routes/applications.php` x3, `routes/files.php:30`, `routes/search.php:23`. | — | KEEP |
| `response_validation_error` | ACTIVE | `auth_controller` x7, `conversation_controller:317`, `message_controller` x9, `student_controller` x10, `application_controller` x10, `training_controller` x7, `training_session_controller` x7, `user_controller:147`. | — | KEEP |
| `response_unauthorized` | ACTIVE | middleware (`auth.php` x2, `jwt_auth.php` x3, `admin/company/student.php`), `auth_controller` x6, `conversation/message_controller`, `application_controller` x15, `training_controller` x6, `training_session_controller` x8, `user_controller` x4, `routes/applications.php:79`, … | — | KEEP |
| `response_forbidden` | ACTIVE | middleware (`admin.php` x2, `auth.php`, `company.php` x2, `jwt_auth.php`, `student.php` x2), `authorization.php`, `security.php` x4, `company_controller:181`, `conversation/message_controller`, `application_controller` x13, `training_controller` x5, `training_session_controller` x6, `user_controller:251`, `routes/applications.php:90`. | — | KEEP |
| `response_not_found` | ACTIVE | `public/index.php:200`, all 16 route files, messaging controllers, `student_admin_controller:19`, `student_controller` x5, `route_catalog.php` (string check), docs. | — | KEEP |
| `response_method_not_allowed` | ACTIVE | `application_controller` x15, `training_controller` x10, `training_session_controller` x8. | — | KEEP |
| `response_too_many_requests` | ACTIVE | `auth_controller` x7, `user_controller` x4. | — | KEEP |
| `response_server_error` | ACTIVE | `conversation_controller:320,325`, `message_controller:294,521,565,619`. | — | KEEP |

Dynamic-usage checks (repo-wide): `call_user_func`/`call_user_func_array` — no matches; variable-function or string-callback references to any `response_*` function — none found; all require-graph edges verified (response.php is required by `public/index.php`, all 16 route files, middleware, controllers, `exception_handler.php`; test case shims).

---

## 3. Integration results (Phase 4)

### 3.1 `app/modules/certificates/controllers/certificate_controller.php`
- `certificate_controller_success()` — previously: `function_exists('response_json')` → `return response_json($data, $status, $message)`; fallback `http_response_code($status)` + return of a 3-key array. Now: `return response_json($data, $status, $message);` — same behavior (response.php is always loaded by the route file, so the central path was already the live path; the fallback was dead code).
- `certificate_controller_error()` — same simplification: `return response_json(null, $status, $message, $errors);`.

### 3.2 `app/modules/certificates/controllers/certificate_appeal_controller.php`
- `certificate_appeal_controller_success()` — same simplification; the wrapped 3-key array is still passed as `response_json`'s `$data` — identical to the previous central path.
- `certificate_appeal_controller_error()` — same simplification.

Both were already "integrated" via `response_json` — the changes only removed dead fallbacks and guards, so all API responses are byte-identical to before.

---

## 4. Duplicate implementations investigated and retained

The audit searched for duplicated response implementations: `http_response_code()`, `header()`, `echo json_encode(...)`, manual envelope construction, direct `$_SERVER['REQUEST_METHOD']`/`Content-Type` reads, repeated "set status + content-type + echo" blocks, and similar patterns in `routes/`, `public/`, `websocket/`, `cron/`, CLI scripts. The following were found and **deliberately retained** (specialized flows, not equivalent to the canonical envelope — centralizing them would change API response formats, which the task forbids):

1. **Messaging controllers** (`conversation_controller.php`, `message_controller.php`):
   - `conversation_controller_response()` / `message_controller_response()` — send arbitrary arrays with `http_response_code($status)` + `Content-Type` + `echo json_encode` + `exit`. Their envelopes are 3-key (`{success, message, data}` or `{success, message, errors}`) — the canonical `response_json()` adds `errors: null` / `data: null` keys, changing the response format.
   - `conversation_controller_success/error`, `message_controller_success/error` — thin wrappers over the above.
   - Mixed usage: the same controllers already call central helpers (`response_success`, `response_error`, `response_created`, `response_server_error`, `response_unauthorized`, `response_validation_error`) in most flows (e.g. `conversation_controller.php:232,338`, `message_controller.php:298,680,745`) — so centralization already happened where equivalent.
2. **Notification controller** (`notification_controller.php`):
   - `notification_controller_response()` builds `{success, message, data, errors, status}` (the `status` key is notification-module convention) and `notification_controller_send()` sends it with `http_response_code` + `Content-Type` + `echo json_encode` + `exit`.
   - Semantics differ from `response_json`: `success` is pre-set by callers (not derived from status — e.g. the 405 "Method not allowed" responses pass `success=false` with status 405 — same result, but success cases with a non-2xx status would differ), `errors` is always present as an array (`[]` when absent — `response_json` would emit `null`), message defaults differ (`''` vs `null`). Centralizing would alter the response shape.
3. **CORS middleware** (`app/core/middleware/cors.php:46-49`) — `http_response_code(204); exit;` for OPTIONS — status-only response; no central equivalent without emitting a body.
4. **WebSocket server** (`websocket/server.php:17-20`) — `http_response_code(403); exit;` — CLI-guard context.
5. **Google OAuth callback redirect** (`auth_controller.php:739-740`) — `header('Location: ...')` + `header('Cache-Control: no-store, no-cache')` — a redirect flow; there is no central redirect helper in `response.php`.
6. **File download responses** (`routes/applications.php:282` — `Content-Length`; `app/shared/functions/security.php:313-315` — `Cache-Control`/`Expires`; file controllers return result arrays to `routes/files.php` `file_route_respond()`) — special download/streaming semantics that `response_json` cannot reproduce.

Per the task: "Do not force every output through a JSON helper. HTML pages, file downloads, streaming responses, WebSocket output, CLI output, and special endpoints may require separate handling." — no central function exists for status-only exits or redirects, and none was created.

---

## 5. Deleted functions

**None.** All 16 functions originally in `response.php` are retained.

(Note: the user's working tree already deleted `response_no_content()` from `response.php` — `app/core/http/response.php` shows as modified in git — per the earlier audit. That deletion is not mine; the current file reflects it.)

---

## 6. Retained functions — rationale

Every function is retained because it is ACTIVE (used directly), INDIRECT (used internally by other retained functions), or deliberately specialized:

- All 10 `response_*` JSON helpers — used by 15+ modules/routes.
- The 4 cookie helpers (`response_set_cookie`, `response_delete_cookie`, `response_set_remember_cookie`, `response_clear_remember_cookie`) — used by CSRF, JWT, and auth code.
- `response_remember_cookie_settings()` — internal, required by the two public remember-me helpers.
- Messaging `conversation_controller_response/success/error` + `message_controller_response/success/error` + `notification_controller_response/send` — specialized response envelopes (see section 4.1/4.2); their canonical replacements would change API response formats, which is out of scope.
- The 4 status-only/redirect/special cases listed in section 4 — no central equivalent exists; out of scope.

---

## 7. Testing results

**PHP syntax validation:**
- `php -l app/core/http/response.php` — No syntax errors detected.
- `php -l app/modules/certificates/controllers/certificate_controller.php` — No syntax errors detected.
- `php -l app/modules/certificates/controllers/certificate_appeal_controller.php` — No syntax errors detected.

**Require-graph integrity:** `php tests/co_loaded_function_names.php` — `scanned 180 PHP files, 130 reachable from the entry points, 1857 distinct function names` / `NO CO-LOADED DUPLICATE FUNCTION NAMES` (PASS).

**Regression suites executed (live MySQL):**

| Suite | Result |
|---|---|
| `php tests/certificates_lifecycle_regression.php` | **EXIT=0 — ALL PASS** (certificate CRUD/request/confirm flows through `certificate_controller_success/error`) |
| `php tests/certificates_eligibility_timing_regression.php` | **EXIT=0 — ALL PASS** (after `php tests/certificates_test_data_seeder.php`) |
| `php tests/certificates_eligibility_specialization_regression.php` | **EXIT=0 — ALL PASS** (after `php tests/certificates_test_data_seeder.php`) |
| `php tests/applications_certificates_endpoint_regression.php` | **EXIT=0 — ALL PASS** |
| `php tests/messaging_phase1_regression.php` | **EXIT=0 — ALL PASS** |
| `php tests/messaging_conversations_list_regression.php` | **EXIT=0 — ALL PASS** |
| `php tests/messaging_pagination_regression.php` | **EXIT=0 — ALL PASS** |
| `php tests/messaging_websocket_regression.php` | **EXIT=0 — ALL PASS** |
| `php tests/messaging_edit_delete_regression.php` | **EXIT=0 — ALL PASS** |
| `php tests/messaging_conversation_meta_regression.php` | **EXIT=0 — ALL PASS** |
| `php tests/file_access_regression.php` | **EXIT=0 — ALL PASS** |

The two eligibility suites required the certificate dataset seeder to be run first (their headers instruct `php tests/certificates_test_data_seeder.php` — the "after the dataset seeder" setup). Without it, the timing/specialization fixtures don't exist yet and both fail with data-dependent checks. Seeder converges the dataset (`php tests/certificates_test_data_seeder.php` → `=== ALL PASS` summary, exit 0).

**Failures introduced by this task:** none — the certificate-suite failures observed before the seeder were fixture-setup issues, not regressions from the response changes.

---

## 8. Final summary

- **All 16 response functions were reviewed** (inventory in section A) and classified: all ACTIVE or INDIRECT.
- **Integration completed:** `certificate_controller_success/error` and `certificate_appeal_controller_success/error` now delegate directly to the centralized `response_json()` (dead `function_exists` guards and unreachable `http_response_code` + array-return fallbacks removed).
- **Duplicate response implementations consolidated where behavior is equivalent** — the certificate controllers were the only duplicated/dead-fallback implementations; messaging/notification specialized envelopes were retained by design (API format preservation).
- **Unused functions deleted:** none — every function is required.
- **API behavior preserved:** all response bodies identical to before the change (the central path was already the live path in the certificate controllers).
- **Files modified:**
  - `app/modules/certificates/controllers/certificate_controller.php`
  - `app/modules/certificates/controllers/certificate_appeal_controller.php`
- **Docs/MASAR.json:** no API behavior change — `docs/ERRORS.md` documents the canonical envelope, which is unchanged.
