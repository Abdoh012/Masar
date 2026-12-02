# Middleware Core — Full Usage & Integration Report

**Scope:** `backend/app/core/middleware/` — all eight files
**Goal:** make the entire MASAR backend reuse the existing Middleware functions instead of duplicated, manually implemented, or equivalent logic.
**Date:** 2026-11-23

**No frontend, database schema, migration, API contract, or business-logic changes were made.**
**No tests, cron jobs, or destructive database operations were run.**

---

## A. Middleware Inventory

Eight files, **19 functions** total.

### A.1 `admin.php` (2 functions)

| Function | Params / Returns | Side effects | Safe contexts |
|---|---|---|---|
| `middleware_admin(): array` | — / authenticated admin `$user` | Calls `middleware_auth()`; on role/permission failure calls `response_forbidden()` (emits JSON + exits). Requires `admin:read` permission. | HTTP only (controller/route). **Not** CLI/cron/WS. |
| `middleware_require_admin(): array` | — / same | Pure alias → `middleware_admin()`. | HTTP only. |

Dependencies: `middleware/auth.php`, `core/auth/auth.php`, `core/http/response.php`, `shared/functions/authorization.php`.

### A.2 `auth.php` (2 functions)

| Function | Params / Returns | Side effects | Safe contexts |
|---|---|---|---|
| `middleware_auth(): array` | — / authenticated `$user` | `token_authenticate_request()` (legacy remember-cookie **or** JWT); `response_unauthorized()` on failure; `response_forbidden()` if account inactive. | HTTP only. |
| `middleware_require_auth(): array` | — / same | Alias → `middleware_auth()`. | HTTP only. |

Dependencies: `core/auth/auth.php`, `core/auth/token.php`, `core/http/response.php`, `shared/functions/authorization.php`.

### A.3 `company.php` (2 functions)

| Function | Params / Returns | Side effects | Safe contexts |
|---|---|---|---|
| `middleware_company(): array` | — / authenticated company `$user` | `middleware_auth()` + `is_company_role()` + `company:read` permission; `response_forbidden()` on failure. | HTTP only. |
| `middleware_require_company(): array` | — / same | Alias. | HTTP only. |

### A.4 `cors.php` (2 functions)

| Function | Params / Returns | Side effects | Safe contexts |
|---|---|---|---|
| `middleware_cors(): void` | — / void | Sends `Access-Control-*` headers from `config/cors.php`; on `OPTIONS` sets **204** and `exit`s. Config cached in a `static`. | HTTP bootstrap only (headers + exit). Never CLI/WS. |
| `cors_handle(): void` | — / void | Alias → `middleware_cors()`. | HTTP bootstrap. |

Dependencies: `core/http/request.php`.

### A.5 `csrf.php` (6 functions)

| Function | Params / Returns | Side effects | Safe contexts |
|---|---|---|---|
| `csrf_cookie_name(): string` | — / cookie name (`env('CSRF_COOKIE_NAME','csrf_token')`) | none | Any (read-only). |
| `csrf_header_name(): string` | — / header name (`env('CSRF_HEADER_NAME','X-CSRF-Token')`) | none | Any. |
| `csrf_generate_token(): string` | — / token | Delegates to `token_generate()` (random). | Any. |
| `csrf_set_cookie(string $token): void` | token / void | `response_set_cookie()` (HttpOnly off, `SameSite=Lax`, 12 h, secure from `auth.cookie_secure` / `SECURE_COOKIES`). | HTTP only (sends `Set-Cookie`). |
| `csrf_validate_request(): bool` | — / bool | Reads cookie + header, trims, `hash_equals()`. No response, no exit. | HTTP request context. |
| `csrf_require(): void` | — / void | On failure `response_error('CSRF token validation failed.', 403, ['csrf_token' => …])` → exits. | HTTP only. |

Dependencies: `core/http/request.php`, `core/http/response.php`, `core/helpers/env.php`, `core/auth/token.php`.

### A.6 `jwt_auth.php` (2 functions)

