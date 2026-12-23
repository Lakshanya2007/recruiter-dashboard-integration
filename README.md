# Recruitment Portal Simulator (Internship Tasks 1, 2 & 3)

A self-contained, local/sandbox **Recruitment Portal Simulator** implementing the approved 11-state candidate application workflow (Task 1) and the full RESTful **Application API** (Task 2) with strict role-based permissions, ownership enforcement, duplicate-application prevention, immutable audit logging, and strict separation of supplied reference practice data.

---

## Task 2 Objective

Build and validate the **Application API** layer on top of Task 1's Recruitment Portal Simulator without breaking existing workflow rules, role constraints, or reference dataset isolation:

- **Create Application:** `POST /api/applications` (draft creation or atomic create-and-submit, synthetic ID generation/validation, duplicate protection, HTTP `201`)
- **List & Inspect Applications:** `GET /api/applications` (role-scoped listing, private draft hiding, query filtering, empty `[]` on unmatched filters, zero mixing with reference records) and `GET /api/applications/:application_id`
- **Application Status:** `GET /api/applications/:application_id/status` and `PATCH /api/applications/:application_id/status` (while preserving `POST /api/applications/:application_id/transition`), all routed through the shared workflow and service validation layer

---

## Technology Stack

- **Runtime:** Node.js 22 (`v22.24.0`), TypeScript (`tsx` + `tsc`)
- **Backend Framework:** Express 5 (`server.ts`, `src/workflow.ts`, `src/services.ts`, `src/store.ts`)
- **Storage:** In-memory `Map`/`Array` store (`src/store.ts`) seeded with clearly labelled `[SYNTHETIC]` demo users and jobs
- **Frontend:** Vanilla HTML, CSS, and JavaScript (`public/index.html`, `public/static/styles.css`, `public/static/app.js`)
- **Testing:** Node.js built-in test runner (`node:test` + `node:assert/strict`) executed via `tsx --test`

---

## Project Structure

```text
.
├── server.ts                                # Express server entrypoint & HTTP API routes
├── src/
│   ├── workflow.ts                          # 11-state workflow rules, transition matrix & WorkflowError
│   ├── store.ts                             # In-memory store & synthetic demo user/job seeding
│   └── services.ts                          # Business logic, RBAC checks, audit log & CSV loader
├── public/
│   ├── index.html                           # Role-based UI workspace & Reference Data tab
│   └── static/
│       ├── app.js                           # Client-side state & API integration
│       └── styles.css                       # Portal styling
├── tests/
│   └── application_api.test.ts              # Automated Task 1 & Task 2 HTTP API test suite
├── original_data/                           # IMMUTABLE supplied reference files (never modified)
│   ├── data-dictionary.csv
│   ├── mock-input.json
│   ├── practice-data.csv
│   └── validation-template.csv
├── working_data/
│   ├── practice-data.csv                    # Verbatim working copy of the 24 reference rows
│   └── validation-template.csv              # Populated Task 2 working validation template
├── documentation/
│   ├── initial-analysis-report.md           # Task 1 design & data analysis report
│   └── task2-application-api-report.md      # Task 2 Application API implementation report
├── evidence/
│   ├── test-run-output.txt                  # Task 1 test run output
│   ├── validation-results.csv               # Task 1 validation results
│   └── task2/
│       ├── README.md                        # Task 2 evidence index & screenshot capture checklist
│       ├── test-run-output.txt              # Verbatim Task 2 `npm test` execution output
│       ├── api-examples.md                  # Captured live HTTP request/response examples
│       └── validation-results.csv           # Recorded Task 2 validation results (T01–T09)
├── package.json
├── tsconfig.json
└── .env.example
```

---

## Setup & Running Locally

### Prerequisites
- Node.js 22+ and npm

### 1. Install Dependencies
```bash
npm install
```

### 2. Run the Application
Development mode (starts Express on `http://0.0.0.0:3000`):
```bash
npm run dev
```

Or build and run the compiled JavaScript output:
```bash
npm run build
npm start
```

Open `http://localhost:3000` in your browser (or call `/api/*` endpoints directly).

### 3. Execute Automated Tests & Type Checks
```bash
npm test
npm run lint
npm run build
```

---

## API Endpoint Documentation

All `/api/applications*` endpoints identify the acting simulated user via the `X-User-Id` header (or `user_id` query parameter / `actor_user_id` request body field).

Seeded synthetic actors include:
- Candidates: `USR-CAND-01`, `USR-CAND-02`
- Recruiters: `USR-REC-01`, `USR-REC-02`
- Viewer: `USR-VIEW-01`
- Admin: `USR-ADM-01`

### Endpoint Summary

