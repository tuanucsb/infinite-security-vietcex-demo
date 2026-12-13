import { request } from "./api.js";
import { S } from "./state.js";
import { el, btn, clear, svg, errorBox, announce } from "./util.js";
import { panel, table } from "./ui.js";
const VIEWS = [
  { id: "reference", label: "Reference architecture", lede: "What the supplied design documents describe. Open decisions stay on the components they affect." },
  { id: "modeled", label: "Modeled architecture", lede: "What Infinite Security represents and checks. Described components with no model stay visible as gaps." },
  { id: "inventory", label: "Inventory comparison", lede: "What the selected inventory snapshot supports and where it differs. The snapshot is synthetic; partner internals stay unknown without partner evidence." },
];
const OVERLAYS = [
  { id: "", label: "No overlay" },
  { id: "flows", label: "Data flows" },
  { id: "trust", label: "Trust and residency" },
  { id: "controls", label: "Control coverage" },
  { id: "config", label: "Configuration differences" },
  { id: "attack", label: "Attack path" },
];
const WORDS = {
  reference_defined: "reference-defined", modeled: "modeled", checked_on_fixtures: "checked on fixtures", partly_checked_on_fixtures: "partly checked on fixtures",
  control_checked_on_fixtures: "checked on fixtures", control_available: "control available · test result not linked", described_not_modeled: "described, not modeled",
  unresolved: "unresolved", missing: "missing", product_layer: "product layer", not_production_validated: "not production-validated", validated: "production-validated",
  synthetic_inventory: "synthetic inventory", partner_scoped: "partner-scoped", not_observed: "not observed", pending_validation: "pending validation",
  test_defined_result_not_linked: "test defined · result not linked", both: "both endpoints seen", source_only: "source only", destination_only: "destination only",
  none: "neither endpoint seen", not_applicable: "not inventoried", passed: "passed", failed: "failed", not_run: "not run", no_snapshot: "no snapshot",
  matched: "matched", count_drift: "count drift", config_drift: "configuration drift", stale: "stale", not_covered: "not covered", unknown: "unknown",
  not_countable: "not countable", procedure_defined: "procedure-defined",
};
const pbLink = (id, label) => { const a = el("a", "vx-small", label || id); a.href = `#page=architecture&filter=playbooks&pb=${encodeURIComponent(id)}`; return a; };
const word = (v) => WORDS[v] || String(v).replace(/_/g, " ");
const KIND = { data_flow: "data flow", partner_interface: "partner interface", permitted_contract: "permitted contract", shared_infrastructure: "shared infrastructure",
  privileged_access: "privileged access", ceremony: "ceremony (no network path)", deployment: "deployment" };
const TONE = { checked_on_fixtures: "ok", passed: "ok", matched: "ok", control_checked_on_fixtures: "ok", failed: "danger", missing: "danger",
  count_drift: "warn", config_drift: "warn", stale: "warn", not_covered: "warn", unresolved: "warn", control_available: "warn", partly_checked_on_fixtures: "warn",
  high: "danger", medium: "warn", low: "muted" };