| Function | Params / Returns | Side effects | Safe contexts |
|---|---|---|---|
| `middleware_jwt_auth(): array` | — / `$user` | Bearer-only: `jwt_current_bearer_token()` → `jwt_validate_access_token()` → `auth_find_user_by_id()` → active check → `auth_set_user()`. `response_unauthorized()` / `response_forbidden()` on failure. | HTTP only. |
| `middleware_require_jwt_auth(): array` | — / same | Alias. | HTTP only. |

### A.7 `security_headers.php` (1 function)

| Function | Params / Returns | Side effects | Safe contexts |
|---|---|---|---|
| `middleware_security_headers(): void` | — / void | Delegates to `security_apply_http_headers()` (nosniff, DENY, Referrer-Policy, Permissions-Policy, X-XSS-Protection, no-store cache, HSTS when HTTPS; guarded by `headers_sent()`). | HTTP bootstrap only. |

### A.8 `student.php` (2 functions)

| Function | Params / Returns | Side effects | Safe contexts |
|---|---|---|---|
| `middleware_student(): array` | — / authenticated student `$user` | `middleware_auth()` + `is_student_role()` + `student:read` permission; `response_forbidden()` on failure. | HTTP only. |
| `middleware_require_student(): array` | — / same | Alias. | HTTP only. |

---

## B. Function Integration Matrix

| Middleware File | Function | Classification | Existing Call Sites | New Call Sites | Notes |
|---|---|---|---|---|---|
| admin.php | `middleware_admin` | Already Integrated | `public/index.php:173`, `routes/admin.php:19` | — | Both retained: entry-point gate (CSRF + reauth context) and self-contained route-file guard. |
| admin.php | `middleware_require_admin` | Not Applicable | 0 | — | Alias of `middleware_admin`; no caller needs the alias form. |
| auth.php | `middleware_auth` | Already Integrated | 35 sites: `routes/applications.php` (266, 278, 329), `routes/auth.php` (47, 53), `routes/certificates.php` (12×), `routes/files.php` (54, 66, 97, 116, 128, 135), `routes/notifications.php` (6×), `routes/search.php` (66, 73), `routes/users.php` (4×) | — | Single authentication gate for all authenticated endpoints. |
| auth.php | `middleware_require_auth` | Not Applicable | 0 | — | Alias; unused. |
| company.php | `middleware_company` | Already Integrated | 8 sites: `routes/applications.php` (298, 336, 343, 350), `routes/companies.php` (16, 22, 28, 39) | — | Correct role-specific gate. |
| company.php | `middleware_require_company` | Not Applicable | 0 | — | Alias; unused. |
| cors.php | `middleware_cors` | Internal Function | Called by `cors_handle()` | — | The implementation; the entry point uses the alias. |
| cors.php | `cors_handle` | Initialization / Callback | `public/index.php:56` | — | Bootstrapped once per HTTP request; no other CORS header code exists in the backend. |
| csrf.php | `csrf_cookie_name` | Internal Function | Used by `csrf_set_cookie()`, `csrf_validate_request()` | — | Was called directly by `auth_controller` / `user_controller` before this task; those manual blocks were replaced, so it is now internal. |
| csrf.php | `csrf_header_name` | Internal Function | Used by `csrf_validate_request()` | — | Same as above. |
| csrf.php | `csrf_generate_token` | Already Integrated | 5 sites: `auth_controller.php` 171, 267, 337, 361, 704 | — | — |
| csrf.php | `csrf_set_cookie` | Already Integrated | 5 sites: `auth_controller.php` 172, 268, 337, 362, 705 | — | — |
| csrf.php | `csrf_validate_request` | **Newly Integrated** | `csrf_require()` (internal) | `auth_controller.php:227`, `user_controller.php:94`, `user_controller.php:309` | Replaced three hand-written cookie/header `hash_equals` blocks. |
| csrf.php | `csrf_require` | Already Integrated | `public/index.php:177` | — | Admin mutations gate. |
| jwt_auth.php | `middleware_jwt_auth` | Not Applicable | 0 | — | JWT-only gate; every authenticated route currently accepts the legacy remember-cookie as well, so switching any route to this would be an authentication behavior change. |
| jwt_auth.php | `middleware_require_jwt_auth` | Not Applicable | 0 | — | Alias; unused. |
| security_headers.php | `middleware_security_headers` | **Newly Integrated** | `routes/auth.php:17` | `public/index.php:55` | Entry point now applies headers through the Middleware Core instead of calling `security_apply_http_headers()` directly. |
| student.php | `middleware_student` | Already Integrated | 37 sites: `routes/applications.php` (207, 214, 222, 231, 240, 249, 310, 317), `routes/students.php` (26 routes), `routes/trainings.php` (41, 47, 53) | — | — |
| student.php | `middleware_require_student` | Not Applicable | 0 | — | Alias; unused. |

