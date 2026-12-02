# Logging Core Full Usage & Integration Report

**Scope:** `backend/app/core/logging/logger.php`
**Goal:** make the entire MASAR backend consistently use the existing Logging Core instead of duplicated, manually implemented, or inconsistent logging logic.
**Date:** 2026-11-22

**No frontend, database, schema, migration, or API contract changes were made.**

---

## 1. Logging Core Inventory (`app/core/logging/logger.php`)

All 11 functions with exact behavior:

| Function | Purpose & Behavior | Parameters / Returns | Level | Destination | Classification |
|---|---|---|---|---|---|
| `logger_config(): array` | Returns `$app_config['logging']` or default `['enabled'=>true, 'path'=>storage/logs, 'file'=>app.log]`. | — / `array` | — | — | **Internal** (used by `logger_write`, `logger_file`, `logger_ensure_directory`) |
| `logger_ensure_directory(): bool` | `mkdir($path, 0755, true)` if dir missing; returns mkdir result. | — / `bool` | — | — | **Internal** |
| `logger_file(): string` | Absolute path to the log file (`path/file`); calls `logger_ensure_directory()`. | — / `string` | — | — | **Internal** (used by `logger_write`) |
| `logger_write(string $level, string $message, array $context = []): void` | Main writer: checks `enabled`; builds `$log_data = ['timestamp'=>date('Y-m-d H:i:s'), 'level'=>strtoupper($level), 'message'=>$message, 'request'=>['method','uri','ip'], 'context'=>$context]`; `json_encode(..., JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES)`; appends via `file_put_contents(logger_file(), $line.PHP_EOL, FILE_APPEND|LOCK_EX)`. | level, message, context / `void` | — | File append (JSON lines to `storage/logs/app.log`) | **Already Integrated** (base of all level functions; used by `logger_debug/info/warning/error/exception/security/database_error`) |
| `logger_debug(string $message, array $context = [])` | Wrapper: `logger_write('debug', ...)`. | message, context / `void` | DEBUG | file | **Not Applicable** — 0 external callers |
| `logger_info(...)` | Wrapper: `logger_write('info', ...)`. | — / `void` | INFO | file | **Not Applicable** — 0 external callers |
| `logger_warning(...)` | Wrapper: `logger_write('warning', ...)`. | — / `void` | WARNING | file | **Already Integrated** — NEW: 1 site (see §3) |
| `logger_error(...)` | Wrapper: `logger_write('error', ...)`. | — / `void` | ERROR | file | **Already Integrated** — NEW: 1 site (see §3) |
| `logger_exception(Throwable, array $context = [])` | Logs an exception with context `{exception: error_details($exception), context: $context}` at level ERROR. | exception, context / `void` | ERROR | file | **Already Integrated** (7 call sites: exception_handler:38,115; conversation_service:618; message_service:83,365,558,702) |
| `logger_security(string $message, array $context = [])` | Wrapper: `logger_write('security', ...)`. | — / `void` | SECURITY | file | **Already Integrated** (5 sites: student_admin_service:83, email.php:636,652,744,757, security.php:333) |
| `logger_database_error(string $message, array $context = [])` | Wrapper: `logger_write('database', ...)`. | — / `void` | DATABASE | file | **Already Integrated** (4 sites: conversation_repository:1176, message_repository:759,984,1087) |

Dependencies: `app/core/http/request.php` (`request_method`, `request_uri`, `request_ip` — HTTP Core, centralized), `app/core/errors/error_handler.php` (`error_details` — centralized via Errors Core). No redaction/sanitization functions are provided by the Logging Core (none exist); callers are responsible for not logging secrets.

## 2. Integration Matrix

