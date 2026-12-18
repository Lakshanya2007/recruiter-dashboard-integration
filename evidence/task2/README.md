# Task 2 Evidence Directory

This directory contains verified execution evidence for **SWYNEX Internship Task 2: Build Application API**.

## Included Evidence Files

- `test-run-output.txt` — Verbatim stdout/stderr output from executing `npm test` (`tsx --test tests/*.test.ts`, 9/9 passing tests).
- `api-examples.md` — Real HTTP requests and JSON responses captured directly from the running server (`http://127.0.0.1:3000`).
- `validation-results.csv` — Recorded validation results covering `T01`–`T09` (matching the structure of `original_data/validation-template.csv` and `working_data/validation-template.csv`).

## Manual Screenshots to Capture from the Running Application

No synthetic or fabricated screenshots are included in the repository. When capturing screenshots manually from the running portal (`http://localhost:3000`), capture the following views and save them in `evidence/task2/screenshots/`:

1. `01-candidate-create-draft.png` — Candidate Workspace showing synthetic jobs and creating a `DRAFT` application (`POST /api/applications`).
2. `02-recruiter-private-draft-hidden.png` — Recruiter Workspace confirming unsubmitted `DRAFT`s are hidden before submission.
3. `03-candidate-submit-and-status.png` — Candidate Workspace after submitting an application (`DRAFT -> SUBMITTED`) and viewing the Audit History modal.
4. `04-recruiter-review-pipeline.png` — Recruiter Workspace filtering submitted applications and advancing status (`UNDER_REVIEW`, `SHORTLISTED`, `OFFER_EXTENDED`).
5. `05-viewer-readonly-dashboard.png` — Viewer Workspace showing `Read-Only Enforced` badge and audit log inspection with no mutation controls.
6. `06-reference-practice-data-tab.png` — Reference Practice Data tab displaying the 24 read-only rows (`APPLICATION-0001`–`APPLICATION-0024`) with verbatim placeholders (`Submitted Date 1`–`5`, `open`/`pending`/`closed`).
