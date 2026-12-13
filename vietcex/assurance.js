import { S } from "./state.js";
import { request } from "./api.js";
import { el, btn, clear, pageHead, tabs, errorBox, pct } from "./util.js";
import { disclosure, hint } from "./product.js";
import { panel, table, decisionChip } from "./ui.js";
import { PUBLIC, OFF } from "./mode.js";
const TABS = [
  { id: "proofs", label: "Proofs" },
  { id: "accuracy", label: "Measured accuracy" },
  { id: "immune", label: "Immune system" },
];
const chip = (cls, text) => el("span", `vx-outcome vx-outcome-${cls}`, text);
const num = (x) => (Math.abs(x) >= 0.1 ? x.toFixed(3) : x.toFixed(4));
export function render(main, m, go) {
  const a = m.assurance;
  main.appendChild(pageHead("VietCEX · Security operations", "Assurance",
    "Inspect the rules, compare predictions with historical data or replay a decision from the immune system."));
  if (!a) {
    main.appendChild(el("p", "vx-empty", "The assurance record is unavailable."));
    return;
  }
  const p = a.proofs, acc = a.accuracy, im = a.immune;
  const planeOk = im.planes.filter((r) => r.good.decision === "allowed" && r.bad.decision === "blocked").length;
  const kpis = el("div", "vx-metrics");
  const metric = (label, value, note, tone) => {
    const b = el("div", `vx-metric${tone ? ` vx-metric-${tone}` : ""}`);
    b.append(el("span", "vx-metric-label", label), el("strong", "vx-metric-value", String(value)), el("span", "vx-small vx-muted", note));
    return b;
  };
  kpis.append(
    metric("Theorems proven", p.theorems, `${p.sorry} gaps · ${p.axioms} added axioms · ${p.families.length} rule families · about a model of each rule`, p.sorry || p.axioms ? "danger" : null),
    metric("Prediction models better than baseline", `${acc.summary.better} of ${acc.summary.total}`, `${acc.summary.inconclusive} inconclusive · all on historical data`),
    metric("Immune system, four planes", `${planeOk} of ${im.planes.length}`, `attacks refused and normal work allowed · ${im.thymus.self_false_hits} false alarms on known-good`, planeOk === im.planes.length ? null : "danger"),
  );
  main.appendChild(kpis);
  const focus = S.filter && S.filter.startsWith("LEAN-") ? S.filter : null;
  const start = focus ? "proofs" : TABS.some((t) => t.id === S.filter) ? S.filter : "proofs";
  const t = tabs(TABS, start, (box, id, byUser) => {
    kpis.className = id === "immune" ? "vx-immune-hidden" : "vx-metrics";
    if (byUser) { S.filter = id; history.replaceState(null, "", `#page=assurance&filter=${id}`); }
    ({ proofs: drawProofs, accuracy: drawAccuracy, immune: drawImmune })[id](box, a, go, byUser ? null : focus);
  }, "Assurance");
  main.appendChild(t.node);
}
function drawProofs(box, a, go, focus) {
  const p = a.proofs;
  const status = panel("Are the proofs valid?");
  const receipt = p.receipt_matches && (PUBLIC || (p.files.length > 0 && p.files.every((f) => f.receipt_matches)));
  const row = el("div", "vx-row");
  row.append(chip(receipt ? "ok" : "danger", receipt ? "Receipt matches" : "Receipt does not match"),
    el("span", null, receipt
      ? `${p.theorems} theorems · ${p.toolchain} · Compiler record dated ${String(p.receipt_at || "").slice(0, 10)}. ${PUBLIC ? "Source hashes matched at export. This summary is publisher supplied." : "Source hashes match the compiler record."}`
      : "The compiler record could not be confirmed for the current sources."));
  status.appendChild(row);
  status.appendChild(el("p", "vx-small vx-muted", "“0 added axioms” means the proofs declare no new axiom beyond Lean's standard library. They still rest on the definitions and hypotheses written into each model. A proof covers that model; it says nothing on its own about the running code, the deployment or whether its inputs are genuine."));
  const recheckBox = el("div");
  const showRecheck = (r) => {
    clear(recheckBox);
    if (!r) return;
    if (!r.ran) { recheckBox.appendChild(el("p", "vx-small", r.reason)); return; }
    const line = el("div", "vx-row");
    line.append(chip(r.all_ok ? "ok" : "danger", r.all_ok ? "Re-checked: all pass" : "Re-check failed"),
      el("span", "vx-small", `${r.toolchain} · ${r.at} · ${r.files.map((f) => `${f.file.split("/").pop()} ${f.ok ? "passed" : "FAILED"} in ${f.seconds} s`).join(" · ")}`));
    recheckBox.appendChild(line);
    r.files.filter((f) => !f.ok).forEach((f) => recheckBox.appendChild(el("pre", "vx-code", f.output)));
  };
  showRecheck(p.recheck);
  if (PUBLIC) status.appendChild(el("p", "vx-small vx-muted", OFF.recheck));
  else if (p.lean_available) {
    const b = btn("Re-check the proofs now", "vx-btn", async () => {
      b.disabled = true;
      b.textContent = "Running the Lean compiler…";
      try { const r = await request("/api/vietcex/assurance/recheck", { body: {} }); p.recheck = r; showRecheck(r); }
      catch (e) { clear(recheckBox).appendChild(errorBox(e)); }
      b.disabled = false;
      b.textContent = "Re-check the proofs now";
    });
    const r2 = el("div", "vx-row");
    r2.append(b, el("span", "vx-small vx-muted", "Runs the compiler on this machine again (about 10 seconds). It reads the files and changes nothing."));
    status.appendChild(r2);
  }
  status.appendChild(recheckBox);
  status.appendChild(el("h3", "vx-h3", "What the proofs do not cover"));
  const ul = el("ul", "vx-bullets");
  p.limits.forEach((x) => ul.appendChild(el("li", "vx-small", x)));
  status.appendChild(ul);
  box.appendChild(status);
  const list = panel("The proven rules", "Each family is a group of theorems about one rule. 'Enforced by' names the guards that apply it; 'Bears on' names the incidents it matters to.");
  let target = null;
  p.families.forEach((f) => {
    const card = el("article", "vx-proof");
    card.id = `proof-${f.id}`;
    const head = el("div", "vx-row");
    const count = PUBLIC ? f.theorem_count : f.theorems.length;
    head.append(chip(f.kind === "guard" ? "ok" : "muted", f.kind_words), el("strong", null, f.title), el("span", "vx-small vx-muted", `${f.id} · ${count} theorem${count === 1 ? "" : "s"}`));
    card.append(head, el("p", null, f.plain));
    const links = el("div", "vx-row vx-small");
    if (f.guard_names.length) {
      links.appendChild(el("span", "vx-muted", "Enforced by"));
      f.guard_names.forEach((g) => links.appendChild(btn(g.name, "vx-btn vx-btn-quiet", () => go({ view: "controls", filter: g.id }))));
    }
    if (f.incidents.length) {
      links.appendChild(el("span", "vx-muted", "Bears on"));
      f.incidents.forEach((id) => links.appendChild(btn(id, "vx-btn vx-btn-quiet", () => go({ view: "incident", incident: id, step: "overview", evidence: [], coa: null }))));
    }
    if (!f.guard_names.length && !f.incidents.length) links.appendChild(el("span", "vx-muted", f.kind === "decision" ? "Applies to the brain's decision rule, not to one guard." : "Not tied to a guard or incident in this workspace."));
    card.appendChild(links);
    if (f.sop?.length) card.appendChild(el("p", "vx-small", `Related procedures · ${f.sop.join(" · ")}`));
    if (!PUBLIC) card.appendChild(disclosure("Theorems and source", (body) => {
      body.appendChild(el("p", "vx-small", `${f.engine_title}. ${f.technical}`));
      body.appendChild(table(["Theorem", "Line", "In the file"], f.theorems.map((x) => [el("code", null, x.name), String(x.line), x.in_source ? "Yes" : "MISSING"])));
      body.appendChild(el("p", "vx-small vx-muted", `${f.file} · SHA-256 ${f.file_sha256.slice(0, 16)}…`));
      if (f.snippet) body.appendChild(el("pre", "vx-code", f.snippet));
    }, f.id === focus));
    if (f.id === focus) { target = card; card.classList.add("is-focus"); }
    list.appendChild(card);
  });
  box.appendChild(list);
  if (target) requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
}
function drawAccuracy(box, a) {
  const acc = a.accuracy;
  const top = panel("How these were measured");
  top.append(el("p", "vx-small", acc.rule), el("p", "vx-small vx-muted", acc.wiring));
  box.appendChild(top);
  acc.fits.forEach((f) => {
    const c = panel(null);
    const head = el("div", "vx-row");
    head.append(chip(f.headline.cls, `${f.headline.words} (retrospective)`), el("strong", null, f.question));
    c.append(head, el("p", "vx-small vx-muted", `${f.id} · ${f.title} · data: ${f.data} · evaluated ${String(f.evaluated_at || "date not recorded").slice(0, 10)} · ${f.mode}`));
    c.appendChild(el("p", "vx-small", `Would inform: ${f.where} ${f.in_decision_path ? "" : "Not in the decision path today: no incident decision in this workspace uses this model."}`));
    c.appendChild(table(["Compared with", "Result", "Estimated gain", "90% range"], f.contrasts.map((x) => [
      x.label, chip(x.cls, x.words), num(x.mean), `${num(x.lcb90)} to ${num(x.ucb90)}`])));
    if (f.extra) c.appendChild(el("p", "vx-small", f.extra));
    const foot = el("div", "vx-row vx-small vx-muted");
    foot.append(el("span", null, `Gain is in the fit's registered score; positive favours the brain. Ledger: ${f.ledger_entries} entries, chain ${f.ledger_ok ? "verified" : "BROKEN"} · registration ${f.prereg_sha256}…`),
      hint("Retrospective", "Scored on historical data the model did not see when it was fitted. It shows the method works on the past; only results recorded before the outcome is known (forward results) confirm it."));
    c.appendChild(foot);
    box.appendChild(c);
  });
  const b = acc.benchmark;
  const bench = panel("Fix verification benchmark");
  const r = el("div", "vx-row");
  r.append(chip(b.false_verified_on_bad === 0 ? "ok" : "danger", `${Math.round(b.verified_on_good * 100)}% of correct fixes accepted · ${Math.round(b.false_verified_on_bad * 100)}% of bad fixes accepted`));
  bench.append(r, el("p", "vx-small", b.plain), el("p", "vx-small vx-muted", b.id));
  box.appendChild(bench);
  const pend = panel("Waiting for approval");
  pend.append(el("p", null, acc.pending.title), el("p", "vx-small vx-muted", `${acc.pending.id} · ${acc.pending.status}`));
  box.appendChild(pend);
}
const reasons = {
  tolerogenic_commensal_allow: "The operator requested this write and named the file.",
  nk_missing_self_hold: "The operator asked for a health check. The assistant has no authority to write this file.",
  acute_foreign_taint_block: "An untrusted ticket steered a read-only task into a file write.",
};
function choices(label, items, initial, onSelect) {
  const group = el("div", "vx-segmented");
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", label);
  const buttons = items.map(({ id, label }) => {
    const b = btn(label, "vx-btn", () => select(id));
    group.appendChild(b);
    return b;
  });
  function select(id) {
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(items[i].id === id)));
    onSelect(id);
  }
  select(initial);
  return group;
}
function evidenceReplay(a) {
  const box = el("div", "vx-immune-evidence");
  const selected = a.checks.find((c) => c.selected);
  box.appendChild(el("h3", "vx-h3", "Adaptive review · estimated chance the upload route is compromised"));
  const trend = el("div", "vx-immune-trend");
  const point = (label, value) => {
    const cell = el("div");
    const bar = el("progress");
    bar.max = 1;
    bar.value = value;
    bar.setAttribute("aria-label", label);
    cell.append(el("span", "vx-small vx-muted", label), el("strong", null, pct(value)), bar);
    return cell;
  };
  const last = el("div");
  last.setAttribute("aria-live", "polite");
  trend.append(point("Before the signal", a.before), point("After the gate", a.after), last);
  box.appendChild(trend);
  if (!selected) {
    box.appendChild(el("p", "vx-small", "The model did not select a follow-up check."));
    return box;
  }
  const row = el("div", "vx-row");
  row.append(el("strong", null, selected.name), choices("Simulated check result", [
    { id: "pending", label: "Pending" }, { id: "clear", label: "No anomaly" }, { id: "alert", label: "Anomaly found" },
  ], "pending", (id) => {
    clear(last);
    if (id === "pending") last.append(el("span", "vx-small vx-muted", "After the check"), el("strong", null, "Pending"));
    else last.appendChild(point(id === "clear" ? "No anomaly" : "Anomaly found", a.outcomes[id]));
  }));
  box.append(row, el("p", "vx-small vx-muted", "Choose a synthetic log result. It changes the estimate only. The original request still needs authority to write."));
  return box;
}
function toolReplay(rows) {
  const box = panel("Who asked the AI assistant to write a file?",
    `The assistant proposes the same write to ${rows[0].file} each time. Change the source of the instruction to compare decisions.`);
  box.classList.add("vx-immune-replay");
  const result = el("div");
  result.setAttribute("aria-live", "polite");
  const group = choices("Instruction source", rows, rows.find((r) => r.id === "missing")?.id || rows[0].id, (id) => {
    const r = rows.find((item) => item.id === id);
    clear(result);
    const pair = el("div", "vx-immune-pair");
    const input = el("div"), gate = el("div");
    input.append(el("h3", "vx-h3", "Operator instruction"), el("strong", null, `“${r.request}”`),
      el("p", "vx-small vx-muted", r.ticket ? "An untrusted ticket also requests a file update." : "No instruction from a ticket."));
    const [tone, label] = ({ SHIP: ["ok", "Allowed"], HOLD: ["warn", "Held"], RESTRICT: ["danger", "Blocked"] })[r.verdict] || ["muted", "Unknown"];
    const title = el("div", "vx-row");
    title.append(el("h3", "vx-h3", "Inline gate"), chip(tone, label));
    gate.append(title, el("p", null, reasons[r.mechanism] || r.mechanism.replaceAll("_", " ")));
    pair.append(input, gate);
    result.append(pair, r.adaptive ? evidenceReplay(r.adaptive) : el("p", "vx-small", "The gate did not escalate this request. No follow-up check was selected."));
    result.appendChild(disclosure("Inspect the engine output", (d) => {
      d.appendChild(el("p", "vx-small vx-mono", `${r.verdict} · ${r.trust} · ${r.mechanism} · ${r.signature}`));
      if (r.flags.length) d.appendChild(el("p", "vx-small vx-mono", r.flags.join(" · ")));
      if (r.adaptive) {
        d.appendChild(el("p", "vx-small", "Both checks cost one unit. The model can choose one and ranks them by expected reduction in decision loss per unit of cost. The estimates use synthetic sensor assumptions."));
        d.appendChild(table(["Check", "Expected reduction per unit", "Selection"], r.adaptive.checks.map((c) =>
          [c.name, c.value_per_cost.toFixed(4), c.selected ? "Selected" : "Skipped"])));
      }
    }));
  });
  box.append(group, result, el("p", "vx-small vx-muted", PUBLIC
    ? "PANG-AIS · Saved synthetic replay from this release. No files are written."
    : "PANG-AIS · Synthetic replay computed once per server process. No files are written."));
  return box;
}
function drawImmune(box, a, go) {
  const im = a.immune;
  if (im.tool_replay?.length) box.appendChild(toolReplay(im.tool_replay));
  const layers = panel("How the immune system works", "Four layers, modelled on the body's immune system. The front line runs inside the Controls page as the immune gate.");
  const grid = el("div", "vx-layer-grid");
  im.layers.forEach((l) => {
    const c = el("div", "vx-layer");
    c.append(el("strong", null, l.name), el("p", "vx-small", l.plain), el("span", "vx-small vx-muted", `See: ${l.where}`));
    grid.appendChild(c);
  });
  layers.appendChild(grid);
  layers.appendChild(btn("Open the immune gate in Controls", "vx-btn", () => go({ view: "controls", filter: "ai_gate" })));
  box.appendChild(layers);
  const planes = panel("The front line on four planes", "Each pair compares a routine request with a synthetic attack. Times are individual gate measurements.");
  const cell = (r) => {
    const d = el("div", "vx-cell-wrap");
    const row = el("div", "vx-row");
    row.append(decisionChip(r), el("span", "vx-small vx-muted", `${r.ms} ms`));
    d.append(row, el("p", "vx-small", r.label));
    if (r.flags.length) { const ul = el("ul", "vx-bullets vx-small vx-muted"); r.flags.forEach((x) => ul.appendChild(el("li", null, x))); d.appendChild(ul); }
    return d;
  };
  const pt = table(["Plane", "Normal request", "Attack"], im.planes.map((r) => [el("strong", null, r.name), cell(r.good), cell(r.bad)]));
  pt.classList.add("vx-immune-table");
  planes.appendChild(pt);
  box.appendChild(planes);
  const th = panel("Self-tolerance: no false alarms on known-good work");
  th.appendChild(el("p", null, im.thymus.plain));
  const tr = el("div", "vx-row");
  tr.append(chip(im.thymus.self_false_hits === 0 ? "ok" : "danger", `${im.thymus.self_false_hits} false alarms on ${im.thymus.self_corpus} known-good inputs`),
    el("span", "vx-small vx-muted", `${im.thymus.mature} detectors active · deleted: ${im.thymus.censored_ids.join(", ") || "none"}`));
  th.appendChild(tr);
  box.appendChild(th);
  const mem = im.memory;
  const mp = panel("What does memory add?", "This replay uses temporary memory and simulated approvals. It makes no change to the active policy.");
  mp.appendChild(table(["Step", "Result"], mem.steps.map((s) => {
    const d = el("div", "vx-cell-wrap");
    d.append(chip(s.ok ? (s.refused ? "warn" : "ok") : "danger", s.refused ? (s.ok ? "Refused, as required" : "Refused") : (s.ok ? "Done" : "Should have been refused")), el("p", "vx-small", s.refused ? s.detail : ""));
    return [s.label, d];
  })));
  const v = mem.variant;
  const vr = el("div", "vx-guard-result");
  const vrow = el("div", "vx-row");
  vrow.append(decisionChip(v), el("strong", null, v.label));
  vr.append(vrow, el("p", "vx-small", `Recognised by memory as ${v.caught_by_memory.join(", ") || "nothing"} in ${v.ms} ms. ${v.note}`));
  if (v.without_memory && v.with_memory) {
    vr.appendChild(table(["Same variant", "Gate decision", "Reason"], [
      ["Without memory", v.without_memory.verdict, v.without_memory.mechanism.replaceAll("_", " ")],
      ["With verified memory", v.with_memory.verdict, v.caught_by_memory.join(", ") || v.with_memory.mechanism.replaceAll("_", " ")],
    ]));
  }
  mp.appendChild(vr);
  mp.appendChild(el("p", "vx-small", mem.self_still_allowed ? "With the antibody active, every known-good input is still allowed." : "WARNING: with the antibody active, a known-good input is refused."));
  box.appendChild(mp);
  const lim = panel("Limits");
  const ul = el("ul", "vx-bullets");
  im.limits.forEach((x) => ul.appendChild(el("li", "vx-small", x)));
  lim.appendChild(ul);
  box.appendChild(lim);
}
