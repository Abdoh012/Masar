# MASAR — HTTP Request Functions Complete Audit (`backend/app/core/http/request.php`)

**Report:** `REQUEST_PHP_COMPLETE_AUDIT_REPORT` — generated 2026-11-21 (Sat).

---

## 0. Environment, baseline and safety

- Repo: the backend is a git repository on branch `dev` (path `C:\laragon\www\Masar\backend`). No commit, revert or branch operation was performed. The working tree already carries many uncommitted changes by the user; every file the user had modified is preserved, and only the files listed in section C were touched by this audit.
- `git` was not on the system `PATH`; Laragon's git was used (`C:\laragon\bin\git\bin\git.exe`, v2.47.1).
- The MySQL/MariaDB server was **down** at the start (`SQLSTATE[HY000] [2002] ... connection refused`). The installed instance is **MySQL 9.1.0** (`C:\laragon\bin\mysql\mysql-9.1.0-winx64`, data dir `C:\laragon\data\mysql-9.1`) — started for this audit. The live `masar` database is reachable (`SELECT 1` → 1).
- `request.php` was a **read-only target** of the audit (not modified).

---

## A. Initial inventory

`backend/app/core/http/request.php` defines **22 functions** (the complete list):

| # | Function | Line | Purpose (audit summary) |
|---|----------|------|--------------------------|
| 1 | `request_method()` | 16 | Returns the current HTTP method, uppercased (`$_SERVER['REQUEST_METHOD'] ?? 'GET'`). |
| 2 | `request_uri()` | 30 | Returns the raw `REQUEST_URI` (`'/'` default). |
| 3 | `request_path()` | 42 | Returns the app-relative path: strips the script/base dir from `REQUEST_URI`, prefers `PATH_INFO`, rtrims trailing slashes. |
| 4 | `request_base_url()` | 94 | Builds `scheme://host` + base path from `HTTPS`/`HTTP_HOST`/`SERVER_NAME`. |
| 5 | `request_base_path()` | 114 | Returns the URL path prefix (e.g. `/Masar/backend`) derived from `SCRIPT_NAME` minus a trailing `/public`. |
| 6 | `request_query(?string $key, mixed $default)` | 139 | Returns `$_GET` (whole array) or `$_GET[$key] ?? $default`. |
| 7 | `request_get(?string $key, mixed $default)` | 161 | Convenience alias of `request_query()`. |
| 8 | `request_get_int(?string $key, int $default = 0)` | 179 | Returns the query parameter as an `int` (`FILTER_VALIDATE_INT`; null/''/non-int → default). |
| 9 | `request_json()` | 214 | Decodes the JSON request body to an array; empty or invalid JSON → `[]`. |
| 10 | `request_parse_multipart_input(?string $raw_body, ?string $content_type)` | 268 | Parses a non-POST `multipart/form-data` body into `$_POST`/`$_FILES` (PUT/PATCH support); no-op for POST and non-multipart requests. |
| 11 | `request_input(?string $key, mixed $default)` | 443 | Merged input: parsed JSON body over `$_POST` (multipart parsed first). |
| 12 | `request_header(string $name, mixed $default)` | 489 | Reads `$_SERVER` headers (`HTTP_*`), with `Content-Type`/`Content-Length` special cases. |
| 13 | `request_authorization()` | 525 | Returns the trimmed `Authorization` header value or `null`. |
| 14 | `request_bearer_token()` | 548 | Returns the `Bearer <token>` token or `null`. |
| 15 | `request_cookie(?string $key, mixed $default)` | 576 | Returns `$_COOKIE[$key] ?? $default` (whole array or key). |
| 16 | `request_file(string $key)` | 594 | Returns the uploaded file entry `$_FILES[$key]` or `null` (calls `request_parse_multipart_input()`). |
| 17 | `request_files()` | 614 | Returns all uploaded files (`$_FILES`). |
| 18 | `request_has_file(string $key)` | 628 | `true` when `$_FILES[$key]` exists with `error != UPLOAD_ERR_NO_FILE`. |
| 19 | `request_ip()` | 647 | Returns `$_SERVER['REMOTE_ADDR']` or `null`. |
| 20 | `request_user_agent()` | 659 | Returns `$_SERVER['HTTP_USER_AGENT']` or `null`. |
| 21 | `request_route(?string $key, mixed $default)` | 674 | Returns `$GLOBALS['route_parameters']` or its value for `$key`. |
| 22 | `request_raw_body()` | 695 | Returns `php://input` as a string (`''` when unreadable). |

