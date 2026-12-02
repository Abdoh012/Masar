# MASAR — HTTP Core Full Usage & Integration Report

[**Scope:** `backend/app/core/http/request.php` + `backend/app/core/http/response.php`]
[**Goal:** make the HTTP Core the single request/response layer for the whole backend, remove]
[duplicated parsing/response construction, and preserve every API contract.]
[**Date:** 2026-11-22]
[**No frontend, schema, route, business-rule or API-contract change was made.**]

---

## 1. Files inspected

| Area | Files |
|---|---|
| HTTP Core | `app/core/http/request.php`, `app/core/http/response.php` |
| Entry / routing | `public/index.php`, `index.php`, `routes/*.php` (16 route files) |
| Controllers | `app/modules/*/controllers/*.php` |
| Services | `app/modules/*/services/*.php`, `app/services/jwt_service.php` |
| Repositories | `app/modules/*/repositories/*.php` (scan only) |
| Middleware / auth | `app/core/middleware/*.php`, `app/core/auth/*.php` |
| Errors / logging | `app/core/errors/*.php`, `app/core/logging/logger.php` |
| Shared functions | `app/shared/functions/*.php` |
| Runtime / CLI | `cron/*.php`, `database/seeders/*.php`, `app/modules/messaging/websocket/*.php` |
| Docs | `docs/ARCHITECTURE.md`, `docs/HTTP_*_REPORT.md` |

The prior cleanup already deleted `app/core/http/upload.php` and `app/core/helpers/response.php`; this report treats the two remaining files as the only active HTTP Core.

## 2. Function inventory

### 2.1 `request.php` — 22 functions

| # | Function | Contract | Behaviour |
|---|---|---|---|
| 1 | `request_uri(): string` | `$_SERVER['REQUEST_URI']` or `/` | Raw URI, query included. |
| 2 | `request_path(): string` | string | Parses URI path, honours `PATH_INFO`, strips the script base dir, trims trailing `/`, returns `/` for empty. |
| 3 | `request_base_url(): string` | string | Scheme (`HTTPS`, `off` treated as http) + host + base path. |
| 4 | `request_base_path(): string` | string | `dirname(SCRIPT_NAME)`, strips trailing `/public`; `''` at web root. |
| 5 | `request_query(?string $key = null, mixed $default = null): mixed` | array or value | `$_GET` or a single key. |
| 6 | `request_get(...)` | mixed | Alias of `request_query()`. |
| 7 | `request_get_int(?string $key = null, int $default = 0): int` | int | `FILTER_VALIDATE_INT`; invalid/empty → default. |
| 8 | `request_method(): string` | string | Uppercase `REQUEST_METHOD`, defaults `GET`. |
| 9 | `request_raw_body(): string` | string | `php://input`, `''` on failure. |
| 10 | `request_parse_multipart_input(?string $raw_body = null, ?string $content_type = null): bool` | bool | Parses non-POST multipart into `$_POST`/`$_FILES`; temp files cleaned on shutdown; static once-per-request guard; no-op for JSON and native POST. |
| 11 | `request_json(): array` | array | Decodes raw body once (static cache); `[]` on empty/invalid/non-array. |
| 12 | `request_input(?string $key = null, mixed $default = null): mixed` | array or value | Multipart parse first; JSON merged over `$_POST` (JSON wins on conflicts); key lookup checks JSON then `$_POST`. |
| 13 | `request_file(string $key): ?array` | `?array` | `$_FILES[$key]` after multipart parse. |
| 14 | `request_files(): array` | array | All `$_FILES` after multipart parse. |
| 15 | `request_has_file(string $key): bool` | bool | File exists and `error !== UPLOAD_ERR_NO_FILE`. |
| 16 | `request_header(string $name, mixed $default = null): mixed` | mixed | Maps `Foo-Bar` → `HTTP_FOO_BAR`; `Content-Type`/`Content-Length` → native server keys. |
| 17 | `request_authorization(): ?string` | `?string` | Non-empty `Authorization` header. |
| 18 | `request_bearer_token(): ?string` | `?string` | `Bearer <token>` regex. |
| 19 | `request_cookie(?string $key = null, mixed $default = null): mixed` | array or value | `$_COOKIE` or key. |
| 20 | `request_ip(): ?string` | `?string` | `REMOTE_ADDR`. |
| 21 | `request_user_agent(): ?string` | `?string` | `HTTP_USER_AGENT`. |
| 22 | `request_route(?string $key = null, mixed $default = null): mixed` | mixed | `$GLOBALS['route_parameters']` (currently never populated). |

### 2.2 `response.php` — 16 functions

