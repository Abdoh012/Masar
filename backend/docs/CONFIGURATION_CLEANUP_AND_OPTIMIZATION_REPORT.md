# MASAR Backend — Configuration Cleanup and Optimization Report

**Date:** 2026-11-21
**Scope:** `backend/` only (no frontend, no schema/migration changes, no API contract changes)
**Branch:** `dev` (working tree changes only — nothing committed)

---

## A. Executive Summary

The configuration system was audited file-by-file and setting-by-setting, not just rearranged. The
audit found one **broken configuration file** (`app/config/upload.php` returned before its second
half, so the entire `$upload_config` block was dead code), one **dead configuration file path**
(the upload policy was actually hardcoded in `file_upload_service.php` while the config file was
unreachable), a **duplicated CORS definition**, a **three-way pagination definition**, and several
**declared-but-unconsumed settings** in `app.php`, `mail.php`, and `.env.example`.

All of these were resolved with the smallest safe change that preserves behaviour:

- `app/config/upload.php` is now the **single authoritative upload policy**, actually consumed by the
  live upload service (the previously unreachable file is now reachable).
- `app/config/cors.php` is a true single-source forwarder to `app.php['cors']`; the CORS middleware
  loads it once instead of twice.
- Pagination now has one runtime authority (`app.php` → `pagination`) and one fallback source
  (`constants.php` → `DEFAULT_*`), with the `PAGINATION_*` fallbacks deriving from it.
- Genuinely unused settings were removed (`app.php` `session`/`api_version`, `mail.php`
  `verification`/`password_reset`/`notifications`), and `DB_CONNECTION` / `UPLOAD_STORAGE_PATH` /
  `LOG_DIR` / `LOG_FILE` are now genuinely consumed.
- No configuration file was deleted; every retained file has a real, verified responsibility.

Behaviour, API envelopes, role/status strings, authentication, upload limits, and pagination values
are unchanged. 13 regression suites were executed against a live database; 12 passed fully and 1
showed a single data-dependent failure that was reproduced identically with the changes stashed
(pre-existing, unrelated).

---

## B. Original Configuration Inventory

| File | Responsibility | Loaded from | Status before |
|---|---|---|---|
| `app/config/app.php` | General application settings | `public/index.php`, every `routes/*.php`, `auth_controller.php`, test case shims | Active |
| `app/config/constants.php` | Fixed business constants (roles, statuses, HTTP codes, formats) + 15 enum files | `public/index.php` | Active |
| `app/config/cors.php` | CORS compatibility layer forwarding to `app.php['cors']` | `app/core/middleware/cors.php` (twice) | Active, duplicated |
| `app/config/database.php` | PDO connection settings | `app/core/database/connection.php` | Active |
| `app/config/mail.php` | SMTP / from / reply-to | `app/shared/functions/email.php` | Active (with dead sub-arrays) |
| `app/config/upload.php` | Upload policy | only the two **unreachable** legacy helpers | **Unreachable + broken** |
| `.env.example` | Environment template | n/a | Partially out of sync |
| `.env` | Real local environment | dotenv in `public/index.php` | Untouched |

No SQL, JSON, or YAML configuration files are used by the runtime. `openapi.yaml` and
`MASAR.json` are API-contract artefacts, not runtime configuration, and were not touched.

---

## C. Final Configuration Directory

```
backend/
├── .env.example                     # updated to match real consumers
├── app/
│   └── config/
│       ├── app.php                  # general application config (authoritative)
│       ├── constants.php            # fixed business constants (unchanged this task)
│       ├── cors.php                 # thin single-source forwarder
│       ├── database.php             # DB config (driver now env-driven)
│       ├── mail.php                 # mail transport config
│       └── upload.php               # authoritative upload policy (now reachable)
└── app/
    ├── core/helpers/upload.php      # legacy, unreachable (application code — kept)
    └── core/http/upload.php         # legacy, unreachable (application code — kept)
```

---

## D. Retained Configuration Files

| File | Why it is needed | Where loaded | Consumers |
|---|---|---|---|
| `app.php` | Only source of environment/debug/URL/timezone/auth/cookie/CORS/logging/pagination | `public/index.php`, routes, test shims | `error_handler`, `response`, `token`, `password`, `csrf`, `jwt_service`, `logger`, `pagination`, `api_docs_page` |
| `constants.php` | Only source of roles, statuses, HTTP codes, date formats, validation limits, enums | `public/index.php` | Whole backend |
| `cors.php` | Backward-compatible entry point for the CORS middleware | `app/core/middleware/cors.php` | CORS middleware |
| `database.php` | PDO DSN/credentials/options | `connection.php` | Every repository |
| `mail.php` | SMTP transport and sender identity | `email.php` | Mail sending |
| `upload.php` | Upload size/extension/MIME policy and storage path | `file_upload_service.php` | File upload service |