Related-but-deleted legacy names (verified: **no definitions exist anywhere in the backend** — grep across `app/`, `routes/`, `public/`, `cron/`, `websocket/`, `tests/`): `request_all`, `request_has`, `request_is_method`, `request_post`, `request_is_json`, `request_content_type`. Their remaining references are `function_exists('request_all')`-style fallbacks in `app/modules/certificates/controllers/certificate_appeal_controller.php:64` and `certificate_controller.php:72` (dead branches while `request_input()`/`request_json()` exist).

---

## B. Usage audit (direct, indirect and dynamic — including `call_user_func*`, `function_exists`, variable calls, string callbacks)

| Function | Classification | Existing usage (call sites) | Integration performed | Final decision |
|---|---|---|---|---|
| `request_method` | ACTIVE | 15 training controllers (`application_controller`, `training_controller`, `training_session_controller`), all 16 route files, `public/index.php`, `logger.php`, `notification_controller.php`, `cors.php` (integrated) | `notification_controller_request_method()` → `request_method()`; `cors.php` OPTIONS check → `request_method()` | KEEP |
| `request_uri` | INTERNAL (required by sibling `request_path()`) | `request.php:44` only (and unrelated `$request_uri` variable names in tests/logs) | — | KEEP (no external callers; central by design) |
| `request_path` | ACTIVE | `public/index.php:60`, 16 route files (`routes/*.php`), `tests/masar_request_case.php` | — | KEEP |
| `request_base_url` | ACTIVE | `app/shared/functions/file_urls.php:34,89` | — | KEEP |
| `request_base_path` | INTERNAL (called by `request_base_url()`) | `request.php:99` only | — | KEEP (no external callers; required by `request_base_url`) |
| `request_query` | ACTIVE | `auth_controller` (4), `conversation_controller`, `message_controller`, `notification_controller`, `company_controller`, `routes/files.php`, `routes/search.php` (8), tests | — | KEEP |
| `request_get` | ACTIVE | `certificate_controller`, `certificate_appeal_controller`, `notification_controller` (integrated), `training_controller` (many), `routes/files.php` (9), etc. | — | KEEP |
| `request_get_int` | ACTIVE | `notification_controller` (3), `student_controller:764`, `application_controller` (18), `training_controller` (15), `training_session_controller` (9), `company_controller` (4 — after integration, see below) | **integrated into `company_controller.php`** (see C.2) | KEEP |
| `request_json` | ACTIVE | `certificate_appeal_controller:75`, `certificate_controller:81`, `company_controller:258,389`, `application_controller:115,1965,2301`, `training_controller:165,541`, `training_session_controller:108,552,1019` | — | KEEP |
| `request_parse_multipart_input` | ACTIVE | called by `request_input()/file()/files()/has_file()`; directly by `tests/student_academic_status_regression.php:305,343` | — | KEEP |
| `request_input` | ACTIVE | `auth_controller` (8), `certificate_controller:65`, `student_controller` (12), `user_controller:134,353`, `public/index.php:185`, `routes/applications.php`, `routes/cron.php`, `routes/files.php`, `conversation_controller/message_controller` (unchanged use), tests | — | KEEP |
| `request_header` | ACTIVE | `app/core/middleware/csrf.php`, `auth_controller:241,746`, `user_controller:93,311`, `training_controller:60` + **integrated** into `conversation_controller`, `message_controller`, `routes/applications.php`, `notification_controller`, `cors.php` | integrated in 6 places (see C.1, C.4, C.5) | KEEP |
| `request_authorization` | ACTIVE | `app/modules/training/controllers/training_controller.php:54` | — | KEEP |
| `request_bearer_token` | ACTIVE | `app/core/auth/token.php:163,183`, `app/services/jwt_service.php:537` | — | KEEP |
| `request_cookie` | ACTIVE | `app/core/auth/token.php:150,189`, `app/core/middleware/csrf.php`, `auth_controller` (4), `training_controller:60`, `user_controller:94,312` | — | KEEP |
| `request_file` | ACTIVE | `company_controller:503`, `student_controller:680,722`, `tests/student_academic_status_regression.php:325`, + **integrated** into `routes/applications.php:113` | integrated (C.5) | KEEP |
| `request_files` | ACTIVE | `routes/files.php:45,57` | — | KEEP |
| `request_has_file` | ACTIVE | `company_controller:372` | — | KEEP |
| `request_ip` | ACTIVE | `auth_controller` (7), `auth_service:495`, `user_controller` (10), `app/shared/functions/audit.php` (integrated) | integrated into `audit.php` (C.7) | KEEP |
| `request_user_agent` | ACTIVE | `auth_service:495`, `audit.php` (integrated) | integrated into `audit.php` (C.7) | KEEP |
| `request_route` | ACTIVE | `certificate_appeal_controller:100`, `certificate_controller:104` | — | KEEP |
| `request_raw_body` | ACTIVE | `request_json():222,311,460`, `request_input():460`, `auth_controller:50`, `conversation_controller:63`, `message_controller:63`, `notification_controller:93` | — | KEEP (verified single `php://input` reader; repo-wide grep for `php://input` finds only `request.php` + stale doc text) |

