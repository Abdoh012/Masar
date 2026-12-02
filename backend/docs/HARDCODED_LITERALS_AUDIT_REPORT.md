# MASAR Backend — Hardcoded Status and Message Literals Audit (Report)

**Task type:** Audit only — no application code was modified.
**Date:** 2026-11-21
**Scope:** `backend/` PHP sources (audit) — constants/enums consulted
**Report path:** `backend/docs/HARDCODED_LITERALS_AUDIT_REPORT.md`

---

## 1. Executive Summary

### 1.1 What was audited

The audit covered the backend PHP sources that carry business-meaningful string literals:

- `app/` (modules, core, shared, services, config)
- `routes/`
- `websocket/`
- `public/`
- `cron/`
- `database/seeders/`

Additionally consulted: `app/config/constants.php` and the 15 files under `app/shared/enums/`.

### 1.2 Method

- Enumerated the string values defined by `constants.php` and `app/shared/enums/*.php`.
- Scanned the audited PHP files for quoted string literals whose value matched that business
  vocabulary.
- Counted occurrences per value, per file, and per consumer group.
- Cross-referenced findings against the existing constants/enums to decide reusability.

### 1.3 Headline numbers

| Metric | Value |
|---|---|
| PHP files scanned | **201** |
| Distinct business vocabulary values found | **66** |
| Candidate literal occurrences found | **1,679** |
| Files containing at least one candidate literal | **111** |
| Business-status values with high occurrence counts | see Section 3 |

> Note: the scan de-duplicated comments and included the constants/enums definitions themselves,
> so counts for the most frequent values (e.g. `pending`, `approved`, `rejected`) partly include the
> definition sites.

### 1.4 Findings grouped by classification

| Classification | Meaning in this audit | Approx. share of findings |
|---|---|---|
| **A — Strong candidate** | Repeated internal business value with clear centralization benefit, no constant yet. | Notification event names used by cron but absent from the catalogue; internal audit/security reason codes; message-workflow keys; hand-written validation/API message strings. |
| **B — Existing constant available** | The value already has an exact constant/enum and the repetition is purely a consumption issue. | Statuses, notification events, file categories/extensions, training types/modes, payment statuses, role strings — the bulk of the status-literal findings. |
| **C — Context-specific** | Centralization would add little value; the string belongs to a local map, column name, question key, or generic key. | DB column names, map keys (`value`, `type`, `user_id`), question keys (`what_to_learn`, `why_interested`), generic envelope keys. |
| **D — Contract-sensitive** | Value is tied to DB storage, SQL, API contracts, or external integrations; replacement needs care. | SQL `status = '...'` literals, enum values, notification event names persisted to `notifications.type`, response strings that are part of the API surface. |
| **E — Possible defect** | Likely inconsistency, typo, conflicting value, or suspicious mismatch. | `TRAINING_MODE_ON_SITE = 'on_site'` vs DB enum `onsite`; `REJECTION_REASON_NOT_SUITABLE = 'not_suitable'` vs DB `candidate_not_suitable`; mixed application-status vocabularies; notification events not covered by constants. |

### 1.5 Main modules with the highest concentration of candidates

1. `app/modules/training/` — repositories/services/validators with the largest counts
   (`application_repository.php` 92, `training_repository.php` 42, `training_service.php` 30,
   `training_session_repository.php` 67 occurrences of vocabulary values).
2. `database/seeders/` — highest raw file counts (`training_matching_seeder.php` 187, `demo_data_seeder.php` 167, `full_test_data_seeder.php` 100).
3. `app/modules/certificates/` and `app/modules/admin/` — status-heavy services/controllers.

---

## 2. Existing Constants Inventory

### 2.1 `app/config/constants.php` (central catalogue)

