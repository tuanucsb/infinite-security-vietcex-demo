export const CONFIGS = ["candidate", "baseline"];
export const OUTCOMES = ["stopped", "loss_capped", "not_covered", "unavailable"];
export const TABS = ["path", "evidence"];
export const DISPLAYS = ["auto", "map", "table"];
export const FOCUS_KINDS = ["entry", "control", "asset"];
export const DEFAULT = { config: "candidate", focus: null, outcome: "all", selected: null, tab: "path", display: "auto" };
export function resultOf(sim, config) {
  const r = sim && sim.results && sim.results[config];
  if (!r || !OUTCOMES.includes(r.outcome)) return { outcome: "unavailable", control: null, method: null, basis: "unavailable", basis_words: "No record for this scenario in this model.", run_roles: [] };
  return r;
}
export const controlOf = (sim, config) => resultOf(sim, config).control;
export const inModel = (control, cfg) => !control || !control.added || !cfg || !cfg.version || control.added <= cfg.version;
export function focusMatches(sim, focus, config) {
  if (!focus) return true;
  if (focus.kind === "entry") return sim.entry === focus.id;
  if (focus.kind === "asset") return sim.target === focus.id;
  if (focus.kind === "control") return controlOf(sim, config) === focus.id;
  return false;
}
export function eligible(sims, st) {
  return sims.filter((s) => focusMatches(s, st.focus, st.config) && (st.outcome === "all" || resultOf(s, st.config).outcome === st.outcome));
}
export function counts(sims, config, focus) {
  const out = { all: 0, stopped: 0, loss_capped: 0, not_covered: 0, unavailable: 0 };
  sims.filter((s) => focusMatches(s, focus, config)).forEach((s) => { out.all += 1; out[resultOf(s, config).outcome] += 1; });
  return out;
}
export function reconcile(sims, st) {
  const rows = eligible(sims, st);
  const keep = st.selected && rows.some((s) => s.twin_id === st.selected);
  return { ...st, selected: keep ? st.selected : rows.length ? rows[0].twin_id : null };
}
export function viewKind(sims, model, controls, st) {
  if (st.selected && sims.some((s) => s.twin_id === st.selected)) return "scenario";
  if (st.focus && st.focus.kind === "asset" && !sims.some((s) => s.target === st.focus.id)) return "asset_gap";
  if (st.focus && st.focus.kind === "control" && !sims.some((s) => controlOf(s, st.config) === st.focus.id)) return "control_absent";
  if (st.focus && st.focus.kind === "entry" && !sims.some((s) => s.entry === st.focus.id)) return "entry_gap";
  return "filtered_empty";
}
export function focusLabel(focus, model, controls) {
  if (!focus) return "";
  if (focus.kind === "entry") return (model.entries.find((e) => e.id === focus.id) || {}).name || focus.id;
  if (focus.kind === "asset") return (model.assets.find((a) => a.id === focus.id) || {}).name || focus.id;
  return (controls[focus.id] || {}).name || focus.id;
}
export const KIND_WORDS = { entry: "Way in", control: "Control", asset: "Critical asset" };
export function parseTwin(p, known = {}) {
  const st = { ...DEFAULT };
  const cfg = p.get("config");
  if (CONFIGS.includes(cfg)) st.config = cfg;
  const out = p.get("outcome");
  if (OUTCOMES.includes(out)) st.outcome = out;
  const tab = p.get("tab");
  if (TABS.includes(tab)) st.tab = tab;
  const disp = p.get("display");
  if (DISPLAYS.includes(disp)) st.display = disp;
  const f = p.get("focus");
  if (f && f.includes(":")) {
    const [kind, ...rest] = f.split(":");
    const id = rest.join(":");
    const ok = FOCUS_KINDS.includes(kind) && id && (!known[kind] || known[kind].includes(id));
    if (ok) st.focus = { kind, id };
  }
  const c = p.get("case");
  if (c) st.selected = c;
  return st;
}
export function twinParams(st) {
  const out = [];
  if (st.selected) out.push(["case", st.selected]);
  if (st.config !== DEFAULT.config) out.push(["config", st.config]);
  if (st.focus) out.push(["focus", `${st.focus.kind}:${st.focus.id}`]);
  if (st.outcome !== DEFAULT.outcome) out.push(["outcome", st.outcome]);
  if (st.tab !== DEFAULT.tab) out.push(["tab", st.tab]);
  if (st.display !== DEFAULT.display) out.push(["display", st.display]);
  return out;
}
export function resolveSelection(sims, st) {
  if (!st.selected) return { st, unknown: null };
  const hit = sims.find((s) => s.twin_id === st.selected || s.source_id === st.selected);
  if (hit) return { st: { ...st, selected: hit.twin_id }, unknown: null };
  return { st: { ...st, selected: null }, unknown: st.selected };
}
export function aggregate(sims, config) {
  const rows = new Map();
  sims.forEach((s) => {
    const r = resultOf(s, config);
    const key = `${s.entry}|${r.control}|${s.target}`;
    if (!rows.has(key)) rows.set(key, { entry: s.entry, control: r.control, target: s.target, ids: [], outcomes: new Set(), integration: new Set() });
    const row = rows.get(key);
    row.ids.push(s.twin_id);
    row.outcomes.add(r.outcome);
  });
  return [...rows.values()];
}
export function evidenceNotes(sim, config, currentEngine) {
  const r = resultOf(sim, config);
  const runs = (sim.record && sim.record.runs) || [];
  const used = runs.filter((x) => (r.run_roles || []).includes(x.role));
  const attack = used.find((x) => x.role === "attack_payload");
  const notes = [];
  if (r.outcome === "unavailable") notes.push({ kind: "unavailable", words: "No result is recorded for this scenario in this model." });
  if (!sim.record) notes.push({ kind: "no_record", words: "The run record for this scenario is missing from this release." });
  if (r.method === "no_check") notes.push({ kind: "no_check", words: "No check ran in this model." });
  if (attack && !["BLOCK", "BLOCK_SIGNING", "REFUSED", "HOLD", "RESTRICT", "BLOCK_AND_ALERT"].includes(String(attack.decision).toUpperCase())) notes.push({ kind: "failed_check", words: `The check did not refuse the attack input (decision ${attack.decision}).` });
  if (attack && !used.some((x) => x.role === "clean_control")) notes.push({ kind: "missing_clean", words: "No clean input was run through this control, so how it treats normal activity is untested." });
  if (sim.record && currentEngine && sim.record.engine_version && sim.record.engine_version !== currentEngine) notes.push({ kind: "stale", words: `Recorded on engine ${sim.record.engine_version}; the current engine is ${currentEngine}. Treat the result as stale until it is recomputed.` });
  if (sim.integration && sim.integration.status === "awaiting_integration") notes.push({ kind: "integration_gap", words: `The control is not integrated: its feeds are not connected. ${sim.integration.task ? `Open task ${sim.integration.task} stays open whatever the simulated result.` : ""}`.trim() });
  if (sim.verification && sim.verification.status !== "verified") notes.push({ kind: "not_verified", words: sim.verification.words || "Connects to VietCEX systems during a pilot." });
  return notes;
}
export function announcement(sims, model, controls, st, cfgLabel) {
  const n = eligible(sims, st).length;
  const where = st.focus ? ` for ${focusLabel(st.focus, model, controls)}` : "";
  const sel = st.selected ? ` Showing ${st.selected}.` : "";
  return `${cfgLabel}: ${n} scenario${n === 1 ? "" : "s"} match${n === 1 ? "es" : ""}${where}.${sel}`;
}
export const effectiveDisplay = (st, narrow) => (st.display === "auto" ? (narrow ? "table" : "map") : st.display);
