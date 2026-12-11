import { el, btn, svg } from "./util.js";
import { hint } from "./product.js";
export const STATUS = {
  new: "New", investigating: "Investigating", awaiting_evidence: "Awaiting evidence",
  response_planning: "Planning response", benign: "Closed · benign",
  open: "Open", in_progress: "In progress", ready_for_validation: "Ready for validation",
};
export const OUTCOME = {
  stopped: { label: "Stopped in the twin", cls: "ok", plain: "In the twin, Infinite Security refuses the attack at the step the attacker needs. This is a simulation result, not a test of a deployed control." },
  loss_capped: { label: "Loss capped in the twin", cls: "warn", plain: "In the twin, the attack still partly succeeds; a standing limit caps how much is reachable. The cap is a policy limit, not a proven maximum loss." },
  not_covered: { label: "Not covered", cls: "danger", plain: "Infinite Security does not model or stop this attack today. A specialist control is needed." },
};
const RANK = { Critical: 0, High: 1, Medium: 2, Low: 3, Informational: 4 };
export const byPriority = (rows) => rows.slice().sort((a, b) => (a.priority?.rank ?? 99) - (b.priority?.rank ?? 99));
export const bySeverity = (rows) => rows.slice().sort((a, b) => (RANK[a.severity] ?? 5) - (RANK[b.severity] ?? 5) || String(a.id).localeCompare(String(b.id)));
export const pill = (severity) => el("span", `vx-severity vx-severity-${String(severity).toLowerCase()}`, severity);
export const badge = (status) => el("span", "vx-status", STATUS[status] || status);
export const outcomeChip = (o) => el("span", `vx-outcome vx-outcome-${OUTCOME[o]?.cls || "muted"}`, OUTCOME[o]?.label || o);
export function panel(title, lede) {
  const box = el("section", "vx-work-panel");
  if (title) box.appendChild(el("h2", "vx-h2", title));
  if (lede) box.appendChild(el("p", "vx-small vx-muted", lede));
  return box;
}
export function table(headers, rows, opts = {}) {
  const wrap = el("div", "vx-data-table");
  const t = el("table", "vx-table");
  const head = el("thead");
  const hr = el("tr");
  headers.forEach((h) => { const th = el("th", null, h); th.scope = "col"; hr.appendChild(th); });
  head.appendChild(hr);
  t.appendChild(head);
  const body = el("tbody");
  rows.forEach((cells) => {
    const tr = el("tr");
    cells.forEach((c) => {
      const td = el("td");
      if (c instanceof Node) td.appendChild(c); else td.textContent = c ?? "—";
      tr.appendChild(td);
    });
    body.appendChild(tr);
  });
  t.appendChild(body);
  wrap.appendChild(t);
  return wrap;
}
export function selectField(label, options, value) {
  const l = el("label", "vx-field");
  l.appendChild(el("span", null, label));
  const sel = el("select", "vx-select");
  options.forEach(([val, text]) => { const o = el("option", null, text); o.value = val; o.selected = val === value; sel.appendChild(o); });
  l.appendChild(sel);
  return { node: l, input: sel };
}
export function textField(label, placeholder) {
  const l = el("label", "vx-field");
  l.appendChild(el("span", null, label));
  const input = el("input", "vx-input");
  input.type = "search";
  input.placeholder = placeholder;
  l.appendChild(input);
  return { node: l, input };
}
export const empty = (box, text) => box.appendChild(el("p", "vx-empty", text));
export function activity(box, rows, limit = 8) {
  if (!rows.length) { empty(box, "No team updates yet. Assign an incident or add a work note to start the activity trail."); return; }
  rows.slice(0, limit).forEach((r) => {
    const d = el("div", "vx-activity-row");
    d.append(el("strong", null, r.record_id), el("span", "vx-small vx-muted", `${r.at.replace("T", " ").replace("+00:00", " UTC")} · ${r.actor}`));
    Object.entries(r.changes || {}).forEach(([k, v]) => d.appendChild(el("p", "vx-small", `${k === "owner" ? "Owner" : "Stage"}: ${STATUS[v.from] || v.from} → ${STATUS[v.to] || v.to}`)));
    if (r.note) d.appendChild(el("p", "vx-small", r.note));
    box.appendChild(d);
  });
}
export function lifecycle(steps, compact = false) {
  const ol = el("ol", compact ? "vx-lifecycle vx-lifecycle-compact" : "vx-lifecycle");
  ol.setAttribute("aria-label", `Progress: ${steps.filter((s) => s.done).map((s) => s.label).join(", ") || "none"} done`);
  steps.forEach((s) => {
    const li = el("li", s.done ? "is-done" : "");
    li.appendChild(el("span", "vx-lifecycle-dot"));
    li.appendChild(el("span", "vx-lifecycle-label", s.label));
    ol.appendChild(li);
  });
  return ol;
}
const LANE_NAMES = { ai: "AI analysis", platform: "Infinite Security", team: "Response team" };
export function laneChip(kind, lane) {
  const wrap = el("span", `vx-lane-chip vx-lane-${kind}`);
  wrap.appendChild(hint(lane.state, `${LANE_NAMES[kind]}: ${lane.body} (Source: ${lane.source}.)`));
  return wrap;
}
export function lanes(caseRecord) {
  const box = el("div", "vx-work-lanes");
  ["ai", "platform", "team"].forEach((k) => {
    const lane = caseRecord.lanes[k];
    const d = el("div", `vx-work-lane vx-lane-${k}`);
    d.append(el("p", "vx-eyebrow", LANE_NAMES[k]), el("h3", "vx-detail-title", lane.state), el("p", "vx-small", lane.body), el("p", "vx-small vx-muted", `Source: ${lane.source}`));
    box.appendChild(d);
  });
  return box;
}
export function twinEvidenceParts(k) {
  return [
    { label: "Modeled scenario + engine checks", value: k.twin_simulation_predicts_stopped, cls: "accent" },
    { label: "Synthetic guard check", value: k.twin_guard_refused_input + k.twin_guard_limited_input, cls: "signal" },
    { label: "Guard awaiting integration", value: k.twin_new_guard_refused_input, cls: "warn" },
    { label: "No executable check", value: k.twin_not_tested || 0, cls: "warn" },
    { label: "Validated on deployed controls", value: k.twin_deployed_tests, cls: "ok" },
  ];
}
export function stackBar(parts, label) {
  const total = parts.reduce((n, p) => n + p.value, 0) || 1;
  const s = svg("svg", { viewBox: "0 0 100 10", class: "vx-stack-bar", role: "img", "aria-label": `${label}: ${parts.map((p) => `${p.label} ${p.value}`).join(", ")}`, preserveAspectRatio: "none" });
  let x = 0;
  parts.forEach((p) => {
    const w = (p.value / total) * 100;
    if (w > 0) s.appendChild(svg("rect", { x, y: 0, width: w, height: 10, class: `vx-fill-${p.cls}` }));
    x += w;
  });
  return s;
}
export function legend(parts) {
  const d = el("div", "vx-legend");
  parts.forEach((p) => { const i = el("span", "vx-legend-item"); i.append(el("span", `vx-swatch vx-fill-bg-${p.cls}`), el("span", null, `${p.label} ${p.value}`)); d.appendChild(i); });
  return d;
}
export function countRows(title, counts, onPick) {
  const box = panel(title);
  const max = Math.max(1, ...Object.values(counts));
  Object.entries(counts).forEach(([label, n]) => {
    const row = el("div", "vx-distribution-row");
    row.append(onPick ? btn(label, "vx-btn vx-btn-quiet", () => onPick(label)) : el("span", null, label), el("strong", null, String(n)));
    const chart = svg("svg", { viewBox: "0 0 100 6", class: "vx-count-bar", "aria-hidden": "true", preserveAspectRatio: "none" });
    chart.appendChild(svg("rect", { x: 0, y: 0, width: 100, height: 6, class: "vx-count-track" }));
    chart.appendChild(svg("rect", { x: 0, y: 0, width: (n / max) * 100, height: 6, class: "vx-count-fill" }));
    row.appendChild(chart);
    box.appendChild(row);
  });
  return box;
}
export function markdown(src) {
  const root = el("div", "vx-md");
  const inline = (text, node) => {
    const re = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
    let last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) node.appendChild(document.createTextNode(text.slice(last, m.index)));
      const t = m[0];
      if (t.startsWith("**")) node.appendChild(el("strong", null, t.slice(2, -2)));
      else if (t.startsWith("`")) node.appendChild(el("code", null, t.slice(1, -1)));
      else {
        const mm = /\[([^\]]+)\]\(([^)]+)\)/.exec(t);
        if (/^https?:\/\//.test(mm[2])) { const a = el("a", null, mm[1]); a.href = mm[2]; a.target = "_blank"; a.rel = "noopener noreferrer"; node.appendChild(a); }
        else node.appendChild(document.createTextNode(mm[1]));
      }
      last = m.index + t.length;
    }
    if (last < text.length) node.appendChild(document.createTextNode(text.slice(last)));
    return node;
  };
  const lines = src.split("\n");
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const h = /^(#{1,4})\s+(.*)$/.exec(line);
    if (h) { root.appendChild(inline(h[2], el(`h${Math.min(4, h[1].length + 1)}`, "vx-md-h"))); i++; continue; }
    if (line.startsWith("|")) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith("|")) { rows.push(lines[i]); i++; }
      const cells = (r) => r.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const t = el("table", "vx-table");
      const thead = el("thead"); const tr = el("tr");
      cells(rows[0]).forEach((c) => tr.appendChild(inline(c, el("th"))));
      thead.appendChild(tr); t.appendChild(thead);
      const tb = el("tbody");
      rows.slice(2).forEach((r) => { const row = el("tr"); cells(r).forEach((c) => row.appendChild(inline(c, el("td")))); tb.appendChild(row); });
      t.appendChild(tb);
      const wrap = el("div", "vx-data-table"); wrap.appendChild(t); root.appendChild(wrap);
      continue;
    }
    if (/^\s*([-*]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const list = el(ordered ? "ol" : "ul");
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        let text = lines[i].replace(/^\s*([-*]|\d+\.)\s+/, "");
        i++;
        while (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !/^\s*([-*]|\d+\.)\s+/.test(lines[i])) { text += " " + lines[i].trim(); i++; }
        list.appendChild(inline(text, el("li")));
      }
      root.appendChild(list);
      continue;
    }
    let para = line;
    i++;
    while (i < lines.length && lines[i].trim() && !/^(#|\||\s*([-*]|\d+\.)\s)/.test(lines[i])) { para += " " + lines[i].trim(); i++; }
    root.appendChild(inline(para, el("p")));
  }
  return root;
}
export const STEP_LABEL = { overview: "Overview", connect: "Investigation", sense: "Signals", collapse: "Alert groups", weigh: "Risk assessment", ask: "Evidence checks", act: "Response plan", prove: "Verification & audit" };
export const SCREEN_STATUS = { in_incident: "Already in the incident pages", built_in: "Built into the product", reference: "Manual only" };
export function openScreen(go, screen, incident, step) {
  go({ view: "screens", screen, screenIncident: incident || "SOC-VN-01", screenStep: step && step !== "overview" ? step : null });
}
const DECISION_CLS = { blocked: "ok", held: "warn", flagged: "warn", allowed: "muted" };
export const decisionChip = (r) => el("span", `vx-outcome vx-outcome-${DECISION_CLS[r.decision] || "muted"}`, r.decision_words);
export function guardResult(r, opts = {}) {
  const box = el("div", "vx-guard-result");
  const top = el("div", "vx-row");
  top.appendChild(decisionChip(r));
  if (opts.title) top.appendChild(el("strong", null, opts.title));
  if (opts.action) top.appendChild(opts.action);
  box.append(top, el("p", null, r.headline));
  if (r.reasons.length) {
    const ul = el("ul", "vx-guard-reasons");
    r.reasons.forEach((x) => {
      const li = el("li");
      li.append(el("span", null, x.plain), el("code", "vx-small vx-muted", ` ${x.code}`));
      ul.appendChild(li);
    });
    box.appendChild(ul);
  }
  if (r.checks.length) {
    const ul = el("ul", "vx-guard-checks");
    r.checks.forEach((c) => {
      const li = el("li", c.passed ? "is-pass" : "is-fail");
      li.append(el("span", "vx-guard-mark", c.passed ? "Passed" : "Failed"), el("span", null, c.label));
      ul.appendChild(li);
    });
    box.appendChild(ul);
  }
  if (r.note) box.appendChild(el("p", "vx-small", r.note));
  const meta = [...r.facts.map(([k, v]) => `${k}: ${v}`), `Engine decision: ${r.engine_decision}`];
  box.appendChild(el("p", "vx-small vx-muted vx-guard-meta", meta.join(" · ")));
  if (r.source) box.appendChild(el("p", "vx-small vx-muted", r.source));
  return box;
}
export function guardPanel(results, go, lede) {
  const p = panel("Guard decisions on this incident", lede || "What each guard decided when it was run on this incident's own input. A guard is a fixed rule: it refuses the step or lets it pass, and it does not weigh evidence.");
  results.forEach((r) => p.appendChild(guardResult(r, {
    title: r.guard,
    action: btn("About this guard", "vx-btn vx-btn-quiet", () => go({ view: "controls", filter: r.guard_id })),
  })));
  return p;
}
export function proofPanel(proofs, go, title, lede) {
  const p = panel(title || "Proven rules behind this", lede || "Rules with a machine-checked mathematical proof. A proof covers a model of the rule written in Lean, not the code that runs it; the code is tested against the same cases.");
  if (!proofs?.length) {
    p.appendChild(el("p", "vx-small", "No Lean proof covers this. It is checked by its self-test only."));
    return p;
  }
  const t = table(["Proof", "What it proves about the model", ""], proofs.map((f) => {
    const name = el("div", "vx-cell-wrap");
    name.append(el("strong", null, f.title), el("p", "vx-small vx-muted", `${f.id} · ${f.kind_words} · ${f.theorems} theorem${f.theorems === 1 ? "" : "s"}`));
    return [name, f.plain, btn("See the proof", "vx-btn vx-btn-quiet", () => go({ view: "assurance", filter: f.id }))];
  }));
  t.classList.add("vx-comp-table");
  p.appendChild(t);
  return p;
}
export function stateRows(st) {
  const dl = el("dl", "vx-facts vx-state-rows");
  const row = (label, part) => {
    if (!part) return;
    const d = el("div", "vx-fact");
    d.append(el("dt", null, label), el("dd", null, part.words));
    dl.appendChild(d);
  };
  row("Assessment", st.assessment);
  row("Proposal", st.proposal);
  row("Approval", st.approval);
  row("Execution", st.execution);
  row("Verification", st.verification);
  return dl;
}
export function estimateBox(est) {
  const dl = el("dl", "vx-facts");
  [["The event", est.event], ["Time horizon", est.horizon], ["Model and version", est.model], ["The range", est.range],
    ["Evidence used", est.evidence], ["Calibration", est.calibration], ["How the decision is made", est.decision_rule]].forEach(([k, v]) => {
    const d = el("div", "vx-fact");
    d.append(el("dt", null, k), el("dd", null, v));
    dl.appendChild(d);
  });
  const a = el("div", "vx-fact");
  const ul = el("ul", "vx-list");
  est.assumptions.forEach((x) => ul.appendChild(el("li", null, x)));
  a.append(el("dt", null, "Assumptions"), el("dd", null));
  a.lastChild.appendChild(ul);
  dl.appendChild(a);
  return dl;
}