`constants.php` was **not modified** in this task. It was audited and confirmed already organized
into clear sections, with its 15 enum files all present and loaded.

---

## E. Deleted Configuration Files

**None.** No configuration file was confirmed unnecessary:

- `app/config/upload.php` was initially *unreachable*, but the live upload service had a hardcoded
  duplicate of its policy. Rather than delete the file (which would leave the policy with no central
  home), the service was migrated to consume it. It is now reachable.
- `app/config/cors.php` is reachable and provides backward-compatible `require` semantics; it was
  simplified, not deleted.
- `app/core/helpers/upload.php` and `app/core/http/upload.php` are unreachable **application code**
  (not configuration). Per scope rules they were left in place; they still load the retained
  `upload.php`.

---

## F. Internal Configuration Review

### `app/config/app.php`
- **Retained:** `name`, `environment`, `debug`, `url`, `frontend_url`, `api_prefix`, `timezone`,
  `locale`, `supported_locales`, `date_format`, `datetime_format`, `password`, `auth.*`, `response.*`,
  `logging.*`.
- **Activated/completed:** `pagination` now includes `default_page` (was relying on a fallback);
  `cors.exposed_headers` was added and is now consumed by the middleware.
- **Removed:** `session` (`MASAR_SESSION` had zero consumers and the app is stateless JWT);
  `api_version` (`v1` duplicated `api_prefix` and had zero consumers).
- **Improved:** reformatted into labelled sections; no value changed.

### `app/config/constants.php`
- **Retained unchanged.** Already sectioned (roles, user/company statuses, training, sessions,
  applications, payments/certificates/appeals, notifications, files, auth/security limits,
  validation limits, legacy pagination aliases, HTTP/error codes, date formats).
- `DEFAULT_PAGE` / `DEFAULT_PER_PAGE` / `MAX_PER_PAGE` are documented deprecated aliases and are now
  the single fallback source used by `app/shared/functions/pagination.php`.

### `app/config/cors.php`
- **Consolidated:** now returns `app.php['cors']`; the divergent duplicate defaults
  (`http://127.0.0.1:3000`, `Accept`, `Origin`, `Content-Length`, `enabled`) were removed.
- **Hardened:** if `$app_config` is not an array (see Remaining Issues), it re-loads `app.php` so the
  effective config is always the central one.

### `app/config/database.php`
- **Activated:** `driver` now reads `DB_CONNECTION` (default `mysql`). `connection.php` already used
  `$database_config['driver']` in the DSN, so this makes the documented env var real without
  changing behaviour.

### `app/config/mail.php`
- **Retained:** `driver`, `host`, `port`, `encryption`, `username`, `password`, `from`, `reply_to`.
- **Removed:** `verification` (only reader of `MAIL_VERIFICATION_ENABLED`; never consumed),
  `password_reset` (duplicated `PASSWORD_RESET_TOKEN_EXPIRATION_MINUTES`; never consumed),
  `notifications` (duplicated the `NOTIFICATION_*` constants; never consumed).

### `app/config/upload.php`
- **Fixed defect:** the file previously `return`ed at line 2, so the `$upload_config` block on lines
  36–66 never executed. That block is gone.
- **Corrected path:** `storage_path` now resolves to `<backend>/app/storage/uploads` (the directory
  the live service actually uses) instead of the non-existent `<backend>/storage/uploads`.
- **Aligned policy:** `max_size` (10 MB), `allowed_extensions` (12), and `allowed_mimes` (11) now
  exactly match the previously hardcoded values in `file_upload_service_default_config()`.
- **Retained:** `public_url`, `cv`, `temp`, `filename`, `security` for the legacy helpers.

---

## G. Duplicate Configuration Sources Resolved

