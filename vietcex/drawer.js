import { S } from "./state.js";
import { $, el, clear, btn } from "./util.js";
import { mountLive } from "./live.js";
let handle = null;
let trigger = null;
let onClosed = () => {};
let go = () => {};
export function init(hooks) { onClosed = hooks.onClosed || onClosed; go = hooks.go || go; }
function screen(id) { return ((S.guide || {}).screens || []).find((s) => s.id === id); }
export function open(screenId, ctx) {
  const sc = screen(screenId);
  const dlg = $("vx-drawer");
  if (!sc || !dlg) return;
  if (handle) handle.cancel();
  trigger = (ctx && ctx.trigger) || document.activeElement;
  const incident = ctx && ctx.incident;
  const bound = sc.console === "A" && !!incident;
  const con = ((S.guide || {}).consoles || []).find((c) => c.id === sc.console) || { title: "" };
  const plain = ((S.story || {}).screen_plain || {})[sc.id] || {};
  const head = clear($("vx-drawer-head"));
  head.appendChild(el("div", "vx-eyebrow", bound ? `${incident} · ${ctx.step || ""} · Console A (${con.title})` : `A lab of its own, not this incident · Console ${sc.console} (${con.title})`));
  head.appendChild(el("div", "vx-drawer-title", plain.name || sc.title));
  if (plain.what) head.appendChild(el("div", "vx-small", plain.what));
  head.appendChild(el("div", "vx-small", `What to look for: ${plain.look || sc.perspective || sc.title}`));
  const ref = el("div", "vx-small vx-muted", `Guide screen ${sc.num} · ${sc.title} · `);
  ref.appendChild(btn("Open as a full tab", "vx-btn vx-btn-quiet", () => {
    const st = { view: "screens", screen: sc.id, screenIncident: incident || null, screenStep: (ctx && ctx.step) || null };
    trigger = null;
    close();
    go(st);
  }));
  head.appendChild(ref);
  const body = clear($("vx-drawer-body"));
  handle = mountLive(body, sc, incident, { onEscape: close });
  if (!dlg.open) dlg.showModal();
}
export function close() {
  const dlg = $("vx-drawer");
  if (handle) { handle.cancel(); handle = null; }
  if (dlg && dlg.open) dlg.close();
}
export function wire() {
  const dlg = $("vx-drawer");
  $("vx-drawer-back").addEventListener("click", close);
  dlg.addEventListener("click", (ev) => { if (ev.target === dlg) close(); });
  dlg.addEventListener("close", () => {
    if (handle) { handle.cancel(); handle = null; }
    clear($("vx-drawer-body"));
    const t = trigger;
    trigger = null;
    onClosed();
    if (t && document.body.contains(t)) t.focus();
  });
}
