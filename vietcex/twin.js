import { S, hashFor } from "./state.js";
import { el, btn, clear, pageHead, announce } from "./util.js";
import { OUTCOME, outcomeChip, panel, stackBar, legend } from "./ui.js";
import { twinMap, controlName, integrationShort } from "./twinmap.js";
import { renderScenario, renderAssetGap, renderControlAbsent, renderFilteredEmpty } from "./twininspect.js";
import { DEFAULT, eligible, counts, reconcile, viewKind, focusLabel, resolveSelection, announcement, resultOf, KIND_WORDS } from "./twinstate.js";
import { PUBLIC, release } from "./mode.js";
const FIRST_EXAMPLE = "TWIN-04";
const OUTCOME_KEYS = ["stopped", "loss_capped", "not_covered"];
const narrowScreen = () => typeof matchMedia === "function" && matchMedia("(max-width: 700px)").matches;
export function render(main, m, go) {
  if (!m.twin || !m.twin_model || !Array.isArray(m.simulations)) {
    main.appendChild(el("p", "vx-error", "This release has no digital-twin records, so the twin cannot be shown."));
    return;
  }
  const sims = m.simulations;
  const model = m.twin_model;
  const controls = m.twin.controls;
  const known = { entry: model.entries.map((e) => e.id), asset: model.assets.map((a) => a.id), control: Object.keys(controls) };
  let st = { ...DEFAULT, ...(S.twin || {}) };
  if (st.focus && !(known[st.focus.kind] || []).includes(st.focus.id)) st.focus = null;
  const resolved = resolveSelection(sims, st);
  st = resolved.st;
  if (!st.selected && !st.focus && st.outcome === "all" && sims.some((s) => s.twin_id === FIRST_EXAMPLE)) st.selected = FIRST_EXAMPLE;
  st = reconcile(sims, st);
  S.twin = st;
  S.hack = st.selected;
  history.replaceState(null, "", hashFor(S));
  main.appendChild(pageHead("VietCEX · Security operations", "Digital twin",
    "Explore modeled attack paths, inspect the checks behind each result, and see what still needs integration and validation."));
  if (resolved.unknown) main.appendChild(el("p", "vx-banner", `Scenario "${resolved.unknown}" is not in this release, so another scenario is shown instead.`));
  const scope = panel(`${m.twin.corpus.count} reference scenarios`, `${m.twin.corpus.words} Reference corpus version ${m.twin.corpus.version}, reviewed ${m.twin.corpus.reviewed}; twin records ${m.twin.schema}.`);
  scope.classList.add("vx-twin-scope");
  const relLine = el("p", "vx-small vx-muted");
  if (PUBLIC) release().then((r) => { if (r) relLine.textContent = `Public preview release ${r.version}, data as of ${r.data_as_of}. Results were recorded when the release was built.`; });
  scope.appendChild(relLine);
  const cfgRow = el("div", "vx-twin-config");
  const cfgLabel = el("span", "vx-small vx-strong", "Model configuration");
  cfgLabel.id = "vx-twin-cfg-label";
  const seg = el("div", "vx-segmented");
  seg.setAttribute("role", "group");
  seg.setAttribute("aria-labelledby", "vx-twin-cfg-label");
  const cfgBtns = m.twin.configurations.map((c) => {
    const b = btn(c.short || c.label, "vx-btn", () => ctx.set({ config: c.id }));
    b.dataset.key = c.id;
    b.dataset.fk = `cfg:${c.id}`;
    seg.appendChild(b);
    return b;
  });
  cfgRow.append(cfgLabel, seg, el("p", "vx-small vx-strong", "Comparison only. No production controls change."));
  scope.appendChild(cfgRow);
  const cfgBox = el("div", "vx-twin-cfgbox");
  scope.appendChild(cfgBox);
  scope.appendChild(el("p", "vx-small", "No held-out or adversarial validation has been run, so these results support no comparison of efficacy with other products."));
  main.appendChild(scope);
  const ctx = { set };
  const map = twinMap(m, ctx);
  main.appendChild(map.node);
  const explore = el("section", "vx-work-panel vx-twin-explore");
  explore.setAttribute("aria-labelledby", "vx-twin-explore-title");
  const eh = el("h2", "vx-h2", "Selected attack path");
  eh.id = "vx-twin-explore-title";
  explore.appendChild(eh);
  const filter = el("div", "vx-segmented");
  filter.setAttribute("role", "group");
  filter.setAttribute("aria-label", "Filter by outcome in this model");
  const chipLine = el("div", "vx-row vx-small vx-tm-focus");
  explore.append(filter, chipLine);
  const layout = el("div", "vx-twin-layout");
  const pickWrap = el("label", "vx-field vx-twin-picker");
  pickWrap.appendChild(el("span", null, "Scenario"));
  const picker = el("select", "vx-select");
  picker.addEventListener("change", () => ctx.set({ selected: picker.value }));
  pickWrap.appendChild(picker);
  const listBox = el("details", "vx-twin-listbox");
  const listSum = el("summary", "vx-small");
  const list = el("div", "vx-validation-list");
  listBox.append(listSum, list);
  listBox.open = !narrowScreen();
  const detail = el("section", "vx-work-panel vx-twin-inspector");
  detail.setAttribute("aria-labelledby", "vx-twin-explore-title");
  layout.append(pickWrap, listBox, detail);
  explore.appendChild(layout);
  main.appendChild(explore);
  function set(patch, opts = {}) {
    let next = { ...st, ...patch };
    if ("selected" in patch && patch.selected && !eligible(sims, next).some((s) => s.twin_id === patch.selected)) {
      next = { ...next, focus: null, outcome: "all" };
      opts.cleared = true;
    }
    if ("focus" in patch || "outcome" in patch || "config" in patch) next = reconcile(sims, next);
    const changedCfg = next.config !== st.config;
    st = next;
    S.twin = st;
    S.hack = st.selected;
    const h = hashFor(S);
    if (location.hash !== h) history[opts.history === "replace" ? "replaceState" : "pushState"](null, "", h);
    draw(opts.focus);
    const cfg = m.twin.configurations.find((c) => c.id === st.config);
    announce(`${opts.cleared ? "Filters cleared. " : ""}${changedCfg ? `${cfg.label}. ` : ""}${announcement(sims, model, controls, st, cfg.short || cfg.label)}`);
    if (opts.scrollTo) { const t = document.getElementById(opts.scrollTo); if (t) t.scrollIntoView({ block: "start" }); }
  }
  function drawScope() {
    const cfg = m.twin.configurations.find((c) => c.id === st.config);
    cfgBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.key === st.config)));
    clear(cfgBox);
    cfgBox.appendChild(el("p", "vx-small", `${cfg.label} (version ${cfg.version}). ${cfg.derivation_words}`));
    if ((cfg.unknown || []).length) { const ul = el("ul", "vx-list vx-small"); cfg.unknown.forEach((u) => ul.appendChild(el("li", null, u))); cfgBox.appendChild(ul); }
    const n = m.twin.counts[st.config];
    const parts = [
      { label: "Stopped in the twin", value: n.stopped, cls: "ok" },
      { label: "Loss capped", value: n.loss_capped, cls: "warn" },
      { label: "Not covered", value: n.not_covered, cls: "danger" },
      ...(n.unavailable ? [{ label: "Unavailable", value: n.unavailable, cls: "muted" }] : []),
    ];
    const grid = el("div", "vx-twin-facts");
    const cell = (title) => { const c = el("div", "vx-twin-fact"); c.appendChild(el("h3", "vx-h3", title)); grid.appendChild(c); return c; };
    const c0 = cell("Deployed validations");
    c0.appendChild(el("p", "vx-small", `${m.twin.deployed_validations} of ${sims.length}. No result on this page was observed on a deployed control.`));
    const split = { engine: 0, guard: 0, awaiting: 0, none: 0, other: 0 };
    const pending = {};
    sims.forEach((s) => {
      const r = resultOf(s, "candidate");
      const integ = (controls[r.control] || {}).integration;
      if (r.method === "modeled_scenario_engine_checks") split.engine += 1;
      else if (r.method === "synthetic_guard_check" && integ === "awaiting_integration") {
        split.awaiting += 1;
        const p = pending[r.control] || (pending[r.control] = { n: 0, tasks: new Set() });
        p.n += 1;
        if ((s.integration || {}).task) p.tasks.add(s.integration.task);
      } else if (r.method === "synthetic_guard_check") split.guard += 1;
      else if (r.method === "no_check") split.none += 1;
      else split.other += 1;
    });
    const recount = split.engine + split.guard + split.awaiting + split.none + split.other;
    c0.appendChild(el("p", "vx-small", `${sims.length} authored cases: ${split.engine} engine-modeled · ${split.guard} other synthetic guard checks · ${split.awaiting} guard checks awaiting integration · ${split.none} without an executable check${split.other ? ` · ${split.other} other` : ""}. The ${split.awaiting} awaiting integration are part of the ${split.guard + split.awaiting} guard checks, not extra cases.`));
    if (recount !== sims.length || (m.twin.integration_counts && m.twin.integration_counts.awaiting_integration !== split.awaiting)) {
      c0.appendChild(el("p", "vx-small vx-v-warn", `Discrepancy: the parts add up to ${recount} of ${sims.length}${m.twin.integration_counts ? `, and the release summary counts ${m.twin.integration_counts.awaiting_integration} awaiting integration` : ""}.`));
    }
    const c1 = cell(`Modeled outcomes in the ${(cfg.short || cfg.label).toLowerCase()}`);
    c1.append(stackBar(parts, `Scenario outcomes, ${cfg.label}`), legend(parts));
    c1.appendChild(el("p", "vx-small vx-muted", `${n.stopped} modeled stops are results in the model, not an observed protection rate.`));
    const methods = { modeled_scenario_engine_checks: 0, synthetic_guard_check: 0, no_check: 0, unavailable: 0 };
    sims.forEach((s) => { const r = resultOf(s, st.config); if (r.outcome === "unavailable") methods.unavailable += 1; else if (r.method in methods) methods[r.method] += 1; });
    const c2 = cell("Evidence method");
    c2.appendChild(el("p", "vx-small", `${methods.modeled_scenario_engine_checks} modeled scenario + engine checks · ${methods.synthetic_guard_check} synthetic guard checks${methods.no_check ? ` · ${methods.no_check} with no check` : ""}${methods.unavailable ? ` · ${methods.unavailable} unavailable (no record in this model)` : ""}`));
    const ic = m.twin.integration_counts;
    const c3 = cell("Integration gaps");
    c3.appendChild(el("p", "vx-small", `${m.twin.integration_tasks.length} guards not yet integrated, acting on ${ic.awaiting_integration} scenarios in the candidate model (open tasks ${m.twin.integration_tasks.join(", ")}). ${ic.engine_built} scenarios meet controls built into the engine and not deployed.`));
    const names = Object.entries(pending).sort((a, b) => b[1].n - a[1].n);
    if (names.length) {
      const ul = el("ul", "vx-list vx-small");
      names.forEach(([id, p]) => ul.appendChild(el("li", null, `${controlName(m, id)}: ${p.n} scenario${p.n === 1 ? "" : "s"}${p.tasks.size ? ` · ${[...p.tasks].join(", ")}` : ""}`)));
      c3.appendChild(ul);
    }
    const gaps = sims.filter((s) => resultOf(s, "candidate").control === "none");
    if (gaps.length) {
      const tasks = [...new Set(gaps.map((s) => (s.integration || {}).task).filter(Boolean))];
      c3.appendChild(el("p", "vx-small", `${gaps.length} ${gaps.length === 1 ? "scenario meets" : "scenarios meet"} no control in the candidate model: coverage gaps with no guard built yet${tasks.length ? ` (open tasks ${tasks.join(", ")})` : ""}.`));
    }
    cfgBox.appendChild(grid);
  }
  function drawExplore() {
    const cfg = m.twin.configurations.find((c) => c.id === st.config);
    const n = counts(sims, st.config, st.focus);
    clear(filter);
    [["all", `All ${n.all}`], ...OUTCOME_KEYS.map((k) => [k, `${OUTCOME[k].label} ${n[k]}`]), ...(n.unavailable ? [["unavailable", `Unavailable ${n.unavailable}`]] : [])].forEach(([k, label]) => {
      const b = btn(label, "vx-btn", () => ctx.set({ outcome: k }));
      b.setAttribute("aria-pressed", String(st.outcome === k));
      b.dataset.fk = `out:${k}`;
      filter.appendChild(b);
    });
    clear(chipLine);
    const rows = eligible(sims, st);
    if (st.focus || st.outcome !== "all") {
      const bits = [];
      if (st.focus) bits.push(`${KIND_WORDS[st.focus.kind]}: ${focusLabel(st.focus, model, controls)}`);
      if (st.outcome !== "all") bits.push(`Outcome: ${(OUTCOME[st.outcome] || { label: "Unavailable" }).label}`);
      chipLine.append(el("span", "vx-tm-chip", `${bits.join(" · ")} · ${rows.length} scenario${rows.length === 1 ? "" : "s"} in the ${(cfg.short || cfg.label).toLowerCase()}`));
      const c = btn("Clear filters", "vx-btn vx-btn-quiet", () => ctx.set({ focus: null, outcome: "all" }));
      c.dataset.fk = "clear";
      chipLine.appendChild(c);
    }
    clear(picker);
    if (!rows.length) { const o = el("option", null, "No matching scenario"); o.value = ""; picker.appendChild(o); picker.disabled = true; }
    else {
      picker.disabled = false;
      rows.forEach((s) => { const o = el("option", null, `${s.twin_id} · ${s.name}`); o.value = s.twin_id; o.selected = s.twin_id === st.selected; picker.appendChild(o); });
    }
    listSum.textContent = `All matching scenarios (${rows.length})`;
    clear(list);
    rows.forEach((s) => {
      const r = resultOf(s, st.config);
      const b = btn("", "vx-validation-case", () => ctx.set({ selected: s.twin_id }));
      b.dataset.fk = `sim:${s.twin_id}`;
      const meta = el("span", "vx-row");
      meta.append(outcomeChip(r.outcome));
      if ((controls[r.control] || {}).integration === "awaiting_integration") meta.append(el("span", "vx-status", "Not integrated"));
      b.append(el("span", "vx-small vx-muted", `${s.twin_id} · ${s.type}`), el("span", "vx-validation-title", s.name), meta);
      if (s.twin_id === st.selected) b.setAttribute("aria-current", "true");
      list.appendChild(b);
    });
    if (!rows.length) list.appendChild(el("p", "vx-empty", "No scenarios match these filters."));
    clear(detail);
    const kind = viewKind(sims, model, controls, st);
    if (kind === "scenario") renderScenario(detail, m, sims.find((s) => s.twin_id === st.selected), st, ctx, go);
    else if (kind === "asset_gap") renderAssetGap(detail, m, model.assets.find((a) => a.id === st.focus.id), go);
    else if (kind === "control_absent") renderControlAbsent(detail, m, st, ctx);
    else if (kind === "entry_gap") renderFilteredEmpty(detail, "No reference scenario enters this way in the twin.", ctx);
    else renderFilteredEmpty(detail, `No scenario in the ${(cfg.short || cfg.label).toLowerCase()} matches ${st.focus ? `${focusLabel(st.focus, model, controls)} with ` : ""}the outcome "${(OUTCOME[st.outcome] || { label: st.outcome }).label}".`, ctx);
  }
  function draw(focusKey) {
    const active = focusKey || (document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.fk : null);
    drawScope();
    map.update(st);
    drawExplore();
    if (active) { const back = main.querySelector(`[data-fk="${CSS.escape(active)}"]`); if (back) back.focus({ preventScroll: true }); }
  }
  draw();
}
export { controlName, integrationShort };
