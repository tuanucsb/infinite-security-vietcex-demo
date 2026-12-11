import { S } from "./state.js";
import { el, btn, pageHead } from "./util.js";
import { hint, disclosure } from "./product.js";
import { PUBLIC, release } from "./mode.js";
import { bySeverity, byPriority, pill, panel, table, lifecycle, laneChip, stackBar, legend, countRows, activity, outcomeChip, OUTCOME, twinEvidenceParts } from "./ui.js";
function startHere(m, go, openCase) {
  const title = (id) => (m.cases.find((c) => c.id === id) || {}).title || id;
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
    [`${title("SOC-VN-01")}: an AI tool's access opens a route to the hot wallet`, () => openCase("SOC-VN-01")],
    [`${title("SOC-VN-02")}: customer identity data leaving the Vietnam zone`, () => openCase("SOC-VN-02")],
    [`${title("SOC-VN-06")}: a busy but harmless day, nothing to contain`, () => openCase("SOC-VN-06")],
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
const GUIDE_KEY = "vx-ciso-guide";
function cisoGuide(m, go, openCase) {
  const k = m.metrics;
  const first = byPriority(m.cases.filter((c) => !c.benign))[0];
  let open = true;
  try { open = localStorage.getItem(GUIDE_KEY) !== "closed"; } catch (_) {  }
  const box = el("section", "vx-work-panel vx-ciso-guide");
  const d = el("details", "vx-guide");
  d.open = open;
  d.appendChild(el("summary", "vx-h2", "How to use this workspace"));
  d.addEventListener("toggle", () => { try { localStorage.setItem(GUIDE_KEY, d.open ? "open" : "closed"); } catch (_) {  } });
  const body = el("div", "vx-guide-body");
  body.appendChild(el("p", "vx-small vx-muted", "This workspace is where you decide: which incident comes first, which response to approve, who owns each weakness, and where the exchange is still exposed. The pages below do the gathering; each one ends in a decision that is yours."));
  body.appendChild(el("h3", "vx-h3", "Your first ten minutes"));
  const steps = el("ol", "vx-steps");
  const step = (title, words, label, open) => {
    const li = el("li");
    li.append(el("strong", null, title), el("p", "vx-small", words));
    if (label) li.appendChild(btn(label, "vx-btn vx-btn-quiet", open));
    steps.appendChild(li);
  };
  step("Clear the decisions waiting on you",
    `${k.decisions_waiting} now: ${k.pending_approvals} response(s) to sign and ${k.unassigned_incidents} incident(s) with no accountable team. Assign each incident an owner, then sign or return each proposed response.${PUBLIC ? " Signing and assigning are switched off in this public demo; the pages show where they would be." : ""}`,
    "Open the Response center →", () => go({ view: "response" }));
  if (first) step("Open the top incident and follow its seven steps",
    `Incidents are ordered by a fixed rule you can inspect. Start with "${first.title}". Its steps run Sense (what was seen, and where you are blind), Collapse, Connect (how it could reach funds or data), Weigh, Ask (which missing fact would change the response), Act (the exact change you would approve) and Prove (how you know it worked).`,
    `Open ${first.id} →`, () => openCase(first.id));
  step("Give every critical weakness an owner",
    `${k.open_findings} open vulnerabilities, ${k.critical_findings} critical. Some come from incidents, some from the digital twin. A weakness closes only when the verification named on it passes, not when a fix is announced.`,
    "Open Vulnerabilities →", () => go({ view: "findings" }));
  step("See where the exchange is still exposed",
    `The digital twin replays ${k.simulations} documented exchange attacks against a model of VietCEX. It shows which ones a control stops in the model, which need a guard that is built but not yet connected (${k.twin_new_guard_refused_input}), and which nothing covers (${k.twin_not_covered}). These are simulations, not tests of your deployed systems.`,
    "Open the Digital twin →", () => go({ view: "twins" }));
  step("Check what the guards and the engine can be trusted for",
    "Controls lists each guard, what it checks and its self-tests. Assurance lists the proofs and fitted models behind the engine, and says plainly where there is none.",
    "Open Controls →", () => go({ view: "controls" }));
  body.appendChild(steps);
  body.appendChild(el("h3", "vx-h3", "What each workspace is for"));
  const row = (name, use, decide, view) => {
    const b = btn(`Open ${name}`, "vx-btn vx-btn-quiet", () => go({ view }));
    return [el("strong", null, name), use, decide, b];
  };
  body.appendChild(table(["Workspace", "Use it to", "What you decide there", ""], [
    row("Incidents", "Follow each active incident from the first signal to verified containment, with the evidence for every claim.", "Which incident comes first; what evidence you still need.", "incidents"),
    row("Vulnerabilities", "Track open weaknesses found in incidents and in the digital twin, with the fix and the test that closes each.", "Who owns each fix and what counts as done.", "findings"),
    row("Digital twin", "See how documented exchange attacks would travel through VietCEX: way in, the control that meets them, the asset they aim at.", "Which coverage gaps to fund next.", "twins"),
    row("Controls", "See each guard, what it checks, where it acts in an incident and its self-tests.", "Which guards to connect to production feeds.", "controls"),
    row("Assurance", "See the proofs and fitted models behind the engine, and their limits.", "How much weight to put on each engine number.", "assurance"),
    row("Response center", "See every proposed, approved, executed and verified response in one place.", "Sign, return or hold each response.", "response"),
    row("Product manual", "Look up a term, how the product works, and the evidence and limits of this demo.", "Nothing: it is the reference.", "manual"),
  ]));
  body.appendChild(el("h3", "vx-h3", "How to read the numbers"));
  const read = el("ul", "vx-list vx-small");
  [
    "Every number on this page opens the list behind it.",
    "Containment has four separate states: proposed, approved, executed and verified. Only verified means the change was made and checked. An approval never runs a change by itself.",
    "Priority orders incidents by an inspectable rule; severity grades how urgently a weakness should be fixed. They answer different questions.",
    "Each claim says where it comes from: observed in incident evidence, computed by the engine, modeled in the digital twin, or recorded by a person.",
    "\"Needs an owner\" means no accountable team yet. Nothing waits on the engine; it waits on a person.",
    "The data is synthetic. Nothing on these pages was measured at a real exchange.",
  ].forEach((t) => read.appendChild(el("li", null, t)));
  body.appendChild(read);
  d.appendChild(body);
  box.appendChild(d);
  return box;
}
export function render(main, m, go, reload) {
  const openCase = (id, step = "overview") => go({ view: "incident", incident: id, step, evidence: [], coa: null });
  const k = m.metrics;
  const head = pageHead("VietCEX · Security operations", "CISO dashboard",
    "Infinite Security helps digital-asset security teams choose, approve, and verify containment across cloud infrastructure and custody systems.");
  head.appendChild(el("p", "vx-small vx-muted", "What is under attack, what is still exposed, and who is doing what about it."));
  main.appendChild(head);
  if (PUBLIC) main.appendChild(startHere(m, go, openCase));
  main.appendChild(cisoGuide(m, go, openCase));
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
