# Errors Core Full Usage & Integration Report (Deep Integration Pass 2)

**Scope:** `backend/app/core/errors/error_handler.php` + `backend/app/core/errors/exception_handler.php`
**Goal:** make the entire MASAR backend consistently use the Errors Core for error handling instead of duplicated, manually implemented, or inconsistent logic.
**Date:** 2026-11-22

**No frontend, database, schema, migration, or API contract changes were made.**

---

## 1. Errors Core Inventory

### 1.1 `app/core/errors/error_handler.php` (6 functions)

| Function | Purpose | Parameters | Returns | Classification |
|---|---|---|---|---|
| `masar_error_handler(int $severity, string $message, string $file, int $line)` | Converts PHP errors into `ErrorException`s; respects `error_reporting()`. Registered via `set_error_handler('masar_error_handler')` in `register_error_handler()`. | severity, message, file, line | `bool` (false when not in error_reporting scope) | **Global Handler / Callback** — registered as the global PHP error handler in the HTTP path via `register_error_handler()` (public/index.php:52); used by PHP runtime, not by name elsewhere. |
| `register_error_handler(): void` | Registers `masar_error_handler` globally. | — | `void` | **Already Integrated** — public/index.php:52. |
| `restore_error_handler_safe(): void` | Restores the previous PHP error handler. | — | `void` | **Not Applicable** — zero callers (retained; see §7). |
| `error_is_production(): bool` | Returns true when environment is production OR debug is off (reads `$app_config['environment']`/`$app_config['debug']`). | — | `bool` | **Internal Helper** — used by `error_safe_message()`; no external callers. |
| `error_safe_message(Throwable): string` | Production: `'An internal server error occurred.'`; else trimmed message or `'An unexpected error occurred.'`. | exception | `string` | **Already Integrated** — used by `masar_exception_handler` and `masar_shutdown_handler`. |
| `error_details(Throwable): array` | Builds `{type, message, file, line, trace}` for logging. | exception | `array` | **Integrated (new this task)** — used by `logger_exception` (`app/core/logging/logger.php:290`) — `logger_exception` now builds its exception context via `error_details($exception)` instead of an inline copy; identical shape, no info lost. |

### 1.2 `app/core/errors/exception_handler.php` (4 functions + 4 exception classes)

| Function | Purpose | Parameters | Returns | Classification |
|---|---|---|---|---|
| `masar_exception_handler(Throwable): void` | Entry point for uncaught exceptions: logs via `logger_exception()`, maps status via `exception_status_code()`, emits JSON error via `response_server_error()`/`response_error()`. | exception | `void` | **Already Integrated** — registered via `set_exception_handler` in `register_exception_handler()` (public/index.php:53). |
| `register_exception_handler(): void` | Registers `masar_exception_handler` + `register_shutdown_function('masar_shutdown_handler')`. | — | `void` | **Already Integrated** — public/index.php:53. |
| `masar_shutdown_handler(): void` | Reads `error_get_last()`; on fatal error types logs via `logger_exception()` and emits `response_server_error(error_safe_message(...))` if headers not sent. | — | `void` | **Already Integrated** — registered via `register_shutdown_function` (exception_handler.php:95-96); invoked by PHP on shutdown. |
| `exception_status_code(Throwable): int` | Maps exception types to HTTP status: `HttpException→getStatusCode()`, `InvalidArgumentException→422`, `UnauthorizedException→401`, `ForbiddenException→403`, `NotFoundException→404`, else `500`. | exception | `int` | **Already Integrated** — used by `masar_exception_handler` (exception_handler.php:49); no external callers. |

Exception classes (defined in `exception_handler.php`): `HttpException` (base, with `getStatusCode()`), `UnauthorizedException` (401), `ForbiddenException` (403), `NotFoundException` (404).

## 2. Integration Matrix

| Function | Classification | Where it should be used | Files modified |
|---|---|---|---|
| `masar_error_handler` | Global Handler / Callback | Registered as global PHP error handler in HTTP path (`public/index.php:52`); used by PHP runtime. | none |
| `register_error_handler` | Already Integrated | `public/index.php:52` — correct central registration flow. | none |
| `restore_error_handler_safe` | Not Applicable | No legitimate use case found (0 callers). Retained. | none |
| `error_is_production` | Internal Helper | Used by `error_safe_message` (internal chain). | none |
| `error_safe_message` | Already Integrated | `masar_exception_handler`, `masar_shutdown_handler`. | none |
| `error_details` | Integrated (new) | `logger_exception` (`app/core/logging/logger.php:290`) — replaced inline exception-context builder; behavior identical (same keys: `type`, `message`, `file`, `line`, `trace`). | `app/core/logging/logger.php` |
| `masar_exception_handler` | Already Integrated | Registered via `set_exception_handler` (`public/index.php:53`). | none |
| `register_exception_handler` | Already Integrated | `public/index.php:53`. | none |
| `masar_shutdown_handler` | Already Integrated | Registered via `register_shutdown_function`; PHP runtime on fatal errors. | none |
| `exception_status_code` | Already Integrated | `masar_exception_handler` (exception_handler.php:49). | none |
| `HttpException` / `UnauthorizedException` / `ForbiddenException` / `NotFoundException` | Not Applicable | 0 external callers; retained as central exception API for future use. Existing application exceptions (`RuntimeException`, `InvalidArgumentException`, `ErrorException`) were NOT converted: converting (e.g., `RuntimeException` → `NotFoundException`) would change HTTP behavior (500 → 4xx) — not permitted without justification. | none |

## 3. Files Modified

**1 file modified in this task (phase 2 — deep integration):**