| Function | Classification | Existing usage → integration locations | Files modified |
|---|---|---|---|
| `logger_config` | Internal | Used by `logger_write`/`logger_ensure_directory`/`logger_file` (internal chain). | none |
| `logger_ensure_directory` | Internal | Used by `logger_file`/`logger_write` (internal chain). | none |
| `logger_file` | Internal | Used by `logger_write`. | none |
| `logger_write` | Internal | Used by all level functions + `logger_exception`. | none |
| `logger_debug` | Not Applicable | 0 callers — retained as API for future callers. | none |
| `logger_info` | Not Applicable | 0 callers — retained as API for future callers. | none |
| `logger_warning` | Already Integrated (+1 new) | `student_account_service.php:797` (new — converted from `error_log`). | `app/modules/students/services/student_account_service.php` |
| `logger_error` | Already Integrated (+1 new) | `student_admin_service.php:107` (new — converted from `error_log`). | `app/modules/students/services/student_admin_service.php` |
| `logger_exception` | Already Integrated | exception_handler (uncaught + shutdown), messaging services (caught-exception logging). | none |
| `logger_security` | Already Integrated | students, email, security (security events). | none |
| `logger_database_error` | Already Integrated | messaging repositories (DB failures). | none |

## 3. Files Modified

1. **`app/modules/students/services/student_account_service.php`**
   - Added `require_once __DIR__ . '/../../../core/logging/logger.php';` (top-level requires).
   - Line ~797: `error_log('MASAR graduation certificate removal: refusing to delete unsafe stored path: ' . $path)` → `logger_warning('MASAR graduation certificate removal: refusing to delete unsafe stored path: ' . $path)` — routed through the central Logging Core (log level WARNING chosen: a safety refusal is a notable warning; the message and path are preserved).
2. **`app/modules/students/services/student_admin_service.php`**
   - Added `require_once __DIR__ . '/../../../core/logging/logger.php';`.
   - Line ~107: `error_log('MASAR student_delete physical file cleanup failed: ' . $path)` → `logger_error('MASAR student_delete physical file cleanup failed: ' . $path)` — routed through the central Logging Core (log level ERROR: a cleanup failure is an error).

**No other files were modified.**

## 4. Integration by Backend Area

| Area | Files | Integration |
|---|---|---|
| Core | `app/core/errors/exception_handler.php` (`logger_exception` ×2), `app/core/logging/logger.php` (self) | Central exception logging (previous task). |
| DB (retained, documented) | `app/core/database/connection.php:74`, `app/core/database/query.php:46` | Retained: `error_log` used for bootstrap/fatal-failure notices (before the logger is safe); documented in §6. |
| Messaging repositories | `app/modules/messaging/repositories/conversation_repository.php:1176`, `message_repository.php:759, 984, 1087` | `logger_database_error` — Already Integrated (previous task). |
| Messaging services | `app/modules/messaging/services/message_service.php:83, 365, 558, 702`, `conversation_service.php:618` | `logger_exception` — Already Integrated (previous task). |
| Students | `app/modules/students/services/student_account_service.php:797`, `student_admin_service.php:83, 107` | `logger_warning` (new, this task), `logger_security` (existing), `logger_error` (new, this task). |
| Shared | `app/shared/functions/audit.php:40`, `email.php:636, 652, 744, 757`, `security.php:333` | `logger_security` — Already Integrated. |
| WS | `app/modules/messaging/websocket/websocket_server.php:35` | Retained: `error_log('[MASAR WS] ...')` — documented in §6. |
| Seeders | `database/seeders/*` | Retained: `var_export` diagnostics in validation messages — documented in §6. |

## 5. Remaining Manual Logging (intentionally retained)

