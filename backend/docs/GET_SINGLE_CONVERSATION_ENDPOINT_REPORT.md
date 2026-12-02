# GET Single Conversation Endpoint — Implementation Report

Endpoint added: `GET /api/v1/conversations/{conversation_id}`

Scope: backend only. No frontend, schema, migration, index, seed or data changes were made.

---

## A. Endpoint Implementation

| Item | Value |
| ---- | ----- |
| Method | `GET` |
| Path | `/api/v1/conversations/{conversation_id}` |
| Route file | `routes/messaging.php` |
| Controller | `conversation_controller_show()` in `app/modules/messaging/controllers/conversation_controller.php` |
| Service | `conversation_service_find()` in `app/modules/messaging/services/conversation_service.php` |
| Repository | `conversation_repository_find_details_for_user()` in `app/modules/messaging/repositories/conversation_repository.php` |
| Success message | `Conversation retrieved successfully.` |
| Response `data` | One conversation object (same shape as one `items` entry of `GET /conversations`) |

### Route registration

`routes/messaging.php`, after the existing `GET`/`POST /api/v1/conversations` guards and before
the messages guards:

```php
if (preg_match('#^/api/v1/conversations/([0-9]+)$#', $path, $matches) && $method === 'GET') {
    conversation_controller_show((int) $matches[1]);
    return;
}
```

The regex is anchored with `$`, so it cannot match
`/api/v1/conversations/{id}/messages`; those guards are unchanged and remain after it.
`public/index.php` already dispatches every path starting with `/api/v1/conversations` to
`routes/messaging.php`, so no front-controller change was needed.

### Request execution flow

```
public/index.php
  → token_authenticate_request()            (existing global authentication)
  → prefix dispatch: /api/v1/conversations → routes/messaging.php
  → route regex captures conversation id
  → conversation_controller_show($conversation_id)
      → conversation_controller_user_id()   (auth_id() wrapper)
      → conversation_service_find($conversation_id, $user_id)
          → conversation_service_access()               (existing authorization boundary)
              → conversation_repository_find()          (existence)
              → conversation_repository_is_participant() (student/company participation)
              → conversation_service_application_participant() (application authorization)
          → conversation_repository_find_details_for_user() (single scoped row)
              → conversation_repository_detail_select()      (shared list SELECT)
              → conversation_repository_decorate_latest_messages() (shared mapper)
          → conversation_service_normalize_company_image() (shared normalization)
      → response_success($conversation, 'Conversation retrieved successfully.')
```

---

## B. Files Inspected

### Messaging domain

- `routes/messaging.php`
- `app/modules/messaging/controllers/conversation_controller.php`
- `app/modules/messaging/controllers/message_controller.php`
- `app/modules/messaging/services/conversation_service.php`
- `app/modules/messaging/services/message_service.php` (list flow)
- `app/modules/messaging/repositories/conversation_repository.php`
- `app/modules/messaging/validators/conversation_validator.php`

### Bootstrap and database

- `public/index.php`
- `database/schema/masar.sql` (`conversations` and `messages` DDL and seed rows)
- `app/core/database/connection.php`
- `app/core/database/query.php`
- `app/core/database/transaction.php`

### HTTP / auth / middleware / errors / logging

- `app/core/http/request.php`
- `app/core/http/response.php`
- `app/core/auth/auth.php`
- `app/core/middleware/auth.php`
- `app/core/middleware/student.php`
- `app/core/middleware/company.php`
- `app/core/middleware/admin.php`
- `app/core/middleware/cors.php`
- `app/core/middleware/csrf.php`
- `app/core/middleware/jwt_auth.php`
- `app/core/middleware/security_headers.php`
- `app/core/errors/exception_handler.php`
- `app/core/logging/logger.php`
- `app/shared/functions/authorization.php`

### Config and documentation

- `app/config/app.php`
- `app/config/constants.php` (conversation limit, roles, application statuses, messages, HTTP constants)
- `docs/api/messaging.md`
- `openapi.yaml`
- `MASAR.json`
- `composer.json` (tooling/scripts check)

