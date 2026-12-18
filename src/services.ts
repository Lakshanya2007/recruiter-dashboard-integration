import fs from "node:fs";
import path from "node:path";
import {
  ApplicationRecord,
  HistoryRecord,
  JobRecord,
  nowIso,
  PortalStore,
  UserRecord,
} from "./store.js";
import {
  allowedNextStatuses,
  PORTAL_ROLES,
  PortalRole,
  validateTransition,
  WorkflowError,
  WorkflowState,
} from "./workflow.js";

function getUserOrThrow(store: PortalStore, userId: unknown): UserRecord {
  if (!userId || typeof userId !== "string" || !userId.trim()) {
    throw new WorkflowError("Acting user_id is required.", 400, "MISSING_USER_ID");
  }
  const user = store.users.get(userId.trim());
  if (!user) {
    throw new WorkflowError(`User '${userId}' was not found.`, 404, "USER_NOT_FOUND");
  }
  return user;
}

function nextPrefixedId(keys: Iterable<string>, prefix: string): string {
  let maxNum = 0;
  for (const key of keys) {
    if (key.startsWith(prefix)) {
      const suffix = key.slice(prefix.length);
      if (/^\d+$/.test(suffix)) {
        maxNum = Math.max(maxNum, Number.parseInt(suffix, 10));
      }
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(4, "0")}`;
}

function enrichApplication(
  store: PortalStore,
  app: ApplicationRecord,
  actor: UserRecord
) {
  const job = store.jobs.get(app.job_id);
  const candidate = store.users.get(app.candidate_id);
  const reviewer = app.assigned_reviewer_id
    ? store.users.get(app.assigned_reviewer_id)
    : undefined;
  const isOwner = app.candidate_id === actor.user_id;
  const isDiscarded = app.discarded_at !== null;
  const canDraft =
    actor.role === "candidate" &&
    isOwner &&
    !isDiscarded &&
    app.status === "DRAFT";

  return {
    ...app,
    job_title: job?.title ?? null,
    job_department: job?.department ?? null,
    job_status: job?.job_status ?? null,
    candidate_name: candidate?.full_name ?? null,
    assigned_reviewer_name: reviewer?.full_name ?? null,
    is_discarded: isDiscarded,
    allowed_next_statuses: allowedNextStatuses(
      app.status,
      actor.role,
      isOwner,
      isDiscarded
    ),
    can_discard_draft: canDraft,
    can_edit_draft: canDraft,
  };
}

export function listUsers(store: PortalStore): UserRecord[] {
  return Array.from(store.users.values()).sort((a, b) =>
    a.user_id.localeCompare(b.user_id)
  );
}

export function createUser(
  store: PortalStore,
  params: {
    actorUserId: string | null;
    fullName: unknown;
    email: unknown;
    role: unknown;
    isSynthetic?: boolean;
  }
): UserRecord {
  const actor = getUserOrThrow(store, params.actorUserId);
  if (actor.role !== "admin") {
    throw new WorkflowError("Only Admin can create users.", 403, "FORBIDDEN_ADMIN_ONLY");
  }

  if (typeof params.fullName !== "string" || !params.fullName.trim()) {
    throw new WorkflowError("full_name is required.", 400, "MISSING_REQUIRED_FIELD");
  }
  if (typeof params.email !== "string" || !params.email.trim()) {
    throw new WorkflowError("email is required.", 400, "MISSING_REQUIRED_FIELD");
  }
  if (!PORTAL_ROLES.includes(params.role as PortalRole)) {
    throw new WorkflowError(
      `Invalid role '${String(params.role)}'.`,
      400,
      "INVALID_ROLE"
    );
  }

  const normalizedEmail = params.email.trim().toLowerCase();
  for (const existing of store.users.values()) {
    if (existing.email === normalizedEmail) {
      throw new WorkflowError(
        `Could not create user: UNIQUE constraint failed: users.email`,
        409,
        "USER_CONFLICT"
      );
    }
  }

  const userId = nextPrefixedId(store.users.keys(), "USR-");
  const newUser: UserRecord = {
    user_id: userId,
    full_name: params.fullName.trim(),
    email: normalizedEmail,
    role: params.role as PortalRole,
    is_synthetic: params.isSynthetic === false ? 0 : 1,
    created_at: nowIso(),
  };
  store.users.set(userId, newUser);
  return newUser;
}

export function listJobs(store: PortalStore) {
  return Array.from(store.jobs.values())
    .sort((a, b) => a.job_id.localeCompare(b.job_id))
    .map((job) => ({
      ...job,
      created_by_name: store.users.get(job.created_by)?.full_name ?? null,
    }));
}

export function createJob(
  store: PortalStore,
  params: {
    actorUserId: string | null;
    title: unknown;
    department?: unknown;
    jobStatus?: unknown;
    isSynthetic?: boolean;
  }
): JobRecord {
  const actor = getUserOrThrow(store, params.actorUserId);
  if (actor.role !== "admin") {
    throw new WorkflowError("Only Admin can create jobs.", 403, "FORBIDDEN_ADMIN_ONLY");
  }

  if (typeof params.title !== "string" || !params.title.trim()) {
    throw new WorkflowError("Job title is required.", 400, "MISSING_REQUIRED_FIELD");
  }
  const jobStatus = params.jobStatus ?? "open";
  if (jobStatus !== "open" && jobStatus !== "closed") {
    throw new WorkflowError(
      "job_status must be 'open' or 'closed'.",
      400,
      "INVALID_JOB_STATUS"
    );
  }

  const dept =
    typeof params.department === "string" && params.department.trim()
      ? params.department.trim()
      : null;

  const jobId = nextPrefixedId(store.jobs.keys(), "JOB-");
  const newJob: JobRecord = {
    job_id: jobId,
    title: params.title.trim(),
    department: dept,
    job_status: jobStatus,
    created_by: actor.user_id,
    is_synthetic: params.isSynthetic === false ? 0 : 1,
    created_at: nowIso(),
  };
  store.jobs.set(jobId, newJob);
  return newJob;
}

export function updateJobStatus(
  store: PortalStore,
  params: {
    actorUserId: string | null;
    jobId: string;
    jobStatus: unknown;
  }
): JobRecord {
  const actor = getUserOrThrow(store, params.actorUserId);
  if (actor.role !== "admin") {
    throw new WorkflowError(
      "Only Admin can update job status.",
      403,
      "FORBIDDEN_ADMIN_ONLY"
    );
  }
  if (params.jobStatus !== "open" && params.jobStatus !== "closed") {
    throw new WorkflowError(
      "job_status must be 'open' or 'closed'.",
      400,
      "INVALID_JOB_STATUS"
    );
  }

  const job = store.jobs.get(params.jobId);
  if (!job) {
    throw new WorkflowError(`Job '${params.jobId}' not found.`, 404, "JOB_NOT_FOUND");
  }
  job.job_status = params.jobStatus;
  return job;
}

export interface ListApplicationsFilters {
  status?: string | null;
  jobId?: string | null;
  candidateId?: string | null;
  assignedReviewerId?: string | null;
  includeDiscarded?: boolean;
}

export function listApplications(
  store: PortalStore,
  actorUserId: string | null,
  filters: ListApplicationsFilters = {}
) {
  const actor = getUserOrThrow(store, actorUserId);
  const allApps = Array.from(store.applications.values()).filter(
    (app) => app.source_status === null
  );

  let visible =
    actor.role === "candidate"
      ? allApps.filter((app) => app.candidate_id === actor.user_id)
      : allApps.filter(
          (app) => app.status !== "DRAFT" && app.discarded_at === null
        );

  if (actor.role === "candidate" && filters.includeDiscarded === false) {
    visible = visible.filter((app) => app.discarded_at === null);
  }

  if (filters.status) {
    visible = visible.filter((app) => app.status === filters.status);
  }
  if (filters.jobId) {
    visible = visible.filter((app) => app.job_id === filters.jobId);
  }
  if (filters.candidateId) {
    visible = visible.filter((app) => app.candidate_id === filters.candidateId);
  }
  if (filters.assignedReviewerId) {
    visible = visible.filter(
      (app) => app.assigned_reviewer_id === filters.assignedReviewerId
    );
  }

  visible.sort((a, b) => {
    const upd = b.updated_at.localeCompare(a.updated_at);
    if (upd !== 0) return upd;
    return b.application_id.localeCompare(a.application_id);
  });

  return visible.map((app) => enrichApplication(store, app, actor));
}

function getAuthorizedApplicationOrThrow(
  store: PortalStore,
  actor: UserRecord,
  applicationId: string
): ApplicationRecord {
  const app = store.applications.get(applicationId);
  if (!app || app.source_status !== null) {
    throw new WorkflowError(
      `Application '${applicationId}' not found.`,
      404,
      "APPLICATION_NOT_FOUND"
    );
  }

  if (actor.role === "candidate" && app.candidate_id !== actor.user_id) {
    throw new WorkflowError(
      "Candidates can only view or manage their own applications.",
      403,
      "FORBIDDEN_OWNERSHIP"
    );
  }

  if (
    actor.role !== "candidate" &&
    (app.status === "DRAFT" || app.discarded_at !== null)
  ) {
    throw new WorkflowError(
      "Unsubmitted or discarded DRAFTs are private to the owning candidate.",
      403,
      "FORBIDDEN_DRAFT_PRIVACY"
    );
  }

  return app;
}

export function getApplicationById(
  store: PortalStore,
  params: {
    actorUserId: string | null;
    applicationId: string;
  }
) {
  const actor = getUserOrThrow(store, params.actorUserId);
  const app = getAuthorizedApplicationOrThrow(store, actor, params.applicationId);
  return enrichApplication(store, app, actor);
}

export function getApplicationStatus(
  store: PortalStore,
  params: {
    actorUserId: string | null;
    applicationId: string;
  }
) {
  const actor = getUserOrThrow(store, params.actorUserId);
  const app = getAuthorizedApplicationOrThrow(store, actor, params.applicationId);
  const enriched = enrichApplication(store, app, actor);
  const isTerminal =
    app.status === "HIRED" ||
    app.status === "OFFER_DECLINED" ||
    app.status === "REJECTED" ||
    app.status === "WITHDRAWN";

  return {
    application_id: enriched.application_id,
    job_id: enriched.job_id,
    candidate_id: enriched.candidate_id,
    assigned_reviewer_id: enriched.assigned_reviewer_id,
    status: enriched.status,
    is_discarded: enriched.is_discarded,
    is_terminal: isTerminal,
    allowed_next_statuses: enriched.allowed_next_statuses,
    submitted_at: enriched.submitted_at,
    discarded_at: enriched.discarded_at,
    updated_at: enriched.updated_at,
  };
}

export function createDraft(
  store: PortalStore,
  params: {
    actorUserId: string | null;
    jobId: unknown;
    coverNote?: unknown;
    applicationId?: unknown;
    status?: unknown;
    submit?: unknown;
  }
) {
  const actor = getUserOrThrow(store, params.actorUserId);
  if (actor.role !== "candidate") {
    throw new WorkflowError(
      "Only a Candidate can create an application draft.",
      403,
      "FORBIDDEN_ROLE"
    );
  }

  if (typeof params.jobId !== "string" || !params.jobId.trim()) {
    throw new WorkflowError("job_id is required.", 400, "MISSING_REQUIRED_FIELD");
  }

  const wantsSubmit =
    params.submit === true || params.status === "SUBMITTED";
  if (
    params.status !== undefined &&
    params.status !== null &&
    params.status !== "DRAFT" &&
    params.status !== "SUBMITTED"
  ) {
    throw new WorkflowError(
      `New applications can only start in 'DRAFT' or 'SUBMITTED' (got '${String(params.status)}').`,
      400,
      "INVALID_INITIAL_STATUS"
    );
  }

  let customAppId: string | null = null;
  if (params.applicationId !== undefined && params.applicationId !== null) {
    if (typeof params.applicationId !== "string" || !params.applicationId.trim()) {
      throw new WorkflowError(
        "application_id must be a non-empty text identifier when provided.",
        400,
        "INVALID_APPLICATION_ID"
      );
    }
    customAppId = params.applicationId.trim();
    if (/^APPLICATION-\d+$/i.test(customAppId)) {
      throw new WorkflowError(
        `Identifier '${customAppId}' is reserved for supplied reference practice records.`,
        409,
        "RESERVED_REFERENCE_ID"
      );
    }
    if (store.applications.has(customAppId)) {
      throw new WorkflowError(
        `Application identifier '${customAppId}' already exists.`,
        409,
        "DUPLICATE_APPLICATION_ID"
      );
    }
  }

  const job = store.jobs.get(params.jobId.trim());
  if (!job) {
    throw new WorkflowError(
      `Job '${params.jobId}' was not found.`,
      404,
      "JOB_NOT_FOUND"
    );
  }
  if (job.job_status !== "open") {
    throw new WorkflowError(
      `Job '${params.jobId}' is closed and not accepting new applications.`,
      409,
      "JOB_CLOSED"
    );
  }

  const cleanedNote =
    typeof params.coverNote === "string" && params.coverNote.trim()
      ? params.coverNote.trim()
      : null;

  if (wantsSubmit && !cleanedNote) {
    throw new WorkflowError(
      "Missing required application statement (cover_note) for submission.",
      400,
      "MISSING_REQUIRED_FIELD"
    );
  }

  const nonBlockingTerminal = new Set(["REJECTED", "WITHDRAWN", "OFFER_DECLINED"]);
  for (const existing of store.applications.values()) {
    if (
      existing.candidate_id === actor.user_id &&
      existing.job_id === job.job_id &&
      existing.discarded_at === null &&
      !nonBlockingTerminal.has(existing.status)
    ) {
      throw new WorkflowError(
        "Duplicate active or hired application exists for this candidate and job.",
        409,
        "DUPLICATE_ACTIVE_APPLICATION"
      );
    }
  }

  const ts = nowIso();
  const appId = customAppId ?? nextPrefixedId(store.applications.keys(), "APP-");

  const newApp: ApplicationRecord = {
    application_id: appId,
    job_id: job.job_id,
    candidate_id: actor.user_id,
    assigned_reviewer_id: null,
    source_role: null,
    source_status: null,
    source_reviewer_role: null,
    status: wantsSubmit ? "SUBMITTED" : "DRAFT",
    cover_note: cleanedNote,
    submitted_date_raw: null,
    submitted_at: wantsSubmit ? ts : null,
    discarded_at: null,
    updated_at: ts,
  };
  store.applications.set(appId, newApp);

  store.history.push({
    history_id: store.nextHistoryId++,
    application_id: appId,
    event_type: "CREATED",
    from_status: null,
    to_status: "DRAFT",
    changed_by_user_id: actor.user_id,
    changed_by_role: "candidate",
    note: "Draft application created.",
    changed_at: ts,
  });

  if (wantsSubmit) {
    store.history.push({
      history_id: store.nextHistoryId++,
      application_id: appId,
      event_type: "TRANSITION",
      from_status: "DRAFT",
      to_status: "SUBMITTED",
      changed_by_user_id: actor.user_id,
      changed_by_role: "candidate",
      note: "Application submitted on creation.",
      changed_at: ts,
    });
  }

  return enrichApplication(store, newApp, actor);
}

export function updateDraft(
  store: PortalStore,
  params: {
    actorUserId: string | null;
    applicationId: string;
    coverNote: unknown;
  }
) {
  const actor = getUserOrThrow(store, params.actorUserId);
  if (actor.role !== "candidate") {
    throw new WorkflowError(
      "Only the owning Candidate can edit a DRAFT.",
      403,
      "FORBIDDEN_ROLE"
    );
  }

  const app = store.applications.get(params.applicationId);
  if (!app) {
    throw new WorkflowError(
      `Application '${params.applicationId}' not found.`,
      404,
      "APPLICATION_NOT_FOUND"
    );
  }
  if (app.candidate_id !== actor.user_id) {
    throw new WorkflowError(
      "Candidates can only edit their own applications.",
      403,
      "FORBIDDEN_OWNERSHIP"
    );
  }
  if (app.discarded_at !== null) {
    throw new WorkflowError(
      "Discarded DRAFT applications cannot be edited.",
      409,
      "DISCARDED_DRAFT"
    );
  }
  if (app.status !== "DRAFT") {
    throw new WorkflowError(
      "Only DRAFT applications can be edited.",
      409,
      "NOT_A_DRAFT"
    );
  }

  app.cover_note =
    typeof params.coverNote === "string" && params.coverNote.trim()
      ? params.coverNote.trim()
      : null;
  app.updated_at = nowIso();

  return enrichApplication(store, app, actor);
}

export function discardDraft(
  store: PortalStore,
  params: {
    actorUserId: string | null;
    applicationId: string;
    note?: unknown;
  }
) {
  const actor = getUserOrThrow(store, params.actorUserId);
  if (actor.role !== "candidate") {
    throw new WorkflowError(
      "Only the owning Candidate can discard a DRAFT application.",
      403,
      "FORBIDDEN_ROLE"
    );
  }

  const app = store.applications.get(params.applicationId);
  if (!app) {
    throw new WorkflowError(
      `Application '${params.applicationId}' not found.`,
      404,
      "APPLICATION_NOT_FOUND"
    );
  }
  if (app.candidate_id !== actor.user_id) {
    throw new WorkflowError(
      "Candidates can only discard their own DRAFT applications.",
      403,
      "FORBIDDEN_OWNERSHIP"
    );
  }
  if (app.discarded_at !== null) {
    throw new WorkflowError(
      "DRAFT application has already been discarded.",
      409,
      "ALREADY_DISCARDED"
    );
  }
  if (app.status !== "DRAFT") {
    throw new WorkflowError(
      "Only unfinished DRAFT applications can be discarded; submitted applications must use WITHDRAWN.",
      409,
      "NOT_A_DRAFT"
    );
  }

  const ts = nowIso();
  const auditNote =
    typeof params.note === "string" && params.note.trim()
      ? params.note.trim()
      : "Draft discarded by candidate.";

  app.discarded_at = ts;
  app.updated_at = ts;

  store.history.push({
    history_id: store.nextHistoryId++,
    application_id: params.applicationId,
    event_type: "DRAFT_DISCARDED",
    from_status: "DRAFT",
    to_status: null,
    changed_by_user_id: actor.user_id,
    changed_by_role: "candidate",
    note: auditNote,
    changed_at: ts,
  });

  return enrichApplication(store, app, actor);
}

export function transitionApplication(
  store: PortalStore,
  params: {
    actorUserId: string | null;
    applicationId: string;
    toStatus: unknown;
    note?: unknown;
    coverNote?: unknown;
  }
) {
  const actor = getUserOrThrow(store, params.actorUserId);
  const app = store.applications.get(params.applicationId);
  if (!app) {
    throw new WorkflowError(
      `Application '${params.applicationId}' not found.`,
      404,
      "APPLICATION_NOT_FOUND"
    );
  }

  const isOwner = app.candidate_id === actor.user_id;
  const isDiscarded = app.discarded_at !== null;
  const fromStatus = app.status;

  validateTransition({
    fromStatus,
    toStatus: params.toStatus,
    actorRole: actor.role,
    isOwner,
    isDiscarded,
  });

  const toStatus = params.toStatus as WorkflowState;
  const ts = nowIso();

  let updatedCoverNote = app.cover_note;
  if (params.coverNote !== undefined && params.coverNote !== null) {
    updatedCoverNote =
      typeof params.coverNote === "string" && params.coverNote.trim()
        ? params.coverNote.trim()
        : null;
  }

  let submittedAt = app.submitted_at;
  if (fromStatus === "DRAFT" && toStatus === "SUBMITTED") {
    if (!updatedCoverNote) {
      throw new WorkflowError(
        "Missing required application statement (cover_note) for submission.",
        400,
        "MISSING_REQUIRED_FIELD"
      );
    }
    const job = store.jobs.get(app.job_id);
    if (!job || job.job_status !== "open") {
      throw new WorkflowError(
        "Cannot submit application because the job posting is closed.",
        409,
        "JOB_CLOSED"
      );
    }
    submittedAt = ts;
  }

  let assignedReviewerId = app.assigned_reviewer_id;
  if (
    fromStatus === "SUBMITTED" &&
    toStatus === "UNDER_REVIEW" &&
    assignedReviewerId === null
  ) {
    assignedReviewerId = actor.user_id;
  }

  const cleanedNote =
    typeof params.note === "string" && params.note.trim()
      ? params.note.trim()
      : null;

  app.status = toStatus;
  app.cover_note = updatedCoverNote;
  app.submitted_at = submittedAt;
  app.assigned_reviewer_id = assignedReviewerId;
  app.updated_at = ts;

  store.history.push({
    history_id: store.nextHistoryId++,
    application_id: params.applicationId,
    event_type: "TRANSITION",
    from_status: fromStatus,
    to_status: toStatus,
    changed_by_user_id: actor.user_id,
    changed_by_role: actor.role as "candidate" | "recruiter",
    note: cleanedNote,
    changed_at: ts,
  });

  return enrichApplication(store, app, actor);
}

export function assignReviewer(
  store: PortalStore,
  params: {
    actorUserId: string | null;
    applicationId: string;
    reviewerId: unknown;
  }
) {
  const actor = getUserOrThrow(store, params.actorUserId);
  if (actor.role !== "admin") {
    throw new WorkflowError(
      "Only Admin can assign a reviewer to an application.",
      403,
      "FORBIDDEN_ADMIN_ONLY"
    );
  }
  if (typeof params.reviewerId !== "string" || !params.reviewerId.trim()) {
    throw new WorkflowError("reviewer_id is required.", 400, "MISSING_REQUIRED_FIELD");
  }

  const reviewer = store.users.get(params.reviewerId.trim());
  if (!reviewer) {
    throw new WorkflowError(
      `Reviewer '${params.reviewerId}' not found.`,
      404,
      "USER_NOT_FOUND"
    );
  }
  if (reviewer.role !== "recruiter") {
    throw new WorkflowError(
      `Only users with role 'recruiter' can be assigned as reviewers (got '${reviewer.role}').`,
      400,
      "INVALID_REVIEWER_ROLE"
    );
  }

  const app = store.applications.get(params.applicationId);
  if (!app) {
    throw new WorkflowError(
      `Application '${params.applicationId}' not found.`,
      404,
      "APPLICATION_NOT_FOUND"
    );
  }
  if (app.status === "DRAFT" || app.discarded_at !== null) {
    throw new WorkflowError(
      "Cannot assign a reviewer to an unsubmitted or discarded DRAFT.",
      409,
      "DRAFT_NOT_ASSIGNABLE"
    );
  }

  app.assigned_reviewer_id = reviewer.user_id;
  app.updated_at = nowIso();

  return enrichApplication(store, app, actor);
}

export function getApplicationHistory(
  store: PortalStore,
  params: {
    actorUserId: string | null;
    applicationId: string;
  }
): Array<HistoryRecord & { changed_by_name: string | null }> {
  const actor = getUserOrThrow(store, params.actorUserId);
  const app = store.applications.get(params.applicationId);
  if (!app) {
    throw new WorkflowError(
      `Application '${params.applicationId}' not found.`,
      404,
      "APPLICATION_NOT_FOUND"
    );
  }

  if (actor.role === "candidate" && app.candidate_id !== actor.user_id) {
    throw new WorkflowError(
      "Candidates can only view audit history for their own applications.",
      403,
      "FORBIDDEN_OWNERSHIP"
    );
  }

  if (
    actor.role !== "candidate" &&
    (app.status === "DRAFT" || app.discarded_at !== null)
  ) {
    throw new WorkflowError(
      "Unsubmitted or discarded DRAFTs are private to the owning candidate.",
      403,
      "FORBIDDEN_DRAFT_PRIVACY"
    );
  }

  return store.history
    .filter((h) => h.application_id === params.applicationId)
    .sort((a, b) => a.history_id - b.history_id)
    .map((h) => ({
      ...h,
      changed_by_name: store.users.get(h.changed_by_user_id)?.full_name ?? null,
    }));
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      result.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

export function loadReferencePracticeData(
  csvPath: string
): Array<Record<string, string>> {
  const resolved = path.resolve(csvPath);
  if (!fs.existsSync(resolved)) {
    return [];
  }
  const content = fs.readFileSync(resolved, "utf-8");
  const lines = content
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0);
  if (lines.length < 2) {
    return [];
  }
  const headers = parseCsvLine(lines[0]);
  const rows: Array<Record<string, string>> = [];
  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    const record: Record<string, string> = {};
    for (let j = 0; j < headers.length; j++) {
      record[headers[j]] = values[j] ?? "";
    }
    rows.push(record);
  }
  return rows;
}
