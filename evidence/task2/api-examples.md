# Task 2 Live API Request & Response Evidence

Captured directly from the running Express server at `http://127.0.0.1:3000` using synthetic demo users.

## 1. Create Synthetic Draft Application (201)
```http
POST /api/applications
X-User-Id: USR-CAND-01

{
  "job_id": "JOB-0001",
  "cover_note": "Synthetic Task 2 API test application"
}
```
**Response: HTTP 201**
```json
{
  "application": {
    "application_id": "APP-0001",
    "job_id": "JOB-0001",
    "candidate_id": "USR-CAND-01",
    "assigned_reviewer_id": null,
    "source_role": null,
    "source_status": null,
    "source_reviewer_role": null,
    "status": "DRAFT",
    "cover_note": "Synthetic Task 2 API test application",
    "submitted_date_raw": null,
    "submitted_at": null,
    "discarded_at": null,
    "updated_at": "2026-12-18T05:32:35Z",
    "job_title": "[SYNTHETIC] Full Stack Development Intern",
    "job_department": "Engineering",
    "job_status": "open",
    "candidate_name": "[SYNTHETIC] Candidate One",
    "assigned_reviewer_name": null,
    "is_discarded": false,
    "allowed_next_statuses": [
      "SUBMITTED"
    ],
    "can_discard_draft": true,
    "can_edit_draft": true
  }
}
```

## 2. List Applications as Recruiter — Private DRAFT Hidden (200)
```http
GET /api/applications
X-User-Id: USR-REC-01
```
**Response: HTTP 200**
```json
{
  "applications": []
}
```

## 3. List Applications as Owning Candidate (200)
```http
GET /api/applications
X-User-Id: USR-CAND-01
```
**Response: HTTP 200**
```json
{
  "applications": [
    {
      "application_id": "APP-0001",
      "job_id": "JOB-0001",
      "candidate_id": "USR-CAND-01",
      "assigned_reviewer_id": null,
      "source_role": null,
      "source_status": null,
      "source_reviewer_role": null,
      "status": "DRAFT",
      "cover_note": "Synthetic Task 2 API test application",
      "submitted_date_raw": null,
      "submitted_at": null,
      "discarded_at": null,
      "updated_at": "2026-12-18T05:32:35Z",
      "job_title": "[SYNTHETIC] Full Stack Development Intern",
      "job_department": "Engineering",
      "job_status": "open",
      "candidate_name": "[SYNTHETIC] Candidate One",
      "assigned_reviewer_name": null,
      "is_discarded": false,
      "allowed_next_statuses": [
        "SUBMITTED"
      ],
      "can_discard_draft": true,
      "can_edit_draft": true
    }
  ]
}
```

## 4. Retrieve Application Status (200)
```http
GET /api/applications/APP-0001/status
X-User-Id: USR-CAND-01
```
**Response: HTTP 200**
```json
{
  "application_id": "APP-0001",
  "job_id": "JOB-0001",
  "candidate_id": "USR-CAND-01",
  "assigned_reviewer_id": null,
  "status": "DRAFT",
  "is_discarded": false,
  "is_terminal": false,
  "allowed_next_statuses": [
    "SUBMITTED"
  ],
  "submitted_at": null,
  "discarded_at": null,
  "updated_at": "2026-12-18T05:32:35Z"
}
```

## 5. Update Application Status DRAFT -> SUBMITTED via PATCH /status (200)
```http
PATCH /api/applications/APP-0001/status
X-User-Id: USR-CAND-01

{
  "status": "SUBMITTED",
  "note": "Submitted via Task 2 PATCH /status"
}
```
**Response: HTTP 200**
```json
{
  "application": {
    "application_id": "APP-0001",
    "job_id": "JOB-0001",
    "candidate_id": "USR-CAND-01",
    "assigned_reviewer_id": null,
    "source_role": null,
    "source_status": null,
    "source_reviewer_role": null,
    "status": "SUBMITTED",
    "cover_note": "Synthetic Task 2 API test application",
    "submitted_date_raw": null,
    "submitted_at": "2026-12-18T05:32:36Z",
    "discarded_at": null,
    "updated_at": "2026-12-18T05:32:36Z",
    "job_title": "[SYNTHETIC] Full Stack Development Intern",
    "job_department": "Engineering",
    "job_status": "open",
    "candidate_name": "[SYNTHETIC] Candidate One",
    "assigned_reviewer_name": null,
    "is_discarded": false,
    "allowed_next_statuses": [
      "WITHDRAWN"
    ],
    "can_discard_draft": false,
    "can_edit_draft": false
  }
}
```