| Group | Constants | Notes |
|---|---|---|
| Roles | `USER_ROLE_STUDENT/COMPANY/ADMIN`, legacy aliases `ROLE_STUDENT/COMPANY/ADMIN` | same values, aliased after consolidation |
| User statuses | `USER_STATUS_ACTIVE/INACTIVE/SUSPENDED/PENDING/BLOCKED/REJECTED/DELETED` | |
| Company statuses | `COMPANY_STATUS_PENDING/APPROVED/REJECTED/SUSPENDED` (+ enum `ACTIVE/INACTIVE/BLOCKED/DELETED`) | |
| Training | `TRAINING_STATUS_DRAFT/PUBLISHED/CLOSED`, `TRAINING_TYPE_SHADOWING/HANDS_ON/PROJECT_BASED`, `TRAINING_MODE_ON_SITE/REMOTE/HYBRID`, `SESSION_STATUS_TRIAL/CONTINUING/COMPLETED/STOPPED/CANCELLED` | |
| Applications | `APPLICATION_STATUS_SUBMITTED/ACCEPTED/REJECTED/WITHDRAWN` | |
| Rejection reasons | `REJECTION_REASON_POSITION_FILLED/NOT_SUITABLE/OTHER` | |
| Payments | `PAYMENT_TYPE_FREE/PAID`, `PAYMENT_STATUS_PENDING/PAID/FAILED/REFUNDED/CANCELLED` | |
| Certificates / appeals | `CERTIFICATE_STATUS_*`, `APPEAL_STATUS_*` | |
| Notifications | `NOTIFICATION_APPLICATION_ACCEPTED/REJECTED/WITHDRAWN`, `NOTIFICATION_TRAINING_CLOSED/UPDATED`, `NOTIFICATION_NEW_MESSAGE`, `NOTIFICATION_CERTIFICATE_*`, `NOTIFICATION_TRIAL_EXPIRING` | |
| Files | `FILE_TYPE_CV/CERTIFICATE/PROFILE_IMAGE/OTHER`, `FILE_TYPE_ACADEMIC_CERTIFICATE`, `FILE_SIGNED_URL_TTL`, `FILE_EXTENSION_PDF/DOC/DOCX` | |
| Auth/security | `PASSWORD_RESET_TOKEN_EXPIRATION_MINUTES`, `REFRESH_TOKEN_EXPIRATION_DAYS`, `MIN_TRIAL_PERIOD_DAYS`, `CERTIFICATE_CODE_LENGTH` | |
| Validation/limits | `USERNAME_MIN/MAX_LENGTH`, `ACADEMIC_CERTIFICATE_*`, `PROFILE_IMAGE_*`, `PROFILE_VIEW_RECENT_LIMIT`, `STUDENT_MAX_*`, `MAX_APPLICATION_MESSAGE_LENGTH`, `MAX_MESSAGE_LENGTH`, `MAX_BIO_LENGTH`, `MAX_TRAINING_DESCRIPTION_LENGTH`, pagination `DEFAULT_*`/`MAX_PER_PAGE` | |
| HTTP / errors | `HTTP_*`, `ERROR_*` | |
| Dates | `TIME_FORMAT`, `DATE_FORMAT`, `DATETIME_FORMAT` | |

### 2.2 `app/shared/enums/` (15 files)

Canonical enum vocabularies with `defined()` guards and helper functions, e.g. `user_roles.php`
(`USER_ROLE_ADMIN/STUDENT/COMPANY/TRAINER/SUPER_ADMIN/MODERATOR/EMPLOYEE/GUEST`), `user_statuses.php`,
`company_statuses.php`, `training_statuses.php`, `training_types.php`, `training_modes.php`,
`application_statuses.php`, `appeal_statuses.php`, `certificate_statuses.php`, `payment_statuses.php`,
`payment_types.php`, `notification_types.php`, `rejection_reasons.php`, `training_session_statuses.php`,
`academic_statuses.php`.

### 2.3 Related but distinct

- `app/shared/functions/pagination.php` → `pagination_config()` reads `global $app_config['pagination']`.
- `app/core/http/response.php`, `app/core/auth/*`, `app/core/errors/*`, `app/core/logging/*`,
  `app/core/middleware/*` read `global $app_config` (now via the single loader — see the bootstrap task).
- `app/shared/functions/security.php` holds password policy + rate limits.

---

## 3. Detailed Findings

### 3.1 Finding tables

#### F1 — Status literals for users/companies/trainings not routed through constants

