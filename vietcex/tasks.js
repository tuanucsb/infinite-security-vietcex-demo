import { request } from "./api.js";
import { el, btn, clear, pageHead, announce, tabs } from "./util.js";
import { panel, table, selectField, empty } from "./ui.js";
import { PUBLIC } from "./mode.js";
const MODE = { human: "Human", ai: "AI", supervised_ai: "Supervised AI" };
const ASSIGN = { not_routed: "Not yet routed", routed: "Routed · awaiting acceptance", assigned: "Assigned · awaiting acceptance",
  accepted: "Accepted", exception: "Ownership exception", declined: "Declined" };
const APPROVAL = { not_requested: "Not requested", pending: "Pending", partially_approved: "Partly approved", approved: "Approved",
  rejected: "Rejected", revoked: "Revoked", invalidated: "Invalidated", expired: "Expired" };
const EXEC = { not_started: "Not started", queued: "Queued", running: "Running", reconciling: "Reconciling an uncertain result",
  awaiting_supervisor: "Awaiting supervisor review", blocked: "Blocked", paused: "Paused", failed: "Failed", canceled: "Canceled", succeeded: "Executed" };
const VERIFY = { not_run: "Not verified", passed: "Verified", failed: "Verification failed", inconclusive: "Inconclusive" };
const OP = { triage: "Triage", investigate: "Investigate", evidence_collect: "Collect evidence", remediate_code: "Fix code",
  remediate_config: "Change configuration", contain: "Contain", verify: "Verify independently" };
