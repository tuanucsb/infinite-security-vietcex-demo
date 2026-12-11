import { S, bump, isCurrent } from "./state.js";
import { request } from "./api.js";
import { el, clear, btn, errorBox, verdictClass, pageHead } from "./util.js";
let go = () => {};
export function init(hooks) { go = hooks.go; }
const TIER_WORDS = {
  A: "Tier A · replayed through the full engine on a synthetic twin of the incident.",
  B: "Tier B · one guard probed with a synthetic payload shaped like the incident's key step.",
  C: "Tier C · outside today's scope: no run, and the reason is stated.",
};
let replay = null;
let stage = 0;
export function render(main) {
  main.appendChild(pageHead(`${S.incidents.length} historical reference cases · newest first`, "Could it happen here?",
    "Choose a historical incident or attempted attack. Cases with a dedicated check run synthetic inputs; uncovered cases state the missing capability without claiming a replay."));
  main.appendChild(el("div", "vx-banner", "Modeled counterfactual · demo replay · not IS-FIT-005. A replay shows what today's engine does with a synthetic payload shaped like the incident; it is not a measured prevention rate."));
  const wrap = el("div", "vx-replay");
  const left = el("nav", "vx-timeline");
  left.setAttribute("aria-label", "Recorded hacks, newest first");
  ["A", "B", "C"].forEach((t) => {
    left.appendChild(el("h2", "vx-h3", `${TIER_WORDS[t].split(" · ")[0]} (${(S.tiers || {})[t] || 0})`));
    left.appendChild(el("p", "vx-small vx-muted", TIER_WORDS[t].split(" · ")[1]));
    S.incidents.slice().reverse().filter((i) => i.tier === t).forEach((i) => {
      const b = btn("", "vx-inc", () => go({ view: "replays", hack: i.id }));
      if (i.id === S.hack) b.setAttribute("aria-current", "true");
      b.appendChild(el("span", null, `${i.year} · ${i.venue}`));
      left.appendChild(b);
    });
  });
  const right = el("section", "vx-replay-detail");
  wrap.appendChild(left);
  wrap.appendChild(right);
  main.appendChild(wrap);
  if (!S.hack) {
    right.appendChild(el("p", "vx-muted", "Pick a hack on the left."));
    return;
  }
  load(right);
}
async function load(box) {
  const { gen, signal } = bump();
  clear(box).appendChild(el("p", "vx-muted", "Running today's engine on the synthetic twin…"));
  try {
    const r = await request("/api/vietcex/replay", { body: { incident_id: S.hack }, signal });
    if (!isCurrent(gen)) return;
    if (!replay || replay.incident.id !== r.incident.id) stage = 0;
    replay = r;
    detail(box);
  } catch (e) {
    if (!isCurrent(gen) || e.superseded) return;
    clear(box).appendChild(errorBox(e, () => load(box)));
  }
}
function detail(box) {
  clear(box);
  const R = replay;
  const inc = R.incident;
  box.appendChild(el("h2", "vx-h2", `${inc.venue} · ${inc.year_text}`));
  box.appendChild(el("p", "vx-small", TIER_WORDS[R.tier]));
  box.appendChild(el("p", "vx-small", `${inc.category} · ${inc.source_evidence ? inc.historical_outcome : R.chronicle ? `reported loss $${R.chronicle.loss_usd_m}M (${inc.claim_id})` : `loss as the threat study states it: ${inc.loss_text}${inc.claim_id ? "" : " (unregistered source)"}`}`));
  if (inc.source_evidence && inc.source_evidence.url.startsWith("https://")) {
    const link = el("a", "vx-link", inc.source_evidence.title);
    link.href = inc.source_evidence.url; link.target = "_blank"; link.rel = "noopener noreferrer";
    box.appendChild(link);
  }
  box.appendChild(el("p", "vx-small vx-muted", `Cause: ${inc.cause}`));
  if (R.probe) box.appendChild(el("p", "vx-small", R.probe.strength === "checks_key_step" ? "This guard checks the step the attacker used." : "This guard does not stop the theft: it bounds how much a stolen key can reach."));
  if (!R.stages || !R.stages.length) {
    box.appendChild(el("p", null, R.scope_gap ? `No run, because ${R.scope_gap}` : "No stages reported by the engine."));
    return;
  }
  const n = R.stages.length;
  stage = Math.min(stage, n - 1);
  const st = R.stages[stage];
  const nav = el("div", "vx-row");
  const prev = btn("← Earlier stage", "vx-btn", () => { stage -= 1; detail(box); });
  prev.disabled = stage === 0;
  const next = btn("Next stage →", "vx-btn vx-btn-primary", () => { stage += 1; detail(box); });
  next.disabled = stage >= n - 1;
  nav.appendChild(prev);
  nav.appendChild(el("span", "vx-small", `Stage ${stage + 1} of ${n}`));
  nav.appendChild(next);
  box.appendChild(nav);
  const card = el("div", "vx-card");
  card.appendChild(el("strong", null, `${st.t_offset ? `${st.t_offset} · ` : ""}${st.phase}`));
  card.appendChild(el("p", "vx-small", `What happened: ${st.historical}`));
  card.appendChild(el("p", "vx-small", `What the platform does (modeled): ${st.pang_defense}`));
  box.appendChild(card);
  if (R.runs && R.runs.length) {
    const runs = el("div", "vx-card vx-small");
    runs.appendChild(el("h3", "vx-h3", "Engine runs (synthetic input)"));
    R.runs.forEach((run) => {
      const o = run.output || {};
      const v = o.refused ? "REFUSED" : o.decision || o.overall_verdict || o.verdict || o.status || (typeof o.admissible === "boolean" ? (o.admissible ? "ALLOW" : "BLOCK") : "COMPUTED");
      const d = el("div", "vx-run");
      d.appendChild(el("span", `vx-verdict ${verdictClass(typeof v === "string" ? v : "")}`, typeof v === "string" ? v : "COMPUTED"));
      d.appendChild(el("span", "vx-mono vx-muted", ` ${run.function} · out ${String(run.output_sha256 || "").slice(0, 16)}…`));
      runs.appendChild(d);
    });
    box.appendChild(runs);
  }
  box.appendChild(el("p", "vx-small vx-muted", `${R.label} · engine ${R.engine_version} · digest ${String(R.provenance.output_sha256).slice(0, 16)}…`));
}