## 6. List Submitted Applications Filtered by status=SUBMITTED as Recruiter (200)
```http
GET /api/applications?status=SUBMITTED
X-User-Id: USR-REC-01
```
**Response: HTTP 200**
```json
{
  "applications": [
    {
      "application_id": "APP-0001",
      "job_id": "JOB-0001",
      "candidate_id": "USR-CAND-01",
      "assigned_reviewer_id": null,
      "source_role": null,
      "source_status": null,
      "source_reviewer_role": null,
      "status": "SUBMITTED",
      "cover_note": "Synthetic Task 2 API test application",
      "submitted_date_raw": null,
      "submitted_at": "2026-12-18T05:32:36Z",
      "discarded_at": null,
      "updated_at": "2026-12-18T05:32:36Z",
      "job_title": "[SYNTHETIC] Full Stack Development Intern",
      "job_department": "Engineering",
      "job_status": "open",
      "candidate_name": "[SYNTHETIC] Candidate One",
      "assigned_reviewer_name": null,
      "is_discarded": false,
      "allowed_next_statuses": [
        "UNDER_REVIEW"
      ],
      "can_discard_draft": false,
      "can_edit_draft": false
    }
  ]
}
```

## 7. List Applications with Unmatched Filter Returns Empty Array (200)
```http
GET /api/applications?status=HIRED
X-User-Id: USR-REC-01
```
**Response: HTTP 200**
```json
{
  "applications": []
}
```

## 8. Update Application Status SUBMITTED -> UNDER_REVIEW as Recruiter (200)
```http
PATCH /api/applications/APP-0001/status
X-User-Id: USR-REC-01

{
  "status": "UNDER_REVIEW",
  "note": "Started screening"
}
```
**Response: HTTP 200**
```json
{
  "application": {
    "application_id": "APP-0001",
    "job_id": "JOB-0001",
    "candidate_id": "USR-CAND-01",
    "assigned_reviewer_id": "USR-REC-01",
    "source_role": null,
    "source_status": null,
    "source_reviewer_role": null,
    "status": "UNDER_REVIEW",
    "cover_note": "Synthetic Task 2 API test application",
    "submitted_date_raw": null,
    "submitted_at": "2026-12-18T05:32:36Z",
    "discarded_at": null,
    "updated_at": "2026-12-18T05:32:36Z",
    "job_title": "[SYNTHETIC] Full Stack Development Intern",
    "job_department": "Engineering",
    "job_status": "open",
    "candidate_name": "[SYNTHETIC] Candidate One",
    "assigned_reviewer_name": "[SYNTHETIC] Recruiter One",
    "is_discarded": false,
    "allowed_next_statuses": [
      "SHORTLISTED",
      "REJECTED"
    ],
    "can_discard_draft": false,
    "can_edit_draft": false
  }
}
```

## 9. Missing Required Input — Missing job_id (400)
```http
POST /api/applications
X-User-Id: USR-CAND-01

{
  "cover_note": "Missing job_id"
}
```
**Response: HTTP 400**
```json
{
  "error": "job_id is required.",
  "code": "MISSING_REQUIRED_FIELD"
}
```

## 10. Constraint Violation — Duplicate Active Application (409)
```http
POST /api/applications
X-User-Id: USR-CAND-01

{
  "job_id": "JOB-0001",
  "cover_note": "Duplicate attempt"
}
```
**Response: HTTP 409**
```json
{
  "error": "Duplicate active or hired application exists for this candidate and job.",
  "code": "DUPLICATE_ACTIVE_APPLICATION"
}
```

## 11. Invalid State Transition — UNDER_REVIEW -> HIRED Skip (409)
```http
PATCH /api/applications/APP-0001/status
X-User-Id: USR-REC-01

{
  "status": "HIRED"
}
```
**Response: HTTP 409**
```json
{
  "error": "Transition from 'UNDER_REVIEW' to 'HIRED' is not allowed.",
  "code": "INVALID_TRANSITION"
}
```

## 12. Unauthorized Role — Viewer Attempting Status Update (403)
```http
PATCH /api/applications/APP-0001/status
X-User-Id: USR-VIEW-01

{
  "status": "SHORTLISTED"
}
```
**Response: HTTP 403**
```json
{
  "error": "Viewer role is read-only and cannot change application status.",
  "code": "FORBIDDEN_VIEWER"
}
```

