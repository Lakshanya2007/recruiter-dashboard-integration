import { PortalRole, WorkflowState } from "./workflow.js";

export interface UserRecord {
  user_id: string;
  full_name: string;
  email: string;
  role: PortalRole;
  is_synthetic: number;
  created_at: string;
}

export interface JobRecord {
  job_id: string;
  title: string;
  department: string | null;
  job_status: "open" | "closed";
  created_by: string;
  is_synthetic: number;
  created_at: string;
}

export interface ApplicationRecord {
  application_id: string;
  job_id: string;
  candidate_id: string;
  assigned_reviewer_id: string | null;
  source_role: string | null;
  source_status: string | null;
  source_reviewer_role: string | null;
  status: WorkflowState;
  cover_note: string | null;
  submitted_date_raw: string | null;
  submitted_at: string | null;
  discarded_at: string | null;
  updated_at: string;
}

export interface HistoryRecord {
  history_id: number;
  application_id: string;
  event_type: "CREATED" | "TRANSITION" | "DRAFT_DISCARDED";
  from_status: WorkflowState | null;
  to_status: WorkflowState | null;
  changed_by_user_id: string;
  changed_by_role: "candidate" | "recruiter";
  note: string | null;
  changed_at: string;
}

export interface PortalStore {
  users: Map<string, UserRecord>;
  jobs: Map<string, JobRecord>;
  applications: Map<string, ApplicationRecord>;
  history: HistoryRecord[];
  nextHistoryId: number;
}

export function nowIso(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}

export function createStore(seedDemo = true): PortalStore {
  const store: PortalStore = {
    users: new Map<string, UserRecord>(),
    jobs: new Map<string, JobRecord>(),
    applications: new Map<string, ApplicationRecord>(),
    history: [],
    nextHistoryId: 1,
  };

  if (seedDemo) {
    seedSyntheticData(store);
  }

  return store;
}

export function seedSyntheticData(store: PortalStore): void {
  if (store.users.size > 0) {
    return;
  }

  const ts = nowIso();
  const users: UserRecord[] = [
    {
      user_id: "USR-CAND-01",
      full_name: "[SYNTHETIC] Candidate One",
      email: "candidate1@example.test",
      role: "candidate",
      is_synthetic: 1,
      created_at: ts,
    },
    {
      user_id: "USR-CAND-02",
      full_name: "[SYNTHETIC] Candidate Two",
      email: "candidate2@example.test",
      role: "candidate",
      is_synthetic: 1,
      created_at: ts,
    },
    {
      user_id: "USR-REC-01",
      full_name: "[SYNTHETIC] Recruiter One",
      email: "recruiter1@example.test",
      role: "recruiter",
      is_synthetic: 1,
      created_at: ts,
    },
    {
      user_id: "USR-REC-02",
      full_name: "[SYNTHETIC] Recruiter Two",
      email: "recruiter2@example.test",
      role: "recruiter",
      is_synthetic: 1,
      created_at: ts,
    },
    {
      user_id: "USR-VIEW-01",
      full_name: "[SYNTHETIC] Viewer Observer",
      email: "viewer1@example.test",
      role: "viewer",
      is_synthetic: 1,
      created_at: ts,
    },
    {
      user_id: "USR-ADM-01",
      full_name: "[SYNTHETIC] Portal Admin",
      email: "admin1@example.test",
      role: "admin",
      is_synthetic: 1,
      created_at: ts,
    },
  ];

  for (const user of users) {
    store.users.set(user.user_id, user);
  }

  const jobs: JobRecord[] = [
    {
      job_id: "JOB-0001",
      title: "[SYNTHETIC] Full Stack Development Intern",
      department: "Engineering",
      job_status: "open",
      created_by: "USR-ADM-01",
      is_synthetic: 1,
      created_at: ts,
    },
    {
      job_id: "JOB-0002",
      title: "[SYNTHETIC] Backend Python Intern",
      department: "Platform",
      job_status: "open",
      created_by: "USR-ADM-01",
      is_synthetic: 1,
      created_at: ts,
    },
    {
      job_id: "JOB-0003",
      title: "[SYNTHETIC] QA Automation Intern",
      department: "Quality",
      job_status: "closed",
      created_by: "USR-ADM-01",
      is_synthetic: 1,
      created_at: ts,
    },
  ];

  for (const job of jobs) {
    store.jobs.set(job.job_id, job);
  }
}