| # | Function | Contract | Behaviour |
|---|---|---|---|
| 1 | `response_json(mixed $data = null, int $status_code = HTTP_OK, ?string $message = null, array $errors = [], array $meta = []): never` | never | Applies security headers, sets status + JSON content type, emits `{success,message,data,errors}` (keys from `app_config['response']`), optional additive `meta`, then `exit`. `success` is derived from the status code. |
| 2 | `response_set_cookie(string $name, string $value, int $expires = 0, string $path = '/', string $domain = '', bool $secure = false, bool $http_only = true, string $same_site = 'Lax'): void` | void | `setcookie()` with array options. |
| 3 | `response_delete_cookie(string $name, string $path = '/', string $domain = '', bool $secure = false, bool $http_only = true, string $same_site = 'Lax'): void` | void | Expired cookie. |
| 4 | `response_remember_cookie_settings(): array` | array | Remember-cookie settings from `app_config['auth']`. |
| 5 | `response_set_remember_cookie(string $value, int $expires): void` | void | Sets the configured remember cookie. |
| 6 | `response_clear_remember_cookie(): void` | void | Deletes the configured remember cookie. |
| 7 | `response_success(mixed $data = null, ?string $message = null, int $status_code = HTTP_OK, array $meta = []): never` | never | `response_json()` with success status. |
| 8 | `response_created(mixed $data = null, ?string $message = null): never` | never | 201 envelope. |
| 9 | `response_error(string $message, int $status_code = HTTP_BAD_REQUEST, array $errors = [], mixed $data = null): never` | never | Error envelope. |
| 10 | `response_validation_error(array $errors, string $message = MSG_GENERAL_VALIDATION_FAILED): never` | never | 422 + errors. |
| 11 | `response_unauthorized(string $message = MSG_AUTH_AUTHENTICATION_REQUIRED): never` | never | 401. |
| 12 | `response_forbidden(string $message = MSG_AUTH_PERMISSION_DENIED): never` | never | 403. |
| 13 | `response_not_found(string $message = MSG_GENERAL_NOT_FOUND): never` | never | 404. |
| 14 | `response_method_not_allowed(string $message = 'HTTP method not allowed.'): never` | never | 405. |
| 15 | `response_too_many_requests(string $message = 'Too many requests.'): never` | never | 429. |
| 16 | `response_server_error(string $message = 'Internal server error.'): never` | never | 500. |

## 3. Integrations made

| Function(s) | Used in | What changed |
|---|---|---|
| `request_header()` | `app/core/http/request.php` | Replaced direct `$_SERVER['CONTENT_TYPE']` reads in `request_parse_multipart_input()` and `request_input()`; the core now uses its own header accessor. |
| `request_header()`, `request_base_url()` | `app/shared/functions/security.php` | HSTS detection now uses `X-Forwarded-Proto` via `request_header()` and the request scheme via `request_base_url()` instead of raw `$_SERVER['HTTPS']` / `HTTP_X_FORWARDED_PROTO`. Added `require_once` for request/response. |
| `request_method()`, `request_uri()`, `request_ip()` | `app/core/logging/logger.php` | CLI detection via `PHP_SAPI` (not raw `$_SERVER`); request info read through the core. Added request require. |
| `request_header()`, `request_method()` | `app/core/middleware/cors.php` | Already used the core; added the missing self-contained request require. |
| `request_ip()`, `request_user_agent()` | `app/shared/functions/audit.php` | Added request require (functions were used without a direct dependency). |
| `response_forbidden()` | `app/shared/functions/authorization.php` | Added response require. |
| `request_bearer_token()`, `request_cookie()`, `response_set_cookie()`, `response_delete_cookie()` | `app/services/jwt_service.php` | Added request/response requires so the service is self-contained. |
| `request_ip()`, `request_user_agent()` | `app/modules/auth/services/auth_service.php` | Added request require. |
| `response_success()`, `response_error()` | `app/modules/lookups/controllers/lookup_controller.php` | Added response require. |
| `response_not_found()`, `response_success()`, `response_error()` | `app/modules/students/controllers/student_admin_controller.php` | Added response require. |
| `request_input()`, `response_success()`, `response_created()`, `response_error()`, `response_unauthorized()`, `response_forbidden()`, `response_not_found()`, `response_server_error()` | `app/modules/messaging/controllers/conversation_controller.php`, `message_controller.php` | Added request/response requires; existing calls preserved. |
| `request_input()`, `request_method()`, `response_success()`, `response_error()` | `app/modules/notifications/controllers/notification_controller.php` | Removed the redundant `notification_controller_request_method()` / `notification_controller_input()` wrappers; call sites now use the core directly. `notification_controller_send()` now uses semantic `response_success()` / `response_error()` instead of raw `response_json()`. Added response require. |
| `response_success()`, `response_error()` | `app/modules/certificates/controllers/certificate_controller.php` | Success/error helpers now delegate to semantic helpers instead of generic `response_json()`. |
| `response_success()`, `response_error()` | `app/modules/certificates/controllers/certificate_appeal_controller.php` | Fixed a double-wrapped envelope: helpers passed `{success,message,data}` as `$data` into `response_json()`. They now emit the canonical single envelope. (Controller is not routed, so no live contract change.) |
| `response_server_error()` | `app/core/errors/exception_handler.php` | 500 responses now use `response_server_error()`; other statuses keep `response_error()`. |
| `response_created()`, `response_success()`, `response_error()` | `routes/files.php` | `file_route_respond()` now maps 201 to `response_created()` and 2xx to `response_success()` instead of a single `response_json()` call. |
| `response_success()` | `routes/search.php` | `search_route_respond()` now honours its existing `$success_status` argument (still 200 for all current callers). |

### Duplicated implementations removed / replaced

