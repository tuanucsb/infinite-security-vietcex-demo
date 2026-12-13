import { anomalyGraph } from "./evidence.js";
import { el, btn } from "./util.js";
import { disclosure } from "./product.js";
import { panel, table } from "./ui.js";
const utc = (value) => `${value.slice(11, 19)} UTC`;
const range = (w) => `${w.start.slice(11, 19)}–${utc(w.end)}`;
export function anomalyQueue(box, replay, go, selected) {
  box.appendChild(el("p", "vx-small", "Synthetic replay. Each case starts when the detector sees two consecutive qualifying windows on one account."));
  box.appendChild(table(["Investigation", "Account", "Opened", "Stage"], replay.cases.map((c) => {
    const open = btn(c.title, "vx-btn vx-btn-quiet", () => go({ view: "incidents", filter: `anomaly:${c.id}` }));
    if (c.id === selected) open.setAttribute("aria-current", "true");
    return [open, c.account, utc(c.opened_at), "Open · suspected"];
  })));
  const chosen = replay.cases.find((c) => c.id === selected);
  if (chosen) box.appendChild(detail(chosen));
  else if (selected) box.appendChild(el("p", "vx-small", "This investigation is unavailable in the current replay."));
  box.appendChild(disclosure("Replay results", (d) => {
    d.appendChild(table(["Replay", "Opened investigations", "Missing windows"], replay.runs.map((r) => [
      r.name, String(r.case_count), String(r.coverage_gaps.length),
    ])));
    d.appendChild(el("p", "vx-small", "Missing telemetry creates a coverage gap. An ordinary distributed surge does not open an account investigation."));
  }));
}
function detail(c) {
  const d = panel(c.title, `${c.id} · ${c.account} · ${c.opened_at.slice(0, 10)} at ${utc(c.opened_at)}`);
  const explanation = c.detector === "intent_volume"
    ? `The account created at least ${c.threshold.created_per_window} distinct intents in each window.`
    : `The non-customer edit-rate score reached ${c.score}, above the ${c.threshold.cusum} CUSUM threshold. The score measures the change in rate.`;
  d.append(
    el("p", null, explanation), anomalyGraph(c),
    table(["Window", "New intents", "Non-customer edits", "Total observations"], c.windows.map((w) => [
      range(w), String(w.created), String(w.non_customer_edits), String(w.total),
    ])),
    el("p", "vx-small", `Baseline ${c.baseline} · Synthetic replay data`),
    el("h3", "vx-h3", "Triage"),
    el("p", null, `Recommended team: ${c.recommended_team}. ${c.next_step}`),
    el("p", "vx-small", "Compromise is unconfirmed. Response awaits separate investigation and approval."),
    disclosure(`Evidence (${c.evidence.length} observations)`, (items) => items.appendChild(table(
      ["Observation", "Source", "Event time", "Available at"],
      c.evidence.map((e) => [e.id, e.source, utc(e.event_time), utc(e.available_at)]),
    ))),
  );
  return d;
}
