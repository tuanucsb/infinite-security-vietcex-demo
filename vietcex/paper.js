import { S, WALKTHROUGH } from "./state.js";
import { el, btn, pageHead } from "./util.js";
let go = () => {};
export function init(hooks) { go = hooks.go; }
function figure(file, caption) {
  const fig = el("figure", "vx-paperfig");
  const a = el("a");
  a.href = `/vietcex/paper/figures/${file}`;
  a.target = "_blank";
  a.rel = "noopener";
  const img = document.createElement("img");
  img.src = a.href;
  img.alt = caption;
  img.loading = "lazy";
  a.appendChild(img);
  fig.appendChild(a);
  fig.appendChild(el("figcaption", "vx-small vx-muted", `${caption} Select the image to enlarge it.`));
  return fig;
}
function readBtn(p, label, cls) {
  const a = el("a", cls, label);
  a.href = p.pdf;
  a.target = "_blank";
  a.rel = "noopener";
  return a;
}
export function render(main) {
  const p = (S.story || {}).paper;
  if (!p) { main.appendChild(el("p", "vx-muted", "The paper is not available.")); return; }
  const info = (S.list && S.list.step_info) || {};
  const head = pageHead("The research behind this environment", "The paper this brain comes from", p.plain);
  main.appendChild(head);
  main.appendChild(el("p", "vx-paper-title", p.title));
  main.appendChild(el("p", "vx-small vx-muted", `${p.author} · ${p.date} · ${p.edition}`));
  const row = el("div", "vx-row");
  row.appendChild(readBtn(p, "Read the paper (PDF, opens in a new tab)", "vx-btn vx-btn-primary vx-btn-lg"));
  row.appendChild(btn(`See it working: ${WALKTHROUGH} →`, "vx-btn vx-btn-lg", () => go({ view: "incident", incident: WALKTHROUGH, step: "sense", evidence: [], coa: null })));
  main.appendChild(row);
  main.appendChild(el("div", "vx-banner vx-small", p.note));
  main.appendChild(el("h2", "vx-h2", "The paper's five pillars, and where to see each one here"));
  p.pillars.forEach((pl) => {
    const card = el("section", "vx-card vx-pillar");
    const text = el("div");
    text.appendChild(el("h3", "vx-divecard-name", pl.name));
    text.appendChild(el("p", null, pl.plain));
    text.appendChild(el("p", "vx-small vx-muted", `Paper section ${pl.section}`));
    const r = el("div", "vx-row");
    r.appendChild(el("span", "vx-small", "See it in the hot-wallet incident:"));
    pl.steps.forEach((st) => r.appendChild(btn(`${(info[st] || {}).label || st} · ${(info[st] || {}).subtitle || ""}`, "vx-btn", () => go({ view: "incident", incident: WALKTHROUGH, step: st, evidence: [], coa: null }))));
    text.appendChild(r);
    card.appendChild(text);
    card.appendChild(figure(pl.figure, pl.caption));
    main.appendChild(card);
  });
  main.appendChild(el("h2", "vx-h2", "More figures from the paper"));
  const grid = el("div", "vx-divegrid");
  p.more.forEach((m) => grid.appendChild(figure(m.figure, m.caption)));
  main.appendChild(grid);
  main.appendChild(el("h2", "vx-h2", "What is in the paper"));
  const ul = el("ul", "vx-bullets");
  p.sections.forEach((t) => ul.appendChild(el("li", null, t)));
  main.appendChild(ul);
  main.appendChild(readBtn(p, "Read the paper (PDF)", "vx-btn vx-btn-primary"));
}