| Method | Path | Permitted Roles | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | Public | Health check (`{"status":"ok"}`) |
| `GET` | `/api/workflow-meta` | Public | Returns the 11 workflow states, terminal states, and active pre-hire states |
| `GET` | `/api/users` | Public | List simulated portal users |
| `POST` | `/api/users` | `admin` | Create synthetic portal user (`201`) |
| `GET` | `/api/jobs` | Public | List job postings |
| `POST` | `/api/jobs` | `admin` | Create synthetic job posting (`201`) |
| `PATCH` | `/api/jobs/:job_id/status` | `admin` | Open or close a job (`open` / `closed`) |
| `POST` | `/api/applications` | `candidate` | **Task 2 Create:** Create a `DRAFT` or submit directly (`SUBMITTED`) (`201`) |
| `GET` | `/api/applications` | All roles (scoped) | **Task 2 List:** List visible applications with optional query filters (`200`) |
| `GET` | `/api/applications/:application_id` | Owner `candidate`, `recruiter`, `viewer`, `admin` | Retrieve a single visible application (`200`) |
| `GET` | `/api/applications/:application_id/status` | Owner `candidate`, `recruiter`, `viewer`, `admin` | **Task 2 Status Read:** Retrieve current workflow status & allowed transitions (`200`) |
| `PATCH` | `/api/applications/:application_id/status` | `candidate`, `recruiter` (per transition matrix) | **Task 2 Status Update:** Transition workflow state and record audit history (`200`) |
| `PATCH` | `/api/applications/:application_id` | Owner `candidate` | Edit `cover_note` on an unsubmitted `DRAFT` |
| `POST` | `/api/applications/:application_id/discard` | Owner `candidate` | Discard own `DRAFT` (`DRAFT_DISCARDED` audit event) |
| `POST` | `/api/applications/:application_id/transition` | `candidate`, `recruiter` | Preserved Task 1 transition endpoint (`200`) |
| `POST` | `/api/applications/:application_id/assign-reviewer` | `admin` | Assign a `recruiter` reviewer to a non-draft application |
| `GET` | `/api/applications/:application_id/history` | Owner `candidate`, `recruiter`, `viewer`, `admin` | View immutable audit history |
| `GET` | `/api/reference-data` | Public | Read-only 24 supplied practice records (`is_live_application_data: false`) |

### Request & Response Examples

#### 1. Create Application (`POST /api/applications`)
Request:
```http
POST /api/applications
X-User-Id: USR-CAND-01
Content-Type: application/json

{
  "job_id": "JOB-0001",
  "cover_note": "Synthetic Task 2 API test application"
}
```
Response (`201 Created`):
```json
{
  "application": {
    "application_id": "APP-0001",
    "job_id": "JOB-0001",
    "candidate_id": "USR-CAND-01",
    "assigned_reviewer_id": null,
    "status": "DRAFT",
    "cover_note": "Synthetic Task 2 API test application",
    "submitted_at": null,
    "discarded_at": null,
    "is_discarded": false,
    "allowed_next_statuses": ["SUBMITTED"],
    "can_discard_draft": true,
    "can_edit_draft": true
  }
}
```
Optional fields:
- `application_id`: custom unique text ID (rejects duplicates with `409 DUPLICATE_APPLICATION_ID` and rejects `APPLICATION-XXXX` reference IDs with `409 RESERVED_REFERENCE_ID`).
- `status: "SUBMITTED"` or `submit: true`: atomically creates the `DRAFT` (`CREATED`) and submits it (`TRANSITION` `DRAFT -> SUBMITTED`, requiring non-empty `cover_note`).

#### 2. List Applications (`GET /api/applications`)
Supports optional query filters: `status`, `job_id`, `candidate_id`, `assigned_reviewer_id`, `include_discarded`.
- Candidates see only their own applications; recruiters, viewers, and admins never see unsubmitted or discarded `DRAFT`s.
- Returns `{"applications": []}` (`200 OK`) when no matching records exist.

Request:
```http
GET /api/applications?status=SUBMITTED
X-User-Id: USR-REC-01
```
Response (`200 OK`):
```json
{
  "applications": [
    {
      "application_id": "APP-0001",
      "job_id": "JOB-0001",
      "candidate_id": "USR-CAND-01",
      "status": "SUBMITTED",
      "allowed_next_statuses": ["UNDER_REVIEW"]
    }
  ]
}
```

#### 3. Get Application Status (`GET /api/applications/:application_id/status`)
Request:
```http
GET /api/applications/APP-0001/status
X-User-Id: USR-CAND-01
```
Response (`200 OK`):
```json
{
  "application_id": "APP-0001",
  "job_id": "JOB-0001",
  "candidate_id": "USR-CAND-01",
  "assigned_reviewer_id": null,
  "status": "DRAFT",
  "is_discarded": false,
  "is_terminal": false,
  "allowed_next_statuses": ["SUBMITTED"],
  "submitted_at": null,
  "discarded_at": null,
  "updated_at": "2026-12-18T05:32:35Z"
}
```

