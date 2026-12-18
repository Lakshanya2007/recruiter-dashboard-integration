import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";
import { createApp } from "../server.js";
import { WORKFLOW_STATES } from "../src/workflow.js";

const PROJECT_ROOT = process.cwd();
const ORIGINAL_PRACTICE_CSV = path.join(PROJECT_ROOT, "original_data", "practice-data.csv");
const WORKING_PRACTICE_CSV = path.join(PROJECT_ROOT, "working_data", "practice-data.csv");

const CAND1 = "USR-CAND-01";
const CAND2 = "USR-CAND-02";
const REC1 = "USR-REC-01";
const VIEWER1 = "USR-VIEW-01";
const ADMIN1 = "USR-ADM-01";

interface ApiResponse {
  status: number;
  body: Record<string, any>;
}

describe("SWYNEX Recruitment Portal Simulator — Task 1 & Task 2 API Suite", () => {
  let server: http.Server;
  let baseUrl: string;

  beforeEach(async () => {
    const { app } = createApp({
      referenceCsvPath: WORKING_PRACTICE_CSV,
      seedDemo: true,
    });
    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        if (addr && typeof addr === "object") {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterEach(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  async function api(
    method: string,
    endpoint: string,
    options: { userId?: string; body?: unknown } = {}
  ): Promise<ApiResponse> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (options.userId) {
      headers["X-User-Id"] = options.userId;
    }
    const res = await fetch(`${baseUrl}${endpoint}`, {
      method,
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
    const body = (await res.json().catch(() => ({}))) as Record<string, any>;
    return { status: res.status, body };
  }

  async function createAndSubmit(
    candidateId: string,
    jobId: string,
    note = "Synthetic application statement"
  ): Promise<string> {
    const createRes = await api("POST", "/api/applications", {
      userId: candidateId,
      body: { job_id: jobId, cover_note: note },
    });
    assert.equal(createRes.status, 201, JSON.stringify(createRes.body));
    const appId = createRes.body.application.application_id as string;

    const submitRes = await api("PATCH", `/api/applications/${appId}/status`, {
      userId: candidateId,
      body: { status: "SUBMITTED" },
    });
    assert.equal(submitRes.status, 200, JSON.stringify(submitRes.body));
    return appId;
  }

  async function advanceTo(
    candidateId: string,
    jobId: string,
    targetState: string
  ): Promise<string> {
    const appId = await createAndSubmit(candidateId, jobId);
    if (targetState === "SUBMITTED") {
      return appId;
    }
    const steps: Array<[string, string]> = [
      ["UNDER_REVIEW", REC1],
      ["SHORTLISTED", REC1],
      ["INTERVIEW_SCHEDULED", REC1],
      ["OFFER_EXTENDED", REC1],
      ["OFFER_ACCEPTED", candidateId],
      ["HIRED", REC1],
    ];
    for (const [status, actor] of steps) {
      const res = await api("PATCH", `/api/applications/${appId}/status`, {
        userId: actor,
        body: { status, note: `Moved to ${status}` },
      });
      assert.equal(res.status, 200, JSON.stringify(res.body));
      if (status === targetState) {
        return appId;
      }
    }
    throw new Error(`Unsupported target state: ${targetState}`);
  }

  it("1. Successful application creation (DRAFT and direct SUBMITTED) returns HTTP 201", async () => {
    const draftRes = await api("POST", "/api/applications", {
      userId: CAND1,
      body: { job_id: "JOB-0001", cover_note: "Synthetic cover note for draft" },
    });
    assert.equal(draftRes.status, 201);
    assert.equal(draftRes.body.application.application_id, "APP-0001");
    assert.equal(draftRes.body.application.status, "DRAFT");
    assert.equal(draftRes.body.application.candidate_id, CAND1);

    const directSubmitRes = await api("POST", "/api/applications", {
      userId: CAND2,
      body: {
        application_id: "APP-SYNTH-2001",
        job_id: "JOB-0002",
        cover_note: "Direct synthetic submission",
        status: "SUBMITTED",
      },
    });
    assert.equal(directSubmitRes.status, 201);
    assert.equal(directSubmitRes.body.application.application_id, "APP-SYNTH-2001");
    assert.equal(directSubmitRes.body.application.status, "SUBMITTED");
    assert.ok(directSubmitRes.body.application.submitted_at);

    const histRes = await api("GET", "/api/applications/APP-SYNTH-2001/history", {
      userId: CAND2,
    });
    assert.equal(histRes.status, 200);
    assert.deepEqual(
      histRes.body.history.map((h: any) => h.event_type),
      ["CREATED", "TRANSITION"]
    );
  });

  it("2. Successful application listing with role visibility, draft privacy, filters, and empty array", async () => {
    const draftRes = await api("POST", "/api/applications", {
      userId: CAND1,
      body: { job_id: "JOB-0001", cover_note: "Private draft" },
    });
    assert.equal(draftRes.status, 201);

    // Recruiter & Viewer cannot see private DRAFT
    const recEmpty = await api("GET", "/api/applications", { userId: REC1 });
    assert.equal(recEmpty.status, 200);
    assert.deepEqual(recEmpty.body.applications, []);

    const viewEmpty = await api("GET", "/api/applications", { userId: VIEWER1 });
    assert.equal(viewEmpty.status, 200);
    assert.deepEqual(viewEmpty.body.applications, []);

    // Candidate 1 sees own draft
    const cand1List = await api("GET", "/api/applications", { userId: CAND1 });
    assert.equal(cand1List.status, 200);
    assert.equal(cand1List.body.applications.length, 1);

    // Candidate 2 does not see Candidate 1's draft
    const cand2List = await api("GET", "/api/applications", { userId: CAND2 });
    assert.equal(cand2List.status, 200);
    assert.deepEqual(cand2List.body.applications, []);

    // Submit Candidate 1's draft and create a second submitted app for Candidate 2
    const app1 = draftRes.body.application.application_id as string;
    await api("PATCH", `/api/applications/${app1}/status`, {
      userId: CAND1,
      body: { status: "SUBMITTED" },
    });
    const app2 = await createAndSubmit(CAND2, "JOB-0002", "Second candidate statement");
    await api("PATCH", `/api/applications/${app2}/status`, {
      userId: REC1,
      body: { status: "UNDER_REVIEW", note: "Started review" },
    });

    // Filtering by status and job_id
    const submittedOnly = await api("GET", "/api/applications?status=SUBMITTED", {
      userId: REC1,
    });
    assert.equal(submittedOnly.status, 200);
    assert.equal(submittedOnly.body.applications.length, 1);
    assert.equal(submittedOnly.body.applications[0].application_id, app1);

    const job2Only = await api("GET", "/api/applications?job_id=JOB-0002", {
      userId: VIEWER1,
    });
    assert.equal(job2Only.status, 200);
    assert.equal(job2Only.body.applications.length, 1);
    assert.equal(job2Only.body.applications[0].application_id, app2);

    // Non-matching filter returns empty array (and never includes reference APPLICATION-XXXX rows)
    const noMatch = await api("GET", "/api/applications?status=HIRED", {
      userId: REC1,
    });
    assert.equal(noMatch.status, 200);
    assert.deepEqual(noMatch.body.applications, []);

    // Single application lookup works
    const detailRes = await api("GET", `/api/applications/${app1}`, { userId: VIEWER1 });
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.application.application_id, app1);
  });

  it("3. Successful application status retrieval via GET /api/applications/:id/status", async () => {
    const appId = await advanceTo(CAND1, "JOB-0001", "SHORTLISTED");

    const statusCand = await api("GET", `/api/applications/${appId}/status`, {
      userId: CAND1,
    });
    assert.equal(statusCand.status, 200);
    assert.equal(statusCand.body.application_id, appId);
    assert.equal(statusCand.body.status, "SHORTLISTED");
    assert.equal(statusCand.body.is_terminal, false);
    assert.equal(statusCand.body.is_discarded, false);
    assert.deepEqual(statusCand.body.allowed_next_statuses, ["WITHDRAWN"]);

    const statusRec = await api("GET", `/api/applications/${appId}/status`, {
      userId: REC1,
    });
    assert.equal(statusRec.status, 200);
    assert.deepEqual(
      statusRec.body.allowed_next_statuses.sort(),
      ["INTERVIEW_SCHEDULED", "REJECTED"]
    );
  });

  it("4. Successful valid status updates via PATCH /status and POST /transition + withdrawals across all 6 pre-hire states", async () => {
    const appHired = await advanceTo(CAND1, "JOB-0001", "HIRED");
    const statusHired = await api("GET", `/api/applications/${appHired}/status`, {
      userId: CAND1,
    });
    assert.equal(statusHired.status, 200);
    assert.equal(statusHired.body.status, "HIRED");
    assert.equal(statusHired.body.is_terminal, true);
    assert.deepEqual(statusHired.body.allowed_next_statuses, []);

    const histRes = await api("GET", `/api/applications/${appHired}/history`, {
      userId: CAND1,
    });
    assert.equal(histRes.status, 200);
    assert.equal(histRes.body.history[0].event_type, "CREATED");
    assert.equal(histRes.body.history[histRes.body.history.length - 1].to_status, "HIRED");

    // Verify preserved POST /transition and candidate withdrawal across all 6 active pre-hire states
    const activePreHire = [
      "SUBMITTED",
      "UNDER_REVIEW",
      "SHORTLISTED",
      "INTERVIEW_SCHEDULED",
      "OFFER_EXTENDED",
      "OFFER_ACCEPTED",
    ];
    for (let i = 0; i < activePreHire.length; i++) {
      const stage = activePreHire[i];
      const jobRes = await api("POST", "/api/jobs", {
        userId: ADMIN1,
        body: { title: `[SYNTHETIC] Withdraw Job ${i + 1}`, job_status: "open" },
      });
      assert.equal(jobRes.status, 201);
      const jobId = jobRes.body.job.job_id as string;

      const appId = await advanceTo(CAND2, jobId, stage);
      const wdRes = await api("POST", `/api/applications/${appId}/transition`, {
        userId: CAND2,
        body: { to_status: "WITHDRAWN", note: `Withdrawn from ${stage}` },
      });
      assert.equal(wdRes.status, 200);
      assert.equal(wdRes.body.application.status, "WITHDRAWN");
    }
  });

  it("5. Missing required input returns HTTP 400 without corrupting state", async () => {
    const noUser = await api("POST", "/api/applications", {
      body: { job_id: "JOB-0001", cover_note: "No actor" },
    });
    assert.equal(noUser.status, 400);

    const noJob = await api("POST", "/api/applications", {
      userId: CAND1,
      body: { cover_note: "Missing job_id" },
    });
    assert.equal(noJob.status, 400);

    const directNoNote = await api("POST", "/api/applications", {
      userId: CAND1,
      body: { job_id: "JOB-0001", status: "SUBMITTED" },
    });
    assert.equal(directNoNote.status, 400);

    // Draft created without cover_note cannot be submitted via PATCH /status
    const draftRes = await api("POST", "/api/applications", {
      userId: CAND1,
      body: { job_id: "JOB-0001" },
    });
    assert.equal(draftRes.status, 201);
    const appId = draftRes.body.application.application_id as string;

    const submitNoNote = await api("PATCH", `/api/applications/${appId}/status`, {
      userId: CAND1,
      body: { status: "SUBMITTED" },
    });
    assert.equal(submitNoNote.status, 400);

    // Missing status field in PATCH /status
    const missingStatus = await api("PATCH", `/api/applications/${appId}/status`, {
      userId: CAND1,
      body: {},
    });
    assert.equal(missingStatus.status, 400);
  });

  it("6. Duplicate application ID, reserved reference ID, duplicate active/HIRED, and re-application rules", async () => {
    // Custom duplicate application_id blocked
    const firstCustom = await api("POST", "/api/applications", {
      userId: CAND1,
      body: {
        application_id: "APP-CUSTOM-01",
        job_id: "JOB-0001",
        cover_note: "First custom",
      },
    });
    assert.equal(firstCustom.status, 201);

    const dupCustomId = await api("POST", "/api/applications", {
      userId: CAND2,
      body: {
        application_id: "APP-CUSTOM-01",
        job_id: "JOB-0002",
        cover_note: "Duplicate custom ID",
      },
    });
    assert.equal(dupCustomId.status, 409);
    assert.equal(dupCustomId.body.code, "DUPLICATE_APPLICATION_ID");

    // Reserved reference ID blocked
    const reservedId = await api("POST", "/api/applications", {
      userId: CAND2,
      body: {
        application_id: "APPLICATION-0001",
        job_id: "JOB-0002",
        cover_note: "Reserved ref ID",
      },
    });
    assert.equal(reservedId.status, 409);
    assert.equal(reservedId.body.code, "RESERVED_REFERENCE_ID");

    // Duplicate active application for same candidate + job blocked (409)
    const dupActive = await api("POST", "/api/applications", {
      userId: CAND1,
      body: { job_id: "JOB-0001", cover_note: "Duplicate active" },
    });
    assert.equal(dupActive.status, 409);
    assert.equal(dupActive.body.code, "DUPLICATE_ACTIVE_APPLICATION");

    // Closed job blocked (409)
    const closedJob = await api("POST", "/api/applications", {
      userId: CAND1,
      body: { job_id: "JOB-0003", cover_note: "Closed job" },
    });
    assert.equal(closedJob.status, 409);

    // Discard -> re-apply succeeds; Withdraw -> re-apply; Reject -> re-apply; Decline -> re-apply; HIRED blocks
    assert.equal(
      (
        await api("POST", "/api/applications/APP-CUSTOM-01/discard", {
          userId: CAND1,
          body: {},
        })
      ).status,
      200
    );
    const appWithdrawn = await createAndSubmit(CAND1, "JOB-0001", "After discard");
    await api("PATCH", `/api/applications/${appWithdrawn}/status`, {
      userId: CAND1,
      body: { status: "WITHDRAWN" },
    });
    const appRejected = await advanceTo(CAND1, "JOB-0001", "UNDER_REVIEW");
    await api("PATCH", `/api/applications/${appRejected}/status`, {
      userId: REC1,
      body: { status: "REJECTED" },
    });
    const appDeclined = await advanceTo(CAND1, "JOB-0001", "OFFER_EXTENDED");
    await api("PATCH", `/api/applications/${appDeclined}/status`, {
      userId: CAND1,
      body: { status: "OFFER_DECLINED" },
    });
    await advanceTo(CAND1, "JOB-0001", "HIRED");

    const dupAfterHired = await api("POST", "/api/applications", {
      userId: CAND1,
      body: { job_id: "JOB-0001", cover_note: "Already hired" },
    });
    assert.equal(dupAfterHired.status, 409);
  });

  it("7. Invalid status transitions and terminal state locks return HTTP 409", async () => {
    const draftRes = await api("POST", "/api/applications", {
      userId: CAND1,
      body: { job_id: "JOB-0001", cover_note: "Draft statement" },
    });
    const draftId = draftRes.body.application.application_id as string;

    // DRAFT -> WITHDRAWN disallowed
    const draftWd = await api("PATCH", `/api/applications/${draftId}/status`, {
      userId: CAND1,
      body: { status: "WITHDRAWN" },
    });
    assert.equal(draftWd.status, 409);

    // Submit then attempt skip and premature rejection
    await api("PATCH", `/api/applications/${draftId}/status`, {
      userId: CAND1,
      body: { status: "SUBMITTED" },
    });
    const skipRes = await api("PATCH", `/api/applications/${draftId}/status`, {
      userId: REC1,
      body: { status: "OFFER_EXTENDED" },
    });
    assert.equal(skipRes.status, 409);

    const prematureReject = await api("PATCH", `/api/applications/${draftId}/status`, {
      userId: REC1,
      body: { status: "REJECTED" },
    });
    assert.equal(prematureReject.status, 409);

    // Terminal state HIRED cannot transition
    const hiredId = await advanceTo(CAND2, "JOB-0001", "HIRED");
    const exitHired = await api("PATCH", `/api/applications/${hiredId}/status`, {
      userId: CAND2,
      body: { status: "WITHDRAWN" },
    });
    assert.equal(exitHired.status, 409);
  });

  it("8. Unauthorized roles and cross-candidate access are rejected with HTTP 403 / 400", async () => {
    const draftRes = await api("POST", "/api/applications", {
      userId: CAND1,
      body: { job_id: "JOB-0001", cover_note: "Owner statement" },
    });
    const appId = draftRes.body.application.application_id as string;

    // Recruiter & Viewer cannot read private DRAFT status
    assert.equal(
      (await api("GET", `/api/applications/${appId}/status`, { userId: REC1 })).status,
      403
    );
    assert.equal(
      (await api("GET", `/api/applications/${appId}/status`, { userId: VIEWER1 })).status,
      403
    );

    // Candidate 2 cannot read, edit, discard, or transition Candidate 1's application
    assert.equal(
      (await api("GET", `/api/applications/${appId}/status`, { userId: CAND2 })).status,
      403
    );
    assert.equal(
      (
        await api("PATCH", `/api/applications/${appId}/status`, {
          userId: CAND2,
          body: { status: "SUBMITTED" },
        })
      ).status,
      403
    );

    // Submit by Candidate 1
    await api("PATCH", `/api/applications/${appId}/status`, {
      userId: CAND1,
      body: { status: "SUBMITTED" },
    });

    // Viewer cannot update status (403), Admin cannot bypass workflow (403), Admin cannot assign Viewer (400)
    assert.equal(
      (
        await api("PATCH", `/api/applications/${appId}/status`, {
          userId: VIEWER1,
          body: { status: "UNDER_REVIEW" },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await api("PATCH", `/api/applications/${appId}/status`, {
          userId: ADMIN1,
          body: { status: "UNDER_REVIEW" },
        })
      ).status,
      403
    );
    assert.equal(
      (
        await api("POST", `/api/applications/${appId}/assign-reviewer`, {
          userId: ADMIN1,
          body: { reviewer_id: VIEWER1 },
        })
      ).status,
      400
    );

    // Non-candidate role cannot create an application (403)
    assert.equal(
      (
        await api("POST", "/api/applications", {
          userId: REC1,
          body: { job_id: "JOB-0001", cover_note: "Recruiter attempt" },
        })
      ).status,
      403
    );
  });

  it("9. Original 24 practice records remain untouched, isolated, and workflow keeps 11 states", async () => {
    assert.equal(WORKFLOW_STATES.length, 11);
    assert.equal(fs.existsSync(ORIGINAL_PRACTICE_CSV), true);
    assert.equal(fs.existsSync(WORKING_PRACTICE_CSV), true);

    const origBytes = fs.readFileSync(ORIGINAL_PRACTICE_CSV);
    const workBytes = fs.readFileSync(WORKING_PRACTICE_CSV);
    assert.equal(origBytes.equals(workBytes), true);

    const refRes = await api("GET", "/api/reference-data");
    assert.equal(refRes.status, 200);
    assert.equal(refRes.body.is_live_application_data, false);
    assert.equal(refRes.body.count, 24);
    assert.equal(refRes.body.records[0].application_id, "APPLICATION-0001");
    assert.equal(refRes.body.records[0].submitted_date, "Submitted Date 1");
    assert.equal(refRes.body.records[0].status, "pending");
  });
});
