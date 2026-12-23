# Task 3: Recruiter Dashboard Integration

## 1. Objective

Integrate a recruiter dashboard into the Recruitment Portal Simulator to help recruiters review applications and manage their progress through the recruitment workflow.

## 2. Dashboard Features

- Displays applications submitted by candidates.
- Provides filters for different application statuses.
- Shows application details, including candidate, job, status, and assigned reviewer.
- Allows recruiters to start reviewing applications.
- Supports valid status transitions, such as moving an application to UNDER_REVIEW and SHORTLISTED.
- Provides access to the application audit log.

## 3. Technology Stack

- Node.js
- TypeScript
- Express.js
- HTML, CSS, and JavaScript
- In-memory Map/Array data store (synthetic demo data)
## 4. Manual Validation

| Test Case | Expected Result | Observed Result |
|---|---|---|
| Recruiter views a submitted application | Submitted application appears in the dashboard | APP-0001 appeared with SUBMITTED status |
| Recruiter starts reviewing an application | Status changes to UNDER_REVIEW and reviewer is assigned | APP-0001 changed to UNDER_REVIEW and Recruiter One was assigned |
| Recruiter shortlists an application | Status changes to SHORTLISTED | APP-0001 changed to SHORTLISTED |

## 5. Automated Validation

The existing automated API test suite was executed.

- Total tests: 9
- Passed: 9
- Failed: 0

These tests cover the existing application API and workflow.

## 6. Running the Project

Install dependencies:

```bash
npm install
