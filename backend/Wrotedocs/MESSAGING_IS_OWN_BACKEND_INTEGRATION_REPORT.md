# Messaging `is_own` Backend Integration Report

Scope: `C:\laragon\www\Masar\backend` (backend only).

Result: every backend response path that returns a message object now includes a
boolean `is_own`, calculated from the stored sender and the authenticated user.
The full test suite was **not** run. Targeted read-only verification was run
against the local seeded database.

---

## 1. Implementation Summary

### Calculation

`is_own` is calculated by comparing the message's stored sender id with the
authenticated viewer id:

```php
$sender_id = (int) ($message['sender_user_id'] ?? $message['sender_id'] ?? 0);
$message['is_own'] = $sender_id > 0 && $sender_id === (int) $viewer_user_id;
```

- The viewer id comes from the existing authentication context
  (`auth_id()` through `message_controller_user_id()`, or the `$user_id`
  already passed into the messaging service/repository).
- Client-supplied `sender_id` / `sender_user_id` / `user_id` values are never
  used to decide ownership. Sending already rejects mismatched values; ownership
  uses the stored row.
- The result is always a real PHP boolean (`true` / `false`), never null,
  string or integer.
- `sender_user_id` and its legacy alias `sender_id` are unchanged.
- The comparison adds **no database query**; it uses ids already present in the
  row being serialized.

### Shared implementation

The single shared helper lives in:

`app/modules/messaging/repositories/message_repository.php`

```php
function message_repository_with_ownership(
    array $message,
    int $viewer_user_id
): array
```

It is applied by:

- `message_repository_list()` — the shared page query used by initial,
  `before_id` and `after_id` reads;
- `message_repository_find_for_user()` — the scoped single-message reader used
  by find, create, update, reply, forward and edit authorization;
- `message_repository_search()` — search result rows;
- `message_service_edit()` — the edit response, because the repository edit
  path re-reads the row through the unscoped `message_repository_find()`;
- `message_service_create()` — the fallback branch when the post-insert scoped
  re-read cannot resolve the row.

Conversation previews are handled by the same rule in
`conversation_repository_decorate_latest_messages()`, which now receives the
viewer id and adds `is_own` to `last_message`.

WebSocket events are personalized per connection in
`ws_hub_broadcast_event()` through `ws_hub_with_ownership()`: the same event is
delivered to both participants, so `is_own` is resolved separately for each
socket's authenticated `user_id`.

---

## 2. Message API Inventory

### HTTP routes exposed by `routes/messaging.php`

| # | Endpoint | Controller → Service → Repository | `is_own` before | Modified | Where attached |
| - | -------- | --------------------------------- | --------------- | -------- | -------------- |
| 1 | `GET /api/v1/conversations/{id}/messages` (initial page, `before_id`, `after_id`, legacy filters) | `message_controller_index` → `message_service_list` → `message_repository_list` | No | Yes | Every row in the final `array_map` via `message_repository_with_ownership($row, $user_id)` |
| 2 | `POST /api/v1/conversations/{id}/messages` | `message_controller_create` → `message_service_create` → `message_repository_create` + `message_repository_find_for_user` | No | Yes | Scoped `find_for_user` row already carries it; fallback return is wrapped with the authenticated `$sender_id` |
| 3 | `PATCH /api/v1/conversations/{id}/messages/{id}` | `message_controller_edit` → `message_service_edit` → `message_repository_edit` + `message_repository_find` | No | Yes | `message_service_edit()` wraps the re-read row with `$user_id` |
| 4 | `DELETE /api/v1/conversations/{id}/messages/{id}` | `message_controller_delete_message` → `message_service_delete_message` | N/A | No | Response `data` is `null`; no message object is returned |

### Conversation responses that embed a message preview

| # | Endpoint | Controller → Service → Repository | `is_own` before | Modified | Where attached |
| - | -------- | --------------------------------- | --------------- | -------- | -------------- |
| 5 | `GET /api/v1/conversations` | `conversation_controller_index` → `conversation_service_list` → `conversation_repository_list` → `conversation_repository_decorate_latest_messages` | No | Yes | `last_message.is_own` via the viewer id passed into the decorator |
| 6 | `GET /api/v1/conversations/{id}` | `conversation_controller_show` → `conversation_service_find` → `conversation_repository_find_details_for_user` → same decorator | No | Yes | Same `last_message.is_own` rule |

### Controller/service paths present in code but not currently registered in `routes/messaging.php`

These are still covered because they share the same service/repository functions.
No route was added or removed.