| Field | Value |
|---|---|
| Literal | `pending`, `approved`, `rejected`, `suspended`, `active`, `inactive`, `blocked`, `deleted` |
| Suggested constant | Existing (`USER_STATUS_*`, `COMPANY_STATUS_*`, `TRAINING_STATUS_*`, `PAYMENT_STATUS_*`) | 
| Classification | **B** |
| File | Multiple, concentrated in `app/modules/admin/*`, `app/modules/auth/*`, `app/modules/companies/*`, `app/modules/payments/*`, `app/modules/students/*`, `app/modules/training/*` |
| Location | Service/repository methods comparing or defaulting statuses (e.g. auth login checks, company approval workflows, payment status transitions, training closing) |
| Occurrences | 116 for `pending` (39 files, scan scope); 70 `approved` (26 files); 89 `rejected` (29 files); 58 `active` (29 files); 59 `cancelled` (18 files); 41 `completed` (15 files) |
| Context | Business comparisons and defaults. Some are SQL literals (`status = 'pending'`) inside repositories — those are classified **D**. |
| Existing equivalent | `USER_STATUS_PENDING`, `COMPANY_STATUS_PENDING`, `TRAINING_STATUS_PENDING`, `PAYMENT_STATUS_PENDING`, etc. |
| Recommendation | Reuse the existing constants in application code; SQL literals may use bound parameters with the same constants. |
| Risk | Low (values identical). |

#### F2 — Notification event literals

| Field | Value | Classification | Recommendation |
|---|---|---|---|
| Literal | `application_accepted`, `application_rejected`, `application_withdrawn`, `training_closed`, `training_updated`, `new_message`, `certificate_requested/approved/rejected/revoked`, `trial_expiring` | **B** | Reuse `NOTIFICATION_*` constants. |

| Field | Value | Classification | Recommendation |
|---|---|---|---|
| Literal | `training_expiry`, `session_expiry` | **A** | Add to the notification catalogue (currently absent). |
| File | `cron/send_expiry_notifications.php` (lines ~101, ~149) | Context | Cron writes new notification rows. |
| Occurrences | 2 | Existing equivalent | `NOTIFICATION_TRAINING_CLOSED`, `NOTIFICATION_TRIAL_EXPIRING` (different names). |
| Recommendation | Centralize as new constants rather than renaming existing. |
| Risk | Low–Medium (stored in `notifications.type`). |

#### F3 — Rejection reason values

| Field | Value | Classification | Recommendation |
|---|---|---|---|
| Literal | `not_suitable` | **E** | Mismatch vs DB enum member `candidate_not_suitable`. |
| File | `app/config/constants.php` (`REJECTION_REASON_NOT_SUITABLE`), `app/modules/training/repositories/application_repository.php` (line ~1078) | Context | Comparison/default usage. |
| Occurrences | 1 (constants) / application code uses `candidate_not_suitable` | Existing equivalent | `REJECTION_REASON_*`. |
| Recommendation | Investigate before any change; do not rename unilaterally. |
| Risk | Medium. |

#### F4 — Training mode / type spelling inconsistency

| Field | Value | Classification | Recommendation |
|---|---|---|---|
| Literal | `on_site` (`TRAINING_MODE_ON_SITE`) vs database enum `onsite` | **E** | Possible defect / naming inconsistency. |
| File | `app/config/constants.php` (line ~60), `database/schema/masar.sql` (`mode` enum) | Context | Only the constants-file occurrence was consumed as a literal; canonical enum helpers use `in_person`/`online`/`hybrid`. |
| Recommendation | Investigate; treat DB spelling as authoritative for storage. |
| Risk | Medium. |

#### F5 — Application status vocabulary mixing

| Field | Value | Classification | Recommendation |
|---|---|---|---|
| Literals | `draft`, `pending`, `under_review`, `approved`, `waitlisted`, `cancelled`, `completed`, `submitted`, `accepted`, `rejected`, `withdrawn` | **C** / **E** | Canonical constants use `submitted/accepted/rejected/withdrawn`; enums use the wider set. Code mixes both. |
| File | `app/modules/training/*`, `app/modules/certificates/*`, `app/shared/functions/application_cards.php` | Context | Business logic and response mapping. |
| Recommendation | Decide one canonical vocabulary before centralizing. |
| Risk | Medium (behavioral). |

#### F6 — Message and validation error literals

| Field | Value | Classification | Recommendation |
|---|---|---|---|
| Literal | Hand-written validation/API error messages (e.g. password policy, upload, messaging) | **A** | Centralize into a message catalog. |
| File | `app/shared/functions/security.php`, validators, controllers | Context | User-facing strings. |
| Recommendation | Add a message catalog; keep API response shapes unchanged. |
| Risk | Low (copy-only). |

#### F7 — Internal audit/security reason codes

| Field | Value | Classification | Recommendation |
|---|---|---|---|
| Literals | `user_ineligible`, `user_mismatch`, `user_status_change`, `unauthorized_user_view`, `user_status_allows_login` | **A** | Add internal constants. |
| File | `app/core/auth/*`, `app/services/jwt_service.php`, `app/shared/functions/security.php`, admin services | Context | Audit log + token reason codes. |
| Recommendation | Centralize as internal constants. |
| Risk | Low. |

