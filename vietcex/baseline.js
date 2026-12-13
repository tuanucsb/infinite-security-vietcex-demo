import { S } from "./state.js";
import { request } from "./api.js";
import { el, btn, clear, pageHead, tabs, errorBox } from "./util.js";
import { panel, table } from "./ui.js";
import * as archmap from "./architecturemap.js";
import * as playbooks from "./playbooks.js";
import * as stackgaps from "./stackgaps.js";
import * as technology from "./technology.js";
import * as securitywatch from "./securitywatch.js";
import * as sourcecoverage from "./sourcecoverage.js";
const TABS = [
  { id: "map", label: "Architecture" },
  { id: "securitywatch", label: "Security watch" },
  { id: "playbooks", label: "Operating playbooks" },
  { id: "stackgaps", label: "Stack gaps" },
  { id: "technology", label: "Technology findings" },
  { id: "overview", label: "Reference environment" },
  { id: "requirements", label: "Requirements" },
  { id: "sources", label: "Source coverage" },
  { id: "inventory", label: "Estate inventory" },
  { id: "residency", label: "Residency" },
  { id: "devices", label: "Devices" },
  { id: "checks", label: "Endpoint and enclave checks" },
  { id: "threats", label: "Threat model" },
];
const TONE = { ALLOW: "ok", HOLD: "warn", BLOCK: "danger", matched: "ok", count_drift: "danger", config_drift: "warn", stale: "warn",
  unknown: "muted", not_covered: "muted", not_countable: "muted", pass: "ok", fail: "danger", grant_issued: "ok", grant_refused: "warn",
  modeled: "muted", control_checked_on_fixtures: "warn", validated: "ok", pending_validation: "danger", checked_on_fixtures: "warn",
  true: "ok", false: "danger" };
