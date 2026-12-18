# Task 2 Implementation Report: Build Application API

**Project:** SWYNEX Recruitment Portal Simulator  
**Task:** Task 2 — Build Application API  
**Runtime Stack:** Node.js 22, TypeScript, Express 5, Vanilla HTML/CSS/JS  

---

## 1. Objective & Scope

Task 2 extends the approved Task 1 Recruitment Portal Simulator by delivering complete, well-validated **Create**, **List**, and **Status** API endpoints for live synthetic applications while preserving every Task 1 workflow rule, permission boundary, audit guarantee, and reference-dataset separation policy.

---

## 2. Implemented API Endpoints

### A. Create Application — `POST /api/applications`
- Implemented in `server.ts` -> `services.createDraft()` (`src/services.ts`).
- **Behavior:**
  - Enforces `candidate` actor role (`403 FORBIDDEN_ROLE` otherwise).
  - Validates required `job_id` (`400 MISSING_REQUIRED_FIELD`) and confirms the target job exists (`404 JOB_NOT_FOUND`) and is `open` (`409 JOB_CLOSED`).
  - Auto-generates unique text identifiers (`APP-0001`, `APP-0002`, ...) or validates an optional caller-supplied `application_id` (rejecting empty values with `400 INVALID_APPLICATION_ID`, collisions with `409 DUPLICATE_APPLICATION_ID`, and reserved `APPLICATION-XXXX` reference IDs with `409 RESERVED_REFERENCE_ID`).
  - Supports default `DRAFT` creation as well as optional atomic submission (`status: "SUBMITTED"` or `submit: true`), which requires a non-empty `cover_note` (`400`) and logs both `CREATED` (`DRAFT`) and `TRANSITION` (`DRAFT -> SUBMITTED`).
  - Rejects invalid initial statuses (`400 INVALID_INITIAL_STATUS`) and prevents duplicate active or `HIRED` applications per `(candidate_id, job_id)` (`409 DUPLICATE_ACTIVE_APPLICATION`), while permitting re-application after `REJECTED`, `WITHDRAWN`, `OFFER_DECLINED`, or a discarded `DRAFT`.
  - Returns **HTTP 201** with the enriched synthetic application payload.

### B. List & Retrieve Applications — `GET /api/applications` & `GET /api/applications/:application_id`
- Implemented in `server.ts` -> `services.listApplications()` and `services.getApplicationById()`.
- **Behavior:**
  - Enforces role-based visibility: `candidate` sees only their own applications; `recruiter`, `viewer`, and `admin` never see unsubmitted or discarded `DRAFT`s.
  - Supports optional query filters (`status`, `job_id`, `candidate_id`, `assigned_reviewer_id`, `include_discarded`) and returns `{"applications": []}` (`200`) when no records match.
  - Strictly excludes supplied reference practice records (`source_status !== null` / `APPLICATION-XXXX`).
  - Single-record retrieval (`GET /api/applications/:application_id`) enforces the same ownership (`403 FORBIDDEN_OWNERSHIP`) and draft privacy (`403 FORBIDDEN_DRAFT_PRIVACY`) rules.

### C. Application Status — `GET /api/applications/:application_id/status` & `PATCH /api/applications/:application_id/status`
- Implemented in `server.ts` -> `services.getApplicationStatus()` and `services.transitionApplication()`.
- **Status Retrieval (`GET`):**
  - Enforces actor authorization (`403` for cross-candidate access or non-candidate access to private `DRAFT`s; `404` if missing).
  - Returns `application_id`, `job_id`, `candidate_id`, `assigned_reviewer_id`, `status`, `is_discarded`, `is_terminal`, `allowed_next_statuses` (tailored to the requesting actor), `submitted_at`, `discarded_at`, and `updated_at`.
- **Status Update (`PATCH`):**
  - Accepts `{ status, note, cover_note }` (or `to_status`) and delegates directly to `services.transitionApplication()` and `validateTransition()` in `src/workflow.ts`.
  - Enforces all 11-state transitions, blocks `viewer` (`403 FORBIDDEN_VIEWER`) and `admin` (`403 FORBIDDEN_ADMIN`), enforces candidate ownership (`403 FORBIDDEN_OWNERSHIP`), locks terminal and discarded states (`409`), requires `cover_note` and an open job for `DRAFT -> SUBMITTED`, auto-assigns reviewer on `SUBMITTED -> UNDER_REVIEW`, and records every change in the immutable audit history.
  - Preserves `POST /api/applications/:application_id/transition` cleanly.

---

## 3. Data Handling & Discrepancy Documentation

- `original_data/` (`practice-data.csv`, `data-dictionary.csv`, `mock-input.json`, `validation-template.csv`) remains **completely unmodified**.
- `working_data/practice-data.csv` remains byte-for-byte identical to `original_data/practice-data.csv` and preserves all five columns (`application_id`, `role`, `status`, `submitted_date`, `reviewer_role`) across all 24 reference rows.
- **Discrepancy Note:** `data-dictionary.csv` labels `submitted_date` as `ISO date/time`, whereas the supplied example and all 24 rows use text placeholders (`Submitted Date 1`–`Submitted Date 5`), fictional `role` values (`owner`, `agent`, `requester`), and fictional `status` values (`open`, `pending`, `closed`). None of these are silently converted or mixed into live synthetic application records.
- `working_data/validation-template.csv` captures the populated `T01`–`T03` validation template rows without modifying `original_data/validation-template.csv`.

---

## 4. Automated Test & Verification Summary

- Test suite: `tests/application_api.test.ts` executed via `npm test` (`tsx --test tests/*.test.ts`).
- Result: **9 passed, 0 failed** across real HTTP requests against the Express application:
  1. Successful application creation (`DRAFT` and direct `SUBMITTED`, HTTP `201`).
  2. Application listing, private draft hiding, query filtering, empty array `[]`, and detail lookup (`200`).
  3. Status retrieval (`GET /api/applications/:id/status`) with actor-specific `allowed_next_statuses` (`200`).
  4. Valid status updates via `PATCH /status` and `POST /transition` through `HIRED` plus withdrawals from all 6 active pre-hire states (`200`).
  5. Missing required input (`X-User-Id`, `job_id`, submission `cover_note`, target `status`) rejected with HTTP `400`.
  6. Duplicate `application_id`, reserved `APPLICATION-0001` ID, duplicate active/`HIRED`, and closed job rejected with HTTP `409`; permitted re-applications verified.
  7. Invalid state transitions (`DRAFT -> WITHDRAWN`, stage skipping, premature `REJECTED`, terminal exit from `HIRED`) rejected with HTTP `409`.
  8. Unauthorized role and cross-candidate attempts rejected (`403` / `400`).
  9. Preservation of the 24 original practice records and 11 workflow states verified.

Full verbatim logs, live HTTP captures, and CSV validation records are stored in `evidence/task2/`.
