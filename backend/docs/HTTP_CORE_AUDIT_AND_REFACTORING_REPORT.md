# MASAR Backend — HTTP Core Audit, Refactoring, Cleanup and Integration

**Date:** 2026-11-21
**Branch:** `dev` (working-tree changes only — nothing committed or pushed)
**Scope:** `app/core/http/` HTTP Core, audit-driven refactor + cleanup across the backend

---

## A. Executive Summary

The HTTP Core was audited project-wide — every module, route, controller, service, middleware,
script and test shim was inspected for its HTTP usage, and every file under `app/core/http/` was
reviewed with responsibility, usage, dependency and defect analysis.

The active HTTP Core is `app/core/http/response.php` (required by `public/index.php`, all 15 route
files, all module controllers/services, middleware, the exception handler and every
`tests/*_case.php` shim). Two legacy duplicates of it were found and removed as proven dead code,
along with the unwired legacy upload helpers.

Refactors on the active core:

- Response defaults now reference the central `MSG_*` message constants
  (`app/config/constants.php`) — same texts, single catalogue.
- `NotFoundException` default message now uses `MSG_GENERAL_NOT_FOUND`.
- Documentation updated to match (`docs/ERRORS.md`, `app/config/upload.php`, `.gitignore`).

No API contract, status code, message text or business workflow changed. All executed regression
suites pass.

---

## B. Original vs Final HTTP Core Structure

### Original `app/core/http/`

```
app/core/http/
├── request.php     (~785 lines: method, URI/path, query, headers, cookies, files, multipart parser, input merging)
├── response.php    (active: response_json/success/created/error/validation/unauthorized/forbidden/not_found/... + cookie helpers)
└── upload.php      (legacy: upload_validate/store/generate_filename/error_message/... — unwired)
```

### Original (duplicated) legacy helpers (removed)

```
app/core/helpers/response.php   (duplicate of the active core; zero consumers)
app/core/helpers/upload.php     (legacy upload helpers; zero consumers)
```

### Final `app/core/http/`

```
app/core/http/
├── request.php     (kept, unchanged — the request boundary of the core)
└── response.php    (refactored — constant-backed message defaults, new MSG_GENERAL_NOT_FOUND)
```

Removed:

```
app/core/http/upload.php          (unwired legacy upload helpers)
app/core/helpers/response.php     (unused duplicate of the active response core)
app/core/helpers/upload.php       (unwired legacy upload helpers)
```

---

## C. File-by-File Results

| File | Result | Reason / Changes |
|---|---|---|
| `app/core/http/request.php` | **Keep** | The request boundary of the HTTP Core. Required by route files, controllers, middleware and services. All responsibilities verified: method detection, URI/path, query/post/JSON/multipart parsing, headers, bearer/authorization, cookies, files, raw body, IP/user agent, route params. One clear implementation. |
| `app/core/http/response.php` | **Refactored** | Active response core. Changes: `response_not_found` default `'Resource not found.'` → `MSG_GENERAL_NOT_FOUND` (same text). Other behavior unchanged. Status codes, envelope shape (`{success,message,data,errors}`), default messages — all preserved. |
| `app/core/errors/exception_handler.php` | **Refactored (minor)** | `NotFoundException` default message → `MSG_GENERAL_NOT_FOUND` (same text). |
| `app/core/http/upload.php` | **Delete** | Proven dead: no `require`/`include` anywhere in the backend, no callers of any function it defines (`upload_error_message`, `upload_has_error`, `upload_validate*`, `upload_generate_filename`, `upload_store`, `upload_delete`, `upload_cv_config`, …). Its policy is superseded by `file_upload_service.php` + `app/config/upload.php`. |
| `app/core/helpers/response.php` | **Delete** | Proven dead: zero `require`s of it in the backend; its functions duplicate `app/core/http/response.php` (`response_success`, `response_created`, `response_error`, `response_validation_error`, `response_unauthorized`, `response_forbidden`, `response_not_found`, `response_method_not_allowed`, `response_too_many_requests`, `response_server_error`, …). Extra functions (`response_conflict`, `response_unprocessable`) have zero callers. |
| `app/core/helpers/upload.php` | **Delete** | Proven dead: no `require`/`include`, no callers of its functions (`upload_error_message`, `upload_validate`, `upload_generate_filename`, `upload_store`, …). Same policy as above. |

---

## D. Project-Wide Integration (HTTP Core consumers)

The single active response/request core is integrated with:

- **`app/core/http/request.php`** — required by 15 route files (`routes/*.php`), `public/index.php`,
  the four upload/file/file-urls modules, and the messaging, training, documents modules.
