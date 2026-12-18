# Task 1: Initial Data Analysis & Candidate Workflow Design Report

**Project:** Recruitment Portal Simulator  
**Task:** Task 1: Design Candidate Workflow  
**Document Status:** Finalized Design and Verified Implementation

---

> [!IMPORTANT]
> **Strict Separation: Supplied Data vs. Proposed Portal Design**
>
> **Part 1** documents the files and values supplied inside `original_data/`. The original files are treated as read-only and are not modified.
>
> **Part 2** defines the finalized Recruitment Portal Simulator design, including the 11-state workflow, role permissions, four-table SQLite schema, Python + Flask + HTML/CSS/JavaScript technology stack, and validation requirements.
>
> Supplied practice values (`open`, `pending`, `closed`, `owner`, `agent`, `requester`, `recruiter`, `viewer`, and `Submitted Date 1`–`5`) are not automatically mapped to recruitment workflow states or portal user roles. The 24 supplied records remain reference/test data and are never treated as live portal applications.

# Part 1: Supplied Data Inspection

## 1. File-by-File Inventory

The `original_data/` directory contains four supplied files:

1. `data-dictionary.csv` — 6 lines: 1 header and 5 field definitions.
2. `practice-data.csv` — 25 lines: 1 header and 24 records.
3. `mock-input.json` — 170 lines: JSON array containing 24 objects.
4. `validation-template.csv` — 4 lines: 1 header and 3 blank test rows.

The original files are kept read-only. A separate working copy of `practice-data.csv` is maintained in `working_data/practice-data.csv`.

### A. `practice-data.csv` and `mock-input.json`

Both files contain the same 24 records (`APPLICATION-0001` through `APPLICATION-0024`) with matching values and ordering.

| Column / Key | Observed Data Type | Unique Values and Counts | Missing / Blank Values |
|---|---|---|---|
| `application_id` | Text | 24 unique IDs: `APPLICATION-0001` to `APPLICATION-0024` | 0 |
| `role` | Text (categorical) | `owner` (10), `agent` (8), `requester` (6) | 0 |
| `status` | Text (categorical) | `pending` (10), `open` (9), `closed` (5) | 0 |
| `submitted_date` | Text (placeholder labels) | `Submitted Date 1` (5), `Submitted Date 2` (5), `Submitted Date 3` (5), `Submitted Date 4` (5), `Submitted Date 5` (4) | 0 |
| `reviewer_role` | Text (categorical) | `recruiter` (15), `viewer` (9) | 0 |

### B. `data-dictionary.csv`

The file contains three columns and five field definitions. No missing values were observed across the five definitions.

| `field` | `example` | `meaning_or_unit` |
|---|---|---|
| `application_id` | `APPLICATION-0001` | Synthetic identifier; preserve as text |
| `role` | `owner` | Role; fictional practice value |
| `status` | `pending` | Status; fictional practice value |
| `submitted_date` | `Submitted Date 1` | ISO date/time |
| `reviewer_role` | `recruiter` | Reviewer role; fictional practice value |

### C. `validation-template.csv`

- **Columns:** `test_id`, `test_case`, `expected`, `observed`, `pass_fail`, `evidence`.
- **Rows:** Three initial template rows:
  - `T01`: Normal input
  - `T02`: Missing or empty input
  - `T03`: Constraint violation
- **Blank cells:** The `expected`, `observed`, `pass_fail`, and `evidence` columns are intentionally blank in the original template.

The implementation validation extends these initial cases into eight test cases, documented in Section 8.

## 2. Comparison: Practice Data and Data Dictionary

| Aspect | Comparison Result |
|---|---|
| Column names and order | All five columns in `practice-data.csv` match the field names in `data-dictionary.csv`. |
| `application_id` | Values follow the example and the rule to preserve identifiers as text. |
| `role` and `reviewer_role` | Structurally consistent with the dictionary's description of fictional practice values. |
| `status` | Structurally consistent with the dictionary's description of fictional practice values. |
| `submitted_date` | The dictionary describes the field as ISO date/time, but its example and all 24 supplied values are text placeholders rather than ISO timestamps. |

## 3. Identified Data-Quality Issues and Dataset Handling Policy

### 3.1 Placeholder `submitted_date` Values

All 24 records use repeating text labels (`Submitted Date 1` through `Submitted Date 5`) rather than ISO 8601 timestamps.

