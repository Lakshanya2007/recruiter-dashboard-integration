const state = {
  users: [],
  jobs: [],
  applications: [],
  referenceData: [],
  activeUserId: null,
};

const TERMINAL_STATES = new Set(["HIRED", "OFFER_DECLINED", "REJECTED", "WITHDRAWN"]);

const TRANSITION_LABELS = {
  SUBMITTED: "Submit Application",
  UNDER_REVIEW: "Start Review",
  SHORTLISTED: "Shortlist",
  INTERVIEW_SCHEDULED: "Schedule Interview",
  OFFER_EXTENDED: "Extend Offer",
  OFFER_ACCEPTED: "Accept Offer",
  OFFER_DECLINED: "Decline Offer",
  HIRED: "Confirm Hire",
  REJECTED: "Reject",
  WITHDRAWN: "Withdraw",
};

function getActiveUser() {
  return state.users.find((u) => u.user_id === state.activeUserId) || null;
}

function showAlert(message, type = "success") {
  const box = document.getElementById("alertBox");
  box.textContent = message;
  box.className = `alert ${type}`;
}

function clearAlert() {
  const box = document.getElementById("alertBox");
  box.className = "alert hidden";
  box.textContent = "";
}

async function apiFetch(url, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (state.activeUserId) {
    headers["X-User-Id"] = state.activeUserId;
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function statusPill(app) {
  if (app.is_discarded) {
    return el("span", "pill pill-discarded", "DRAFT (DISCARDED)");
  }
  const cls = TERMINAL_STATES.has(app.status) ? "pill pill-terminal" : "pill";
  return el("span", cls, app.status);
}

async function loadAllData() {
  const usersRes = await apiFetch("/api/users");
  state.users = usersRes.users || [];

  if (!state.activeUserId || !state.users.some((u) => u.user_id === state.activeUserId)) {
    state.activeUserId = state.users[0] ? state.users[0].user_id : null;
  }

  renderUserSwitcher();

  const [jobsRes, appsRes] = await Promise.all([
    apiFetch("/api/jobs"),
    state.activeUserId ? apiFetch("/api/applications") : Promise.resolve({ applications: [] }),
  ]);
  state.jobs = jobsRes.jobs || [];
  state.applications = appsRes.applications || [];

  renderWorkspace();
}

async function loadReferenceData() {
  const refRes = await apiFetch("/api/reference-data");
  state.referenceData = refRes.records || [];
  renderReferenceTable();
}

function renderUserSwitcher() {
  const select = document.getElementById("userSelect");
  select.innerHTML = "";
  for (const user of state.users) {
    const opt = document.createElement("option");
    opt.value = user.user_id;
    opt.textContent = `${user.full_name} (${user.role})`;
    if (user.user_id === state.activeUserId) opt.selected = true;
    select.appendChild(opt);
  }
  const active = getActiveUser();
  document.getElementById("roleBadge").textContent = active ? active.role : "—";
}

function renderWorkspace() {
  const active = getActiveUser();
  document.querySelectorAll(".role-screen").forEach((node) => node.classList.add("hidden"));
  const banner = document.getElementById("roleBanner");

  if (!active) {
    banner.textContent = "No simulated users found.";
    return;
  }

  if (active.role === "candidate") {
    banner.textContent =
      "Candidate Workspace: Apply to open jobs, edit or discard your own DRAFTs, submit applications, respond to offers, or withdraw from active pre-hire stages.";
    document.getElementById("candidateView").classList.remove("hidden");
    renderCandidateScreen();
  } else if (active.role === "recruiter") {
    banner.textContent =
      "Recruiter Workspace: Review submitted applications, shortlist candidates, schedule interviews, extend offers, reject with reason, or confirm hiring after offer acceptance.";
    document.getElementById("recruiterView").classList.remove("hidden");
    renderRecruiterScreen();
  } else if (active.role === "viewer") {
    banner.textContent =
      "Viewer Workspace (Read-Only): Inspect submitted applications and audit history. No status transitions or edits are allowed.";
    document.getElementById("viewerView").classList.remove("hidden");
    renderViewerScreen();
  } else if (active.role === "admin") {
    banner.textContent =
      "Admin Workspace: Manage synthetic users, jobs, and recruiter reviewer assignments. Admins cannot perform or bypass workflow transitions.";
    document.getElementById("adminView").classList.remove("hidden");
    renderAdminScreen();
  }
}

function renderCandidateScreen() {
  const jobsContainer = document.getElementById("candidateJobsList");
  jobsContainer.innerHTML = "";

  for (const job of state.jobs) {
    const card = el("div", "item-card");
    const top = el("div", "item-top");
    top.appendChild(el("span", "item-title", `${job.job_id}: ${job.title}`));
    top.appendChild(
      el("span", `pill ${job.job_status === "open" ? "pill-open" : "pill-closed"}`, job.job_status)
    );
    card.appendChild(top);
    card.appendChild(
      el("div", "meta-line", `Department: ${job.department || "General"} · Synthetic Demo: ${job.is_synthetic ? "Yes" : "No"}`)
    );

    if (job.job_status === "open") {
      const noteInput = el("textarea", "inline-textarea");
      noteInput.placeholder = "Application statement / cover note (required before submitting)...";

      const actions = el("div", "actions-row");
      const btn = el("button", "btn btn-primary", "Create DRAFT Application");
      btn.type = "button";
      btn.addEventListener("click", async () => {
        clearAlert();
        try {
          await apiFetch("/api/applications", {
            method: "POST",
            body: JSON.stringify({ job_id: job.job_id, cover_note: noteInput.value }),
          });
          showAlert(`Created DRAFT application for ${job.job_id}.`);
          await loadAllData();
        } catch (err) {
          showAlert(err.message, "error");
        }
      });
      actions.appendChild(btn);
      card.appendChild(noteInput);
      card.appendChild(actions);
    }

    jobsContainer.appendChild(card);
  }

  const appsContainer = document.getElementById("candidateAppsList");
  appsContainer.innerHTML = "";

  if (state.applications.length === 0) {
    appsContainer.appendChild(el("p", "muted", "You have no applications yet."));
    return;
  }

  for (const app of state.applications) {
    const card = el("div", "item-card");
    const top = el("div", "item-top");
    top.appendChild(el("span", "item-title", `${app.application_id} — ${app.job_title || app.job_id}`));
    top.appendChild(statusPill(app));
    card.appendChild(top);

    card.appendChild(
      el(
        "div",
        "meta-line",
        `Job: ${app.job_id} | Submitted: ${app.submitted_at || "Not submitted"} | Updated: ${app.updated_at}`
      )
    );
    if (app.discarded_at) {
      card.appendChild(el("div", "meta-line", `Discarded At: ${app.discarded_at}`));
    }

    let draftNoteBox = null;
    if (app.can_edit_draft) {
      draftNoteBox = el("textarea", "inline-textarea");
      draftNoteBox.value = app.cover_note || "";
      draftNoteBox.placeholder = "Enter your application statement before submitting...";
      card.appendChild(draftNoteBox);
    } else if (app.cover_note) {
      card.appendChild(el("div", "meta-line", `Statement: ${app.cover_note}`));
    }

    const actions = el("div", "actions-row");

    if (app.can_edit_draft) {
      const saveBtn = el("button", "btn", "Save Draft");
      saveBtn.type = "button";
      saveBtn.addEventListener("click", async () => {
        clearAlert();
        try {
          await apiFetch(`/api/applications/${app.application_id}`, {
            method: "PATCH",
            body: JSON.stringify({ cover_note: draftNoteBox.value }),
          });
          showAlert(`Saved draft ${app.application_id}.`);
          await loadAllData();
        } catch (err) {
          showAlert(err.message, "error");
        }
      });
      actions.appendChild(saveBtn);
    }

    for (const nextStatus of app.allowed_next_statuses || []) {
      const isNegative = nextStatus === "WITHDRAWN" || nextStatus === "OFFER_DECLINED";
      const btn = el(
        "button",
        `btn ${isNegative ? "btn-danger" : "btn-primary"}`,
        TRANSITION_LABELS[nextStatus] || nextStatus
      );
      btn.type = "button";
      btn.addEventListener("click", async () => {
        clearAlert();
        try {
          const body = { to_status: nextStatus };
          if (draftNoteBox) body.cover_note = draftNoteBox.value;
          await apiFetch(`/api/applications/${app.application_id}/transition`, {
            method: "POST",
            body: JSON.stringify(body),
          });
          showAlert(`${app.application_id} moved to ${nextStatus}.`);
          await loadAllData();
        } catch (err) {
          showAlert(err.message, "error");
        }
      });
      actions.appendChild(btn);
    }

    if (app.can_discard_draft) {
      const discardBtn = el("button", "btn btn-danger", "Discard Draft");
      discardBtn.type = "button";
      discardBtn.addEventListener("click", async () => {
        clearAlert();
        try {
          await apiFetch(`/api/applications/${app.application_id}/discard`, {
            method: "POST",
            body: JSON.stringify({ note: "Discarded via candidate workspace." }),
          });
          showAlert(`Discarded draft ${app.application_id} (logged in audit history).`);
          await loadAllData();
        } catch (err) {
          showAlert(err.message, "error");
        }
      });
      actions.appendChild(discardBtn);
    }

    const histBtn = el("button", "btn btn-ghost", "View Audit Log");
    histBtn.type = "button";
    histBtn.addEventListener("click", () => openHistoryModal(app.application_id));
    actions.appendChild(histBtn);

    card.appendChild(actions);
    appsContainer.appendChild(card);
  }
}

function renderRecruiterScreen() {
  const container = document.getElementById("recruiterAppsList");
  const filterVal = document.getElementById("recruiterFilter").value;
  container.innerHTML = "";

  const filtered = state.applications.filter((a) => filterVal === "ALL" || a.status === filterVal);
  if (filtered.length === 0) {
    container.appendChild(el("p", "muted", "No applications match this filter."));
    return;
  }

  for (const app of filtered) {
    const card = el("div", "item-card");
    const top = el("div", "item-top");
    top.appendChild(
      el("span", "item-title", `${app.application_id} — ${app.candidate_name || app.candidate_id} (${app.job_title || app.job_id})`)
    );
    top.appendChild(statusPill(app));
    card.appendChild(top);

    card.appendChild(
      el(
        "div",
        "meta-line",
        `Reviewer: ${app.assigned_reviewer_name || "Unassigned"} | Submitted: ${app.submitted_at || "—"}`
      )
    );
    if (app.cover_note) {
      card.appendChild(el("div", "meta-line", `Statement: ${app.cover_note}`));
    }

    const actions = el("div", "actions-row");
    const nextList = app.allowed_next_statuses || [];
    let noteField = null;
    if (nextList.length > 0) {
      noteField = el("input", "inline-input");
      noteField.type = "text";
      noteField.placeholder = "Optional review / interview / rejection note";
      actions.appendChild(noteField);
    }

    for (const nextStatus of nextList) {
      const btn = el(
        "button",
        `btn ${nextStatus === "REJECTED" ? "btn-danger" : "btn-primary"}`,
        TRANSITION_LABELS[nextStatus] || nextStatus
      );
      btn.type = "button";
      btn.addEventListener("click", async () => {
        clearAlert();
        try {
          await apiFetch(`/api/applications/${app.application_id}/transition`, {
            method: "POST",
            body: JSON.stringify({ to_status: nextStatus, note: noteField ? noteField.value : "" }),
          });
          showAlert(`${app.application_id} moved to ${nextStatus}.`);
          await loadAllData();
        } catch (err) {
          showAlert(err.message, "error");
        }
      });
      actions.appendChild(btn);
    }

    const histBtn = el("button", "btn btn-ghost", "View Audit Log");
    histBtn.type = "button";
    histBtn.addEventListener("click", () => openHistoryModal(app.application_id));
    actions.appendChild(histBtn);

    card.appendChild(actions);
    container.appendChild(card);
  }
}

function renderViewerScreen() {
  const container = document.getElementById("viewerAppsList");
  container.innerHTML = "";

  if (state.applications.length === 0) {
    container.appendChild(el("p", "muted", "No submitted applications are available to view yet."));
    return;
  }

  for (const app of state.applications) {
    const card = el("div", "item-card");
    const top = el("div", "item-top");
    top.appendChild(
      el("span", "item-title", `${app.application_id} — ${app.candidate_name || app.candidate_id} (${app.job_title || app.job_id})`)
    );
    top.appendChild(statusPill(app));
    card.appendChild(top);
    card.appendChild(
      el(
        "div",
        "meta-line",
        `Assigned Reviewer: ${app.assigned_reviewer_name || "Unassigned"} | Submitted: ${app.submitted_at || "—"}`
      )
    );
    if (app.cover_note) {
      card.appendChild(el("div", "meta-line", `Statement: ${app.cover_note}`));
    }
    const actions = el("div", "actions-row");
    const histBtn = el("button", "btn", "View Audit Log");
    histBtn.type = "button";
    histBtn.addEventListener("click", () => openHistoryModal(app.application_id));
    actions.appendChild(histBtn);
    card.appendChild(actions);
    container.appendChild(card);
  }
}

function renderAdminScreen() {
  const jobsList = document.getElementById("adminJobsList");
  jobsList.innerHTML = "";
  for (const job of state.jobs) {
    const card = el("div", "item-card");
    const top = el("div", "item-top");
    top.appendChild(el("span", "item-title", `${job.job_id}: ${job.title} (${job.department || "General"})`));
    top.appendChild(
      el("span", `pill ${job.job_status === "open" ? "pill-open" : "pill-closed"}`, job.job_status)
    );
    card.appendChild(top);

    const actions = el("div", "actions-row");
    const nextJobStatus = job.job_status === "open" ? "closed" : "open";
    const toggleBtn = el("button", "btn", nextJobStatus === "closed" ? "Close Job" : "Reopen Job");
    toggleBtn.type = "button";
    toggleBtn.addEventListener("click", async () => {
      clearAlert();
      try {
        await apiFetch(`/api/jobs/${job.job_id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ job_status: nextJobStatus }),
        });
        showAlert(`Job ${job.job_id} set to ${nextJobStatus}.`);
        await loadAllData();
      } catch (err) {
        showAlert(err.message, "error");
      }
    });
    actions.appendChild(toggleBtn);
    card.appendChild(actions);
    jobsList.appendChild(card);
  }

  const appsList = document.getElementById("adminAppsList");
  appsList.innerHTML = "";
  const recruiters = state.users.filter((u) => u.role === "recruiter");

  if (state.applications.length === 0) {
    appsList.appendChild(el("p", "muted", "No submitted applications available for reviewer assignment."));
    return;
  }

  for (const app of state.applications) {
    const card = el("div", "item-card");
    const top = el("div", "item-top");
    top.appendChild(el("span", "item-title", `${app.application_id} — ${app.job_title || app.job_id}`));
    top.appendChild(statusPill(app));
    card.appendChild(top);
    card.appendChild(
      el("div", "meta-line", `Candidate: ${app.candidate_name} | Current Reviewer: ${app.assigned_reviewer_name || "Unassigned"}`)
    );

    const actions = el("div", "actions-row");
    const select = document.createElement("select");
    for (const rec of recruiters) {
      const opt = document.createElement("option");
      opt.value = rec.user_id;
      opt.textContent = rec.full_name;
      if (rec.user_id === app.assigned_reviewer_id) opt.selected = true;
      select.appendChild(opt);
    }

    const assignBtn = el("button", "btn btn-primary", "Assign Recruiter");
    assignBtn.type = "button";
    assignBtn.addEventListener("click", async () => {
      clearAlert();
      try {
        await apiFetch(`/api/applications/${app.application_id}/assign-reviewer`, {
          method: "POST",
          body: JSON.stringify({ reviewer_id: select.value }),
        });
        showAlert(`Assigned reviewer for ${app.application_id}.`);
        await loadAllData();
      } catch (err) {
        showAlert(err.message, "error");
      }
    });

    const histBtn = el("button", "btn btn-ghost", "View Audit Log");
    histBtn.type = "button";
    histBtn.addEventListener("click", () => openHistoryModal(app.application_id));

    actions.appendChild(select);
    actions.appendChild(assignBtn);
    actions.appendChild(histBtn);
    card.appendChild(actions);
    appsList.appendChild(card);
  }
}

function renderReferenceTable() {
  document.getElementById("referenceCountBadge").textContent = `${state.referenceData.length} rows`;
  const tbody = document.getElementById("referenceTableBody");
  tbody.innerHTML = "";
  for (const row of state.referenceData) {
    const tr = document.createElement("tr");
    for (const key of ["application_id", "role", "status", "submitted_date", "reviewer_role"]) {
      tr.appendChild(el("td", "", row[key] || ""));
    }
    tbody.appendChild(tr);
  }
}

async function openHistoryModal(applicationId) {
  const modal = document.getElementById("historyModal");
  const body = document.getElementById("historyModalBody");
  document.getElementById("historyModalTitle").textContent = `Audit History — ${applicationId}`;
  body.innerHTML = "<p class='muted'>Loading audit trail...</p>";
  modal.classList.remove("hidden");

  try {
    const res = await apiFetch(`/api/applications/${applicationId}/history`);
    body.innerHTML = "";
    const entries = res.history || [];
    if (entries.length === 0) {
      body.appendChild(el("p", "muted", "No audit events recorded."));
      return;
    }
    for (const item of entries) {
      const div = el("div", "history-entry");
      const transitionText =
        item.event_type === "DRAFT_DISCARDED"
          ? "DRAFT → (Discarded)"
          : `${item.from_status || "NEW"} → ${item.to_status}`;
      div.appendChild(el("div", "item-title", `[${item.event_type}] ${transitionText}`));
      div.appendChild(
        el("div", "meta-line", `Actor: ${item.changed_by_name} (${item.changed_by_role}) · At: ${item.changed_at}`)
      );
      if (item.note) {
        div.appendChild(el("div", "meta-line", `Note: ${item.note}`));
      }
      body.appendChild(div);
    }
  } catch (err) {
    body.innerHTML = "";
    body.appendChild(el("p", "muted", `Error loading history: ${err.message}`));
  }
}

function closeHistoryModal() {
  document.getElementById("historyModal").classList.add("hidden");
}

function setupEventListeners() {
  document.getElementById("userSelect").addEventListener("change", async (e) => {
    clearAlert();
    state.activeUserId = e.target.value;
    await loadAllData();
  });

  document.getElementById("recruiterFilter").addEventListener("change", renderRecruiterScreen);

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const target = btn.dataset.tab;
      document.getElementById("workspaceTab").classList.toggle("hidden", target !== "workspace");
      document.getElementById("referenceTab").classList.toggle("hidden", target !== "reference");
    });
  });

  document.getElementById("createUserForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert();
    const form = new FormData(e.target);
    try {
      await apiFetch("/api/users", {
        method: "POST",
        body: JSON.stringify({
          full_name: form.get("full_name"),
          email: form.get("email"),
          role: form.get("role"),
          is_synthetic: true,
        }),
      });
      e.target.reset();
      showAlert("Synthetic user created.");
      await loadAllData();
    } catch (err) {
      showAlert(err.message, "error");
    }
  });

  document.getElementById("createJobForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    clearAlert();
    const form = new FormData(e.target);
    try {
      await apiFetch("/api/jobs", {
        method: "POST",
        body: JSON.stringify({
          title: form.get("title"),
          department: form.get("department"),
          job_status: form.get("job_status"),
          is_synthetic: true,
        }),
      });
      e.target.reset();
      showAlert("Synthetic job created.");
      await loadAllData();
    } catch (err) {
      showAlert(err.message, "error");
    }
  });

  document.getElementById("closeHistoryModal").addEventListener("click", closeHistoryModal);
  document.getElementById("closeModalBackdrop").addEventListener("click", closeHistoryModal);
}

window.addEventListener("DOMContentLoaded", async () => {
  setupEventListeners();
  try {
    await Promise.all([loadAllData(), loadReferenceData()]);
  } catch (err) {
    showAlert(err.message, "error");
  }
});
