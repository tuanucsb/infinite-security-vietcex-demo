import { S } from "./state.js";
import { el, btn } from "./util.js";
import { hint, disclosure } from "./product.js";
import { pill, badge, panel, table, lifecycle, lanes, outcomeChip, STEP_LABEL, guardPanel, proofPanel, stateRows } from "./ui.js";
import { management } from "./queues.js";
export function render(box, v, work, m, go) {
  const openCase = (id) => go({ view: "incident", incident: id, step: "overview", evidence: [], coa: null });
  const navigate = (step) => go({ view: "incident", incident: v.scenario_id, step, evidence: S.evidence, coa: S.coa });
  const top = el("div", "vx-overview-top");
  const meta = el("div", "vx-row");
  meta.append(el("span", "vx-small", work.type), badge(work.status));
  top.append(meta, lifecycle(work.lifecycle));
  box.appendChild(top);
  const own = panel(null);
  own.id = "vx-owner-form";
  management(own, work, m, "case");
  box.appendChild(own);
  const what = el("div", "vx-explain-grid");
  const plain = panel("In plain words");
  plain.appendChild(el("p", null, work.summary));
  const tech = panel("Technically");
  tech.appendChild(el("p", null, work.technical));
  tech.appendChild(el("p", "vx-small vx-muted", `Engine scenario: ${v.scenario.title}`));
  what.append(plain, tech);
  box.appendChild(what);
  if (work.timeline?.length) {
    const t = panel("Timeline", "Scenario timeline (synthetic, local time ICT). The last entry is what Infinite Security did.");
    const ol = el("ol", "vx-timeline");
    work.timeline.forEach(([time, text, source], i) => {
      const li = el("li", i === work.timeline.length - 1 ? "is-platform" : "");
      li.append(el("span", "vx-timeline-time", time), el("span", "vx-timeline-text", text), el("span", "vx-small vx-muted", source));
      ol.appendChild(li);
    });
    t.appendChild(ol);
    box.appendChild(t);
  }
  const stop = panel("Where containment stands", "Five separate records. Nothing counts as contained until a response has run and an independent check has passed; in this demo nothing runs.");
  stop.appendChild(stateRows(work.state));
  stop.appendChild(el("h3", "vx-h3", "Who is doing what"));
  stop.appendChild(lanes(work));
  if (work.clocks?.deadlines.length) {
    stop.appendChild(el("h3", "vx-h3", "Clocks this incident starts"));
    stop.appendChild(table(["Deadline", "Authority", "Starts", "Due", "Owner"], work.clocks.deadlines.map((d) => [d.trigger, d.authority, d.starts, d.due_words, d.owner])));
    stop.appendChild(el("p", "vx-small vx-muted", work.clocks.note));
  }
  box.appendChild(stop);
  if (work.components?.length) {
    const p = panel("Infinite Security at work in this incident", "Each part of the platform that acts here, what it did, and where to see it in this incident.");
    const pair = el("div", "vx-explain-grid vx-before-after");
    const before = el("div");
    before.append(el("p", "vx-eyebrow", "Separate tools, in this synthetic scenario"), el("p", null, work.naive_tools || "—"));
    const after = el("div");
    after.append(el("p", "vx-eyebrow", "What Infinite Security finds and proposes"), el("p", null, work.brain_insight || "—"));
    pair.append(before, after);
    p.appendChild(pair);
    if (work.detector) {
      const d = work.detector;
      const line = el("p", "vx-small");
      line.append(`Stand-alone anomaly detector: score ${d.score.toFixed(2)}, it would ${d.own_verdict.includes("PAGE") ? "page the on-call team" : "raise an alert"}. `,
        `The brain's decision: ${work.path.words}. ${d.standalone_false_positive ? "Here the detector alone would have caused a false alarm." : "The detector is one input; it never decides alone."}`);
      p.appendChild(line);
    }
    const guardName = Object.fromEntries((m.controls || []).map((c) => [c.id, c.name]));
    const comp = table(["Component", "What it did here", "Where", "Control"], work.components.map((c) => {
      const name = el("div", "vx-cell-wrap");
      name.append(el("strong", null, c.component), el("p", "vx-small", c.how));
      name.appendChild(disclosure("How it works technically", (d) => d.appendChild(el("p", "vx-small", c.technical))));
      return [name, c.did_here || "—", btn(STEP_LABEL[c.step] || c.step, "vx-btn vx-btn-quiet", () => navigate(c.step)),
        c.controls?.length ? btn(c.controls.map((id) => guardName[id]).filter(Boolean).length > 1 ? "Guards" : "Guard", "vx-btn", () => go({ view: "controls", filter: c.controls.find((id) => work.guard_results?.some((r) => r.guard_id === id)) || c.controls[0] })) : c.control_note || "Built in"];
    }));
    comp.classList.add("vx-comp-table");
    p.appendChild(comp);
    box.appendChild(p);
  }
  if (work.guard_results?.length) box.appendChild(guardPanel(work.guard_results, go));
  if (work.proofs?.length) box.appendChild(proofPanel(work.proofs, go, "Proven rules behind this incident", "The rules this incident relies on that have a machine-checked mathematical proof in Lean. A proof covers a model of the rule, not the code that runs it, and not the incident's evidence."));
  if (work.steps?.length) {
    const g = panel("What you should do", `Written for a generalist operator. The specialist for this incident is ${work.specialist}.`);
    const ol = el("ol", "vx-steps");
    work.steps.forEach(([label, text, who]) => {
      const li = el("li");
      li.append(el("strong", null, label), el("p", null, text), el("span", "vx-small vx-muted", `Who: ${who}`));
      ol.appendChild(li);
    });
    g.appendChild(ol);
    g.appendChild(el("p", "vx-small", `Escalate when: ${work.escalate_when}`));
    const row = el("div", "vx-row");
    if (work.check) row.appendChild(btn("Run the evidence check →", "vx-btn vx-btn-primary", () => navigate("ask")));
    row.append(btn("See the attack path", "vx-btn", () => navigate("connect")), btn("Compare responses", "vx-btn", () => navigate("act")));
    g.appendChild(row);
    box.appendChild(g);
  }
  const links = panel("How this links to other records");
  if (work.related.length) {
    links.appendChild(el("h3", "vx-h3", "Related incidents"));
    work.related.forEach((r) => {
      const d = el("div", "vx-link-row");
      const head = el("div", "vx-row");
      head.append(pill(r.severity), btn(`${r.id} · ${r.title}`, "vx-btn vx-btn-quiet", () => openCase(r.id)));
      d.append(head, el("p", "vx-small", r.reason));
      const shared = [];
      if (r.shared_assets.length) shared.push(`Shared critical assets: ${r.shared_assets.join(", ")}`);
      if (r.shared_controls.length) shared.push(`Same failed controls: ${r.shared_controls.join(", ")}`);
      if (shared.length) d.appendChild(el("p", "vx-small vx-muted", shared.join(" · ")));
      links.appendChild(d);
    });
  }
  const fs = m.findings.filter((f) => work.finding_ids.includes(f.id));
  if (fs.length) {
    links.appendChild(el("h3", "vx-h3", `Vulnerabilities linked to this incident (${fs.length})`));
    links.appendChild(table(["Severity", "Vulnerability", "Found by"], fs.map((f) => [pill(f.severity),
      btn(f.title, "vx-btn vx-btn-quiet", () => { S.finding = f.id; go({ view: "findings", filter: v.scenario_id }); }),
      f.source_kind === "twin" ? "Digital twin" : "This incident's assessment"])));
  }
  const sims = m.simulations.filter((s) => work.twin_related.includes(s.twin_id));
  if (sims.length) {
    links.appendChild(el("h3", "vx-h3", `Simulated attacks with the same mechanism (${sims.length})`));
    links.appendChild(el("p", "vx-small vx-muted", "Documented exchange attacks replayed against the twin. They show what happens if this incident runs its course."));
    links.appendChild(table(["ID", "Attack", "Outcome"], sims.map((s) => [s.twin_id, btn(s.name, "vx-btn vx-btn-quiet", () => go({ view: "twins", hack: s.twin_id })), outcomeChip(s.outcome)])));
  }
  if (!links.querySelector(".vx-h3")) links.appendChild(el("p", "vx-small", "No linked records."));
  box.appendChild(links);
  box.appendChild(disclosure("Containment and recovery notes", (d) => {
    d.append(el("h3", "vx-h3", "Containment and service impact"), el("p", null, work.containment), el("h3", "vx-h3", "Before resuming normal activity"), el("p", null, work.restore));
    d.appendChild(el("h3", "vx-h3", "How the connections inside this incident form the attack"));
    d.appendChild(table(["Connection", "Why it matters", "Evidence to check"], work.links));
    d.appendChild(hint("Why a hold is not a loss", "Queued or held transfers are not proof that money left. Loss is established only by wallet or bank records."));
  }));
}