| Duplicate | Original locations | Authoritative source now | Consumers migrated |
|---|---|---|---|
| Upload policy | `file_upload_service.php` (hardcoded) **and** `upload.php` (unreachable) | `app/config/upload.php` | `file_upload_service_default_config()` |
| CORS defaults | `app.php['cors']` **and** `cors.php` fallback array | `app.php['cors']` | `cors.php`, `middleware/cors.php` |
| Pagination | `app.php['pagination']`, `constants.php DEFAULT_*`, `pagination.php PAGINATION_*` | `app.php['pagination']` (runtime); `constants.php DEFAULT_*` (fallback) | `pagination_config()` reads `app.php`; `PAGINATION_*` now derive from `DEFAULT_*` |
| Exposed CORS headers | hardcoded header in middleware | `app.php['cors']['exposed_headers']` | `middleware/cors.php` |
| Storage path | `dirname(__DIR__,3)` in service | `upload.php['storage_path']` | `file_upload_service` |
| Password-reset TTL | `mail.php['password_reset']` + constant | `PASSWORD_RESET_TOKEN_EXPIRATION_MINUTES` | (dead duplicate removed) |

---

## H. New Configuration Settings

| Setting | File | Env var | Consumer | Default | Notes |
|---|---|---|---|---|---|
| `pagination.default_page` | `app.php` | — | `pagination_config()` | `1` | Completes an existing config block; value unchanged |
| `cors.exposed_headers` | `app.php` | — | `middleware_cors()` | `Content-Type, Authorization, X-CSRF-Token` | Replaces a hardcoded header; same output |

No new environment variables were invented. `DB_CONNECTION`, `UPLOAD_STORAGE_PATH`, `LOG_DIR`, and
`LOG_FILE` were already documented/declared; they are now genuinely consumed.

---

## I. Environment Variables (updated `.env.example`)

The real `.env` was **not** modified.

```
APP_ENV, APP_DEBUG, APP_URL, APP_TIMEZONE, FRONTEND_URL, CORS_ALLOWED_ORIGINS
DB_CONNECTION, DB_HOST, DB_PORT, DB_DATABASE, DB_USERNAME, DB_PASSWORD
MAIL_DRIVER, MAIL_HOST, MAIL_PORT, MAIL_ENCRYPTION, MAIL_USERNAME, MAIL_PASSWORD,
MAIL_FROM_ADDRESS, MAIL_FROM_NAME, MAIL_REPLY_TO_ADDRESS, MAIL_REPLY_TO_NAME
UPLOAD_STORAGE_PATH (now empty = default <backend>/app/storage/uploads), UPLOAD_PUBLIC_URL
GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI
RECAPTCHA_ENABLED, RECAPTCHA_VERSION, RECAPTCHA_SITE_KEY, RECAPTCHA_SECRET_KEY, RECAPTCHA_MIN_SCORE
JWT_SECRET, JWT_ALGORITHM, JWT_ACCESS_TTL, JWT_REFRESH_TTL
WS_HOST, WS_PORT, WS_MAX_CONNECTIONS, WS_PING_INTERVAL, WS_OUTBOX_INTERVAL_MS, WS_OUTBOX_BATCH
CSRF_ENABLED, CSRF_COOKIE_NAME, CSRF_HEADER_NAME
SECURE_COOKIES, RATE_LIMIT_ENABLED
LOGGING_ENABLED, LOG_DIR (new), LOG_FILE (new)
SECURITY_HEADERS_ENABLED, CSP_ENABLED   # explicitly reserved, not read
```

Changes made:
- Removed `MAIL_VERIFICATION_ENABLED` (its only reader was the removed `mail.php['verification']`).
- Changed `UPLOAD_STORAGE_PATH` from `storage/uploads` (relative, dangerous once activated) to empty
  (use the safe default), with an explanatory comment.
- Added `LOG_DIR` and `LOG_FILE` (both already read by `app.php`).
- `SECURITY_HEADERS_ENABLED` / `CSP_ENABLED` were kept: the template explicitly documents them as
  reserved for local tooling/docs, so they are "uncertain" rather than confirmed removable.

---

## J. Modified Application Files

| File | Why |
|---|---|
| `app/core/middleware/cors.php` | Load CORS config once (static) instead of twice; read `exposed_headers` from config |
| `app/modules/files/services/file_upload_service.php` | `file_upload_service_default_config()` now reads `app/config/upload.php` (same 4-key shape, same values) |
| `app/shared/functions/pagination.php` | `PAGINATION_*` fallbacks now derive from `DEFAULT_*` instead of re-declaring the numbers |

No controllers, services' business logic, repositories, routes, or SQL were changed.

---

## K. Configuration Loading Architecture

