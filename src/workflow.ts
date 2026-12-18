export const WORKFLOW_STATES = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "SHORTLISTED",
  "INTERVIEW_SCHEDULED",
  "OFFER_EXTENDED",
  "OFFER_ACCEPTED",
  "OFFER_DECLINED",
  "HIRED",
  "REJECTED",
  "WITHDRAWN",
] as const;

export type WorkflowState = (typeof WORKFLOW_STATES)[number];

export const TERMINAL_STATES = new Set<string>([
  "HIRED",
  "OFFER_DECLINED",
  "REJECTED",
  "WITHDRAWN",
]);

export const ACTIVE_PRE_HIRE_STATES = [
  "SUBMITTED",
  "UNDER_REVIEW",
  "SHORTLISTED",
  "INTERVIEW_SCHEDULED",
  "OFFER_EXTENDED",
  "OFFER_ACCEPTED",
] as const;

export const PORTAL_ROLES = ["candidate", "recruiter", "viewer", "admin"] as const;
export type PortalRole = (typeof PORTAL_ROLES)[number];

export const TRANSITION_PERMISSIONS: Record<string, PortalRole> = {
  "DRAFT->SUBMITTED": "candidate",
  "SUBMITTED->UNDER_REVIEW": "recruiter",
  "UNDER_REVIEW->SHORTLISTED": "recruiter",
  "UNDER_REVIEW->REJECTED": "recruiter",
  "SHORTLISTED->INTERVIEW_SCHEDULED": "recruiter",
  "SHORTLISTED->REJECTED": "recruiter",
  "INTERVIEW_SCHEDULED->OFFER_EXTENDED": "recruiter",
  "INTERVIEW_SCHEDULED->REJECTED": "recruiter",
  "OFFER_EXTENDED->OFFER_ACCEPTED": "candidate",
  "OFFER_EXTENDED->OFFER_DECLINED": "candidate",
  "OFFER_ACCEPTED->HIRED": "recruiter",
};

for (const state of ACTIVE_PRE_HIRE_STATES) {
  TRANSITION_PERMISSIONS[`${state}->WITHDRAWN`] = "candidate";
}

export class WorkflowError extends Error {
  statusCode: number;
  code: string;

  constructor(message: string, statusCode = 400, code = "WORKFLOW_ERROR") {
    super(message);
    this.name = "WorkflowError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function validateTransition(params: {
  fromStatus: string | null;
  toStatus: unknown;
  actorRole: string;
  isOwner: boolean;
  isDiscarded: boolean;
}): void {
  const { fromStatus, toStatus, actorRole, isOwner, isDiscarded } = params;

  if (actorRole === "viewer") {
    throw new WorkflowError(
      "Viewer role is read-only and cannot change application status.",
      403,
      "FORBIDDEN_VIEWER"
    );
  }

  if (actorRole === "admin") {
    throw new WorkflowError(
      "Admin role cannot perform or bypass application workflow transitions.",
      403,
      "FORBIDDEN_ADMIN"
    );
  }

  if (actorRole !== "candidate" && actorRole !== "recruiter") {
    throw new WorkflowError("Unsupported user role.", 403, "FORBIDDEN_ROLE");
  }

  if (!toStatus || typeof toStatus !== "string") {
    throw new WorkflowError(
      "Destination status (to_status) is required.",
      400,
      "MISSING_TO_STATUS"
    );
  }

  if (!WORKFLOW_STATES.includes(toStatus as WorkflowState)) {
    throw new WorkflowError(
      `Unknown workflow state '${toStatus}'.`,
      400,
      "INVALID_STATUS"
    );
  }

  if (fromStatus === null) {
    throw new WorkflowError(
      "Reference/test records do not have a live workflow status and cannot be transitioned.",
      409,
      "REFERENCE_RECORD_LOCKED"
    );
  }

  if (isDiscarded) {
    throw new WorkflowError(
      "Discarded DRAFT applications cannot be transitioned.",
      409,
      "DISCARDED_DRAFT"
    );
  }

  if (actorRole === "candidate" && !isOwner) {
    throw new WorkflowError(
      "Candidates can only manage or transition their own applications.",
      403,
      "FORBIDDEN_OWNERSHIP"
    );
  }

  if (TERMINAL_STATES.has(fromStatus)) {
    throw new WorkflowError(
      `Cannot transition from terminal state '${fromStatus}'.`,
      409,
      "TERMINAL_STATE_LOCKED"
    );
  }

  const requiredRole = TRANSITION_PERMISSIONS[`${fromStatus}->${toStatus}`];
  if (!requiredRole) {
    throw new WorkflowError(
      `Transition from '${fromStatus}' to '${toStatus}' is not allowed.`,
      409,
      "INVALID_TRANSITION"
    );
  }

  if (actorRole !== requiredRole) {
    throw new WorkflowError(
      `Role '${actorRole}' is not permitted to transition from '${fromStatus}' to '${toStatus}'. Requires '${requiredRole}'.`,
      403,
      "FORBIDDEN_TRANSITION_ROLE"
    );
  }
}

export function allowedNextStatuses(
  fromStatus: string | null,
  actorRole: string,
  isOwner: boolean,
  isDiscarded: boolean
): string[] {
  if (fromStatus === null || isDiscarded || TERMINAL_STATES.has(fromStatus)) {
    return [];
  }
  if (actorRole !== "candidate" && actorRole !== "recruiter") {
    return [];
  }
  if (actorRole === "candidate" && !isOwner) {
    return [];
  }
  const allowed: string[] = [];
  for (const [key, reqRole] of Object.entries(TRANSITION_PERMISSIONS)) {
    const [src, dest] = key.split("->");
    if (src === fromStatus && reqRole === actorRole) {
      allowed.push(dest);
    }
  }
  return allowed;
}