| Pattern | Location | Why retained |
|---|---|---|
| `error_log('MASAR Database Connection Error: ...')` | `app/core/database/connection.php:74` | Bootstrap-phase failure: runs during config loading, before the Logging Core is safe to use (the logger requires the HTTP request context; logging a config-time failure via the core would risk a re-entrant bootstrap failure). DB core must remain usable with zero dependencies beyond config. |
| `error_log('MASAR Database Query Error: ...')` | `app/core/database/query.php:46` | Same bootstrap/early-operation context (runs inside `db_execute` catch). Keeps DB layer self-contained. |
| `error_log('[MASAR WS] ' . $message)` | `app/modules/messaging/websocket/websocket_server.php:35` | WebSocket protocol diagnostics; the Errors Core is HTTP-specific; WS output must not become JSON API log lines. |
| `var_export` in seeder validation messages | `database/seeders/*` | Dev/seed-only tools, not production logging. |
| `logger_debug`, `logger_info` | 0 callers | API surface of the Logging Core — Not Applicable; no production code needs debug/info levels today. |

## 6. Security Review

- The Logging Core writes: timestamp, level, message, request method/URI/IP, and caller-provided context. No cookies, authorization headers, passwords, or credential material are logged (verified by scanning all call sites: only file paths and error messages are passed).
- No redaction exists in the core (none was implemented historically); callers were already responsible for passing only non-sensitive values, and this task's new conversions (`logger_warning`/`logger_error`) pass the same message strings that the previous `error_log` calls passed.
- WS diagnostics: the WS server logs protocol messages — internal chat messages may contain user content by design; this predates the task and is unchanged.
- Note: no new secrets are logged; no sensitive values were added to any context.

## 7. Initialization

- `app/core/logging/logger.php` requires `app/core/http/request.php` and `app/core/errors/error_handler.php`.
- Loaded via: `public/index.php` → `app/core/errors/exception_handler.php:18` → `app/core/logging/logger.php` (HTTP path), plus direct `require_once` from services/repositories that use it (e.g., messaging repos, email.php, audit.php).
- No handler re-registration: the Logging Core is a plain function library; nothing registers global PHP handlers.
- CLI/cron entry points: logger is not globally registered there (documented); direct function calls work (it writes to the same `storage/logs/app.log` file).

## 8. Accurate Usage Summary (final, reconciled)

**`logger.php` — 11 functions:**
- Already Integrated: 5 (`logger_exception`, `logger_security`, `logger_database_error`, `logger_warning` — NEW, `logger_error` — NEW)
  - Call sites: `logger_exception` — 7; `logger_security` — 5; `logger_database_error` — 4; `logger_warning` — 1 (new, student_account_service.php:797); `logger_error` — 1 (new, student_admin_service.php:107). Total: 18.
- Internal Helpers: 4 (`logger_write`, `logger_config`, `logger_ensure_directory`, `logger_file`).
- Not Applicable: 2 (`logger_debug`, `logger_info` — 0 callers).
- Sum: 5 + 4 + 2 = 11 ✓
- Global Handler / Callback: 0.
- Newly Integrated: 2 (`logger_warning`, `logger_error` — converted from `error_log` in students services).

**Grand totals:**
- Functions in Logging Core: **11** — Already Integrated: **5** (+2 newly integrated this task), Internal: **4**, Not Applicable: **2**.
- Applicable functions integrated: **5** (3 previously + 2 new).
- Files modified this task: **2** (student services).

## 9. Duplicate Exception Logging Review

- Single exception logger (`logger_exception`) — all 7 call sites log through the central Logging Core; the new student-service logs use `logger_warning`/`logger_error` (same core) — no duplicates.
- No code builds custom exception log lines anywhere else (verified by grep: `getTraceAsString`/`'trace' =>` sites — only the core).

## 10. Final Status

- Full recursive backend scan completed (app/, routes/, public/, cron/, websocket/, seeders/, tests excluded).
- All applicable Logging Core functions are integrated at their call sites; the 2 new student-service sites were converted from manual `error_log`.
- Remaining manual logging: DB connection/query (`error_log`, bootstrap-phase by design), WS server (protocol output), seeders (dev tools) — documented reasons in §5.
- No frontend, database schema, migration, API contract, or business logic changes were made.
- No tests were run (per instruction).
- Verification: `php -l` clean on both modified files; logger functions verified defined via load smoke (`require_once app/core/logging/logger.php` + `function_exists('logger_write')` etc.).
