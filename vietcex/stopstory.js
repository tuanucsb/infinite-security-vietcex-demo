import { request } from "./api.js";
import { el, nice, errorBox } from "./util.js";
const BASIS = { computed: "computed", modeled: "modeled", recorded_verification: "recorded verification" };
function chainView(chain) {
  const ol = el("ol", "vx-stop-chain");
  ol.setAttribute("aria-label", "Attack route, in order");
  chain.forEach((c, i) => {
    const cut = c.stopped_by.length > 0;
    const li = el("li", `vx-stop-node${cut ? " is-cut" : ""}`);
    li.append(el("div", "vx-small vx-muted", `${i + 1} · ${c.where}`), el("div", null, nice(c.label)));
    if (c.link_into === "unknown") li.appendChild(el("div", "vx-small vx-muted", "Link into this step not yet proven"));
    if (cut) {
      const tag = el("div", "vx-small vx-stop-tag", "✕ Stopped here");
      tag.title = c.stopped_by.join(" · ");
      li.appendChild(tag);
    }
    ol.appendChild(li);
    if (i < chain.length - 1) {
      const arrow = el("li", "vx-muted vx-stop-arrow", "→");
      arrow.setAttribute("aria-hidden", "true");
      ol.appendChild(arrow);
    }
  });
  return ol;
}
function phaseView(p, i) {
  const li = el("li", "vx-stop-phase");
  const head = el("div");
  head.append(el("strong", null, `${i + 1}. ${p.title}`), el("span", "vx-small vx-muted", ` · ${BASIS[p.basis] || p.basis}`));
  li.append(head, el("p", "vx-body-text", p.text));
  (p.actions || []).forEach((a) => {
    const box = el("div", "vx-small vx-stop-action");
    box.append(el("div", null, nice(a.title)));
    if (a.cuts.length) box.appendChild(el("div", null, `Cuts the route at: ${a.cuts.map(nice).join(" · ")}`));
    box.appendChild(el("div", "vx-muted", [a.keeps, `approval: ${a.approval}${a.four_eyes ? " (two-person rule)" : ""}`, a.minutes ? `about ${a.minutes} min` : null, a.reversible].filter(Boolean).join(" · ")));
    li.appendChild(box);
  });
  return li;
}
export function render(box, scenarioId) {
  const sec = el("section", "vx-work-panel");
  sec.id = "vx-stop-story";
  sec.append(el("h2", "vx-h2", "How Infinite Security stops it"),
    el("p", "vx-small vx-muted", "The attack route, where the recommended containment cuts it, and the engine's six steps from alerts to verified containment."));
  const body = el("div", null, "Loading…");
  sec.appendChild(body);
  box.appendChild(sec);
  request(`/api/vietcex/stop-story/${encodeURIComponent(scenarioId)}`).then((s) => {
    body.textContent = "";
    if (s.chain?.length) body.appendChild(chainView(s.chain));
    const ol = el("ol", "vx-stop-phases");
    s.phases.forEach((p, i) => ol.appendChild(phaseView(p, i)));
    body.appendChild(ol);
    if (s.feature) {
      const f = el("div", "vx-stop-feature");
      f.append(el("strong", null, `Product feature under attack: ${s.feature.feature}`), el("p", "vx-body-text", s.feature.control));
      const tests = el("ul", "vx-small");
      s.feature.tests.forEach((t) => tests.appendChild(el("li", null, t.split("::")[1].replace(/^test_/, "").replace(/_/g, " "))));
      f.append(el("div", "vx-small vx-muted", `Checks that exercise this control (${s.feature.tests.length}):`), tests, el("p", "vx-small vx-muted", s.feature.basis));
      body.appendChild(f);
    }
    body.appendChild(el("p", "vx-small vx-muted", s.label));
  }).catch((e) => { body.textContent = ""; body.appendChild(errorBox(e)); });
}