**Totals:** 19 functions = 7 Already Integrated + 2 Newly Integrated + 3 Internal + 1 Initialization/Callback + 6 Not Applicable.

---

## C. Actual Changes

### C.1 `public/index.php`

- **Original:** `security_apply_http_headers();` (direct call to the shared-function implementation) at bootstrap.
- **Reused:** `middleware_security_headers()`.
- **What was replaced:** the direct shared-function call; added `require_once …/app/core/middleware/security_headers.php` next to the existing `cors.php` require.
- **Why equivalent:** `middleware_security_headers()` is a one-line delegate to `security_apply_http_headers()`; same headers, same `headers_sent()` guard, same position in the bootstrap order (immediately before `cors_handle()`).

### C.2 `app/modules/users/controllers/user_controller.php` (2 sites)

- **Original (lines 91-107 and 309-325):**
  ```php
  if ((bool) filter_var(getenv('CSRF_ENABLED'), FILTER_VALIDATE_BOOLEAN)) {
      $csrf_header = request_header(csrf_header_name());
      $csrf_cookie = request_cookie(csrf_cookie_name());
      if (!is_string($csrf_header) || !is_string($csrf_cookie) || !hash_equals($csrf_cookie, $csrf_header)) { … }
  }
  ```
- **Reused:** `csrf_validate_request()`; added `require_once …/core/middleware/csrf.php` so the controller declares its own dependency.
- **What was replaced:** the hand-built cookie/header read + `is_string` + `hash_equals` comparison, twice (`user_update_me`, `user_delete_me`).
- **Why equivalent:** `csrf_validate_request()` performs exactly the same double-submit comparison (`hash_equals(cookie, header)`), additionally trimming whitespace and returning `false` when either value is absent — the same outcome the `is_string`/empty checks produced. The `CSRF_ENABLED` gate, the `security_log_event('user_update_csrf_failed' / 'user_delete_csrf_failed')` audit call, the 403 response body and the early `return` are all preserved.

### C.3 `app/modules/auth/controllers/auth_controller.php`

- **Original (lines 226-239, cookie-based refresh):**
  ```php
  if ($token_source === 'cookie') {
      $csrf_cookie = request_cookie(csrf_cookie_name());
      $csrf_header = request_header(csrf_header_name());
      if (!is_string($csrf_cookie) || trim($csrf_cookie) === '' || … || !hash_equals($csrf_cookie, $csrf_header)) {
          response_error(MSG_AUTH_CSRF_FAILED, 403, ['csrf_token' => ['Invalid or missing CSRF token.']]);
      }
  }
  ```
- **Reused:** `csrf_validate_request()`; added `require_once …/core/middleware/csrf.php`.
- **What was replaced:** the manual double-submit validation.
- **Why equivalent:** identical comparison on the same cookie/header pair with the same emptiness semantics; the `$token_source === 'cookie'` condition, the `MSG_AUTH_CSRF_FAILED` message, the 403 status and the `csrf_token` error payload are unchanged. The body-token refresh path (explicitly non-ambient) is still exempt.

### C.4 `routes/search.php`

- **Original:** `require_once …/app/core/middleware/student.php` while the file calls `middleware_auth()` (lines 66, 73) and never calls `middleware_student()`.
- **Reused:** `require_once …/app/core/middleware/auth.php`.
- **What was replaced:** the wrong (unused) middleware dependency with the one that owns the called functions.
- **Why equivalent:** both files are pure function libraries with no side effects; `middleware/student.php` itself requires `middleware/auth.php`, so every function previously available is still loaded, and `middleware_auth()`'s `token_authenticate_request()` dependency (`core/auth/token.php`) is now declared by the file that uses it instead of being satisfied only incidentally by the HTTP entry point.

