import { S } from "./state.js";
import { request } from "./api.js";
import { el, btn, clear, errorBox } from "./util.js";
import { panel, table } from "./ui.js";
const TONE = { high: "danger", medium: "warn", low: "muted", gap: "warn", note: "muted", conflict: "danger", would_prevent: "ok",
  would_limit: "ok", explains: "ok", evidence: "muted", decision: "muted", unclear: "warn", not_found_in_text: "muted" };
const FINDING = { conflict: "contradicted", would_prevent: "would have stopped it", would_limit: "would have limited it", gap: "not covered",
  unclear: "unclear", decision: "decision point", evidence: "evidence", explains: "explains the alerts" };
const chip = (v, label) => el("span", `vx-outcome vx-outcome-${TONE[v] || "muted"}`, label || String(v).replace(/_/g, " "));
const KIND = { auto: "automated", manual: "manual", mixed: "mixed" };
function state() { S.arch = S.arch || {}; return S.arch; }
function writeHash() {
  const a = state();
  const p = new URLSearchParams({ page: "architecture", filter: "playbooks" });
  if (a.pbv && a.pbv !== "catalog") p.set("pbv", a.pbv);
  if (a.pb) p.set("pb", a.pb);
  history.replaceState(null, "", `#${p}`);
}
async function load(box, path, draw) {
  clear(box).appendChild(el("p", "vx-muted", "Loading…"));
  try { const d = await request(path); clear(box); draw(box, d); } catch (e) { clear(box).appendChild(errorBox(e, () => load(box, path, draw))); }
}
export function render(box) {
  load(box, "/api/vietcex/baseline/playbooks", (b, d) => draw(b, d));
}
function draw(box, d) {
  const s = d.summary;
  const head = panel(`${s.playbooks} operating playbooks · ${s.steps} steps`,
    "VietCEX's written procedures, imported from the operations library with each file's digest. Each incident in the console runs on one of them, and the map shows which services each governs. "
    + "The playbooks are written but most are not yet in force; the governance reference that sets their baseline is a draft.");
  const facts = el("div", "vx-arch-facts");
  [["Linked to incidents", `${s.linked_to_incidents} playbooks`], ["Not yet in force", `${s.not_yet_effective} of ${s.playbooks}`],
    ["Source conflicts", `${s.conflicts}`], ["Missing procedures", `${s.missing_procedures}`], ["Structural gaps", `${s.structural_gaps}`],
    ["Library version", d.version]].forEach(([k, v]) => {
    const f = el("div", "vx-arch-fact");
    f.append(el("span", "vx-small vx-muted", k), el("strong", null, v));
    facts.appendChild(f);
  });
  head.appendChild(facts);
  box.appendChild(head);
  const a = state();
  const seg = el("div", "vx-seg");
  seg.setAttribute("role", "group");
  seg.setAttribute("aria-label", "Playbook views");
  const VIEWS = [["catalog", "Catalog"], ["checks", "Document checks"], ["roles", "Roles and regulator routing"]];
  const out = el("div");
  const show = (v) => {
    a.pbv = v; writeHash();
    seg.querySelectorAll("button").forEach((x) => { const on = x.dataset.v === v; x.classList.toggle("is-on", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
    clear(out);
    if (v === "checks") checks(out);
    else if (v === "roles") roles(out, d);
    else catalog(out, d);
  };
  VIEWS.forEach(([v, label]) => { const x = btn(label, "vx-seg-btn", () => show(v)); x.dataset.v = v; seg.appendChild(x); });
  box.append(seg, out);
  show(VIEWS.some(([v]) => v === a.pbv) ? a.pbv : "catalog");
}
function catalog(out, d) {
  const a = state();
  const grid = el("div", "vx-pb-grid");
  const list = el("nav", "vx-pb-list");
  list.setAttribute("aria-label", "Playbooks by domain");
  const detailBox = el("div", "vx-pb-detail");
  detailBox.setAttribute("aria-live", "polite");
  grid.append(list, detailBox);
  out.appendChild(grid);
  const byDomain = {};
  d.playbooks.forEach((p) => { (byDomain[p.domain] = byDomain[p.domain] || []).push(p); });
  const buttons = [];
  Object.keys(byDomain).sort().forEach((dom) => {
    const sec = el("div", "vx-pb-dom");
    sec.appendChild(el("h3", "vx-h4", `${dom} · ${byDomain[dom][0].domain_name}`));
    byDomain[dom].forEach((p) => {
      const b = btn("", "vx-pb-item", () => pick(p.id));
      b.dataset.id = p.id;
      b.append(el("span", "vx-pb-id", p.id), el("span", "vx-pb-title", p.title));
      if (p.links.incidents.length) b.appendChild(el("span", "vx-pb-badge", `${p.links.incidents.length} incident${p.links.incidents.length > 1 ? "s" : ""}`));
      sec.appendChild(b);
      buttons.push(b);
    });
    list.appendChild(sec);
  });
  function pick(id) {
    a.pb = id; writeHash();
    buttons.forEach((b) => b.setAttribute("aria-current", b.dataset.id === id ? "true" : "false"));
    load(detailBox, `/api/vietcex/baseline/playbooks/detail?id=${encodeURIComponent(id)}`, detail);
  }
  pick(d.playbooks.some((p) => p.id === a.pb) ? a.pb : "PB-WDR-001");
}
function detail(box, p) {
  const head = el("div", "vx-arch-head");
  head.append(el("span", "vx-eyebrow", `${p.id} · ${p.domain_name}`), el("h2", "vx-h2", p.title));
  const kv = el("dl", "vx-arch-kv");
  [["Version", p.version ? `${p.version}${p.version_date ? ` (${p.version_date})` : ""}` : "not stated"], ["Effective", p.effective || "not stated"],
    ["Owner", p.owner || "not stated"], ["Last review", p.last_review || "not stated"], ["Classification", p.classification || "not stated"],
    ["Source digest", `${p.source.sha256.slice(0, 16)}… (${p.source.path_basis})`]].forEach(([k, v]) => kv.append(el("dt", null, k), el("dd", null, v)));
  head.appendChild(kv);
  if (p.version_note) head.appendChild(el("p", "vx-small vx-muted", `Latest change: ${p.version_note}`));
  box.appendChild(head);
  if (p.purpose) box.appendChild(el("p", "vx-small", p.purpose));
  const L = p.links;
  const used = [];
  if (L.incidents.length) used.push(["Incidents", L.incidents.map((c) => { const x = el("a", "vx-small", c); x.href = `#page=incidents&case=${encodeURIComponent(c)}`; return x; })]);
  if (L.services.length || L.flows.length) used.push(["On the map", [...L.flows, ...L.services].map((n) => {
    const x = el("a", "vx-small", n);
    x.href = n.startsWith("F-") ? `#page=architecture&filter=map&flow=${encodeURIComponent(n)}` : `#page=architecture&filter=map&sel=${encodeURIComponent(n)}`;
    return x;
  })]);
  if (L.physical.length) used.push(["Physical chains", L.physical.map((n) => el("span", "vx-small", n))]);
  if (L.roles.length) used.push(["Approval roles", L.roles.map((n) => el("span", "vx-small", n.replace(/-/g, " ")))]);
  if (L.conflicts.length) used.push(["Source conflicts", L.conflicts.map((n) => el("span", "vx-small", n))]);
  if (used.length) {
    const dl = el("dl", "vx-arch-kv");
    used.forEach(([k, nodes]) => { const dd = el("dd"); nodes.forEach((n, i) => { if (i) dd.append(", "); dd.appendChild(n); }); dl.append(el("dt", null, k), dd); });
    const u = panel("Used by", null);
    u.appendChild(dl);
    box.appendChild(u);
  }
  const st = panel(`${p.steps.length} steps`, "Owner, time limit, system and type are as written. Open a step for its actions and what to do when it fails.");
  const ol = el("ol", "vx-pb-steps");
  p.steps.forEach((s) => {
    const li = el("li", "vx-pb-step");
    const d = el("details");
    const sum = el("summary");
    sum.append(el("span", "vx-pb-n", `Step ${s.n}`), el("strong", null, ` ${s.title}`));
    if (s.decision) sum.appendChild(chip("decision", "decision"));
    sum.appendChild(el("span", "vx-small vx-muted", ` · ${s.owner || "no owner"} · ${s.sla || "no time limit"} · ${KIND[s.kind] || s.kind}`));
    d.appendChild(sum);
    if (s.system) d.appendChild(el("p", "vx-small", `System: ${s.system}`));
    if (s.actions.length) { const ul = el("ul", "vx-small"); s.actions.forEach((x) => ul.appendChild(el("li", null, x))); d.appendChild(ul); }
    if (s.failure) d.appendChild(el("p", "vx-small vx-callout", `If it fails: ${s.failure}`));
    li.appendChild(d);
    ol.appendChild(li);
  });
  st.appendChild(ol);
  box.appendChild(st);
  if (p.raci && p.raci.rows && p.raci.rows.length) {
    const r = panel("RACI", "Responsible, accountable, consulted and informed, as written.");
    r.appendChild(table(["Activity", ...p.raci.roles], p.raci.rows.map((row) => [row.activity, ...p.raci.roles.map((role, i) => row.cells[i] || "—")])));
    box.appendChild(r);
  }
  if (p.regulatory_lines && p.regulatory_lines.length) {
    const r = panel("Regulatory deadlines named in the playbook", "Quoted from the playbook. Where the governance reference routes the filing differently, the document checks say so.");
    const ul = el("ul", "vx-small");
    p.regulatory_lines.forEach((x) => ul.appendChild(el("li", null, x)));
    r.appendChild(ul);
    box.appendChild(r);
  }
  const c = panel("Document checks on this playbook", p.check_note);
  if (p.checks.length) c.appendChild(table(["Check", "Result", "Steps", "Detail"], p.checks.map((x) => [x.check.replace(/_/g, " ").toLowerCase(), chip(x.result), x.steps.join(", ") || "—", x.text])));
  else c.appendChild(el("p", "vx-small", "Every step names an owner and a time limit, and every automated step names its system."));
  box.appendChild(c);
}
function checks(out) {
  load(out, "/api/vietcex/baseline/playbooks/checks", (b, k) => {
    const s = k.summary;
    b.appendChild(panel(`${s.conflicts} conflicts (${s.high} high) · ${s.missing_procedures} missing procedures · ${s.structural_gaps} structural gaps`, k.note));
    const cp = panel("Where the sources disagree", "Each conflict quotes both sides and names what it affects on the map. The playbook evidence is located in the imported text.");
    k.conflicts.forEach((c) => {
      const box = el("div", "vx-pb-conflict");
      const h = el("p");
      h.append(el("strong", null, `${c.id} ${c.title} `), chip(c.severity));
      box.appendChild(h);
      const ul = el("ul", "vx-small");
      c.sides.forEach((sd) => ul.appendChild(el("li", null, `${sd.source}: ${sd.says}`)));
      box.appendChild(ul);
      if (c.evidence_count) box.appendChild(el("p", "vx-small vx-muted", `Found in the playbook text ${c.evidence_count} time(s), e.g. ${c.evidence_in_playbooks.slice(0, 3).map((e) => `${e.playbook}${e.step ? ` step ${e.step}` : ""}`).join(", ")}.`));
      box.appendChild(el("p", "vx-small", `Affects: ${c.affects.join(", ") || "—"}${c.decision ? ` · decision ${c.decision}` : ""}. ${c.resolution}`));
      cp.appendChild(box);
    });
    b.appendChild(cp);
    const rp = panel("Incident replay: which written step would have stopped it", "For each incident in the console, the playbook step that applies and what it would have done. These are readings of the procedures, not results from a system.");
    rp.appendChild(table(["Incident", "Step", "Reading", "Why"], k.replays.map((r) => {
      const step = r.step.playbook ? `${r.step.playbook} step ${r.step.n}: ${r.step.title}` : r.step.ref;
      return [r.incident, step, chip(r.finding, FINDING[r.finding] || r.finding), r.text];
    })));
    b.appendChild(rp);
    const mp = panel("Procedures the library does not have", "Situations the console's incidents run into for which no playbook exists.");
    mp.appendChild(table(["", "Missing procedure", "Why it matters", "Source"], k.missing_procedures.map((m) => [m.id, m.title, m.why, m.source])));
    b.appendChild(mp);
    const sp = panel("Structural checks", "Steps without an owner or time limit, automated steps without a system, and playbooks without a RACI table.");
    if (k.structural.length) sp.appendChild(table(["Playbook", "Check", "Steps", "Detail"], k.structural.map((x) => [`${x.playbook} ${x.title}`, x.check.replace(/_/g, " ").toLowerCase(), x.steps.join(", ") || "—", x.text])));
    else sp.appendChild(el("p", "vx-small", "No structural gaps."));
    if (k.quorum_rules.length) sp.appendChild(el("p", "vx-small", `Signing quorums named: ${k.quorum_rules.map((q) => `${q.rule} (${q.playbooks.join(", ")})`).join("; ")}.`));
    b.appendChild(sp);
  });
}
function roles(out, d) {
  const r = panel("Approval roles", "Who approves what under the playbooks and the governance reference. The console's approval chains use these roles.");
  r.appendChild(table(["Role", "Approves", "Playbooks"], d.roles.map((x) => [x.name, x.approves.join("; "), x.playbooks.join(", ") || "governance reference only"])));
  out.appendChild(r);
  const g = panel("Regulator routing", `${d.routing.source}. ${d.routing.parallel}`);
  g.appendChild(table(["Route", "Recipient", "Report", "Clock", "Basis"], d.routing.routes.map((x) => [x.id, x.recipient, x.subject, x.clock, x.basis])));
  out.appendChild(g);
  const ref = panel("Reference documents", "Read for the checks; originals stay in the operations library.");
  ref.appendChild(table(["Document", "Status", "Available"], d.references.map((x) => [x.id, x.status, x.available ? "yes" : "no"])));
  out.appendChild(ref);
}
