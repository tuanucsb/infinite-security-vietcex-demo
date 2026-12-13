import { S } from "./state.js";
import { request } from "./api.js";
import { el, btn, clear, errorBox } from "./util.js";
import { panel, table } from "./ui.js";
const PTONE = { P0: "danger", P1: "warn", P2: "muted" };
const IMPL = { implemented: ["ok", "implemented"], partially_implemented: ["warn", "partially implemented"],
  already_addressed: ["ok", "already addressed"], externally_blocked: ["danger", "externally blocked"] };
const FIX = { passed: ["ok", "fixture checks pass"], failed: ["danger", "fixture checks fail"], not_run: ["muted", "fixture checks not run"] };
const ASSURE = { passed: ["ok", "assured"], failed: ["danger", "assurance failed"], incomplete: ["warn", "not assured: deployed evidence missing"],
  not_defined: ["muted", "no checks defined"] };
const CLASS = { confirmed_code_defect: "Confirmed code defect", design_weakness_or_conflict: "Design weakness or source conflict",
  potential_vulnerability: "Vulnerability hypothesis", missing_product_capability: "Missing product capability" };
const chip = (tone, label) => el("span", `vx-outcome vx-outcome-${tone}`, label);
const words = (s) => String(s || "").replace(/_/g, " ");
function state() { S.arch = S.arch || {}; return S.arch; }
export function render(box) {
  clear(box).appendChild(el("p", "vx-muted", "Loading…"));
  const go = async () => {
    try {
      const d = await request("/api/vietcex/baseline/technology");
      let b = null;
      try { b = await request("/api/vietcex/build"); } catch (_) { b = null; }
      clear(box);
      draw(box, d, b);
    } catch (e) { clear(box).appendChild(errorBox(e, go)); }
  };
  go();
}
function facts(pairs) {
  const f = el("div", "vx-arch-facts");
  pairs.forEach(([k, v]) => { const x = el("div", "vx-arch-fact"); x.append(el("span", "vx-small vx-muted", k), el("strong", null, String(v))); f.appendChild(x); });
  return f;
}
function draw(box, d, build) {
  const c = d.counts;
  const head = panel(`${d.denominator} technology and mobile findings · ${d.conflicts.length} source conflicts`,
    "Findings from reviewing VietCEX's technology and mobile documents. For each one the console shows what it now implements, how its validators "
    + "behave on synthetic inputs, which checks are still missing and what only the exchange can supply. No native SDK or deployed system was available, "
    + "so nothing on this tab is production validation.");
  head.appendChild(facts([
    ["P0 · P1 · P2", `${c.priority.P0 || 0} · ${c.priority.P1 || 0} · ${c.priority.P2 || 0}`],
    ["Implemented", c.implementation.implemented || 0], ["Partially implemented", c.implementation.partially_implemented || 0],
    ["Fixture checks passing", `${c.fixture.passed || 0} of ${d.denominator}`], ["Assured", `${c.assurance.passed || 0} of ${d.denominator}`],
    ["Production validated", 0]]));
  head.appendChild(el("p", "vx-small vx-muted", d.evidence_rule));
  box.appendChild(head);
  box.appendChild(buildPanel(build));
  const a = state();
  const seg = el("div", "vx-seg");
  seg.setAttribute("role", "group");
  seg.setAttribute("aria-label", "Technology finding views");
  const VIEWS = [["findings", "Findings by priority"], ["owasp", "OWASP mobile controls"], ["conflicts", "Source conflicts"]];
  const out = el("div");
  const show = (v) => {
    a.tfv = v;
    seg.querySelectorAll("button").forEach((x) => { const on = x.dataset.v === v; x.classList.toggle("is-on", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
    clear(out);
    if (v === "conflicts") conflicts(out, d); else if (v === "owasp") owasp(out); else findings(out, d);
  };
  VIEWS.forEach(([v, label]) => { const x = btn(label, "vx-seg-btn", () => show(v)); x.dataset.v = v; seg.appendChild(x); });
  box.append(seg, out);
  show(VIEWS.some(([v]) => v === a.tfv) ? a.tfv : "findings");
}
function buildPanel(b) {
  const p = panel("Running console and working tree",
    "Which code this console is serving, compared with the files on disk. When they differ, capabilities added since the console started are not being served until it is restarted.");
  if (!b) {
    p.appendChild(el("p", "vx-small", "This running console predates the build fingerprint: restart it to compare the served code with the working tree."));
    return p;
  }
  p.appendChild(facts([["Served since", b.served.started_at], ["Served sources", b.served.sources.digest], ["Working tree", b.working_tree.sources.digest],
    ["In sync", b.in_sync ? "yes" : `no · ${b.changed_areas.join(", ")} changed`]]));
  const caps = Object.entries(b.working_tree.capabilities).map(([k, v]) => {
    const served = b.served.capabilities[k];
    return [words(k), v.schema || "—", chip(served && served.present ? "ok" : "warn", served && served.present ? "served" : "on disk only")];
  });
  p.appendChild(table(["Capability", "Schema", "Served"], caps));
  return p;
}
function findings(out, d) {
  const a = state();
  const grid = el("div", "vx-pb-grid");
  const list = el("nav", "vx-pb-list");
  list.setAttribute("aria-label", "Technology findings by priority");
  const detailBox = el("div", "vx-pb-detail");
  detailBox.setAttribute("aria-live", "polite");
  grid.append(list, detailBox);
  out.appendChild(grid);
  const buttons = [];
  ["P0", "P1", "P2"].forEach((p) => {
    const items = d.findings.filter((f) => f.priority === p);
    if (!items.length) return;
    const sec = el("div", "vx-pb-dom");
    sec.appendChild(el("h3", "vx-h4", `${p} · ${items.length}`));
    items.forEach((f) => {
      const b = btn("", "vx-pb-item", () => pick(f.id));
      b.dataset.id = f.id;
      b.append(el("span", "vx-pb-id", f.id), el("span", "vx-pb-title", f.title), el("span", "vx-pb-badge", (IMPL[f.status.implementation] || ["muted", f.status.implementation])[1]));
      sec.appendChild(b);
      buttons.push(b);
    });
    list.appendChild(sec);
  });
  function pick(id) {
    a.tech = id;
    buttons.forEach((b) => b.setAttribute("aria-current", b.dataset.id === id ? "true" : "false"));
    clear(detailBox);
    detail(detailBox, d.findings.find((f) => f.id === id), d);
  }
  pick(d.findings.some((f) => f.id === a.tech) ? a.tech : d.findings[0].id);
}
function detail(box, f, d) {
  const s = f.status;
  const head = el("div", "vx-arch-head");
  head.append(el("span", "vx-eyebrow", `${f.id} · ${f.priority} · ${f.severity}`), el("h2", "vx-h2", f.title));
  const badges = el("p");
  [chip(PTONE[f.priority] || "muted", CLASS[f.classification] || words(f.classification)), chip(...(IMPL[s.implementation] || ["muted", words(s.implementation)])),
    chip(...(FIX[s.fixture.result] || ["muted", words(s.fixture.result)])), chip(...(ASSURE[s.assurance] || ["muted", words(s.assurance)])),
    chip("muted", "not production validated")].forEach((x, i) => { if (i) badges.appendChild(document.createTextNode(" ")); badges.appendChild(x); });
  head.appendChild(badges);
  const kv = el("dl", "vx-arch-kv");
  [["Component and flow", f.semantics.component], ["Owner", f.applicability.owner_role], ["Confidence", f.confidence],
    ["Packages", f.applicability.c_packages.join(", ") || "—"]].forEach(([k, v]) => kv.append(el("dt", null, k), el("dd", null, v)));
  head.appendChild(kv);
  box.appendChild(head);
  const sec = (title, body, note) => { const p = panel(title, note); if (typeof body === "string") p.appendChild(el("p", "vx-small", body)); else p.appendChild(body); box.appendChild(p); };
  const ul = (items, empty) => { if (!items.length) return el("p", "vx-small vx-muted", empty); const u = el("ul", "vx-small"); items.forEach((t) => u.appendChild(el("li", null, t))); return u; };
  sec("What the review found", f.semantics.observation);
  sec("Why it matters", `${f.semantics.impact} Preconditions: ${f.semantics.preconditions}`);
  const now = el("div");
  now.appendChild(el("p", "vx-small", `Before this work: ${f.coverage.before}`));
  now.appendChild(el("p", "vx-small", `Implemented in the console: ${f.coverage.validators.join(" · ")}.`));
  now.appendChild(el("p", "vx-small vx-muted", `Tests: ${f.coverage.tests.join(" · ")}.`));
  sec("Current coverage", now);
  const fx = el("div");
  fx.appendChild(el("p", "vx-small", `${s.fixture.cases_passed} of ${s.fixture.cases} synthetic cases behave as specified (validator version ${s.fixture.version || "—"}).`));
  if (s.fixture_rows.length) fx.appendChild(table(["Case", "Expected", "Observed", ""], s.fixture_rows.map((r) => [r.case, words(r.expected), words(r.actual), chip(r.ok ? "ok" : "danger", r.ok ? "as specified" : "differs")])));
  sec("Fixture checks", fx, "Synthetic inputs only. A change to a validator makes an older result stale.");
  const plain = (r) => r.replace(/^EXPECTED_CHECK_MISSING: deployed:.*/, "No deployed result from the exchange yet")
    .replace(/^EXPECTED_CHECK_[A-Z_]+: fixture:.*/, "The fixture result is missing, stale or from an older validator");
  sec("Missing checks", ul([...s.assurance_reasons.map(plain), ...f.coverage.missing_checks], "None."));
  sec("Evidence required", `${f.evidence.required} Safe validation: ${f.evidence.safe_validation}`);
  sec("Integration blockers", ul(f.applicability.integration_blockers, "None: the remaining step is local."),
    "Only the exchange, its partners or the owner can supply these. They stay visible while local work continues.");
  const rel = el("div");
  if (s.open_conflicts.length) {
    const byId = Object.fromEntries(d.conflicts.map((c) => [c.id, c]));
    rel.appendChild(ul(s.open_conflicts.map((c) => `${c}: ${(byId[c] || {}).statement || ""} (open)`), ""));
  }
  if (f.applicability.stack_gaps.length) {
    const p = el("p", "vx-small");
    p.appendChild(document.createTextNode("Stack gaps: "));
    f.applicability.stack_gaps.forEach((g, i) => { if (i) p.appendChild(document.createTextNode(" · ")); const x = el("a", "vx-small", g); x.href = "#page=architecture&filter=stackgaps"; p.appendChild(x); });
    rel.appendChild(p);
  }
  if (!rel.childNodes.length) rel.appendChild(el("p", "vx-small vx-muted", "No open conflict or linked stack gap."));
  sec("Source conflicts and related gaps", rel);
  box.appendChild(el("p", "vx-small vx-muted", `Sources: ${f.source_basis.locators.join(" · ")}.`));
}
function conflicts(out, d) {
  const p = panel("Contradictions the findings depend on",
    "Places where the technology documents disagree. The console keeps each one open and does not choose a side by file name, date or wording: each needs an owner's decision.");
  const users = {};
  d.findings.forEach((f) => f.applicability.conflicts.forEach((c) => { (users[c] = users[c] || []).push(f.id); }));
  p.appendChild(table(["ID", "Statement", "State", "Findings"], d.conflicts.map((c) => [c.id, c.statement, c.state, (users[c.id] || []).join(", ") || "—"])));
  out.appendChild(p);
}
const APPL = { applicable: ["warn", "applicable"], conditional_applicable_pending_inventory: ["muted", "conditional: WebView inventory pending"] };
const LOCAL = { local_contract_implemented: ["ok", "local checks built"], register_implemented: ["ok", "register built"], not_started: ["muted", "not started"] };
async function owasp(out) {
  out.appendChild(el("p", "vx-muted", "Loading…"));
  let d;
  try { d = await request("/api/vietcex/baseline/mobile-owasp"); } catch (e) {
    clear(out).appendChild(errorBox(e, () => { clear(out); owasp(out); }));
    return;
  }
  clear(out);
  const n = d.counts;
  const head = panel(`OWASP MASVS ${d.standards.masvs.version}: ${n.controls} controls · ${n.work_items} work items`,
    "Each control of the mobile verification standard, mapped to the SDK, its host apps and the exchange's backend. This is a proposed engineering "
    + "mapping, not adopted policy or a certification. Every control expects current MASTG tests on a signed build, backend tests where it has a remote "
    + "part, and evidence from the deployment. None of those exist yet, so no control is assured.");
  head.appendChild(facts([["Applicable · conditional · not applicable", `${n.applicable} · ${n.conditional} · ${n.not_applicable}`],
    ["Current MASTG tests expected", n.executable_mastg_tests], ["Work items with local checks", `${n.work_items_local} of ${n.work_items}`],
    ["Local fixture suites passing", n.fixture_passed], ["Assured", `${(n.assurance.passed || 0)} of ${n.controls}`], ["Production validated", n.production_validated]]));
  head.appendChild(el("p", "vx-small vx-muted", d.evidence_rule));
  out.appendChild(head);
  const f = panel("Validator defects found by the review",
    "Malformed or missing evidence used to pass three of the console's own mobile checks. Each is now unknown with a reason, and the saved reproductions are regression tests.");
  f.appendChild(table(["ID", "Defect", "At review", "Now"], d.findings.map((x) => [x.id, x.title, words(x.observed_at_review), chip("ok", "fixed in the validator")])));
  out.appendChild(f);
  const c = panel("Controls", "Fixture results are synthetic. MASTG tests listed as deprecated or placeholder never count as current checks.");
  c.appendChild(table(["Control", "Applicability", "Priority", "Work items", "Local checks", "MASTG tests", "Assurance"], d.controls.map((r) => [
    r.control_id, chip(...(APPL[r.applicability] || ["muted", words(r.applicability)])), r.priority, r.work_items.join(", "),
    Object.values(r.fixture).map((x) => `${x.cases_passed}/${x.cases}`).join(" · ") || "—",
    `${r.executable_mastg_tests} current${r.excluded_mastg_tests.length ? ` · ${r.excluded_mastg_tests.length} excluded` : ""}`,
    chip(...(ASSURE[r.assurance] || ["muted", words(r.assurance)]))])));
  out.appendChild(c);
  const w = panel("Work items", "What this repository now checks locally. Native and backend verification stay blocked until signed builds and a sanctioned test environment exist.");
  w.appendChild(table(["ID", "Work item", "Phase", "Status", "Fixture"], d.work_items.map((x) => [x.id, x.title, x.phase,
    chip(...(LOCAL[x.local_status] || ["muted", words(x.local_status)])), x.fixture ? `${x.fixture.cases_passed}/${x.fixture.cases}` : "—"])));
  out.appendChild(w);
  out.appendChild(el("p", "vx-small vx-muted", `${d.note} Excluded test examples: ${d.excluded_test_examples.map((t) => `${t.id} (${words(t.catalogue_status)})`).join(", ")}.`));
}