**Handling policy:**
- Preserve each original value in `submitted_date_raw`.
- Leave `submitted_at` as `NULL` for reference records.
- Do not invent dates or timestamps.

### 3.2 Self-Contradictory Dictionary Definition

The dictionary describes `submitted_date` as `ISO date/time`, but its example is `Submitted Date 1`, which is not an ISO timestamp.

The dictionary also does not specify allowed values, nullability, or field lengths.

### 3.3 Fictional Practice Values Are Not Recruitment States or Portal Roles

The supplied values `open`, `pending`, and `closed` are not the Recruitment Portal workflow states.

Likewise, `owner`, `agent`, and `requester` are not the portal's Candidate, Recruiter, Viewer, or Admin roles.

**Handling policy:**
- Preserve the supplied values in `source_status`, `source_role`, and `source_reviewer_role`.
- Do not automatically convert `open` to `SUBMITTED`, `pending` to `UNDER_REVIEW`, or `closed` to `HIRED`, `REJECTED`, or `WITHDRAWN`.

### 3.4 Viewer Assignments in the Practice Data

Nine of the 24 supplied records contain `viewer` as `reviewer_role`.

In the proposed portal, Viewer is strictly read-only and cannot change application status.

The supplied values are retained as reference data and are not used to grant portal permissions.

### 3.5 Missing Recruitment Information

The supplied dataset does not contain real candidate information such as names, email addresses, or resumes. It also does not contain actual job details such as job titles or departments.

**Handling policy:**
- Keep `original_data/` unchanged.
- Use `working_data/practice-data.csv` as a separate working copy.
- Treat all 24 supplied records as reference/test data, not live applications.
- Do not invent candidate IDs, job IDs, or actual dates.
- Any demo users and jobs created for the portal must be explicitly marked as synthetic.

### 3.6 Minor File Format Detail

The supplied `mock-input.json` duplicates the 24 records in `practice-data.csv` and ends without a trailing newline.

This does not change the record values or ordering.

---

# Part 2: Finalized Recruitment Portal Design

## 4. Finalized Recruitment Workflow

The Recruitment Portal uses **11 application workflow states**. Discarding a draft is recorded as an audit event and does not introduce an additional workflow state.

### 4.1 The 11 Application States

| # | State | Simple Explanation | Candidate Sees | Recruiter Sees | State Type |
|---|---|---|---|---|---|
| 1 | `DRAFT` | Candidate started an application but has not submitted it. It can be edited, submitted, or discarded. | Draft | Not visible to recruiters | Active |
| 2 | `SUBMITTED` | Candidate completed and submitted the application. | Application Submitted | Awaiting Review | Active |
| 3 | `UNDER_REVIEW` | A recruiter has started evaluating the application. | Under Review | Screening in Progress | Active |
| 4 | `SHORTLISTED` | Candidate passed initial screening and is selected for interviews. | Shortlisted | Ready for Interview | Active |
| 5 | `INTERVIEW_SCHEDULED` | An interview has been scheduled. | Interview Scheduled | Interview Stage | Active |
| 6 | `OFFER_EXTENDED` | Recruiter has sent a formal job offer. | Offer Received | Awaiting Candidate Reply | Active |
| 7 | `OFFER_ACCEPTED` | Candidate accepted the offer and is waiting for final hiring confirmation. | Offer Accepted | Candidate Accepted | Active |
| 8 | `OFFER_DECLINED` | Candidate declined the offer. | Offer Declined | Offer Declined | Terminal |
| 9 | `HIRED` | Recruiter confirmed the hire after offer acceptance. | Hired | Hired | Terminal |
| 10 | `REJECTED` | Recruiter decided not to advance the application. | Not Selected | Rejected | Terminal |
| 11 | `WITHDRAWN` | Candidate withdrew from the hiring process. | Withdrawn | Candidate Withdrew | Terminal |

### 4.2 Key Workflow Rules

**Terminal states**

The following states are terminal:
- `HIRED`
- `OFFER_DECLINED`
- `REJECTED`
- `WITHDRAWN`

Once an application reaches a terminal state, no further workflow transitions are allowed.

**Candidate withdrawal**

A Candidate may withdraw their own application from any of the six permitted active pre-hire states:

- `SUBMITTED`
- `UNDER_REVIEW`
- `SHORTLISTED`
- `INTERVIEW_SCHEDULED`
- `OFFER_EXTENDED`
- `OFFER_ACCEPTED`