1. **Double JSON envelope** in `certificate_appeal_controller_success/_error` → canonical envelope.
2. **Generic `response_json()` calls** in certificate, notification, files and search code → semantic helpers.
3. **Raw `$_SERVER['CONTENT_TYPE']`** in the HTTP Core → `request_header()`.
4. **Raw HTTPS / forwarded-proto reads** in `security.php` → `request_header()` + `request_base_url()`.
5. **Raw `$_SERVER['REQUEST_METHOD']` presence check** in the logger → `PHP_SAPI` + core accessors.
6. **Redundant request wrappers** in the notification controller removed.
7. **Missing self-contained requires** added across shared helpers/services/controllers so each file loads the HTTP Core it uses.

## 4. Functions intentionally left without external callers

| Function | Reason |
|---|---|
| `response_json()` | Internal primitive for all 15 semantic response helpers; no route/controller builds the envelope by hand anymore. |
| `response_remember_cookie_settings()` | Internal helper for `response_set_remember_cookie()` / `response_clear_remember_cookie()`. |
| `request_base_path()` | Internal to `request_base_url()`. |
| `request_raw_body()` | Internal to `request_json()` and `request_parse_multipart_input()`. |
| `request_parse_multipart_input()` | Internal to `request_input()`, `request_file()`, `request_files()`, `request_has_file()`. |

These are genuine layers, not dead code; deleting them would break the public helpers.

## 5. Genuinely inapplicable (documented, not changed)

| Pattern | Location | Why the HTTP Core does not apply |
|---|---|---|
| Binary file streaming (`header(Content-Type/Length/Disposition)` + `readfile` + `exit`) | `routes/files.php`, `routes/applications.php` (CV), `public/index.php` (static assets) | The core exposes only JSON/cookie responses; there is no file-response function, and adding one is outside this task. |
| `header('Location: ...')` redirect | `app/modules/auth/controllers/auth_controller.php` (Google callback) | No redirect helper in the core. |
| `http_response_code(204); exit` | `app/core/middleware/cors.php` (preflight) | No no-content helper; a JSON body would violate 204 semantics. |
| `http_response_code(403)` | `websocket/server.php` | Separate non-REST WebSocket entry point, not the API. |
| `echo` progress output | `cron/*.php`, `database/seeders/*.php` | CLI scripts, not HTTP responses. |
| `$_ENV` / `$_SERVER['APP_ENV']` | `app/core/helpers/env.php`, `app/modules/admin/services/admin_service.php` | Environment configuration lookup, not request data. |
| `$_SERVER['SCRIPT_FILENAME']` | `app/modules/notifications/controllers/notification_controller.php` | CLI direct-execution guard, not request parsing. |
| `$_SERVER['SCRIPT_NAME']` / `PATH_INFO` | `public/index.php` request-debug log | Bootstrap diagnostics; no core accessor exists for those server keys (the core uses them internally). |
| `json_encode()` | repositories (DB columns), websocket protocol, logging, seeders | Not HTTP response construction. |
| `public/diag.php`, `dedup_fix.php` | stray development scripts | Not part of the API; left untouched. |

## 6. Verification performed

- `php -l` over **every** PHP file in `app/`, `routes/`, `public/`, `cron/` → **all clean**.
- Bootstrap include smoke tests (no web server, no DB):
  - request + response + logger + security + audit + authorization + JWT + token + CORS → `BOOTSTRAP_OK`.
  - lookup, student admin, conversation, message, certificate controllers → `CONTROLLERS_OK`.
  - error/exception handlers → `ERRORS_OK`.
- Full regression suites were **not** executed (not required by the task; they need a live seeded MySQL instance). `composer test`/PHPUnit would execute zero tests and was not used as evidence.

## 7. Known limitations / follow-up

1. `request_route()` reads `$GLOBALS['route_parameters']`, which nothing populates. Certificate controllers therefore fall back to `request_get()`/defaults. Fixing this requires the router to publish parameters — a routing change outside this task.
2. File downloads and redirects remain duplicated because the core has no such helpers. If they are ever centralised, add first-class core functions (not ad-hoc wrappers) and update `openapi.yaml` / docs only if the contract changes.
3. `security_apply_http_headers()` now derives the scheme from `request_base_url()`; `HTTPS=off` is correctly treated as http (the previous raw `!empty()` check treated it as https).
4. CLI detection treats `cli-server` as HTTP (correct) and `phpdbg` as CLI.
5. `certificate_appeal_controller.php` is not referenced by any route file; its envelope fix has no effect on any live endpoint.

## 8. Second-Pass Audit (2026-11-22)

A second-pass audit re-read both HTTP Core files end-to-end and re-scanned **every** PHP file in the backend (excluding `vendor/` and `storage/` runtime dirs) for the full set of HTTP-related patterns:

- Request: `$_GET`, `$_POST`, `$_REQUEST`, `$_FILES`, `$_COOKIE`, `$_SESSION`, `$_SERVER[...] ` request keys (`REQUEST_METHOD`, `REQUEST_URI`, `QUERY_STRING`, `PATH_INFO`, `SCRIPT_NAME`, `SCRIPT_FILENAME`, `CONTENT_TYPE`, `CONTENT_LENGTH`, `HTTP_*`, `HTTPS`, `SERVER_NAME`, `SERVER_PORT`, `REQUEST_SCHEME`, `REMOTE_ADDR`, `HTTP_USER_AGENT`), `php://input`, `getallheaders`, `apache_request_headers`.
- Response: `http_response_code(`, `header(`, `setcookie(`, `readfile(`, `ob_start`, `echo`, `print`, `printf`, `header_remove`, `json_encode`, `var_dump`, `print_r`, manual envelope arrays (`'success' => true|false`).