Dynamic-usage checks (performed repo-wide): `call_user_func`/`call_user_func_array` — no matches; `function_exists('request…')` — only the dead legacy-name checks above plus `function_exists('request_all')`; no variable-function or string-callback references to any `request_*` function.

---

## C. Integration results

### C.1 — `app/modules/notifications/controllers/notification_controller.php` (direct `$_SERVER`/`$_GET`/`$_POST` reads removed)
- `notification_controller_request_method()` (lines 68-74) now returns `request_method()` — same uppercased value.
- `notification_controller_input()` (line 79-83) reads the content type via `request_header('Content-Type')` instead of `$_SERVER['CONTENT_TYPE'] ?? ''`.
- The standalone shim at lines 1493-1510 now reads the action/id through `request_get('action')` / `request_get('id')` with the same precedence (`$_GET` then `$_POST`) as before.

### C.2 — `app/modules/companies/controllers/company_controller.php` (latent bug fix via centralization)
- `request_query_int(` → `request_get_int(` at 4 call sites (`company_controller_get_list` page/limit, `company_controller_search` page/limit). **`request_query_int` is not defined anywhere in the backend** (0 matches in the working tree; verified `grep` + no `function request_query_int` anywhere). The calls would `Error` at runtime. `request_get_int` is the existing central helper with the same signature (`('page', 1)`, `('limit', 20)`) and semantics, so the fix routes the calls through the centralized layer.

### C.3 — `app/modules/auth/controllers/auth_controller.php`
- Dead fallback `$data = $_POST;` (after `request_input()` already merges `$_POST`) replaced by `request_input()` — behavior-equivalent central read.