**Draft cancellation**

A Candidate may discard their own unfinished `DRAFT` application.

Discarding:
- Sets `discarded_at` on the application row.
- Records a `DRAFT_DISCARDED` event in `application_status_history`.
- Does not create a twelfth workflow state.
- Prevents the discarded draft from being edited or submitted.
- Retains the application record so its audit history remains valid.

**Mandatory audit logging**

The following events must be recorded:
- Application creation: `CREATED`.
- Every workflow state change: `TRANSITION`.
- Draft cancellation: `DRAFT_DISCARDED`.

Each event records the acting user, actor role, and ISO 8601 timestamp.

**Duplicate application prevention**

A Candidate may have only one active or hired application for the same job at a time.

The rule includes:
- `DRAFT`
- `SUBMITTED`
- `UNDER_REVIEW`
- `SHORTLISTED`
- `INTERVIEW_SCHEDULED`
- `OFFER_EXTENDED`
- `OFFER_ACCEPTED`
- `HIRED`

The following do not block a future application to the same job:
- A discarded draft (`discarded_at IS NOT NULL`).
- `REJECTED`.
- `WITHDRAWN`.
- `OFFER_DECLINED`.

Applying to a different job remains allowed.

### 4.3 Finalized Workflow Diagram

```mermaid
flowchart LR
    DRAFT["DRAFT"] -->|Candidate submits| SUBMITTED["SUBMITTED"]
    DRAFT -.->|"Candidate discards (logged)"| DISCARDED(["Discarded Draft"])

    SUBMITTED -->|Recruiter starts review| UNDER_REVIEW["UNDER_REVIEW"]
    UNDER_REVIEW -->|Recruiter shortlists| SHORTLISTED["SHORTLISTED"]
    SHORTLISTED -->|Recruiter schedules interview| INTERVIEW_SCHEDULED["INTERVIEW_SCHEDULED"]
    INTERVIEW_SCHEDULED -->|Recruiter sends offer| OFFER_EXTENDED["OFFER_EXTENDED"]
    OFFER_EXTENDED -->|Candidate accepts| OFFER_ACCEPTED["OFFER_ACCEPTED"]
    OFFER_ACCEPTED -->|Recruiter confirms hire| HIRED["HIRED (Terminal)"]

    UNDER_REVIEW -->|Recruiter rejects| REJECTED["REJECTED (Terminal)"]
    SHORTLISTED -->|Recruiter rejects| REJECTED
    INTERVIEW_SCHEDULED -->|Recruiter rejects| REJECTED

    OFFER_EXTENDED -->|Candidate declines| OFFER_DECLINED["OFFER_DECLINED (Terminal)"]

    SUBMITTED -->|Candidate withdraws| WITHDRAWN["WITHDRAWN (Terminal)"]
    UNDER_REVIEW -->|Candidate withdraws| WITHDRAWN
    SHORTLISTED -->|Candidate withdraws| WITHDRAWN
    INTERVIEW_SCHEDULED -->|Candidate withdraws| WITHDRAWN
    OFFER_EXTENDED -->|Candidate withdraws| WITHDRAWN
    OFFER_ACCEPTED -->|Candidate withdraws| WITHDRAWN
```

## 5. Role Definitions, Permissions, and State Transition Matrix

### 5.1 Portal Roles

**Candidate**
- Applies for available jobs.
- Creates, edits, and discards their own drafts.
- Submits their own applications.
- Accepts or declines their own offers.
- Withdraws their own applications from permitted active pre-hire states.
- Cannot modify another candidate's application.

**Recruiter**
- Reviews submitted applications.
- Starts application reviews.
- Shortlists candidates.
- Schedules interviews.
- Extends offers.
- Rejects applications from permitted review/interview stages.
- Confirms hiring after an offer has been accepted.

**Viewer**
- Can view application information and status history.
- Has read-only access.
- Cannot create, edit, discard, or change application status.

**Admin**
- Creates and manages user accounts.
- Creates and manages job postings.
- Opens or closes jobs.
- Assigns Recruiter reviewers.
- Cannot bypass workflow transitions, duplicate checks, or audit logging.

### 5.2 Role Permissions Summary