---

## C. Files Modified

| File | Reason | Actual change | Existing logic reused | Duplication removed |
| ---- | ------ | ------------- | --------------------- | ------------------- |
| `routes/messaging.php` | Register the endpoint | Added one anchored `GET /api/v1/conversations/([0-9]+)` guard calling `conversation_controller_show()` | `request_path()`, `request_method()`, existing guard order | No |
| `app/modules/messaging/controllers/conversation_controller.php` | HTTP layer | Added `conversation_controller_show()` and `show`/`view`/`find` dispatcher cases | `conversation_controller_user_id()`, `conversation_service_find()`, `response_unauthorized()`, `response_not_found()`, `response_forbidden()`, `response_validation_error()`, `response_server_error()`, `response_success()` | Error mapping follows `message_controller_index()` |
| `app/modules/messaging/services/conversation_service.php` | Business layer | Added `conversation_service_find()` and extracted `conversation_service_normalize_company_image()`; list loop now calls the helper | `conversation_service_access()`, `conversation_service_application_participant()` (through access), `logger_exception()` | Company-image normalization now defined once instead of only inline in the list |
| `app/modules/messaging/repositories/conversation_repository.php` | Database layer | Extracted the list `SELECT` into `conversation_repository_detail_select()`; list now uses it; added `conversation_repository_find_details_for_user()` using the same select + decorator | `conversation_repository_fetch_one()`, `conversation_repository_decorate_latest_messages()` | The conversation metadata SELECT/subqueries are defined once, not duplicated |
| `openapi.yaml` | API contract | Added `/conversations/{id}` GET path; updated field descriptions that said "only present on the list endpoint" | Existing `Id` parameter, `SuccessEnvelope`, `MessagingConversation` schemas | No |
| `docs/api/messaging.md` | API docs | Added endpoint row and section "1a. Get a Single Conversation" | Documented existing response shape | No |
| `MASAR.json` | Postman collection | Added one "Get Conversation" request in the existing Messaging folder | `{{conversation_id}}` collection variable, existing bearer auth pattern | No |
| `docs/GET_SINGLE_CONVERSATION_ENDPOINT_REPORT.md` | Required report | Created this report | – | – |

No existing endpoint guard, message route, message service, message repository or message
validator was edited.

---

## D. Conversation Response Comparison

The single-conversation object is produced by the same shared SELECT
(`conversation_repository_detail_select()`) and the same mapper
(`conversation_repository_decorate_latest_messages()`) as the list endpoint. A read-only
verification script compared, for conversation `225` as its student user:

- `conversation_service_find(225, student_user)` data
- the matching item from `conversation_service_list(student_user, ['limit' => 100])`

Result: `identical === true` (strict array comparison, including key order and value types).

| Field | Single endpoint | List endpoint | Match |
| ----- | --------------- | ------------- | ----- |
| `id`, `student_id`, `company_id`, `application_id` | from `c.*` | from `c.*` | Yes |
| `created_at`, `updated_at` | from `c.*` | from `c.*` | Yes |
| Student | `student_name` (`students.full_name`) | same | Yes |
| Company | `company_name` (`companies.legal_name`) | same | Yes |
| Company image | `company_image` (`companies.company_logo`), empty → `null` | same | Yes |
| Training | `training_title`, `training.title` | same | Yes |
| Training dates | `training.starts_at`, `training.ends_at` (stored values, `null` preserved) | same | Yes |
| Application status | `application_status` (`training_applications.status`) | same | Yes |
| Last message | `last_message` = `{id, body, sender_user_id, created_at}` or `null`; newest by `created_at DESC, id DESC` | same | Yes |
| Unread count | `unread_count` = messages from the other participant with `read_at IS NULL` | same | Yes |
| Full messages collection | Not present | Not present | N/A (list has none either) |