#### 4. Update Application Status (`PATCH /api/applications/:application_id/status`)
Accepts `status` (or `to_status`), optional `note`, and optional `cover_note`.
Request:
```http
PATCH /api/applications/APP-0001/status
X-User-Id: USR-REC-01
Content-Type: application/json

{
  "status": "UNDER_REVIEW",
  "note": "Started screening"
}
```
Error response example (`403 Forbidden` when `viewer` attempts status update):
```json
{
  "error": "Viewer role is read-only and cannot change application status.",
  "code": "FORBIDDEN_VIEWER"
}
```

---

## Input Data Description & Discrepancy Note

The supplied dataset in `original_data/` (`practice-data.csv`, `mock-input.json`, `data-dictionary.csv`, `validation-template.csv`) and `working_data/practice-data.csv` contains **24 reference records** (`APPLICATION-0001`–`APPLICATION-0024`) with five preserved fields:

- `application_id`
- `role` (`owner`, `agent`, `requester`)
- `status` (`pending`, `open`, `closed`)
- `submitted_date` (`Submitted Date 1`–`Submitted Date 5`)
- `reviewer_role` (`recruiter`, `viewer`)

**Documented Data Discrepancy:**
`original_data/data-dictionary.csv` defines `submitted_date` as `ISO date/time`, yet its own example and all 24 records in `practice-data.csv` / `mock-input.json` contain placeholder strings (`Submitted Date 1` through `Submitted Date 5`) rather than ISO-8601 timestamps. In addition, the supplied `status` (`open`, `pending`, `closed`) and `role` (`owner`, `agent`, `requester`) values do not correspond to the portal's 11 workflow states or 4 portal roles. Per project rules, these 24 records are preserved verbatim without inventing dates, candidate IDs, or job IDs, and are isolated from live synthetic portal applications.

---

## Original-to-Output Data Workflow

1. **Immutable Source (`original_data/`):** Never modified.
2. **Working Reference Copy (`working_data/practice-data.csv`):** Loaded read-only by `loadReferencePracticeData()` and exposed solely via `GET /api/reference-data` with `is_live_application_data: false`.
3. **Live Synthetic Applications (`src/store.ts`, `src/services.ts`):** Created via `POST /api/applications` using synthetic user/job IDs (`USR-CAND-*`, `JOB-*`) and `APP-*` identifiers, validated by `src/workflow.ts`, updated via `PATCH /api/applications/:id/status` or `POST /api/applications/:id/transition`, and recorded in the immutable audit trail.
4. **Validation Output (`working_data/validation-template.csv`, `evidence/task2/`):** Populated from real automated test execution (`tests/application_api.test.ts`) and live HTTP captures (`evidence/task2/api-examples.md`).

---

## Assumptions, Design Decisions & Known Limitations

- **Shared Validation Path:** `PATCH /api/applications/:application_id/status` and `POST /api/applications/:application_id/transition` both invoke `transitionApplication()` and `validateTransition()`, guaranteeing zero workflow bypasses.
- **Simulated Authentication:** Actor identity is supplied via `X-User-Id` (or `user_id`/`actor_user_id`) for local/sandbox evaluation rather than production OAuth/password auth.
- **In-Memory Sandbox Persistence:** To run natively in the Node.js 22 sandbox without native SQLite compilation addons, live portal state uses an in-memory `Map`/`Array` store seeded on startup; state resets when the server process restarts.
- **Manual Screenshots:** Automated test logs and live JSON captures are recorded under `evidence/task2/`; visual browser screenshots must be captured manually from the running UI per `evidence/task2/README.md`.

---

## Validation Results

Executing `npm test` ran **9/9 automated tests** against a live HTTP Express server (`0 failures`):

- `T01` (`PASS`): Normal Create (`201`), List/Filter (`200`), Status GET (`200`), Status PATCH / POST transition (`200`), full `HIRED` lifecycle, and withdrawals across all 6 active pre-hire states.
- `T02` (`PASS`): Missing/empty inputs (`X-User-Id`, `job_id`, submission `cover_note`, target `status`) rejected with HTTP `400`.
- `T03` (`PASS`): Constraint violations (duplicate `application_id`, reserved `APPLICATION-0001`, duplicate active/`HIRED` application, closed job) rejected with HTTP `409`; invalid transitions/terminal locks (`409`), unauthorized role/ownership attempts (`403`/`400`), and 24-row dataset isolation verified.

See `evidence/task2/validation-results.csv` and `evidence/task2/test-run-output.txt` for full recorded evidence.
---

## Task 3: Recruiter Dashboard Integration

### Objective
Integrated a recruiter dashboard to support application review and recruitment workflow management.

### Key Features
- Application listing for recruiters.
- Status-based filtering.
- Application review workflow.
- Reviewer assignment display.
- Valid application status transitions.
- Application audit log access.

### Validation
The recruiter workflow was manually verified using synthetic application APP-0001.

| Validation | Result |
|---|---|
| View submitted application | Passed |
| Start application review | Passed |
| Shortlist application | Passed |

Existing automated API test suite: **9 passed, 0 failed**.

### Run the Project
```bash
npm install
npm run dev