| Action | Candidate | Recruiter | Viewer | Admin |
|---|---|---|---|---|
| Create, edit, or discard a draft | Own applications only | No | No | No |
| View applications and audit history | Own applications only | Recruitment scope | Read-only | Yes |
| Candidate transitions | Own applications only | No | No | No |
| Recruiter transitions | No | Yes | No | No |
| Manage users and jobs | No | No | No | Yes |
| Assign reviewers | No | No | No | Yes, Recruiter only |
| Bypass workflow rules or audit logs | No | No | No | No |

### 5.3 State Transition Matrix

| From State | To State / Action | Permitted Role | Conditions and Constraints |
|---|---|---|---|
| New | `DRAFT` | Candidate | Job must be open. Duplicate application checks must pass. Log `CREATED`. |
| `DRAFT` | Discard Draft | Candidate | Own application only. Set `discarded_at` and log `DRAFT_DISCARDED`. |
| `DRAFT` | `SUBMITTED` | Candidate | Own active draft only. Required fields must be valid and job must be open. Set `submitted_at` and log `TRANSITION`. |
| `SUBMITTED` | `UNDER_REVIEW` | Recruiter | Recruiter begins reviewing the application. |
| `UNDER_REVIEW` | `SHORTLISTED` | Recruiter | Candidate passes initial screening. |
| `UNDER_REVIEW` | `REJECTED` | Recruiter | Candidate is rejected during screening. |
| `SHORTLISTED` | `INTERVIEW_SCHEDULED` | Recruiter | Interview is scheduled. |
| `SHORTLISTED` | `REJECTED` | Recruiter | Candidate is rejected before interview scheduling. |
| `INTERVIEW_SCHEDULED` | `OFFER_EXTENDED` | Recruiter | Recruiter extends a formal offer. |
| `INTERVIEW_SCHEDULED` | `REJECTED` | Recruiter | Candidate is rejected after the interview stage. |
| `OFFER_EXTENDED` | `OFFER_ACCEPTED` | Candidate | Owning candidate accepts the offer. |
| `OFFER_EXTENDED` | `OFFER_DECLINED` | Candidate | Owning candidate declines the offer. |
| `OFFER_ACCEPTED` | `HIRED` | Recruiter | Recruiter confirms hiring. |
| Six active pre-hire states | `WITHDRAWN` | Candidate | Owning candidate only. Allowed from `SUBMITTED`, `UNDER_REVIEW`, `SHORTLISTED`, `INTERVIEW_SCHEDULED`, `OFFER_EXTENDED`, and `OFFER_ACCEPTED`. |
| Terminal states | Any transition | None | Blocked. |
| Any state | Any transition | Viewer | Blocked. |
| Any state | Any workflow transition | Admin | Blocked. |

All successful state changes must be recorded in the audit history.

## 6. Finalized Database Schema and Technology Stack

### 6.1 Chosen Technology Stack

- **Backend:** Python with Flask.
- **Database:** SQLite.
- **Frontend:** HTML, CSS, and JavaScript.
- **Application interface:** Flask-served web application.

### 6.2 Engineering Constraints

1. **Foreign key enforcement:** Every SQLite database connection must execute `PRAGMA foreign_keys = ON;`.
2. **Atomic transactions:** Application creation, status transitions, and draft discards must update the application and its audit history in a single atomic transaction.
3. **Text identifiers:** Application IDs must remain `TEXT`, not integers.
4. **Reference/live separation:** `working_data/practice-data.csv` is reference/test input only. No candidate IDs, job IDs, or real submission timestamps are fabricated for the supplied records.
5. **Synthetic demo records:** Demo users and jobs are marked with `is_synthetic = 1`.
6. **Database-level duplicate prevention:** A SQLite partial unique index enforces the one-active-application-per-candidate-per-job rule.

### 6.3 Table 1: `users`

Stores Candidate, Recruiter, Viewer, and Admin accounts.

| Column | SQLite Type | Key / Constraint | Nullable? | Description |
|---|---|---|---|---|
| `user_id` | `TEXT` | Primary Key | No | Unique user identifier. |
| `full_name` | `TEXT` | — | No | Display name. |
| `email` | `TEXT` | UNIQUE | No | Unique account email. |
| `role` | `TEXT` | CHECK: candidate, recruiter, viewer, admin | No | Portal role. |
| `is_synthetic` | `INTEGER` | CHECK: 0 or 1; DEFAULT 0 | No | Indicates demo/testing account. |
| `created_at` | `TEXT` | ISO 8601 | No | Account creation timestamp. |