`unread_count` is per requesting user: for conversation `225`, the student saw `2` and the company
saw `1`, which matches the existing list semantics because the list query is parameterized with
the authenticated user id (`:list_user_id`).

---

## E. Authentication and Authorization

- Global authentication remains in `public/index.php` via `token_authenticate_request()`.
  `routes/messaging.php` already requires `app/core/auth/auth.php`, so `auth_id()` is available
  exactly as for the existing conversation and message endpoints.
- The controller uses the existing module wrapper `conversation_controller_user_id()` and calls
  `response_unauthorized()` (HTTP 401) when no authenticated user is present.
- Role alone is not treated as authorization. The endpoint allows both student and company users
  (the existing messaging module is shared by both roles), and the participant relationship is the
  gate.
- Participant verification is implemented by the existing
  `conversation_service_access($conversation_id, $user_id)`:
  - `conversation_repository_find()` → conversation existence;
  - `conversation_repository_is_participant()` → `conversations.student_id` maps to the user's
    `students.user_id`, or `conversations.company_id` maps to the user's `companies.user_id`;
  - `conversation_service_application_participant()` → the user is still the student/company of the
    linked application.
- `conversation_repository_find_details_for_user()` repeats the participant predicate in SQL
  (`c.id = :conversation_id AND (student OR company)`), so an inaccessible conversation can never
  be returned even if the higher-level check were bypassed.
- Behavior verified end-to-end in-process:
  - student participant → `200`;
  - company participant → `200`;
  - authenticated non-participant → `403 You are not a participant in this conversation.`;
  - missing id → `404 Conversation not found.`;
  - `0` → `422` with `errors.conversation_id`;
  - non-numeric segment → route does not match → `404 Messaging endpoint not found.`
    (same convention as the existing message routes).

The existing module policy is documented as **404 when the conversation does not exist, 403 when it
exists but the user may not access it**; the new endpoint preserves that policy rather than
changing it to 404-for-everything.

`auth_user_can_access_resource()` / `auth_require_ownership()` were intentionally **not** used:
they compare a single `owner_user_id`, while a conversation has no owner user column and is
authorized through the student/company participant relationship already centralized in
`conversation_service_access()`.

---

## F. Database Query Analysis

- **Repository function added:** `conversation_repository_find_details_for_user(int $conversation_id, int $user_id): ?array`.
- **Shared select:** `conversation_repository_detail_select()` returns the exact column list,
  joins, last-message correlated subquery and unread-count correlated subquery previously embedded
  in `conversation_repository_list()`. The list now calls the same function.
- **Filters directly by id:** `WHERE c.id = :conversation_id` plus the participant predicate.
  There is no list pagination, no client-side filtering and no "list then search in PHP".
- **Participant filtering:** the same subqueries used by the list:
  `c.student_id IN (SELECT s2.id FROM students s2 WHERE s2.user_id = :student_user_id) OR
   c.company_id IN (SELECT co2.id FROM companies co2 WHERE co2.user_id = :company_user_id)`.
- **Joins:** `students`, `companies`, `training_applications`, `training_listings` — identical to
  the list, so student/company/training/application data is read in the same single row query.
- **Latest message:** the row query carries `last_message_id`; one batched query in
  `conversation_repository_decorate_latest_messages()` loads it. For a single row this is one
  extra scoped query, the same mapper used by the list (no full history load).
- **Unread count:** correlated `COUNT(*)` over `messages` with
  `sender_user_id <> :list_user_id AND read_at IS NULL` — the same semantics as the list.
- **Efficiency:** fixed query count, no N+1, no unrelated conversations read, `LIMIT 1`.
  `conversations` is also protected by its primary key.
- **Authorization cost:** `conversation_service_access()` performs its own existence,
  participation and application-participant checks before the detail query. That is a deliberate
  reuse of the module's single authorization boundary rather than re-implementing (and risking
  divergence from) the application-level authorization. The cost is a small fixed number of
  indexed lookups; no data is mutated and no transaction is opened.

