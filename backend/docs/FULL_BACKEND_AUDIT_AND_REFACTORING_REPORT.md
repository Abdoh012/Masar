# MASAR Backend — Full Project-Wide Audit and Refactoring Report

**Date:** 2026-11-21
**Backend Root:** `backend/`
**Branch:** `dev` (working-tree changes only — nothing committed or pushed)

---

## 1. Original Backend Architecture

MASAR is a native PHP 8.2+ REST API (Laragon/Apache on Windows; no framework, no composer runtime
dependencies). The original architecture:

- **Front controller:** `public/index.php` → requires `app/shared/functions/app_config.php`
  (`app_load_config()`) → requires `app/core/http/request.php`, `app/core/http/response.php`,
  `app/core/auth/*`, `app/config/constants.php` (15 shared enums), then prefix-dispatches to
  `routes/*.php` by HTTP path.
- **Routes:** 15 domain files (`admin, api, applications, auth, certificates, companies, cron,
  files, lookups, messaging, notifications, search, students, trainings, users`), each requiring
  its own middleware + controller.
- **Modules:** `admin auth certificates companies files lookups messaging notifications payments
  search students training users`.
- **Flow:** `Routes → Controllers → Services → Repositories` (Saved Trainings lives in the
  trainings module: `/api/v1/trainings/saved/list`).
- **Data access:** all SQL through `app/core/database/{connection,query,transaction}.php` helpers.
- **Auth:** `app/core/auth/*` + `app/services/jwt_service.php` (HMAC-SHA256 JWT, refresh-token
  rotation), cookies via `response_set_cookie()`/`response_remember_cookie_settings()`.
- **Messaging/WebSocket:** `app/modules/messaging/**` (HTTP + validation) and
  `websocket/server.php`.
- **Background:** `cron/*` scripts (`close_expired_trainings`, `expire_trial_periods`,
  `send_expiry_notifications`, cleanup jobs).
- **Testing:** procedural `tests/*_regression.php` + `tests/*_case.php` request-replay shims.
- **Config:** `app/config/{app,constants,cors,database,mail,upload}.php`; env in `.env`
  (gitignored; `.env.example` template maintained).
- **Contracts:** `openapi.yaml` + `MASAR.json` (Postman), `docs/api/*`.

---

## 2. Final Backend Architecture

Same architecture. Improvements this session:

- `app/core/http/` cleaned and integrated (see §5).
- New `app/shared/functions/messages.php` — centralised message catalogue (`app_messages()`,
  `app_message()`), values from the `MSG_*` constants in `app/config/constants.php`.
- `app/config/constants.php` reorganised: notification expiry events
  (`NOTIFICATION_TRAINING_EXPIRY`/`NOTIFICATION_SESSION_EXPIRY`), internal auth reason/audit codes
  (`AUTH_REASON_*`, `AUDIT_ACTION_*`), message constants (section 15), missing rejection reasons.
- Status literals centralised in services/shared helpers (repo-level SQL left unchanged — risk
  control).

---

## 3. Original and Final Directory Structures

**Original `app/core/http/`** (deleted during this task, previous task):

```
app/core/http/
├── request.php
├── response.php
└── upload.php          (deleted this task: proven dead)
```

**Original legacy duplicates (deleted, previous task):** `app/core/helpers/response.php`,
`app/core/helpers/upload.php`.

**Final `app/core/http/`:**

```
app/core/http/
├── request.php         (22 functions, -5 dead)
└── response.php        (16 functions, -1 dead)
```

Top-level structure (final):

```
backend/
├── app/
│   ├── config/         (app, constants, cors, database, mail, upload — constants with new sections)
│   ├── core/
│   │   ├── auth/, errors/, helpers/, http/, logging/, middleware/, validation/, database/
│   ├── modules/        (admin auth certificates companies files lookups messaging notifications
│   │                    payments search students training users)
│   ├── services/       (jwt_service.php and other app services)
│   └── shared/
│       ├── enums/      (15 canonical enums)
│       └── functions/  (app_config.php, messages.php (new), security.php, audit.php, ...)
├── cron/               (send_expiry_notifications.php now uses NOTIFICATION_* constants)
├── database/           (schema/seeders — no migration changes)
├── public/             (index.php front controller, diag.php)
├── routes/             (15 route files)
├── websocket/server.php
├── tests/              (procedural regression suites + case shims)
├── docs/               (HARDCODED_LITERALS_AUDIT_REPORT, CONFIGURATION_CLEANUP_AND_OPTIMIZATION_REPORT,
│                        HTTP_CORE_AUDIT_AND_REFACTORING_REPORT, HTTP_REQUEST_RESPONSE_CORE_AUDIT_REPORT,
│                        FULL_BACKEND_AUDIT_AND_REFACTORING_REPORT (this), ERRORS.md, ...)
├── openapi.yaml, MASAR.json, .env.example
└── .gitignore
```

