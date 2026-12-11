import { S, WALKTHROUGH, writeHash } from "./state.js";
import { el, clear, btn, tabs, pageHead, nice } from "./util.js";
import { mountLive } from "./live.js";
let go = () => {};
let openDive = () => {};
export function init(hooks) { go = hooks.go; openDive = hooks.openDive; }
let live = null;
export function teardown() { if (live) { live.cancel(); live = null; } }
const screenOf = (id) => ((S.guide || {}).screens || []).find((s) => s.id === id);
const plainOf = (id) => ((S.story || {}).screen_plain || {})[id] || {};
const tabItems = (ids) => ids.filter(screenOf).map((id) => ({ id, label: plainOf(id).tab || plainOf(id).name || screenOf(id).title }));
const CORRECTIONS = {
  "7": {
    date: "2026-12-10",
    text: "Correction: this screen suggests moving a Taproot vault to \"BIP-360 P2MR\". BIP-360 is a Draft Bitcoin soft-fork proposal; it is not activated and cannot be used for customer funds. What is available today is a fresh hashed-key output (such as P2WPKH) that is never reused, which hides the public key only until it is spent. The checks on this screen are demonstrations on synthetic inputs, not evidence of a standards-validated post-quantum deployment. The current view is Controls → Cryptographic readiness.",
  },
};
function explain(panel, id) {
  const sc = screenOf(id);
  const p = plainOf(id);
  panel.appendChild(el("h3", "vx-tab-title", p.name || sc.title));
  if (p.what) panel.appendChild(el("p", "vx-tab-what", p.what));
  if (p.look) {
    const l = el("p", "vx-tab-look");
    l.appendChild(el("strong", null, "What to look for: "));
    l.appendChild(el("span", null, p.look));
    panel.appendChild(l);
  }
  const fix = CORRECTIONS[id];
  if (fix) {
    const c = el("div", "vx-banner");
    c.setAttribute("role", "note");
    c.appendChild(el("p", "vx-small", fix.text));
    c.appendChild(el("p", "vx-small vx-muted", `Correction dated ${fix.date}`));
    panel.appendChild(c);
  }
  panel.appendChild(el("p", "vx-small vx-muted", `Guide screen ${sc.num} · ${sc.title}`));
  return sc;
}
function showLive(panel, sc, incident) {
  teardown();
  const host = el("div", "vx-live-host");
  panel.appendChild(host);
  live = mountLive(host, sc, incident, {});
}
export function stepTabs(ids, ctx) {
  return tabs(tabItems(ids), ids[0], (panel, id) => {
    const sc = explain(panel, id);
    const row = el("div", "vx-row");
    const open = btn("Open this screen", "vx-btn vx-btn-primary", (ev) => openDive(id, { incident: ctx.incident, step: ctx.step, trigger: ev.currentTarget }));
    open.dataset.dive = id;
    row.appendChild(open);
    row.appendChild(btn("Open as a full tab", "vx-btn", () => go({ view: "screens", screen: sc.id, screenIncident: ctx.incident, screenStep: ctx.step })));
    panel.appendChild(row);
  }, "Screens for this step").node;
}
export function liveTabs(ids, opts) {
  const o = opts || {};
  let seen = !!o.eager;
  const set = tabs(tabItems(ids), o.selected, (panel, id, byUser) => {
    const sc = explain(panel, id);
    if (o.onSelect) o.onSelect(id);
    const incident = sc.console === "A" ? (o.incident ? o.incident() : null) : null;
    if (o.extra) o.extra(panel, sc);
    if (byUser || seen) showLive(panel, sc, incident);
    else {
      const wait = el("p", "vx-small vx-muted", "The live screen loads when this section is on screen.");
      panel.appendChild(wait);
      const io = new IntersectionObserver((entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        seen = true;
        if (!panel.contains(wait)) return;
        wait.remove();
        showLive(panel, sc, incident);
      }, { rootMargin: "0px 0px -15% 0px" });
      io.observe(panel);
    }
  }, o.label || "Screens");
  return set;
}
export function render(main) {
  const story = S.story || {};
  const groups = story.screen_groups || [];
  const all = groups.reduce((a, g) => a.concat(g.ids), []).filter(screenOf);
  if (!S.screen || !all.includes(S.screen)) S.screen = all[0];
  const inGroup = (gid) => (gid === "all" ? all : (groups.find((g) => g.id === gid) || { ids: [] }).ids.filter(screenOf));
  if (!S.screenGroup || !inGroup(S.screenGroup).includes(S.screen)) S.screenGroup = (groups.find((g) => g.ids.includes(S.screen)) || { id: "all" }).id;
  if (!S.screenIncident) S.screenIncident = WALKTHROUGH;
  if (S.screenStep) {
    main.appendChild(btn(`← Back to ${S.screenIncident} · ${S.screenStep}`, "vx-btn vx-btn-quiet", () => go({ view: "incident", incident: S.screenIncident, step: S.screenStep, evidence: [], coa: null })));
  }
  main.appendChild(pageHead("Product manual / Demo and training library", "Demo and training library",
    `The ${all.length} screens of the earlier demo consoles, kept for training, sales and board briefings, and four hands-on tools the product does not have yet. They are not part of the operating workflow, and some show earlier behaviour. For operational work use the CISO dashboard, the incident queue, Controls and the response center.`));
  const chips = el("div", "vx-chips");
  chips.setAttribute("role", "group");
  chips.setAttribute("aria-label", "Groups of screens");
  const body = el("div");
  const draw = () => {
    clear(chips);
    groups.concat([{ id: "all", name: "All screens" }]).forEach((g, n) => {
      const b = btn(`${g.id === "all" ? "" : `${n + 1} · `}${g.name} (${inGroup(g.id).length})`, "vx-chip", () => {
        S.screenGroup = g.id;
        if (!inGroup(g.id).includes(S.screen)) S.screen = inGroup(g.id)[0];
        writeHash();
        draw();
      });
      b.setAttribute("aria-pressed", S.screenGroup === g.id ? "true" : "false");
      chips.appendChild(b);
    });
    teardown();
    clear(body);
    const cur = groups.find((g) => g.id === S.screenGroup);
    body.appendChild(el("p", "vx-lede vx-group-desc", cur ? cur.desc : "Every screen, in the order of the four questions."));
    const set = liveTabs(inGroup(S.screenGroup), {
      selected: S.screen,
      eager: true,
      label: "Screens",
      incident: () => S.screenIncident,
      onSelect: (id) => { S.screen = id; writeHash(); },
      extra: (panel, sc) => {
        if (sc.console !== "A") {
          panel.appendChild(el("p", "vx-small", "This screen is a lab of its own. It does not follow an incident."));
          return;
        }
        const row = el("label", "vx-row vx-small");
        row.appendChild(el("span", null, "Incident shown in the console:"));
        const sel = el("select", "vx-select");
        ((S.list && S.list.cases) || []).slice().sort((a, b) => a.scenario_id.localeCompare(b.scenario_id)).forEach((c) => {
          const o = el("option", null, `${c.scenario_id} · ${nice(c.title)}`);
          o.value = c.scenario_id;
          o.selected = c.scenario_id === S.screenIncident;
          sel.appendChild(o);
        });
        sel.addEventListener("change", () => { S.screenIncident = sel.value; writeHash(); set.select(sc.id, true); });
        row.appendChild(sel);
        panel.appendChild(row);
      },
    });
    body.appendChild(set.node);
  };
  main.appendChild(chips);
  main.appendChild(body);
  draw();
}
