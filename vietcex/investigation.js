import { el, btn, clear, nice, pct } from "./util.js";
import { hint, fact, intro, disclosure, copyForCase } from "./product.js";
const NODE_LABELS = {
  "atk.fake_interview_npm": "Compromised developer laptop",
  "sess.ai_devops_mcp": "AI deployment assistant",
  "cred.cyberark_jit_88419": "Temporary administrator access",
  "persist.unsigned_d2_pod": "Unverified withdrawal software",
  "route.d2_fail_open_bypass": "Withdrawal safety check (D2)",
  "cap.cj1_w1_hot_wallet_drain": "Hot wallet · $1.8M queued",
  "sensor.siem_cloudwatch_info": "Monitoring logs",
};
const EDGE_LABELS = {
  "e.vn01.1": "Malicious software invokes the AI tool",
  "e.vn01.2": "AI tool requests administrator access",
  "e.vn01.3": "Administrator access deploys unsigned software",
  "e.vn01.4": "Software allows withdrawals when the check times out",
  "e.vn01.5": "14 withdrawals are submitted to the wallet",
  "e.vn01.info": "Monitoring records are forwarded",
};
const information = (e) => /non-transmission|information.only|emits metrics/i.test(e.relation || "");
const stateWords = (e) => information(e) ? "Information only" : ({ proven: "Supported by evidence", unknown: "Missing evidence", absent: "Ruled out by evidence", blocked: "Blocked" }[e.state] || e.state || "Not reported");
const nodeWords = (n) => ({ attack_source: "Possible entry point", agent_session: "AI or user session", credential: "Privileged access", persistence_site: "Deployed workload", route: "Connection or control", capability: "Potential impact", crown_jewel: "Critical asset", sensor: "Monitoring source" }[n.kind] || "System in this investigation");
export function render(box, v, go) {
  const g = v.steps.connect;
  intro(box, "Investigate the route to a critical asset", "Select a system or connection to inspect its evidence. Dashed connections need more evidence; monitoring-only links do not carry the attack.");
  if (g.missing || !g.nodes.length) { box.appendChild(el("p", "vx-muted", "The engine has not reported a graph for this scenario.")); return; }
  const counts = el("div", "vx-path-counts");
  counts.append(el("strong", null, `${g.proven_paths || 0} proven paths`), el("span", null, `${g.possible_paths || 0} possible path${g.possible_paths === 1 ? "" : "s"}`), el("span", "vx-v-warn", `${g.unknown_links || 0} unknown links`));
  box.appendChild(counts);
  const grid = el("div", "vx-investigation-grid");
  const graph = el("section", "vx-work-panel vx-path-panel");
  graph.setAttribute("aria-label", "Attack path systems and connections");
  const inspector = el("aside", "vx-work-panel vx-inspector");
  inspector.setAttribute("aria-label", "Selected evidence detail");
  inspector.setAttribute("aria-live", "polite");
  const names = Object.fromEntries(g.nodes.map((n) => [n.id, NODE_LABELS[n.id] || n.label || n.id]));
  const controls = [];
  function select(button, draw, byUser = true) {
    controls.forEach((b) => b.setAttribute("aria-pressed", String(b === button))); clear(inspector); draw();
    if (byUser && matchMedia("(max-width: 620px)").matches) inspector.scrollIntoView({ block: "start" });
  }
  function action() { inspector.appendChild(btn("Open evidence checks →", "vx-btn vx-btn-primary", () => go({ view: "incident", incident: v.scenario_id, step: "ask", evidence: v.evidence_ids, coa: null }))); }
  function edgeDetail(e) {
    inspector.append(el("p", "vx-eyebrow", "Connection evidence"), el("h3", "vx-detail-title", `${names[e.src] || e.src} → ${names[e.dst] || e.dst}`), el("span", `vx-badge ${e.state === "unknown" ? "vx-badge-warn" : ""}`, stateWords(e)));
    inspector.appendChild(el("p", "vx-explanation", information(e) ? "This connection carries monitoring information. It does not carry the attack toward an asset." : e.state === "unknown" ? "We cannot yet confirm that the activity crossed this connection. The missing record below explains what stops us from reaching a conclusion." : e.state === "proven" ? "The scenario's evidence supports this connection. Other connections in the route may still be unknown." : "The engine has classified this connection separately from a proven or unknown link. Review its evidence before drawing a conclusion."));
    const facts = el("dl", "vx-facts");
    fact(facts, "In plain language", EDGE_LABELS[e.id] || nice(e.relation));
    if (e.unknown_reason) fact(facts, "Why it remains unknown", e.unknown_reason);
    fact(facts, "Evidence source", e.evidence_file || "No evidence file supplied for this connection");
    if (e.evidence_excerpt) fact(facts, "What the evidence says", e.evidence_excerpt);
    inspector.appendChild(facts);
    inspector.appendChild(disclosure("Technical identifiers", (d) => { const f = el("dl", "vx-facts"); fact(f, "Connection ID", e.id); fact(f, "Technical activity", nice(e.relation)); fact(f, "Engine state", e.state); fact(f, "Source → destination", `${e.src} → ${e.dst}`); fact(f, "Modeled link estimate", pct(e.p)); d.appendChild(f); }));
    if (e.state === "unknown") action();
  }
  function nodeDetail(n) {
    inspector.append(el("p", "vx-eyebrow", nodeWords(n)), el("h3", "vx-detail-title", nice(names[n.id])));
    const facts = el("dl", "vx-facts");
    fact(facts, "Technical name", n.label); fact(facts, "System", n.system); fact(facts, "Location / boundary", nice(n.zone_tag));
    const related = g.edges.filter((e) => e.src === n.id || e.dst === n.id);
    fact(facts, "Connections needing evidence", related.filter((e) => e.state === "unknown").length);
    inspector.appendChild(facts);
    if (n.blocked) inspector.appendChild(el("p", "vx-explanation", "The engine marks this system as blocked in the current scenario state."));
    if (/wallet/i.test(n.label || "")) inspector.appendChild(el("p", "vx-explanation", copyForCase(v).impact));
    inspector.appendChild(el("p", "vx-small", "Inspect a connection to see its source record and what is still missing."));
    related.forEach((e) => inspector.appendChild(btn(`${stateWords(e)} · ${EDGE_LABELS[e.id] || nice(e.relation)}`, "vx-link-btn", () => select(controls.find((b) => b.dataset.edge === e.id), () => edgeDetail(e)))));
    inspector.appendChild(disclosure("Technical identifier", (d) => d.appendChild(el("code", "vx-mono", n.id))));
  }
  g.nodes.forEach((n) => {
    const group = el("div", "vx-path-group");
    const connections = el("div", "vx-node-connections");
    const b = btn("", "vx-system-node", () => select(b, () => nodeDetail(n)));
    b.dataset.node = n.id; b.setAttribute("aria-pressed", "false"); controls.push(b);
    b.append(el("span", "vx-node-kind", nodeWords(n)), el("strong", null, nice(names[n.id])));
    group.appendChild(b);
    g.edges.filter((e) => e.src === n.id).forEach((e) => {
      const link = btn("", `vx-connection${e.state === "unknown" ? " is-unknown" : ""}${information(e) ? " is-information" : ""}`, () => select(link, () => edgeDetail(e)));
      link.dataset.edge = e.id; link.setAttribute("aria-pressed", "false"); controls.push(link);
      link.append(el("span", "vx-connection-state", `${stateWords(e)} · ${EDGE_LABELS[e.id] || nice(e.relation)}`), el("span", null, `→ ${nice(names[e.dst] || e.dst)}`));
      connections.appendChild(link);
    });
    if (!connections.childNodes.length) connections.appendChild(el("p", "vx-small vx-muted", "No outgoing connection in this graph."));
    group.appendChild(connections);
    graph.appendChild(group);
  });
  const legend = el("div", "vx-row vx-graph-legend");
  ["Attack path", "Proven link", "Unknown link", "MCP", "PAM / JIT", "Fail-open"].forEach((t) => legend.appendChild(hint(t)));
  graph.appendChild(legend);
  grid.append(graph, inspector); box.appendChild(grid);
  const first = g.edges.find((e) => e.state === "unknown") || g.edges[0];
  if (first) select(controls.find((b) => b.dataset.edge === first.id), () => edgeDetail(first), false);
  else if (g.nodes[0]) select(controls[0], () => nodeDetail(g.nodes[0]), false);
}