| # | Response path | Chain | `is_own` before | Modified | Where attached |
| - | ------------- | ----- | --------------- | -------- | -------------- |
| 7 | Single message (`message_controller_show` / `message_service_find`) | `message_repository_find_for_user` | No | Yes (shared reader) | `message_repository_find_for_user()` |
| 8 | Legacy update (`message_controller_update` / `message_service_update`) | final `message_repository_find_for_user` | No | Yes (shared reader) | `message_repository_find_for_user()` |
| 9 | Search (`message_controller_search` / `message_service_search`) | `message_repository_search` | No | Yes | `message_repository_search()` maps every row |
| 10 | Reply (`message_controller_reply` / `message_service_reply`) | delegates to `message_service_create` | No | Yes (shared create path) | Create response |
| 11 | Forward (`message_controller_forward` / `message_service_forward`) | delegates to `message_service_create` | No | Yes (shared create path) | Create response |
| 12 | Attachments (`message_controller_attachments` / `message_service_attachments`) | returns attachments, not message rows | N/A | No | Not a message object |

### WebSocket response paths

| # | Event | Payload message object | `is_own` before | Modified | Where attached |
| - | ----- | ---------------------- | --------------- | -------- | -------------- |
| 13 | `message.created` | `data` with `message_id`, `sender_user_id`, `body`, `created_at` | No | Yes | `ws_hub_with_ownership()` per subscribed connection |
| 14 | `message.updated` | nested `message` with `sender_user_id`, `body`, `is_edited`, dates | No | Yes | `ws_hub_with_ownership()` per subscribed connection |
| 15 | `message.deleted` | no message object; only `conversation_id`, `message_id`, `deleted_by` | N/A | No | Not applicable; deletion is not a message payload |

No other backend domain or cron script reads or returns message rows. A
repository-wide search for message reads found them only in the messaging
module.

---

## 3. Coverage Verification

| Area | Status | Evidence |
| ---- | ------ | -------- |
| Initial messages | Covered | `message_repository_list()` applies the helper to every row; route-level check returned `is_own` booleans |
| `before_id` pagination | Covered | Same query/serializer branch as the initial page; cursor only changes `WHERE`/`ORDER BY` |
| `after_id` pagination | Covered | Same serializer; `after_id` only changes direction |
| Legacy `offset` / `order` | Covered | Same `$rows` array is serialized after the legacy ordering step |
| Single-message response | Covered | `message_repository_find_for_user()` attaches the flag |
| Create response | Covered | `message_service_create()` returns the scoped row or a wrapped fallback |
| Edit response | Covered | `message_service_edit()` wraps the re-read row |
| Update/reply/forward | Covered | They return rows from `find_for_user` or `service_create` |
| Search results | Covered | `message_repository_search()` maps every row |
| Conversation `last_message` | Covered | `conversation_repository_decorate_latest_messages()` adds the flag |
| Boolean type | Verified | Read-only runtime check confirmed `gettype(...) === 'boolean'` |
| Viewer identity source | Verified | Uses `auth_id()` / service `$user_id`; never request body |
| No per-message query | Verified | The flag is computed from fields already fetched with the row |

Targeted read-only runtime check (local seeded DB, conversation `225`, student
`100532`, company `100568`):

```text
PASS - list returns messages
PASS - every list message has boolean is_own
PASS - student list is_own matches sender
PASS - student sees at least one own message
PASS - company list is_own matches sender
PASS - company sees at least one own message
PASS - single message student is_own boolean
PASS - single message student is_own correct
PASS - single message other viewer is_own boolean
PASS - single message other viewer is_own correct
PASS - search rows carry correct boolean is_own
PASS - list last_message has correct boolean is_own
PASS - conversation fixture found in list
PASS - single conversation last_message has correct boolean is_own
```

Route-level check of `GET /api/v1/conversations/225/messages?limit=3`:

```text
count=3
1108 sender=100568 is_own=false type=boolean
4796 sender=100532 is_own=true  type=boolean
4797 sender=100568 is_own=false type=boolean
```

This is a targeted read-only check, not the full regression suite.

---

## 4. `fetchViewer` Review

- Searched both `backend/` and `frontend/` (case-insensitive) for
  `fetchViewer`: **no occurrences found**.
- Also searched for `isOwn` / `is_own`: no pre-existing occurrences in either app.
- The frontend contains no messaging/chat files at all (searches for
  `message`/`conversation`/`chat` filenames returned nothing), and no viewer
  context is used for message ownership.

**Decision: nothing to remove.** `fetchViewer` does not exist in this working
tree, so it cannot be safely or partially removed here. No frontend change was
made (frontend is out of scope for this backend task).

**Required frontend follow-up:** once a frontend consumes these endpoints, it
should use `message.is_own` directly and must not call `fetchViewer` merely to
compare a viewer id with `sender_id`. That change belongs to the frontend and
was not made in this backend-only task.

---

## 5. Core Reuse