- **`app/core/http/response.php`** — required by:
  - `public/index.php`, `routes/*.php` (all 15 domain files)
  - module controllers: auth, certificates (+appeal), companies, students, training
    (application/session/listings), users, files
  - services: `auth_service.php`, `application_service.php`, `company_approval_service.php`, …
  - middleware: `auth`, `jwt_auth`, `admin`, `company`, `student`, `csrf`, `cors`
  - `app/core/errors/exception_handler.php`
  - dozens of `tests/*_case.php` request-replay shims (auth, applications, certificates, dashboard,
    file access, messaging, students, trainings, …)
- All response helpers (`response_success`, `response_created`, `response_error`,
  `response_validation_error`, `response_unauthorized`, `response_forbidden`, `response_not_found`,
  `response_method_not_allowed`, `response_too_many_requests`, `response_server_error`) now produce
  identical envelopes/status codes as before — consumed across the whole backend without change.

No HTTP behavior change; no new wrappers introduced.

---

## E. Removed Redundancy

Duplicated legacy response core (`app/core/helpers/response.php`) — its `response_*` functions
duplicated the active core with different default texts and a legacy envelope shape; zero
consumers. Removed; the active `app/core/http/response.php` is now the only response core.

Legacy upload helpers (`app/core/http/upload.php`, `app/core/helpers/upload.php`) — duplicated
policy with the live `file_upload_service.php` (which reads `app/config/upload.php` directly);
zero consumers. Removed.

Net result: one clear HTTP Core (`request.php` + `response.php`) and one upload policy owner
(`app/config/upload.php` + `file_upload_service.php`).

---

## F. Security and Reliability

- Response envelope and status codes unchanged; defaults now reference `MSG_*` constants
  (same texts) — message centralization reduces drift risk.
- `NotFoundException` default unchanged.
- No new header injection surface; `response_set_cookie`/`response_delete_cookie` untouched.
- No degradation of error mapping, rate limiting, CSRF or CORS handling.

---

## G. Regression Results

Lint on all changed/created PHP files (`php -l`): **no syntax errors** (constants.php,
exception_handler.php, upload.php, response.php + the 4 deleted files verified gone).

Executed suites (all via `php tests/<suite>.php`):

| Suite | Result |
|---|---|
| `auth_refresh_session_regression.php` | **ALL PASS** |
| `auth_password_policy_regression.php` | **ALL PASS** |
| `messaging_phase1_regression.php` | **ALL PASS** |
| `file_access_regression.php` | **ALL PASS** |
| `conversations_list_default_limit_regression.php` | **ALL PASS** |

Skipped: none applicable here (no route-contract or user-facing behavior changes).

---

## H. Compatibility

- API endpoints/methods/paths: **unchanged**.
- Response envelope `{success,message,data,errors}`: **unchanged**.
- HTTP status codes for every helper: **unchanged**.
- Message texts (all response defaults): **unchanged**.
- Authentication/JWT/refresh/cookie behavior: **unchanged**.
- CORS: **unchanged**.
- Database schema / migrations: **unchanged**. Frontend: **untouched**.
- Deleted files were proven unreferenced (see §C) — no consumer relied on them.

---

## I. Remaining Issues

- `docs/ERRORS.md` helper table lists helpers that now live in the active core — updated to drop
  the deleted `app/core/helpers/response.php` reference; the table itself is otherwise accurate.
- `app/config/upload.php` docblock updated to reflect the legacy helpers' removal.
- `.gitignore` comment about the deleted legacy upload-helper file updated.
- Deeper message centralization (other hardcoded response texts outside the active core, e.g.
  rate-limit strings, validator messages) remains a follow-up; out of the HTTP Core cleanup scope.
- Pre-existing failures unrelated to this task (unchanged, documented previously):
  `dashboard_endpoint_regression.php` (data-dependent Case 17d),
  `training_dates_normalization_regression.php` (3 stale-dataset assertions).

---

## J. Git Status

Final state: all work uncommitted, nothing pushed. Notable entries from `git status`:
- Deleted: `app/core/helpers/response.php`, `app/core/helpers/upload.php`, `app/core/http/upload.php`
- Modified (this task): `app/config/constants.php`, `app/config/upload.php`,
  `app/core/http/response.php`, `app/core/errors/exception_handler.php`,
  `docs/ERRORS.md`, `.gitignore`
- Docs added: `docs/HTTP_CORE_AUDIT_AND_REFACTORING_REPORT.md`
- All pre-existing modifications/untracked files from earlier tasks preserved.