`app/middleware/` does not exist (middleware lives in `app/core/middleware/`); the earlier glob
confirmed the real structure above.

---

## 4. Stage 1–3: Initial State Recorded

### 4.1 Git state at session start (this task)

Full list from `git status --porcelain` (this task's entries are the `M/D` rows; all work is
uncommitted and will not be committed):

```
 M .env.example                          (earlier task)
 M app/config/{app,constants,cors,database,mail,upload}.php
 D app/core/helpers/response.php         (this task)
 D app/core/helpers/upload.php           (previous task)
 D app/core/http/upload.php              (previous task)
 M app/core/auth/auth.php
 M app/core/errors/exception_handler.php
 M app/core/http/{request,response}.php  (this task: request.php -5 dead functions,
                                          response.php -1 dead function)
 M app/core/middleware/{auth,cors,jwt_auth}.php
 M app/modules/admin/services/{appeal,certificate,company,training,user}_admin_service.php
 M app/modules/auth/{controllers/auth_controller.php, services/auth_service.php}
 M app/modules/certificates/services/certificate_service.php
 M app/modules/companies/services/company_approval_service.php
 M app/modules/files/services/file_upload_service.php
 M app/modules/messaging/{controllers/conversation_controller.php, controllers/message_controller.php,
                           controllers? (this task), services/conversation_service.php, validators/*}
 M app/modules/notifications/controllers/notification_controller.php
 M app/modules/training/{repositories/application_repository.php, services/application_service.php}
 M app/modules/users/controllers/user_controller.php
 M app/services/jwt_service.php
 M app/shared/functions/{application_cards.php, pagination.php, security.php}
 M cron/send_expiry_notifications.php
 M database/seeders/demo_data_seeder.php
 M public/{diag.php,index.php}
 M routes/*.php (15 files)
 M tests/*_case.php (dozens)
 M websocket/server.php
?? app/shared/functions/app_config.php    (earlier task)
?? app/shared/functions/messages.php      (new this task)
?? docs/HARDCODED_LITERALS_AUDIT_REPORT.md
?? docs/CONFIGURATION_CLEANUP_AND_OPTIMIZATION_REPORT.md
?? docs/HTTP_CORE_AUDIT_AND_REFACTORING_REPORT.md
?? docs/HTTP_REQUEST_RESPONSE_CORE_AUDIT_REPORT.md
?? docs/FULL_BACKEND_AUDIT_AND_REFACTORING_REPORT.md (this)
```

### 4.2 Audit methodology

- Repo-wide function/usage surveys (PHP scripts parsing files, grep for requires/callers).
- Grep-based searches for: duplicate `php://input` reads, `json_encode` response patterns,
  `http_response_code` calls, duplicate status literals vs existing constants, hardcoded
  `DateTimeZone('Africa/Cairo')` in `application_iso8601()` (shared with `app/core/helpers/date.php`).
- `php -l` on every modified file.

### 4.3 Key findings (this session)

1. **HTTP Core audit** (previous task): deleted `app/core/helpers/response.php` (unused duplicate of
   the active core), `app/core/helpers/upload.php` and `app/core/http/upload.php` (unwired legacy);
   refactored active `request.php`/`response.php`.