---

## G. Core & Config Integration Audit

| Core / Config File | Function or Setting | Reused? | Integration Location | Reason |
| ------------------ | ------------------- | ------- | -------------------- | ------ |
| `app/core/http/request.php` | `request_path()`, `request_method()` | Yes | `routes/messaging.php` (existing guards; no new superglobal access) | Central path/method parsing |
| `app/core/http/request.php` | `request_route()` | No | – | This router is regex-in-file based and existing conversation routes do not populate `$GLOBALS['route_parameters']`; using it would invent a parallel routing mechanism |
| `app/core/http/request.php` | `request_query()`, `request_input()` | Not in new code | Existing controller helpers | The single endpoint accepts no body/query input |
| `app/core/http/response.php` | `response_success()` | Yes | `conversation_controller_show()` | Standard success envelope |
| `app/core/http/response.php` | `response_unauthorized()`, `response_forbidden()`, `response_not_found()`, `response_validation_error()`, `response_server_error()` | Yes | `conversation_controller_show()` | Existing status codes and envelope |
| `app/core/http/response.php` | `response_json()` envelope keys from `$app_config['response']` | Yes | Through `response_success()`/`response_error()` | No hand-built JSON |
| `app/core/database/query.php` | `db_fetch_one()` etc. | Indirectly | `conversation_repository_fetch_one()` already wraps the shared PDO connection | Repository module's existing database abstraction preserved |
| `app/core/database/connection.php` | `get_database_connection()` | Yes (indirect) | `conversation_repository_db()` (`db()` → `database()` → `get_database_connection()`) | One shared PDO connection; no new connection created |
| `app/core/database/transaction.php` | `db_transaction()` / begin/commit/rollback | No | – | Read-only endpoint; transactions are not required |
| `app/core/auth/auth.php` | `auth_id()` | Yes (indirect) | `conversation_controller_user_id()` | Current authenticated user id |
| `app/core/auth/auth.php` | `auth_user()` / `auth_role()` | Yes (indirect) | `conversation_service_access()` → `conversation_service_application_participant()` | Role-aware application ownership |
| `app/core/middleware/auth.php` | `middleware_auth()` | No | – | The messaging module authenticates once at bootstrap (`token_authenticate_request()`); calling it again would duplicate token validation |
| `app/core/middleware/student.php` | `middleware_student()` | No | – | Conversations are shared by students and companies; a student-only middleware would forbid company participants |
| `app/core/middleware/company.php` | `middleware_company()` | No | – | Same reason; company-only middleware would forbid student participants |
| `app/core/middleware/admin.php` | `middleware_admin()` | No | – | This is not an admin resource |
| `app/core/middleware/jwt_auth.php` | `middleware_jwt_auth()` | No | – | The project's active authentication path is `token_authenticate_request()` (used by the conversations endpoints); swapping mechanisms would change auth behavior |
| `app/core/middleware/cors.php` | `cors_handle()` | Yes (global) | `public/index.php` (unchanged) | Existing request lifecycle |
| `app/core/middleware/security_headers.php` | `middleware_security_headers()` | Yes (global) | `public/index.php` (unchanged) | Existing request lifecycle |
| `app/core/middleware/csrf.php` | `csrf_require()` | No | – | GET request; CSRF is applied to state-changing admin routes only |
| `app/core/logging/logger.php` | `logger_exception()` | Yes | `conversation_service_find()` catch block | Logs unexpected repository/database exceptions; client receives a generic 500 |
| `app/core/errors/exception_handler.php` | Global exception handler | Yes (global) | `public/index.php` (unchanged) | Safe error messages; no SQL/stack traces exposed |
| `app/config/app.php` | `response` keys, `timezone`, `logging` | Yes (indirect) | Response helpers, bootstrap, logger | No new configuration key |
| `app/config/constants.php` | `CONVERSATION_PAGE_DEFAULT_LIMIT` | Yes (indirect) | Unchanged list service/repository path | Existing conversation pagination unchanged |
| `app/config/constants.php` | `ROLE_STUDENT`, `ROLE_COMPANY`, `APPLICATION_STATUS_ACCEPTED`, `APPLICATION_STATUS_WITHDRAWN` | Yes (indirect) | `conversation_service_access()` / `conversation_service_application_participant()` | No hardcoded role/status strings added |
| `app/config/constants.php` | `MSG_AUTH_AUTHENTICATION_REQUIRED` | Yes (indirect) | `response_unauthorized()` default | Existing message |
| `app/config/constants.php` | `HTTP_*` status constants | Yes (indirect) | Response helpers | Existing status codes |
| `app/shared/functions/authorization.php` | `auth_user_can_access_resource()` | No | – | Owner-user check does not model a two-participant conversation; using it would be incorrect/weaker |
| `app/shared/functions/authorization.php` | `is_student_role()`, `is_company_role()`, `is_admin_role()` | Yes (indirect) | Existing conversation/application authorization | Role semantics reused |
| `app/config/database.php` | DB host/port/database/credentials | Yes (indirect) | `connection.php` | No hardcoded connection values |