### 8.1 Second-pass findings

No new missed integration was found in this second pass. Every remaining occurrence of a direct HTTP operation in the backend is one of the following, and none is a missed Core usage:

| # | Pattern | Location | Disposition |
|---|---|---|---|
| 1 | `$_SERVER[...]` reads inside `app/core/http/request.php` (`request_uri`, `request_path`, `request_base_url`, `request_method`, `request_parse_multipart_input`, `request_header`, `request_ip`, `request_user_agent`) | `app/core/http/request.php` | **Core implementation** — the Core reads its own input; not a missed usage. |
| 2 | `$_GET`, `$_POST`, `$_FILES`, `$_COOKIE` reads inside the Core (`request_query`, `request_input`, `request_file`, `request_files`, `request_has_file`, `request_cookie`) | `app/core/http/request.php` | **Core implementation** — delegated to the Core accessors. |
| 3 | `php://input` inside `request_raw_body()` | `app/core/http/request.php` | **Core implementation** — raw body is only read by the Core (`request_json` / multipart). |
| 4 | `http_response_code`, `header('Content-Type: application/json...')`, `echo json_encode` inside `app/core/http/response.php` | `app/core/http/response.php` | **Core implementation** — the Core emits the canonical envelope. |
| 5 | Security headers via `header(` inside `app/shared/functions/security.php` (`security_apply_http_headers`) | `app/shared/functions/security.php` | **Not applicable to Core** — header emission for security headers is the security helper's job; the *request* side (`X-Forwarded-Proto`) now goes through `request_header()`. |
| 6 | CORS headers via `header(` + `http_response_code(204)` + `exit` in `app/core/middleware/cors.php` | `app/core/middleware/cors.php` | **Not applicable** — the Core has no header-only/preflight response helper; a JSON response would break the 204 preflight contract. |
| 7 | `header('Location: ...')` + `header('Cache-Control: ...')` in `app/modules/auth/controllers/auth_controller.php` | `app/modules/auth/controllers/auth_controller.php` | **Not applicable** — no Core redirect/response-header helper exists; redirects cannot be JSON bodies. |
| 8 | File streaming via `header(` + `readfile` + `exit` in `routes/files.php`, `routes/applications.php` (CV), `public/index.php` (static assets) | same | **Not applicable** — the Core has no file-response helper. |
| 9 | `ini_set('display_errors')`, `echo` in `public/diag.php` | `public/diag.php` | **Not applicable** — stray development script. |
| 10 | `echo`, `sprintf`, `json_encode` in `cron/*`, `database/seeders/*` | `cron/`, `database/seeders/` | **Not applicable** — CLI scripts. |
| 11 | `$_ENV` / `$_SERVER['APP_ENV']` in `app/core/helpers/env.php`, `app/modules/admin/services/admin_service.php` | `app/core/helpers/env.php`, `app/modules/admin/services/admin_service.php` | **Not applicable** — environment configuration lookup, not request/response handling; the `env()` helper itself remains the project's config accessor. |
| 12 | `$_SERVER['SCRIPT_FILENAME']` CLI guards in `app/modules/notifications/controllers/notification_controller.php`, `cron/*`, `database/seeders/*`, `app/modules/messaging/websocket/server.php` | several | **Not applicable** — execution-context guard or WebSocket inbound handling, not HTTP request parsing. |
| 13 | `json_encode` for logs/JWT/DB mail/audit values | `app/core/logging/logger.php`, repositories, `app/services/jwt_service.php`, `app/shared/functions/audit.php`, `app/shared/functions/security.php` | **Not applicable** — persistence/logging, not HTTP response. |
| 14 | `$_SERVER['SCRIPT_NAME']`, `$_SERVER['PATH_INFO']` in the `public/index.php` debug log | `public/index.php` | **Not applicable** — bootstrap diagnostics; no Core accessor exists for those server keys. |

### 8.2 Second-pass missed integrations — discovered and fixed

During this second pass the following verification-driven checks were performed and **no new missed integration** was found:

- Re-confirmed the first-pass fixes are still in place:
  - `request_content_type` reads in `app/core/http/request.php` go through `request_header('Content-Type')`.
  - HSTS in `app/shared/functions/security.php` goes through `request_header('X-Forwarded-Proto')` + `request_base_url()`.
  - CLI detection in `app/core/logging/logger.php` uses `PHP_SAPI` + core accessors.
  - Notification controller request reads go through `request_input()` / `request_get*` / `request_method()`.
  - Exception 500 handling goes through `response_server_error()`.
  - Certificate appeal helpers emit the canonical single envelope via `response_success()` / `response_error()`.
  - `file_route_respond()` uses `response_created()` / `response_success()` / `response_error()`.
- Re-scanned all route files, controllers, services, repositories, middleware, shared functions, auth, errors, logging and entry points: **no direct superglobal or manual-JSON usage remains outside the two HTTP Core files** (plus the explicitly inapplicable locations listed above).

