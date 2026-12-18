import express, { NextFunction, Request, Response } from "express";
import path from "node:path";
import * as services from "./src/services.js";
import { createStore, PortalStore } from "./src/store.js";
import {
  ACTIVE_PRE_HIRE_STATES,
  TERMINAL_STATES,
  WORKFLOW_STATES,
  WorkflowError,
} from "./src/workflow.js";

function actorIdFromRequest(req: Request, payload?: Record<string, unknown>): string | null {
  const headerUser = req.header("X-User-Id");
  if (headerUser && headerUser.trim()) {
    return headerUser.trim();
  }
  const queryUser = req.query.user_id;
  if (typeof queryUser === "string" && queryUser.trim()) {
    return queryUser.trim();
  }
  if (payload && typeof payload === "object" && payload.actor_user_id) {
    return String(payload.actor_user_id).trim();
  }
  return null;
}

export function createApp(options?: {
  referenceCsvPath?: string;
  seedDemo?: boolean;
}): { app: express.Express; store: PortalStore } {
  const referenceCsvPath =
    options?.referenceCsvPath ??
    path.join(process.cwd(), "working_data", "practice-data.csv");
  const store = createStore(options?.seedDemo ?? true);

  const app = express();
  app.use(express.json());

  const publicDir = path.join(process.cwd(), "public");
  app.use("/static", express.static(path.join(publicDir, "static")));

  app.get("/", (_req: Request, res: Response) => {
    res.sendFile(path.join(publicDir, "index.html"));
  });

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ status: "ok" });
  });

  app.get("/api/workflow-meta", (_req: Request, res: Response) => {
    res.json({
      states: [...WORKFLOW_STATES],
      terminal_states: Array.from(TERMINAL_STATES).sort(),
      active_pre_hire_states: [...ACTIVE_PRE_HIRE_STATES],
    });
  });

  app.get("/api/users", (_req: Request, res: Response) => {
    res.json({ users: services.listUsers(store) });
  });

  app.post("/api/users", (req: Request, res: Response) => {
    const payload = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
      string,
      unknown
    >;
    const user = services.createUser(store, {
      actorUserId: actorIdFromRequest(req, payload),
      fullName: payload.full_name,
      email: payload.email,
      role: payload.role,
      isSynthetic: payload.is_synthetic !== undefined ? Boolean(payload.is_synthetic) : true,
    });
    res.status(201).json({ user });
  });

  app.get("/api/jobs", (_req: Request, res: Response) => {
    res.json({ jobs: services.listJobs(store) });
  });

  app.post("/api/jobs", (req: Request, res: Response) => {
    const payload = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
      string,
      unknown
    >;
    const job = services.createJob(store, {
      actorUserId: actorIdFromRequest(req, payload),
      title: payload.title,
      department: payload.department,
      jobStatus: payload.job_status ?? "open",
      isSynthetic: payload.is_synthetic !== undefined ? Boolean(payload.is_synthetic) : true,
    });
    res.status(201).json({ job });
  });

  app.patch("/api/jobs/:job_id/status", (req: Request, res: Response) => {
    const payload = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
      string,
      unknown
    >;
    const job = services.updateJobStatus(store, {
      actorUserId: actorIdFromRequest(req, payload),
      jobId: String(req.params.job_id),
      jobStatus: payload.job_status,
    });
    res.json({ job });
  });

  app.get("/api/applications", (req: Request, res: Response) => {
    const includeDiscardedParam = req.query.include_discarded;
    const includeDiscarded =
      typeof includeDiscardedParam === "string"
        ? includeDiscardedParam !== "false" && includeDiscardedParam !== "0"
        : true;
    const apps = services.listApplications(store, actorIdFromRequest(req), {
      status: typeof req.query.status === "string" ? req.query.status.trim() || null : null,
      jobId: typeof req.query.job_id === "string" ? req.query.job_id.trim() || null : null,
      candidateId:
        typeof req.query.candidate_id === "string" ? req.query.candidate_id.trim() || null : null,
      assignedReviewerId:
        typeof req.query.assigned_reviewer_id === "string"
          ? req.query.assigned_reviewer_id.trim() || null
          : null,
      includeDiscarded,
    });
    res.json({ applications: apps });
  });

  app.post("/api/applications", (req: Request, res: Response) => {
    const payload = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
      string,
      unknown
    >;
    const created = services.createDraft(store, {
      actorUserId: actorIdFromRequest(req, payload),
      jobId: payload.job_id,
      coverNote: payload.cover_note,
      applicationId: payload.application_id,
      status: payload.status,
      submit: payload.submit,
    });
    res.status(201).json({ application: created });
  });

  app.get("/api/applications/:application_id", (req: Request, res: Response) => {
    const application = services.getApplicationById(store, {
      actorUserId: actorIdFromRequest(req),
      applicationId: String(req.params.application_id),
    });
    res.json({ application });
  });

  app.get("/api/applications/:application_id/status", (req: Request, res: Response) => {
    const statusInfo = services.getApplicationStatus(store, {
      actorUserId: actorIdFromRequest(req),
      applicationId: String(req.params.application_id),
    });
    res.json(statusInfo);
  });

  app.patch("/api/applications/:application_id/status", (req: Request, res: Response) => {
    const payload = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
      string,
      unknown
    >;
    const targetStatus = payload.to_status !== undefined ? payload.to_status : payload.status;
    const updated = services.transitionApplication(store, {
      actorUserId: actorIdFromRequest(req, payload),
      applicationId: String(req.params.application_id),
      toStatus: targetStatus,
      note: payload.note,
      coverNote: payload.cover_note,
    });
    res.json({ application: updated });
  });

  app.patch("/api/applications/:application_id", (req: Request, res: Response) => {
    const payload = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
      string,
      unknown
    >;
    const updated = services.updateDraft(store, {
      actorUserId: actorIdFromRequest(req, payload),
      applicationId: String(req.params.application_id),
      coverNote: payload.cover_note,
    });
    res.json({ application: updated });
  });

  app.post(
    "/api/applications/:application_id/discard",
    (req: Request, res: Response) => {
      const payload = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
        string,
        unknown
      >;
      const discarded = services.discardDraft(store, {
        actorUserId: actorIdFromRequest(req, payload),
        applicationId: String(req.params.application_id),
        note: payload.note,
      });
      res.json({ application: discarded });
    }
  );

  app.post(
    "/api/applications/:application_id/transition",
    (req: Request, res: Response) => {
      const payload = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
        string,
        unknown
      >;
      const updated = services.transitionApplication(store, {
        actorUserId: actorIdFromRequest(req, payload),
        applicationId: String(req.params.application_id),
        toStatus: payload.to_status,
        note: payload.note,
        coverNote: payload.cover_note,
      });
      res.json({ application: updated });
    }
  );

  app.post(
    "/api/applications/:application_id/assign-reviewer",
    (req: Request, res: Response) => {
      const payload = (req.body && typeof req.body === "object" ? req.body : {}) as Record<
        string,
        unknown
      >;
      const updated = services.assignReviewer(store, {
        actorUserId: actorIdFromRequest(req, payload),
        applicationId: String(req.params.application_id),
        reviewerId: payload.reviewer_id,
      });
      res.json({ application: updated });
    }
  );

  app.get(
    "/api/applications/:application_id/history",
    (req: Request, res: Response) => {
      const history = services.getApplicationHistory(store, {
        actorUserId: actorIdFromRequest(req),
        applicationId: String(req.params.application_id),
      });
      res.json({ history });
    }
  );

  app.get("/api/reference-data", (_req: Request, res: Response) => {
    const rows = services.loadReferencePracticeData(referenceCsvPath);
    res.json({
      source: "working_data/practice-data.csv",
      is_live_application_data: false,
      count: rows.length,
      records: rows,
    });
  });

  app.get("/favicon.ico", (_req: Request, res: Response) => {
    res.status(204).end();
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof WorkflowError) {
      res.status(err.statusCode).json({ error: err.message, code: err.code });
      return;
    }
    if (err instanceof SyntaxError && "body" in err) {
      res.status(400).json({ error: "Invalid JSON request body.", code: "INVALID_JSON" });
      return;
    }
    console.error("Unhandled server error:", err);
    res.status(500).json({ error: "Internal server error" });
  });

  return { app, store };
}

if (require.main === module) {
  const port = 3000;
  const host = "0.0.0.0";
  const { app } = createApp();
  app.listen(port, host, () => {
    console.log(`Recruitment Portal Simulator listening on http://${host}:${port}`);
  });
}
