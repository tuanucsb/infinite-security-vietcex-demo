import { controlGraph } from "./evidence.js";
import {finding as explainFinding} from "./desk.js";
import { S,hashFor } from "./state.js";
import { request } from "./api.js";
import { el, btn, clear, pageHead, announce, tabs } from "./util.js";
import { hint, disclosure, fact, ACTION_COPY } from "./product.js";
import { PUBLIC, OFF } from "./mode.js";
import { taskPanel } from "./tasks.js";
import { softwareQueue, softwareSummary, softwareFindings } from "./softwareincidents.js";
import { anomalyQueue } from "./anomalyincidents.js";
import { STATUS, bySeverity, byPriority, pill, badge, panel, table, selectField, textField, empty, activity, lifecycle, outcomeChip, OUTCOME } from "./ui.js";
function emptyWithReset(box, text, fields, draw) {
  empty(box, text);
  box.appendChild(btn("Reset filters", "vx-btn", () => {
    fields.forEach((f) => { f.input.value = f.input.tagName === "SELECT" ? (f.input.querySelector('option[value="all"]') ? "all" : f.input.options[0].value) : ""; });
    S.filter = "";
    draw();
    fields[0]?.input.focus();
  }));
}
const head = (main, title, lede) => main.appendChild(pageHead("VietCEX · Security operations", title, lede));
export function incidents(main, m, go) {
  const openCase = (id) => go({ view: "incident", incident: id, step: "overview", evidence: [], coa: null });
  head(main, "Incidents", "Response cases and software investigations link alerts, assets, evidence and response work. The attack library contains historical scenarios replayed against the digital twin.");
  const live = m.cases.length, sims = m.simulations.length;
  const software = m.software_tracker?.cases?.length || 0;
  main.appendChild(el("p", "vx-small vx-muted", `${m.metrics.active_incidents + software} active investigations: ${m.metrics.active_incidents} response cases + ${software} software investigations. ${live - m.metrics.active_incidents} benign response case(s) excluded.`));
  const replay = m.anomaly_replay;
  const anomalySelected = replay && (S.filter === "anomaly" || S.filter.startsWith("anomaly:"));
  const items = [{ id: "live", label: `Response cases (${live})` }, { id: "software", label: `Software investigations (${software})` }];
  if (replay) items.push({ id: "anomaly", label: `Anomaly investigations (${replay.cases.length})` });
  items.push({ id: "sim", label: `Attack library (${sims})` });
  const current = anomalySelected ? "anomaly" : S.filter === "simulated" ? "sim"
    : S.filter === "software" || S.filter.startsWith("software:") ? "software" : "live";
  const t = tabs(items, current, (box, id) => {
    if (id === "anomaly") return anomalyQueue(box, replay, go, anomalySelected ? S.filter.split(":")[1] : null);
    if (id === "software") return softwareQueue(box, m, go, management, S.filter.split(":")[1]);
    if (id === "live") return liveQueue(box, m, openCase);
    return simQueue(box, m, go, openCase);
  }, "Incident lists");
  main.appendChild(t.node);
}
function liveQueue(box, m, openCase) {
  const bar = el("div", "vx-filterbar");
  const search = textField("Search", "ID, title, type or owner");
  const sev = selectField("Severity", [["all", "All severities"], ["Critical", "Critical"], ["High", "High"], ["Informational", "Informational"]], S.filter === "critical" ? "Critical" : "all");
  const scope = selectField("Show", [["all", "All incidents"], ["active", "Active only"], ["unassigned", "Active without an owner"], ["benign", "Closed benign"]], ["active", "critical"].includes(S.filter) ? "active" : S.filter === "unassigned" ? "unassigned" : "all");
  bar.append(search.node, sev.node, scope.node);
  box.appendChild(bar);
  const count = el("p", "vx-small vx-muted");
  const list = el("div");
  box.append(count, list);
  const draw = () => {
    const q = search.input.value.toLowerCase();
    const rows = m.cases.filter((c) => (sev.input.value === "all" || c.severity === sev.input.value)
      && (scope.input.value === "all" || (scope.input.value === "active" && !c.benign) || (scope.input.value === "benign" && c.benign) || (scope.input.value === "unassigned" && !c.benign && c.owner === "Unassigned"))
      && `${c.id} ${c.title} ${c.type} ${c.owner}`.toLowerCase().includes(q));
    count.textContent = `${rows.length} of ${m.cases.length} incidents · in priority order`;
    clear(list);
    if (!rows.length) { emptyWithReset(list, "No incidents match these filters.", [search, sev, scope], draw); return; }
    list.appendChild(table(["Priority", "Incident", "Containment", "Owner", "Next action"], byPriority(rows).map((c) => {
      const title = el("div");
      const top = el("div", "vx-row");
      top.append(pill(c.severity), btn(c.title + " · View details →", "vx-btn vx-btn-quiet", () => openCase(c.id)));
      title.append(top, el("div", "vx-small vx-muted", `${c.id} · ${c.type} · ${badge(c.status).textContent}`));
      title.appendChild(disclosure("Linked records", (d) => d.appendChild(el("p", "vx-small", `${c.alerts} alerts → ${c.origins} origins · ${c.related.length} related incident(s) · ${c.finding_ids.length} vulnerabilit${c.finding_ids.length === 1 ? "y" : "ies"} · ${c.twin_related.length} simulation(s)`))));
      return [hint(String(c.priority.rank), `${c.priority.reasons.join(" · ")}. ${c.priority.ahead_because || ""} ${c.priority.rule}`), title,
        el("span", "vx-small", c.state.headline), c.owner, el("span", "vx-small", c.next_action.text+" · Suggested team: "+c.specialist)];
    })));
  };
  [search.input, sev.input, scope.input].forEach((n) => n.addEventListener("input", draw));
  draw();
}
function simQueue(box, m, go, openCase) {
  box.appendChild(el("p", "vx-small", "Each simulation replays a documented exchange attack against VietCEX's twin with today's engine. The outcome is computed, not written by hand. See Evidence and limits in the public Product manual for the scope of these simulations."));
  const bar = el("div", "vx-filterbar");
  const out = selectField("Outcome", [["all", "All outcomes"], ...Object.entries(OUTCOME).map(([k, v]) => [k, v.label])], "all");
  const search = textField("Search", "TWIN ID, attack or type");
  bar.append(search.node, out.node);
  box.appendChild(bar);
  const list = el("div");
  box.appendChild(list);
  const draw = () => {
    const q = search.input.value.toLowerCase();
    const rows = m.simulations.filter((s) => (out.input.value === "all" || s.outcome === out.input.value) && `${s.twin_id} ${s.name} ${s.type}`.toLowerCase().includes(q));
    clear(list);
    if (!rows.length) { emptyWithReset(list, "No simulations match.", [search, out], draw); return; }
    list.appendChild(table(["ID", "Attack", "Type", "Outcome", "Control that acted", "Linked live incidents"], rows.map((s) => {
      const links = el("span");
      s.related_incidents.forEach((id) => links.appendChild(btn(id, "vx-btn vx-btn-quiet vx-inline-link", () => openCase(id))));
      if (!s.related_incidents.length) links.textContent = "—";
      return [s.twin_id, btn(s.name, "vx-btn vx-btn-quiet", () => go({ view: "twins", hack: s.twin_id })), s.type, outcomeChip(s.outcome), s.control || "None", links];
    })));
  };
  [search.input, out.input].forEach((n) => n.addEventListener("input", draw));
  draw();
}
export function findings(main, m, go) {
  const openCase = (id) => go({ view: "incident", incident: id, step: "overview", evidence: [], coa: null });
  head(main, "Vulnerabilities", "Weaknesses that are still open, from two sources: controls that failed in an incident's assessment, and control and modeling gaps identified from historical reference scenarios. Severity is a remediation priority, not a CVSS score.");
  const background=el("details","ex-more");background.appendChild(el("summary",null,"Software investigations and scanner findings"));main.appendChild(background);softwareSummary(background, m, go);
  softwareFindings(background, m.software_tracker, S.extra.software);
  if(S.extra.software)background.open=true;
  if (!PUBLIC) main.appendChild(btn("Security watch · software, updates and external threats", "vx-btn", () => go({ view: "architecture", filter: "securitywatch" })));
  main.appendChild(disclosure("How this list is chosen", (d) => {
    const ul = el("ul", "vx-list vx-small");
    [
      "Incident assessments: a guard or standing rule that failed on an incident's own evidence. The same rule failing in two incidents is two findings, because each needs its own fix.",
      "Digital twin: one finding per root weakness behind attacks the twin did not stop, plus one per guard that is ready to connect to VietCEX systems.",
      "Missing evidence is not listed here. It is counted apart as a coverage gap on the dashboard.",
      "Code-scanner warnings appear only when they sit on a route to a critical asset: Infinite Security joins each warning to the route map and sets the rest aside. The SAST and SARIF records in the hot-wallet case are separate from these counts. No live scanner feed is connected.",
    ].forEach((t) => ul.appendChild(el("li", null, t)));
    d.appendChild(ul);
  }));
  const bar = el("div", "vx-filterbar");
  const search = textField("Search", "Title, ID or incident");
  const initialSev = { critical: "Critical", high: "High", medium: "Medium" }[S.filter] || "all";
  const sev = selectField("Severity", [["all", "All severities"], ["Critical", "Critical"], ["High", "High"], ["Medium", "Medium"]], initialSev);
  const src = selectField("Found by", [["all", "All sources"], ["control", "Incident assessments"], ["twin", "Digital twin"]], ["twin", "control"].includes(S.filter) ? S.filter : "all");
  const stage = selectField("Stage", [["all", "All open"], ...m.finding_states.map((s) => [s, STATUS[s]])], "all");
  const fields={q:search.input,sev:sev.input,src:src.input,stage:stage.input};
  for(const [key,input] of Object.entries(fields)){
    if(S.extra[key] && (key==="q"||[...input.children].some(o=>o.value===S.extra[key])))input.value=S.extra[key];
  }
  function remember(id,push){
    if(!push&&S.extra.software)return;
    S.extra={finding:id,...Object.fromEntries(Object.entries(fields).map(([key,input])=>[key,input.value]))};
    const h=hashFor(S);
    if(h!==location.hash)history[push&&history.pushState?"pushState":"replaceState"](null,"",h);
  }
  bar.append(search.node, sev.node, src.node, stage.node);
  main.appendChild(bar);
  const layout = el("div", "vx-split");
  const listBox = panel(null);
  const detail = el("section", "vx-work-panel vx-split-detail");
  detail.setAttribute("aria-live", "polite");
  layout.append(listBox, detail);
  main.appendChild(layout);
  function pick(f, scroll) {
    S.finding = f.id;
    remember(f.id,scroll);
    for(const b of listBox.querySelectorAll("[data-record]")){
      if(b.dataset.record===f.id)b.setAttribute("aria-current","true");else b.removeAttribute("aria-current");
    }
    clear(detail);
    detail.append(el("p", "vx-eyebrow", `${f.id} · ${f.source_kind === "twin" ? "Found by the digital twin" : `Found in the assessment of ${f.case_id}`}`), el("h2", "vx-h2", f.title));
    const row = el("div", "vx-row");
    row.append(pill(f.severity), badge(f.status), el("span", "vx-small", `Owner: ${f.owner}`), hint("Severity basis", "A remediation priority set from the affected control and what it protects. It is not a CVE or CVSS rating."));
    detail.appendChild(row);
    detail.append(el("h3", "vx-h3", "What it means"), el("p", null, f.meaning));
    detail.appendChild(explainFinding(f));
    detail.appendChild(controlGraph(f));
    detail.append(el("h3", "vx-h3", "How to fix it"), el("p", null, f.remediation));
    detail.append(el("h3", "vx-h3", "What proves the fix"), el("p", null, f.verification));
    detail.append(el("p", "vx-small", `Recommended team: ${f.suggested_owner}`));
    const links = el("div", "vx-row");
    f.related_incidents.forEach((id) => links.appendChild(btn(`Incident ${id} →`, "vx-btn", () => openCase(id))));
    f.simulations.forEach((s) => links.appendChild(btn(`${s.twin_id} · ${OUTCOME[s.outcome].label}`, "vx-btn", () => go({ view: "twins", hack: s.twin_id }))));
    if (links.childNodes.length) { detail.appendChild(el("h3", "vx-h3", "Linked records")); detail.appendChild(links); }
    if (f.related_findings?.length) {
      detail.appendChild(el("h3", "vx-h3", "Similar vulnerabilities (separate fixes)"));
      if (f.rule_title && f.rule_title !== f.title) detail.appendChild(el("p", "vx-small vx-muted", `Rule: ${f.rule_title}`));
      f.related_findings.forEach((r) => {
        const row = el("div", "vx-link-row");
        const other = m.findings.find((x) => x.id === r.id);
        row.append(btn(`${r.id} · ${r.title}`, "vx-btn vx-btn-quiet", () => { if (other) go({view:"findings",extra:{finding:other.id}}); }), el("p", "vx-small", r.why));
        detail.appendChild(row);
      });
    }
    const twinStopped = f.source_kind === "twin" && f.simulations.length && f.simulations.every((s) => s.outcome === "stopped");
    detail.appendChild(el("h3", "vx-h3", twinStopped ? "The Infinite Security guard for this (ready to connect)" : f.source_kind === "twin" ? "Nearest Infinite Security control" : "The Infinite Security control for this"));
    if (twinStopped) detail.appendChild(el("p", "vx-small vx-muted", "This guard stops the attack in the digital twin. Making the connections in the fix above puts it in force at VietCEX."));
    else if (f.source_kind === "twin" && f.controls?.length) detail.appendChild(el("p", "vx-small vx-muted", "These guards are related but do not close this weakness: the simulations above still capped or missed the loss with them in place."));
    if (f.controls?.length) {
      f.controls.forEach((c) => {
        const r = el("div", "vx-link-row");
        const headRow = el("div", "vx-row");
        headRow.append(el("strong", null, c.name), el("span", "vx-small vx-muted", c.state));
        r.append(headRow, el("p", "vx-small", c.how), btn("Open this guard", "vx-btn", () => go({ view: "controls", filter: c.id })));
        detail.appendChild(r);
      });
    } else {
      detail.appendChild(el("p", "vx-small", f.source_kind === "twin" ? "No Infinite Security guard covers this today; that is why the digital twin flags it. The fix above is a control VietCEX or a specialist vendor must add." : "No guard checks this automatically; the security brain's standing rules raise it, and the fix above is a configuration change by the recommended team."));
    }
    detail.appendChild(disclosure("Technical detail", (d) => {
      const facts = el("dl", "vx-facts");
      fact(facts, "Mechanism", f.technical);
      fact(facts, "Source", f.source.title);
      fact(facts, "Source status", f.source.status);
      fact(facts, "Exact reason", f.source.reason);
      d.appendChild(facts);
    }));
    management(detail, f, m, "finding");
    if (scroll) detail.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  const draw = () => {
    const q = search.input.value.toLowerCase();
    const caseFilter = S.filter && S.filter.startsWith("SOC-") ? S.filter : null;
    const rows = bySeverity(m.findings.filter((f) => (!caseFilter || f.related_incidents.includes(caseFilter))
      && (sev.input.value === "all" || f.severity === sev.input.value)
      && (src.input.value === "all" || f.source_kind === src.input.value)
      && (stage.input.value === "all" || f.status === stage.input.value)
      && `${f.title} ${f.id} ${f.related_incidents.join(" ")}`.toLowerCase().includes(q)));
    clear(listBox);
    listBox.appendChild(el("p", "vx-small vx-muted", `${rows.length} of ${m.findings.length} open vulnerabilities${caseFilter ? ` linked to ${caseFilter}` : ""} · ${m.coverage_gaps.length} coverage gaps listed below`));
    if (caseFilter) listBox.appendChild(btn("Show all incidents", "vx-btn vx-btn-quiet", () => { S.filter = ""; draw(); }));
    if (!rows.length) { remember("",false); emptyWithReset(listBox, "No vulnerabilities match these filters.", [search, sev, src, stage], draw); clear(detail); return; }
    listBox.appendChild(table(["Severity", "Vulnerability", "Found by", "Stage", "Owner"], rows.map((f) => {
      const b = btn(f.title + " · View details →", "vx-btn vx-btn-quiet", () => pick(f, true));
      b.dataset.record=f.id;
      if (f.id === S.finding) b.setAttribute("aria-current", "true");
      return [pill(f.severity), b, f.source_kind === "twin" ? `Twin · ${f.simulations.length} sim.` : f.case_id, badge(f.status), f.owner];
    })));
    const match=rows.find(f=>f.id===S.finding);
    if(!match && S.finding && !drawn && S.extra.finding) {
      clear(detail).append(el("p",null,"This vulnerability is unavailable in the selected view."),btn("Reset filters","vx-btn",()=>go({view:"findings"})));
    }else pick(match||rows[0],false);
    drawn=true;
  };
  let drawn=false;
  [search.input, sev.input, src.input, stage.input].forEach((n) => n.addEventListener("input", () => {delete S.extra.software; draw()}));
  draw();
  main.appendChild(disclosure(`Coverage gaps (${m.coverage_gaps.length}) · evidence missing, not confirmed vulnerabilities`, (d) => {
    d.appendChild(el("p", null, "The assessment needs more evidence for these controls. Missing evidence is neither proof of safety nor proof of an exploit."));
    d.appendChild(table(["Incident", "Control", "State", "Why evidence is needed"], m.coverage_gaps.map((g) => [btn(g.case_id, "vx-btn vx-btn-quiet", () => go({ view: "incident", incident: g.case_id, step: "ask", evidence: [], coa: null })), g.title, g.status, g.reason])));
  }));
}
export function response(main, m, go) {
  const openCase = (id, step = "overview", coa = null) => go({ view: "incident", incident: id, step, evidence: [], coa });
  const pol = m.approval_policy;
  const roles = (ids) => ids.map((r) => pol.roles[r]?.label || r).join(" + ");
  head(main, "Response center", "Responses waiting for approval, what has been approved, and what Infinite Security proposes. Approval, execution and verification are separate: an approval here never runs a change.");
  const awaitingSignature = m.approvals.filter((a) => a.status === "pending").length;
  const needsOwner = m.cases.filter((c) => !c.benign && c.owner === "Unassigned").length;
  const split = el("p", "vx-small");
  split.textContent = `${awaitingSignature} response${awaitingSignature === 1 ? "" : "s"} awaiting a signature · ${needsOwner} active incident${needsOwner === 1 ? "" : "s"} without an owner.`;
  if (m.metrics && (m.metrics.pending_approvals !== awaitingSignature || m.metrics.unassigned_incidents !== needsOwner)) {
    split.textContent += ` The dashboard summary says ${m.metrics.pending_approvals} and ${m.metrics.unassigned_incidents}; the lists below are the records.`;
  }
  main.appendChild(split);
  if (PUBLIC) {
    const off = el("div", "vx-command-line");
    const words = el("span", "vx-small", "Signing, assigning and requesting approvals are switched off in this public preview. You can inspect who would have to approve each response and a prepared, synthetic verification record.");
    off.append(words, btn("Inspect sample receipt", "vx-btn", () => openCase("SOC-VN-01", "prove")));
    main.appendChild(off);
  }
  const pending = panel("Waiting for approval");
  const waiting = m.approvals.filter((a) => a.status === "pending");
  if (!waiting.length) empty(pending, PUBLIC ? "Nothing is waiting for approval: requests are switched off in this public preview. Compare options below to see who would have to approve each response." : "Nothing is waiting for approval. Open an incident's response plan to request one.");
  else pending.appendChild(table(["Incident", "Response", "Signed", "Still to sign", "Expires", ""], waiting.map((a) => [a.incident, ACTION_COPY[a.action_id] || a.action_id,
    `${a.signed_count} of ${a.required_count}`, a.missing_roles.join(", "), a.expires_at.replace("T", " ").replace("+00:00", " UTC"),
    btn("Review", "vx-btn vx-btn-primary", () => openCase(a.incident, "act", a.action_id))])));
  main.appendChild(pending);
  const approved = m.approvals.filter((a) => a.status === "approved");
  if (approved.length) {
    const p = panel("Approved, not executed", "Every required role has signed. Nothing has run: no action adapter is connected in this environment, so execution and verification stay open.");
    p.appendChild(table(["Incident", "Response", "Approved by", "Execution", "Verification"], approved.map((a) => [a.incident, ACTION_COPY[a.action_id] || a.action_id,
      a.roles.map((r) => `${r.label}: ${r.by}`).join("; "), a.execution.words, a.verification.words])));
    main.appendChild(p);
  }
  const unassigned = m.cases.filter((c) => !c.benign && c.owner === "Unassigned");
  if (unassigned.length) {
    const p = panel("Incidents without an owner", PUBLIC ? "Each needs an accountable team. Assigning is switched off in this public preview; the incident shows the suggested team and what the owner would do next." : "Assign a team so someone is accountable for the next step.");
    p.appendChild(table(["Priority", "Incident", "Suggested team", ""], byPriority(unassigned).map((c) => [String(c.priority.rank), c.title, c.specialist, btn(PUBLIC ? "View owner requirements" : "Assign", "vx-btn", () => openCase(c.id))])));
    main.appendChild(p);
  }
  if (m.work) {
    const w = m.work, s = w.summary || {};
    const p = panel("Routed work", "Tasks routed to accountable teams, with Human, AI or Supervised AI executors. An approved work plan releases only its approved steps; production adapters stay disabled.");
    p.appendChild(el("p", "vx-small", w.saved_tasks ? `${w.saved_tasks} tasks · ${s.awaiting_acceptance || 0} awaiting acceptance · ${s.ownership_exceptions || 0} ownership exceptions · ${s.pending_approvals || 0} plans awaiting approval · ${s.failed_runs || 0} failed runs · ${s.verified || 0} verified`
      : `${w.not_yet_routed} tasks are proposed but not yet routed. Review and commit routing in the work queue.`));
    if (!PUBLIC) p.appendChild(btn("Open the work queue →", "vx-btn vx-btn-primary", () => go({ view: "work" })));
    main.appendChild(p);
  }
  const plans = panel("Proposed responses", "The targeted option Infinite Security proposes for each incident, what it would interrupt, and who the approval policy requires.");
  plans.appendChild(table(["Incident", "Proposed containment", "Business impact", "Who must approve", ""], byPriority(m.cases.filter((c) => !c.benign)).map((c) => {
    const best = c.actions.find((a) => a.is_surgical) || c.actions[0];
    const broken = best ? (best.services_broken || []).length : 0;
    const spec = best ? pol.actions[best.action_id] : null;
    return [c.title, best ? (ACTION_COPY[best.action_id] || best.title) : c.containment,
      best ? `${broken ? `${broken} service(s) interrupted` : `All ${c.services_total} services stay up`} (modeled) · ${best.reversibility}` : "—",
      spec && spec.roles.length ? roles(spec.roles) : "—", btn("Compare options", "vx-btn", () => openCase(c.id, "act"))];
  })));
  main.appendChild(plans);
  const closed = m.approvals.filter((a) => !["pending", "approved"].includes(a.status));
  main.appendChild(disclosure(`Approval history (${m.approvals.length}) · chain ${m.approval_chain.ok ? "intact" : "broken"}`, (d) => {
    d.appendChild(el("p", null, `Every request, signature, rejection and invalidation is appended to a hash chain (${m.approval_chain.events} events; ${m.approval_chain.reason}). The chain shows the records were not edited out of order; it does not prove who wrote them.`));
    if (!m.approvals.length) empty(d, "No approvals yet.");
    [...approved, ...closed].forEach((a) => d.appendChild(btn(`${a.id} · ${ACTION_COPY[a.action_id] || a.action_id} · ${a.status_words}`, "vx-btn", () => openCase(a.incident, "prove"))));
    d.appendChild(el("h3", "vx-h3", `Approval policy ${pol.version}`));
    const ul = el("ul", "vx-list vx-small");
    pol.rules.forEach((r) => ul.appendChild(el("li", null, r.text)));
    d.appendChild(ul);
  }));
  if (m.legacy_approval_count) main.appendChild(el("p", "vx-small vx-muted", `${m.legacy_approval_count} earlier two-signature ceremony record(s) from the engine's own reference stay in its audit view and are not counted here.`));
  const recent = panel("Team activity");
  activity(recent, m.activity);
  main.appendChild(recent);
}
export function management(box, record, model, entity = "case") {
  const isCase = entity === "case" || entity === "software_case";
  const form = el("form", "vx-work-form");
  const owner = selectField("Accountable team", model.owners.map((o) => [o, o]), record.owner);
  const state = selectField(isCase ? "Investigation stage" : "Remediation stage", (isCase ? model.case_states : model.finding_states).map((s) => [s, STATUS[s]]), record.status);
  if (record.benign) {
    const o = el("option", null, "Closed · benign"); o.value = "benign"; o.selected = true;
    state.input.appendChild(o); state.input.disabled = true;
  }
  form.append(owner.node, state.node);
  if (PUBLIC) {
    owner.input.disabled = true;
    state.input.disabled = true;
    form.appendChild(el("p", "vx-small vx-muted vx-note-field", OFF.manage));
  }
  const noteLabel = el("label", "vx-field vx-note-field");
  noteLabel.appendChild(el("span", null, "Work note (optional)"));
  const note = el("textarea", "vx-input");
  note.rows = 2; note.maxLength = 2000;
  note.placeholder = "What you checked, what is blocked, what the next person needs to know";
  noteLabel.appendChild(note);
  const save = btn("Save update", "vx-btn vx-btn-primary");
  save.type = "submit";
  const status = el("p", "vx-small");
  status.setAttribute("aria-live", "polite");
  if (!PUBLIC) form.append(noteLabel, save, status);
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    save.disabled = true;
    status.textContent = "Saving…";
    const body = { entity, id: record.id, owner: owner.input.value, expected_updated_at: record.updated_at ?? null };
    if (!record.benign) body.status = state.input.value;
    if (note.value.trim()) body.note = note.value.trim();
    try {
      const r = await request("/api/vietcex/workspace", { body });
      record.owner = body.owner;
      if (r.event?.at) record.updated_at = r.event.at;
      if (body.status) record.status = body.status;
      if (body.note) record.notes.push({ text: body.note, at: r.event?.at || "", actor: r.event?.actor || "Local operator" });
      if (r.event) model.activity.unshift(r.event);
      note.value = "";
      status.textContent = r.changed ? "Saved. The dashboard and activity trail now include this update." : "Nothing changed.";
      announce(status.textContent);
      form.dispatchEvent(new CustomEvent("workspace-record-updated", { bubbles: true }));
    } catch (err) {
      status.textContent = `Not saved: ${err.message}`;
    } finally {
      save.disabled = false;
    }
  });
  const wrap = el("section", "vx-manage");
  wrap.appendChild(el("h3", "vx-h3", isCase ? "Ownership and progress" : "Remediation owner and progress"));
  wrap.appendChild(form);
  if (record.notes?.length) {
    wrap.appendChild(disclosure(`Work notes (${record.notes.length})`, (d) => record.notes.slice().reverse().forEach((n) => d.append(el("p", "vx-small vx-muted", `${n.at} · ${n.actor}`), el("p", null, n.text)))));
  }
  box.appendChild(wrap);
  if (entity !== "software_case") taskPanel(box, record);
}