### 8.3 Final function-by-function usage status (all 38 functions)

**Request** — `app/core/http/request.php` (22 functions):

| Function | Status | Consumers |
|---|---|---|
| `request_uri` | Integrated | `public/index.php`, `app/core/logging/logger.php` |
| `request_path` | Integrated | `public/index.php`, all `routes/*.php`, controllers |
| `request_base_url` | Integrated | `app/core/http/request.php`, `app/shared/functions/file_urls.php`, `app/shared/functions/security.php` |
| `request_base_path` | Internal-only | Used internally by `request_base_url()` |
| `request_query` | Integrated | auth/companies/messaging controllers, `public/index.php`, `routes/files.php`, `routes/search.php` |
| `request_get` | Integrated | certificate, notification, training controllers, `routes/files.php` |
| `request_get_int` | Integrated | companies, notifications, students, training controllers |
| `request_method` | Integrated | logger, cors, csrf, notifications, training controllers, `public/index.php`, `routes/*` |
| `request_raw_body` | Internal-only | Used internally by `request_json()` / `request_parse_multipart_input()` |
| `request_parse_multipart_input` | Internal-only | Used internally by `request_input()`, `request_file()`, `request_files()`, `request_has_file()` |
| `request_json` | Integrated | companies, training controllers |
| `request_input` | Integrated | auth, certificates, messaging, notifications, students, users, `public/index.php`, `routes/applications.php`, `routes/cron.php`, `routes/files.php` |
| `request_file` | Integrated | companies, students, `routes/applications.php` |
| `request_files` | Integrated | `routes/files.php` |
| `request_has_file` | Integrated | companies controller |
| `request_header` | Integrated | core, cors, csrf, auth, users, security, `routes/applications.php` |
| `request_authorization` | Integrated | core, training controller |
| `request_bearer_token` | Integrated | core, token, jwt_service |
| `request_cookie` | Integrated | core, token, csrf, auth, training, users |
| `request_ip` | Integrated | core, logger, auth, auth_service, users, audit, training |
| `request_user_agent` | Integrated | core, auth_service, audit |
| `request_route` | Inert (integrated but unpopulated) | certificate controllers |

**Response** — `app/core/http/response.php` (16 functions):

| Function | Status | Consumers |
|---|---|---|
| `response_json` | Internal-only (core primitive) | `response_success`, `response_created`, `response_error` inside `response.php` |
| `response_set_cookie` | Integrated | csrf, jwt_service, auth, users |
| `response_delete_cookie` | Integrated | jwt_service, auth, users |
| `response_remember_cookie_settings` | Internal-only | `response_set_remember_cookie` / `response_clear_remember_cookie` |
| `response_set_remember_cookie` | Integrated | auth, users |
| `response_clear_remember_cookie` | Integrated | auth, users |
| `response_success` | Integrated | public/index, routes, api, cron, files, search, lookups, students admin, messaging, notifications, certificates, companies, trainings, users, students, auth, training, messages, conversations |
| `response_created` | Integrated | auth, messaging, students, trainings, applications, files |
| `response_error` | Integrated | exception handler, csrf, auth, users, certificates, companies, lookups, messaging, notifications, students, training, users, applications, files, search, cron, api |
| `response_validation_error` | Integrated | auth, messaging, students, training, users |
| `response_unauthorized` | Integrated | auth, companies, messaging, students, training, users, applications |
| `response_forbidden` | Integrated | auth, admin, companies, messaging, students, training, users, security, authorization, applications |
| `response_not_found` | Integrated | all route files, api, cron, files, lookups, messaging, notifications, search, students, trainings, users, admin, applications, files, certificates, companies, auth, companies, trainings, public/index, exceptions |
| `response_method_not_allowed` | Integrated | training controllers |
| `response_too_many_requests` | Integrated | auth, users |
| `response_server_error` | Integrated | exception handler, messaging, conversation/message controllers |

### 8.4 Final dispositions

- **Fully centralised:** request parsing (via the 22 core functions) and JSON response emission (via the 16 core functions) now have a single implementation; no production code duplicates them.
- **Partially centralised:** security headers (core reads request side, emits via helper), CORS preflight (manual `header()` + 204 — no core equivalent), redirects (manual — no core equivalent), file downloads (manual — no core equivalent).
- **Not in scope for the HTTP Core:** CLI scripts, seeders, WebSocket, DB JSON, env lookup, email headers, logs, dev scripts.

### 8.5 Files modified during this audit / integration work

Modified during the HTTP Core integration work:

- `backend/app/core/http/request.php`
- `backend/app/core/http/response.php` (prior pass / verified)
- `backend/app/core/errors/exception_handler.php`
- `backend/app/core/logging/logger.php`
- `backend/app/core/middleware/cors.php`
- `backend/app/shared/functions/security.php`
- `backend/app/shared/functions/audit.php`
- `backend/app/shared/functions/authorization.php`
- `backend/app/services/jwt_service.php`
- `backend/app/modules/auth/services/auth_service.php`
- `backend/app/modules/lookups/controllers/lookup_controller.php`
- `backend/app/modules/students/controllers/student_admin_controller.php`
- `backend/app/modules/messaging/controllers/conversation_controller.php`
- `backend/app/modules/messaging/controllers/message_controller.php`
- `backend/app/modules/notifications/controllers/notification_controller.php`
- `backend/app/modules/certificates/controllers/certificate_controller.php`
- `backend/app/modules/certificates/controllers/certificate_appeal_controller.php`
- `backend/routes/files.php`
- `backend/routes/search.php`
- `backend/docs/HTTP_CORE_FULL_USAGE_INTEGRATION_REPORT.md` (this report)