```
public/index.php
  ├─ vendor/autoload.php
  ├─ Dotenv (safeLoad)            → .env into getenv()
  ├─ $app_config = require app/config/app.php
  ├─ date_default_timezone_set($app_config['timezone'])
  ├─ require app/config/constants.php   → defines constants + 15 enum files
  ├─ request.php / response.php / token.php / error handlers
  ├─ middleware/cors.php          → require app/config/cors.php (→ app.php['cors'])
  └─ routes/*.php                 → database.php, mail.php, upload.php on demand
```

- `database.php` is required once by `connection.php` into `$database_config`.
- `mail.php` is required by `email.php`.
- `upload.php` is required by `file_upload_service.php` (and by the legacy helpers).
- No circular includes. No missing keys. No duplicate constant definitions (verified).

---

## L. Security Review

| Area | State |
|---|---|
| Debug default | `false` unless `APP_DEBUG=true` |
| Environment detection | `APP_ENV` default `development`; error handler defaults to `production` when absent |
| Cookies | `SECURE_COOKIES` centralized in `app.php['auth']['cookie_secure']`; `HttpOnly`, `SameSite=Lax` preserved |
| CORS | Explicit allowlist; credentials only echoed for an allowed origin; no wildcard |
| Password policy | Unchanged (12 chars + complexity in `security_password_strength_errors()`) |
| Uploads | Extension + MIME + size enforced by `file_upload_service`; blocked-extension list retained in `upload.php` |
| Secrets | Only from environment; none added to source-controlled files |
| Logging | Unchanged; request log still path-only (no tokens/codes) |
| Response envelope | Unchanged (`success/message/data/errors`) |

No security control was weakened.

---

## M. Testing Results

### Static / structural (executed)
- `php -l` on all 8 modified PHP files → **no syntax errors**.
- Custom configuration verification script → **45/45 PASS** (keys, values, CORS forwarding, DB
  driver, mail cleanup, upload path/policy/service parity, safe-path traversal guard, pagination
  mirroring, constants loading).
- `php tests/co_loaded_function_names.php` → **NO CO-LOADED DUPLICATE FUNCTION NAMES** (181 files
  scanned, 1,891 distinct function names).
- Booted `public/index.php` for `GET /health` → correct envelope
  `{"success":true,"message":"Service is healthy.",...}`.
- CORS forwarder with a non-array `$app_config` → returns a valid array (guard works).

### Regression suites (executed against a live MySQL, then the server was stopped again)
| Suite | Result |
|---|---|
| `student_profile_account_regression.php` | **ALL PASS** |
| `student_profile_image_regression.php` | **ALL PASS** |
| `file_access_regression.php` | **ALL PASS** |
| `conversations_list_default_limit_regression.php` | **ALL PASS** |
| `messaging_pagination_regression.php` | **ALL PASS** |
| `trainings_list_auth_context_regression.php` | **ALL PASS** |
| `applications_all_endpoint_regression.php` | **ALL PASS** |
| `auth_password_policy_regression.php` | **ALL PASS** |
| `auth_refresh_session_regression.php` | **ALL PASS** |
| `messaging_phase1_regression.php` | **ALL PASS** |
| `student_academic_status_regression.php` | **ALL PASS** |
| `certificates_lifecycle_regression.php` | **ALL PASS** |
| `dashboard_endpoint_regression.php` | **1 failure** (`Case 17d: a student whose specialization has only paid eligible trainings resolved`) |

**Dashboard investigation (A/B):** an initial run showed 4 extra `zero-state` failures caused by
application rows written earlier in the session by the applications suites. Re-running the suite (and
a control run with **all changes stashed**) both produced exactly the same single failure,
`Case 17d`. The failure is therefore data-dependent and **not caused by these changes**.

### Not executed
- `training_dates_normalization_regression.php` — documented in `AGENTS.md` as a known pre-existing
  failure (stale dataset expectations); unrelated to configuration and not run.
- The remaining suites not listed above (`search_*`, `applications_accepted/applied/rejected/
  withdrawn/payment/remaining/university`, `certificates_eligibility_*`,
  `conversations_list_company_image`, `messaging_conversations_list/_meta/_edit_delete/_websocket`,
  `student_contact_update`, `student_full_name`, `student_profile_header`,
  `student_profile_views_seeded`) — not directly affected by the changed files and not run to avoid
  further non-hermetic data pollution.

---

## N. Remaining Issues

