import { S } from "./state.js";
import { request } from "./api.js";
import { el, btn, clear, errorBox } from "./util.js";
import { panel, table } from "./ui.js";
const PTONE = { P0: "danger", P1: "warn", P2: "muted" };
const COVER = { partial: ["warn", "partly covered"], none: ["danger", "not covered"] };
const KIND = { incident: "Incident", threat: "Threat", boundary: "Boundary", requirement: "Requirement", hanoi: "Hanoi capability",
  guard: "Guard", relation: "Relation", service: "Service", "implementation item": "Implementation item", "AWS attack-path test": "AWS attack-path test",
  policy: "Policy", unknown: "Unresolved" };
const chip = (tone, label) => el("span", `vx-outcome vx-outcome-${tone}`, label);
function state() { S.arch = S.arch || {}; return S.arch; }
function link(text, href) { const a = el("a", "vx-small", text); a.href = href; return a; }
function refNode(r) {
  if (r.kind === "incident") return link(r.ref, `#page=incidents&case=${encodeURIComponent(r.ref)}`);
  if (r.kind === "threat") return link(`${r.ref} · ${r.label}`, `#page=architecture&filter=map&threat=${encodeURIComponent(r.ref)}`);
  if (r.kind === "service") return link(`${r.ref} · ${r.label}`, `#page=architecture&filter=map&sel=${encodeURIComponent(r.ref)}`);
  return el("span", "vx-small", r.label && r.label !== r.ref ? `${r.ref} · ${r.label}` : r.ref);
}
export function render(box) {
  clear(box).appendChild(el("p", "vx-muted", "Loading…"));
  const go = async () => {
    try { const d = await request("/api/vietcex/baseline/stack-gaps"); clear(box); draw(box, d); }
    catch (e) { clear(box).appendChild(errorBox(e, go)); }
  };
  go();
}
function draw(box, d) {
  const s = d.summary;
  const head = panel(`${s.gaps} technology-stack gaps · ${s.conflicts} source conflicts`,
    "Vulnerabilities tied to VietCEX's chosen technology that the console does not yet model or check, found by reviewing the technology documents "
    + "against the console's architecture, threats, incidents, guards and requirements. Each record comes from that review: it does not observe a deployed system and never counts as production validation.");
  const facts = el("div", "vx-arch-facts");
  [["P0 · money or licence", `${s.by_priority.P0}`], ["P1 · realistic path", `${s.by_priority.P1}`], ["P2 · narrower or roadmap", `${s.by_priority.P2}`],
    ["Partly covered today", `${s.by_coverage.partial}`], ["Not covered", `${s.by_coverage.none}`], ["Production validated", `${s.production_validated}`],
    ["Review", `${d.source.reviewed} · ${d.version}`]].forEach(([k, v]) => {
    const f = el("div", "vx-arch-fact");
    f.append(el("span", "vx-small vx-muted", k), el("strong", null, v));
    facts.appendChild(f);
  });
  head.appendChild(facts);
  head.appendChild(el("p", "vx-small vx-muted", `Source: ${d.source.documents}. Review digest ${d.source.sha256.slice(0, 16)}….`));
  box.appendChild(head);
  const a = state();
  const seg = el("div", "vx-seg");
  seg.setAttribute("role", "group");
  seg.setAttribute("aria-label", "Stack gap views");
  const VIEWS = [["gaps", "Gaps by priority"], ["conflicts", "Source conflicts"]];
  const out = el("div");
  const show = (v) => {
    a.sgv = v;
    seg.querySelectorAll("button").forEach((x) => { const on = x.dataset.v === v; x.classList.toggle("is-on", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
    clear(out);
    if (v === "conflicts") conflicts(out, d); else gaps(out, d);
  };
  VIEWS.forEach(([v, label]) => { const x = btn(label, "vx-seg-btn", () => show(v)); x.dataset.v = v; seg.appendChild(x); });
  box.append(seg, out);
  show(VIEWS.some(([v]) => v === a.sgv) ? a.sgv : "gaps");
}
function gaps(out, d) {
  const a = state();
  const grid = el("div", "vx-pb-grid");
  const list = el("nav", "vx-pb-list");
  list.setAttribute("aria-label", "Stack gaps by priority");
  const detailBox = el("div", "vx-pb-detail");
  detailBox.setAttribute("aria-live", "polite");
  grid.append(list, detailBox);
  out.appendChild(grid);
  const buttons = [];
  ["P0", "P1", "P2"].forEach((p) => {
    const items = d.gaps.filter((g) => g.priority === p);
    if (!items.length) return;
    const sec = el("div", "vx-pb-dom");
    sec.appendChild(el("h3", "vx-h4", `${p} · ${d.priorities[p]}`));
    items.forEach((g) => {
      const b = btn("", "vx-pb-item", () => pick(g.id));
      b.dataset.id = g.id;
      b.append(el("span", "vx-pb-id", g.id), el("span", "vx-pb-title", g.title), el("span", "vx-pb-badge", COVER[g.coverage.status][1]));
      sec.appendChild(b);
      buttons.push(b);
    });
    list.appendChild(sec);
  });
  function pick(id) {
    a.gap = id;
    buttons.forEach((b) => b.setAttribute("aria-current", b.dataset.id === id ? "true" : "false"));
    clear(detailBox);
    detail(detailBox, d.gaps.find((g) => g.id === id));
  }
  pick(d.gaps.some((g) => g.id === a.gap) ? a.gap : d.gaps[0].id);
}
function detail(box, g) {
  const head = el("div", "vx-arch-head");
  head.append(el("span", "vx-eyebrow", `${g.id} · ${g.priority}`), el("h2", "vx-h2", g.title));
  const badges = el("p");
  badges.append(chip(PTONE[g.priority] || "muted", g.priority), document.createTextNode(" "), chip(...COVER[g.coverage.status]), document.createTextNode(" "),
    chip("muted", "document review · not production validated"));
  head.appendChild(badges);
  const kv = el("dl", "vx-arch-kv");
  kv.append(el("dt", null, "Stack component"), el("dd", null, g.component));
  head.appendChild(kv);
  box.appendChild(head);
  const sec = (title, body) => { const p = panel(title); if (typeof body === "string") p.appendChild(el("p", "vx-small", body)); else p.appendChild(body); box.appendChild(p); };
  sec("Attack or failure path", g.attack_path);
  sec("Why it matters for an exchange", g.why_it_matters);
  const cov = el("div");
  cov.appendChild(el("p", "vx-small", g.coverage.today));
  if (g.coverage.refs.length) {
    const ul = el("ul", "vx-small");
    g.coverage.refs.forEach((r) => { const li = el("li"); li.append(el("span", "vx-muted", `${KIND[r.kind] || r.kind}: `), refNode(r)); ul.appendChild(li); });
    cov.appendChild(ul);
  } else {
    cov.appendChild(el("p", "vx-small vx-muted", "Nothing in the console touches this path yet."));
  }
  sec("What the console covers today", cov);
  const where = el("div");
  if (g.services.length) {
    const p = el("p", "vx-small");
    p.appendChild(document.createTextNode("Services on the map: "));
    g.services.forEach((s, i) => { if (i) p.appendChild(document.createTextNode(" · ")); p.appendChild(link(s.name, `#page=architecture&filter=map&sel=${encodeURIComponent(s.id)}`)); });
    where.appendChild(p);
  }
  if (g.unmodeled_components.length) where.appendChild(el("p", "vx-small", `Not on the map yet: ${g.unmodeled_components.join(" · ")}.`));
  sec("Where it sits", where);
  const todo = el("ul", "vx-small");
  g.to_cover.forEach((t) => todo.appendChild(el("li", null, t)));
  sec("What it would take to cover it", todo);
  box.appendChild(el("p", "vx-small vx-muted", `Sources: ${g.sources.join(" · ")}.`));
}
function conflicts(out, d) {
  const p = panel("Contradictions between the technology documents",
    "Places where two VietCEX technology documents disagree. The console shows them as source conflicts and does not settle them: each needs an owner's decision.");
  p.appendChild(table(["ID", "One document says", "Another says", "Where", "Related"], d.conflicts.map((c) => [c.id, c.claim, c.counter, c.where, c.related || "—"])));
  out.appendChild(p);
}
