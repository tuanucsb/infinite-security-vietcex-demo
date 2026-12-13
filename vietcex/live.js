import { S } from "./state.js";
import { el, btn, announce } from "./util.js";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(doc, sel, ms, alive) {
  const end = Date.now() + ms;
  for (;;) {
    if (!alive()) return null;
    const n = doc.querySelector(sel);
    if (n && !n.disabled) return n;
    if (Date.now() > end) return null;
    await sleep(150);
  }
}
export function actionsFor(sc, incident) {
  const acts = [];
  if (sc.console === "A" && incident) acts.push({ click: `#vn-scenario-tabs [title^='${incident}']` }, { wait: 900 });
  return acts.concat(sc.load || []);
}
export function limitFor(actions) {
  const waits = actions.reduce((t, a) => t + (a.wait || 0) + (a.click || a.set || a.select ? 350 : 0), 0);
  return waits + 6000;
}
async function runActions(frame, actions, alive) {
  let doc;
  try { doc = frame.contentDocument; } catch (_) { return { ok: false, why: "the console is not readable" }; }
  if (!doc) return { ok: false, why: "the console did not load" };
  for (const a of actions) {
    if (!alive()) return { ok: false, why: "superseded" };
    if (a.wait) { await sleep(a.wait); continue; }
    if (a.theme || a.close) continue;
    const sel = a.click || a.scroll || (a.set || a.select || [])[0];
    const n = await waitFor(doc, sel, 6000, alive);
    if (!n) return { ok: false, why: `not found in the console: ${sel}` };
    const keep = [window.scrollX, window.scrollY];
    n.scrollIntoView({ block: a.scroll ? "start" : "center" });
    window.scrollTo({ left: keep[0], top: keep[1], behavior: "instant" });
    if (a.click) { n.click(); await sleep(350); }
    if (a.set || a.select) {
      n.value = (a.set || a.select)[1];
      n.dispatchEvent(new Event("input", { bubbles: true }));
      n.dispatchEvent(new Event("change", { bubbles: true }));
      await sleep(250);
    }
  }
  return { ok: true };
}
export function confirmContext(frame, sc, incident) {
  try {
    if (sc.console === "A" && incident) {
      const q = new URLSearchParams(frame.contentWindow.location.search);
      return q.get("scenario") === incident ? { ok: true } : { ok: false, why: `the console shows ${q.get("scenario") || "no incident"}, not ${incident}` };
    }
    const last = (sc.load || []).slice().reverse().find((a) => a.click || a.scroll);
    const sel = last && (last.click || last.scroll);
    if (sel && !frame.contentDocument.querySelector(sel)) return { ok: false, why: `the panel ${sel} is not on screen` };
    return { ok: true };
  } catch (_) {
    return { ok: false, why: "the console is not readable" };
  }
}
function fullUrl(sc, incident) {
  const q = new URLSearchParams();
  if (sc.console === "A" && incident) { q.set("scenario", incident); q.set("stage", "incident"); }
  return sc.src + (q.toString() ? `?${q}` : "");
}
function fallback(box, status, sc, why, retry, incident) {
  status.textContent = why;
  const fig = el("figure", "vx-fallback");
  const img = document.createElement("img");
  img.alt = `Guide figure: Screen ${sc.num}, ${sc.title}`;
  img.src = `/vietcex/figures/${sc.figure}`;
  fig.appendChild(img);
  fig.appendChild(el("figcaption", "vx-small", "Static figure from the guide · the live console did not confirm this incident · not a live result"));
  box.appendChild(fig);
  const row = el("div", "vx-row");
  if (retry) row.appendChild(btn("Retry the live console", "vx-btn", retry));
  const a = el("a", "vx-btn", "Open the full console in a new tab");
  a.href = fullUrl(sc, incident);
  a.target = "_blank";
  a.rel = "noopener";
  row.appendChild(a);
  box.appendChild(row);
}
export function mountLive(host, sc, incident, opts) {
  const o = opts || {};
  const bound = sc.console === "A" && !!incident;
  const con = ((S.guide || {}).consoles || []).find((c) => c.id === sc.console) || { title: "" };
  let cancelled = false;
  let timer = null;
  let inner = null;
  const alive = () => !cancelled;
  const box = el("div", "vx-live");
  const status = el("div", "vx-small vx-live-status", "Loading the live console…");
  status.setAttribute("aria-live", "polite");
  box.appendChild(status);
  host.appendChild(box);
  const handle = {
    cancel() {
      cancelled = true;
      if (timer) clearTimeout(timer);
      if (inner) inner.cancel();
    },
  };
  const retry = () => {
    cancelled = true;
    if (timer) clearTimeout(timer);
    box.remove();
    inner = mountLive(host, sc, incident, o);
  };
  if (window.matchMedia("(max-width: 600px)").matches) {
    fallback(box, status, sc, "On a phone the live console opens in its own tab.", null, incident);
    return handle;
  }
  const f = document.createElement("iframe");
  f.className = "vx-embed-frame";
  f.title = `Screen ${sc.num}: ${sc.title} (live console ${con.route || sc.src})`;
  const q = new URLSearchParams();
  const theme = document.documentElement.dataset.theme;
  if (theme) q.set("theme", theme);
  f.src = sc.src + (q.toString() ? `?${q}` : "");
  box.appendChild(f);
  const actions = actionsFor(sc, incident);
  let settled = false;
  timer = setTimeout(() => {
    if (cancelled || settled) return;
    settled = true;
    f.remove();
    fallback(box, status, sc, "The live console did not confirm this incident in time.", retry, incident);
  }, limitFor(actions));
  f.addEventListener("load", async () => {
    if (o.onEscape) {
      try {
        f.contentDocument.addEventListener("keydown", (ev) => {
          if (ev.key !== "Escape") return;
          if (f.contentDocument.querySelector("dialog[open]")) return;
          o.onEscape();
        });
      } catch (_) {  }
    }
    const r = await runActions(f, actions, alive);
    if (cancelled || settled) return;
    const c = r.ok ? confirmContext(f, sc, incident) : r;
    settled = true;
    clearTimeout(timer);
    if (c.ok) {
      status.textContent = bound ? `Live console confirmed on ${incident}.`
        : sc.console === "A" ? "Live console loaded: the exchange-wide view, with no incident chosen."
          : "Live console loaded. It is a lab of its own and does not show an incident.";
      announce(status.textContent);
    } else {
      f.remove();
      fallback(box, status, sc, `The live console did not confirm this incident: ${c.why}.`, retry, incident);
    }
  });
  return handle;
}