---

## D. Integration Statistics

| Metric | Count |
|---|---|
| Middleware files inspected | 8 |
| Functions discovered | 19 |
| Already Integrated | 7 |
| Newly Integrated | 2 |
| Internal Functions | 3 |
| Initialization / Callback | 1 |
| Not Applicable | 6 |
| Needs Review | 0 |
| **Classification total** | **19 ✓** |
| Files modified | 4 |
| Duplicated implementations replaced | 4 (3 CSRF double-submit blocks + 1 direct security-header call) |
| Incorrect dependencies corrected | 1 (`routes/search.php`) |

---

## E. Remaining Manual Implementations (intentionally not replaced)

| Location | Implementation | Technical reason retained |
|---|---|---|
| `routes/applications.php:77-94` | `auth_user()` null → 401, `is_student_role()` → 403 for the multipart application branch | Custom domain messages (`'Authentication is required.'`, `'Only students can apply for training opportunities.'`) and **no** `student:read` permission gate. `middleware_student()` would change both the 401/403 bodies and add a permission requirement → behavior change. |
| `app/modules/training/controllers/application_controller.php` (12 sites: 92, 382, 564, 742, 913, 1085, 1288, 1469, 1625, 1785, 1932, 2110, 2258) | Inline student/company role checks | Each returns a resource-specific message (`'Only companies can accept applications.'`, …). Replacing with `middleware_company()`/`middleware_student()` would change response messages and add permission gates. |
| `app/modules/training/controllers/training_controller.php` (97, 155, 497, 642, 778) and `training_session_controller.php` (94, 511, 675, 828, 978, 1142) | Inline company/student role checks | Same reason: per-endpoint messages (`'Only companies can publish training opportunities.'`, …) and no permission gate. |
| `app/modules/students/controllers/student_controller.php:56-78` | `student_controller_auth_student()` — 401/403 + student row lookup | Documented in the file as the deliberate **second, defence-in-depth** check after `middleware_student()`; also resolves the student row (middleware does not). |
| `app/modules/companies/controllers/company_controller.php:175-181` | 401 + `'You do not have permission to access this company profile.'` | Resource-ownership/permission check on a specific company profile — an authorization decision the role middleware cannot make. |
| `app/modules/messaging/controllers/{conversation,message}_controller.php` (`*_controller_user_id()`) and `app/modules/notifications/controllers/notification_controller.php` (`*_controller_user_id()`) | Legacy user-id resolvers (`auth_id()` → `current_user_id()` → `$_SESSION` → `$GLOBALS`) | They resolve an id and return `null` instead of responding; `response_unauthorized()` in those controllers uses the default body. Route-level `middleware_auth()` would change the 401 payload and add an inactive-account 403. Retained; flagged below as cleanup. |
| `app/modules/training/controllers/training_controller.php:51-114` (`training_controller_student_context`) | Optional authentication: valid token → student context, missing/invalid → `null` (guest) unless `$reject_invalid_token` | Public training-details endpoints intentionally degrade to guest. `middleware_auth()` always 401s → behavior change. |
| `app/modules/auth/controllers/auth_controller.php:297-355` (logout) | `jwt_current_bearer_token()` + `jwt_validate_access_token()` to resolve the owner even when the access token is expired | Logout must succeed for expired access tokens and for refresh-token-only requests. `middleware_jwt_auth()` would 401 instead of logging out. |
| `app/modules/users/controllers/user_controller.php:414` and `auth_controller.php:451` | `jwt_current_bearer_token()` for token revocation | Token revocation, not authentication. |
| `app/core/auth/token.php:113-138` (`token_authenticate_jwt`) | JWT → user resolution returning `bool` | This is the implementation `middleware_auth()` calls; it is the auth core, not a duplicate of the middleware. |
| `app/modules/messaging/websocket/websocket_server.php:127-164` | WS handshake: bearer/query token → `jwt_validate_access_token()` → user, returns `null` on failure | Non-HTTP protocol. `middleware_jwt_auth()` emits JSON and `exit`s, which would break the WebSocket handshake. |
| `app/core/auth/auth.php:158-200, 224-236` (`auth_require_*`) | Throw-based role/permission guards (`RuntimeException`) | Legacy API with **0 callers**; unrelated to the middleware layer (they throw instead of responding). Out of scope for this task. |