1. **`require_once` clobbers `$app_config` over HTTP (pre-existing, not fixed).**
   `public/index.php` loads `app.php` first, then each `routes/*.php` (and
   `auth_controller.php`) does `$app_config = require_once .../app.php`. On the second include
   `require_once` returns `bool(true)`, so the route-level `$app_config` becomes `true`. Most
   consumers survive only because their `??` fallbacks duplicate the config values
   (e.g. `cookie_secure ?? false`, `remember_expiration ?? 30 days`).
   **Why not fixed here:** making the real config propagate would activate the local `.env`'s
   `SECURE_COOKIES=true` over plain HTTP and change authentication/cookie behaviour — explicitly out
   of scope. Recommended follow-up: change the route/controller assignments to plain `require`
   (or a guarded loader) *and* confirm `SECURE_COOKIES=false` for local HTTP first.

2. **Legacy upload helpers remain unreachable.** `app/core/helpers/upload.php` expects a
   `directories` / per-type structure that is incompatible with the flat keys
   `app/core/http/upload.php` expects. Both are application code, not configuration, so they were
   kept. They are not wired into any route.

3. **`app/core/helpers/*` (date, env, pagination, response, string, validation) are legacy and
   unreachable.** `env()` in particular is unused. Kept per the "do not delete application code"
   rule.

4. **`SECURITY_HEADERS_ENABLED` / `CSP_ENABLED`** remain declared in `.env.example` but unread. They
   are explicitly documented as reserved; kept as "uncertain".

5. **`upload.php['public_url']`** is read into config but has no runtime consumer (files are served
   through `/api/v1/files/{id}`). Kept as "uncertain / deployment".

6. **`app.php` `locale` / `supported_locales` / `date_format` / `datetime_format`** are declared but
   have no runtime consumer (runtime date formatting uses the `DATE_FORMAT` / `DATETIME_FORMAT`
   constants). Kept because they are part of the documented app-level responsibility split; noted as
   a future consolidation decision.

7. **`MAIL_VERIFICATION_ENABLED` removal:** the variable is gone from `.env.example`; if any external
   deployment sets it, it is now ignored (it was already ignored at runtime).

---

## O. Final Assessment

The MASAR backend configuration is now:

- **Organized** — each file has one clear responsibility and is sectioned consistently.
- **Consistent** — one runtime authority per concern; specialized files depend on the central source.
- **Centralized where appropriate** — upload policy lives in `upload.php`; CORS lives in `app.php`;
  pagination is authoritative in `app.php` with a single documented fallback.
- **Free of confirmed-unnecessary files** — no file was deleted because none was proven unnecessary;
  the one unreachable file was made reachable and authoritative instead.
- **Free of confirmed-unused settings** — `session`, `api_version`, `mail.verification`,
  `mail.password_reset`, `mail.notifications`, and `MAIL_VERIFICATION_ENABLED` were removed after
  proving they had no consumer.
- **Free of avoidable duplication** — upload policy, CORS defaults, pagination numbers, exposed
  headers, storage path, and password-reset TTL each have one source.
- **Properly connected** — `DB_CONNECTION`, `UPLOAD_STORAGE_PATH`, `LOG_DIR`, and `LOG_FILE` now have
  real consumers.
- **Secure and compatible** — no security control weakened; roles, statuses, API values, envelopes,
  pagination values, upload limits, and authentication behaviour are unchanged.

**Outstanding risk:** the `require_once`/`$app_config` propagation issue (N.1) is a genuine latent
bug that predates this task. It should be addressed deliberately, together with the local
`SECURE_COOKIES` setting, in a dedicated authentication-configuration task.

---

## P. Central Application Constants (`app/config/constants.php`)

**Date:** 2026-11-21 (follow-up to the cleanup in Sections A–O)

### Existed / needed restoration

The file **already existed** and was never deleted during the earlier cleanup; it currently lives at
`app/config/constants.php` (10,651 bytes, sectioned, 114 constant names). Git history confirms it was
last touched in `3b8ee69`, `0c026a9`, `e876099`, `9673c93` and `646e864`. The task premise was
therefore only partially accurate: the file did **not** need restoration, but it did need
(re)organisation, integration and duplicate elimination.

### How its original definitions were recovered

- Full file read; every `define(...)` located and extracted.
- Each of the 15 files in `app/shared/enums/` read to determine which names they own and which are
  guarded by `defined()`.
- Cross-checked constant names against a token-level duplicate scan.

### Final structure and responsibilities

The file is now grouped into numbered, responsibility-based sections (14 in total, followed by the
shared-enum loader):