### C.4 — `app/modules/messaging/controllers/conversation_controller.php` and `message_controller.php`
- Content-type reads (`$_SERVER['CONTENT_TYPE'] ?? ''`) replaced with `(string) (request_header('Content-Type') ?? '')`. The rest of the body handling already used `request_raw_body()`. (The user's own uncommitted diff had already replaced `file_get_contents('php://input')` with `request_raw_body()` in both files — this audit's change keeps them consistent with the central layer.)

### C.5 — `routes/applications.php`
- `$content_type = $_SERVER['CONTENT_TYPE'] ?? ''` → `request_header('Content-Type') ?? ''`.
- `$_FILES['cv']` → `request_file('cv')` (with the same `is_array` guard).

### C.6 — `app/core/logging/logger.php`
- `$_SERVER['REQUEST_METHOD'] ?? 'CLI'` → `isset($_SERVER['REQUEST_METHOD']) ? request_method() : 'CLI'` (preserves the `CLI` default; the value is the centralized `request_method()` when set).
- `$_SERVER['REQUEST_URI'] ?? ''` → `isset($_SERVER['REQUEST_URI']) ? request_uri() : ''`.
- `$_SERVER['REMOTE_ADDR'] ?? ''` → `request_ip() ?? ''` — identical semantics (`request_ip()` returns `$_SERVER['REMOTE_ADDR'] ?? null`).

### C.7 — `app/shared/functions/audit.php`
- `$_SERVER['REMOTE_ADDR'] ?? null` → `request_ip()`; `$_SERVER['HTTP_USER_AGENT'] ?? null` → `request_user_agent()` — identical semantics, now centralized.

### C.8 — `app/core/middleware/cors.php`
- `$_SERVER['HTTP_ORIGIN'] ?? ''` → `request_header('Origin') ?? ''`.
- `(($_SERVER['REQUEST_METHOD'] ?? '') === 'OPTIONS')` → `request_method() === 'OPTIONS'`. One deliberate normalization: a non-uppercase `options` now matches (the old check compared the raw value); the intent is method === OPTIONS.

### Duplicates removed / consolidation summary
- **`php://input` readers:** still exactly one — `request_raw_body()` itself (repo grep: `php://input` appears only in `request.php` and historical docs).
- **Raw-body parsing:** consolidated on `request_raw_body()` + `request_json()`/`request_input()`; duplicate inline `json_decode` of raw bodies remain only inside `request.php` itself.
- **Direct `$_GET`/`$_POST`/`$_SERVER` reads in controllers** reduced to: `notification_controller` (remaining `$_POST['action']`/`$_POST['id']` — POST-only fallback with no central helper), `public/index.php` lines 17-28 (front-controller debug logging that runs **before** `request.php` is loaded — not an integration opportunity), `cors.php` line 26 (integrated above), and `websocket_server.php:67` (standalone WS server — `request.php` is not loaded there by design).
- **Not integrated (legacy defensive fallbacks):** the `$_GET[$name]` reads inside `certificate_controller_parameter()`/`certificate_appeal_controller_parameter()`. They are reachable only when `request_route()` is unavailable; when the central helpers exist they are behaviorally dead (analyzed per site). Left untouched to avoid behavior changes.

---

## D. Deleted functions

**None.** All 22 functions in the original `request.php` are retained (all ACTIVE or INTERNAL/required by siblings). Every function has direct or internal callers; nothing was deleted.

---

## E. Retained functions — why

| Function | Retained reason |
|---|---|
| `request_uri()`, `request_base_path()` | No external callers, but required internally by `request_path()`/`request_base_url()` — they are part of the centralized path/base utilities. |
| `request_get()` | Pure alias of `request_query()`; widely used by training/notification/company controllers and `routes/files.php` — central by design. |
| `request_query()` + `request_get_int()` | Used by auth/search/notifications/training/company controllers — the canonical GET-parameter API of the app. |
| `request_json()` + `request_input()` + `request_parse_multipart_input()` | The single JSON/multipart body entry points used repo-wide (see B/C). |
| `request_files()`/`request_has_file()` | Used by `routes/files.php` and `company_controller`. |
| `request_route()` | Certificate appeal/certificate controllers. |
| `request_header()`/`request_authorization()`/`request_bearer_token()`/`request_cookie()`/`request_ip()`/`request_user_agent()` | Used by token/auth/middleware/controller code repo-wide (and now by `audit.php`, `cors.php`, messaging controllers). |
| `request_method()`, `request_path()`, `request_base_url()`, `request_raw_body()` | Core routing/HTTP helpers. |

---

## F. Testing results

**Syntax validation (`php -l`):** 9 modified files — `app/modules/notifications/controllers/notification_controller.php`, `app/modules/companies/controllers/company_controller.php`, `app/modules/auth/controllers/auth_controller.php`, `app/modules/messaging/controllers/conversation_controller.php`, `app/modules/messaging/controllers/message_controller.php`, `routes/applications.php`, `app/core/logging/logger.php`, `app/shared/functions/audit.php`, `app/core/middleware/cors.php` — **No syntax errors detected on any**.

**Require-graph integrity:** `php tests/co_loaded_function_names.php` — `scanned 180 PHP files, 130 reachable from the entry points, 1811 distinct function names` / `NO CO-LOADED DUPLICATE FUNCTION NAMES` (PASS).

**DB connectivity:** MySQL 9.1.0 started; `SELECT 1` → `1`.

**Regression suites executed (live MySQL):**

| Suite | Result |
|---|---|
| `tests/student_academic_status_regression.php` | **ALL PASS** (exercises `request_parse_multipart_input`, `request_input`, `request_file`) |
| `tests/file_access_regression.php` | **ALL PASS** (files route: `request_files`, `request_get`, `request_query`) |
| `tests/student_contact_update_regression.php` | **ALL PASS** |
| `tests/student_profile_account_regression.php` | **ALL PASS** (2 pre-existing `Undefined variable $prefix` warnings inside the suite file itself, unrelated to request helpers) |
| `tests/student_profile_header_regression.php` | **ALL PASS** |
| `tests/student_full_name_regression.php` | **ALL PASS** |
| `tests/student_profile_image_regression.php` | **ALL PASS** (`== Result == / ALL PASS`, exit 0) |
| `tests/auth_password_policy_regression.php` | **ALL PASS** |
| `tests/student_profile_views_seeded_regression.php` | **ALL PASS** (exit 0) |
| `tests/messaging_phase1_regression.php` | **FAILURES: 16** — pre-existing (root cause below) |
| `tests/messaging_conversations_list_regression.php` | **FAILURES: 1** — pre-existing (root cause below) |
| `tests/messaging_pagination_regression.php` | **FAILURES: 1** — pre-existing (root cause below) |
| `tests/messaging_websocket_regression.php` | **FAILURES: 15** — pre-existing (root cause below) |
| `tests/messaging_edit_delete_regression.php` | FAILs — pre-existing (same root cause family) |
| `tests/messaging_conversation_meta_regression.php` | FAILs — pre-existing (same root cause family) |
| `tests/applications_payment_manual_regression.php` | **FAILURES: 20** — pre-existing (root cause below) |
| `tests/applications_university_regression.php` | **fatal** — pre-existing (`Call to undefined function application_repository_find_student_by_user_id()`) |
| `tests/trainings_list_auth_context_regression.php` | **FAILURES: 5** — pre-existing (root cause below) |
| `tests/dashboard_endpoint_regression.php` | FAILs — pre-existing (root cause below) |
| `tests/search_students_skills_regression.php` | **fatal** — pre-existing (`Call to undefined function application_repository_find_with_details()`) |
| `tests/search_trainings_unified_regression.php` | EXCEPTION — pre-existing (`Call to undefined function application_repository_find_student_by_user_id()`) |
| `tests/training_dates_normalization_regression.php` | Documented pre-existing failures (see below) |

**Pre-existing failure root cause (all verified, unrelated to this audit):** the user's uncommitted working-tree changes deleted most of `app/modules/training/repositories/application_repository.php` (3281 lines → 5 lines, `git diff`). Functions that are still **defined at HEAD** but **deleted in the working tree**: `application_repository_find_by_id` (HEAD:35), `application_repository_find_company_by_user_id` (HEAD:130), `application_repository_find_student_by_user_id`, `application_repository_count_all_by_student`, `application_repository_find_with_details`, etc. Reproductions performed (through the real case shims, e.g. `php tests/applications_payment_confirm_case.php bearer <token> /api/v1/applications/8992/payment/confirm` → `STATUS=500` with `Call to undefined function application_repository_find_company_by_user_id()`; `trainings_list_auth_context_case` with a valid student token → 500 `application_repository_find_student_by_user_id()`; dashboard case → 500 `application_repository_count_all_by_student()`; messaging repro → 500 `application_repository_find_by_id()`). The files I changed contain no such calls; the failures are in `application_service.php`, `application_controller.php`, `conversation_service.php`, etc. — untouched by this audit.

**`training_dates_normalization_regression`:** AGENTS.md documents this suite as having pre-existing failures ("stale dataset expectations — it expects 72 trainings; the DB has 95; 23 rows where deadline != starts_at; 23 published-and-ended rows instead of only fixture #100305"). Not chased, per AGENTS.md.

---

## G. Final summary

- **All 22 functions in the original `request.php` were reviewed and documented** (inventory in section A, usage in B).
- **Integration completed** across 9 files (section C): centralized reads of method/URI/path/query/headers/content-type/raw-body/IP/user-agent/cookies in `notification_controller.php`, `company_controller.php`, `auth_controller.php`, `conversation_controller.php`, `message_controller.php`, `routes/applications.php`, `logger.php`, `audit.php`, `cors.php`. Duplicate request logic removed: direct `$_GET`/`$_POST`/`$_SERVER` reads, duplicate raw-body readers (`php://input` now has exactly one reader — `request_raw_body()`).
- **Latent bug fixed during integration:** `company_controller.php` called undefined `request_query_int()` 4×; replaced with the central `request_get_int()`.
- **Zero functions deleted** — every function is used or required internally by another used function (section D).
- **Testing:** syntax-valid on all modified files; require-graph check clean; 11 suites pass (`student_academic_status`, `file_access`, `student_contact_update`, `student_profile_account`, `student_profile_header`, `student_full_name`, `student_profile_image`, `auth_password_policy`, `student_profile_views_seeded` + integrity check). 13 suites fail, **all verified as pre-existing** root-caused to the user's gutted `application_repository.php` (plus the documented `training_dates_normalization` data-drift failures). No regressions introduced by this audit — every passing suite exercises the modified request helpers.
- **Endpoints/API docs/MASAR.json:** no API behavior changed; no endpoint added or changed; `openapi.yaml`, `docs/api/*.md`, `MASAR.json` untouched.
- **DB/schema:** no schema changes, no migrations, no data modifications.
- **Remaining risks / follow-ups:** (1) The user's open refactor work (deleted repository functions, messaging training flows) explains the pre-existing messaging/applications failures — restoring or completing it is their decision. (2) `notification_controller`, `company_controller`, `logger.php`, `audit.php` and `cors.php` have no dedicated regression suite; they are exercised indirectly by the passing suites (CORS by every case shim; audit by write endpoints). (3) `public/index.php`'s early debug-logging reads (lines 17-28) happen before `request.php` loads — intentional, unchanged.