---

## F. Dependencies and Risks

**Loading**

- Entry point (`public/index.php`) now loads `middleware/security_headers.php` and calls `middleware_security_headers()` before `cors_handle()`; order preserved (security headers, then CORS, then `token_authenticate_request()`).
- Route files remain self-contained: each `require_once`s the middleware file whose functions it calls. `routes/search.php` was the only mismatch and is corrected.
- Controllers that call `csrf_*` now require `core/middleware/csrf.php` explicitly (previously satisfied only through the route file).

**Circular dependencies**

- None introduced. `middleware/security_headers.php` → `shared/functions/security.php` (one direction only). `middleware/csrf.php` → `core/helpers/env.php` + `core/auth/token.php` (no path back to middleware).

**HTTP-only functions**

- Every function that responds (`middleware_auth/admin/company/student/jwt_auth`, `csrf_require`, `csrf_set_cookie`) or emits headers/`exit` (`middleware_cors`, `cors_handle`, `middleware_security_headers`) must never run in CLI, cron, or WebSocket contexts.

**CLI / Cron / WebSocket compatibility**

- `cron/` scripts and `app/core/cron/runner.php`: no middleware loaded or called (verified by scan). Correct — they are CLI jobs and must not emit JSON HTTP responses or exit via `response_*`.
- `websocket/server.php` (CLI-only entry point): loads only config/DB/auth/JWT/messaging — no middleware. Correct.
- WebSocket handshake authentication is implemented in the WS server (returns `null`), deliberately not via `middleware_jwt_auth()`.

**Behavior-sensitive areas**

- `public/index.php` still gates the whole `/api/v1/admin` prefix with `middleware_admin()` **and** `routes/admin.php` re-checks it. Both retained: the entry point needs the authenticated admin for CSRF + `security_require_admin_reauth()`, and the route file must stay self-contained for direct requires. The second call is idempotent (same user, no side effect beyond a repeat token lookup).
- `app/core/http/response.php:10-11` re-applies security headers on every response, and `routes/auth.php:17` applies them again. This redundancy is pre-existing and idempotent (`header()` replaces by value); it was left untouched to avoid changing route-file self-containment.
- Pre-existing observation, **not changed**: `POST /cron/run` (`routes/cron.php`) has no authentication and executes cron jobs over HTTP. Adding middleware would introduce a new auth requirement on a currently public endpoint, which this task explicitly forbids; flagged for a separate security decision.
- `routes/auth.php:10` requires `middleware/jwt_auth.php` but never calls it. Harmless (function library only); left in place.

---

## G. Final Assessment

- **Full recursive backend scan completed** across `app/`, `routes/`, `public/`, `cron/`, `websocket/` (plus `.htaccess` files for duplicated header configuration).
- **All applicable Middleware functions are integrated:** 7 were already correctly used, 2 gained new correct call sites, 3 are legitimately internal, 1 is a bootstrap callback. The 6 Not Applicable entries are the four `middleware_require_*` aliases plus `middleware_jwt_auth` / `middleware_require_jwt_auth`, which cannot replace `middleware_auth()` without changing authentication behavior.
- **Duplicated implementations replaced:** 4 — three hand-written CSRF double-submit validations and one direct security-header application at the HTTP entry point. No artificial calls were added.
- **CORS, security headers, and role middleware had no duplicate implementations** anywhere else in the backend; every remaining role check is domain-specific (custom messages and/or ownership logic) and is documented in §E.
- **No frontend, schema, migration, API-contract, or business-logic changes.**
- **No tests were run** (per instruction). Verification performed: `php -l` on all 8 middleware files and all 4 modified files (clean), plus a load smoke test confirming all 19 middleware functions are defined and `csrf_validate_request()` returns `false` with no cookie/header.

**Remaining legitimate follow-up (out of this task's scope):** consolidating the legacy `*_controller_user_id()` resolvers in the messaging/notification controllers onto `auth_id()` — that is an Auth Core cleanup, not a middleware duplication.
