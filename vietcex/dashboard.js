import { S } from "./state.js";
import { el, btn, pageHead } from "./util.js";
import { hint, fact } from "./product.js";
import { PUBLIC, release } from "./mode.js";
import { softwareSummary } from "./softwareincidents.js";
import { bySeverity, byPriority, pill, panel, table, stackBar, legend, countRows, activity, outcomeChip, OUTCOME, twinEvidenceParts } from "./ui.js";
const cisoChat = PUBLIC ? null : (await import("./ciso-chat.js")).cisoChat;
const REFERENCE = "SOC-VN-01";
export function queuedWithdrawals(c) {
  if (!c) return null;
  const found = [];
  const excerpt = c.check?.if_confirmed?.excerpt || "";
  const a = excerpt.match(/\b(\d+) queued txs \(\$([\d.,]+ ?[KMB]?)\)/);
  if (a) found.push({ count: Number(a[1]), value: `$${a[2].replace(" ", "")}`, source: "the wallet-queue record in the evidence check" });
  for (const [, text] of c.timeline || []) {
    const b = String(text).match(/\b(\d+) withdrawals worth \$([\d.,]+ ?[KMB]?)/);
    if (b) { found.push({ count: Number(b[1]), value: `$${b[2].replace(" ", "")}`, source: "the scenario timeline" }); break; }
  }
  if (found.length !== 2) return null;
  if (found.some((f) => f.count !== found[0].count || f.value !== found[0].value)) return { conflict: found };
  return { ...found[0], sources: found.map((f) => f.source) };
}
function startHere(m, go, openCase) {
  const active = byPriority(m.cases.filter((c) => !c.benign));
  const first = active[0];
  const ref = m.cases.find((c) => c.id === REFERENCE && !c.benign);
  const queued = queuedWithdrawals(ref);
  const box = panel(queued && !queued.conflict ? "Start with one withdrawal decision" : "Start with one incident",
    "A read-only preview on a fictional exchange, VietCEX. All data is synthetic.");
  box.classList.add("vx-start-here");
  const row = el("div", "vx-row");
  if (ref && queued && !queued.conflict) {
    box.appendChild(el("p", "vx-lede", `${queued.count} withdrawals worth a synthetic ${queued.value} are queued at the partner hot wallet. Should wallet operations step in, and which records would you need first? Queued value is not a confirmed loss.`));
    box.appendChild(row);
    const facts = el("dl", "vx-facts vx-facts-inline");
    fact(facts, "Queued (synthetic)", `${queued.count} withdrawals · ${queued.value} · from ${queued.sources.join(" and ")}`);
    const blind = (ref.coverage?.sensors || []).filter((x) => x.blind).map((x) => x.label);
    fact(facts, "Missing evidence", blind.length ? blind.join(" · ") : (ref.path?.blind_sensors || []).join(" · ") || "None reported in this release");
    const targeted = (ref.actions || []).find((x) => x.is_surgical);
    const broad = (ref.actions || []).find((x) => !x.is_surgical);
    const kept = (x) => `${ref.services_total - (x.services_broken || []).length} of ${ref.services_total} services stay up`;
    fact(facts, "Business impact (modeled)", targeted && broad && ref.services_total
      ? `Targeted hold: ${kept(targeted)} · broad disconnect: ${kept(broad)}. Model estimates, not observed availability.`
      : "The release has no modeled comparison for this case.");
    const why = first && first.id !== ref.id
      ? `Triage ranks ${first.id} first (${first.priority.reasons.slice(0, 2).join(" · ")}). ${ref.id} is ranked ${ref.priority.rank} of ${m.cases.length}. It is the guided example because two evidence results change its recommendation from hold to containment, and it compares a targeted response with a broad one.`
      : `${ref.id} is the guided example: two evidence results change its recommendation from hold to containment, and it compares a targeted response with a broad one.`;
    fact(facts, "Why this case", why);
    box.appendChild(facts);
    row.appendChild(btn(`Review the ${queued.count} queued withdrawals`, "vx-btn vx-btn-primary", () => openCase(ref.id)));
  } else {
    const guided = ref || first;
    box.appendChild(el("p", "vx-small", queued?.conflict
      ? "The wallet queue and timeline disagree. Reconcile the records before using a withdrawal total."
      : "A queue record or timeline entry is missing. Both are required to confirm the withdrawal total."));
    if (guided) row.appendChild(btn(`Walk through ${guided.id}: ${guided.title}`, "vx-btn vx-btn-primary", () => openCase(guided.id)));
    box.appendChild(row);
  }
  if (first && (!ref || first.id !== ref.id)) row.appendChild(btn(`Open the top-priority incident (${first.id})`, "vx-btn", () => openCase(first.id)));
  row.append(
    btn("Evidence and limits", "vx-btn", () => go({ view: "manual", filter: "about" })),
    btn("What Infinite Security does", "vx-btn", () => go({ view: "manual", filter: "how" })),
  );
  if (m.assurance?.immune?.tool_replay?.length) {
    row.appendChild(btn("Explore the AI immune system", "vx-btn", () => go({ view: "assurance", filter: "immune" })));
  }
  box.appendChild(el("h3", "vx-h3", "Other branches to compare"));
  const ul = el("ul", "vx-plain-list");
  const item = (words, open) => { const li = el("li"); li.appendChild(btn(words, "vx-btn vx-btn-quiet", open)); ul.appendChild(li); };
  const benign = m.cases.find((c) => c.benign);
  if (benign) item(`${benign.id} · ${benign.title}: benign, no containment, one policy finding still open`, () => openCase(benign.id));
  const gap = m.cases.find((c) => c.id === "SOC-VN-11" && c.check?.if_confirmed?.decision === "HOLD" && c.check.if_confirmed.evidence_id);
  if (gap) item(`${gap.id} · ${gap.title}: a confirmed result that still leaves the evidence insufficient (specialist: ${gap.specialist})`,
    () => go({ view: "incident", incident: gap.id, step: "overview", evidence: [gap.check.if_confirmed.evidence_id], coa: null }));
  item("The digital twin: modeled results, none validated on deployed controls", () => go({ view: "twins" }));
  item("The guards and their saved self-test results", () => go({ view: "controls" }));
  box.appendChild(ul);
  const facts = el("p", "vx-small vx-muted", "Release details are loading…");
  box.appendChild(facts);
  release().then((r) => {
    facts.textContent = r ? `Release ${r.version} · data as of ${r.data_as_of} · pilot contact: ${r.contact || "not listed yet"}` : "Release details are not available.";
  });
  return box;
}
function headline(m, go, openCase) {
  const k = m.metrics;
  const first = byPriority(m.cases.filter((c) => !c.benign))[0];
  const grid = el("div", "vx-metrics vx-kpis");
  const tile = ({ n, label, value, of, rows, todo, link, onClick, tone }) => {
    const b = btn("", `vx-metric vx-kpi${tone ? ` vx-metric-${tone}` : ""}`, onClick);
    const top = el("span", "vx-kpi-top");
    top.append(el("span", "vx-kpi-step", String(n)), el("span", "vx-metric-label", label));
    const val = el("span", "vx-kpi-value");
    val.appendChild(el("strong", "vx-metric-value", String(value)));
    if (of) val.appendChild(el("span", "vx-kpi-of", of));
    const facts = el("span", "vx-kpi-facts");
    rows.filter(Boolean).forEach(([name, v]) => {
      const r = el("span", "vx-kpi-fact");
      r.append(el("span", null, name), el("span", "vx-kpi-fact-n", String(v)));
      facts.appendChild(r);
    });
    b.append(top, val, facts, el("span", "vx-kpi-todo", todo), el("span", "vx-metric-link", link));
    return b;
  };
  const unowned = m.cases.filter((c) => !c.benign && c.owner === "Unassigned").length;
  const unsigned = (m.approvals || []).filter((a) => a.status === "pending").length;
  const waiting = el("div", `vx-metric vx-kpi${k.decisions_waiting ? " vx-metric-warn" : ""}`);
  const wtop = el("span", "vx-kpi-top");
  wtop.append(el("span", "vx-kpi-step", "1"), el("span", "vx-metric-label", "Decisions waiting on you"));
  const wval = el("span", "vx-kpi-value");
  wval.appendChild(el("strong", "vx-metric-value", String(k.decisions_waiting)));
  const wfacts = el("span", "vx-kpi-facts");
  const split = (n, words, open) => {
    const r = el("span", "vx-kpi-fact");
    r.append(btn(words, "vx-btn vx-btn-quiet vx-inline-link", open), el("span", "vx-kpi-fact-n", String(n)));
    wfacts.appendChild(r);
  };
  split(unowned, "Need an owner", () => go({ view: "incidents", filter: "unassigned" }));
  split(unsigned, "Need a signature", () => go({ view: "response" }));
  waiting.append(wtop, wval, wfacts);
  if (unowned + unsigned !== k.decisions_waiting || unowned !== k.unassigned_incidents || unsigned !== k.pending_approvals) {
    waiting.appendChild(el("span", "vx-small vx-v-warn", `Counts disagree: summary ${k.decisions_waiting} (${k.unassigned_incidents} owner, ${k.pending_approvals} signature); records ${unowned} without an owner, ${unsigned} pending signature.`));
  }
  waiting.appendChild(el("span", "vx-kpi-todo", PUBLIC
    ? "Assigning and signing are switched off in this public preview. Each link opens the records behind its count, with the suggested team or the roles that would have to sign."
    : "Give each incident an owner, then sign, return or hold each proposed response. Nothing waits on the engine; it waits on a person."));
  grid.append(
    waiting,
    tile({
      n: 2, label: "Response cases without verified containment", value: k.without_verified_containment, of: `of ${k.active_incidents}`,
      rows: [["Critical", k.critical_incidents], ["Approved but not executed", k.approved_not_executed]],
      todo: `Ordered by a fixed rule you can inspect${first ? `; start with "${first.title}"` : ""}. Only verified means the change was made and checked; an approval never runs a change by itself.`,
      link: "Open the incident queue →", onClick: () => go({ view: "incidents", filter: "active" }), tone: k.without_verified_containment ? "danger" : null,
    }),
    tile({
      n: 3, label: "Open control and twin findings", value: k.open_findings,
      rows: [["Critical", k.critical_findings], ["Found in incidents", k.control_findings], ["Found by the digital twin", k.twin_findings]],
      todo: "Give every critical weakness an owner. One closes only when the verification named on it passes, not when a fix is announced.",
      link: "Open Vulnerabilities →", onClick: () => go({ view: "findings" }), tone: k.critical_findings ? "warn" : null,
    }),
    tile({
      n: 4, label: "Digital twin: validated on deployed controls", value: k.twin_deployed_tests, of: `of ${k.simulations} authored cases`,
      rows: [
        ["Modeled scenario + engine checks", k.twin_simulation_predicts_stopped],
        ["Other synthetic guard checks", k.twin_guard_refused_input + k.twin_guard_limited_input],
        ["Guard checks awaiting integration", k.twin_new_guard_refused_input],
        ["No executable check", k.twin_not_tested || 0],
      ],
      todo: `Modeled results on a model of VietCEX, not tests of deployed systems and not a protection rate.${twinSum(k) !== k.simulations ? ` The four kinds add up to ${twinSum(k)}, not ${k.simulations}.` : ""}`,
      link: "Open the Digital twin →", onClick: () => go({ view: "twins" }),
    }),
  );
  return grid;
}
const twinSum = (k) => k.twin_simulation_predicts_stopped + k.twin_guard_refused_input + k.twin_guard_limited_input + k.twin_new_guard_refused_input + (k.twin_not_tested || 0);
function readingNotes(go) {
  const box = el("div", "vx-reading");
  const list = el("ul", "vx-reading-list");
  [
    ["Priority and severity differ.", "Priority orders incidents by an inspectable rule; severity grades how urgently a weakness should be fixed."],
    ["Every claim names its source:", "observed in incident evidence, computed by the engine, modeled in the digital twin, or recorded by a person."],
    ["Synthetic data.", "Nothing on these pages was measured at a real exchange."],
  ].forEach(([lead, words]) => { const li = el("li"); li.append(el("strong", null, lead), ` ${words}`); list.appendChild(li); });
  const trust = el("li", "vx-reading-trust");
  trust.append(
    el("strong", null, "How far to trust it:"), " guards and their self-tests are in ",
    btn("Controls", "vx-btn vx-btn-quiet vx-inline-link", () => go({ view: "controls" })),
    "; proofs and fitted models behind the engine, and their limits, in ",
    btn("Assurance", "vx-btn vx-btn-quiet vx-inline-link", () => go({ view: "assurance" })),
    "; terms in the ",
    btn("Product manual", "vx-btn vx-btn-quiet vx-inline-link", () => go({ view: "manual" })),
    ".",
  );
  list.appendChild(trust);
  box.appendChild(list);
  return box;
}
function pendingApprovals(incident, go) {
  if (!Array.isArray(incident.approvals)) return el("span", "vx-small vx-muted", "Unavailable");
  const pending = incident.approvals.filter((request) => request.status === "pending");
  if (!pending.length) return el("span", "vx-small vx-muted", "None pending");
  const box = el("div", "vx-incident-approvals");
  box.appendChild(el("strong", "vx-small", `${pending.length} pending`));
  for (const request of pending) {
    const link = btn(`Review ${request.id}`, "vx-btn vx-btn-quiet", () => go({
      view: "incident", incident: incident.id, step: "act",
      coa: request.action_id, evidence: request.binding?.evidence_ids || [],
    }));
    box.appendChild(link);
    if (request.missing_roles?.length) box.appendChild(el("span", "vx-small", "Awaiting " + request.missing_roles.join(", ")));
  }
  return box;
}
export function render(main, m, go, reload) {
  const openCase = (id, step = "overview") => go({ view: "incident", incident: id, step, evidence: [], coa: null });
  const k = m.metrics;
  const head = pageHead("VietCEX · Security operations", "CISO dashboard",
    "What is under attack, what is still exposed, and who is doing what about it.");
  main.appendChild(head);
  const bar = el("div", "vx-command-line vx-kpi-bar");
  const when = el("span", "vx-small vx-muted", `Assessed ${m.assessed_at.replace("T", " ").replace("+00:00", " UTC")} · ${m.environment}`);
  const tools = el("span", "vx-row vx-kpi-tools");
  tools.append(hint("How are these counted?", m.counting_note), btn("Refresh", "vx-btn", reload));
  if (!PUBLIC && m.assurance?.immune?.tool_replay?.length) {
    tools.appendChild(btn("Explore the AI immune system", "vx-btn", () => go({ view: "assurance", filter: "immune" })));
  }
  bar.append(when, tools);
  main.appendChild(bar);
  if (!PUBLIC) main.appendChild(cisoChat({ dashboard: true }));
  if (PUBLIC) main.appendChild(startHere(m, go, openCase));
  main.appendChild(headline(m, go, openCase));
  main.appendChild(el("p", "vx-small vx-muted vx-kpi-trend", m.trend.words));
  const active = byPriority(m.cases.filter((c) => !c.benign));
  const inc = panel("Active incidents, in priority order",
    "Select a priority to see how the case was ranked. Pending approvals show which response requests still need a signature.");
  inc.appendChild(table(
    ["Priority", "Incident", "Severity", "Owner", "Pending approvals", "Containment", "Next action"],
    active.map((c) => {
      const t = el("div");
      t.append(btn(c.title, "vx-btn vx-btn-quiet", () => openCase(c.id)), el("div", "vx-small vx-muted", `${c.id} · ${c.type}`));
      const owner = c.owner || "Unassigned";
      return [hint(String(c.priority.rank), `${c.priority.reasons.join(" · ")}. ${c.priority.ahead_because || ""}`), t,
        pill(c.severity), el("span", owner === "Unassigned" ? "vx-v-warn" : "vx-small", owner),
        pendingApprovals(c, go), el("span", "vx-small", c.state.headline),
        PUBLIC && c.next_action.anchor === "owner"
          ? btn("View owner requirements", "vx-btn vx-btn-quiet", () => openCase(c.id, "overview"))
          : btn(c.next_action.text, "vx-btn vx-btn-quiet", () => openCase(c.id, c.next_action.step))];
    }),
    { mobileLabels: true },
  ));
  const benign = m.cases.filter((c) => c.benign);
  if (benign.length) {
    const p = el("p", "vx-small vx-muted");
    p.append(`Also closed today as benign: `);
    benign.forEach((c) => p.appendChild(btn(`${c.id} · ${c.title}`, "vx-btn vx-btn-quiet", () => openCase(c.id))));
    inc.appendChild(p);
  }
  main.appendChild(inc);
  softwareSummary(main, m, go);
  if (m.anomaly_replay) {
    const count = m.anomaly_replay.cases.length;
    const anomalies = panel("Anomaly investigations", `${count} opened from synthetic replay. Inspect the windows and evidence behind each case.`);
    anomalies.appendChild(btn("Open anomaly investigations →", "vx-btn", () => go({ view: "incidents", filter: "anomaly" })));
    main.appendChild(anomalies);
  }
  main.appendChild(readingNotes(go));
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
  twin.appendChild(el("p", "vx-small vx-muted", `Validated on deployed controls: ${k.twin_deployed_tests}. In the model, ${k.twin_stopped} of ${k.simulations} cases end in a modeled stop, ${k.twin_loss_capped} in a modeled loss cap and ${k.twin_not_covered} are not covered. A modeled stop is not an observed protection rate: ${k.twin_new_guard_refused_input} of the stops rely on guards awaiting integration, and those gaps stay open as vulnerabilities.`));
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
    const p = panel("Post-quantum readiness", `Synthetic inventory · Advisories reviewed ${cr.reviewed}`);
    const metrics = el("div", "vx-metrics vx-readiness-metrics");
    for (const [count, label, tab] of [
      [c.practical_now, "Current signing hardware risks", "exposure"],
      [c.long_exposure, "Wallets with public keys visible on-chain", "exposure"],
      [c.open_actions, "Open actions", "migration"],
      [c.advisories, "Reviewed advisories", "advisory"],
    ]) {
      const metric = btn("", "vx-metric", () => go({ view: "crypto", filter: tab }));
      metric.append(el("strong", "vx-metric-value", count), el("span", "vx-metric-label", label));
      metrics.appendChild(metric);
    }
    p.append(metrics, btn("Open post-quantum readiness", "vx-btn", () => go({ view: "crypto" })));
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
    ]), { mobileLabels: true }));
  top.appendChild(btn(`All ${k.open_findings} vulnerabilities →`, "vx-btn", () => go({ view: "findings" })));
  main.appendChild(top);
  const recent = panel("Recent team activity");
  activity(recent, m.activity, 6);
  main.appendChild(recent);
}
export { OUTCOME, outcomeChip };