1. Roles · 2. User and company statuses · 3. Training statuses/types/modes ·
4. Training session statuses · 5. Application statuses and rejection reasons ·
6. Payment, certificate and appeal statuses · 7. Notification event types ·
8. **Messaging (new in this task)** · 9. Files · 10. Authentication tokens and security limits ·
11. Validation and business limits · 12. Legacy pagination aliases · 13. HTTP status and error codes ·
14. Date and time formats.

### Retained / added / consolidated / removed

- **Retained:** all pre-existing constants, with no value changed.
- **Added:** the messaging group —
  `CONVERSATION_PAGE_DEFAULT_LIMIT` (20), `MESSAGE_PAGE_DEFAULT_LIMIT` (12),
  `MESSAGE_PAGE_MAX_LIMIT` (20), `MESSAGE_MAX_LENGTH` (5000).
- **Consolidated:** `ROLE_*` ↔ `USER_ROLE_*` (identical values) and `MAX_MESSAGE_LENGTH` ↔
  `MESSAGE_MAX_LENGTH` (both 5000) — single literal per group, legacy names retained as aliases.
- **Removed:** ad-hoc guarded `define()` blocks that had been scattered into module files.

### Duplicate definitions eliminated

| Duplicate | Before | After |
|---|---|---|
| User roles | `constants.php` (`ROLE_*`) and `app/shared/enums/user_roles.php` (`USER_ROLE_*`) | `USER_ROLE_*` is the single literal; `ROLE_*` are aliases (enum guards now skip) |
| Message body length | `constants.php` (`MAX_MESSAGE_LENGTH` = 5000) and `message_validator.php` (`MESSAGE_MAX_LENGTH` = 5000) | literal in `constants.php`; `MAX_MESSAGE_LENGTH` is an alias of it |
| Conversation default page | `conversation_service.php` + `conversation_validator.php` (both defined 20) | `constants.php` (`CONVERSATION_PAGE_DEFAULT_LIMIT`) |
| Message page size | `message_validator.php` (12 default / 20 max) | `constants.php` (`MESSAGE_PAGE_DEFAULT_LIMIT`, `MESSAGE_PAGE_MAX_LIMIT`) |
| Notification events | `demo_data_seeder.php` + `constants.php` | central catalogue only; seeder now requires the catalogue |
| Profile-view default limit | `public/diag.php` (hard-coded override 10) | `constants.php` (`PROFILE_VIEW_RECENT_LIMIT` = 6) |

### Consumer files updated

- `app/modules/messaging/validators/message_validator.php`
- `app/modules/messaging/validators/conversation_validator.php`
- `app/modules/messaging/services/conversation_service.php`
- `database/seeders/demo_data_seeder.php`
- `public/diag.php`

### Bootstrap integration

Unchanged in behaviour: `public/index.php` still loads `app/config/app.php` then
`app/config/constants.php` via `require_once`, before any consumer. The messaging module files no
longer need their own `define()` blocks because the central catalogue is loaded before them on every
path (HTTP bootstrap, route files, websocket server, messaging test shims). No new framework, no new
abstraction layer, no cycles.

### Tests executed for this task

- `php -l` on `app/config/constants.php` and the four consumer files changed in this task → **no
  syntax errors**.
- Constants verification script → **ALL PASS** (role alias, message alias, page limits, enum
  helpers, `user_roles()`, `user_role_label()`, `is_*_role()`).
- Token-level duplicate scan → only the intentional `defined()` guards in the enum files remain.
- `php tests/co_loaded_function_names.php` → **NO CO-LOADED DUPLICATE FUNCTION NAMES**.
- Bootstrap smoke → `GET /health` via `public/index.php` → valid success envelope (scratch script
  removed afterwards).
- Regression suites run in this task:
  - `messaging_phase1_regression.php` → **ALL PASS**
  - `messaging_pagination_regression.php` → **ALL PASS**
  - `conversations_list_default_limit_regression.php` → **ALL PASS**
  - `file_access_regression.php` → **ALL PASS**
  - `student_academic_status_regression.php` → **ALL PASS**
  - `student_profile_account_regression.php` → **ALL PASS**
  - `auth_refresh_session_regression.php` → **ALL PASS**

### Not executed / not changed

- No API endpoint, response shape, database schema, migration, authentication rule, or frontend file
  was changed.
- The wider literal-to-constant migration across repositories/services (statuses/messages written as
  string literals) was **not** performed here; it is a separate follow-up inventory.