### 6.4 Table 2: `jobs`

Stores job postings created by Admins.

| Column | SQLite Type | Key / Constraint | Nullable? | Description |
|---|---|---|---|---|
| `job_id` | `TEXT` | Primary Key | No | Unique job identifier. |
| `title` | `TEXT` | — | No | Job title. |
| `department` | `TEXT` | — | Yes | Optional department. |
| `job_status` | `TEXT` | CHECK: open or closed | No | Controls availability for new applications. |
| `created_by` | `TEXT` | Foreign Key → `users.user_id` | No | Admin who created the job. |
| `is_synthetic` | `INTEGER` | CHECK: 0 or 1; DEFAULT 0 | No | Indicates demo/testing job. |
| `created_at` | `TEXT` | ISO 8601 | No | Job creation timestamp. |

### 6.5 Table 3: `applications`

Stores live portal applications and keeps supplied reference fields separate from workflow fields.

| Column | SQLite Type | Key / Constraint | Nullable? | Description |
|---|---|---|---|---|
| `application_id` | `TEXT` | Primary Key | No | Preserved text identifier. |
| `job_id` | `TEXT` | Foreign Key → `jobs.job_id` | Yes* | Linked job posting. |
| `candidate_id` | `TEXT` | Foreign Key → `users.user_id` | Yes* | Owning candidate. |
| `assigned_reviewer_id` | `TEXT` | Foreign Key → `users.user_id` | Yes | Assigned Recruiter. |
| `source_role` | `TEXT` | — | Yes | Original supplied role value. |
| `source_status` | `TEXT` | — | Yes | Original supplied status value. |
| `source_reviewer_role` | `TEXT` | — | Yes | Original supplied reviewer role. |
| `status` | `TEXT` | CHECK: 11 workflow states or NULL | Yes* | Proposed portal workflow state. |
| `submitted_date_raw` | `TEXT` | — | Yes | Original supplied date placeholder. |
| `submitted_at` | `TEXT` | ISO 8601 | Yes | Actual portal submission timestamp. |
| `discarded_at` | `TEXT` | ISO 8601 | Yes | Draft discard timestamp. |
| `updated_at` | `TEXT` | ISO 8601 | No | Last update timestamp. |

**Required versus nullable fields**

For live portal applications, `job_id`, `candidate_id`, and `status` are required and validated by the application. They may be `NULL` only for unlinked reference records, if such records are stored in the database.

Reference records must not be treated as live portal applications.

### 6.6 SQLite Partial Unique Index

The following index enforces duplicate application prevention:

```sql
CREATE UNIQUE INDEX idx_one_active_app_per_candidate_job
ON applications (candidate_id, job_id)
WHERE candidate_id IS NOT NULL
  AND job_id IS NOT NULL
  AND status IS NOT NULL
  AND discarded_at IS NULL
  AND status NOT IN ('REJECTED', 'WITHDRAWN', 'OFFER_DECLINED');
```

**Excluded from uniqueness:**
- Rows where `discarded_at IS NOT NULL`.
- Applications with status `REJECTED`.
- Applications with status `WITHDRAWN`.
- Applications with status `OFFER_DECLINED`.
- Unlinked reference rows where candidate, job, or status is `NULL`.

**Included in uniqueness:**
- `DRAFT`
- `SUBMITTED`
- `UNDER_REVIEW`
- `SHORTLISTED`
- `INTERVIEW_SCHEDULED`
- `OFFER_EXTENDED`
- `OFFER_ACCEPTED`
- `HIRED`

A `HIRED` application therefore blocks another application by the same candidate for the same job. Applications for different jobs remain allowed.

### 6.7 Table 4: `application_status_history`

Stores the application's audit history.

| Column | SQLite Type | Key / Constraint | Nullable? | Description |
|---|---|---|---|---|
| `history_id` | `INTEGER` | Primary Key, AUTOINCREMENT | No | Unique audit event ID. |
| `application_id` | `TEXT` | Foreign Key → `applications.application_id` | No | Application affected. |
| `event_type` | `TEXT` | CHECK: CREATED, TRANSITION, DRAFT_DISCARDED | No | Type of event. |
| `from_status` | `TEXT` | CHECK: 11 states or NULL | Yes | Previous state. |
| `to_status` | `TEXT` | CHECK: 11 states or NULL | Yes | New state; NULL for draft discard. |
| `changed_by_user_id` | `TEXT` | Foreign Key → `users.user_id` | No | User who performed the action. |
| `changed_by_role` | `TEXT` | CHECK: candidate or recruiter | No | Actor role at the time of the event. |
| `note` | `TEXT` | — | Yes | Optional reason or comment. |
| `changed_at` | `TEXT` | ISO 8601 | No | Event timestamp. |