### Missing reusable functionality

No reusable **participant-level** authorization function existed outside the messaging module, and
one already existed inside it (`conversation_service_access()`). No new authorization mechanism was
needed. No new core/config function or key was added.

### Local implementation that was necessary

- `conversation_repository_detail_select()` — extraction only, no new SQL semantics.
- `conversation_repository_find_details_for_user()` — the single-row variant of the list query.
- `conversation_service_find()` — result-shape adapter around the existing access boundary.
- `conversation_service_normalize_company_image()` — extraction of the list's inline normalization.
- `conversation_controller_show()` — HTTP mapping of the service result.

---

## H. Existing Endpoints Preservation

- `GET /api/v1/conversations` — guard unchanged; controller unchanged; service list logic
  unchanged apart from calling the extracted normalization helper; repository list SQL is
  byte-for-byte the same shared SELECT plus the same `WHERE`, filters, `ORDER BY`, `LIMIT`/`OFFSET`.
  Verified in-process: `?limit=1&offset=0` returned one item and `pagination.total = 3`.
- `GET /api/v1/conversations/{conversation_id}/messages` — guard, `message_controller_index()`,
  `message_service_list()`, `message_repository_list()`, `before_id`/`after_id`/`limit`
  pagination, ordering and the top-level `conversation` header are untouched. Verified in-process:
  still returns `200`, message data, `conversation` header and `pagination`
  (`limit`, `has_more`, `next_before_id`, `next_after_id`).
- The new endpoint returns metadata only. It does not load, paginate or embed the messages
  collection, and it does not change read/unread behavior (it does not write `read_at`).

---

## I. API Documentation

1. `openapi.yaml`
   - Added `GET /conversations/{id}` with summary "Get a single conversation", the `Id` path
     parameter, participant/authorization/404-vs-403 description, a `200` response using
     `MessagingConversation`, and `401`/`403`/`404`/`500` responses.
   - Updated `MessagingConversation` field descriptions for `company_image`, `unread_count`,
     `last_message`, `application_status` and `training` from "only present on the list endpoint"
     to "present on the conversations list and single-conversation endpoints".
2. `docs/api/messaging.md`
   - Added `GET /conversations/{id}` to the endpoint table.
   - Added section "1a. Get a Single Conversation" documenting the path parameter, the exact
     response object, identical null/date/last-message/unread semantics, and status codes
     (`200`, `401`, `403`, `404`, `500`), plus a note that messages remain on the messages endpoint.
3. `MASAR.json`
   - Added one request, "Get Conversation", inside the existing Messaging folder (after
     "List Conversations", before "Create Conversation"). It uses
     `{{base_url}}/api/v1/conversations/{{conversation_id}}`, the existing bearer auth block and
     `conversation_id` variable, and asserts a single object (no `items`).
   - No other request, folder, variable or test was modified.