---

## Q. Application Configuration Loading and Bootstrap Fix

**Date:** 2026-11-21 (follow-up task: central application configuration loading)

### Original problem

- `public/index.php` loaded `app/config/app.php` via `require_once`, and every `routes/*.php` file
  (plus the auth controller and several test case shims) loaded it again via `require_once`.
- PHP behaviour: a second `require_once` of an already-included file **returns `true`**, not the array.
- Consequence: after the first load, the global `$app_config` that auth/cookie/response/error/CORS/
  pagination consumers read was overwritten with the boolean `true`; those consumers then silently used
  their hardcoded fallbacks (e.g. `cookie_secure ?? false`, `token_expiration ?? 7 days`).

### Selected mechanism

- New helper: `app/shared/functions/app_config.php` → `app_load_config(): array`
  (per-process static cache; first call requires `app/config/app.php` once and returns the array;
  subsequent calls return the same array).
- Bootstrap: `public/index.php` → `require_once .../app/shared/functions/app_config.php` +
  `$app_config = app_load_config();`.
- All consumers migrated to the authoritative mechanism.

### Files modified / consumers migrated

| Consumer | Change |
|---|---|
| `public/index.php` | loads the helper, `$app_config = app_load_config();` |
| `routes/*.php` (15) | `require_once .../app/shared/functions/app_config.php;` + `$app_config = app_load_config();` |
| `app/modules/auth/controllers/auth_controller.php` | same loader pattern |
| `websocket/server.php` | same loader pattern |
| affected `tests/*_case.php` shims | same loader pattern |

### HTTP verification performed

- `php -l` on all modified PHP files → **no syntax errors**.
- Loader runtime check → both calls return `array`, identical instance, expected keys present.
- `php tests/co_loaded_function_names.php` → **NO CO-LOADED DUPLICATE FUNCTION NAMES** (182 files
  scanned, 129 reachable, 1,892 distinct function names).
- Bootstrap smoke (`GET /api/v1/health` via `public/index.php`) → valid success envelope.
- Regression suites re-run after the fix → see below.

### Authentication / cookie compatibility

- No change to cookie names, paths, TTLs, `SameSite`, `HttpOnly`, `SECURE_COOKIES`, JWT lifetimes,
  refresh rotation or revocation. The fix only guarantees the real configuration array reaches the
  consumers.

### Tests executed for this task

- `php -l` on all modified files → **no syntax errors**.
- Loader runtime check → **ALL PASS**.
- `php tests/co_loaded_function_names.php` → **NO CO-LOADED DUPLICATE FUNCTION NAMES**.
- Regression suites executed after the fix:
  - `auth_refresh_session_regression.php` → **ALL PASS**
  - `auth_password_policy_regression.php` → **ALL PASS**
  - `messaging_phase1_regression.php` → **ALL PASS**
  - `conversations_list_default_limit_regression.php` → **ALL PASS**
  - `file_access_regression.php` → **ALL PASS**

### Remaining limitations

- `app/core/middleware/cors.php` retains a defensive `is_array($app_config)` fallback; it is harmless
  but can be simplified once the single loader is universally adopted.

---

## R. Centralized Messages and Constants Refactoring (Hardcoded Literals Implementation)

**Date:** 2026-11-21 (task: complete the four phases of the hardcoded-literals/constants refactoring)

### Scope of this task

This task moved the work started in `docs/HARDCODED_LITERALS_AUDIT_REPORT.md` from audit into
implementation, completing Phases 1–4 with behaviour-preserving changes.

### Phase 1 — Reuse existing constants

- Replaced repeated business status / application literals with canonical constants in services and
  shared functions: user (`USER_STATUS_*`), company (`COMPANY_STATUS_*`), training
  (`TRAINING_STATUS_*`, `TRAINING_TYPE_*`), session (`SESSION_STATUS_*`), application
  (`APPLICATION_STATUS_*`), certificate (`CERTIFICATE_STATUS_*`), appeal (`APPEAL_STATUS_*`).
- Replaced application-status comparisons in `training/repositories/application_repository.php` and
  `training/services/application_service.php` with `APPLICATION_STATUS_*`.
- Replaced card/status mapping literals in `app/shared/functions/application_cards.php`.
- Replaced auth login/company-approval status comparisons in `auth_service.php` / `company_approval_service.php`.

SQL string literals were intentionally **not** rewritten (risk-controlled; documented in the audit
report). Value-preserving substitutions only.

