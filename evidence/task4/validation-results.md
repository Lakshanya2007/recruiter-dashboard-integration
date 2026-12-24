# Task 4 – QA Validation Results

## Test Environment
- Project: Recruitment Portal Simulator
- Environment: GitHub Codespaces local demo
- Runtime: Node.js / Express
- Test date: 24 December 2026
- Test application: APP-0001
- Data: Synthetic demo data

## Live API Validation

| Test ID | Scenario | Expected Result | Observed Result | Status |
|---|---|---|---|---|
| T01 | Create and submit a synthetic application | HTTP 201, SUBMITTED | HTTP 201, APP-0001 created with SUBMITTED status | PASS |
| T02 | Create application without user identity | HTTP 400 | HTTP 400, MISSING_USER_ID | PASS |
| T03 | Attempt invalid SUBMITTED to HIRED transition | HTTP 409 | HTTP 409, INVALID_TRANSITION | PASS |
| T04 | Viewer attempts to update application status | HTTP 403 | HTTP 403, FORBIDDEN_VIEWER | PASS |
| T05 | Check application after rejected requests | Status remains SUBMITTED | HTTP 200, status remained SUBMITTED | PASS |

## Additional Checks

| Check | Expected | Observed | Result |
|---|---|---|---|
| Backend health | API responds successfully | {"status":"ok"} | PASS |
| Reference data | 24 isolated practice records | 24 records, is_live_application_data=false | PASS |

## Evidence Details

### T01 – Normal Application Creation
- Method: POST /api/applications
- Actor: USR-CAND-01
- Application ID: APP-0001
- Job ID: JOB-0001
- Response: HTTP 201 Created
- Final status: SUBMITTED

### T02 – Missing User Identity
- Method: POST /api/applications
- User identity header omitted
- Response: HTTP 400 Bad Request
- Error code: MISSING_USER_ID

### T03 – Invalid Workflow Transition
- Method: POST /api/applications/APP-0001/transition
- Actor: USR-REC-01
- Attempted transition: SUBMITTED to HIRED
- Response: HTTP 409 Conflict
- Error code: INVALID_TRANSITION

### T04 – Unauthorized Viewer Access
- Method: POST /api/applications/APP-0001/transition
- Actor: USR-VIEW-01
- Attempted transition: SUBMITTED to UNDER_REVIEW
- Response: HTTP 403 Forbidden
- Error code: FORBIDDEN_VIEWER

### T05 – State Integrity
- Method: GET /api/applications/APP-0001/status
- Actor: USR-REC-01
- Response: HTTP 200 OK
- Observed status: SUBMITTED
- The updated_at timestamp remained unchanged after the rejected requests.

## Data Integrity

The reference-data endpoint returned 24 records from working_data/practice-data.csv.

The response explicitly reported:
- is_live_application_data: false
- count: 24

The supplied reference records remained separate from the synthetic application created for testing.

## Notes and Limitations

- The first invalid-transition attempt returned 404 because APP-0001 did not yet exist in the running in-memory store. The test was repeated after creating APP-0001 and then returned the expected HTTP 409.
- The application uses simulated user identities rather than production authentication.
- Application data is stored in memory and resets when the server restarts.
- The supplied submitted_date values are placeholders, not ISO timestamps. They were preserved without modification.
- These are live API checks. The existing automated test suite is documented separately and is not represented as a new Task 4-specific automated suite.
- Browser screenshots have not yet been captured.

