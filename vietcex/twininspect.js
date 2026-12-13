import { el, btn, clear, errorBox } from "./util.js";
import { disclosure, fact, hint } from "./product.js";
import { OUTCOME, outcomeChip } from "./ui.js";
import { request } from "./api.js";
import { PUBLIC, OFF } from "./mode.js";
import { resultOf, evidenceNotes, inModel } from "./twinstate.js";
import { S } from "./state.js";
import { controlName, integrationShort } from "./twinmap.js";
const METHOD_SHORT = { modeled_scenario_engine_checks: "Modeled scenario + engine checks", synthetic_guard_check: "Synthetic guard check", no_check: "No check" };
const INPUT_KIND = {
  authored_fixture: "Authored fixture: a synthetic input written for this scenario from the public account.",
  modeled_counterfactual: "Modeled counterfactual: a scenario constructed in the engine's twin library from the public account; modeled, not observed.",
  workspace_incident: "Workspace incident: a synthetic incident from this workspace, run through the security brain.",
};
const NOTE_LABEL = {
  unavailable: "Unavailable", no_record: "Missing record", no_check: "No check", failed_check: "Check did not refuse",
  missing_clean: "No clean input", stale: "Stale", integration_gap: "Integration gap", not_verified: "Pending pilot connection",
};
const cfgOf = (m, id) => m.twin.configurations.find((c) => c.id === id);
const other = (id) => (id === "candidate" ? "baseline" : "candidate");
function provBadge(m, p) {
  return el("span", `vx-prov vx-prov-${p}`, (m.twin.provenance_words || {})[p] || p);
}
export function renderScenario(box, m, sim, st, ctx, go) {
  const res = resultOf(sim, st.config);
  const cfg = cfgOf(m, st.config);
  const asset = m.twin_model.assets.find((a) => a.id === sim.target) || { name: sim.target };
  const ctl = m.twin.controls[res.control] || null;
  box.append(el("p", "vx-eyebrow", `${sim.twin_id} · ${sim.type}`));
  const h = el("h3", "vx-h2 vx-twin-name", sim.name);
  h.id = "vx-twin-selected";
  box.appendChild(h);
  const facts = el("dl", "vx-facts vx-twin-head");
  fact(facts, "Primary target asset", asset.name);
  const oc = el("span", "vx-row");
  oc.append(outcomeChip(res.outcome), el("span", "vx-small vx-muted", cfg.short || cfg.label));
  fact(facts, "Outcome in this model", oc);
  fact(facts, "Evidence method", METHOD_SHORT[res.method] || "Not available");
  fact(facts, "Control in this model", res.control ? `${controlName(m, res.control)} · ${integrationShort(ctl)}` : "Not available");
  fact(facts, "Deployment status", "Engine result; connects to VietCEX systems during a pilot");
  box.appendChild(facts);
  if (sim.scenario_note) box.appendChild(el("p", "vx-small vx-muted", sim.scenario_note));
  const alt = resultOf(sim, other(st.config));
  const cmp = el("p", "vx-small vx-twin-compare");
  cmp.append(el("strong", null, `For comparison, ${cfgOf(m, other(st.config)).short || cfgOf(m, other(st.config)).label}: `), outcomeChip(alt.outcome));
  if (alt.control && alt.control !== res.control) cmp.append(el("span", "vx-muted", ` · ${controlName(m, alt.control)}`));
  box.appendChild(cmp);
  const list = el("div", "vx-tabs vx-twin-tabs");
  list.setAttribute("role", "tablist");
  list.setAttribute("aria-label", "Selected scenario");
  const panel = el("div", "vx-tabpanel vx-twin-panel");
  panel.setAttribute("role", "tabpanel");
  panel.id = "vx-twin-panel";
  panel.tabIndex = 0;
  const tabs = [["path", "Attack path"], ["evidence", "Evidence & integration"]];
  tabs.forEach(([id, label], i) => {
    const b = btn(label, "vx-tab", () => ctx.set({ tab: id }));
    b.setAttribute("role", "tab");
    b.id = `vx-twin-tab-${id}`;
    b.dataset.fk = `tab:${id}`;
    b.setAttribute("aria-controls", panel.id);
    b.setAttribute("aria-selected", String(st.tab === id));
    b.tabIndex = st.tab === id ? 0 : -1;
    b.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      const to = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length][0];
      ctx.set({ tab: to }, { focus: `tab:${to}` });
    });
    list.appendChild(b);
  });
  panel.setAttribute("aria-labelledby", `vx-twin-tab-${st.tab}`);
  box.append(list, panel);
  if (st.tab === "evidence") renderEvidence(panel, m, sim, st, ctx, go);
  else renderPath(panel, m, sim, st, ctx, go);
}
function renderPath(box, m, sim, st, ctx, go) {
  const path = (sim.paths || {})[st.config] || [];
  box.appendChild(el("p", "vx-small", "How this scenario works in the selected model, step by step. Each step says what kind of statement it is: authored narrative, a computed check, or a computed counterfactual."));
  if (!path.length) { box.appendChild(el("p", "vx-empty", "No attack path is recorded for this scenario in this model.")); return; }
  const ol = el("ol", "vx-twin-path");
  path.forEach((s) => {
    const li = el("li", `vx-twin-stage vx-twin-stage-${s.kind}`);
    const top = el("div", "vx-row");
    top.append(provBadge(m, s.provenance), el("strong", null, s.title));
    li.appendChild(top);
    if (s.text) li.appendChild(el("p", "vx-small", s.text));
    if (s.boundary) li.appendChild(el("p", "vx-small vx-muted", `Trust boundary: ${s.boundary}`));
    if (s.substeps) {
      const sub = el("ol", "vx-stage-list vx-small");
      s.substeps.forEach((x) => {
        const i = el("li");
        i.append(el("strong", null, x.title || `Step ${x.step}`), el("p", null, x.text));
        if (x.checked) i.appendChild(el("span", "vx-status", "The engine check below acts at this step"));
        sub.appendChild(i);
      });
      li.appendChild(sub);
    }
    if (s.decision) li.appendChild(el("p", "vx-small", `Decision: ${s.decision}`));
    if (s.missing_clean) li.appendChild(el("p", "vx-small vx-warn-text", "No clean input was run through this control, so how it treats normal activity is untested."));
    if (s.note) li.appendChild(el("p", "vx-small vx-muted", s.note));
    if (s.assumptions && s.assumptions.length) {
      const d = el("div", "vx-twin-assume");
      d.appendChild(el("p", "vx-small", "This result depends on these assumptions, none verified in production:"));
      const ul = el("ul", "vx-list vx-small");
      s.assumptions.filter((a) => ["Key custody", "Required feeds and attestations", "Freshness", "Bypass concern"].includes(a.label))
        .forEach((a) => { const i = el("li"); i.append(el("strong", null, `${a.label}: `), document.createTextNode(a.value), el("span", "vx-status", "To confirm in pilot")); ul.appendChild(i); });
      d.appendChild(ul);
      li.appendChild(d);
    }
    if (s.evidence && s.evidence.length) {
      const row = el("div", "vx-row");
      const v = btn("View evidence", "vx-btn vx-btn-quiet", () => ctx.set({ tab: "evidence" }));
      v.dataset.fk = `ev:${s.id}`;
      row.appendChild(v);
      if (s.kind === "enforcement" && sim.integration && sim.integration.status === "awaiting_integration")
        row.appendChild(btn("View integration gap", "vx-btn vx-btn-quiet", () => ctx.set({ tab: "evidence" }, { scrollTo: "vx-twin-integration" })));
      li.appendChild(row);
    }
    ol.appendChild(li);
  });
  box.appendChild(ol);
}
function renderEvidence(box, m, sim, st, ctx, go) {
  const res = resultOf(sim, st.config);
  const cfg = cfgOf(m, st.config);
  const runs = ((sim.record && sim.record.runs) || []).filter((r) => (res.run_roles || []).includes(r.role));
  const enforcement = ((sim.paths || {})[st.config] || []).find((s) => s.kind === "enforcement" || s.kind === "secondary");
  const sec = (title, id) => { const s = el("section", "vx-twin-ev"); const h = el("h4", "vx-h3", title); if (id) s.id = id; s.appendChild(h); box.appendChild(s); return s; };
  const s1 = sec("1. Conclusion and limits");
  s1.appendChild(el("p", null, `${OUTCOME[res.outcome] ? OUTCOME[res.outcome].plain : "No result is recorded for this scenario in this model."}`));
  s1.appendChild(el("p", "vx-small", `Model: ${cfg.label}. ${res.basis_words || ""}`));
  if (res.method) s1.appendChild(el("p", "vx-small", (m.twin.method_words || {})[res.method] || ""));
  if (sim.record) s1.appendChild(el("p", "vx-small vx-muted", `Tested scope: ${sim.record.scope}`));
  s1.appendChild(el("p", "vx-small", sim.verification ? sim.verification.words : "Connects to VietCEX systems during a pilot."));
  const s2 = sec(PUBLIC ? "2. Recorded checks" : "2. Executed checks");
  if (!sim.record) s2.appendChild(el("p", "vx-empty", "The run record for this scenario is missing from this release."));
  else if (!runs.length) s2.appendChild(el("p", "vx-small", res.method === "no_check" ? "No check ran in this model: no control acts on this attack." : "No run in the record belongs to this model."));
  else {
    if (res.basis === "control_predates" || res.basis === "reserve_rule_only") s2.appendChild(el("p", "vx-small vx-muted", "These runs are in the candidate's record. No separate baseline run exists."));
    const ul = el("ul", "vx-list vx-twin-runs");
    runs.forEach((r) => {
      const li = el("li");
      li.id = `vx-run-${r.id.replace(/[^A-Za-z0-9-]/g, "-")}`;
      li.append(el("strong", null, `${r.role_words}: ${r.decision}`), el("br"), el("span", "vx-mono vx-small", r.function));
      if (r.reasons && r.reasons.length) { const rs = el("ul", "vx-list vx-small"); r.reasons.forEach((x) => rs.appendChild(el("li", null, x))); li.appendChild(rs); }
      ul.appendChild(li);
    });
    s2.appendChild(ul);
  }
  const s3 = sec("3. Inputs and provenance");
  const kinds = [...new Set(runs.map((r) => r.input_kind || "authored_fixture"))];
  if (kinds.length) { const ul = el("ul", "vx-list vx-small"); kinds.forEach((k) => ul.appendChild(el("li", null, INPUT_KIND[k] || k))); s3.appendChild(ul); }
  const source = sim.source_evidence;
  if (!PUBLIC && source) {
    s3.appendChild(el("p", "vx-small", `Source: ${source.kind.toLowerCase()}, published ${source.published}, reviewed ${source.reviewed}. The source, its link and what it reports are in Product manual → Incident source mapping, row ${sim.twin_id}. The scenario's steps are written for VietCEX.`));
    s3.appendChild(el("p", "vx-small vx-muted", source.limits));
  } else s3.appendChild(el("p", "vx-small", PUBLIC ? "Source: the scenario is written from a documented exchange attack. The mapping from scenario to source is not part of the public preview."
    : `Source: written from a documented exchange attack; see Product manual → Incident source mapping, row ${sim.twin_id}. The source's provenance and the test input's provenance are separate: the input is synthetic.`));
  if (sim.record) s3.appendChild(el("p", "vx-small vx-muted", `Dataset: ${sim.record.dataset || "not recorded"} · assessed ${sim.record.computed_at || "time not recorded"}.`));
  const s4 = sec("4. Assumptions and missing evidence");
  const notes = evidenceNotes(sim, st.config, m.engine_version);
  const ul4 = el("ul", "vx-list vx-small vx-twin-notes");
  notes.forEach((n) => { const li = el("li"); li.append(el("span", `vx-status vx-note-${n.kind}`, NOTE_LABEL[n.kind] || n.kind), document.createTextNode(` ${n.words}`)); ul4.appendChild(li); });
  if (enforcement && enforcement.assumptions) enforcement.assumptions.forEach((a) => { const li = el("li"); li.append(el("span", "vx-status", "To confirm in pilot"), document.createTextNode(` ${a.label}: ${a.value}`)); ul4.appendChild(li); });
  ((sim.record && sim.record.assumptions) || []).forEach((a) => ul4.appendChild(el("li", null, a)));
  const untested = ((sim.paths || {})[st.config] || []).filter((s) => s.provenance === "authored_narrative" && s.kind === "narrative");
  if (untested.length) ul4.appendChild(el("li", null, res.method === "no_check" ? "The entire path is authored narrative; no attack or clean input was executed." : "The narrative steps of the path were authored, not executed; only the checks in section 2 were run."));
  s4.appendChild(ul4);
  const s5 = sec("5. Integration work", "vx-twin-integration");
  const integ = sim.integration || {};
  const c = m.twin.controls[integ.control] || {};
  s5.appendChild(el("p", null, integ.control === "none"
    ? "No control acts on this scenario in the twin. It is a coverage gap: the task below records what would need to be built and tested."
    : `${controlName(m, integ.control)}: ${integrationShort(c)}. ${(m.twin.integration_words || {})[integ.status] || ""}`));
  const f = integ.task ? (m.findings || []).find((x) => x.id === integ.task) : null;
  const dl = el("dl", "vx-facts");
  fact(dl, "Owner", f && f.owner && f.owner !== "Unassigned" ? f.owner : `Owner not assigned${integ.owner ? ` (suggested: ${integ.owner})` : ""}`);
  if (f) {
    fact(dl, "Open task", `${f.id} · ${f.title} (${f.status === "open" ? "open" : f.status})`);
    fact(dl, "Prerequisites", f.remediation);
    fact(dl, "To close it", f.verification);
  } else {
    fact(dl, "Open task", integ.status === "engine_built" ? "None in this workspace. The control is built into the engine." : "None");
  }
  s5.appendChild(dl);
  if (f) {
    const b = btn(`Open ${f.id} →`, "vx-btn", () => { S.finding = f.id; go({ view: "findings", filter: "twin" }); });
    s5.appendChild(b);
  }
  if (sim.outcome === "stopped" && integ.status === "awaiting_integration") s5.appendChild(el("p", "vx-small", "The simulated result does not close this task: the guard is not in force until its feeds are connected and verified."));
  if (sim.proposed_response) {
    const response = sec("Proposed response and validation");
    response.appendChild(el("p", "vx-small vx-muted", "Authored guidance for this fictional exchange. No response has been approved, executed or verified."));
    response.appendChild(el("p", "vx-small", sim.proposed_response));
    const evidence = el("ul", "vx-list vx-small");
    (sim.required_evidence || []).forEach((item) => evidence.appendChild(el("li", null, item)));
    response.append(el("strong", "vx-small", "Evidence to request"), evidence,
      el("strong", "vx-small", "Before restoring service"), el("p", "vx-small", sim.restore_criteria));
  }
  box.appendChild(disclosure("6. Technical run record", (d) => {
    if (!sim.record) { d.appendChild(el("p", "vx-empty", "The run record is missing from this release.")); return; }
    const facts = el("dl", "vx-facts");
    const ran = (sim.record.runs || []).length > 0;
    fact(facts, "Run", sim.record.run_id || "None: no engine check exists for this scenario");
    fact(facts, "Engine version", sim.record.engine_version);
    fact(facts, "Configuration", `${cfg.label} (${cfg.id}, ${cfg.version})`);
    fact(facts, "Dataset", sim.record.dataset);
    fact(facts, ran ? "Computed at" : "Assessed at", sim.record.computed_at);
    fact(facts, "Reproduce", sim.record.reproduce);
    d.appendChild(facts);
    const ul = el("ul", "vx-list vx-small");
    (sim.record.runs || []).forEach((r) => {
      const li = el("li");
      li.append(el("strong", null, `${r.role_words} (${r.id})`), el("br"), el("span", "vx-mono", r.function), el("br"));
      [["input", r.input_sha256], ["output", r.output_sha256]].forEach(([k, v]) => {
        li.append(el("span", "vx-mono", `${k} ${v || "none"}`));
        if (v && navigator.clipboard) li.appendChild(btn(`Copy ${k} digest`, "vx-btn vx-btn-quiet vx-copy", () => navigator.clipboard.writeText(v).catch(() => {})));
        li.appendChild(el("br"));
      });
      ul.appendChild(li);
    });
    d.appendChild(ul);
    if (ran) d.appendChild(el("p", "vx-small vx-muted", "A digest identifies an input or an output and lets you compare two runs. It does not prove who wrote the input or that the model is right."));
  }));
  if (PUBLIC) { if (res.method !== "no_check") box.appendChild(el("p", "vx-small vx-muted", OFF.rerun)); return; }
  if (!sim.record || st.config !== "candidate" || res.method === "no_check") return;
  const run = el("div", "vx-row");
  const status = el("p", "vx-small");
  const again = btn("Run this check again", "vx-btn", async () => {
    again.disabled = true;
    status.textContent = "Running today's engine on the twin…";
    try {
      const r = await request("/api/vietcex/replay", { body: { incident_id: sim.source_id } });
      const now = (r.runs || []).map((x) => `${x.input_sha256}|${x.output_sha256}`).join(",");
      const then = sim.record.runs.map((x) => `${x.input_sha256}|${x.output_sha256}`).join(",");
      status.textContent = `Done: attack ${r.verdict?.attack}, clean input ${r.verdict?.control}. ${now === then ? "Inputs and outputs match the recorded run exactly." : "The digests differ from the recorded run: the engine or its inputs changed."} A receipt was written to the local audit ledger.`;
    } catch (e) {
      clear(status).appendChild(errorBox(e));
    } finally {
      again.disabled = false;
    }
  });
  run.append(again, hint("What does this do?", "Runs the same synthetic attack input and clean input through the shipped guard or engine again, and records a receipt in the local audit ledger. Nothing outside this environment is contacted."));
  box.append(run, status);
}
export function renderAssetGap(box, m, asset, go) {
  const gap = asset.coverage_gap || {};
  box.append(el("p", "vx-eyebrow", `Critical asset · ${asset.id}`), el("h3", "vx-h2", "No scenarios modeled for this asset"));
  const dl = el("dl", "vx-facts");
  fact(dl, "Asset", asset.name);
  fact(dl, "Purpose", asset.purpose);
  fact(dl, "Known scope", asset.zone);
  box.appendChild(dl);
  box.appendChild(el("p", null, "This does not establish that the asset is safe or unsafe. It means no reference scenario in the twin aims at it, so the twin says nothing about it."));
  const ctlIds = gap.related_controls || [];
  const rel = (m.controls || []).filter((c) => ctlIds.includes(c.id));
  if (rel.length) {
    box.appendChild(el("h4", "vx-h3", "Related product controls and incidents (not twin validation)"));
    const ul = el("ul", "vx-list vx-small");
    rel.forEach((c) => {
      const li = el("li");
      li.append(btn(c.name, "vx-btn vx-btn-quiet", () => go({ view: "controls", filter: c.id })), document.createTextNode(` · ${c.state}${(c.acting_in || []).length ? ":" : ""} `));
      (c.acting_in || []).forEach((id) => li.append(btn(id, "vx-btn vx-btn-quiet", () => go({ view: "incident", incident: id, step: "overview", evidence: [], coa: null })), document.createTextNode(" ")));
      ul.appendChild(li);
    });
    box.appendChild(ul);
    box.appendChild(el("p", "vx-small vx-muted", "These guards act on live incidents in this workspace. That is separate from the twin: no reference scenario tests them."));
  }
  box.appendChild(el("h4", "vx-h3", "Suggested next validation task"));
  box.appendChild(el("p", "vx-small", gap.next_validation || "Write reference scenarios that aim at this asset."));
  box.appendChild(el("p", "vx-small", gap.owner ? `Owner: ${gap.owner}` : `Owner not assigned.${gap.suggested_team ? ` Suggested team: ${gap.suggested_team}.` : ""}`));
}
export function renderControlAbsent(box, m, st, ctx) {
  const id = st.focus.id;
  const cfg = cfgOf(m, st.config);
  const alt = cfgOf(m, other(st.config));
  const row = el("div", "vx-row");
  row.append(btn(`Show it in the ${(alt.short || alt.label).toLowerCase()}`, "vx-btn", () => ctx.set({ config: alt.id })), btn("Clear filters", "vx-btn vx-btn-quiet", () => ctx.set({ focus: null, outcome: "all" })));
  if (id === "none") {
    const n = m.simulations.filter((s) => resultOf(s, other(st.config)).control === "none").length;
    box.append(el("p", "vx-eyebrow", "Control"), el("h3", "vx-h2", "No uncovered scenarios in this model"),
      el("p", null, `Every reference scenario meets a control in the ${(cfg.short || cfg.label).toLowerCase()}. This describes the twin's reference scenarios, not production.${n ? ` In the ${(alt.short || alt.label).toLowerCase()}, ${n} had no control.` : ""}`), row);
    return;
  }
  if (inModel(m.twin.controls[id], cfg)) {
    box.append(el("p", "vx-eyebrow", "Control"), el("h3", "vx-h2", "No scenario meets this control first"));
    box.appendChild(el("p", null, `${controlName(m, id)} is part of the ${(cfg.short || cfg.label).toLowerCase()}, but no reference scenario meets it as its representative control, the first control that acts on the attack. It can still act later in an attack, as a second layer; the run records show where it does. The selection is kept, so you can compare.`));
  } else {
    box.append(el("p", "vx-eyebrow", "Control"), el("h3", "vx-h2", "Control absent in this model"));
    box.appendChild(el("p", null, `${controlName(m, id)} is not part of the ${(cfg.short || cfg.label).toLowerCase()} (${cfg.label}). The selection is kept, so you can compare.`));
  }
  const theirs = m.simulations.filter((s) => resultOf(s, other(st.config)).control === id);
  if (theirs.length) {
    const by = {};
    theirs.forEach((s) => { const c = resultOf(s, st.config).control || "unavailable"; by[c] = (by[c] || 0) + 1; });
    const ul = el("ul", "vx-list vx-small");
    Object.entries(by).forEach(([c, n]) => ul.appendChild(el("li", null, `${n} of its ${theirs.length} scenarios meet ${c === "unavailable" ? "no recorded control" : controlName(m, c)} in this model.`)));
    box.appendChild(ul);
  }
  box.appendChild(row);
}
export function renderFilteredEmpty(box, words, ctx) {
  box.append(el("h3", "vx-h2", "No scenarios match these filters"), el("p", null, words));
  box.appendChild(btn("Clear filters", "vx-btn", () => ctx.set({ focus: null, outcome: "all" })));
}