| Existing Core function / helper | Reused for | Why relevant |
| ------------------------------- | ---------- | ------------ |
| `message_controller_user_id()` → `auth_id()` (`app/core/auth/auth.php`) | Authenticated viewer id | Existing single source of the current user for all message endpoints |
| `response_success()` / `response_created()` / `response_error()` etc. (`app/core/http/response.php`) | Unchanged response envelopes | No hand-built JSON; existing contract preserved |
| `db_fetch_all` / `db_fetch_one` and repository PDO helpers | Data access | No new connection or query style introduced |
| `logger_exception()` (`app/core/logging/logger.php`) | Existing error paths | Unchanged error handling |
| `conversation_service_access()` | Authorization for message reads/writes | Existing participant/application boundary preserved |
| `request_query()` / `request_input()` | Existing filters/body | Ownership never taken from request data |
| `MESSAGE_PAGE_DEFAULT_LIMIT` / `MESSAGE_PAGE_MAX_LIMIT` (`app/config/constants.php`) | Unchanged pagination | No pagination change |
| `message_repository_with_ownership()` (new, messaging repository) | Ownership calculation | One implementation shared by all message paths |

No new authentication mechanism, middleware, response helper or configuration
key was added.

---

## 6. Files Changed

| File | Reason |
| ---- | ------ |
| `app/modules/messaging/repositories/message_repository.php` | Added `message_repository_with_ownership()`; applied it to list rows, `find_for_user`, and search rows |
| `app/modules/messaging/services/message_service.php` | Wrapped the edit response and the create fallback with the ownership helper |
| `app/modules/messaging/repositories/conversation_repository.php` | Added `is_own` to `last_message`; passes the viewer id from both list and single-conversation callers |
| `app/modules/messaging/websocket/websocket_hub.php` | Added `ws_hub_with_ownership()` and resolved `is_own` per connection before broadcasting |
| `openapi.yaml` | Added `is_own` to `MessagingMessage` and `MessagingLastMessage` schemas and to the documented WebSocket `message.created` sample |
| `docs/api/messaging.md` | Documented `is_own` on message lists, create/edit responses and `last_message` |
| `docs/WEBSOCKET.md` | Documented `is_own` on `message.created` and `message.updated`, including per-connection resolution |
| `MASAR.json` | Updated List/Send/Edit Messages descriptions and tests; documented `is_own` in the WebSocket note |
| `Wrotedocs/MESSAGING_IS_OWN_BACKEND_INTEGRATION_REPORT.md` | This report |

No database schema, migration, seeder, route table, middleware, frontend file
or unrelated API was modified.

---

## 7. Behavior Preservation

| Area | Preserved? | Notes |
| ---- | ---------- | ----- |
| Message ordering | Yes | `ORDER BY m.id` and the legacy `order` presentation logic are untouched |
| `limit` behavior | Yes | Existing default/max constants and limit+1 look-ahead untouched |
| `before_id` semantics | Yes | Exclusive `m.id < :before_id` untouched |
| `after_id` semantics | Yes | Exclusive `m.id > :after_id` and direction handling untouched |
| Pagination metadata | Yes | `limit`, `has_more`, `next_before_id`, `next_after_id` unchanged |
| Conversation authorization | Yes | `conversation_service_access()` and participant SQL untouched |
| Message visibility | Yes | Same queries and rows; only an additive field |
| Read/unread behavior | Yes | No `read_at` writes added; unread counters unchanged |
| Message sending | Yes | Same insert/transaction/outbox flow; only the response gains a field |
| Attachments / message types / statuses | Yes | No change to validation or persistence |
| Response envelopes | Yes | Existing `response_*` helpers; `data` shape unchanged apart from `is_own` |
| Existing field names/types | Yes | `sender_user_id`, `sender_id`, `is_read`, dates etc. are unchanged |
| Database queries | Yes | No new query; ownership is computed from already-fetched sender ids |

The only intended contract change is the additive boolean `is_own`. It is also
additive on the conversation `last_message` preview and on WebSocket message
events.

---

## 8. Remaining Gaps

1. **`fetchViewer` cannot be removed here** because it does not exist in this
   working tree (backend or frontend). The frontend integration change is
   documented in §4 and remains a frontend task.
2. **Non-routed message endpoints.** `message_controller_show`,
   `message_controller_update`, `message_controller_search`,
   `message_controller_reply`, `message_controller_forward` and
   `message_controller_attachments` are not registered in `routes/messaging.php`
   in this working tree. Their shared service/repository paths were still updated
   so they return `is_own` if routed later.
3. **Pre-existing attachments gap.** `message_service_attachments()` calls
   `message_repository_attachments()`, which does not exist in
   `message_repository.php`. This is a pre-existing issue unrelated to this task
   and the attachments endpoint is not routed; it was not changed.
4. **`message.deleted` has no message object.** The event carries only
   `conversation_id`, `message_id` and `deleted_by`, so there is nothing to add.
5. **Full regression suite not run.** `backend/tests/` is empty in this working
   tree, so only the targeted read-only checks in §3 were executed.
6. **No database/schema changes.** No migration is needed or was added.