- `app/core/logging/logger.php` — added `require_once __DIR__ . '/../errors/error_handler.php';` and changed `logger_exception()` to build its exception context via `error_details($exception)` instead of an inline copy of the details array. Behavior preserved: the logged structure is identical (`{'exception': {'type','message','file','line','trace'}, 'context': {...}}`).

**No other files were modified** — the deep recursive scan found no other genuine duplicates or integration opportunities.

## 4. Remaining Manual Error Handling (intentionally retained)

These are NOT Errors Core duplicates; they are intentional application behavior that must be preserved:

| Pattern | Location (samples) | Why retained |
|---|---|---|
| `try/catch (Throwable $e)` | `app/modules/admin/controllers/*` (12+ files), `app/core/cron/runner.php`, `app/core/database/query.php` | Each catch block serves a specific purpose: domain translation to error responses, transaction rollback, optional resource cleanup, graceful degradation. Replacing them with Errors Core functions would change behavior. |
| `catch (PDOException)` | Various repositories (`app/modules/*/repositories/*`) | PDO-specific handling (e.g., deadlock/lock-wait retries, constraint handling). |
| Manual `response_error`/`response_success` in business flows | Many services/controllers | Business-level result codes (e.g., 404 for business-not-found, 409 for duplicate emails) — distinct from global error handling. |
| `error_reporting()` check | `app/core/errors/error_handler.php:30` | Core implementation. |
| `throw new RuntimeException(...)` / `throw new InvalidArgumentException(...)` / `throw new ErrorException(...)` | ~100 sites across `app/` | Domain exceptions with business semantics. Converting to `HttpException`/`UnauthorizedException`/`ForbiddenException`/`NotFoundException` would change HTTP status mapping (e.g., `RuntimeException` currently maps to 500) — behavior change, not permitted without justification. |
| `websocket_server.php:706, 835` (`catch (Throwable $exception)`) | `app/modules/messaging/websocket/websocket_server.php` | WS connection/message handling — WS protocol behavior; the Errors Core is HTTP-specific (`masar_exception_handler` emits `response_*` JSON). |
| `cron/runner.php:126` (`catch (Throwable $exception)`) | `app/core/cron/runner.php` | Job execution error handling — intentional per-job failure handling. |

## 5. Registration and Initialization

| Entry Point | File | Registration | Notes |
|---|---|---|---|
| HTTP | `public/index.php` | `require_once app/core/errors/error_handler.php` (line 46) + `require_once app/core/errors/exception_handler.php` (line 47) + `register_error_handler()` (52) + `register_exception_handler()` (53) | Correct order: requires precede registration; `security_apply_http_headers()` runs right after. |
| CLI / Cron | — | none | Cron scripts and seeders are standalone; global handlers are not registered there. Documented as Not Applicable (HTTP-only context). |
| WebSocket | `app/modules/messaging/websocket/websocket_server.php` | none | Standalone non-HTTP context; no error handler registration (Errors Core is HTTP-specific). |

## 6. Function Usage Summary (final, reconciled)

**`error_handler.php` — 6 functions:**
- Already Integrated: `register_error_handler`, `error_safe_message`, `error_details` = 3
- Global Handler / Callback: `masar_error_handler` = 1
- Internal Helpers: `error_is_production` = 1
- Not Applicable: `restore_error_handler_safe` = 1
- Sum: 3 + 1 + 1 + 1 = 6 ✓

**`exception_handler.php` — 4 functions:**
- Already Integrated: `masar_exception_handler`, `register_exception_handler`, `masar_shutdown_handler`, `exception_status_code` = 4
- Sum: 4 ✓

**Grand totals:**
- Functions (excluding classes): `error_handler.php` 6 + `exception_handler.php` 4 = **10 total**
  - Already Integrated: 3 + 4 = **7**
  - Global Handler / Callback: **1** (`masar_error_handler`)
  - Internal Helpers: **1** (`error_is_production`)
  - Not Applicable: **1** (`restore_error_handler_safe`)
  - Sum: 7 + 1 + 1 + 1 = 10 ✓
- Exception classes: **4** (`HttpException`, `UnauthorizedException`, `ForbiddenException`, `NotFoundException`) — Not Applicable (0 external callers).

**Applicable functions correctly integrated: 7** of 7 applicable + 4 classes (all intentionally unused API).

## 7. Final Status

- Full recursive scan performed across `app/`, `routes/`, `public/`, `cron/` (all PHP files, excluding vendor/storage/tests/seeders).
- All applicable Errors Core functions are integrated at their call sites: global PHP error handler (`masar_error_handler` via `register_error_handler`) and exception handler (`masar_exception_handler` + `masar_shutdown_handler` via `set_exception_handler`/`register_shutdown_function`) are registered in `public/index.php` (HTTP entry point); exception→status mapping (`exception_status_code`) used by `masar_exception_handler`; safe messages (`error_safe_message`) used by exception handler + shutdown handler.
- Duplicated error-handling implementations replaced (new this task): **`error_details()`** — integrated into `logger_exception` (`app/core/logging/logger.php:290`).
- Remaining integration opportunities: none new — `restore_error_handler_safe` (0 callers), the 4 exception classes (0 callers), and intentional domain catches (retained, see §4).
- **Actual code changes made this task: YES** — `app/core/logging/logger.php` (require + `error_details` integration).
- No frontend, database schema, migration, API contract, or business behavior changes were introduced.
- No tests were run (per instruction); verification was source-level inspection + smoke test (`error_details` output verified: `{"type":"RuntimeException","message":"smoke","file":"...","line":7,"trace":"#0 {main}"}`).