## 13. Read-Only Reference Practice Data Isolated from Live Apps (200)
```http
GET /api/reference-data
```
**Response: HTTP 200**
```json
{
  "source": "working_data/practice-data.csv",
  "is_live_application_data": false,
  "count": 24,
  "records": [
    {
      "application_id": "APPLICATION-0001",
      "role": "owner",
      "status": "pending",
      "submitted_date": "Submitted Date 1",
      "reviewer_role": "recruiter"
    },
    {
      "application_id": "APPLICATION-0002",
      "role": "agent",
      "status": "pending",
      "submitted_date": "Submitted Date 2",
      "reviewer_role": "viewer"
    },
    {
      "application_id": "APPLICATION-0003",
      "role": "owner",
      "status": "pending",
      "submitted_date": "Submitted Date 3",
      "reviewer_role": "viewer"
    },
    {
      "application_id": "APPLICATION-0004",
      "role": "requester",
      "status": "closed",
      "submitted_date": "Submitted Date 4",
      "reviewer_role": "recruiter"
    },
    {
      "application_id": "APPLICATION-0005",
      "role": "agent",
      "status": "closed",
      "submitted_date": "Submitted Date 5",
      "reviewer_role": "viewer"
    },
    {
      "application_id": "APPLICATION-0006",
      "role": "requester",
      "status": "pending",
      "submitted_date": "Submitted Date 1",
      "reviewer_role": "recruiter"
    },
    {
      "application_id": "APPLICATION-0007",
      "role": "owner",
      "status": "closed",
      "submitted_date": "Submitted Date 2",
      "reviewer_role": "recruiter"
    },
    {
      "application_id": "APPLICATION-0008",
      "role": "agent",
      "status": "pending",
      "submitted_date": "Submitted Date 3",
      "reviewer_role": "recruiter"
    },
    {
      "application_id": "APPLICATION-0009",
      "role": "agent",
      "status": "pending",
      "submitted_date": "Submitted Date 4",
      "reviewer_role": "recruiter"
    },
    {
      "application_id": "APPLICATION-0010",
      "role": "requester",
      "status": "closed",
      "submitted_date": "Submitted Date 5",
      "reviewer_role": "viewer"
    },
    {
      "application_id": "APPLICATION-0011",
      "role": "agent",
      "status": "open",
      "submitted_date": "Submitted Date 1",
      "reviewer_role": "recruiter"
    },
    {
      "application_id": "APPLICATION-0012",
      "role": "owner",
      "status": "closed",
      "submitted_date": "Submitted Date 2",
      "reviewer_role": "recruiter"
    },
    {
      "application_id": "APPLICATION-0013",
      "role": "owner",
      "status": "pending",
      "submitted_date": "Submitted Date 3",
      "reviewer_role": "recruiter"
    },
    {
      "application_id": "APPLICATION-0014",
      "role": "requester",
      "status": "pending",
      "submitted_date": "Submitted Date 4",
      "reviewer_role": "recruiter"
    },
    {
      "application_id": "APPLICATION-0015",
      "role": "owner",
      "status": "open",
      "submitted_date": "Submitted Date 5",
      "reviewer_role": "viewer"
    },
    {
      "application_id": "APPLICATION-0016",
      "role": "owner",
      "status": "open",
      "submitted_date": "Submitted Date 1",
      "reviewer_role": "recruiter"
    },
    {
      "application_id": "APPLICATION-0017",
      "role": "owner",
      "status": "open",
      "submitted_date": "Submitted Date 2",
      "reviewer_role": "recruiter"
    },
    {
      "application_id": "APPLICATION-0018",
      "role": "requester",
      "status": "open",
      "submitted_date": "Submitted Date 3",
      "reviewer_role": "recruiter"
    },
    {
      "application_id": "APPLICATION-0019",
      "role": "agent",
      "status": "pending",
      "submitted_date": "Submitted Date 4",
      "reviewer_role": "viewer"
    },
    {
      "application_id": "APPLICATION-0020",
      "role": "requester",
      "status": "open",
      "submitted_date": "Submitted Date 5",
      "reviewer_role": "recruiter"
    },
    {
      "application_id": "APPLICATION-0021",
      "role": "agent",
      "status": "pending",
      "submitted_date": "Submitted Date 1",
      "reviewer_role": "viewer"
    },
    {
      "application_id": "APPLICATION-0022",
      "role": "owner",
      "status": "open",
      "submitted_date": "Submitted Date 2",
      "reviewer_role": "recruiter"
    },
    {
      "application_id": "APPLICATION-0023",
      "role": "agent",
      "status": "open",
      "submitted_date": "Submitted Date 3",
      "reviewer_role": "viewer"
    },
    {
      "application_id": "APPLICATION-0024",
      "role": "owner",
      "status": "open",
      "submitted_date": "Submitted Date 4",
      "reviewer_role": "viewer"
    }
  ]
}
```