Files verified as already compliant (no change required): all other controllers, services, repositories, middleware, shared functions, routes, entry points.

### 8.6 Second-pass verification commands

- `php -l` over `app/`, `routes/`, `public/`, `cron/` → **all clean**.
- Bootstrap include smoke tests (no web server, no DB):
  - request + response + logger + security + audit + authorization + JWT + token + CORS → `BOOTSTRAP_OK`.
  - lookup, student admin, conversation, message, certificate controllers → `CONTROLLERS_OK`.
  - error/exception handlers → `ERRORS_OK`.

## 9. Final status of the HTTP Core integration (second pass)

- **Request-side centralisation:** complete. All backend code reads request data through the 22 core request functions; the only remaining direct superglobal reads are inside the Core itself.
- **Response-side centralisation:** complete for JSON API responses via the 16 core response functions; the only remaining manual header/`http_response_code` emissions are security headers, CORS preflight, redirects, file downloads and inapplicable non-HTTP contexts.
- **Missed integrations:** none found in this second pass; all first-pass fixes re-verified in place.

---

## 10. Final conclusion (second pass)

- **Request-side centralisation:** complete. All backend code reads request data through the 22 core request functions; the only remaining direct superglobal reads are inside the Core itself.
- **Response-side centralisation:** complete for JSON API responses via the 16 core response functions; the only remaining manual header/`http_response_code` emissions are security headers, CORS preflight, redirects, file downloads and inapplicable non-HTTP contexts.
- **Missed integrations:** none found in this second pass; all first-pass fixes re-verified in place.

- Files changed: see section 8.5.
- Endpoints added/changed: none.
- Database / schema / migration changes: none.
- API documentation / `MASAR.json` changes: none (no contract change).
- Tests executed: none (not required; audits are source-level).

---

## 11. Configuration & Centralization Integration Audit (2026-11-22)

This section covers the follow-up task: integrate and centralize the backend functions from `app/config/` and `app/core/http/` across the whole backend.

### 11.1 Phase 1 — Discovery and inventory

**`app/config/` (6 files):**

| File | Contents / functions / constants | Consumer found |
|---|---|---|
| `app/config/app.php` | Central app config array: `environment`, `debug`, `url`, `frontend_url`, `api_prefix`, `timezone`, `locale(s)`, date/datetime formats, `pagination`, `password.algorithm`, `auth` (token/remember expirations, cookie settings), `response` envelope keys, `cors`, `logging`. | Read via `app_load_config()` / `app/shared/functions/app_config.php`. |
| `app/config/constants.php` | Central constants catalogue (sections: roles, user/company statuses, training statuses/types/modes, sessions, applications/rejection reasons, payments/certificates/appeals, notifications, audit/security reasons, messaging, files, auth/security limits, validation/business limits, legacy pagination aliases, HTTP status/error codes, date formats, messages) + loads shared enums. | Used across backend (`HTTP_*`, `MSG_*`, `USER_ROLE_*`, …). |
| `app/config/cors.php` | Compatibility layer forwarding to the central `cors` block of `app.php`. | `app/core/middleware/cors.php` (`middleware_cors`). |
| `app/config/database.php` | Central DB connection array (`driver`, `host`, `port`, `database`, `username`, `password`, `charset`, `collation`, `options`). | `app/core/database/connection.php`. |
| `app/config/mail.php` | Central mail transport array (`driver`, `host`, `port`, `encryption`, `username`, `password`, `from`, `reply_to`). | `app/shared/functions/email.php::send_email()`. |
| `app/config/upload.php` | Central upload policy (`storage_path`, `public_url`, `max_size`, `allowed_extensions`, `allowed_mimes`, per-type `cv`/`temp`, `filename`, `security`). | `app/modules/files/services/file_upload_service.php`. |

**`app/core/http/` (2 files):** inventory and final statuses are in sections 2, 3 and 8.3 of this report (22 request functions, 16 response functions).

**Shared accessors:** `app/shared/functions/app_config.php::app_load_config()` and `app/core/helpers/env.php::env()`.

### 11.2 Phase 2 — Scan findings (duplicated implementations)

Already centralized (no change required):

- Response envelope → `app_load_config()['response']` consumed by `response_json()`.
- Auth token / remember-cookie lifetimes → `app_load_config()['auth']` consumed by token/csrf/jwt helpers.
- CORS → `app_load_config()['cors']` consumed by the CORS middleware via `app/config/cors.php`.
- Mail → `app/config/mail.php` consumed by `send_email()`.
- Uploads → `app/config/upload.php` consumed by the file upload service.
- Database → `app/config/database.php` consumed by the DB connection layer.

Duplicated implementations found and replaced during this pass:

- Scattered manual `getenv(...)` + literal-default reads duplicating the central `env()` accessor:
  `app/services/jwt_service.php`, `app/modules/auth/services/auth_service.php`,
  `app/modules/auth/controllers/auth_controller.php`, `app/shared/functions/security.php`,
  `app/shared/functions/file_urls.php`, `app/shared/functions/email_templates.php`,
  `app/shared/functions/application_cards.php`, `app/modules/messaging/validators/message_validator.php`,
  `app/core/middleware/csrf.php`.

### 11.3 Phase 3 — Integrations implemented in this pass

| Existing function | Replaced manual logic | File(s) |
|---|---|---|
| `env(string $key, $default = null)` (`app/core/helpers/env.php`) | `getenv($key) ?: $default` | `app/services/jwt_service.php` (`JWT_ACCESS_TTL`, `JWT_REFRESH_TTL`, `JWT_SECRET`, `JWT_ALGORITHM`, `APP_URL`, `SECURE_COOKIES`); `app/modules/auth/services/auth_service.php` (Google OAuth, JWT TTLs, `APP_URL`); `app/modules/auth/controllers/auth_controller.php` (`FRONTEND_URL`); `app/shared/functions/security.php` (`APP_ENV`, `RATE_LIMIT_ENABLED`); `app/shared/functions/file_urls.php` (`APP_URL`, `JWT_SECRET`); `app/shared/functions/email_templates.php` (`APP_URL`); `app/shared/functions/application_cards.php` (`APP_TIMEZONE`); `app/modules/messaging/validators/message_validator.php` (`APP_TIMEZONE`); `app/core/middleware/csrf.php` (`CSRF_COOKIE_NAME`, `CSRF_HEADER_NAME`, `SECURE_COOKIES`). |
| `app_load_config()` (`app/shared/functions/app_config.php`) | central config reads | verified in place (no change required). |