#### F8 — File category / extension literals

| Field | Value | Classification | Recommendation |
|---|---|---|---|
| Literals | `cv`, `profile_image`, `certificate_attachment`, `pdf`, `doc`, `docx`, `jpg`, `png`, `jpeg`, `webp` | **B** | Reuse `FILE_TYPE_*`, `FILE_TYPE_ACADEMIC_CERTIFICATE`, `FILE_EXTENSION_*`. |
| File | `app/modules/files/*`, `app/modules/students/*`, `app/config/upload.php`, `routes/applications.php` | Context | Upload/file policy. |
| Recommendation | Reuse constants. |
| Risk | Low. |

#### F9 — Training type / mode / session status literals

| Field | Value | Classification | Recommendation |
|---|---|---|---|
| Literals | `shadowing`, `hands_on`, `project_based`, `on_site`, `remote`, `hybrid`, `trial`, `continuing`, `stopped`, `training_expiry` | **B** / **A** | Reuse `TRAINING_TYPE_*`, `TRAINING_MODE_*`, `SESSION_STATUS_*`; add missing notification value. |
| File | `app/modules/training/*`, `app/modules/search/*`, `cron/*` | Context | Listing/session workflows. |
| Recommendation | Reuse; watch `on_site` vs `onsite`. |
| Risk | Low–Medium. |

### 3.2 Value-frequency highlights (scan scope: `app/`, `routes/`, `websocket/`, `public/`, `cron/`, `database/seeders/`)

| Literal | Occurrences | Files | Notes |
|---|---:|---|---|
| `pending` | 116 | 39 | includes definitions |
| `approved` | 70 | 26 | includes definitions |
| `rejected` | 89 | 29 | includes definitions |
| `published` | 115 | 20 | includes definitions |
| `cancelled` | 59 | 18 | includes definitions |
| `active` | 58 | 29 | includes definitions |
| `completed` | 41 | 15 | includes definitions |
| `paid` | 114 | 19 | payment/registration |
| `hybrid` | 49 | 14 | |
| `submitted` | 42 | 10 | |
| `accepted` | 49 | 13 | |
| `withdrawn` | 40 | 13 | |
| `remote` | 38 | 10 | |
| `closed` | 40 | 16 | |
| `trial` | 17 | 4 | |
| `shadowing` | 25 | 9 | |
| `hands_on` | 73 | 11 | |
| `project_based` | 53 | 10 | |
| `training_closed` | 6 | 3 | notification/rejection |
| `position_filled` | 6 | 4 | |
| `not_suitable` | 1 | 1 | possible defect |
| `other` | 18 | 8 | |

### 3.3 Message / error literal examples

- Password policy messages (12-char minimum, complexity classes) live in `app/shared/functions/security.php`.
- Upload errors (extension/MIME/size) live in `app/modules/files/services/file_upload_service.php` and `app/config/upload.php`.
- Messaging responses/validation messages live in `app/modules/messaging/validators/*` and services.
- API error envelope keys: `VALIDATION_ERROR`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `ALREADY_EXISTS`, `INVALID_REQUEST`, `SERVER_ERROR` (constants `ERROR_*`).

---

## 4. Potential Inconsistencies

1. **`TRAINING_MODE_ON_SITE = 'on_site'`** vs database enum value `onsite`. Evidence: `app/config/constants.php` and `database/schema/masar.sql` (`mode` enum: `onsite`, `remote`, `hybrid`). Canonical enum helpers use `in_person`/`online`/`hybrid`.
2. **`REJECTION_REASON_NOT_SUITABLE = 'not_suitable'`** vs database enum member `candidate_not_suitable`; application code writes `candidate_not_suitable`.
3. **Mixed application-status vocabularies**: canonical constants (`submitted/accepted/rejected/withdrawn`) vs enum set (`draft/pending/under_review/approved/waitlisted/cancelled/completed`); code uses both (`under_review` ×19, `waitlisted` ×1, `cancelled` ×59, `completed` ×41).
4. **Notification event taxonomy**: constants cover `application_accepted`, `training_closed`, `trial_expiring`, etc.; cron writes `training_expiry` / `session_expiry`, and application repository maps `'Training program discontinued' => 'training_closed'`.
5. **Naming/alias drift**: `ROLE_*` vs `USER_ROLE_*`; `MAX_MESSAGE_LENGTH` vs `MESSAGE_MAX_LENGTH`; `SESSION_STATUS_*` vs `TRAINING_SESSION_STATUS_*`.

