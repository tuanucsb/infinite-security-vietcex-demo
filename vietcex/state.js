import { parseTwin, twinParams, DEFAULT as TWIN_DEFAULT } from "./twinstate.js";
export const STEPS = ["sense", "collapse", "connect", "weigh", "ask", "act", "prove"];
export const CASE_VIEWS = ["overview", ...STEPS];
export const WALKTHROUGH = "SOC-VN-01";
export const CISO_SUB = "le.minh.ciso@vietcex.example";
export const MAKER_SUB = "tran.hung@vietcex.example";
export const S = {
  view: "landing",
  workspace: null,
  filter: "",
  finding: null, extra:{},
  incident: null,
  step: "overview",
  evidence: [],
  coa: null,
  dive: null,
  hack: null,
  twin: { ...TWIN_DEFAULT },
  mapFocus: WALKTHROUGH,
  mapJewel: null,
  screen: null,
  screenGroup: null,
  screenIncident: null,
  screenStep: null,
  list: null,
  story: null,
  guide: null,
  incidents: [],
  tiers: {},
  view_data: null,
  preview: null,
  sessions: { ciso: null, maker: null },
  ceremonies: new Map(),
  inflight: false,
  gen: 0,
  ctl: null,
};
export function bump() {
  S.gen += 1;
  if (S.ctl) S.ctl.abort();
  S.ctl = new AbortController();
  return { gen: S.gen, signal: S.ctl.signal };
}
export const isCurrent = (g) => g === S.gen;
export function readHash() {
  const raw = location.hash.replace(/^#\/?/, "");
  const p = new URLSearchParams(raw);
  if (p.get("page") === "twins") { const twin = parseTwin(p); return { view: "twins", filter: "", hack: twin.selected, twin }; }
  if (p.get("page") === "architecture") {
    const arch = {};
    ["view", "ov", "sel", "flow", "threat", "scenario", "pb", "pbv"].forEach((k) => { if (p.get(k)) arch[k] = p.get(k); });
    return { view: "architecture", filter: p.get("filter") || "", hack: null, arch };
  }
  if (p.get("page") === "controls" && p.get("filter") === "crypto") return { view: "crypto", filter: "inventory" };
  if (["incidents","findings","response","work","manual","controls","engineering","operations","treasury","governance","complete","timing","board","lab","about","custody","risk","cloud","compliance","withdrawals","crypto","assurance"].includes(p.get("page"))) return { view:p.get("page"), filter:p.get("filter")||"", hack:p.get("case")||null, extra:Object.fromEntries([...p].filter(([k])=>["software","q","book","sort","n","map","finding","sev","src","stage"].includes(k))) };
  if (p.has("incident") && !p.has("screens")) {
    const step = p.get("step");
    return {
      view: "incident",
      incident: p.get("incident"),
      step: CASE_VIEWS.includes(step) ? step : "overview",
      evidence: (p.get("evidence") || "").split(",").filter(Boolean),
      coa: p.get("coa") || null,
      dive: p.get("dive") || null,
    };
  }
  if (p.has("screens") || raw === "screens") {
    return { view: "screens", screen: p.get("screens") || null, screenIncident: p.get("incident") || null, screenStep: STEPS.includes(p.get("step")) ? p.get("step") : null };
  }
  if (p.has("hack")) return { view: "twins", hack: p.get("hack"), twin: { ...TWIN_DEFAULT, selected: p.get("hack") } };
  if (raw === "replays") return { view: "twins", hack: null, twin: { ...TWIN_DEFAULT } };
  if (raw === "rollout") return { view: "rollout" };
  if (raw === "paper") return { view: "paper" };
  return { view: "landing", dive: p.get("dive") || null };
}
export function hashFor(st) {
  if (st.view === "twins") {
    const p = new URLSearchParams({ page: "twins" });
    twinParams({ ...TWIN_DEFAULT, ...(st.twin || {}), selected: (st.twin && st.twin.selected) || st.hack || null }).forEach(([k, v]) => p.set(k, v));
    return `#${p}`;
  }
  if (["incidents","findings","response","work","manual","controls","engineering","operations","treasury","governance","complete","timing","board","lab","about","custody","risk","cloud","compliance","withdrawals","crypto","assurance","architecture"].includes(st.view)) {
    const p = new URLSearchParams({page:st.view});
    if (st.filter) p.set("filter",st.filter);
    if(["custody","findings"].includes(st.view))for(const [k,v] of Object.entries(st.extra||{})) if(v)p.set(k,v);
    if (st.view === "architecture" && (!st.filter || st.filter === "map") && st.arch) Object.entries(st.arch).forEach(([k, v]) => { if (v && k !== "pb" && k !== "pbv") p.set(k, v); });
    if (st.view === "architecture" && st.filter === "playbooks" && st.arch) ["pb", "pbv"].forEach((k) => { if (st.arch[k]) p.set(k, st.arch[k]); });
    return `#${p}`;
  }
  if (st.view === "incident" && st.incident) {
    const p = new URLSearchParams();
    p.set("incident", st.incident);
    p.set("step", st.step || "overview");
    if (st.evidence && st.evidence.length) p.set("evidence", st.evidence.join(","));
    if (st.coa) p.set("coa", st.coa);
    if (st.dive) p.set("dive", st.dive);
    return `#${p}`;
  }
  if (st.view === "screens") {
    const p = new URLSearchParams();
    p.set("screens", st.screen || "");
    if (st.screenIncident) p.set("incident", st.screenIncident);
    if (st.screenStep) p.set("step", st.screenStep);
    return st.screen ? `#${p}` : "#screens";
  }
  if (st.view === "replays") return st.hack ? `#hack=${encodeURIComponent(st.hack)}` : "#replays";
  if (st.view === "rollout") return "#rollout";
  if (st.view === "paper") return "#paper";
  return st.dive ? `#/?dive=${encodeURIComponent(st.dive)}` : "#/";
}
export function writeHash() {
  const h = hashFor(S);
  if (location.hash !== h) history.replaceState(null, "", h);
}