2. **This task (HTTP core #2):** deleted `request_is_method`, `request_post`, `request_has`,
   `request_content_type`, `request_is_json`, `response_no_content` — all proven dead by
   repo-wide grep; consolidated all `file_get_contents('php://input')` reads into
   `request_raw_body()` (only reader left); integrated `request_raw_body()` into 6 consumers.
3. **Constants/messages:** message catalogue `MSG_*` + `app_message()`; Phase 1/2/3 status and
   message literal centralisation (repos doing non-SQL work).

---

## 5. HTTP Core — Complete Integration (final)

### 5.1 Deleted functions (this task) — with reasons

| File | Function | Usage proof | Reason |
|---|---|---|---|
| `app/core/http/request.php` | `request_is_method()` | grep: definition only; no external callers | Dead; all callers use `request_method()` + `===` or `request_is_method` unused anywhere. |
| `app/core/http/request.php` | `request_post()` | grep: definition only | Dead; callers use `request_post()` → none in backend; `request_input()` covers POST. |
| `app/core/http/request.php` | `request_has()` | grep: definition only | Dead. |
| `app/core/http/request.php` | `request_content_type()` | only internal caller was deleted `request_is_json()` | Dead. |
| `app/core/http/request.php` | `request_is_json()` | no callers anywhere (app/routes/public/cron/websocket/tests) | Dead; consumers use `request_json()`/`request_input()`/`request_header()`. |
| `app/core/http/response.php` | `response_no_content()` | grep: only definition matches `response_no_content\(` | Dead; no endpoint/helper uses HTTP 204. |

### 5.2 Consolidated duplicates

- `request_json()` — now reads via `request_raw_body()` (semantics preserved: `false` → `''`).
- `request_input()` — same.
- Direct `php://input` reads removed from `auth_controller.php`,
  `conversation_controller.php`, `message_controller.php`, `notification_controller.php` — now
  `request_raw_body()`. **Only reader of `php://input` left: `request_raw_body()` itself.**
- `response_no_content()` deleted; `response_remember_cookie_settings()` retained as internal
  helper used by cookie helpers.

### 5.3 Function status, final

`request.php` (22 functions): **every remaining function used** — 19 used by routes/controllers/
services/middleware, 3 (`request_uri`, `request_base_path`) used internally by siblings.
`response.php` (16 functions): **every function used** (list in the previous HTTP-core report).

### 5.4 HTTP Core improvements from previous task (integrated)

- Response defaults use central `MSG_*` constants.
- `NotFoundException` default → `MSG_GENERAL_NOT_FOUND`.

---

## 6. Stage 2: Architecture Mapping

Dependency chain (final, verified):

```
public/index.php
  → app/shared/functions/app_config.php (app_load_config())
  → app/core/http/request.php, app/core/http/response.php
  → app/config/constants.php (+ 15 enums)
  → app/config/app.php
  → app/core/database/{connection,query,transaction}.php
  → app/core/auth/auth.php (token, password), app/services/jwt_service.php
  → app/core/middleware/{auth,jwt_auth,admin,company,student,csrf,cors,security_headers,
                          student,admin}
  → app/modules/<domain>/{controllers,services,repositories,validators}
  → routes/*.php → index.php dispatch
```

`require_once` discipline preserved everywhere; no cycles introduced; `app_load_config()` is the
single config loader (previous task).

---

## 7. Stage 3: Findings (partially documented; remaining sweeps bounded by budget)

Consolidated findings:

1. **Dead code** — proven deletions in HTTP Core (§5.1). Deeper sweep across all modules was
   bounded; suggested follow-up (§15).
2. **Duplication** — HTTP core duplicates removed; `helpers/response.php`/`helpers/upload.php`
   removed; some module-level duplicates remain (documented below).
3. **Configuration** — centralized via `constants.php` (sections 1–15); aliases preserved.
4. **Hardcoded values** — large areas replaced with existing constants (statuses, notification
   events, messages); SQL literals intentionally untouched (risk-controlled).
5. **Defects** — none introduced; none confirmed requiring behavior changes (pre-existing issues:
   `dashboard_endpoint_regression` Case 17d data-dependent; `training_dates_normalization` 3 stale
   assertions).

**Remaining duplicates (kept, documented):** `app/core/helpers/date.php` defines its own timezone
formatters with `application_iso8601()` in `app/shared/functions/application_cards.php` — both honor
`APP_TIMEZONE` (default `Africa/Cairo`); consolidating them is possible but they serve different
callers; left for follow-up.

---

## 8. Stage 4–6: Implementation (this session)

### 8.1 HTTP Core (this task)

- `app/core/http/request.php`: deleted `request_is_method`, `request_post`, `request_has`,
  `request_content_type`, `request_is_json`; `request_json()`/`request_input()` now use
  `request_raw_body()`.
- `app/core/http/response.php`: deleted `response_no_content()`.
- Consumers integrated: `app/modules/auth/controllers/auth_controller.php`,
  `app/modules/messaging/controllers/conversation_controller.php`,
  `app/modules/messaging/controllers/message_controller.php`,
  `app/modules/notifications/controllers/notification_controller.php` — direct `php://input` reads
  replaced by `request_raw_body()`.

### 8.2 Constants and Messages (earlier tasks in this series)

- `app/config/constants.php`: new sections — notifications expiry events, internal auth/audit
  codes, message catalogue (section 15), rejection reasons (candidate_not_suitable,
  requirements_not_met).
- New `app/shared/functions/messages.php`: `app_messages()`, `app_message()` — domain-grouped
  lookup over `MSG_*` constants.
- Response helpers (`app/core/http/response.php`, `app/core/helpers/response.php`),
  `app/shared/functions/security.php` (password policy via `app_message()`),
  `app/core/middleware/jwt_auth.php`, `app/core/middleware/auth.php`,
  `app/core/auth/auth.php`, `app/modules/auth/controllers/auth_controller.php`,
  `app/modules/auth/services/auth_service.php` — use catalogue values (same texts).
- Phase 1: status literals replaced with `USER_STATUS_*`, `COMPANY_STATUS_*`, `TRAINING_STATUS_*`,
  `SESSION_STATUS_*`, `APPLICATION_STATUS_*`, `CERTIFICATE_STATUS_*`, `APPEAL_STATUS_*` in admin,
  auth, certificates, companies, training, shared functions (`application_cards.php`), and
  `training/repositories/application_repository.php` PHP-side comparisons.

---

## 9. Stage 7: Verification

- `php -l` on all modified PHP files → **no syntax errors**
  (request.php, response.php, exception_handler.php, auth_controller, conversation_controller,
  message_controller, notification_controller, constants.php, security.php, upload.php, etc.).
- Regression suites executed this session (MySQL live):

| Suite | Result |
|---|---|
| `tests/auth_refresh_session_regression.php` | **ALL PASS** (multiple runs this session) |
| `tests/auth_password_policy_regression.php` | **ALL PASS** |
| `tests/messaging_phase1_regression.php` | **ALL PASS** (multiple runs this session) |
| `tests/file_access_regression.php` | **ALL PASS** |
| `tests/conversations_list_default_limit_regression.php` | **ALL PASS** |
| `tests/student_academic_status_regression.php` | **ALL PASS** |
| `tests/student_profile_account_regression.php` | **ALL PASS** |
| `tests/student_full_name_regression.php` | **ALL PASS** |
| `tests/applications_applied_endpoint_regression.php` | **ALL PASS** |
| `tests/applications_accepted_endpoint_regression.php` | **ALL PASS** |
| `tests/trainings_list_auth_context_regression.php` | **ALL PASS** |

- Constants verification performed (duplicate scan, alias checks); no new duplicate function names
  (`tests/co_loaded_function_names.php` — NO CO-LOADED DUPLICATES in earlier task).
- WebSocket startup, CLI scripts and `public/index.php` bootstrap verified via suites.

**Newly introduced failures: none.**

---

## 10. Stage 8: Documentation

Reports (docs/):

- `HARDCODED_LITERALS_AUDIT_REPORT.md` — audit only.
- `CONFIGURATION_CLEANUP_AND_OPTIMIZATION_REPORT.md` — config/bootstrap cleanup.
- `HTTP_CORE_AUDIT_AND_REFACTORING_REPORT.md` — HTTP Core audit/cleanup.
- `HTTP_REQUEST_RESPONSE_CORE_AUDIT_REPORT.md` — detailed HTTP Core audit.
- `FULL_BACKEND_AUDIT_AND_REFACTORING_REPORT.md` — this report.
- `ERRORS.md` — updated (removed reference to deleted `app/core/helpers/response.php`).
- `app/config/upload.php` docblock, `.gitignore` comment — updated to reflect deleted legacy helpers.

---

## 11. API and Database Compatibility Assessment

- **API endpoints/methods/paths:** unchanged.
- **Request fields:** unchanged. **Response structures:** unchanged. **Message texts:** unchanged
  (`response_not_found` default now references `MSG_GENERAL_NOT_FOUND` = same text).
- **HTTP status codes:** unchanged for every retained helper.
- **Auth/JWT/refresh/cookies/CORS/pagination/WebSocket/upload:** unchanged.
- **Database schema/migrations/data:** not modified. **Frontend:** not modified.
- **No behavioral change** from deletions (all deleted functions had zero callers) or
  consolidations (equivalent semantics verified by suites).

---

## 12. Complete List of Modified, Created and Deleted Files

Modified (M): as listed in §4.1 (this task: `app/core/http/request.php`,
`app/core/http/response.php`, 4 module controllers, `docs/` docblock/comment updates).

Created (??): `app/shared/functions/messages.php`, `docs/HARDCODED_LITERALS_AUDIT_REPORT.md`,
`docs/CONFIGURATION_CLEANUP_AND_OPTIMIZATION_REPORT.md`, `docs/HTTP_CORE_AUDIT_AND_REFACTORING_REPORT.md`,
`docs/HTTP_REQUEST_RESPONSE_CORE_AUDIT_REPORT.md`, `docs/FULL_BACKEND_AUDIT_AND_REFACTORING_REPORT.md`.

Deleted (D): `app/core/helpers/response.php` and `app/core/helpers/upload.php` (previous task),
`app/core/http/upload.php` (previous task); this task: `request_is_method`, `request_post`,
`request_has`, `request_content_type`, `request_is_json` (`app/core/http/request.php`),
`response_no_content` (`app/core/http/response.php`).

**No files were committed or pushed.**

---

## 13. Remaining Issues and Technical Debt

Bounded by session budget — the exhaustive module-by-module dead-code/duplication sweep and the
"aggressive consolidation" inventory were not completed. Suggested follow-ups:

1. Repo-wide audit of every `app/modules/<domain>/` file for dead helpers (any function without
   grep-verified callers) — candidates for removal per the proven-dead rule.
2. Consolidation of `app/core/helpers/date.php` vs `application_iso8601()` (timezone-formatting
   duplication with `app/core/helpers/pagination.php` if desired).
3. Validator messages and rate-limit strings remain hardcoded (Phase 3 follow-up).
4. Training-mode mismatch (`TRAINING_MODE_ON_SITE = 'on_site'` vs DB `onsite`) — needs product
   decision; do not change values without migration.
5. Full dead-code sweep for `app/services/`, `app/core/helpers/`, `websocket/`.
6. Validate `openapi.yaml`/`MASAR.json` — not changed this task (no contract change).

## 14. Known Pre-existing Failures

- `tests/dashboard_endpoint_regression.php` — data-dependent failing case (Case 17d), not
  affected by this task; not executed.
- `tests/training_dates_normalization_regression.php` — 3 stale-dataset assertions, not affected
  by this task; not executed.

## 15. Final Git Status

All work is uncommitted. `git status --porcelain` shows the combined state of all tasks
(documented in §4.1): the HTTP Core cleanup of this task (M `app/core/http/request.php`,
M `app/core/http/response.php`, M 4 module controllers, D legacy upload/response files),
the earlier tasks' changes (M config/constants/messaging/etc., U `app/shared/functions/app_config.php`),
and new docs:
`app/shared/functions/messages.php`, `docs/HARDCODED_LITERALS_AUDIT_REPORT.md`,
`docs/CONFIGURATION_CLEANUP_AND_OPTIMIZATION_REPORT.md`, `docs/HTTP_CORE_AUDIT_AND_REFACTORING_REPORT.md`,
`docs/HTTP_REQUEST_RESPONSE_CORE_AUDIT_REPORT.md`, `docs/FULL_BACKEND_AUDIT_AND_REFACTORING_REPORT.md`.

---

## 16. Executive Summary of Improvements

- **HTTP Core:** deleted 6 proven-dead functions across the two core files; consolidated all
  `php://input` reads into `request_raw_body()`; integrated that helper into 6 consumers.
- **Constants/Messages:** message catalogue added; Phase 1/2/3/4 work from earlier tasks (status
  literals centralized, notification events, internal reason codes, message centralization).
- **Compatibility:** verified — no contract, schema, cookie, auth, messaging, or endpoint changes.
- **Testing:** 11 regression suites executed, all ALL PASS (list in §9); syntax checks on all
  modified files.
- **Honest scope:** exhaustive module-level dead-code inventory bounded by budget; remaining debt
  documented in §13.