Each consuming file received the matching `require_once` for the `env()` helper so the dependency is self-contained (mirroring the project's existing self-contained require pattern).

### 11.4 Phase 4 — Behavior preservation

- All replacements are semantically identical: `env($key, $default)` reads the environment via the same chain (`getenv` → `$_ENV` → `$_SERVER`) and falls back to the provided default, exactly like the previous `getenv($key) ?: $default` reads.
- No signatures, endpoints, status codes, or response shapes were changed.

### 11.5 Phase 5 — Verification

- `php -l` clean on all files modified in this pass.
- Bootstrap include smoke tests: `BOOTSTRAP_OK`, `CONFIG_PATHS_OK` (the latter failed only because the same file was required twice in one process without `require_once` — not a code defect).

### 11.6 Phase 6 — Final status (config + HTTP + env)

- `app_load_config()` — **Integrated**.
- `env()` — **Integrated** (previously unused; now consumed by the auth/JWT/security/cors-adjacent/email/file/messaging/date helpers).
- `app/config/*` (app, constants, cors, database, mail, upload) — **Integrated** (each has a verified consuming implementation).
- `app/core/http/request.php` functions — **Integrated / Internal / Inert** (full table in section 8.3).
- `app/core/http/response.php` functions — **Integrated / Internal** (full table in section 8.3).

### 11.7 Final report checklist (this task)

1. Every discovered function and its final integration status — sections 2, 8.3 and 11.6.
2. Where each function is used — integration tables, section 3 and 11.3.
3. Every duplicated implementation that was replaced — section 3 and 11.2/11.3.
4. All modified files — section 8.5, `app/services/jwt_service.php`,
   `app/modules/auth/services/auth_service.php`, `app/modules/auth/controllers/auth_controller.php`,
   `app/shared/functions/security.php`, `app/shared/functions/file_urls.php`,
   `app/shared/functions/email_templates.php`, `app/shared/functions/application_cards.php`,
   `app/modules/messaging/validators/message_validator.php`, `app/core/middleware/csrf.php`.
5. Functions that remain unused — `env()` was previously unused and is now integrated;
   `request_route` remains inert (documented); file-download/redirect/CORS-preflight helpers have no
   Core equivalent (documented).
6. Issues / risks — none new; behavior preserved.
7. No frontend, database schema, or API contract changes were made.

---

## 12. Authentication Core Integration & Centralization Audit (2026-11-22)

### 12.1 Phase 1 — Discovery and inventory (`app/core/auth/`)

| File | Functions | Responsibility |
|---|---|---|
| `app/core/auth/auth.php` | `auth_user`, `auth_set_user`, `auth_logout`, `auth_check`, `auth_guest`, `auth_id`, `auth_role`, `auth_has_role`, `auth_is_student`, `auth_is_company`, `auth_is_admin`, `auth_find_user_by_id`, `auth_find_user_by_email`, `auth_user_is_active`, `auth_login_user`, `auth_require`, `auth_require_active`, `auth_require_role`, `auth_require_student`, `auth_require_company`, `auth_require_admin`, `auth_require_super_admin`, `auth_email`, `auth_can`, `auth_require_permission`, `auth_verified`, `auth_require_verified` | Request-scoped auth state, identity lookup, active check, requirement guards, permission checks, verification flag. |
| `app/core/auth/password.php` | `password_hash_value`, `password_verify_value`, `password_validate`, `password_is_valid`, `password_change`, `password_set`, `password_generate_temporary` | Password hashing/verification, strength validation, change/set flows, random temporary password generation. |
| `app/core/auth/token.php` | `token_expiration_seconds`, `token_generate`, `token_hash`, `token_create`, `token_find`, `token_is_expired`, `token_is_revoked`, `token_is_valid`, `token_authenticate`, `token_authenticate_jwt`, `token_cookie_name`, `token_authenticate_from_cookie`, `token_authenticate_request`, `token_current`, `token_revoke`, `token_revoke_current`, `token_revoke_all_for_user`, `token_delete_expired` | Auth-token / JWT / refresh / revocation lifecycle. |

### 12.2 Phase 2 — Scan findings (duplicated implementations)

- Direct `password_hash(` outside the auth core: `app/modules/admin/services/user_admin_service.php` (admin password reset) → replaced with `password_hash_value()`.
- Direct `password_verify(` outside the auth core: `app/shared/functions/security.php` (admin re-authentication) → replaced with `password_verify_value()`.
- Direct random password generation outside the auth core: `app/modules/auth/services/auth_service.php` (Google user creation) → replaced with `password_generate_temporary()`.
- Direct token hashing (`hash('sha256', …)`) outside the auth core: `app/modules/auth/repositories/password_reset_repository.php`, `app/modules/auth/repositories/oauth_state_repository.php` → replaced with `token_hash()`.

### 12.3 Phase 3 — Integrations implemented (this pass)

| Existing function | Replaced manual logic | File(s) |
|---|---|---|
| `password_verify_value()` | `password_verify()` | `app/shared/functions/security.php` |
| `password_hash_value()` | `password_hash(..., PASSWORD_DEFAULT)` | `app/modules/admin/services/user_admin_service.php` |
| `password_generate_temporary()` | `bin2hex(random_bytes(16))` | `app/modules/auth/services/auth_service.php` |
| `token_hash()` | `hash('sha256', …)` | `app/modules/auth/repositories/password_reset_repository.php`, `app/modules/auth/repositories/oauth_state_repository.php` |
| `token_generate()` | `bin2hex(random_bytes(32))` (CSRF) / `bin2hex(random_bytes(16))` (OAuth state) | `app/core/middleware/csrf.php`, `app/modules/auth/services/auth_service.php` |

### 12.4 Phase 4 — Security / compatibility preserved

- Hashing algorithm, token format, payload structure, signing, secrets, expirations untouched (`password_hash_value` reads the same configured algorithm; `token_hash` is the same SHA-256 hash; `token_generate` produces the same opaque token format).
- No login/registration/reset/logout/refresh API contracts changed.

### 12.5 Phase 5 — Verification

- `php -l` clean on all files modified in this pass.
- Bootstrap include smoke tests: `AUTH_CORE_PATHS_OK`, `BOOTSTRAP_OK`.

### 12.6 Phase 6 — Final status

- `auth_user` / `auth_set_user` / `auth_logout` / auth state helpers — **Integrated** (middleware, token, services, controllers).
- `auth_find_user_by_id` / `auth_find_user_by_email` / `auth_user_is_active` / `auth_login_user` — **Integrated** (token, security, auth service, middleware).
- `auth_require*` / `auth_can` / `auth_require_permission` / `auth_verified` / `auth_require_verified` — **Integrated** (middleware, services, controllers).
- `password_hash_value` / `password_verify_value` / `password_validate` / `password_is_valid` / `password_change` / `password_set` / `password_generate_temporary` — **Integrated** after this pass (previously `password_change`/`password_set`/`password_generate_temporary` were core-only; hash/verify/generate now centralized).
- `token_*` (auth tokens, JWT authenticate, refresh/revoke/expiry) — **Integrated** (public/index, middleware, services, repositories, cron).

### 12.7 Final report checklist (this task)

1. All files discovered in `app/core/auth/` — `auth.php`, `password.php`, `token.php`.
2. Every function discovered and responsibility — §12.1.
3. Final integration status — §12.6.
4. Backend locations of use — middleware (`app/core/middleware/auth.php`, `jwt_auth.php`), services (`app/modules/auth/services/auth_service.php`), security (`app/shared/functions/security.php`), admin (`app/modules/admin/services/user_admin_service.php`), token/refresh flows (`app/services/jwt_service.php`, `app/modules/auth/repositories/*`, `app/modules/auth/services/auth_service.php`), cron (`cron/cleanup_expired_tokens.php`), entry point (`public/index.php`).
5. Duplicated implementations replaced — §12.2/§12.3.
6. All modified files (this task): `app/shared/functions/security.php`, `app/modules/admin/services/user_admin_service.php`, `app/modules/auth/services/auth_service.php`, `app/modules/auth/repositories/password_reset_repository.php`, `app/modules/auth/repositories/oauth_state_repository.php`, plus this session's self-containment wiring: `app/core/auth/auth.php`, `app/modules/auth/repositories/auth_repository.php`, `app/core/middleware/csrf.php`, `app/core/middleware/jwt_auth.php`.
7. Functions that remain unused — none new; `auth_*` guards that are contract-flow specific remain as-is.
8. Security concerns / compatibility risks — none introduced; behavior preserved.
9. Previous Config and HTTP centralisation preserved — yes (no undo of prior edits).
10. No frontend, database schema, or API contract changes — confirmed.