const chip = (v, label) => el("span", `vx-outcome vx-outcome-${TONE[String(v)] || "muted"}`, label || String(v).replace(/_/g, " "));
const reasons = (rs) => (rs && rs.length ? rs.join("; ") : "—");
function banner() {
  const b = el("p", "vx-callout vx-small");
  b.textContent = "VietCEX reference estate: its people, devices, security feeds, sign-in provider and enclave root are synthetic, and run through the product's real checks. "
    + "Evidence from them is labelled synthetic, authorizes nothing, and no control counts as validated in production until it passes there.";
  return b;
}
async function load(box, path, draw) {
  clear(box).appendChild(el("p", "vx-muted", "Loading…"));
  try {
    const d = await request(path);
    clear(box);
    draw(box, d);
  } catch (e) {
    clear(box).appendChild(errorBox(e, () => load(box, path, draw)));
  }
}
export async function render(main) {
  main.appendChild(pageHead("VietCEX · Architecture and alignment", "Architecture and alignment",
    "Explore the reference architecture, the services modeled by Infinite Security, and the evidence behind their configuration and controls. The operating playbooks are the written procedures each service and incident runs on. The other tabs are the supporting detail: requirements, inventory, residency, devices, checks and the threat model."));
  const referenceBanner = banner();
  main.appendChild(referenceBanner);
  const start = TABS.some((t) => t.id === S.filter) ? S.filter : "map";
  const t = tabs(TABS, start, (box, id, byUser) => {
    referenceBanner.hidden = id === "securitywatch";
    if (byUser) { S.filter = id; history.replaceState(null, "", `#page=architecture&filter=${id}`); }
    ({ map: archmap.render, securitywatch: securitywatch.render, playbooks: playbooks.render, stackgaps: stackgaps.render, technology: technology.render, sources: sourcecoverage.render, overview, requirements, inventory, residency, devices, checks, threats })[id](box);
  }, "Architecture alignment");
  main.appendChild(t.node);
}
function overview(box) {
  load(box, "/api/vietcex/baseline/estate", (b, d) => {
    const p = panel("The synthetic estate", d.label);
    p.appendChild(table(["Person", "Roles", "Accounts", "Phishing-resistant sign-in"],
      d.people.map((x) => [`${x.name} (${x.employee_id})`, x.roles.join(", "), String(x.accounts), chip(x.phishing_resistant, x.phishing_resistant ? "yes" : "no")])));
    p.appendChild(el("h3", "vx-h3", "Security feeds"));
    p.appendChild(table(["Source", "Feeds", "Integration", "Origin"],
      d.sources.map((s) => [s.connector, s.feeds.join(", "), s.integration === "connected" ? "connected to reference feed" : s.integration.replace(/_/g, " "), chip("unknown", "synthetic")])));
    p.appendChild(el("h3", "vx-h3", "Sign-in and enclave"));
    p.appendChild(table(["Item", "Value"], [
      ["Sign-in provider", `${d.identity_provider.issuer} and ${d.identity_provider.second_idp.issuer}`],
      ["Enclave root", `${d.enclave.root} · ${d.enclave.environment}`],
      ["Approved measurements", `policy ${d.enclave.policy_version}: PCR ${Object.keys(d.enclave.pcrs).join(", ")}`],
      ["Optional libraries", `sign-in ${d.availability.oidc ? "available" : "missing"} · attestation ${d.availability.attestation ? "available" : "missing"}`],
    ]));
    b.appendChild(p);
  });
}
const REASON = {
  NO_CURRENT_ASSESSMENT: "No current assessment", SOURCE_SOURCE_DRAFT: "Source is a draft", SOURCE_CONFLICTING: "Sources conflict",
  NOT_IMPLEMENTED: "Not implemented in the product", UNSUPPORTED: "Not supported by the product",
  SIMULATED_AUTHORITY_DOES_NOT_COUNT: "Recorded with a simulated identity (does not count)", FIXTURE_RESULTS_DO_NOT_COUNT: "Fixture results do not count",
  SOURCE_BASIS_CHANGED: "Source clause changed since assessed", RISK_ACCEPTED_BY_EXCEPTION: "Failed; risk accepted by exception",
  EXCEPTION_EXPIRED_GAP_REOPENED: "Exception expired; gap reopened",
};
const reasonWords = (codes) => (codes && codes.length ? codes.map((c) => REASON[c] || c.replace(/_/g, " ").toLowerCase()).join("; ") : "—");
function sourceCell(src, req) {
  const box = el("span", "vx-small");
  if (!src) { box.textContent = req.source || "—"; return box; }
  const lines = [`${src.source || req.source}${src.source_version ? ` v${src.source_version}` : ""}`,
    src.section_found || src.section || req.section || "", src.cell ? (typeof src.cell === "object" ? `${src.cell.sheet || ""} ${src.cell.range || ""}`.trim() : `cell ${src.cell}`) : ""].filter(Boolean);
  box.appendChild(el("span", null, lines.join(" · ")));
  box.appendChild(el("span", `vx-outcome vx-outcome-${src.found ? "ok" : "warn"}`, src.found ? "anchor located" : "anchor not located"));
  if (src.excerpt_sha256) { const c = el("code", "vx-muted", ` ${src.excerpt_sha256.slice(0, 12)}`); c.title = `Excerpt digest ${src.excerpt_sha256}`; box.appendChild(c); }
  return box;
}
const ALIGN_TONE = { aligned: "ok", conditional: "warn", not_aligned: "danger", unknown: "muted" };
const DIMS = [["fixture", "Fixture"], ["observation", "Observation"], ["configuration", "Configuration"], ["deployed_validation", "Deployed"], ["verifier_attestation", "Attestation"]];
function dimsCell(row) {
  const box = el("span", "vx-small");
  const d = row.dimensions || {};
  DIMS.forEach(([k, label]) => {
    const x = d[k];
    if (!x) return;
    const st = String(x.state || "not recorded");
    if (st === "not_recorded" && !x.required) return;
    const tone = st === "passed" ? (k === "fixture" ? "warn" : "ok") : st === "failed" ? "danger" : x.required ? "warn" : "muted";
    const c = el("span", `vx-outcome vx-outcome-${tone}`, `${label}: ${st.replace(/_/g, " ")}${x.required ? " (required)" : ""}`);
    c.title = (x.reason_codes || []).join("; ") || x.words || "";
    box.append(c, document.createTextNode(" "));
  });
  return box.childNodes.length ? box : "—";
}
function requirements(box) {
  S.req = S.req || { scope: "seeded", page: 1, source: "", alignment: "", q: "" };
  const st = S.req;
  const path = () => {
    const qs = new URLSearchParams({ scope: st.scope });
    if (st.scope === "full") { qs.set("page", String(st.page)); qs.set("page_size", "50"); }
    ["source", "alignment", "q"].forEach((k) => { if (st[k]) qs.set(k, st[k]); });
    return `/api/vietcex/baseline/requirements?${qs.toString()}`;
  };
  load(box, path(), (b, d) => {
    const s = d.summary;
    const al = s.by_alignment || {};
    b.appendChild(panel(`${s.requirements} seeded requirements · ${s.by_result.pass || 0} pass · ${s.by_result.unknown || 0} unknown · ${al.conditional || 0} conditional`,
      `${s.note} A technical pass on a requirement whose source is not adopted, or whose decisions are open, stays conditional.`));
    const bar = el("div", "vx-seg");
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "Requirement register");
    [["seeded", "Seeded requirements"], ["full", "Full register (with Information Security obligations)"]].forEach(([v, label]) => {
      const x = el("button", "vx-seg-btn", label);
      x.type = "button";
      x.setAttribute("aria-pressed", String(st.scope === v));
      x.addEventListener("click", () => { st.scope = v; st.page = 1; requirements(box); });
      bar.appendChild(x);
    });
    b.appendChild(bar);
    if (st.scope === "full") {
      const f = el("div", "vx-filter-row");
      const q = el("input", "vx-select");
      q.type = "search"; q.placeholder = "Search ID or text"; q.value = st.q; q.setAttribute("aria-label", "Search requirements");
      const src = el("select", "vx-select");
      src.setAttribute("aria-label", "Source");
      [["", "All sources"], ["IS01", "IS01 access control"], ["IS02", "IS02 BC/DR"], ["IS03", "IS03 management framework"], ["IS05", "IS05 security policy"],
        ["IS06", "IS06 programme overview"], ["IS07", "IS07 threat-model coverage"], ["IS08", "IS08 threat-model register"]].forEach(([v, l]) => { const o = el("option", null, l); o.value = v; src.appendChild(o); });
      src.value = st.source;
      const ali = el("select", "vx-select");
      ali.setAttribute("aria-label", "Alignment");
      [["", "Any alignment"], ["aligned", "aligned"], ["conditional", "conditional"], ["not_aligned", "not aligned"], ["unknown", "unknown"]].forEach(([v, l]) => { const o = el("option", null, l); o.value = v; ali.appendChild(o); });
      ali.value = st.alignment;
      const apply = btn("Apply", "vx-btn", () => { st.q = q.value.trim(); st.source = src.value; st.alignment = ali.value; st.page = 1; requirements(box); });
      const pages = Math.max(1, Math.ceil(d.total / d.page_size));
      const prev = btn("Previous", "vx-btn", () => { st.page = Math.max(1, st.page - 1); requirements(box); });
      const next = btn("Next", "vx-btn", () => { st.page = Math.min(pages, st.page + 1); requirements(box); });
      prev.disabled = st.page <= 1; next.disabled = st.page >= pages;
      f.append(q, src, ali, apply, prev, el("span", "vx-small vx-muted", `Page ${d.page} of ${pages} · ${d.total} requirements`), next);
      b.appendChild(f);
    }
    b.appendChild(table(["ID", "Requirement", "Source", "Adoption", "Implementation", "Result", "Alignment", "Evidence", "Why", "Missing prerequisites", "Depends on"],
      d.requirements.map((row) => {
        const r = row.requirement || {};
        const dep = (row.decisions || []).map((x) => (typeof x === "string" ? x : `${x.id} ${x.title} (${x.status})`)).join("; ")
          || (row.conditional_on || []).join(", ") || "—";
        const anchors = (row.anchors || []).filter((a) => a.loc);
        const srcCell = r.record_type === "obligation" || r.record_type === "obligation_parallel_only"
          ? el("span", "vx-small", `${r.source} · ${r.section || ""} · ${anchors.map((a) => `${a.source} ${a.loc}${a.duplicate ? " (duplicate)" : ""}`).join(", ")}`)
          : sourceCell(row.source, r);
        return [r.id || "(missing id)", r.title || r.obligation || "(missing title)", srcCell, (r.adoption_state || "—").replace(/_/g, " "),
          ({ implemented_fixture_tested: "implemented, fixture-tested", partial: "partly implemented", not_implemented: "not implemented" })[r.implementation] || (r.implementation || "—").replace(/_/g, " "),
          chip(row.result), el("span", `vx-outcome vx-outcome-${ALIGN_TONE[row.overall_alignment] || "muted"}`, String(row.overall_alignment || "unknown").replace(/_/g, " ")),
          dimsCell(row), reasonWords(row.reason_codes), (row.missing_prerequisites || []).join("; ") || "—", dep];
      })));
    const dp = panel("Open decisions", "Each needs a named VietCEX owner and an approval record. Until then, the requirements that depend on it are conditional.");
    dp.appendChild(table(["ID", "Decision", "Owner", "Status"], d.decisions.map((x) => [x.id, x.title, x.owner, x.status])));
    b.appendChild(dp);
    if (d.research_decisions && d.research_decisions.length) {
      const rp = panel("Open research decisions", "From the research proposal and remediation plan. A separate namespace (research:IS04:D1–D8); they never share an ID with D01–D08.");
      rp.appendChild(table(["ID", "Decision", "Owner", "Status"], d.research_decisions.map((x) => [x.id, x.title, x.owner, x.status])));
      b.appendChild(rp);
    }
    if (d.store_chain) b.appendChild(el("p", "vx-small vx-muted", `Assessment store: ${d.store_chain.events} recorded events · ${d.store_chain.reason}.`));
  });
}
function inventory(box) {
  const scen = el("select", "vx-select");
  ["baseline", "elastic_max", "engineering_alt"].forEach((v) => { const o = el("option", null, v.replace("_", " ")); o.value = v; scen.appendChild(o); });
  const out = el("div");
  scen.addEventListener("change", () => draw());
  const lab = el("label", "vx-small", "Planning scenario ");
  lab.appendChild(scen);
  box.append(lab, out);
  const draw = () => load(out, `/api/vietcex/baseline/inventory?scenario=${scen.value}`, (b, d) => {
    const counts = Object.entries(d.by_status).map(([k, v]) => `${v} ${k.replace(/_/g, " ")}`).join(" · ");
    const head = panel(`Result: ${d.result}`, `${counts}. Expected inventory ${d.expected_version}, from the sizing workbook. ${d.performance.note}`);
    head.appendChild(el("p", "vx-small", "Planted in the synthetic export: " + Object.entries(d.planted).map(([k, v]) => `${k}: ${v}`).join("; ")));
    b.appendChild(head);
    const diff = panel("Differences", "Each row links to the workbook cell it was planned in. Partner (W1) rows stay unknown until the partner supplies an export or attestation; they are listed last.");
    diff.appendChild(table(["Population", "Status", "Planned", "Observed", "Why", "Workbook cell"],
      d.diff.slice().sort((x, y) => (x.status === "unknown") - (y.status === "unknown")).map((r) => [r.population, chip(r.status), String(r.expected), r.observed == null ? "—" : String(r.observed), r.reasons, r.source_cell])));
    b.appendChild(diff);
    const odd = panel("Resources the reconciler would not place", "A name that looks right is never a match: only an explicit join key places a resource.");
    odd.appendChild(table(["Resource", "Why", "Candidates"], [...d.unresolved, ...d.unexpected].map((r) => [r.key.split("/").pop(), r.reason, (r.candidates || [r.population]).join(", ")])));
    b.appendChild(odd);
  });
  draw();
}
function residency(box) {
  load(box, "/api/vietcex/baseline/residency", (b, d) => {
    const p = panel("Data flows out of the Hanoi Local Zone", "Residency, reachability and administrative trust are judged separately. A same-VPC path is reachable, not authorized.");
    p.appendChild(table(["Flow", "Decision", "Residency", "Reachability", "Why"],
      d.flows.map((f) => [f.title, chip(f.result.decision), f.result.axes.physical_residency.state, f.result.axes.network_reachability.state, reasons(f.result.reasons)])));
    p.appendChild(table(["Statutory records", "Decision", "Why"], [[d.statutory_copies.title, chip(d.statutory_copies.result.decision), reasons(d.statutory_copies.result.reasons)]]));
    b.appendChild(p);
    load(b.appendChild(el("div")), "/api/vietcex/baseline/hanoi-capabilities", (c, cat) => {
      const q = panel(`Hanoi Local Zone assumptions (as of ${cat.as_of})`, cat.rule);
      q.appendChild(table(["ID", "Gap", "Workaround", "Verified"], cat.entries.map((e) => [e.id, e.gap, e.workaround, chip(e.verified, e.verified ? "verified" : "not verified")])));
      c.appendChild(q);
    });
  });
}
function devices(box) {
  load(box, "/api/vietcex/baseline/devices", (b, d) => {
    Object.entries(d.scenarios).forEach(([id, s]) => {
      const p = panel(s.title);
      const r = s.result || s.after_isolation;
      const st = r.event || r.decision || r.status;
      const row = el("div", "vx-row");
      row.append(chip(st), el("span", "vx-small", reasons(r.reasons || r.findings || r.unconfirmed)));
      p.appendChild(row);
      const prop = s.proposal;
      if (prop) {
        p.appendChild(el("p", "vx-small vx-muted", `Proposal ${prop.id}: ${prop.requires}. ${prop.note || ""}`));
        p.appendChild(table(["Effect", "Target", "System", "Confirmed"], prop.effects.map((e) => [e.effect.replace(/_/g, " "), e.target, e.system, chip(e.confirmed, e.confirmed ? "yes" : "no")])));
        if (prop.excluded.length) p.appendChild(el("p", "vx-small", `Not proposed: ${prop.excluded.join("; ")}`));
      }
      if (r.note) p.appendChild(el("p", "vx-small vx-muted", r.note));
      b.appendChild(p);
    });
    const c = panel("Connector contracts", "No vendor client is built. Each class names the systems it needs; integration stays contract-only until VietCEX names them.");
    c.appendChild(table(["Device class", "Sources", "Behaviour"], Object.entries(d.connectors).map(([k, v]) => [k.replace(/_/g, " "), v.sources.join(", "), v.behaviour])));
    b.appendChild(c);
  });
}
function checks(box) {
  load(box, "/api/vietcex/baseline/estate", (b, d) => {
    const run = (title, path, scen, show) => {
      const p = panel(title);
      const out = el("div");
      scen.forEach((s) => {
        const row = el("div", "vx-row");
        const res = el("span", "vx-small");
        row.append(btn("Run", "vx-btn vx-btn-small", async () => {
          clear(res).textContent = "Running…";
          try { show(clear(res), await request(path, { body: { scenario: s.id } })); } catch (e) { clear(res).appendChild(errorBox(e)); }
        }), el("strong", null, s.title), chip(s.expect, `expected ${s.expect}`), res);
        out.appendChild(row);
      });
      p.appendChild(out);
      b.appendChild(p);
    };
    run("Hot-wallet signing: operator endpoint guard", "/api/vietcex/baseline/endpoint-check", d.scenarios.endpoint, (res, r) => {
      res.append(chip(r.result.decision), document.createTextNode(` ${reasons(r.result.reasons)} · origin ${r.result.evidence_origin} · authorizes a real action: ${r.result.authorizes_real_action ? "yes" : "no"}`));
    });
    run("Enclave attestation: real verifier, reference root", "/api/vietcex/baseline/enclave-check", d.scenarios.enclave, (res, r) => {
      res.append(chip(r.result.verified, r.result.verified ? "verified" : "refused"), document.createTextNode(` ${reasons(r.result.reasons)} · environment ${r.result.environment || "none"} · usable for authority: ${r.result.admissible_for_authority ? "yes" : "no"}`));
    });
    const p = panel("Sign-in through the real OIDC checks", "Each button signs a reference ID token with the synthetic provider's key and verifies it with the production code. The identity is then marked reference, so it can never execute anything.");
    d.people.forEach((x) => {
      const res = el("span", "vx-small");
      const row = el("div", "vx-row");
      row.append(btn(`Sign in as ${x.name}`, "vx-btn vx-btn-small", async () => {
        try {
          const r = await request("/api/vietcex/baseline/sign-in", { body: { employee_id: x.employee_id } });
          clear(res).textContent = `${r.identity.person_id} · roles ${r.identity.roles.join(", ")} · factors ${r.identity.amr.join(", ")} · ${r.identity.idp}`;
        } catch (e) { clear(res).appendChild(errorBox(e)); }
      }), res);
      p.appendChild(row);
    });
    b.appendChild(p);
  });
}
function threats(box) {
  load(box, "/api/vietcex/baseline/threat-model", (b, a) => {
    const c = a.coverage;
    const ec = c.endpoint_coverage;
    b.appendChild(panel(`${c.boundaries} boundaries · ${c.validated} production-validated · ${c.fixture_runs_linked} with a recorded fixture run · endpoints seen: ${ec.both} both, ${ec.source_only} source only, ${ec.destination_only} destination only, ${ec.none} neither`,
      `${c.note} Seeing both endpoints in the synthetic inventory does not show the crossing's configuration or the enforcement point working. ${a.model_result_note}`));
    const bp = panel("Boundaries", "Six things are tracked separately: control available, test defined, test run recorded, endpoint inventory, flow configuration observed, and enforcement exercised in production.");
    bp.appendChild(table(["ID", "Boundary", "State", "Test runs", "Endpoints", "Enforcement", "Gaps"],
      a.boundaries.map((x) => [x.id, x.name, chip(x.assessment_state, x.assessment_state === "control_available" ? "control available · test result not linked" : undefined),
        x.tracking.test_runs.map((r) => `${r.id} ${r.result} (${r.cases_passed}/${r.cases})`).join("; ") || "none linked",
        `source ${x.observation.source.replace(/_/g, " ")} · destination ${x.observation.destination.replace(/_/g, " ")}`,
        x.enforcement.join("; "), x.gaps.join("; ")])));
    b.appendChild(bp);
    const detail = el("div");
    const tp = panel("Proposed VietCEX threats", "Select one to open its path, evidence and integration gaps. The authoritative register (S7) was not supplied, so it is empty here.");
    tp.appendChild(table(["ID", "Threat", "Boundary", "State", "Reference scenarios", ""],
      a.threats.map((t) => [t.id, t.title, t.boundary, chip(t.state), t.reference_mappings.map((r) => r.twin_id).join(", ") || "—",
        btn("Open", "vx-btn vx-btn-small", () => load(detail, `/api/vietcex/baseline/threat-path?id=${t.id}`, drawPath))])));
    b.append(tp, detail);
    const r = panel("Reference scenarios waiting for a check", "Historical scenarios stay in their own namespace and do not count as VietCEX threat coverage.");
    r.appendChild(table(["Scenario", "State"], a.reference.pending_validation.map((x) => [`${x.twin_id} ${x.name}`, x.state])));
    b.appendChild(r);
  });
}
function drawPath(b, p) {
  const t = p.threat;
  const box = panel(`${t.id} · ${t.title}`, p.model_result_note);
  box.appendChild(table(["Field", "Value"], [
    ["Attacker starts with", t.start], ["Needs", t.preconditions.join("; ")], ["Crosses", `${p.boundary.id} ${p.boundary.name}`],
    ["Target", t.target], ["Enforcement point", t.enforcement.join("; ")], ["Evidence", t.evidence.join("; ") || "none yet"],
    ["Test method", t.test], ["Test runs", (t.test_runs || []).map((r) => `${r.id} ${r.result} (${r.cases_passed}/${r.cases})`).join("; ") || "none linked"], ["Integration gaps", p.integration_gaps.join("; ")], ["Not evaluated", p.unsupported_semantics.join(" ")],
  ]));
  b.appendChild(box);
  box.scrollIntoView({ block: "nearest" });
}