These are **reported as possible inconsistencies**; no change was made (audit-only task).

---

## 5. Recommended Implementation Order

### Phase 1 — Reuse existing constants without changing values
- Affected: training, applications, payments, certificates, notifications modules.
- Reuse `TRAINING_TYPE_*`, `TRAINING_MODE_*`, `SESSION_STATUS_*`, `APPLICATION_STATUS_*`, `PAYMENT_STATUS_*`, `NOTIFICATION_*`, `FILE_TYPE_*`, `FILE_EXTENSION_*`, role constants.
- Risk: Low.

### Phase 2 — Centralize repeated internal business literals.
- Affected: audit/security reason codes, notification event constants, internal workflow keys.
- Risk: Low.

### Phase 3 — Review validation and response message centralization.
- Affected: `app/shared/functions/security.php`, validators, controllers, services.
- Risk: Low (copy-only), but must preserve API response strings.

### Phase 4 — Investigate contract-sensitive values separately.
- Affected: SQL literals, DB enum values, persisted notification types, API response values.
- Risk: High (behavioral/DB).

### Phase 5 — Investigate possible defects individually.
- Affected: `TRAINING_MODE_ON_SITE`/`'on_site'`, `REJECTION_REASON_NOT_SUITABLE`/`'not_suitable'`.
- Risk: Medium.

---

## 6. Explicitly Excluded Items

- Database column names, table names, SQL keywords.
- Generic code identifiers (`user_id`, `training_id`, `type`, `value`, `user`) — context-specific.
- Question keys (`what_to_learn`, `why_interested`) — business content fields, not status literals.
- HTTP status codes — already centralized in `HTTP_*`.
- Date formats — already centralized in `DATE_FORMAT` / `DATETIME_FORMAT`.
- Display/label strings not used as identifiers.

---

## 7. Final Verification

- Audit-only scope respected: **no application source file was created, modified, or deleted** during this task.
- Only file created/updated by this task: `backend/docs/HARDCODED_LITERALS_AUDIT_REPORT.md`.
- `git status` shows the pre-existing working-tree changes from prior tasks (preserved) plus the new report.
- No migrations, seeders, or destructive commands were run.

---

## 8. Final Response (summary for this task)

1. **Number of files inspected:** **201** PHP files (scan scope), plus the constants/enums/config sources.
2. **Number of findings by classification:** A — strong candidates identified (notification gaps, internal codes, messages); B — majority (existing constants available, reusable); C — context-specific; D — contract-sensitive; E — possible defects (2–3 confirmed value mismatches/inconsistencies).
3. **Most important findings:**
   - Status literals repeat across modules while exact constants exist (reuse path is clear).
   - Notification events `training_expiry` / `session_expiry` are not in the central catalogue.
   - Possible defects: `TRAINING_MODE_ON_SITE='on_site'` vs DB `onsite`; `REJECTION_REASON_NOT_SUITABLE='not_suitable'` vs DB `candidate_not_suitable`.
4. **Whether existing constants can be reused:** **Yes** — for the dominant status/notification/file/training/payment/role literals; no value changes were recommended.
5. **Contract-sensitive risks:** SQL literals, persisted notification types, API response strings — must be handled carefully before any centralization.
6. **Exact report path:** `backend/docs/HARDCODED_LITERALS_AUDIT_REPORT.md`.
7. **Confirmation:** no application code was modified by this audit task.

---

## 9. Appendix — Existing constant names referenced by findings

- `USER_ROLE_*` / `ROLE_*`, `USER_STATUS_*`, `COMPANY_STATUS_*`
- `TRAINING_STATUS_*`, `TRAINING_TYPE_*`, `TRAINING_MODE_*`, `SESSION_STATUS_*`
- `APPLICATION_STATUS_*`, `REJECTION_REASON_*`
- `PAYMENT_STATUS_*`, `CERTIFICATE_STATUS_*`, `APPEAL_STATUS_*`
- `NOTIFICATION_*`
- `FILE_TYPE_*`, `FILE_TYPE_ACADEMIC_CERTIFICATE`, `FILE_EXTENSION_*`
- `HTTP_*`, `ERROR_*`, `DATE_FORMAT`, `DATETIME_FORMAT`
