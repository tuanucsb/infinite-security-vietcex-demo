import { S, WALKTHROUGH } from "./state.js";
import { el, clear, btn, pct, pageHead } from "./util.js";
import { copyForCase, decision, hint, fact } from "./product.js";
let go = () => {};
export function init(hooks) { go = hooks.go; }
const open = (id, step = "connect") => go({ view: "incident", incident: id, step, evidence: [], coa: null });
export function render(main) {
  const cases = (S.list?.cases || []).slice().sort((a, b) => a.scenario_id.localeCompare(b.scenario_id));
  main.appendChild(pageHead("VietCEX / Security operations", "Security overview", "Choose a scenario, understand what could be affected, and investigate the evidence. Each row is a separate synthetic replay, not a simultaneous live incident."));
  const layout = el("div", "vx-overview-grid");
  const queue = el("section", "vx-work-panel vx-queue");
  queue.setAttribute("aria-label", "Independent demo scenarios");
  const qhead = el("div", "vx-panel-heading");
  qhead.append(el("h2", "vx-h2", "Scenario queue"), el("span", "vx-small vx-muted", `${cases.length} independent replays`));
  queue.appendChild(qhead);
  const briefing = el("section", "vx-work-panel vx-briefing");
  briefing.setAttribute("aria-label", "Selected scenario briefing");
  briefing.setAttribute("aria-live", "polite");
  const buttons = [];
  function pick(c, byUser = false) {
    S.mapFocus = c.scenario_id;
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.case === c.scenario_id)));
    clear(briefing);
    const copy = copyForCase(c);
    briefing.append(el("p", "vx-eyebrow", `${c.scenario_id} / Selected scenario`), el("h2", "vx-h2", copy.title), decision(c.path));
    briefing.appendChild(el("p", "vx-explanation", copy.summary));
    briefing.append(el("h3", "vx-h3", "Why it matters"), el("p", "vx-small", copy.impact));
    const facts = el("dl", "vx-facts vx-facts-inline");
    fact(facts, "Evidence coverage", `${c.path.blind_sensors.length} sensor gap${c.path.blind_sensors.length === 1 ? "" : "s"}`);
    fact(facts, "Alerts grouped", `${c.raw ?? "—"} alerts → ${c.origins ?? "—"} origins`);
    fact(facts, "Separate policy check", c.policy_not_verified ? `${c.policy_not_verified} / ${c.policy.total} rules not verified` : "All reported rules verified");
    briefing.appendChild(facts);
    const row = el("div", "vx-row");
    row.append(btn("Investigate this scenario →", "vx-btn vx-btn-primary", () => open(c.scenario_id)), btn("Review evidence checks", "vx-btn", () => open(c.scenario_id, "ask")));
    if (c.scenario_id === WALKTHROUGH) row.firstChild.id = "vx-start";
    briefing.appendChild(row);
    briefing.appendChild(el("h3", "vx-h3", "Critical assets in this scenario"));
    (c.jewels || []).forEach((j) => {
      const item = el("div", "vx-asset-row");
      item.append(el("strong", null, j.name), el("span", `vx-small ${j.targeted_by_scenario ? "vx-v-warn" : "vx-muted"}`, j.targeted_by_scenario ? (j.status === "PROTECTED" ? "Targeted · protected in this replay" : "Targeted · inspect the path") : "Not targeted in this replay"));
      item.appendChild(hint(j.id, `${S.story?.jewel_plain?.[j.id] || j.name} Location: ${j.zone}. This status applies only to the selected scenario.`));
      briefing.appendChild(item);
    });
    const model = el("div", "vx-row vx-small vx-muted");
    model.append(hint("Model estimate"), el("span", null, `${pct(c.path.p_path)} · range ${pct(c.path.p_lo)}–${pct(c.path.p_hi)}`));
    briefing.appendChild(model);
    if (byUser && matchMedia("(max-width: 1100px)").matches) briefing.scrollIntoView({ block: "start" });
  }
  cases.forEach((c) => {
    const b = btn("", "vx-queue-item", () => pick(c, true));
    b.dataset.case = c.scenario_id; b.setAttribute("aria-pressed", "false");
    const meta = el("div", "vx-queue-meta");
    meta.append(el("span", "vx-mono", c.scenario_id), decision(c.path));
    b.append(meta, el("strong", "vx-queue-title", copyForCase(c).title));
    b.appendChild(el("span", "vx-small vx-muted", (c.jewels || []).filter((j) => j.targeted_by_scenario).map((j) => j.name.replace(/\s*\(.*$/, "")).join(" · ") || "Benign control · no targeted critical asset"));
    b.appendChild(el("span", "vx-small", `${c.path.blind_sensors.length} sensor gap${c.path.blind_sensors.length === 1 ? "" : "s"} · ${c.policy_not_verified} standing rule${c.policy_not_verified === 1 ? "" : "s"} not verified`));
    buttons.push(b); queue.appendChild(b);
  });
  layout.append(queue, briefing); main.appendChild(layout);
  const selected = cases.find((c) => c.scenario_id === S.mapFocus) || cases.find((c) => c.scenario_id === WALKTHROUGH) || cases[0];
  if (selected) pick(selected);
}
export function renderLoading(main) {
  main.setAttribute("aria-busy", "true");
  main.append(el("h1", "vx-h1", "Security overview"), el("p", "vx-muted", "Loading the independent scenario assessments…"));
}
export { clear };
