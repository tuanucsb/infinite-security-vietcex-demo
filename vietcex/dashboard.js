import { S } from "./state.js";
import { el, btn, pageHead } from "./util.js";
import { hint } from "./product.js";
import { PUBLIC, release } from "./mode.js";
import { bySeverity, byPriority, pill, panel, table, lifecycle, laneChip, stackBar, legend, countRows, activity, outcomeChip, OUTCOME, twinEvidenceParts } from "./ui.js";
function startHere(go, openCase) {
  const box = panel("Start here", "A public demonstration on a fictional exchange, VietCEX. All data is synthetic, and nothing here can be changed.");
  const row = el("div", "vx-row");
  row.append(
    btn("What Infinite Security does", "vx-btn", () => go({ view: "manual", filter: "how" })),
    btn("Walk through one incident", "vx-btn vx-btn-primary", () => openCase("SOC-VN-01")),
    btn("Evidence and limits", "vx-btn", () => go({ view: "manual", filter: "about" })),
  );
  box.appendChild(row);
  box.appendChild(el("h3", "vx-h3", "Guided demos"));
  const ul = el("ul", "vx-plain-list");
  [
    ["An unsigned deployment opens a route to the hot wallet", () => openCase("SOC-VN-01")],
    ["Customer identity data leaving the Vietnam zone", () => openCase("SOC-VN-02")],
    ["A busy but harmless day: 47 alerts, nothing to contain", () => openCase("SOC-VN-06")],
    ["The digital twin: where each reference attack enters and what it targets", () => go({ view: "twins" })],
    ["The guards and their self-tests", () => go({ view: "controls" })],
  ].forEach(([words, open]) => { const li = el("li"); li.appendChild(btn(words, "vx-btn vx-btn-quiet", open)); ul.appendChild(li); });
  box.appendChild(ul);
  const facts = el("p", "vx-small vx-muted", "Release details are loading…");
  box.appendChild(facts);
  release().then((r) => {
    facts.textContent = r ? `Release ${r.version} · data as of ${r.data_as_of} · pilot contact: ${r.contact || "not listed yet"}` : "Release details are not available.";
  });
  return box;
}
export function render(main, m, go, reload) {
  const openCase = (id, step = "overview") => go({ view: "incident", incident: id, step, evidence: [], coa: null });
  const k = m.metrics;
  const head = pageHead("VietCEX · Security operations", "CISO dashboard",
    "Infinite Security helps digital-asset security teams choose, approve, and verify containment across cloud infrastructure and custody systems.");
  head.appendChild(el("p", "vx-small vx-muted", "What is under attack, what is still exposed, and who is doing what about it."));
  main.appendChild(head);
  if (PUBLIC) main.appendChild(startHere(go, openCase));
  const bar = el("div", "vx-command-line");
  bar.append(
    el("span", "vx-small vx-muted", `Assessed ${m.assessed_at.replace("T", " ").replace("+00:00", " UTC")} · ${m.environment}`),
    hint("How are these counted?", m.counting_note),
    btn("Refresh", "vx-btn", reload),
  );
  main.appendChild(bar);
  main.appendChild(el("p", "vx-small vx-muted", m.trend.words));
  const kpis = el("div", "vx-metrics");
  const metric = (label, value, note, onClick, tone) => {
    const b = btn("", `vx-metric${tone ? ` vx-metric-${tone}` : ""}`, onClick);
    b.append(el("span", "vx-metric-label", label), el("strong", "vx-metric-value", String(value)), el("span", "vx-small vx-muted", note), el("span", "vx-metric-link", "Open the list →"));
    return b;
  };
  kpis.append(
    metric("Decisions waiting on you", k.decisions_waiting, `${k.pending_approvals} approval(s) to sign · ${k.unassigned_incidents} incident(s) to assign`, () => go({ view: "response" }), k.decisions_waiting ? "warn" : null),
    metric("Active incidents without verified containment", `${k.without_verified_containment} of ${k.active_incidents}`, `${k.critical_incidents} critical · ${k.approved_not_executed} approved but not executed`, () => go({ view: "incidents", filter: "active" }), k.without_verified_containment ? "danger" : null),
    metric("Open vulnerabilities", k.open_findings, `${k.critical_findings} critical · ${k.control_findings} from incidents · ${k.twin_findings} from the digital twin`, () => go({ view: "findings" }), k.critical_findings ? "warn" : null),
    metric("Digital twin: reference scenarios evaluated", k.simulations, `${k.twin_simulation_predicts_stopped} modeled scenarios + engine checks · ${k.twin_guard_refused_input + k.twin_guard_limited_input} synthetic guard checks · ${k.twin_new_guard_refused_input} need guards not yet integrated${k.twin_not_tested ? ` · ${k.twin_not_tested} with no check (coverage gaps)` : ""} · ${k.twin_deployed_tests} validated on deployed controls`, () => go({ view: "twins" })),
  );
  main.appendChild(kpis);
  const active = byPriority(m.cases.filter((c) => !c.benign));
  const inc = panel("Active incidents, in priority order",
    "The order is a fixed rule you can inspect (focus the priority number). Containment is shown in its own words: proposed, approved, executed and verified are different states.");
  inc.appendChild(table(
    ["Priority", "Incident", "Containment", "Response team", "Next action", ""],
    active.map((c) => {
      const t = el("div");
      const top = el("div", "vx-row");
      top.append(pill(c.severity), btn(c.title, "vx-btn vx-btn-quiet", () => openCase(c.id)));
      t.append(top, el("div", "vx-small vx-muted", `${c.id} · ${c.type}`));
      return [hint(String(c.priority.rank), `${c.priority.reasons.join(" · ")}. ${c.priority.ahead_because || ""}`), t,
        el("span", "vx-small", c.state.headline), laneChip("team", c.lanes.team), el("span", "vx-small", c.next_action.text),
        btn("Open", "vx-btn", () => openCase(c.id, c.next_action.step))];
    }),
  ));
  const benign = m.cases.filter((c) => c.benign);
  if (benign.length) {
    const p = el("p", "vx-small vx-muted");
    p.append(`Also closed today as benign: `);
    benign.forEach((c) => p.appendChild(btn(`${c.id} · ${c.title}`, "vx-btn vx-btn-quiet", () => openCase(c.id))));
    inc.appendChild(p);
  }
  main.appendChild(inc);
  const trio = el("div", "vx-dashboard-trio");
  const vul = panel("Open vulnerabilities by severity", "Stacked by where the weakness was found.");
  ["Critical", "High", "Medium"].forEach((sev) => {
    const rows = m.findings.filter((f) => f.severity === sev);
    if (!rows.length && sev === "Medium") return;
    const parts = [
      { label: "incidents", value: rows.filter((f) => f.source_kind === "control").length, cls: "accent" },
      { label: "digital twin", value: rows.filter((f) => f.source_kind === "twin").length, cls: "signal" },
    ];
    const row = el("div", "vx-distribution-row");
    row.append(btn(sev, "vx-btn vx-btn-quiet", () => go({ view: "findings", filter: sev.toLowerCase() })), el("strong", null, String(rows.length)), stackBar(parts, `${sev} vulnerabilities`));
    vul.appendChild(row);
  });
  vul.appendChild(legend([{ label: "From incidents", value: k.control_findings, cls: "accent" }, { label: "From the digital twin", value: k.twin_findings, cls: "signal" }]));
  vul.appendChild(el("p", "vx-small vx-muted", `${k.coverage_gaps} further control(s) lack evidence; they are coverage gaps, not confirmed vulnerabilities.`));
  trio.appendChild(vul);
  const types = {};
  active.forEach((c) => { types[c.type] = (types[c.type] || 0) + 1; });
  trio.appendChild(countRows("Active incidents by type", types, () => go({ view: "incidents", filter: "active" })));
  const twin = panel("Digital twin: what the evidence is", `${k.simulations} reference scenarios, written from documented exchange attacks and evaluated on VietCEX's twin${k.twin_not_tested ? `; ${k.twin_not_tested} have no check yet and are recorded as coverage gaps` : ""}. They are authored test cases, not a prevention rate.`);
  const parts = twinEvidenceParts(k);
  twin.append(stackBar(parts, "Kind of evidence behind each twin result"), legend(parts));
  twin.appendChild(el("p", "vx-small vx-muted", `Outcome in simulation: ${k.twin_stopped} stopped · ${k.twin_loss_capped} loss capped · ${k.twin_not_covered} not covered. ${k.twin_new_guard_refused_input} of the stops need guards that are not yet integrated, and ${k.twin_deployed_tests} were validated on deployed controls; those gaps stay open as vulnerabilities.`));
  const gaps = m.simulations.filter((s) => s.outcome === "not_covered");
  if (gaps.length) {
    twin.appendChild(el("h3", "vx-h3", "Not covered today"));
    const ul = el("ul", "vx-plain-list");
    gaps.forEach((s) => { const li = el("li"); li.appendChild(btn(`${s.twin_id} · ${s.name}`, "vx-btn vx-btn-quiet", () => go({ view: "twins", hack: s.twin_id }))); ul.appendChild(li); });
    twin.appendChild(ul);
  }
  trio.appendChild(twin);
  main.appendChild(trio);
  const cr = m.crypto_readiness;
  if (cr && cr.counts.open_actions) {
    const c = cr.counts;
    const p = panel("Cryptographic readiness · capability preview", `${c.practical_now} risk today in signing hardware · ${c.long_exposure} wallets keep a public key on the blockchain · ${c.open_actions} next actions open · ${c.advisories} advisories reviewed ${cr.reviewed}. Synthetic inventory; no combined score.`);
    p.appendChild(btn("Open cryptographic readiness", "vx-btn", () => go({ view: "controls", filter: "crypto" })));
    main.appendChild(p);
  }
  const top = panel("Most urgent vulnerabilities", "Critical first. A fix is closed only by the verification named on each finding.");
  top.appendChild(table(["Severity", "Vulnerability", "Found by", "Linked incidents", "Owner"],
    bySeverity(m.findings).slice(0, 6).map((f) => [
      pill(f.severity),
      btn(f.title, "vx-btn vx-btn-quiet", () => { S.finding = f.id; go({ view: "findings", filter: "" }); }),
      f.source_kind === "twin" ? `Digital twin · ${f.simulations.length} simulation(s)` : `Assessment of ${f.case_id}`,
      f.related_incidents.join(", ") || "—",
      f.owner,
    ])));
  top.appendChild(btn(`All ${k.open_findings} vulnerabilities →`, "vx-btn", () => go({ view: "findings" })));
  main.appendChild(top);
  const recent = panel("Recent team activity");
  activity(recent, m.activity, 6);
  main.appendChild(recent);
}
export { OUTCOME, outcomeChip };