---

## J. Syntax and Validation

| Check | Result |
| ----- | ------ |
| `php -l app/modules/messaging/repositories/conversation_repository.php` | No syntax errors |
| `php -l app/modules/messaging/services/conversation_service.php` | No syntax errors |
| `php -l app/modules/messaging/controllers/conversation_controller.php` | No syntax errors |
| `php -l routes/messaging.php` | No syntax errors |
| `php -r "json_decode(file_get_contents('MASAR.json'), ...)"` | Valid JSON |
| YAML parse of `openapi.yaml` (Python `yaml.safe_load`) | Valid; `/conversations/{id}` present with the expected `get` operation |
| Read-only integration script against the seeded local DB | Student `200`, company `200`, outsider `403`, missing `404`, `0` → `422`, non-numeric → route `404` |
| Response consistency check (single object vs list item) | Strict equality `true` for conversation `225` |
| Existing list endpoint re-check | `200`, pagination intact (`limit=1`, `total=3`) |
| Existing messages endpoint re-check | `200`, message array + `conversation` header + pagination intact |

**No regression test suite was run.** `backend/tests/` is empty in this working tree, so there was
no suite to execute. `composer test` was not run and is not claimed as passing. No migrations or
database writes were performed; the temporary verification scripts lived outside the repository and
only executed `SELECT` statements.

---

## K. Final Statistics

| Metric | Count |
| ------ | ----- |
| Files inspected | 32 |
| Files modified (implementation + docs) | 7 |
| Report files created | 1 |
| New routes | 1 |
| New controller methods | 1 (`conversation_controller_show`, plus 3 dispatcher aliases) |
| New service functions | 2 (`conversation_service_find`, extracted `conversation_service_normalize_company_image`) |
| New repository functions | 2 (`conversation_repository_find_details_for_user`, extracted `conversation_repository_detail_select`) |
| Existing core functions reused in the new code path | 9 (`request_path`, `request_method`, `auth_id`, `response_success`, `response_unauthorized`, `response_not_found`, `response_forbidden`, `response_validation_error`, `response_server_error`) + `logger_exception` |
| Existing middleware functions reused by new code | 0 new calls (global `cors_handle()` / `middleware_security_headers()` still apply; authentication is global `token_authenticate_request()`) |
| Existing config values/constants reused | 0 new reads; existing constants/helpers exercised indirectly (pagination limit, roles, application statuses, messages, HTTP statuses, response keys) |
| Duplicated implementations centralized | 2 (conversation metadata SELECT; company-image normalization) |
| Documentation files modified | 3 (`openapi.yaml`, `docs/api/messaging.md`, `MASAR.json`) |
| Database changes | 0 |
| Migrations added | 0 |

---

## L. Remaining Issues

1. **Authorization query count.** The endpoint reuses `conversation_service_access()` (existence +
   participation + application participation) before the detail query, which is more than the
   theoretical minimum. This was chosen to avoid duplicating the application-level authorization
   rule. It is a fixed, indexed read cost with no writes and no N+1.
2. **403 vs 404 for non-participants.** Existing modules document and return `403` for an existing
   conversation the user may not access. The task allowed 404 "if this matches the existing
   security convention"; the existing convention is 403, so it was preserved. Changing it would be
   a behavior change for the messages endpoints too.
3. **Non-numeric id.** `/api/v1/conversations/abc` does not match the numeric route and falls
   through to the module's `404 Messaging endpoint not found.`, matching the existing messages
   routes. `0` matches and returns `422`.
4. **Migration 035+ not applicable.** No schema change was needed.
5. **No automated regression suite exists here.** `backend/tests/` is empty, so behavioral coverage
   is the read-only in-process verification described above, not a committed test suite.
6. **Future column drift.** Because the shared SELECT uses `c.*`, any future `conversations` column
   will automatically appear in both the list and single endpoints. That is consistent, but it does
   mean both endpoints' OpenAPI schema would need updating at that time.
