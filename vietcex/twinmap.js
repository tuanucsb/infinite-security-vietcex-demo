import { el, btn, svg, clear } from "./util.js";
import { resultOf, focusMatches, aggregate, KIND_WORDS, effectiveDisplay, inModel } from "./twinstate.js";
import { OUTCOME } from "./ui.js";
const COL = [12, 350, 728];
const W = [252, 300, 260];
const NODE_H = 42;
const ROW = 50;
const TOP = 40;
const WIDTH = 1000;
const WRAP = 31;
const SHORT = {
  engine_scenario: "Security brain (modeled scenario)", soc_scenario_analogue: "Security brain correlation",
  ceremony_sod: "Signing-ceremony separation", custody_posture: "Reserve rule (hot float ≤ 5%)", multichain_guard: "Transaction byte guard",
  signer_set_drift: "Signer-set and bridge watch", none: "No control (not covered)",
};
const OUTCOME_WORDS = { stopped: "stopped in the twin", loss_capped: "loss capped", not_covered: "not covered", unavailable: "unavailable" };
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const narrow = () => typeof matchMedia === "function" && matchMedia("(max-width: 700px)").matches;
function lines(text, wrap = WRAP) {
  const out = [""];
  text.split(" ").forEach((w) => {
    const cur = out[out.length - 1];
    if (!cur) out[out.length - 1] = w;
    else if ((cur + " " + w).length <= wrap) out[out.length - 1] = cur + " " + w;
    else out.push(w);
  });
  if (out.length > 2) return [out[0], `${out.slice(1).join(" ").slice(0, wrap - 1)}…`];
  return out;
}
function controlSlots(m) {
  const model = m.twin_model;
  const eIdx = Object.fromEntries(model.entries.map((e, i) => [e.id, i]));
  const aIdx = Object.fromEntries(model.assets.map((a, i) => [a.id, i]));
  const place = new Map();
  m.simulations.forEach((s) => Object.values(s.results || {}).forEach((r) => {
    if (!r.control) return;
    if (!place.has(r.control)) place.set(r.control, []);
    place.get(r.control).push(eIdx[s.entry] + aIdx[s.target]);
  }));
  const bary = (id) => { const xs = place.get(id); return xs.reduce((a, b) => a + b, 0) / xs.length; };
  return [...place.keys()].sort((a, b) => (a === "none") - (b === "none") || bary(a) - bary(b) || a.localeCompare(b));
}
export function controlName(m, id) {
  const c = (m.twin && m.twin.controls && m.twin.controls[id]) || {};
  return c.name || id;
}
export function integrationShort(c) {
  if (!c || c.kind === "none") return "No control";
  return c.integration === "awaiting_integration" ? "Not integrated" : c.integration === "engine_built" ? "In the engine, not deployed" : "Unknown";
}
export function twinMap(m, ctx) {
  const model = m.twin_model;
  const sims = m.simulations;
  const controls = m.twin.controls;
  const slots = controlSlots(m);
  let refocus = null;
  const box = el("section", "vx-work-panel vx-tm");
  box.setAttribute("aria-labelledby", "vx-tm-title");
  const head = el("div", "vx-panel-heading");
  const h = el("h2", "vx-h2", "Scenario coverage map");
  h.id = "vx-tm-title";
  const sub = el("span", "vx-small vx-muted");
  head.append(h, sub);
  box.appendChild(head);
  box.appendChild(el("p", "vx-small", "An authored summary of the reference scenarios: each enters on the left, meets the one representative control that acts on it in the selected model, and aims at its primary target asset on the right. Select a box to filter the scenarios below; the detailed path of the selected scenario appears under the map."));
  box.appendChild(el("p", "vx-small vx-muted", "Line weight represents the number of reference scenarios, not attack likelihood or financial exposure."));
  const disp = el("div", "vx-segmented");
  disp.setAttribute("role", "group");
  disp.setAttribute("aria-label", "Display");
  const dispBtns = [["map", "Map"], ["table", "Table"]].map(([k, label]) => {
    const b = btn(label, "vx-btn", () => ctx.set({ display: k }, { history: "replace" }));
    b.dataset.key = k;
    disp.appendChild(b);
    return b;
  });
  box.appendChild(disp);
  const legendRow = el("div", "vx-legend vx-tm-legend");
  [["vx-tm-key-ok", "Stopped in the twin"], ["vx-tm-key-warn", "Loss capped"], ["vx-tm-key-danger", "Not covered"], ["vx-tm-key-dash", "Dashed line and box: control not integrated"], ["vx-tm-key-absent", "Grey dashed box: control absent in this model"]]
    .forEach(([cls, words]) => { const i = el("span", "vx-legend-item"); i.append(el("span", `vx-tm-key ${cls}`), el("span", null, words)); legendRow.appendChild(i); });
  box.appendChild(legendRow);
  const notes = el("div", "vx-tm-notes");
  const why = el("details", "vx-disclosure");
  why.appendChild(el("summary", null, "Why the map has fewer controls than the Controls page"));
  why.appendChild(el("p", "vx-small", m.twin.group_note));
  notes.appendChild(why);
  if ((model.not_modeled || []).length) {
    const nm = el("details", "vx-disclosure");
    nm.appendChild(el("summary", null, "What the twin does not model"));
    const ul = el("ul", "vx-list vx-small");
    model.not_modeled.forEach((t) => ul.appendChild(el("li", null, t)));
    nm.appendChild(ul);
    notes.appendChild(nm);
  }
  box.appendChild(notes);
  const narrowNote = el("p", "vx-small vx-muted vx-tm-narrow", "Scroll the map sideways to see the controls and the assets, or choose Table.");
  const scroll = el("div", "vx-tm-scroll");
  const tableBox = el("div", "vx-tm-tablebox");
  box.append(narrowNote, scroll, tableBox);
  function columns(st) {
    const cfg = st.config;
    return [
      model.entries.map((e) => ({ kind: "entry", id: e.id, label: e.name, title: e.name, sims: sims.filter((s) => s.entry === e.id) })),
      slots.map((id) => ({ kind: "control", id, label: SHORT[id] || controlName(m, id), title: controlName(m, id), sims: sims.filter((s) => resultOf(s, cfg).control === id) })),
      model.assets.map((a) => ({ kind: "asset", id: a.id, label: a.name, title: a.name, sims: sims.filter((s) => s.target === a.id) })),
    ];
  }
  function drawMap(st) {
    const cfg = st.config;
    const cols = columns(st);
    const rows = Math.max(...cols.map((c) => c.length));
    const height = TOP + rows * ROW + 8;
    cols.forEach((c, ci) => { const y0 = TOP + ((rows - c.length) * ROW) / 2; c.forEach((n, i) => { n.x = COL[ci]; n.w = W[ci]; n.y = y0 + i * ROW; n.cy = n.y + NODE_H / 2; }); });
    const at = (kind, id) => cols.flat().find((n) => n.kind === kind && n.id === id);
    const hit = new Set(sims.filter((s) => focusMatches(s, st.focus, cfg)).map((s) => s.twin_id));
    const selected = sims.find((s) => s.twin_id === st.selected);
    const cfgLabel = m.twin.configurations.find((c) => c.id === cfg).label;
    const s = svg("svg", { viewBox: `0 0 ${WIDTH} ${height}`, class: "vx-tm-svg", role: "group", "aria-label": `Scenario coverage map, ${cfgLabel}: ${model.entries.length} ways in, ${slots.length} control slots, ${model.assets.length} critical assets` });
    ["Way in", "Representative control", "Primary target asset"].forEach((t, i) => s.appendChild(svg("text", { x: COL[i], y: 18, class: "vx-tm-head" }, t)));
    const thick = (l) => 1 + 1.4 * l.ids.length;
    const drawLinks = (subset, cls) => {
      const links = [];
      const add = (a, b, sim) => {
        const r = resultOf(sim, cfg);
        const pending = (controls[r.control] || {}).integration === "awaiting_integration";
        const key = `${a.kind}:${a.id}|${b.kind}:${b.id}|${r.outcome}|${pending}`;
        let l = links.find((x) => x.key === key);
        if (!l) { l = { key, a, b, outcome: r.outcome, pending, ids: [] }; links.push(l); }
        l.ids.push(sim.twin_id);
      };
      subset.forEach((sim) => {
        const g = at("control", resultOf(sim, cfg).control);
        if (!g) return;
        add(at("entry", sim.entry), g, sim);
        add(g, at("asset", sim.target), sim);
      });
      const stack = (side, other) => {
        const by = new Map();
        links.forEach((l) => { const n = l[side]; if (!by.has(n)) by.set(n, []); by.get(n).push(l); });
        by.forEach((ls, n) => {
          ls.sort((p, q) => p[other].cy - q[other].cy || (p.outcome < q.outcome ? -1 : 1));
          let y = n.cy - ls.reduce((t, l) => t + thick(l), 0) / 2;
          ls.forEach((l) => { l[`${side}y`] = y + thick(l) / 2; y += thick(l); });
        });
      };
      stack("a", "b");
      stack("b", "a");
      const g1 = svg("g", { class: `vx-tm-links${cls ? ` ${cls}` : ""}` });
      links.forEach((l) => {
        const x1 = l.a.x + l.a.w, x2 = l.b.x, xm = (x1 + x2) / 2;
        const p = svg("path", {
          d: `M${x1},${l.ay} C${xm},${l.ay} ${xm},${l.by} ${x2},${l.by}`, "stroke-width": thick(l).toFixed(1),
          class: `vx-tm-link vx-tm-${l.outcome}${l.pending ? " vx-tm-dashed" : ""}`,
        });
        p.appendChild(svg("title", null, `${l.a.title} → ${l.b.title}: ${plural(l.ids.length, "scenario", "scenarios")}, ${OUTCOME_WORDS[l.outcome]}${l.pending ? ", control not integrated" : ""} (${l.ids.join(", ")})`));
        g1.appendChild(p);
      });
      s.appendChild(g1);
    };
    drawLinks(sims, st.focus ? "vx-tm-faint" : "");
    if (st.focus) drawLinks(sims.filter((x) => hit.has(x.twin_id)), "");
    if (selected) {
      const r = resultOf(selected, cfg);
      const a = at("entry", selected.entry), g = at("control", r.control), b = at("asset", selected.target);
      if (a && g && b) {
        const sel = svg("g", { class: "vx-tm-selpath", "aria-hidden": "true" });
        [[a, g], [g, b]].forEach(([p, q]) => {
          const x1 = p.x + p.w, x2 = q.x, xm = (x1 + x2) / 2;
          sel.appendChild(svg("path", { d: `M${x1},${p.cy} C${xm},${p.cy} ${xm},${q.cy} ${x2},${q.cy}`, class: "vx-tm-sel" }));
        });
        s.appendChild(sel);
      }
    }
    cols.flat().forEach((n) => {
      const c = n.kind === "control" ? controls[n.id] || {} : null;
      const unusedControl = n.kind === "control" && !n.sims.length && n.id !== "none";
      const absent = unusedControl && !inModel(c, m.twin.configurations.find((x) => x.id === cfg));
      const pending = c && c.integration === "awaiting_integration" && !absent;
      const on = st.focus && st.focus.kind === n.kind && st.focus.id === n.id;
      const related = n.sims.some((x) => hit.has(x.twin_id));
      const dim = st.focus && !on && !related;
      const worst = n.kind === "control" && n.sims.length ? (n.sims.some((x) => resultOf(x, cfg).outcome === "not_covered") ? " vx-tm-danger" : n.sims.some((x) => resultOf(x, cfg).outcome === "loss_capped") ? " vx-tm-warn" : "") : "";
      const status = n.kind === "control"
        ? (absent ? "Absent in this model" : unusedControl ? "No scenario meets it first" : n.id === "none" ? (n.sims.length ? "Not covered" : "No scenario in this model") : integrationShort(c))
        : n.sims.length ? "" : n.kind === "asset" ? "No scenarios modeled" : "No scenarios";
      const g = svg("g", {
        class: `vx-tm-node${pending ? " is-new" : ""}${absent ? " is-absent" : ""}${n.sims.length ? "" : " is-empty"}${on ? " is-focus" : ""}${dim ? " vx-tm-dim" : ""}${worst}`,
        tabindex: 0, role: "button", "aria-pressed": String(!!on), "data-key": `${n.kind}:${n.id}`,
        "aria-label": `${KIND_WORDS[n.kind]}: ${n.title}. ${plural(n.sims.length, "scenario", "scenarios")}${status ? `, ${status.toLowerCase()}` : ""}. ${on ? "Selected; activate to clear." : "Activate to filter the scenarios."}`,
      });
      g.appendChild(svg("title", null, `${n.title}${status ? ` (${status})` : ""}`));
      g.appendChild(svg("rect", { x: n.x, y: n.y, width: n.w, height: NODE_H, rx: 6 }));
      if (n.kind === "control" || !n.sims.length) {
        g.appendChild(svg("text", { x: n.x + 10, y: n.y + 18, class: "vx-tm-label" }, lines(n.label, n.kind === "control" ? 40 : WRAP)[0] + (lines(n.label, n.kind === "control" ? 40 : WRAP).length > 1 ? "…" : "")));
        g.appendChild(svg("text", { x: n.x + 10, y: n.y + 34, class: `vx-tm-state${pending ? " is-pending" : ""}` }, status));
      } else {
        const ls = lines(n.label);
        ls.forEach((t, i) => g.appendChild(svg("text", { x: n.x + 10, y: n.y + (ls.length === 1 ? 26 : 18 + i * 15), class: "vx-tm-label" }, t)));
      }
      g.appendChild(svg("text", { x: n.x + n.w - 10, y: n.y + 27, "text-anchor": "end", class: "vx-tm-count" }, String(n.sims.length)));
      const act = () => { refocus = `${n.kind}:${n.id}`; ctx.set({ focus: on ? null : { kind: n.kind, id: n.id } }); };
      g.addEventListener("click", act);
      g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } });
      s.appendChild(g);
    });
    clear(scroll).appendChild(s);
    if (refocus) { const back = [...s.querySelectorAll(".vx-tm-node")].find((x) => x.getAttribute("data-key") === refocus); refocus = null; if (back) back.focus(); }
  }
  const opened = {};
  function drawTable(st) {
    const cfg = st.config;
    clear(tableBox);
    const rows = aggregate(sims, cfg).filter((r) => !st.focus || sims.some((s) => r.ids.includes(s.twin_id) && focusMatches(s, st.focus, cfg)));
    const eOrder = Object.fromEntries(model.entries.map((e, i) => [e.id, i]));
    const outcomeOf = (id) => resultOf(sims.find((s) => s.twin_id === id), cfg).outcome;
    model.assets.forEach((a) => {
      const mine = rows.filter((r) => r.target === a.id).sort((p, q) => eOrder[p.entry] - eOrder[q.entry] || String(p.control).localeCompare(String(q.control)));
      const total = sims.filter((s) => s.target === a.id).length;
      const sec = el("details", "vx-tm-asset");
      const byDefault = !narrow() || !total || Boolean(st.focus && st.focus.kind === "asset" && st.focus.id === a.id);
      sec.open = a.id in opened ? opened[a.id] : byDefault;
      const sum = el("summary");
      sum.addEventListener("click", () => { opened[a.id] = !sec.open; });
      sum.appendChild(el("span", "vx-h3", `${a.name} · ${total ? plural(total, "scenario", "scenarios") : "No scenarios modeled"}`));
      sec.appendChild(sum);
      if (!total) {
        const p = el("p", "vx-small", "No reference scenario aims at this asset. That is a testing gap; it does not establish that the asset is safe or unsafe. ");
        p.appendChild(btn("View this coverage gap", "vx-btn vx-btn-quiet", () => ctx.set({ focus: { kind: "asset", id: a.id } })));
        sec.appendChild(p);
        tableBox.appendChild(sec);
        return;
      }
      if (!mine.length) { sec.appendChild(el("p", "vx-small vx-muted", "None of this asset's scenarios match the current focus.")); tableBox.appendChild(sec); return; }
      const t = el("table", "vx-table vx-tm-table");
      const hr = el("tr");
      ["Entry", "Control", "Target", "Scenarios", "Outcome", "Integration status"].forEach((x) => { const th = el("th", null, x); th.scope = "col"; hr.appendChild(th); });
      const thead = el("thead");
      thead.appendChild(hr);
      const tb = el("tbody");
      mine.forEach((r) => {
        const tr = el("tr");
        const cell = (label, content) => { const td = el("td"); td.dataset.label = label; if (content instanceof Node) td.appendChild(content); else td.textContent = content; tr.appendChild(td); };
        cell("Entry", (model.entries.find((e) => e.id === r.entry) || {}).name || r.entry);
        cell("Control", controlName(m, r.control));
        cell("Target", a.name);
        const ids = el("span", "vx-row");
        r.ids.forEach((id) => { const b = btn(id, "vx-btn vx-btn-quiet", () => ctx.set({ selected: id })); if (id === st.selected) b.setAttribute("aria-current", "true"); ids.appendChild(b); });
        cell("Scenarios", ids);
        const outs = [...new Set(r.ids.map(outcomeOf))];
        cell("Outcome", outs.length === 1 ? (OUTCOME[outs[0]] || { label: "Unavailable" }).label : `Mixed: ${outs.map((o) => `${r.ids.filter((id) => outcomeOf(id) === o).length} ${OUTCOME_WORDS[o]}`).join(", ")}`);
        cell("Integration status", integrationShort(controls[r.control]));
        tb.appendChild(tr);
      });
      t.append(thead, tb);
      const wrap = el("div", "vx-tm-tablewrap");
      wrap.appendChild(t);
      sec.appendChild(wrap);
      tableBox.appendChild(sec);
    });
  }
  function update(st) {
    const cfg = m.twin.configurations.find((c) => c.id === st.config);
    sub.textContent = `${plural(sims.length, "reference scenario", "reference scenarios")} · ${cfg.short || cfg.label}`;
    const shown = effectiveDisplay(st, narrow());
    dispBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.key === shown)));
    const asMap = shown === "map";
    scroll.hidden = !asMap;
    narrowNote.hidden = !asMap;
    legendRow.hidden = !asMap;
    tableBox.hidden = asMap;
    if (asMap) drawMap(st); else drawTable(st);
  }
  return { node: box, update };
}
