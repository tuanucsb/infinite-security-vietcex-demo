import { S } from "./state.js";
import { request } from "./api.js";
import { el, btn, clear, pageHead, errorBox, tabs } from "./util.js";
import { TERMS } from "./product.js";
import { table, markdown, panel, STEP_LABEL, openScreen, twinEvidenceParts } from "./ui.js";
import { PUBLIC, release } from "./mode.js";
const DOCS = { guide: "manual", mapping: "sources", spec: "spec", prd: "product", log: "handoff" };
async function doc(box, id) {
  box.appendChild(el("p", "vx-muted", "Loading…"));
  try {
    const d = await request(`/api/vietcex/documents/${id}`);
    clear(box).appendChild(markdown(d.content));
  } catch (e) {
    clear(box).appendChild(errorBox(e));
  }
}
export async function evidenceAndLimits(box, m) {
  const k = m.metrics;
  const r = await release();
  const facts = el("dl", "vx-facts");
  const fact = (a, b) => { facts.append(el("dt", null, a), el("dd", null, b)); };
  if (r) {
    fact("Release", `${r.version} · built ${r.built_at.slice(0, 10)}`);
    fact("Data as of", r.data_as_of);
    fact("Pilot contact", r.contact || "Not listed yet");
  }
  fact("Exchange", "VietCEX is fictional. Every incident, person, wallet and record in this demo is synthetic.");
  box.appendChild(facts);
  const p = panel("What the numbers are");
  const ul = el("ul", "vx-bullets");
  [
    "Every incident view, response preview, guard self-test and twin result here was computed by the Infinite Security engine when this demo was built, and saved. The page shows those saved results; it does not run the engine.",
    `The digital twin holds ${k.simulations} reference scenarios written from documented exchange attacks: ${twinEvidenceParts(k).map((x) => `${x.value} ${x.label.toLowerCase()}`).join(", ")}. They are authored test cases, not a prevention rate, and no held-out or adversarial validation has been run.`,
    "A twin result marked stopped by a guard awaiting integration means the guard refused the written input in a self-test; that guard is not connected to VietCEX systems, so the weakness stays open as a vulnerability.",
    "Approval is not execution, and execution is not verification. This demo has no connected action system, so nothing is ever executed or verified as contained.",
    "Response previews are model estimates for the scenario shown. They are not measurements of a deployed exchange.",
  ].forEach((x) => ul.appendChild(el("li", null, x)));
  p.appendChild(ul);
  box.appendChild(p);
  const off = panel("Switched off in this demo");
  off.appendChild(el("p", null, "Requesting and signing approvals, saving owners and notes, declaring an incident, resetting, re-checking the proofs and re-running simulations all need the engine server and named accounts. Here they are shown as switched off; nothing a visitor does is saved or shared with other visitors."));
  box.appendChild(off);
}
export function render(main, m, go) {
  main.appendChild(pageHead("VietCEX · Reference", "Product manual", "How to operate the workspace, what the terms mean, and where each capability lives. Daily work happens on the dashboard and the queues; this is where to look things up."));
  const items = PUBLIC ? [
    { id: "about", label: "Evidence and limits" },
    { id: "guide", label: "Operating guide" },
    { id: "how", label: "How Infinite Security works" },
    { id: "glossary", label: "Glossary" },
  ] : [
    { id: "guide", label: "Operating guide" },
    { id: "how", label: "How Infinite Security works" },
    { id: "glossary", label: "Glossary" },
    { id: "mapping", label: "Incident source mapping" },
    { id: "spec", label: "Product specification" },
    { id: "more", label: "Research, rollout and demo library" },
    { id: "log", label: "Build log" },
  ];
  const t = tabs(items, S.filter && items.some((i) => i.id === S.filter) ? S.filter : items[0].id, (box, id) => {
    if (id === "about") return evidenceAndLimits(box, m);
    if (DOCS[id]) return doc(box, DOCS[id]);
    if (id === "glossary") {
      box.appendChild(table(["Term", "Meaning"], Object.entries(TERMS).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, v])));
      return;
    }
    if (id === "how") {
      box.appendChild(el("p", null, `Infinite Security has three layers. The security brain joins alerts into incidents and decides whether a route to customer money or data is open. Guards are fixed rules that check one dangerous step exactly (a payload, a transaction, a bank message) and refuse it. The guards are on the Controls page, and their decisions show inside each incident. The audit layer records every decision and approval so it can be proven later.${PUBLIC ? "" : " Each component below also has an earlier demo screen in the demo and training library, which is not part of the operating workflow."}`));
      const groups = [["in_incident", "Already part of every incident page"], ["built_in", "Built into the product (Controls and Digital twin pages)"], ["reference", "Reference and training only"]].filter(([s]) => !PUBLIC || s !== "reference");
      groups.forEach(([status, title]) => {
        const p = panel(title);
        (m.screens || []).filter((x) => x.status === status).forEach((x) => {
          const r = el("div", "vx-link-row");
          const head = el("div", "vx-row");
          head.append(el("strong", null, `${x.component}`));
          if (!PUBLIC) head.appendChild(el("span", "vx-small vx-muted", `Screen ${x.id}`));
          r.append(head, el("p", null, x.how), el("p", "vx-small vx-muted", `Technically: ${x.technical}`));
          if (!PUBLIC) r.appendChild(el("p", "vx-small", `Where: ${x.where}`));
          const links = el("div", "vx-row");
          Object.entries(x.incidents || {}).forEach(([cid, step]) => links.appendChild(btn(`${cid} · ${STEP_LABEL[step]}`, "vx-btn vx-btn-quiet vx-inline-link", () => go({ view: "incident", incident: cid, step, evidence: [], coa: null }))));
          (m.controls || []).filter((c) => c.screen === x.id).forEach((c) => links.appendChild(btn(c.name, "vx-btn", () => go({ view: "controls", filter: c.id }))));
          if (!PUBLIC) links.appendChild(btn("Open the earlier demo screen", "vx-btn vx-btn-quiet", () => openScreen(go, x.id, Object.keys(x.incidents || {})[0], null)));
          r.appendChild(links);
          p.appendChild(r);
        });
        box.appendChild(p);
      });
      return;
    }
    if (id === "more") {
      box.appendChild(el("p", null, "Background material for technical reviewers and investors."));
      const row = el("div", "vx-row");
      row.append(btn("Research paper", "vx-btn", () => go({ view: "paper" })), btn("Deployment and rollout reference", "vx-btn", () => go({ view: "rollout" })));
      box.appendChild(row);
      const lib = panel("Demo and training library", "The 19 screens of the earlier demo consoles. They are not part of the operating workflow, and some of them show earlier behaviour (for example the two-signature ceremony on screen 10, which the per-action approval rules replace).");
      lib.append(el("p", "vx-small", "Use them for training (three practice labs), sales and board briefings, and four hands-on tools the product does not have yet: the build auditor, the quantum-readiness audit, checking a transaction you paste, and checking your own bank files."),
        btn("Open the demo and training library", "vx-btn", () => go({ view: "screens", screen: null, screenIncident: null, screenStep: null })));
      box.appendChild(lib);
    }
  }, "Manual sections");
  main.appendChild(t.node);
}