const chip = (text, tone) => el("span", `vx-badge${tone ? ` vx-badge-${tone}` : ""}`, text);
const modeChip = (m) => chip(MODE[m] || m, m === "human" ? "" : "accent");
const words = (code) => String(code || "").replace(/^[A-Z_]+:\s*/, "");
export function nextStep(t) {
  if (!t.saved) return "Commit routing from the work queue to create this task.";
  if (t.assignment === "exception") return "SOC triage assigns an accountable team.";
  if (t.assignment !== "accepted") return `${t.team_name || "The team"} lead accepts the task.`;
  if (t.approval === "not_requested") return "Draft the work plan and request approval.";
  if (["pending", "partially_approved"].includes(t.approval)) return "Required approvers review the work plan.";
  if (t.execution === "blocked") return "Unblock: an adapter or authorization is missing.";
  if (t.execution === "awaiting_supervisor") return "Supervisor reviews the AI result.";
  if (["queued", "running", "reconciling"].includes(t.execution)) return "Execution in progress.";
  if (t.execution === "succeeded" && t.verification === "not_run") return "Independent verification.";
  if (t.verification === "passed") return "Verified. The parent record still needs its own closure decision.";
  return "Review the task.";
}
export function taskPanel(box, record, go) {
  const tasks = record.tasks || [];
  const p = el("section", "vx-manage");
  p.appendChild(el("h3", "vx-h3", "Work routing"));
  if (!tasks.length) { p.appendChild(el("p", "vx-small vx-muted", "No work is routed for this record.")); box.appendChild(p); return; }
  tasks.forEach((t) => {
    const row = el("div", "vx-link-row");
    const top = el("div", "vx-row");
    top.append(el("strong", null, OP[t.operation] || t.operation), chip(t.team_name || t.team_id || "No team", t.exception ? "warn" : ""), modeChip(t.executor.mode));
    if (t.executor.profile_id) top.appendChild(el("span", "vx-small vx-muted", t.executor.profile_id));
    row.appendChild(top);
    row.appendChild(el("p", "vx-small", `${ASSIGN[t.assignment] || t.assignment} · approval ${APPROVAL[t.approval] || t.approval} · ${EXEC[t.execution] || t.execution} · ${VERIFY[t.verification] || t.verification}`));
    row.appendChild(el("p", "vx-small vx-muted", t.reason || ""));
    if (t.exception) row.appendChild(el("p", "vx-small", `Exception: ${t.exception.words}`));
    (t.executor.blockers || []).forEach((b) => row.appendChild(el("p", "vx-small vx-muted", `Blocker: ${words(b)}`)));
    (t.jobs || []).filter((j) => j.blocked_reason).forEach((j) => row.appendChild(el("p", "vx-small", `Blocked: ${words(j.blocked_reason)}`)));
    if (t.oncall_words) row.appendChild(el("p", "vx-small", `On call: ${t.oncall_words}`));
    row.appendChild(el("p", "vx-small", `Next: ${nextStep(t)}`));
    p.appendChild(row);
  });
  if (!PUBLIC) p.appendChild(btn("Open the work queue →", "vx-btn", () => (go ? go({ view: "work" }) : (location.hash = "#page=work"))));
  p.appendChild(el("p", "vx-small vx-muted", "A completed task does not mark this record contained, fixed or compliant."));
  box.appendChild(p);
}
let actingAs = null;
export async function render(main, m, go) {
  main.appendChild(pageHead("VietCEX · Security operations", "Work routing",
    "Every incident, vulnerability and evidence gap routed to one accountable team, with a Human, AI or Supervised AI executor, an independent verifier, a work plan and its approvals. Approval releases only the steps it names; nothing here runs in production."));
  const body = el("div");
  main.appendChild(body);
  await draw(body, go);
}
async function draw(body, go) {
  clear(body);
  let d;
  try { d = await request("/api/vietcex/tasks"); } catch (e) { body.appendChild(el("p", "vx-small", `Could not load the work queue: ${e.message}`)); return; }
  actingAs = actingAs || (d.personas.find((p) => p.roles.includes("CISO")) || d.personas[0]).id;
  const refresh = () => draw(body, go);
  const status = el("p", "vx-small");
  status.setAttribute("aria-live", "polite");
  const act = async (path, payload, done) => {
    status.textContent = "Working…";
    try {
      const r = await request(path, { body: { ...payload, person: actingAs } });
      status.textContent = done ? done(r) : "Done.";
      announce(status.textContent);
      setTimeout(refresh, 400);
    } catch (e) { status.textContent = `Refused: ${e.message}`; announce(status.textContent); }
  };
  const bar = el("div", "vx-filterbar");
  if (!PUBLIC) {
    const who = selectField("Acting as (simulated persona)", d.personas.map((p) => [p.id, p.name.includes("(simulated)") ? p.name : `${p.name} · ${p.roles.map((r) => d.role_labels[r] || r).join(", ")}`]), actingAs);
    who.input.addEventListener("change", () => { actingAs = who.input.value; });
    bar.appendChild(who.node);
  }
  body.append(bar, status);
  blockers(body, d);
  summary(body, d);
  const t = tabs([{ id: "queue", label: `Work queue (${d.tasks.length})` }, { id: "review", label: `Work-plan review (${d.approvals.filter((a) => ["pending", "partially_approved"].includes(a.status)).length})` },
    { id: "capacity", label: "Teams and AI capacity" }, { id: "report", label: "Exceptions report" }], "queue",
  (box, id) => ({ queue: () => queue(box, d, act), review: () => review(box, d, act), capacity: () => capacity(box, d, act), report: () => report(box, d) })[id](), "Work routing views");
  body.appendChild(t.node);
}
function blockers(body, d) {
  const info = d.status.info || [];
  if (!d.status.blockers.length && !info.length) return;
  const p = panel(d.status.blockers.length ? "What routing relies on, and what is not connected" : "What routing relies on");
  const ul = el("ul", "vx-list vx-small");
  info.forEach((b) => ul.appendChild(el("li", null, b.words)));
  d.status.blockers.forEach((b) => ul.appendChild(el("li", null, `Not connected: ${b.words}`)));
  p.appendChild(ul);
  body.appendChild(p);
}
function summary(body, d) {
  const s = d.summary || {};
  const ul = el("div", "vx-row");
  [["Tasks", s.tasks ?? d.tasks.length], ["Awaiting acceptance", s.awaiting_acceptance ?? 0], ["Ownership exceptions", s.ownership_exceptions ?? 0],
    ["Pending approvals", s.pending_approvals ?? 0], ["Adapter unavailable", s.adapter_unavailable ?? 0], ["Awaiting supervisor", s.awaiting_supervisor ?? 0],
    ["Failed runs", s.failed_runs ?? 0], ["Verified", s.verified ?? 0]].forEach(([k, v]) => ul.appendChild(chip(`${k}: ${v}`)));
  body.appendChild(ul);
}
function queue(box, d, act) {
  if (!d.tasks.length) {
    const p = panel("Routing has not been committed", "Preview what the router would create from the current incidents, vulnerabilities and evidence gaps. Saved owners are kept as explicit assignments; nothing is accepted or approved by committing.");
    const out = el("div");
    p.appendChild(btn("Preview routing", "vx-btn vx-btn-primary", async () => {
      clear(out);
      try {
        const pv = await request("/api/vietcex/tasks/backlog/preview");
        out.appendChild(el("p", "vx-small", `${pv.items.length} tasks: ${Object.entries(pv.counts).map(([k, v]) => `${v} ${k.replace(/_/g, " ")}`).join(" · ")}.`));
        out.appendChild(el("p", "vx-small vx-muted", pv.note || ""));
        if (!PUBLIC) out.appendChild(btn("Commit this routing", "vx-btn vx-btn-primary", () => act("/api/vietcex/tasks/backlog/apply", { digest: pv.digest }, (r) => `${r.created.length} tasks created; ${r.preserved_manual_owners.length} saved owners preserved.`)));
      } catch (e) { out.appendChild(el("p", "vx-small", e.message)); }
    }));
    p.appendChild(out);
    box.appendChild(p);
    return;
  }
  const filter = selectField("Show", [["open", "Open work"], ["exception", "Ownership exceptions"], ["ai", "AI and Supervised AI"], ["human", "Human"], ["all", "All tasks"]], "open");
  const list = el("div");
  box.append(filter.node, list);
  const jobsByTask = {};
  d.jobs.forEach((j) => { (jobsByTask[j.task_id] = jobsByTask[j.task_id] || []).push(j); });
  const paint = () => {
    clear(list);
    const f = filter.input.value;
    const rows = d.tasks.filter((t) => f === "all" || (f === "open" && t.verification.state !== "passed") || (f === "exception" && t.assignment.state === "exception")
      || (f === "ai" && t.executor.mode !== "human") || (f === "human" && t.executor.mode === "human"));
    if (!rows.length) { empty(list, "No tasks match."); return; }
    list.appendChild(table(["Task", "Team", "Executor", "State", "Next", ""], rows.map((t) => {
      const name = el("div");
      name.append(el("strong", null, `${OP[t.operation] || t.operation} · ${t.parent_id}`), el("div", "vx-small vx-muted", t.routing?.reason || ""));
      if (t.routing?.exception) name.appendChild(el("div", "vx-small", `Exception: ${t.routing.exception.words}`));
      const ex = el("div");
      ex.append(modeChip(t.executor.mode), el("div", "vx-small vx-muted", t.executor.profile_id || "a person on the team"));
      const state = el("div", "vx-small", `${ASSIGN[t.assignment.state] || t.assignment.state} · ${APPROVAL[t.approval.state] || t.approval.state} · ${EXEC[t.execution.state] || t.execution.state} · ${VERIFY[t.verification.state] || t.verification.state}`);
      (jobsByTask[t.id] || []).filter((j) => j.blocked_reason).forEach((j) => state.appendChild(el("div", "vx-small", `Blocked: ${words(j.blocked_reason)}`)));
      const v = { saved: true, assignment: t.assignment.state, approval: t.approval.state, execution: t.execution.state, verification: t.verification.state, team_name: d.teams.find((x) => x.id === t.assignment.team_id)?.name };
      const acts = el("div", "vx-row");
      if (!PUBLIC) {
        if (["routed", "assigned"].includes(t.assignment.state)) acts.appendChild(btn("Accept", "vx-btn", () => act("/api/vietcex/tasks/accept", { task_id: t.id, rev: t.rev }, () => "Accepted. Acceptance is not approval.")));
        if (t.assignment.state === "exception") {
          const team = selectField("Assign to", d.teams.filter((x) => x.operations.includes(t.operation)).map((x) => [x.id, x.name]), (t.routing?.exception?.candidates || [])[0]);
          acts.append(team.node, btn("Assign", "vx-btn", () => act("/api/vietcex/tasks/assign", { task_id: t.id, rev: t.rev, team_id: team.input.value, reason: "Assigned from the exceptions queue" }, () => "Assigned. The team still has to accept.")));
        }
        if (t.assignment.state === "accepted" && !t.plan_id) acts.appendChild(btn("Draft plan", "vx-btn", () => act("/api/vietcex/tasks/plan", { task_id: t.id }, () => "Plan drafted. Request approval when it is right.")));
        if (t.plan_id && t.approval.state === "not_requested") acts.appendChild(btn("Request approval", "vx-btn vx-btn-primary", () => act("/api/vietcex/tasks/plan/request", { task_id: t.id }, (r) => `Requested from: ${r.required_roles.map((x) => d.role_labels[x] || x).join(", ")}.`)));
        if (t.execution.paused) acts.appendChild(btn("Resume", "vx-btn", () => act("/api/vietcex/tasks/resume", { task_id: t.id })));
        else if (t.plan_id) acts.appendChild(btn("Pause", "vx-btn", () => act("/api/vietcex/tasks/pause", { task_id: t.id, reason: "Paused from the work queue" }, (r) => r.words)));
        (jobsByTask[t.id] || []).filter((j) => j.state === "awaiting_supervisor").forEach((j) => {
          acts.append(btn("Accept AI result", "vx-btn", () => act("/api/vietcex/tasks/supervise", { job_id: j.id, accept: true }, () => "Result accepted by the supervisor. Verification is separate.")),
            btn("Reject AI result", "vx-btn", () => act("/api/vietcex/tasks/supervise", { job_id: j.id, accept: false })));
        });
        if (t.execution.state === "succeeded" && t.verification.state === "not_run") {
          const vt = d.tasks.find((x) => x.operation === "verify" && x.detail?.verifies === t.dedupe_key);
          const vj = vt && (jobsByTask[vt.id] || []).find((j) => j.state === "succeeded");
          if (vj) acts.appendChild(btn("Record verification", "vx-btn", () => act("/api/vietcex/tasks/verify", { task_id: t.id, verification_job_id: vj.id }, (r) => `Verification: ${VERIFY[r.result] || r.result}.`)));
        }
      }
      const teamCell = el("div");
      teamCell.appendChild(el("div", null, d.teams.find((x) => x.id === t.assignment.team_id)?.name || "—"));
      const oc = d.directory?.teams?.[t.assignment.team_id]?.oncall;
      if (oc?.primary) teamCell.appendChild(el("div", "vx-small vx-muted", `On call: ${oc.primary.name}`));
      return [name, teamCell, ex, state, el("span", "vx-small", nextStep(v)), acts];
    })));
  };
  filter.input.addEventListener("change", paint);
  paint();
}
function review(box, d, act) {
  const open = d.approvals.filter((a) => ["pending", "partially_approved"].includes(a.status));
  if (!open.length) empty(box, "No work plan is waiting for approval.");
  open.forEach((a) => {
    const t = d.tasks.find((x) => x.id === a.task_id) || {};
    const plan = d.plans.find((p) => p.id === a.plan_id) || { steps: [] };
    const p = panel(`${OP[t.operation] || t.operation} · ${t.parent_id} · ${a.id}`, `Accountable team: ${d.teams.find((x) => x.id === t.assignment?.team_id)?.name || "—"} · executor ${MODE[t.executor?.mode] || ""} ${t.executor?.profile_id || ""} · verifier ${t.verifier?.team_id || ""} ${t.verifier?.profile_id || ""}`);
    p.appendChild(el("p", "vx-small", `Evidence basis: ${(plan.evidence_basis || []).join("; ") || "—"} · Assumptions: ${(plan.assumptions || []).join("; ") || "—"}`));
    plan.steps.forEach((s) => {
      const st = a.steps[s.step_id] || {};
      const box2 = el("div", "vx-link-row");
      box2.appendChild(el("strong", null, `${s.step_id} · ${s.title || s.operation}`));
      const ul = el("ul", "vx-list vx-small");
      [["Adapter and environment", `${s.adapter_id} · ${s.environment}`], ["Targets", (s.targets || []).join(", ")],
        ["Parameters", s.params ? JSON.stringify(s.params) : `within: ${JSON.stringify(s.param_schema)}`], ["Tools", (s.tools || []).join(", ")],
        ["Privileges", (s.privileges || []).join(", ") || "read only"], ["Data", `${(s.data_access || []).join(", ") || "none"} · stays in ${s.data_location}`],
        ["Business impact", s.business_impact || "—"], ["Limits", JSON.stringify(s.limits)], ["Stop conditions", (s.stop_conditions || []).join("; ")],
        ["Rollback", s.rollback || "not supported"], ["Verification", s.verification || "—"], ["Expires", `${Math.round((s.expires_in_s || 0) / 60)} minutes after the last required signature`],
        ["Approvers", (s.required_roles || []).map((r) => `${d.role_labels[r] || r}${(st.signed_roles || []).includes(r) ? " ✓" : ""}`).join(", ")]]
        .forEach(([k, v]) => ul.appendChild(el("li", null, `${k}: ${v}`)));
      box2.appendChild(ul);
      p.appendChild(box2);
    });
    p.appendChild(el("p", "vx-small vx-muted", "CISO approval releases only the steps whose every required approval is complete. It does not replace an action's other approvers, and it runs nothing by itself."));
    if (!PUBLIC) {
      const role = selectField("Sign as role", a.missing_roles.map((r) => [r, d.role_labels[r] || r]), a.missing_roles[0]);
      const sign = btn("Approve the listed steps", "vx-btn vx-btn-primary", () => act("/api/vietcex/tasks/plan/sign",
        { approval_id: a.id, role: role.input.value, plan_digest: plan.digest, step_digests: Object.fromEntries(plan.steps.map((s) => [s.step_id, s.digest])) },
        (r) => `${APPROVAL[r.approval.status] || r.approval.status}. ${r.dispatched.length} step(s) queued for execution.`));
      const reject = btn("Reject", "vx-btn", () => act("/api/vietcex/tasks/plan/reject", { approval_id: a.id, reason: "Rejected in work-plan review" }));
      const row = el("div", "vx-row");
      row.append(role.node, sign, reject);
      p.appendChild(row);
    }
    box.appendChild(p);
  });
  const done = d.approvals.filter((a) => !["pending", "partially_approved"].includes(a.status));
  if (done.length) {
    const p = panel("Decided work plans");
    p.appendChild(table(["Approval", "Task", "Status", ""], done.map((a) => [a.id, a.task_id, a.status_words || a.status,
      !PUBLIC && a.status === "approved" ? btn("Revoke", "vx-btn", () => act("/api/vietcex/tasks/plan/revoke", { approval_id: a.id, reason: "Revoked in work-plan review" }, () => "Revoked. No new calls will be authorized; in-flight work is reconciled.")) : ""])));
    box.appendChild(p);
  }
}
function capacity(box, d, act) {
  const dir = d.directory;
  const t = panel("Accountable teams", dir ? `People and on-call rotations from the VietCEX staff directory (${dir.version}, times in ${dir.timezone}). Being on call means responding first; the team lead still accepts the work, and approval authority comes only from the approval policy.`
    : "No staff directory is connected: teams are queues, and no person or availability is shown.");
  t.appendChild(table(["Team", "On call now", "Leads", "Open", "Awaiting acceptance", "Exceptions", "Human / AI"], d.teams.map((x) => {
    const oc = dir?.teams?.[x.id]?.oncall;
    const cell = el("div");
    if (!oc) cell.textContent = "Not connected";
    else {
      cell.appendChild(el("div", null, oc.primary ? `${oc.primary.name} · ${oc.primary.title}` : "No one available"));
      if (oc.secondary) cell.appendChild(el("div", "vx-small vx-muted", `Backup: ${oc.secondary.name}`));
      cell.appendChild(el("div", "vx-small vx-muted", `${oc.period} · until ${oc.until.replace("T", " ").slice(0, 16)}${oc.in_hours ? "" : " · outside business hours"}`));
      oc.skipped.forEach((s) => cell.appendChild(el("div", "vx-small vx-muted", `Away: ${s.person.name} (${s.reason})`)));
    }
    const leads = dir ? (dir.teams[x.id]?.people || []).filter((p) => d.personas.find((q) => q.id === p.id && q.roles.some((r) => x.lead_roles.includes(r)))).map((p) => p.name).join(", ") : "";
    return [x.name, cell, leads || x.lead_roles.map((r) => d.role_labels[r] || r).join(", "), String(x.open), String(x.awaiting_acceptance), String(x.exceptions), `${x.human} / ${x.ai}`];
  })));
  box.appendChild(t);
  if (dir) {
    const r = panel("Staff directory", dir.label);
    d.teams.forEach((x) => {
      const ppl = dir.teams[x.id]?.people || [];
      if (!ppl.length) return;
      r.appendChild(el("h3", "vx-h3", x.name));
      r.appendChild(table(["Person", "Role", "Skills", "Location", "Availability"], ppl.map((p) => [p.name, p.title, p.skills.join(", "), p.location, p.available ? "Available" : `Away · ${p.away}`])));
      const esc = dir.teams[x.id]?.escalation || [];
      if (esc.length) r.appendChild(el("p", "vx-small vx-muted", `Escalation: ${esc.map((e) => e.name).join(" → ")}`));
    });
    const tg = dir.response_targets_minutes || {};
    r.appendChild(el("p", "vx-small", `Response targets: ${Object.entries(tg).map(([k, v]) => `${k} acknowledge ${v.acknowledge} min, accept ${v.accept} min`).join(" · ")}`));
    box.appendChild(r);
  }
  const a = panel("AI team profiles", `Shared worker pool: ${d.pool.running} of ${d.pool.max_workers} workers running. Agents act under workload identities; they never sign approvals or verify their own work.`);
  a.appendChild(table(["Profile", "Capabilities", "Runtime", "Sponsor", "Data", "Load", "Status", ""], d.profiles.map((p) => [p.name,
    p.capabilities.map((c) => OP[c] || c).join(", "), p.runtime, p.sponsor_words, p.data_locations.join(", "),
    `${p.load.running} running · ${p.load.queued} queued · ${p.load.assigned_tasks} tasks`, p.effective_status,
    PUBLIC ? "" : (() => {
      const r = el("div", "vx-row");
      r.appendChild(btn("Run one sandbox cycle", "vx-btn", () => act("/api/vietcex/tasks/run", { profile_id: p.id }, (o) => o.job ? `${o.job.id}: ${EXEC[o.job.state] || o.job.state}.` : o.words)));
      r.appendChild(btn(p.effective_status === "available" ? "Pause profile" : "Make available", "vx-btn", () => act("/api/vietcex/tasks/profile", { profile_id: p.id, status: p.effective_status === "available" ? "paused" : "available", reason: "Changed from the capacity view" })));
      return r;
    })()])));
  box.appendChild(a);
  const ad = panel("Adapters", "Sandbox adapters run locally. Production adapters stay disabled; an unconfigured runtime is shown as unavailable, never as success.");
  ad.appendChild(table(["Adapter", "Environment", "Operations", "Available", "Why"], d.adapters.map((x) => [x.id, x.environment, x.operations.join(", "), x.configured ? "Yes" : "No", x.reason || x.words])));
  box.appendChild(ad);
  if (d.mandates?.length) {
    const m = panel("Standing mandates", "Explicit, scoped to sandbox work, versioned and expiring. No mandate is inferred from past approvals.");
    m.appendChild(table(["Mandate", "Scope", "Expires", "Status"], d.mandates.map((x) => [x.id, JSON.stringify(x.scope), x.expires_at, x.status])));
    box.appendChild(m);
  }
}
function report(box, d) {
  const s = d.summary || {};
  const now = Date.now();
  const sections = [
    ["Ownership exceptions", d.tasks.filter((t) => t.assignment.state === "exception"), (t) => t.routing?.exception?.words || ""],
    ["Overdue acceptance", d.tasks.filter((t) => ["routed", "assigned", "exception"].includes(t.assignment.state) && t.assignment.acceptance_due && Date.parse(t.assignment.acceptance_due) < now), (t) => `due ${t.assignment.acceptance_due}`],
    ["Pending approvals", d.tasks.filter((t) => ["pending", "partially_approved"].includes(t.approval.state)), (t) => APPROVAL[t.approval.state]],
    ["Adapter unavailable", d.tasks.filter((t) => d.jobs.some((j) => j.task_id === t.id && String(j.blocked_reason || "").startsWith("ADAPTER_UNAVAILABLE"))), () => "a required adapter is not configured"],
    ["Failed runs", d.tasks.filter((t) => d.jobs.some((j) => j.task_id === t.id && j.state === "failed")), (t) => (d.jobs.find((j) => j.task_id === t.id && j.state === "failed") || {}).error || ""],
    ["Failed verification", d.tasks.filter((t) => t.verification.state === "failed"), () => "independent check failed"],
  ];
  sections.forEach(([title, rows, why]) => {
    const p = panel(`${title} (${rows.length})`);
    if (!rows.length) empty(p, "None.");
    else p.appendChild(table(["Task", "Record", "Team", "Detail"], rows.map((t) => [t.id, t.parent_id, d.teams.find((x) => x.id === t.assignment.team_id)?.name || "—", why(t)])));
    box.appendChild(p);
  });
  box.appendChild(el("p", "vx-small vx-muted", `Task chain: ${d.chain.ok ? "intact" : "broken"} (${d.chain.events ?? 0} events). ${(d.rules || []).join(" ")}`));
  void s;
}
