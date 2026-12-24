# Task 3 – Recruiter Dashboard Validation Evidence

## Test Environment
- Application: Recruitment Portal Simulator
- Role: Recruiter One
- Test application: APP-0001
- Data type: Synthetic demo data

## Manual Validation Results

| Test | Action | Expected Result | Observed Result | Status |
|---|---|---|---|---|
| TC01 | Open recruiter dashboard | Submitted application is visible | APP-0001 appeared with SUBMITTED status | PASS |
| TC02 | Click Start Review | Status changes to UNDER_REVIEW and recruiter is assigned | Status changed to UNDER_REVIEW and Recruiter One was assigned | PASS |
| TC03 | Click Shortlist | Status changes to SHORTLISTED | APP-0001 displayed SHORTLISTED status | PASS |

## Automated Test Evidence

The existing API test suite was executed successfully.

- Total tests: 9
- Passed: 9
- Failed: 0

Note: These are existing API tests, not a separate Task 3-specific automated test suite.

## Evidence Notes

The three manual validation cases above were performed using the recruiter dashboard with synthetic demo data. The observed results were recorded during manual testing.
### Additional Verification: Audit Log

The audit log was manually verified after completing the recruiter workflow.

| Event | Actor | Result |
|---|---|---|
| DRAFT created | Candidate One | Passed |
| DRAFT → SUBMITTED | Candidate One | Passed |
| SUBMITTED → UNDER_REVIEW | Recruiter One | Passed |
| UNDER_REVIEW → SHORTLISTED | Recruiter One | Passed |

All four events were recorded in the correct sequence with the corresponding synthetic actor and timestamp.
