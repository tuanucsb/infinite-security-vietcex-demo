import {decision as explainDecision} from "./desk.js";
import { S, bump, isCurrent, writeHash } from "./state.js";
import { getCase, request } from "./api.js";
import { el, svg, clear, btn, pct, fill, verdictClass, announce, errorBox, kindTag, nice } from "./util.js";
import * as act from "./act.js";
import * as investigation from "./investigation.js";
import * as overview from "./overview.js";
import * as stopstory from "./stopstory.js";
import { guardPanel, proofPanel, pill, estimateBox, stateRows } from "./ui.js";
import { copyForCase, decision, hint, disclosure, fact, intro, CHECK_COPY, ACTION_COPY } from "./product.js";
import { selectedAssessment, policySummary } from "./assessment.js";
import { PUBLIC, OFF } from "./mode.js";
let go = () => {};
let openDive = () => {};
export function init(hooks) { go = hooks.go; openDive = hooks.openDive; act.init(hooks); }
const info = (step) => (S.view_data && S.view_data.step_info[step]) || (S.list && S.list.step_info[step]) || { label: step, subtitle: "", question: "" };
export async function load(main) {
  const { gen, signal } = bump();
  const id = S.incident;
  clear(main);
  main.setAttribute("aria-busy", "true");
  main.appendChild(el("p", "vx-muted", `Loading ${id}…`));
  try {
    const [v, workspace] = await Promise.all([getCase(id, { evidence: S.evidence, signal }), request("/api/vietcex/workspace", { signal })]);
    if (!isCurrent(gen)) return;
    if (v.scenario_id !== id || JSON.stringify([...v.evidence_ids].sort()) !== JSON.stringify([...S.evidence].sort())) {
      throw new Error("The case response does not match the selected evidence.");
    }
    if (S.coa && !v.steps.act.actions?.some(a => a.action_id === S.coa)) {
      S.coa = null;
      writeHash();
      announce("The previous response is unavailable for this assessment.");
    }
    S.view_data = v;
    S.workspace = workspace;
    render(main);
  } catch (e) {
    if (!isCurrent(gen) || e.superseded) return;
    main.removeAttribute("aria-busy");
    clear(main);
    if (e.status === 404 && !S.evidence.length) {
      main.appendChild(el("h1", "vx-h1", "Unknown incident"));
      main.appendChild(el("p", null, `There is no incident called ${id}.`));
      main.appendChild(btn("← Back to incidents", "vx-btn", () => go({ view: "incidents" })));
      return;
    }
    main.appendChild(errorBox(e, () => load(main)));
    if ([400, 404].includes(e.status) && (S.evidence.length || S.coa)) {
      main.appendChild(btn("Clear the evidence and action in the address and retry", "vx-btn", () => go({ view: "incident", incident: id, step: S.step, evidence: [], coa: null })));
    }
  }
}
function ctxFor(v) {
  const st = v.steps;
  const ask = st.ask.check || {};
  return {
    sensors_total: st.sense.total,
    sensors_blind: st.sense.blind,
    raw: st.collapse.raw,
    origins: st.collapse.origins,
    drift_ms: st.collapse.max_drift_ms,
    possible_paths: st.connect.possible_paths,
    unknown_links: st.connect.unknown_links,
    path_words: v.verdicts.path.words,
    path_pct: pct(v.verdicts.path.p_path),
    path_lo: pct(v.verdicts.path.p_lo),
    path_hi: pct(v.verdicts.path.p_hi),
    path_reason_plain: v.verdicts.path.reason,
    check_minutes: ask.effort_minutes,
    if_conf_dec: ask.if_confirmed && ask.if_confirmed.decision,
    if_conf_pct: ask.if_confirmed && pct(ask.if_confirmed.p),
    if_ref_dec: ask.if_refuted && ask.if_refuted.decision,
    if_ref_pct: ask.if_refuted && pct(ask.if_refuted.p),
    actions_n: (st.act.actions || []).length,
  };
}
function copyFor(v, step) {
  const story = S.story || { steps: {}, overrides: {} };
  const base = Object.assign({}, story.steps[step] || {});
  const over = ((story.overrides || {})[v.scenario_id] || {})[step] || {};
  Object.assign(base, over);
  const st = v.steps;
  let claim = base.claim;
  if (step === "sense" && !st.sense.blind && base.claim_none) claim = base.claim_none;
  if (step === "connect" && !st.connect.possible_paths && !st.connect.proven_paths && base.claim_none) claim = base.claim_none;
  return Object.assign(base, { claim });
}
const VIEWS = [
  ["overview", "Overview"], ["connect", "Investigation"], ["sense", "Signals"], ["collapse", "Alert groups"],
  ["weigh", "Risk assessment"], ["ask", "Evidence checks"], ["act", "Response plan"], ["prove", "Verification & audit"],
];
const EXPLANATIONS = {
  sense: ["What can we see—and what are we missing?", "Sensors are the systems that supply evidence. Reporting means a source saw activity. A blind source cannot tell us whether its part is safe; it does not automatically mean an attack occurred."],
  collapse: ["Many alerts can describe the same event", "The engine groups alerts that share an origin so the team can investigate the underlying activity. Grouping reduces repetition; it does not discard the original evidence or prove an attack."],
  weigh: ["What can we conclude from the evidence?", "The attack-path decision asks whether this activity can reach a critical asset. The policy check asks whether the exchange's standing rules are satisfied. They answer different questions and may disagree."],
  ask: ["Which missing evidence would help us decide?", "Start with the recommended check below. It describes a record that could confirm or rule out a suspected connection. In this environment, you can replay a prepared result to see how the assessment changes."],
  act: ["Choose a response and understand its trade-offs", "Compare the proposed actions, the services they would affect, and who must approve. Selecting an action shows a modeled preview. Approval records, execution, and verification remain separate."],
  prove: ["What was approved, what ran, and what was verified?", "Each is its own record. A signature shows that someone approved a named response; it does not show that the response ran, and a run does not show that the threat stopped."],
};
export function render(main) {
  const v = S.view_data;
  main.removeAttribute("aria-busy"); clear(main);
  const copy = copyForCase(v);
  const navigate = (step) => go({ view: "incident", incident: v.scenario_id, step, evidence: S.evidence, coa: S.coa });
  const bar = el("section", "vx-casebar");
  const crumb = el("div", "vx-breadcrumb");
  crumb.append(btn("← Incident queue", "vx-btn vx-btn-quiet", () => go({ view: "incidents", filter: "live" })), el("span", "vx-eyebrow", `${v.scenario_id} / Incident`));
  bar.append(crumb, el("h1", "vx-h1", copy.title));
  const assessment = selectedAssessment(v, S.workspace?.cases.find(c => c.id === v.scenario_id), S.workspace?.assessed_at);
  const { work, saved, selected, next: destination, replay } = assessment;
  const proceed = () => {
    const anchor = ["policy", "scope", "handoff"].includes(destination.step);
    const step = anchor ? "weigh" : destination.step;
    const target = anchor ? "vx-" + destination.step : "vx-step-content";
    if (S.step === step) return focusTarget(target);
    go({ view: "incident", incident: v.scenario_id, step, evidence: selected.evidenceIds, coa: S.coa, focus: target });
  };
  if (work && S.step==="overview") bar.appendChild(explainDecision(work,assessment,proceed));
  if (work) bar.appendChild(caseHeader(v, work, copy));
  const meta = el("div", "vx-row vx-case-meta");
  meta.append(el("span", "vx-small", replay ? "Selected replay" : "Original assessment"), decision(selected),
    el("span", "vx-small", `Standing policies · ${policySummary(assessment.policy)}`),
    hint("Standing policies", `${v.verdicts.policy.words}. ${v.verdicts.policy.scope}`));
  bar.appendChild(meta);
  for (const issue of assessment.issues) bar.appendChild(el("p","vx-review-advice", issue));
  const notice = assessment.next.step === "policy" ? "Policy review required. No clearance issued."
    : assessment.next.step === "act" ? "Review containment options. No action has been executed."
    : assessment.next.step === "ask" ? "Evidence incomplete. Request independent confirmation."
    : "Review scope and unresolved controls. This assessment cannot authorize a transaction.";
  bar.appendChild(el("p","vx-review-advice",notice));
  if (work) bar.appendChild(el("p", "vx-small vx-muted",
    `Saved case · ${saved.decision} · assessed ${saved.assessedAt || "time unavailable"}. ` +
    (replay ? `Replay · ${selected.evidenceIds.length} synthetic result${selected.evidenceIds.length === 1 ? "" : "s"} · ${selected.recordedAt || "no receipt time recorded"}. Saved workflow unchanged.` : "")));
  if (S.step !== "overview") {
    bar.appendChild(disclosure("Scenario background", (d) => {
      const brief = el("div", "vx-casebrief");
      const story = el("div"); story.append(el("strong", null, "What happened"), el("p", null, copy.summary));
      const impact = el("div"); impact.append(el("strong", null, "Why it matters"), el("p", null, copy.impact));
      brief.append(story, impact);
      d.appendChild(brief);
      const assets = v.jewels.filter((j) => j.targeted_by_scenario);
      d.appendChild(el("p", "vx-small vx-muted", `Assets in scope: ${assets.map((j) => j.name).join(" · ") || "No critical asset targeted in this benign replay"}`));
    }));
  }
  main.appendChild(bar);
  if (v.evidence_ids.length) {
    const ev = el("div", "vx-banner vx-small");
    ev.append(el("span", null, "This assessment includes replayed synthetic evidence. No outside system was queried. "), btn("Return to original evidence", "vx-btn", () => go({ view: "incident", incident: v.scenario_id, step: S.step, evidence: [], coa: null })));
    main.appendChild(ev);
  }
  const next = el("section", "vx-next-action");
  const nextText = el("div");
  nextText.appendChild(el("strong", null, destination.label));
  if (destination.step === "ask") nextText.appendChild(el("p", "vx-small", `Estimated effort · ${work?.check?.effort_minutes ?? v.steps.ask.check.effort_minutes} minutes`));
  const labels = { ask: "Evidence checks", act: "Response plan", policy: "Review policy", scope: "Review scope", handoff: "Specialist handoff" };
  if (destination.step === "handoff") nextText.appendChild(el("p", "vx-small", `Missing evidence · ${assessment.gaps.join(" ") || v.verdicts.path.reason}`));
  if (destination.step === "policy") nextText.appendChild(el("p", "vx-small", v.verdicts.policy.not_verified.map(x => x.policy_id).join(" · ")));
  next.append(nextText, btn(labels[destination.step] + " →", "vx-btn vx-btn-primary", proceed));
  main.appendChild(next);
  const nav = el("nav", "vx-workspace-nav"); nav.setAttribute("aria-label", "Incident views");
  VIEWS.forEach(([step, label]) => {
    const b = btn(label, "vx-btn", () => navigate(step));
    b.dataset.step = step;
    if (step === S.step) b.setAttribute("aria-current", "page");
    nav.appendChild(b);
  });
  main.appendChild(nav);
  const content = el("section", "vx-workspace-content");
  content.id = "vx-step-content";
  if (S.step === "ask" && v.steps.ask.empty) intro(content, "No further evidence check is suggested", "There is no recommended check to replay in the current assessment. Review the path decision and the separate policy findings before deciding what to do next.");
  else if (EXPLANATIONS[S.step]) intro(content, ...EXPLANATIONS[S.step]);
  const draw = S.step === "overview" ? (box, data) => (work ? overview.render(box, data, work, S.workspace, go, assessment, proceed) : box.appendChild(el("p", "vx-muted", "The workspace record for this incident is unavailable."))) : { sense: drawSense, collapse: drawCollapse, connect: (box, data) => investigation.render(box, data, destination, proceed), weigh: drawWeigh, ask: drawAsk, act: act.render, prove: drawProve }[S.step];
  if (S.step === "overview" && !PUBLIC && !replay) stopstory.render(content, v.scenario_id);
  try { draw(content, v, assessment, proceed); } catch (e) { content.appendChild(errorBox(e)); }
  main.appendChild(content);
  if (S.focus) {
    const target = S.focus;
    S.focus = null;
    requestAnimationFrame(() => { if (content.isConnected) focusTarget(target); });
  }
  const guards = (work?.guard_results || []).filter((r) => r.step === S.step);
  if (guards.length) main.appendChild(guardPanel(guards, go, "Saved checks on the original incident input. Selecting evidence does not run these checks again."));
  if (S.step === "prove" && work?.proofs?.length) main.appendChild(proofPanel(work.proofs, go, "Proven rules behind this decision", "Machine-checked proofs, in Lean, of the rules this incident's decision and guards rely on. They prove the rules, not this incident's evidence."));
  if (S.step !== "overview") main.appendChild(disclosure(replay ? "Original scenario guide · background only" : "Explain this view · terminology and technical context", (body) => drawText(body, v)));
}
function focusTarget(id) {
  const node = document.getElementById(id);
  if (!node) return;
  node.tabIndex = -1;
  node.focus({ preventScroll: true });
  node.scrollIntoView({ block: "center" });
}
function caseHeader(v, work, copy) {
  const box = el("div", "vx-case-header");
  const row = el("div", "vx-row");
  const st = work.state;
  row.append(pill(work.severity), el("span", `vx-state-chip vx-state-${st.contained ? "ok" : "open"}`, st.headline),
    el("span", "vx-small", `Owner: ${work.owner}`));
  if (work.priority) row.appendChild(hint(`Priority ${work.priority.rank} of ${S.workspace.cases.length}`, `${work.priority.reasons.join(" · ")}. ${work.priority.ahead_because || ""} ${work.priority.rule}`));
  box.appendChild(row);
  const facts = el("dl", "vx-facts vx-facts-inline vx-case-facts");
  fact(facts, "Potential impact", copy.impact);
  fact(facts, "Scenario start", work.clocks.scenario_start || "Not recorded");
  const dues = work.clocks.deadlines.filter((d) => d.due_at).sort((a, b) => a.due_at.localeCompare(b.due_at));
  const dueCell = el("span");
  if (work.benign) dueCell.textContent = "Benign interpretation pending independent review";
  else if (dues.length) dueCell.textContent = `${dues[0].due_words} · ${dues[0].authority} · owner ${dues[0].owner} · ${work.clocks.elapsed_words}`;
  else {
    dueCell.append(`${work.clocks.deadlines.length ? "Reporting trigger and due time unconfirmed. Refer to compliance" : "No deadline configured for this scenario"}. `);
    if (work.clocks.deadlines.length && !PUBLIC && v.evidence_ids.length) dueCell.appendChild(el("span", "vx-muted", "Return to original evidence to manage the saved case."));
    else if (work.clocks.deadlines.length && PUBLIC) dueCell.appendChild(el("span", "vx-muted", OFF.declare));
    else if (work.clocks.deadlines.length) {
      const gen = S.gen;
      const b = btn("Declare incident now", "vx-btn", async () => {
        b.disabled = true;
        try {
          const r = await request("/api/vietcex/workspace", { body: { entity: "case", id: work.id, declare: true } });
          if (!isCurrent(gen)) return;
          announce(`Declared at ${r.event?.at || r.declared_at}. Scenario clocks now count from this time.`);
          const updated = await request("/api/vietcex/workspace");
          if (!isCurrent(gen)) return;
          S.workspace = updated;
          render(document.getElementById("vx-main"));
        } catch (e) { dueCell.appendChild(errorBox(e)); b.disabled = false; }
      });
      dueCell.appendChild(b);
    }
  }
  fact(facts, "Scenario deadline", dueCell);
  box.appendChild(facts);
  box.appendChild(disclosure("Containment state, in five separate parts", (d) => { d.appendChild(stateRows(st)); d.appendChild(el("p", "vx-small vx-muted", st.note)); }));
  return box;
}
function drawText(box, v) {
  const copy = copyFor(v, S.step);
  const ctx = ctxFor(v);
  box.appendChild(el("p", "vx-question", info(S.step).question));
  box.appendChild(el("h2", "vx-claim", fill(copy.claim, ctx)));
  [["What the brain did", copy.did], ["Why it matters to you", copy.matters], ["How to read the number", copy.read]].forEach(([h, body]) => {
    if (!body) return;
    box.appendChild(el("h3", "vx-h3", h));
    box.appendChild(el("p", "vx-body-text", fill(body, ctx)));
  });
  const quick = el("div", "vx-row");
  ["Hot wallet", "MCP", "PAM / JIT", "Fail-open"].forEach((t) => quick.appendChild(hint(t)));
  box.appendChild(quick);
  const technical = el("dl", "vx-facts");
  fact(technical, "Original scenario title", nice(v.scenario.title));
  fact(technical, "Scenario narrative", v.scenario.narrative);
  fact(technical, "Engine output digest", v.provenance.output_sha256);
  box.appendChild(technical);
  const terms = ((S.story || {}).step_terms || {})[S.step] || [];
  if (terms.length) {
    const dl = el("dl", "vx-terms");
    terms.forEach((term) => {
      const def = ((S.story || {}).glossary || {})[term];
      if (!def) return;
      dl.appendChild(el("dt", null, term));
      dl.appendChild(el("dd", null, def));
    });
    box.appendChild(el("h3", "vx-h3", "Terms on this step"));
    box.appendChild(dl);
  }
  const pillars = (((S.story || {}).paper || {}).pillars || []).filter((pl) => pl.steps.includes(S.step));
  if (pillars.length) {
    box.appendChild(el("h3", "vx-h3", "The research behind this step"));
    pillars.forEach((pl) => box.appendChild(el("p", "vx-small", `${pl.name} (paper section ${pl.section}). ${pl.plain}`)));
    if (!PUBLIC) box.appendChild(btn("Open the research paper page", "vx-btn", () => go({ view: "paper" })));
  }
}
function missing(box, part) {
  box.appendChild(el("p", "vx-muted", `${part}: not reported by the engine.`));
}
function drawSense(box, v) {
  const s = v.steps.sense;
  box.appendChild(el("h2", "vx-h3", "Sensors on this incident"));
  if (s.missing) return missing(box, "Sensors");
  const tbl = el("table", "vx-table");
  const hr = el("tr");
  ["Sensor", "State", "What it means"].forEach((h) => hr.appendChild(el("th", null, h)));
  const thead = el("thead");
  thead.appendChild(hr);
  tbl.appendChild(thead);
  const tb = el("tbody");
  s.sensors.forEach((x) => {
    const tr = el("tr", x.blind ? "is-blind" : null);
    tr.appendChild(el("td", null, x.label));
    const st = el("td");
    st.appendChild(el("span", x.blind ? "vx-verdict vx-v-warn" : "vx-verdict vx-v-ok", x.blind ? "blind" : "sees"));
    st.appendChild(el("span", "vx-small", ` ${x.words}`));
    tr.appendChild(st);
    const meaning = el("td", "vx-small");
    const words = { COVERED_REPORTED: "This source supplied activity records for this scenario.", COVERED_SILENT: "The source covers this area but reported no activity.", MISSING: "Expected records have not been supplied.", UNCOVERED: "No evidence source covers this part of the scenario.", STALE: "The available records are too old to establish the current state.", CONTRADICTORY: "The available records disagree, so this part remains uncertain." };
    meaning.appendChild(el("p", null, words[x.status] || "The engine has not explained this source state."));
    if (x.gap_reason) meaning.appendChild(hint("Source detail", x.gap_reason.replace(/_/g, " ")));
    tr.appendChild(meaning);
    tb.appendChild(tr);
  });
  tbl.appendChild(tb);
  box.appendChild(tbl);
  box.appendChild(el("p", "vx-small vx-muted", `${s.reporting} reporting · ${s.blind} blind · ${s.total} in all (observed).`));
}
function drawCollapse(box, v) {
  const c = v.steps.collapse;
  box.appendChild(el("h2", "vx-h3", "Alerts grouped by origin"));
  if (c.missing) return missing(box, "Alert grouping");
  const row = el("div", "vx-bignums");
  [[c.raw, "raw alerts"], [c.origins, "distinct origins"], [`${c.max_drift_ms} ms`, "largest clock drift"]].forEach(([n, l]) => {
    const d = el("div", "vx-bignum");
    d.appendChild(el("div", "vx-num vx-num-xl", n));
    d.appendChild(el("div", "vx-small vx-muted", l));
    row.appendChild(d);
  });
  box.appendChild(row);
  box.appendChild(el("p", "vx-small", `${c.admitted} of ${c.raw} alerts were admitted after the clock check (limit 500 ms: ${c.drift_ok ? "within" : "exceeded"}). Nothing was dropped; each original alert stays readable.`));
  box.appendChild(kindTag("computed"));
}
function drawWeigh(box, v, assessment, proceed) {
  const w = { ...v.steps.weigh, policy: v.verdicts.policy, agree: v.verdicts.agree };
  const p = v.verdicts.path;
  const head = el("div", "vx-decision");
  head.appendChild(decision(p));
  head.appendChild(el("span", "vx-decision-words", assessment.selected.words));
  box.appendChild(head);
  const plain = {
    HOLD: "A route may still reach a critical asset, but the evidence is incomplete. Check the missing records before clearing the alert. This finding does not establish that money or data was lost.",
    SHIP: "The graph has no complete route in this replay. Separate evidence and policy exceptions remain subject to review.",
    RESTRICT: "The engine reports a proven route to a protected asset. Review the proposed containment actions and their business impact. A proven route does not by itself establish the amount of any loss.",
  };
  box.appendChild(el("p", "vx-explanation", plain[p.decision] || p.words));
  box.appendChild(disclosure("Why the engine reached this decision", (d) => d.appendChild(el("p", "vx-small", p.reason || "Reason: not reported by the engine."))));
  const { next, work } = assessment;
  if (["act", "ask"].includes(next.step)) {
    box.appendChild(btn(next.label + " →", "vx-btn vx-btn-primary", proceed));
  } else if (next.step === "handoff") {
    const handoff = el("section", "vx-card");
    handoff.id = "vx-handoff";
    handoff.append(el("h3", "vx-h3", "Specialist handoff required"),
      el("p", null, `The path remains unresolved and no further check is available. ${assessment.gaps.join(" ") || p.reason || ""}`),
      el("p", null, `Owner · ${work?.owner || "Unassigned"} · Specialist · ${work?.specialist || "SOC lead"}`),
      el("p", null, `Include ${v.scenario_id}, the missing records, evidence IDs and assessment digest. Agree on a due time and obtain independent confirmation before clearance.`),
      el("p", "vx-mono", `Evidence · ${v.evidence_ids.join(", ") || "original"} · ${assessment.selected.digest}`),
      el("p", "vx-small vx-muted", PUBLIC ? "Read-only example. No handoff was sent." : "No handoff has been sent by this view."));
    box.appendChild(handoff);
  }
  const scope = el("section", "vx-card");
  scope.id = "vx-scope";
  scope.append(el("h3", "vx-h3", "Assessed scope and limits"), el("p", null, p.scope),
    el("p", "vx-small", "The result covers the selected evidence only. It grants no authority to release funds or resume a service."));
  if (next.step === "scope") box.appendChild(scope);
  const pol = el("div", "vx-policy");
  pol.id = "vx-policy";
  for (const issue of assessment.issues) pol.appendChild(el("p","vx-review-advice", issue));
  pol.appendChild(el("strong", null, policySummary(assessment.policy)));
  pol.appendChild(el("h3", "vx-h3", "Standing policies · a separate check"));
  pol.appendChild(el("div", null, `${w.policy.decision || "not reported"}: ${w.policy.words}.`));
  pol.appendChild(el("p", "vx-small vx-muted", w.policy.scope));
  if (!w.agree) pol.appendChild(el("p", "vx-small", `The two checks disagree (${p.decision} for the attack path, ${w.policy.decision} for the policies). Neither overrides the other; no combined verdict is made.`));
  if (w.policy.not_verified.length) {
    const ul = el("ul", "vx-list vx-small");
    w.policy.not_verified.forEach((x) => {
      const finding = S.workspace.findings.find(f => f.case_id === v.scenario_id && f.source?.policy_id === x.policy_id);
      const row = el("li", null, `${x.policy_id} · ${x.status} · ${x.title} · Owner · ${finding?.owner || "Unassigned"}`);
      if (x.reason) row.appendChild(el("p", "vx-small", x.reason));
      if (finding) row.appendChild(btn("Inspect finding", "vx-btn", () => {
        S.finding = finding.id;
        go({ view: "findings", filter: v.scenario_id });
      }));
      ul.appendChild(row);
    });
    pol.appendChild(ul);
  }
  box.appendChild(pol);
  box.appendChild(hint("Model estimate"));
  const det = el("div", "vx-estimate");
  det.appendChild(el("h3", "vx-h3", "Modeled route estimate (not calibrated)"));
  const W = 600;
  const x = (f) => 10 + (W - 20) * Math.max(0, Math.min(1, f || 0));
  const s = svg("svg", { viewBox: `0 0 ${W} 54`, class: "vx-bar", role: "img", "aria-label": `Estimate ${pct(p.p_path)}, range ${pct(p.p_lo)} to ${pct(p.p_hi)}, unseen floor ${pct(p.residual_unseen)}` });
  s.appendChild(svg("rect", { x: 10, y: 18, width: W - 20, height: 14, class: "vx-bar-track" }));
  s.appendChild(svg("rect", { x: x(p.p_lo), y: 18, width: Math.max(2, x(p.p_hi) - x(p.p_lo)), height: 14, class: "vx-bar-range" }));
  s.appendChild(svg("line", { x1: x(p.residual_unseen), y1: 12, x2: x(p.residual_unseen), y2: 38, class: "vx-bar-floor" }));
  s.appendChild(svg("rect", { x: x(p.p_path) - 2, y: 10, width: 4, height: 30, class: "vx-bar-mark" }));
  s.appendChild(svg("text", { x: 10, y: 52, class: "vx-bar-label" }, "0%"));
  s.appendChild(svg("text", { x: W - 40, y: 52, class: "vx-bar-label" }, "100%"));
  det.appendChild(s);
  const line = el("p", "vx-small");
  line.appendChild(kindTag("modeled"));
  line.appendChild(el("span", null, ` ${pct(p.p_path)}, range ${pct(p.p_lo)} to ${pct(p.p_hi)}, unseen floor ${pct(p.residual_unseen)}. ${p.scope}`));
  det.appendChild(line);
  const ml = el("p", "vx-small vx-muted");
  ml.appendChild(kindTag("computed"));
  ml.appendChild(el("span", null, ` Anomaly detector score ${w.ml.score == null ? "not reported" : w.ml.score}; its own label ${w.ml.own_verdict || "not reported"}. ${w.ml.note}`));
  det.appendChild(ml);
  det.appendChild(disclosure("What the number means and what it rests on", (d) => d.appendChild(estimateBox(v.estimate)), true));
  box.appendChild(det);
}
function drawAsk(box, v) {
  const a = v.steps.ask;
  box.appendChild(el("h2", "vx-h3", a.empty ? "Current evidence state" : "Recommended evidence check"));
  if (a.applied.length) {
    const ap = el("div", "vx-banner");
    a.applied.forEach((e) => ap.appendChild(el("div", null, `Replayed synthetic result (${e.direction}): ${e.label} · ${e.file_name}`)));
    box.appendChild(ap);
  }
  if (a.empty) {
    box.appendChild(el("p", null, a.note));
    return;
  }
  const c = a.check;
  box.appendChild(el("p", "vx-ask-title", CHECK_COPY[c.check_id] || c.title));
  box.appendChild(disclosure("Exact evidence request", (body) => { body.append(el("p", null, c.title), el("code", "vx-mono", c.check_id)); }));
  box.appendChild(el("p", "vx-small", `${c.rationale || ""} Estimated effort: ${c.effort_minutes} minutes.`));
  const terms = el("div", "vx-row");
  terms.append(hint("Evidence replay"), hint("Why this check?", `The engine ranks the expected reduction in uncertainty per minute of work. This check scores ${c.evoi_per_minute}; it is a ranking aid, not a security severity or a financial amount.`));
  box.appendChild(terms);
  box.appendChild(el("h3", "vx-h3", "Reference controls · replay one prepared outcome"));
  const two = el("div", "vx-two");
  [["If confirmed", c.if_confirmed, "confirm"], ["If refuted", c.if_refuted, "refute"]].forEach(([h, o, kind]) => {
    const card = el("div", "vx-card");
    card.appendChild(el("h3", "vx-h3", h === "If confirmed" ? "If the suspected connection is confirmed" : "If the suspected connection is ruled out"));
    const d = el("div");
    d.appendChild(decision(o));
    d.appendChild(el("span", "vx-small", ` · modeled path estimate ${pct(o.p)}`));
    card.appendChild(d);
    card.appendChild(el("p", "vx-small", o.label || ""));
    if (o.excerpt) card.appendChild(el("p", "vx-small vx-muted", `“${o.excerpt}”`));
    const b = btn(`Replay synthetic ${kind === "confirm" ? "confirmed" : "refuted"} result`, "vx-btn", async (ev) => {
      ev.currentTarget.disabled = true;
      announce(PUBLIC ? "Loading the saved synthetic result…" : `Replaying the synthetic ${kind === "confirm" ? "confirmed" : "refuted"} result through the engine…`);
      go({ view: "incident", incident: v.scenario_id, step: "weigh", evidence: [...new Set(S.evidence.concat([o.evidence_id]))], coa: null });
    });
    b.disabled = !o.evidence_id;
    card.appendChild(b);
    two.appendChild(card);
  });
  box.appendChild(two);
  box.appendChild(el("p", "vx-small vx-muted", a.replay_note));
}
async function drawProve(box, v, assessment) {
  const pr = v.steps.prove;
  const gen = S.gen;
  const { work, selected, saved } = assessment;
  box.appendChild(el("p", "vx-small", `Selected assessment · ${selected.decision}. Proposal, approvals, execution and verification belong to the saved workflow.`));
  box.appendChild(disclosure("Compare assessment records", d => {
    d.append(el("p", "vx-mono", `Selected · ${selected.decision} · ${selected.recordedAt || "no receipt time"} · ${selected.digest}`),
      el("p", "vx-mono", `Saved · ${saved.decision} · ${saved.assessedAt || "time unavailable"} · ${saved.digest || "unavailable"}`));
  }));
  box.appendChild(el("h2", "vx-h3", "Approval, execution and verification are separate records"));
  if (work) box.appendChild(stateRows(work.state));
  const ap = el("div", "vx-card");
  ap.appendChild(el("h3", "vx-h3", "1 · Approval records"));
  const apBody = el("div", "vx-small", "Reading the approval records…");
  ap.appendChild(apBody);
  box.appendChild(ap);
  const ex = el("div", "vx-card");
  ex.appendChild(el("h3", "vx-h3", "2 · Execution"));
  ex.appendChild(el("p", "vx-small", "Switched off in this read-only release. In production an approved response runs through the exchange's own change system, and its result (succeeded, partly succeeded, failed or rolled back) would be recorded here."));
  box.appendChild(ex);
  const ver = el("div", "vx-card");
  ver.appendChild(el("h3", "vx-h3", "3 · Verification"));
  ver.appendChild(el("p", "vx-small", "Not run. Nothing has been executed, so there is nothing to verify. Containment counts only after a response has run and an independent check has passed."));
  ver.appendChild(disclosure("The scenario's prepared verification record (synthetic, for comparison only)", (d) => {
    d.appendChild(el("p", "vx-small", "The scenario carries a prepared record of a fix passing health probes and an attack replay. It has its own fixed time, is not produced by any approval here and does not verify this incident."));
    const verBody = el("div", "vx-small");
    const showVer = btn("Show the prepared record", "vx-btn", async () => {
      showVer.disabled = true;
      try {
        const c = await getCase(v.scenario_id, { stage: "contained" });
        if (gen !== S.gen) return;
        clear(verBody);
        const vv = c.steps.prove.verification;
        const line = el("div");
        line.append(kindTag("recorded"), ` ${vv.verified ? "Passed in the prepared synthetic replay" : "Not passed"} · claim time ${vv.claim_time || "not reported"} (fixed, not now)`);
        verBody.appendChild(line);
        verBody.appendChild(el("div", "vx-muted", vv.origin_words));
        (vv.reasons || []).forEach((r) => verBody.appendChild(el("div", null, `· ${r}`)));
        const covers = c.steps.act.recorded_containment_covers || [];
        verBody.appendChild(el("div", null, `It assumes the scenario's prepared containment: ${covers.map((id) => ACTION_COPY[id] || id).join("; ") || "not reported"}.`));
        announce("The scenario's prepared verification record is shown, with its fixed claim time.");
      } catch (e) {
        if (gen === S.gen) verBody.appendChild(errorBox(e));
      }
    });
    d.append(showVer, verBody);
  }));
  box.appendChild(ver);
  const led = el("div", "vx-card");
  led.appendChild(el("h3", "vx-h3", "4 · Record integrity"));
  const ledBody = el("div", "vx-small", "Reading the ledgers…");
  led.appendChild(ledBody);
  led.appendChild(el("p", "vx-small vx-muted", "An intact chain means the recorded entries were not edited out of order."));
  led.appendChild(el("p", "vx-small vx-muted", pr.receipt.note));
  box.appendChild(led);
  const more = el("div", "vx-card vx-small");
  more.appendChild(el("h3", "vx-h3", "Proofs and deadlines"));
  more.appendChild(el("div", null, `${pr.lean.theorems} machine-checked proofs (Lean 4), ${pr.lean.sorry} skipped${pr.lean.compiler_verified ? "" : " · compiler check not reported"}. ${pr.lean.scope}`));
  more.appendChild(el("p", "vx-small", "Scenario deadlines are planning examples. Confirm the applicable policy, trigger and approved reporting basis with the compliance owner."));
  if (work && work.clocks.deadlines.length) {
    const ul = el("ul", "vx-list");
    work.clocks.deadlines.forEach((d) => ul.appendChild(el("li", null, `${d.id} · ${d.authority}: ${d.trigger} · Confirm applicability and trigger with counsel · owner ${d.owner} · source: ${d.source}`)));
    more.appendChild(ul);
    more.appendChild(el("p", "vx-muted", work.clocks.note));
  } else if (pr.deadlines.length) {
    const ul = el("ul", "vx-list");
    pr.deadlines.forEach((d) => ul.appendChild(el("li", null, `${d.id} · ${d.authority}: ${d.deadline_label} · owner ${d.owner}`)));
    more.appendChild(ul);
  } else {
    more.appendChild(el("div", "vx-muted", "This scenario starts no regulator deadline."));
  }
  box.appendChild(more);
  try {
    const [apr, ledger] = await Promise.all([
      request(`/api/vietcex/approvals?incident=${encodeURIComponent(v.scenario_id)}`),
      request("/api/ledger"),
    ]);
    if (gen !== S.gen) return;
    clear(apBody);
    const rows = apr.approvals || [];
    if (!rows.length) apBody.appendChild(el("div", null, "No approval requested for this incident."));
    rows.forEach((r) => {
      const d = el("div", "vx-run");
      d.appendChild(el("div", "vx-small", `Saved approval history · evidence · ${r.binding.evidence_ids.join(", ") || "original"}`));
      d.appendChild(el("div", null, `${r.id} · ${ACTION_COPY[r.action_id] || r.action_id} · ${r.status_words}`));
      d.appendChild(el("div", "vx-muted", `Signed: ${r.roles.filter((x) => x.signed).map((x) => `${x.label} (${x.by})`).join(", ") || "nobody yet"}${r.missing_roles.length ? ` · missing: ${r.missing_roles.join(", ")}` : ""}`));
      d.appendChild(el("div", "vx-mono vx-muted", `action ${r.binding.action_digest.slice(0, 16)}… · evidence ${r.binding.evidence_digest.slice(0, 16)}… · policy ${r.policy_version}`));
      apBody.appendChild(d);
    });
    if (rows.length) apBody.appendChild(el("p", "vx-muted", "Signatures are from simulated identities. An approval records who agreed to exactly this response; it is not a deployment."));
    clear(ledBody);
    const l1 = el("div");
    l1.append(el("span", ledger.verified ? "vx-verdict vx-v-ok" : "vx-verdict vx-v-danger", ledger.verified ? "intact" : "broken"), ` Engine ledger: ${ledger.count} entries; ${ledger.verified ? "the hash chain checks out" : ledger.reason}.`);
    const ch = apr.chain || {};
    const l2 = el("div");
    l2.append(el("span", ch.ok ? "vx-verdict vx-v-ok" : "vx-verdict vx-v-danger", ch.ok ? "intact" : "broken"), ` Approval records: ${ch.events} events; ${ch.reason}.`);
    ledBody.append(l1, l2);
  } catch (e) {
    if (gen !== S.gen) return;
    clear(apBody).appendChild(errorBox(e));
    clear(ledBody);
  }
}
export { clear };