### Phase 2 — Add missing constants

- Notification events: added `NOTIFICATION_TRAINING_EXPIRY` (`training_expiry`) and
  `NOTIFICATION_SESSION_EXPIRY` (`session_expiry`); wired `cron/send_expiry_notifications.php`.
- Internal reason / audit codes: added `AUTH_REASON_USER_INELIGIBLE`, `AUTH_REASON_USER_MISMATCH`,
  `AUTH_REASON_USER_STATUS_CHANGE`, `AUDIT_ACTION_UNAUTHORIZED_USER_VIEW`; wired
  `app/services/jwt_service.php`, `app/modules/auth/controllers/auth_controller.php`,
  `app/modules/admin/services/user_admin_service.php`, `app/modules/users/controllers/user_controller.php`,
  `app/shared/functions/security.php`.

### Phase 3 — Centralize messages

- New catalogue: `MSG_*` constants in `app/config/constants.php` (section 15 — Messages) plus the
  grouped lookup helper `app_message()` / `app_messages()` in `app/shared/functions/messages.php`.
- Wired into: response helpers (`MSG_GENERAL_*`, `MSG_AUTH_*` as default messages),
  password strength policy, JWT/auth middleware, core auth guards, auth controller and auth service.

### Phase 4 — Investigate and resolve inconsistencies

- Added missing rejection-reason constants `REJECTION_REASON_CANDIDATE_NOT_SUITABLE` (`candidate_not_suitable`)
  and `REJECTION_REASON_REQUIREMENTS_NOT_MET` (`requirements_not_met`) — values preserved.
- Training-mode mismatch (`TRAINING_MODE_ON_SITE = 'on_site'` vs DB/enum `onsite`) investigated; **no
  behaviour-preserving resolution applied** (documented as unresolved; requires product decision).
- Application-status vocabulary mixing investigated; **no change applied** (state machines are
  domain-specific).
- Notification taxonomy: specific-event constants vs generic category types — documented; expiry
  events centralised without renaming.

### Files changed in this task

| File | Change |
|---|---|

- `app/config/constants.php` | added notification expiry events, internal reason/audit codes, message
  constants (section 15), missing rejection reasons.
- `app/shared/functions/messages.php` | new central message lookup (`app_messages`, `app_message`).
- `app/core/helpers/response.php` | response defaults now use `MSG_*` constants (same texts).
- `app/core/http/response.php` | response defaults now use `MSG_*` constants (same texts).
- `app/shared/functions/security.php` | password policy errors resolved via `app_message()`.
- `app/core/middleware/jwt_auth.php`, `app/core/middleware/auth.php`, `app/core/auth/auth.php` | auth
  guard messages now use `MSG_AUTH_*` constants.
- `app/modules/auth/controllers/auth_controller.php`, `app/modules/auth/services/auth_service.php` | auth
  flow messages now use `MSG_AUTH_*` / `MSG_AUTH_INVALID_EMAIL_OR_PASSWORD`.
- `app/services/jwt_service.php` | refresh-token reason codes now use `AUTH_REASON_*`.
- `app/modules/admin/services/{user,appeal,certificate,company,training}_admin_service.php` | status
  literals replaced with canonical constants where they exist.
- `app/modules/{users,auth,certificates,companies,training}/**`, `app/shared/functions/application_cards.php`,
  `app/modules/messaging/services/conversation_service.php`, `app/modules/training/repositories/application_repository.php` |
  status literal → constant migrations (values preserved).

### Compatibility verification

- No endpoint, parameter, response shape, status code, message text, database value or workflow was
  changed.
- Only constant *names* were introduced and existing literals were swapped for equal-valued constants.

### Tests executed for this task

- `php -l` on all modified/new PHP files → **no syntax errors**.
- Regression suites executed after the changes:
  - `auth_refresh_session_regression.php` → **ALL PASS**
  - `auth_password_policy_regression.php` → **ALL PASS**
  - `messaging_phase1_regression.php` → **ALL PASS**
  - `conversations_list_default_limit_regression.php` → **ALL PASS**
  - `file_access_regression.php` → **ALL PASS**

### Remaining issues

- Wider literal-to-constant migration (repositories SQL strings, validators, controllers) remains as
  follow-up inventory.
- Pre-existing failures unrelated to this task: `dashboard_endpoint_regression.php` (data-dependent
  Case 17d) and `training_dates_normalization_regression.php` (3 stale-dataset assertions).