**Audit event rules:**
- `CREATED`: `from_status` is `NULL` and `to_status` is `DRAFT`.
- `TRANSITION`: Records the previous and new workflow states.
- `DRAFT_DISCARDED`: `from_status` is `DRAFT` and `to_status` is `NULL`.

All three event types are recorded with the acting user and timestamp.

### 6.8 Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ JOBS : "creates"
    USERS ||--o{ APPLICATIONS : "owns as candidate"
    USERS ||--o{ APPLICATIONS : "assigned as reviewer"
    JOBS ||--o{ APPLICATIONS : "receives"
    APPLICATIONS ||--o{ APPLICATION_STATUS_HISTORY : "logs events"
    USERS ||--o{ APPLICATION_STATUS_HISTORY : "performs action"
```

## 7. Assumptions and Limitations

1. **Reference-only practice dataset:** The 24 supplied records do not contain candidate identities, job identities, or valid ISO timestamps. The original data remains unchanged, and the working copy is used only for reference and testing.

2. **Discarded drafts retained for audit integrity:** Discarding a draft uses `discarded_at` rather than deleting the application row. This preserves the audit history and its foreign key relationship without adding another workflow state.

3. **Rejection requires review before a decision:** A Recruiter may reject an application from `UNDER_REVIEW`, `SHORTLISTED`, or `INTERVIEW_SCHEDULED`. Applications cannot be rejected directly from `SUBMITTED` or skip the required review process.

4. **Reviewer assignment constraint:** Only Admin users can assign reviewers. Backend validation ensures that the assigned user has the `recruiter` role, never the `viewer` role.

5. **Single active application per job:** The partial unique index prevents a candidate from holding two simultaneous active applications for the same job. A hired application also blocks re-application to that job. Re-application is permitted after `REJECTED`, `WITHDRAWN`, `OFFER_DECLINED`, or a discarded draft.

6. **Local demonstration environment:** The application uses a local SQLite database and a simulated user-switching mechanism. It is intended for demonstration and evaluation, not production deployment with real candidate information.

7. **Synthetic demo records:** Demo users and jobs are clearly identified as synthetic. They do not represent real applicants or job vacancies.

## 8. Validation Plan and Execution Results

The original `validation-template.csv` provides three initial test categories: normal input, missing or empty input, and constraint violation.

The implementation expands these into eight test cases covering workflow transitions, validation, permissions, ownership, draft discard, duplicate prevention, and dataset preservation.

**Execution summary:** All eight automated tests passed.

| Test ID | Scenario | Expected Result | Actual Result | Result | Evidence |
|---|---|---|---|---|---|
| `T01` | Valid submission, hiring lifecycle, and withdrawal from all permitted active pre-hire states | Valid transitions succeed; withdrawal works from all six permitted states; audit events are recorded. | Full lifecycle and withdrawal checks passed. | PASS | `evidence/validation-results.csv`; `evidence/test-run-output.txt` |
| `T02` | Missing required application information | Invalid requests return HTTP 400; no invalid application or audit event is saved. | Missing required fields were rejected as expected. | PASS | `evidence/validation-results.csv`; `evidence/test-run-output.txt` |
| `T03` | Invalid transitions and terminal-state locks | Disallowed transitions are blocked; terminal states cannot be changed. | Invalid transitions and terminal-state exits were blocked. | PASS | `evidence/validation-results.csv`; `evidence/test-run-output.txt` |
| `T04` | Viewer attempts to change application status | Viewer receives HTTP 403; read access remains available. | Viewer write attempts were denied; read access succeeded. | PASS | `evidence/validation-results.csv`; `evidence/test-run-output.txt` |
| `T05` | Candidate attempts to modify another candidate's application | Unauthorized actions return HTTP 403; the owner's application remains unchanged. | Cross-candidate access and modification attempts were denied. | PASS | `evidence/validation-results.csv`; `evidence/test-run-output.txt` |
| `T06` | Candidate discards own unfinished draft | `discarded_at` is set; `DRAFT_DISCARDED` is logged; no additional state is created; later submission is blocked. | Draft discard and audit checks passed. | PASS | `evidence/validation-results.csv`; `evidence/test-run-output.txt` |
| `T07` | Duplicate application constraint and re-application rules | Duplicate active or hired applications are blocked; different jobs and permitted re-applications succeed. | Duplicate prevention and re-application checks passed. | PASS | `evidence/validation-results.csv`; `evidence/test-run-output.txt` |
| `T08` | Practice dataset preservation and database integrity | Original files remain unchanged; working copy matches supplied data; foreign keys are enforced. | Dataset preservation, reference-data separation, and foreign key checks passed. | PASS | `evidence/validation-results.csv`; `evidence/test-run-output.txt` |

### 8.1 Detailed Test Coverage

**T01: Valid workflow**

- Candidate creates and submits an application.
- Recruiter progresses the application through the permitted hiring stages.
- Candidate accepts the offer.
- Recruiter confirms hiring.
- Candidate withdrawal is tested from all six permitted active pre-hire states.
- Audit history is checked for the relevant events.

**T02: Missing required information**

- Missing `job_id`.
- Missing actor information.
- Incomplete submission information.
- Invalid requests must not create an application or audit record.

**T03: Invalid transitions**

- Skipping required workflow stages.
- Direct rejection from `SUBMITTED`.
- Attempting `DRAFT` to `WITHDRAWN` instead of using draft discard.
- Attempting transitions out of terminal states.
- Attempting an Admin workflow bypass.

**T04: Viewer permissions**

- Viewer attempts to change application status.
- Viewer read access is checked.
- Admin assignment of a Viewer as a reviewer is rejected.

**T05: Candidate ownership**

- Candidate B attempts to edit, discard, submit, accept or decline an offer on, or withdraw Candidate A's application.
- Unauthorized access is denied.

**T06: Draft discard**

- Candidate discards their own unfinished draft.
- `discarded_at` is populated.
- A `DRAFT_DISCARDED` audit event is created with `to_status = NULL`.
- No additional workflow state is introduced.
- A discarded draft cannot subsequently be submitted.

**T07: Duplicate application rules**

- A second active application for the same candidate and job is blocked.
- A different job can be applied to.
- Re-application is permitted after `WITHDRAWN`, `REJECTED`, `OFFER_DECLINED`, or a discarded draft.
- A `HIRED` application continues to block a duplicate for the same job.

**T08: Dataset and database integrity**

- Original supplied data is preserved.
- The working copy retains the supplied 24 records.
- Reference data remains separate from live application data.
- SQLite foreign key enforcement is enabled.
- Invalid foreign key references are rejected.

### 8.2 Test Execution Evidence

The automated test suite was executed using:

```bash
python -m unittest discover -s tests -v
```

Recorded result:

```text
test_T01_valid_submission_hire_and_withdrawals_from_all_active_pre_hire_states ... ok
test_T02_missing_required_application_information ... ok
test_T03_invalid_state_transitions_and_terminal_locks ... ok
test_T04_viewer_cannot_change_application_status ... ok
test_T05_candidate_cannot_modify_another_candidates_application ... ok
test_T06_candidate_discards_own_draft_with_audit_log_and_no_extra_state ... ok
test_T07_duplicate_active_application_and_reapplication_rules ... ok
test_T08_practice_dataset_preservation_and_db_integrity ... ok

Ran 8 tests in 1.761s

OK
```

The detailed validation results are maintained separately in:

- `evidence/validation-results.csv`
- `evidence/test-run-output.txt`

---

# Final Status

The Recruitment Portal Simulator design defines:

- An 11-state application workflow.
- Clear Candidate, Recruiter, Viewer, and Admin permissions.
- Candidate ownership and draft-discard rules.
- Mandatory audit logging.
- A four-table SQLite database design.
- Database-level duplicate application prevention.
- Strict separation between supplied reference data and live portal applications.
- Eight automated validation cases.

**Validation outcome:** 8 out of 8 automated tests passed.

**Original dataset policy:** Supplied original files are retained unchanged.

**Implementation status:** The local Flask application was launched and manually tested, including the application lifecycle, audit history, terminal-state restrictions, Viewer read-only access, Admin reviewer assignment, duplicate prevention, and persistence across an application restart.

**Conclusion:** Task 1's candidate workflow design and its local demonstration implementation have been completed and validated against the documented requirements.