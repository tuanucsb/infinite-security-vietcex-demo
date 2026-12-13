export const $ = (id) => document.getElementById(id);
export function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined && text !== null) n.textContent = String(text);
  return n;
}
const SVG_NS = "http://www.w3.org/2000/svg";
export function svg(tag, attrs, text) {
  const n = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs || {}).forEach(([k, v]) => { if (v !== undefined && v !== null) n.setAttribute(k, String(v)); });
  if (text !== undefined && text !== null) n.textContent = String(text);
  return n;
}
export function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }
export function btn(label, cls, onClick) {
  const b = el("button", cls || "vx-btn", label);
  b.type = "button";
  if (onClick) b.addEventListener("click", onClick);
  return b;
}
export function nice(t) {
  return String(t || "").replace(/\s*<->\s*/g, " ↔ ").replace(/\s*->\s*/g, " → ");
}
export function pct(x) {
  return typeof x === "number" && Number.isFinite(x) ? `${(x * 100).toFixed(1)}%` : "not reported";
}
export function fill(tpl, ctx) {
  return String(tpl || "").replace(/\{(\w+)\}/g, (_, k) => (ctx[k] === undefined || ctx[k] === null ? "not reported" : String(ctx[k])));
}
export function verdictClass(v) {
  const s = String(v || "").toUpperCase();
  if (s === "RESTRICT" || /REFUSED|FORBIDDEN|ERROR/.test(s)) return "vx-v-danger";
  if (s === "SHIP" || /EXECUTED|VERIFIED|PASS/.test(s)) return "vx-v-ok";
  return "vx-v-warn";
}
export function announce(text) {
  const r = $("vx-announce");
  if (!r) return;
  r.textContent = "";
  window.setTimeout(() => { r.textContent = text; }, 30);
}
export function errorBox(e, retry) {
  const box = el("div", "vx-error");
  box.setAttribute("role", "alert");
  const route = e && e.route ? ` (${e.route})` : "";
  if (e && e.publicDemo) { box.appendChild(el("div", null, e.message)); return box; }
  box.appendChild(el("div", null, `The engine didn't answer${route}: ${e && e.message ? e.message : e}. Nothing is shown in its place.`));
  if (retry) box.appendChild(btn("Retry", "vx-btn", retry));
  return box;
}
export function kindTag(kind) {
  const words = { observed: "observed", computed: "computed", modeled: "modeled", assumed: "assumed", preview: "previewed", recorded: "recorded" };
  return el("span", `vx-kind vx-kind-${kind}`, words[kind] || kind);
}
export function pageHead(eyebrow, title, lede, cls) {
  const head = el("section", "vx-head");
  if (eyebrow) head.appendChild(el("p", "vx-eyebrow", eyebrow));
  head.appendChild(el("h1", cls ? `vx-h1 ${cls}` : "vx-h1", title));
  if (lede) head.appendChild(el("p", "vx-lede", lede));
  return head;
}
let tabSeq = 0;
export function tabs(items, selectedId, render, label) {
  tabSeq += 1;
  const uid = `vx-tabs-${tabSeq}`;
  const wrap = el("div", "vx-tabset");
  const list = el("div", "vx-tabs");
  list.setAttribute("role", "tablist");
  if (label) list.setAttribute("aria-label", label);
  const panel = el("div", "vx-tabpanel");
  panel.setAttribute("role", "tabpanel");
  panel.id = `${uid}-panel`;
  panel.tabIndex = 0;
  let current = null;
  const buttons = items.map((it) => {
    const b = btn(it.label, "vx-tab", () => select(it.id, true));
    b.setAttribute("role", "tab");
    b.id = `${uid}-${it.id}`;
    b.dataset.tab = it.id;
    b.setAttribute("aria-controls", panel.id);
    list.appendChild(b);
    return b;
  });
  function select(id, byUser) {
    if (!items.some((it) => it.id === id)) return;
    current = id;
    buttons.forEach((b) => {
      const on = b.dataset.tab === id;
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
      if (on) {
        panel.setAttribute("aria-labelledby", b.id);
        if (byUser && b.scrollIntoView) b.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    });
    clear(panel);
    render(panel, id, !!byUser);
  }
  list.addEventListener("keydown", (ev) => {
    const i = items.findIndex((it) => it.id === current);
    let j = -1;
    if (ev.key === "ArrowRight") j = (i + 1) % items.length;
    else if (ev.key === "ArrowLeft") j = (i - 1 + items.length) % items.length;
    else if (ev.key === "Home") j = 0;
    else if (ev.key === "End") j = items.length - 1;
    if (j < 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    select(items[j].id, true);
    buttons[j].focus();
  });
  wrap.appendChild(list);
  wrap.appendChild(panel);
  if (items.length) select(items.some((it) => it.id === selectedId) ? selectedId : items[0].id, false);
  return { node: wrap, select, panel };
}
