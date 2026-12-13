import { S, CASE_VIEWS, readHash, hashFor, writeHash, bump } from "./state.js";
import { request, clearCache } from "./api.js";
import { $, el, clear, btn, errorBox, announce } from "./util.js";
import * as landing from "./landing.js";
import * as operations from "./operations.js";
import * as incident from "./incident.js";
import * as drawer from "./drawer.js";
import * as replays from "./replay.js";
import * as rollout from "./rollout.js";
import * as paper from "./paper.js";
import * as screens from "./screens.js";
import * as architecture from "./baseline.js";
import { dismissHelp } from "./product.js";
import { PUBLIC, availableView, supportedRoute } from "./mode.js";
import { DEFAULT as TWIN_DEFAULT } from "./twinstate.js";
import {install} from "./desk.js";
let syncMenu;
const hooks = {
  go,
  openDive(id, ctx) {
    S.dive = id;
    writeHash();
    drawer.open(id, ctx);
  },
  onClosed() {
    S.dive = null;
    writeHash();
  },
};
function apply(st) {
  st = supportedRoute(st);
  S.view = st.view || "landing";
  S.focus = st.focus || null;
  S.preview = null;
  S.view_data = null;
  S.filter = st.filter || "";
  S.extra=st.extra||{};
  S.finding=S.extra.finding||null;
  S.arch = st.arch || {};
  if (PUBLIC) st = { ...st, dive: null };
  if (S.view === "incident") {
    S.incident = st.incident;
    S.step = CASE_VIEWS.includes(st.step) ? st.step : "overview";
    S.evidence = [...new Set(st.evidence || [])];
    S.coa = st.coa || null;
    S.dive = st.dive || null;
  } else {
    S.incident = null;
    S.evidence = [];
    S.coa = null;
    S.dive = st.dive || null;
  }
  if (S.view === "replays" || S.view === "twins") {
    S.hack = st.hack || null;
    S.twin = { ...TWIN_DEFAULT, ...(st.twin || {}), selected: (st.twin && st.twin.selected) || st.hack || null };
  }
  if (S.view === "screens") {
    S.screen = st.screen || null;
    S.screenIncident = st.screenIncident || null;
    S.screenStep = st.screenStep || null;
  }
}
function go(st) {
  apply(st);
  const h = hashFor(S);
  if (location.hash !== h) history.pushState(null, "", h);
  route();
  const main = $("vx-main");
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
async function ensureList(main) {
  if (S.list) return true;
  landing.renderLoading(main);
  const generation = S.gen;
  try {
    S.list = await request("/api/vietcex/cases", { signal: S.ctl && S.ctl.signal });
    return generation === S.gen;
  } catch (e) {
    if (generation !== S.gen || e.superseded) return false;
    clear(main).appendChild(errorBox(e, () => route()));
    return false;
  }
}
function markNav() {
  const here = S.view === "incident" ? "incidents" : ["screens","paper","rollout"].includes(S.view) ? "manual" : S.view === "replays" ? "twins" : S.view;
  document.querySelectorAll(".vx-topnav a").forEach((a) => {
    if (a.dataset.view === here) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}
async function route() {
  dismissHelp();
  screens.teardown();
  markNav();
  syncMenu?.(S.view);
  const main = clear($("vx-main"));
  main.removeAttribute("aria-busy");
  document.body.dataset.view = S.view;
  if (["landing","incidents","findings","response","work","manual","twins","replays","controls","engineering","operations","treasury","governance","complete","timing","board","lab","about","custody","risk","cloud","compliance","withdrawals","crypto","assurance"].includes(S.view)) {
    await operations.load(main);
  } else if (S.view === "architecture") {
    bump();
    await architecture.render(main);
  } else if (S.view === "incident") {
    await incident.load(main);
  } else if (S.view === "rollout") {
    bump();
    rollout.render(main);
  } else if (S.view === "screens") {
    bump();
    if (await ensureList(main)) { clear(main); main.removeAttribute("aria-busy"); screens.render(main); }
  } else if (S.view === "paper") {
    bump();
    if (await ensureList(main)) { clear(main); main.removeAttribute("aria-busy"); paper.render(main); }
  } else {
    bump();
    if (await ensureList(main)) {
      clear(main);
      main.removeAttribute("aria-busy");
      landing.render(main);
    }
  }
  if (S.dive && !$("vx-drawer").open) drawer.open(S.dive, { incident: S.view === "incident" ? S.incident : null, step: S.step });
}
function onKey(ev) {
  const t = ev.target;
  if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || (t.getAttribute && t.getAttribute("role") === "tab"))) return;
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
  if ($("vx-drawer").open) return;
  if (S.view === "incident" && (ev.key === "ArrowRight" || ev.key === "ArrowLeft")) {
    const i = CASE_VIEWS.indexOf(S.step) + (ev.key === "ArrowRight" ? 1 : -1);
    if (i >= 0 && i < CASE_VIEWS.length) go({ view: "incident", incident: S.incident, step: CASE_VIEWS[i], evidence: S.evidence, coa: S.coa });
    ev.preventDefault();
  } else if (ev.key === "R" && ev.shiftKey && !PUBLIC) {
    resetDemo();
  }
}
async function resetDemo() {
  if (!window.confirm("Reset the environment? This clears every approval record, ceremony and ledger entry made in this session.")) return;
  bump();
  try {
    await request("/api/vietcex/reset", { body: {} });
    clearCache();
    S.ceremonies.clear();
    S.sessions = { ciso: null, maker: null };
    S.list = null;
    S.view_data = null;
    announce("The environment was reset to a clean engine state.");
    go({ view: "landing" });
  } catch (e) {
    $("vx-main").prepend(errorBox(e));
  }
}
function curTheme() { return document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"); }
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem("color-scheme", t); } catch (_) {  }
  $("vx-theme-btn").textContent = t === "dark" ? "Light theme" : "Dark theme";
}
async function boot() {
  syncMenu=install(go,()=>S.workspace);
  $("vx-theme-btn").textContent = curTheme() === "dark" ? "Light theme" : "Dark theme";
  $("vx-theme-btn").addEventListener("click", () => setTheme(curTheme() === "dark" ? "light" : "dark"));
  if ($("vx-reset-btn")) $("vx-reset-btn").addEventListener("click", resetDemo);
  document.querySelectorAll(".vx-topnav a[data-view]").forEach(a => {
    if (!availableView(a.dataset.view)) a.remove();
  });
  document.querySelectorAll(".vx-topnav a[data-view], #vx-nav-brand").forEach((link) => {
    link.addEventListener("click", (ev) => {
      if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      ev.preventDefault();
      go({ view: link.dataset.view || "landing" });
    });
  });
  document.addEventListener("keydown", onKey);
  [landing, incident, replays, rollout, paper, screens, operations].forEach((m) => m.init(hooks));
  drawer.init(hooks);
  drawer.wire();
  try {
    const [story, guide, incs] = PUBLIC
      ? [await request("/api/vietcex/story"), { screens: [], consoles: [], phases: [] }, { incidents: [], tiers: {} }]
      : await Promise.all([request("/api/vietcex/story"), request("/api/vietcex/guide"), request("/api/vietcex/incidents")]);
    S.story = story;
    S.guide = guide;
    S.incidents = incs.incidents;
    S.tiers = incs.tiers;
  } catch (e) {
    clear($("vx-main")).appendChild(errorBox(e, () => location.reload()));
    return;
  }
  apply(readHash());
  writeHash();
  window.addEventListener("hashchange", () => { apply(readHash()); writeHash(); route(); window.scrollTo(0,0); });
  route();
}
boot();
export { el, btn };