const tag = (v, label) => el("span", `vx-outcome vx-outcome-${TONE[v] || "muted"}`, label || word(v));
const KEYS = ["view", "ov", "sel", "flow", "threat", "scenario"];
function readHash() {
  const a = S.arch || {};
  return { view: VIEWS.some((v) => v.id === a.view) ? a.view : "modeled", ov: a.ov || "", sel: a.sel || "", flow: a.flow || "",
           threat: a.threat || "", scenario: a.scenario || "baseline" };
}
function writeHash(st) {
  const p = new URLSearchParams({ page: "architecture", filter: "map" });
  S.arch = {};
  for (const k of KEYS) if (st[k] && !(k === "view" && st[k] === "modeled") && !(k === "scenario" && st[k] === "baseline")) { p.set(k, st[k]); S.arch[k] = st[k]; }
  history.replaceState(null, "", `#${p.toString()}`);
}
export function render(box) {
  const st = readHash();
  const top = el("div");
  const body = el("div");
  box.append(top, body);
  const load = async () => {
    clear(body).appendChild(el("p", "vx-muted", "Loading the architecture…"));
    try {
      const d = await request(`/api/vietcex/baseline/architecture?scenario=${encodeURIComponent(st.scenario)}`);
      clear(body);
      draw(body, d, st, load);
    } catch (e) {
      clear(body).appendChild(errorBox(e, load));
    }
  };
  load();
}
function header(d, st, reload) {
  const h = d.header;
  const p = el("div", "vx-arch-head");
  const facts = el("div", "vx-arch-facts");
  const fact = (k, v) => { const f = el("div", "vx-arch-fact"); f.append(el("span", "vx-eyebrow", k), v instanceof Node ? v : el("span", null, v)); facts.appendChild(f); };
  const SHORT = { HLA: "HLA", SIZING: "Sizing", POLICY: "Requirements", MODEL: "Model", THREATS: "Threats" };
  const ref = el("span");
  ref.textContent = h.reference.map((r) => `${SHORT[r.id] || r.id} ${r.version}`).join(" · ");
  ref.title = h.reference.map((r) => `${r.label} ${r.version}`).join("\n");
  fact("Reference versions", ref);
  fact("Data basis", `${h.data_basis}${h.inventory_snapshot ? ` · ${h.inventory_snapshot.label}` : ""}`);
  const scen = el("select", "vx-select");
  scen.setAttribute("aria-label", "Planning scenario");
  h.scenarios.forEach((v) => { const o = el("option", null, v.replace("_", " ")); o.value = v; o.selected = v === h.scenario; scen.appendChild(o); });
  scen.addEventListener("change", () => { st.scenario = scen.value; writeHash(st); reload(); });
  fact("Planning scenario", scen);
  const c = d.counts;
  fact("Scope", `${c.groups.n} groups · ${c.services.n} services · ${c.populations.n} planning populations (not resources) · ${c.boundaries.n} boundaries · ${c.flows.n} flows`);
  const dec = el("details", "vx-arch-decs");
  dec.appendChild(el("summary", null, `${h.open_decisions.length} open, none approved`));
  h.open_decisions.forEach((x) => dec.appendChild(el("span", "vx-arch-dec", `${x.id} ${x.title}`)));
  fact("Design decisions", dec);
  const runs = h.fixture_runs;
  const passed = runs.filter((r) => r.result === "passed").length;
  const val = el("span", null, `${h.production_validated} production-validated · ${passed} of ${runs.length} fixture runs passed`);
  val.title = "Fixture runs use synthetic inputs and never count as production validation.";
  fact("Validation", val);
  p.appendChild(facts);
  return p;
}
function draw(box, d, st, reload) {
  box.appendChild(header(d, st, reload));
  const G = Object.fromEntries(d.groups.map((g) => [g.id, g]));
  const SV = Object.fromEntries(d.services.map((s) => [s.id, s]));
  const groupOf = (id) => (SV[id] ? SV[id].group : id);
  const bar = el("div", "vx-arch-bar");
  const viewSeg = el("div", "vx-seg");
  viewSeg.setAttribute("role", "group");
  viewSeg.setAttribute("aria-label", "View");
  VIEWS.forEach((v) => {
    const b = btn(v.label, "vx-seg-btn", () => { st.view = v.id; writeHash(st); paint(); });
    b.dataset.view = v.id;
    viewSeg.appendChild(b);
  });
  const ov = el("select", "vx-select");
  ov.setAttribute("aria-label", "Overlay");
  OVERLAYS.forEach((o) => { const x = el("option", null, o.label); x.value = o.id; ov.appendChild(x); });
  ov.value = st.ov;
  const thr = el("select", "vx-select");
  thr.setAttribute("aria-label", "Attack path");
  d.attacks.forEach((a) => { const x = el("option", null, `${a.id} ${a.title}`); x.value = a.id; thr.appendChild(x); });
  thr.value = st.threat || d.attacks[0].id;
  const flow = el("select", "vx-select");
  flow.setAttribute("aria-label", "Business flow");
  [{ id: "", name: "No business flow" }, ...d.flows].forEach((f) => { const x = el("option", null, f.name); x.value = f.id; flow.appendChild(x); });
  flow.value = st.flow;
  ov.addEventListener("change", () => { st.ov = ov.value; if (st.ov === "attack" && !st.threat) st.threat = thr.value; writeHash(st); paint(); });
  thr.addEventListener("change", () => { st.threat = thr.value; writeHash(st); paint(); });
  flow.addEventListener("change", () => { st.flow = flow.value; writeHash(st); paint(); });
  const lab = (t, n) => { const l = el("label", "vx-small vx-arch-ctl"); l.append(el("span", null, t), n); return l; };
  bar.append(viewSeg, lab("Overlay", ov), lab("Threat", thr), lab("Business flow", flow));
  box.appendChild(bar);
  const viewLede = el("p", "vx-small vx-muted");
  box.appendChild(viewLede);
  const grid = el("div", "vx-arch-grid");
  const mapBox = el("div", "vx-arch-map");
  const side = el("aside", "vx-arch-inspector");
  side.setAttribute("aria-label", "Selected component");
  side.setAttribute("aria-live", "polite");
  grid.append(mapBox, side);
  box.appendChild(grid);
  const below = el("div");
  box.appendChild(below);
  const select = (id) => { st.sel = id; writeHash(st); paint(); inspect(side, id, st, act); };
  const act = { select, showAttack: (tid) => { st.ov = "attack"; st.threat = tid; ov.value = "attack"; thr.value = tid; writeHash(st); paint(); } };
  function paint() {
    viewSeg.querySelectorAll("button").forEach((b) => { const on = b.dataset.view === st.view; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
    thr.parentNode.hidden = st.ov !== "attack";
    viewLede.textContent = VIEWS.find((v) => v.id === st.view).lede;
    clear(mapBox).appendChild(map(d, st, select, groupOf));
    clear(below);
    if (st.flow) below.appendChild(flowSteps(d.flows.find((f) => f.id === st.flow), select, SV, G));
    if (st.ov === "attack") below.appendChild(attackBox(d.attacks.find((a) => a.id === st.threat) || d.attacks[0], select));
    const gsel = st.sel && (G[st.sel] ? st.sel : SV[st.sel] ? SV[st.sel].group : "");
    if (gsel) below.appendChild(servicesOf(G[gsel], SV, st, select));
    below.appendChild(physical(d, select));
    below.appendChild(rolesPanel(d));
    below.appendChild(productLayer(d, select));
    below.appendChild(listView(d, st, select));
    if (st.view === "inventory") below.appendChild(populationIndex(d, st, select));
    below.appendChild(el("p", "vx-small vx-muted", `${d.model_note} ${d.model_result_note}`));
  }
  paint();
  if (st.sel) inspect(side, st.sel, st, act);
  else side.appendChild(el("p", "vx-muted", "Select a component, a line or a flow step to see its purpose, placement, sources, modeled behaviour, configuration, controls, test evidence and gaps."));
}
function map(d, st, select, groupOf) {
  const L = d.layout;
  const [W, H] = L.canvas;
  const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "vx-arch-svg", role: "group", "aria-label": "Architecture map" });
  const PLACE_LABEL = { internet: "Internet · outside both organisations", sg: "Singapore · AWS ap-southeast-1", vn: "Vietnam", is: "Infinite Security · observation and decision layer" };
  const ORG_LABEL = { partner: "Partner organisation (administratively separate)", venture: "Venture organisation",
    "hanoi-lz": "Hanoi Local Zone · parent region ap-southeast-1 · venture", "vault-site": "Vault site · offline, not AWS", "ops-site": "Operator sites" };
  const trust = st.ov === "trust";
  Object.entries(L.places).forEach(([id, [x, y, w, h]]) => {
    s.appendChild(svg("rect", { x, y, width: w, height: h, rx: 10, class: `vx-arch-place vx-arch-place-${id}${trust ? " is-trust" : ""}` }));
    s.appendChild(svg("text", { x: x + 12, y: y + 20, class: "vx-arch-place-label" }, PLACE_LABEL[id] || id));
  });
  Object.entries(L.orgs).forEach(([id, [x, y, w, h]]) => {
    s.appendChild(svg("rect", { x, y, width: w, height: h, rx: 8, class: `vx-arch-org vx-arch-org-${id}` }));
    s.appendChild(svg("text", { x: x + 10, y: y + 18, class: "vx-arch-org-label" }, ORG_LABEL[id] || id));
  });
  const G = Object.fromEntries(d.groups.map((g) => [g.id, g]));
  const flowSel = st.flow ? d.flows.find((f) => f.id === st.flow) : null;
  const flowGroups = flowSel ? flowSel.steps.map((x) => x.group) : [];
  const flowRels = flowSel ? new Set(flowSel.steps.map((x) => x.relation).filter(Boolean)) : new Set();
  const attack = st.ov === "attack" ? (d.attacks.find((a) => a.id === st.threat) || d.attacks[0]) : null;
  const selGroup = st.sel ? groupOf(st.sel) : "";
  const shown = (r) => {
    if (st.ov === "flows") return ["data_flow", "partner_interface", "permitted_contract"].includes(r.kind);
    if (st.ov === "trust") return r.crosses_owner || r.crosses_country;
    if (st.ov === "controls") return !!r.boundary;
    return true;
  };
  const pairs = {};
  d.relations.forEach((r) => { const k = [r.from, r.to].sort().join("|"); (pairs[k] = pairs[k] || []).push(r.id); });
  const center = (id) => { const [x, y, w, h] = L.groups[id]; return [x + w / 2, y + h / 2]; };
  const clip = (id, [px, py], [qx, qy]) => {
    const [x, y, w, h] = L.groups[id];
    const cx = x + w / 2, cy = y + h / 2, dx = qx - px, dy = qy - py;
    const t = Math.min(dx ? (w / 2) / Math.abs(dx) : Infinity, dy ? (h / 2) / Math.abs(dy) : Infinity);
    return [cx + dx * t, cy + dy * t];
  };
  const relLayer = svg("g", { class: "vx-arch-rels" });
  d.relations.forEach((r) => {
    if (!L.groups[r.from] || !L.groups[r.to]) return;
    const k = [r.from, r.to].sort().join("|");
    const idx = pairs[k].indexOf(r.id), n = pairs[k].length;
    let [ax, ay] = center(r.from), [bx, by] = center(r.to);
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const off = (idx - (n - 1) / 2) * 10;
    const ox = (-(by - ay) / len) * off, oy = ((bx - ax) / len) * off;
    ax += ox; ay += oy; bx += ox; by += oy;
    const [sx, sy] = clip(r.from, [ax, ay], [bx, by]);
    const [ex, ey] = clip(r.to, [bx, by], [ax, ay]);
    const cls = ["vx-arch-rel", `vx-arch-rel-${r.kind}`];
    if (r.dashed) cls.push("is-dashed");
    if (!shown(r)) cls.push("is-faded");
    if (attack) cls.push(attack.relations.includes(r.id) ? "is-attack" : "is-faded");
    else if (flowSel) cls.push(flowRels.has(r.id) ? "is-flow" : "is-faded");
    if (st.sel === r.id) cls.push("is-selected");
    const g = svg("g", { class: cls.join(" "), tabindex: 0, role: "button",
      "aria-label": `${r.id} ${r.label}, ${KIND[r.kind] || r.kind}${r.boundary ? `, boundary ${r.boundary}` : ""}` });
    g.appendChild(svg("title", {}, `${r.id} · ${r.label} · ${KIND[r.kind] || r.kind}${r.boundary ? ` · ${r.boundary}: ${word(r.assessment_state)}` : ""}`));
    g.appendChild(svg("line", { x1: sx, y1: sy, x2: ex, y2: ey, class: "vx-arch-hit" }));
    g.appendChild(svg("line", { x1: sx, y1: sy, x2: ex, y2: ey, class: "vx-arch-line", "marker-end": r.kind === "shared_infrastructure" ? "" : "url(#vx-arch-arrow)" }));
    const mx = (sx + ex) / 2, my = (sy + ey) / 2;
    let tagText = "";
    if (st.ov === "controls" && r.boundary) tagText = `${r.boundary} · ${word(r.assessment_state)}`;
    else if (st.ov === "trust" && shown(r)) tagText = [r.crosses_country ? `${r.from_country}→${r.to_country}` : "", r.crosses_owner ? "crosses organisation" : ""].filter(Boolean).join(" · ");
    else if (r.boundary && !st.ov) tagText = r.boundary;
    else if (attack && attack.relations.includes(r.id)) tagText = `${attack.id} on ${r.boundary}`;
    if (tagText) {
      const t = svg("text", { x: mx, y: my - 4, class: "vx-arch-rel-label", "text-anchor": "middle" }, tagText);
      g.appendChild(t);
    }
    const go = () => { select(r.id); };
    g.addEventListener("click", go);
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    relLayer.appendChild(g);
  });
  const defs = svg("defs", {});
  const mk = svg("marker", { id: "vx-arch-arrow", viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" });
  mk.appendChild(svg("path", { d: "M0,0 L10,5 L0,10 z", class: "vx-arch-arrowhead" }));
  defs.appendChild(mk);
  s.appendChild(defs);
  s.appendChild(relLayer);
  if (st.ov === "controls") {
    const run = (d.product.relations.find((x) => x.kind === "runs_fixture_check") || { targets: [] }).targets;
    run.forEach((t) => {
      if (!L.groups[t]) return;
      const [x, y, w] = L.groups[t];
      const [ix, iy, iw] = L.groups["infinite-security"];
      s.appendChild(svg("line", { x1: ix + iw / 2, y1: iy, x2: x + w / 2, y2: y + 80, class: "vx-arch-product-link" }));
    });
  }
  d.groups.forEach((g) => {
    if (!L.groups[g.id]) return;
    const [x, y, w, h] = L.groups[g.id];
    const cls = ["vx-arch-node", `vx-arch-node-${g.physical}`];
    if (g.model === "described_not_modeled" && st.view === "modeled") cls.push("is-gap");
    if (st.ov === "config" && g.inventory.differences) cls.push("is-diff");
    if (attack) cls.push(attack.groups.includes(g.id) ? "is-attack" : "is-faded");
    else if (flowSel) cls.push(flowGroups.includes(g.id) ? "is-flow" : "is-faded");
    if (selGroup === g.id) cls.push("is-selected");
    const n = svg("g", { class: cls.join(" "), tabindex: 0, role: "button", "aria-label": `${g.name}. ${lineFor(g, st.view, st.ov)}` });
    n.appendChild(svg("rect", { x, y, width: w, height: h, rx: 7 }));
    const names = wrap(g.short || g.name, Math.floor((w - 24) / 8.4), h > 60 ? 2 : 1);
    names.forEach((ln, i) => n.appendChild(svg("text", { x: x + 10, y: y + 22 + i * 19, class: "vx-arch-node-name" }, ln)));
    const sub = lineFor(g, st.view, st.ov);
    const top = y + 24 + names.length * 18;
    wrap(sub, Math.floor((w - 20) / 7.6), Math.max(1, Math.floor((y + h - top + 8) / 16))).forEach((ln, i) =>
      n.appendChild(svg("text", { x: x + 10, y: top + i * 16, class: "vx-arch-node-sub" }, ln)));
    if (flowSel) {
      const nums = flowSel.steps.map((sp, i) => (sp.group === g.id ? i + 1 : null)).filter(Boolean);
      if (nums.length) {
        n.appendChild(svg("circle", { cx: x + w - 14, cy: y + 14, r: 11, class: "vx-arch-step-dot" }));
        n.appendChild(svg("text", { x: x + w - 14, y: y + 18, "text-anchor": "middle", class: "vx-arch-step-num" }, nums.join(",").slice(0, 5)));
      }
    }
    const go = () => select(g.id);
    n.addEventListener("click", go);
    n.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
    s.appendChild(n);
  });
  const wrapDiv = el("div", "vx-arch-svgwrap");
  wrapDiv.appendChild(s);
  const key = el("p", "vx-small vx-muted vx-arch-key",
    "Outer boxes are places (country, AWS region or zone, offline site); inner boxes are the organisation that administers them. Solid arrows are data flows or interfaces; dashed lines are privileged access, deployment, ceremony or shared infrastructure, which are not ordinary data flows. A line is drawn from the cited document; it is not proof that it is deployed.");
  wrapDiv.appendChild(key);
  return wrapDiv;
}
function lineFor(g, view, ov) {
  if (ov === "config") {
    if (!g.inventory.populations) return "no populations";
    return g.partner_scoped && !g.inventory.seen ? "partner-scoped: unknown" : `${g.inventory.differences} difference(s)`;
  }
  if (view === "reference") {
    const src = (g.sources || []).map((x) => `${x.source} ${x.ref}`).slice(0, 2).join(" · ");
    return [src ? (g.sources[0].source + " " + g.sources[0].ref) : "no source", g.decisions.length ? `${g.decisions.join(", ")} open` : ""].filter(Boolean).join(" · ");
  }
  if (view === "inventory") {
    if (!g.inventory.populations) return g.physical === "offline" ? "offline: no cloud inventory" : "no populations";
    if (g.partner_scoped && !g.inventory.seen) return `${g.inventory.populations} populations · partner-scoped`;
    return `${g.inventory.seen}/${g.inventory.populations} seen · ${g.inventory.differences} diff.`;
  }
  if (g.model === "product_layer") return "observation and decision layer";
  const checks = g.badges.find((b) => b.dim === "checks");
  const m = checks ? checks.value.match(/^(\d+) of (\d+)/) : null;
  return [m ? `${m[1]}/${m[2]} boundaries checked` : word(g.model), `${g.services.length} services`].join(" · ");
}
function wrap(text, width, maxLines) {
  const words = String(text).split(" ");
  const lines = [];
  let cur = "";
  words.forEach((w) => {
    if ((cur + " " + w).trim().length > width && cur) { lines.push(cur); cur = w; } else cur = (cur + " " + w).trim();
  });
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { const keep = lines.slice(0, maxLines); keep[maxLines - 1] = keep[maxLines - 1].replace(/.{0,2}$/, "…"); return keep; }
  return lines;
}
function servicesOf(g, SV, st, select) {
  const p = panel(`Services in ${g.name}`, `${g.owner.name || "Owner unstated"} · ${g.place.path.join(" › ") || g.place.name}${g.owner.basis ? `. ${g.owner.basis}` : ""}`);
  const list = el("div", "vx-arch-cards");
  g.services.forEach((sid) => {
    const s = SV[sid];
    const c = btn("", `vx-arch-card${st.sel === sid ? " is-selected" : ""}`, () => select(sid));
    c.append(el("strong", null, s.name), el("span", "vx-small", s.purpose));
    const badges = el("span", "vx-row");
    s.badges.forEach((b) => badges.appendChild(tag(b.value, b.dim === "checks" || b.dim === "configuration" || b.dim === "decision" ? b.value : word(b.value))));
    if (s.populations.length) badges.appendChild(el("span", "vx-small vx-muted", `${s.populations.length} planning population(s)`));
    c.appendChild(badges);
    list.appendChild(c);
  });
  p.appendChild(list);
  return p;
}
function flowSteps(f, select, SV, G) {
  const p = panel(f.name, "Each step says whether the reference documents define it, the product models it, a recorded fixture run checks it, or it is missing. A path is never completed from domain names alone.");
  const ol = el("ol", "vx-arch-steps");
  f.steps.forEach((s) => {
    const li = el("li");
    const name = SV[s.node] ? SV[s.node].name : (G[s.node] ? G[s.node].name : s.node);
    li.append(btn(name, "vx-linkbtn", () => select(s.node)), el("span", "vx-small", ` ${s.label}`));
    if (s.relation) li.appendChild(btn(s.relation, "vx-linkbtn vx-small", () => select(s.relation)));
    li.appendChild(tag(s.state));
    if (s.answer) li.appendChild(el("span", "vx-small vx-muted", ` ${s.answer}`));
    else if (s.gap) li.appendChild(el("span", "vx-small vx-muted", ` ${s.gap}`));
    ol.appendChild(li);
  });
  p.appendChild(ol);
  if (f.procedure && f.procedure.steps.length) {
    const pr = el("div", "vx-arch-proc");
    const h = el("p", "vx-small");
    h.append("Operating procedure: ", pbLink(f.procedure.playbook, `${f.procedure.playbook} ${f.procedure.title}`), f.procedure.version ? ` v${f.procedure.version}` : "",
      ` · ${f.procedure.steps.length} written steps. The procedure says what people and systems should do; the steps above say what the product models.`);
    pr.appendChild(h);
    pr.appendChild(table(["Step", "What", "Owner", "Time limit"], f.procedure.steps.map((x) => [x.n, x.title, x.owner || "—", x.sla || "—"])));
    p.appendChild(pr);
  }
  return p;
}
function rolesPanel(d) {
  const p = panel("People who approve, and where", "Approval roles from the operating playbooks and the governance reference, with the services their playbooks govern. Names of individuals are not modeled.");
  p.appendChild(table(["Role", "Approves", "Services governed", "Playbooks"], (d.roles || []).map((r) => {
    const pbs = el("span");
    r.playbooks.forEach((id, i) => { if (i) pbs.append(", "); pbs.appendChild(pbLink(id)); });
    if (!r.playbooks.length) pbs.textContent = "governance reference only (no playbook)";
    return [r.name, r.approves.join("; "), r.services.join(", ") || "—", pbs];
  })));
  if ((d.playbook_conflicts || []).length) {
    p.appendChild(el("h3", "vx-h3", "Where the written procedures and the architecture disagree"));
    p.appendChild(table(["", "Conflict", "Severity", "Affects"], d.playbook_conflicts.map((c) => [c.id, c.title, tag(c.severity), c.affects.join(", ") || "—"])));
    const a = el("a", "vx-small", "All document checks");
    a.href = "#page=architecture&filter=playbooks&pbv=checks";
    p.appendChild(a);
  }
  return p;
}
function attackBox(a, select) {
  const p = panel(`${a.id} · ${a.title}`, "Attack overlay: the attack is drawn on the boundary it crosses, separately from the permitted flow it abuses. Paths are model results; they do not prove the real enforcement point cannot be bypassed.");
  p.appendChild(table(["", ""], [
    ["Boundary", a.boundary], ["Relations", a.relations.join(", ") || "none drawn"], ["State", word(a.state)],
    ["Enforcement point", a.enforcement.join("; ")], ["Test runs", a.test_runs.map((r) => `${r.id} ${word(r.result)} (${r.cases_passed}/${r.cases})`).join("; ") || "none linked"],
    ["Unknown", a.unknowns.join("; ") || "—"],
  ]));
  const row = el("div", "vx-row");
  a.relations.forEach((r) => row.appendChild(btn(`Open ${r}`, "vx-btn vx-btn-small", () => select(r))));
  p.appendChild(row);
  return p;
}
function physical(d, select) {
  const p = panel("Physical endpoints and their roles", "Devices are architecture, not only test scenarios. Each chain runs from the device to the service it can reach. Facilities records are evidence relationships, not network arrows.");
  d.physical.forEach((c) => {
    const row = el("div", "vx-arch-chain");
    row.appendChild(el("strong", "vx-small", c.name));
    const seq = el("div", "vx-arch-chainseq");
    c.chain.forEach((x, i) => {
      if (i) seq.appendChild(el("span", "vx-arch-chainrel", `→ ${c.chain[i - 1].rel || ""} →`));
      const b = btn(`${x.role}${x.device ? ` (${x.device})` : ""}`, "vx-arch-chip", () => select(x.node));
      if (x.gap) b.title = x.gap;
      seq.appendChild(b);
      if (x.gap) seq.appendChild(el("span", "vx-small vx-muted", `gap: ${x.gap}`));
    });
    row.appendChild(seq);
    const steps = (c.procedure || []).filter(Boolean);
    if (steps.length) {
      const pr = el("p", "vx-small vx-muted");
      pr.append("Procedure: ");
      steps.forEach((x, i) => { if (i) pr.append(" · "); pr.append(pbLink(x.playbook, `${x.playbook} step ${x.n}`), ` ${x.title}`); });
      row.appendChild(pr);
    }
    p.appendChild(row);
  });
  return p;
}
function productLayer(d, select) {
  const p = panel("Where Infinite Security sits", "A separate observation and decision layer. Each relationship type is named; none is inline enforcement in this environment.");
  const L = { evaluates_imported_evidence: "Evaluates imported evidence", runs_fixture_check: "Runs a fixture check", proposes_response: "Proposes a response",
    enforces_at: "Enforces at" };
  p.appendChild(table(["Relationship", "On", "What it means"], d.product.relations.map((r) => {
    const on = el("span");
    if (!r.targets.length) on.appendChild(el("span", "vx-muted", "nothing"));
    r.targets.forEach((t) => on.appendChild(btn(t, "vx-linkbtn vx-small", () => select(t))));
    return [L[r.kind] || r.kind, on, r.what];
  })));
  return p;
}
function listView(d, st, select) {
  const det = el("details", "vx-disclosure");
  det.appendChild(el("summary", null, "List view of all components (keyboard and screen-reader alternative to the map)"));
  det.appendChild(table(["Component", "Organisation", "Place", "Services", "Assessment"], d.groups.map((g) => {
    const name = btn(g.name, "vx-linkbtn", () => select(g.id));
    const b = el("span", "vx-row");
    g.badges.forEach((x) => b.appendChild(tag(x.value, ["checks", "configuration", "decision"].includes(x.dim) ? x.value : word(x.value))));
    return [name, g.owner.name || "unstated", g.place.path.join(" › ") || g.place.name, String(g.services.length), b];
  })));
  const rel = el("details", "vx-disclosure");
  rel.appendChild(el("summary", null, `All ${d.relations.length} relations`));
  rel.appendChild(table(["ID", "Relation", "From → to", "Kind", "Boundary", "State"], d.relations.map((r) =>
    [btn(r.id, "vx-linkbtn", () => select(r.id)), r.label, `${r.from} → ${r.to}`, KIND[r.kind] || r.kind, r.boundary || "—", word(r.assessment_state)])));
  const wrapDiv = el("div");
  wrapDiv.append(det, rel);
  return wrapDiv;
}
function populationIndex(d, st, select) {
  const p = panel(`All ${d.counts.populations.n} planning populations`, "Grouped by service, including matched ones. A population is a planned group of resources (for example 12 instances), not one resource. Status comes from the selected synthetic snapshot.");
  const q = el("input", "vx-input");
  q.type = "search";
  q.placeholder = "Search populations, services or components";
  q.setAttribute("aria-label", "Search populations");
  const out = el("div");
  const rows = d.services.flatMap((s) => s.populations.map((pid) => ({ s, pid })));
  const drawRows = () => {
    const t = q.value.trim().toLowerCase();
    const hit = rows.filter(({ s, pid }) => !t || pid.includes(t) || s.name.toLowerCase().includes(t) || s.group.includes(t));
    clear(out).appendChild(table(["Service", "Population", "Group"], hit.map(({ s, pid }) =>
      [btn(s.name, "vx-linkbtn", () => select(s.id)), el("code", null, pid), s.group])));
    out.appendChild(el("p", "vx-small vx-muted", `${hit.length} of ${rows.length} shown. Open a service to see expected and observed configuration.`));
  };
  q.addEventListener("input", drawRows);
  p.append(q, out);
  drawRows();
  return p;
}
async function inspect(side, id, st, act) {
  const select = act.select;
  clear(side).appendChild(el("p", "vx-muted", "Loading…"));
  let x;
  try {
    x = await request(`/api/vietcex/baseline/architecture/inspect?id=${encodeURIComponent(id)}&scenario=${encodeURIComponent(st.scenario)}`);
  } catch (e) {
    clear(side).appendChild(errorBox(e));
    return;
  }
  clear(side);
  const head = el("div", "vx-arch-ihead");
  head.append(el("span", "vx-eyebrow", x.kind === "relation" ? `Relation ${x.id}` : x.kind === "service" ? `Service · ${x.placement.group_name}` : "Component group"),
    el("h3", "vx-h3", x.name));
  const badges = el("div", "vx-row");
  x.badges.forEach((b) => badges.appendChild(tag(b.value, ["checks", "configuration", "decision"].includes(b.dim) ? b.value : word(b.value))));
  head.appendChild(badges);
  side.appendChild(head);
  const sec = (title, n) => { const s = el("section", "vx-arch-isec"); s.append(el("h4", "vx-h4", title), n); side.appendChild(s); return s; };
  const kv = (rows) => {
    const dl = el("dl", "vx-arch-kv");
    rows.filter((r) => r[1] !== undefined && r[1] !== null && r[1] !== "").forEach(([k, v]) => dl.append(el("dt", null, k), v instanceof Node ? (() => { const dd = el("dd"); dd.appendChild(v); return dd; })() : el("dd", null, v)));
    return dl;
  };
  sec("1. Purpose", el("p", "vx-small", x.purpose));
  const pl = x.placement;
  if (x.kind === "relation") {
    sec("2. Placement", kv([["From → to", `${pl.from} → ${pl.to}`], ["Kind", KIND[pl.relation_kind] || pl.relation_kind],
      ["Crosses country", pl.crosses_country ? `yes (${pl.from_country} → ${pl.to_country})` : "no"], ["Crosses organisation", pl.crosses_owner ? "yes" : "no"]]));
  } else {
    sec("2. Placement", kv([["Workload", pl.workload || "—"], ["Organisation", pl.owner.name || "unstated"], ["Owner basis", pl.owner.basis],
      ["Place", pl.place.path.join(" › ") || pl.place.name], ["Country", pl.place.country || "—"], ["Place basis", pl.place_basis], ["Physical class", pl.physical],
      ["Note", pl.place.note]]));
  }
  sec("3. Source documents", x.sources.length ? el("p", "vx-small", x.sources.map((s) => `${s.source} ${s.ref}`).join(" · ")) : el("p", "vx-small vx-muted", "No source document cited."));
  const mb = x.modeled_behavior;
  const mbn = el("div");
  mbn.appendChild(el("p", "vx-small", `State: ${word(mb.state)}`));
  if (mb.boundaries && mb.boundaries.length) {
    mbn.appendChild(table(["Boundary", "State", "Endpoints", "Enforcement"], mb.boundaries.map((b) => [`${b.id} ${b.name}`, word(b.state), word(b.endpoint_coverage), b.enforcement.join("; ")])));
  }
  if (mb.boundary) {
    const t = mb.boundary.tracking;
    mbn.appendChild(kv([
      ["Control available", t.control_available ? "yes" : "no"], ["Test defined", t.test_defined ? "yes" : "no"],
      ["Test runs recorded", t.test_runs.length ? t.test_runs.map((r) => `${r.id} ${word(r.result)}`).join("; ") : "none"],
      ["Endpoint inventory", `source ${word(t.endpoint_coverage.source)}, destination ${word(t.endpoint_coverage.destination)}`],
      ["Flow configuration observed", t.flow_configuration_observed ? "yes" : "no"],
      ["Enforcement exercised in production", t.enforcement_exercised.length ? "yes" : "no"]]));
  }
  if (mb.services && mb.services.length) {
    const r = el("div", "vx-row");
    mb.services.forEach((sid) => r.appendChild(btn(sid, "vx-arch-chip", () => select(sid))));
    mbn.append(el("p", "vx-small", "Services (expand):"), r);
  }
  if (mb.flows && mb.flows.length) mbn.appendChild(el("p", "vx-small", `In flows: ${mb.flows.map((f) => f.name).join("; ")}`));
  if (mb.physical && mb.physical.length) mbn.appendChild(el("p", "vx-small", `Physical chains: ${mb.physical.map((f) => f.name).join("; ")}`));
  if (mb.devices && mb.devices.length) mbn.appendChild(el("p", "vx-small", `Devices: ${mb.devices.join(", ")}`));
  const ne = el("details", "vx-disclosure");
  ne.append(el("summary", null, "Not evaluated by the model"), el("p", "vx-small", (mb.not_evaluated || []).join(" ")));
  mbn.appendChild(ne);
  sec("4. Modeled behaviour", mbn);
  const cfg = x.configuration;
  const cn = el("div");
  if (cfg.populations) {
    if (!cfg.populations.length) cn.appendChild(el("p", "vx-small vx-muted", "No planning population: nothing in the sizing workbook covers this component."));
    else {
      cn.appendChild(el("p", "vx-small", `Scenario ${cfg.scenario.replace("_", " ")} · ${cfg.summary.populations} planning population(s) · ${cfg.summary.seen} seen · ${cfg.summary.differences} difference(s)${cfg.snapshot ? ` · ${cfg.snapshot}` : ""}`));
      cn.appendChild(table(["Population", "Expected", "Observed", "Status", "Why", "Cell"], cfg.populations.map((p) => [
        `${p.component}${p.instance_class ? ` (${p.instance_class})` : ""}`, p.expected == null ? "—" : `${p.expected} ${p.unit || ""}`.trim(),
        p.observed == null ? "—" : String(p.observed), tag(p.status), (p.reasons || []).join("; ") || "—", !p.cell ? "—" : typeof p.cell === "object" ? `${p.cell.sheet || ""} ${p.cell.range || p.cell.row || ""}`.trim() : String(p.cell)])));
    }
  } else if (cfg.endpoint_coverage) {
    cn.appendChild(el("p", "vx-small", `Endpoints: source ${word(cfg.endpoint_coverage.source)}, destination ${word(cfg.endpoint_coverage.destination)}. Configuration of the crossing itself: ${cfg.flow_configuration_observed ? "observed" : "not observed"}.`));
    cn.appendChild(el("p", "vx-small vx-muted", cfg.endpoint_coverage.note));
  } else cn.appendChild(el("p", "vx-small vx-muted", "No boundary is declared for this relation, so there is nothing to compare."));
  sec("5. Expected and observed configuration", cn);
  const ctl = el("div");
  if (x.controls.length) ctl.appendChild(table(["Control", "Boundary", "Available"], x.controls.map((c) => [el("code", null, c.control), c.boundary || "—", c.available ? "yes" : "no"])));
  else ctl.appendChild(el("p", "vx-small vx-muted", "No product control checks this yet."));
  if (x.requirements.length) ctl.appendChild(el("p", "vx-small", `Requirements: ${x.requirements.map((r) => `${r.id} ${r.title || ""}`).join("; ")}`));
  if (x.decisions.length) ctl.appendChild(el("p", "vx-small", `Open decisions: ${x.decisions.map((r) => `${r.id} ${r.title} (${r.status})`).join("; ")}`));
  if (x.threats.length) {
    const r = el("div", "vx-row");
    x.threats.forEach((t) => r.appendChild(btn(`${t.id} ${word(t.state)}`, "vx-arch-chip", () => act.showAttack(t.id))));
    ctl.append(el("p", "vx-small", "Proposed threats on these boundaries (opens the attack overlay):"), r);
  }
  sec("6. Controls", ctl);
  const proc = x.procedure || { playbooks: [], roles: [], conflicts: [] };
  const pn = el("div");
  if (proc.playbooks.length) {
    const ul = el("ul", "vx-arch-gaps");
    proc.playbooks.forEach((b) => { const li = el("li", "vx-small"); li.append(pbLink(b.id, `${b.id} ${b.title}`), b.version ? ` v${b.version}` : "", b.owner ? ` · owner ${b.owner}` : ""); ul.appendChild(li); });
    pn.appendChild(ul);
  } else pn.appendChild(el("p", "vx-small vx-muted", "No operating playbook governs this component."));
  if (proc.roles.length) pn.appendChild(el("p", "vx-small", `Approvals: ${proc.roles.map((r) => `${r.name} (${r.approves.join("; ")})`).join(" · ")}`));
  proc.conflicts.forEach((c) => {
    const box = el("div", "vx-callout vx-small");
    box.appendChild(el("strong", null, `${c.id} ${c.title} `));
    box.appendChild(tag(c.severity));
    const ul = el("ul");
    c.sides.forEach((sd) => ul.appendChild(el("li", null, `${sd.source}: ${sd.says}`)));
    box.append(ul, el("span", null, c.resolution));
    pn.appendChild(box);
  });
  if (proc.note) pn.appendChild(el("p", "vx-small vx-muted", proc.note));
  sec("7. Operating procedure", pn);
  const te = el("div");
  if (x.test_evidence.length) te.appendChild(table(["Run", "Result", "Cases", "Environment", "Version"], x.test_evidence.map((r) =>
    [`${r.id} ${r.title || ""}`, tag(r.result), `${r.cases_passed}/${r.cases}`, `${r.environment} · ${r.origin}`, r.version])));
  else te.appendChild(el("p", "vx-small vx-muted", x.controls.length ? "Control available · test result not linked." : "No test evidence."));
  te.appendChild(el("p", "vx-small vx-muted", "Fixture runs use synthetic inputs. They never count as production validation."));
  sec("8. Test evidence", te);
  const gp = el("ul", "vx-arch-gaps");
  (x.gaps.length ? x.gaps : ["None recorded."]).forEach((g) => gp.appendChild(el("li", "vx-small", g)));
  sec("9. Remaining gaps", gp);
  announce(`Showing ${x.name}`);
}
