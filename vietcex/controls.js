import { S } from "./state.js";
import { el, btn, clear, pageHead } from "./util.js";
import { disclosure, hint } from "./product.js";
import { panel, table, pill, outcomeChip, decisionChip, guardResult, proofPanel, STEP_LABEL } from "./ui.js";
import { PUBLIC, release } from "./mode.js";
const cisoChat = PUBLIC ? null : (await import("./ciso-chat.js")).cisoChat;
const STATE_CLS = { acting: "ok", idle: "muted", bad: "danger" };
export function render(main, m, go) {
  const openCase = (id, step) => go({ view: "incident", incident: id, step: step || "overview", evidence: [], coa: null });
  main.appendChild(pageHead("VietCEX · Security operations", "Controls",
    "The guards that stand between an attacker and customer money or data. Each one is a fixed rule that checks a single dangerous step and refuses it. This page shows what each guard is deciding in the live incidents, a self-test that shows it passing its test cases (not live traffic), and the mathematical proof behind it where one exists (Assurance)."));
  if (!PUBLIC) main.appendChild(cisoChat());
  const rows = m.controls || [];
  const acting = rows.filter((c) => c.state_kind === "acting");
  const decisions = rows.flatMap((c) => c.incident_results).filter((r) => r.decision !== "allowed");
  const passed = rows.reduce((n, c) => n + c.tests_passed, 0);
  const total = rows.reduce((n, c) => n + c.tests_total, 0);
  const recPassed = rows.reduce((n, c) => n + (c.self_tests || []).filter((t) => t.ok).length, 0);
  const recTotal = rows.reduce((n, c) => n + (c.self_tests || []).length, 0);
  const notInForce = rows.filter((c) => c.needs?.length);
  const twin = m.twin || {};
  const deployed = typeof twin.deployed_validations === "number" ? twin.deployed_validations : null;
  const cases = Array.isArray(m.simulations) ? m.simulations.length : null;
  const kpis = el("div", "vx-metrics");
  const metric = (label, value, note, tone) => {
    const b = el("div", `vx-metric${tone ? ` vx-metric-${tone}` : ""}`);
    b.append(el("span", "vx-metric-label", label), el("strong", "vx-metric-value", String(value)), el("span", "vx-small vx-muted", note));
    return b;
  };
  kpis.append(
    metric("Validated on deployed controls", deployed == null ? "Unknown" : deployed,
      `${deployed == null ? "This release records no deployment validation count." : `of ${cases ?? "?"} digital-twin cases. No guard result on this page was observed on a deployed system.`} ${notInForce.length} of ${rows.length} guards are not yet connected in production.`, deployed ? null : "warn"),
    metric("Guards", rows.length, `${acting.length} acting in a live incident · ${rows.length - acting.length} standing by${rows.some((c) => c.needs?.length) ? ` · ${rows.filter((c) => c.needs?.length).length} not yet connected in production` : ""}`),
    metric("Steps refused or flagged", decisions.length, `across ${new Set(decisions.map((r) => r.case_id)).size} incidents, on each incident's own input`),
    metric("Self-tests passing", `${passed} of ${total}`, PUBLIC ? "known-bad and known-good inputs · saved results from when this release was built" : "known-bad and known-good inputs, run when this page loaded", passed === total ? null : "danger"),
  );
  main.appendChild(kpis);
  if (PUBLIC) {
    const saved = el("p", "vx-small vx-muted", "Self-test results are saved with this release. Reading the build time…");
    release().then((r) => {
      saved.textContent = r && (r.built_at || r.data_as_of)
        ? `Self-test results are saved results, recorded when release ${r.version} was built (${r.built_at ? r.built_at.replace("T", " ").replace("+00:00", " UTC") : "build time not recorded"}; data as of ${r.data_as_of || "not recorded"}). Nothing was re-run when this page loaded.`
        : "Self-test results are saved with this release. Its build time is not recorded, so the time of the run is unknown.";
    });
    main.appendChild(saved);
  }
  if (recPassed !== passed || recTotal !== total) {
    main.appendChild(el("p", "vx-small vx-v-warn", `The self-test summary (${passed} of ${total}) disagrees with the individual test records (${recPassed} of ${recTotal}).`));
  }
  const note = el("div", "vx-command-line");
  note.append(el("span", "vx-small vx-muted", "Synthetic environment: a guard decision here is a computation, not a block on a real system."),
    hint("Guard or brain?", "The security brain weighs evidence and gives a probability that a route to funds is open. A guard does not weigh anything: it checks one step against a fixed rule and refuses it if the rule fails. Guards work even when the brain is unsure."));
  main.appendChild(note);
  const layout = el("div", "vx-split");
  const listBox = panel(null);
  const detail = el("section", "vx-work-panel vx-split-detail");
  detail.setAttribute("aria-live", "polite");
  layout.append(listBox, detail);
  main.appendChild(layout);
  function pick(c, scroll) {
    S.filter = c.id;
    clear(detail);
    detail.append(el("p", "vx-eyebrow", `Guard · protects ${c.protects.toLowerCase()}`), el("h2", "vx-h2", c.name));
    const top = el("div", "vx-row");
    top.append(el("span", `vx-outcome vx-outcome-${STATE_CLS[c.state_kind]}`, c.state), el("span", "vx-small", `Owner: ${c.owner}`));
    detail.append(top, el("p", null, c.how));
    if (c.id === "ai_gate" && m.assurance?.immune?.tool_replay?.length) {
      detail.appendChild(btn("Replay an AI tool decision", "vx-btn", () => go({ view: "assurance", filter: "immune" })));
    }
    if (c.needs?.length) {
      const box = el("div", "vx-command-line");
      const txt = el("div");
      txt.append(el("strong", null, "Not yet in force in production. It needs:"));
      const ul = el("ul", "vx-bullets vx-small");
      c.needs.forEach((n) => ul.appendChild(el("li", null, n)));
      txt.appendChild(ul);
      if (c.third_party?.length) txt.appendChild(el("p", "vx-small", `Third parties it watches or depends on: ${c.third_party.join(", ")}.`));
      box.appendChild(txt);
      detail.appendChild(box);
    }
    detail.appendChild(el("h3", "vx-h3", "In the live incidents"));
    if (c.incident_results.length) {
      c.incident_results.forEach((r) => detail.appendChild(guardResult(r, {
        title: `${r.case_id} · ${r.case_title}`,
        action: btn(`Open in ${STEP_LABEL[r.step]} →`, "vx-btn vx-btn-quiet", () => openCase(r.case_id, r.step)),
      })));
    } else {
      detail.appendChild(el("p", "vx-small", "No live incident carries an input for this guard, so it has nothing to decide right now. The self-test below shows it passing its test cases."));
    }
    detail.appendChild(el("h3", "vx-h3", "Self-test"));
    detail.appendChild(el("p", "vx-small vx-muted", `The guard is run on fixed inputs with a known right answer${PUBLIC ? "; these are the saved results from when this release was built" : ""}. It passes these test cases; that is not live traffic, and it does not show the guard stops every attack of this kind.`));
    detail.appendChild(table(["Input", "Expected", "Result", ""], c.self_tests.map((t) => [t.label, t.expected_words, decisionChip(t), t.ok ? "As expected" : "NOT as expected"])));
    detail.appendChild(disclosure("Why each test input was refused", (d) => {
      c.self_tests.filter((t) => t.decision !== "allowed").forEach((t) => d.appendChild(guardResult(t, { title: t.label })));
    }));
    const proofs = proofPanel(c.proofs, go, "Proven rules", c.proofs?.length ? "The rule this guard enforces has a machine-checked proof in Lean. The proof covers a model of the rule; the guard's code is tested against the same cases above." : null);
    proofs.classList.add("vx-inset");
    detail.appendChild(proofs);
    if (c.findings.length || c.simulations.length) {
      detail.appendChild(el("h3", "vx-h3", "Linked records"));
      if (c.findings.length) {
        detail.appendChild(table(["Severity", "Open vulnerability"], c.findings.map((f) => [pill(f.severity),
          btn(`${f.id} · ${f.title}`, "vx-btn vx-btn-quiet", () => { S.finding = f.id; go({ view: "findings", filter: f.id.startsWith("TW-") ? "twin" : "control" }); })])));
      }
      if (c.simulations.length) {
        detail.appendChild(table(["Digital-twin simulation", "Outcome"], c.simulations.map((s) => [
          btn(`${s.twin_id} · ${s.name}`, "vx-btn vx-btn-quiet", () => go({ view: "twins", hack: s.twin_id })), outcomeChip(s.outcome)])));
      }
    }
    detail.appendChild(disclosure("How it works technically", (d) => {
      d.appendChild(el("p", "vx-small", c.technical));
      if (!PUBLIC) d.appendChild(el("p", "vx-small vx-muted", c.screen ? `The earlier console for this guard is screen ${c.screen} in the training library (Product manual → Research, rollout and training library).` : `Added ${c.added} so that no digital-twin attack is left outside scope. Rule: vietcex/gap_guards.py.`));
    }));
    if (scroll) detail.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  listBox.appendChild(table(["Guard", "Protects", "Now", "Self-test"], rows.map((c) => {
    const b = btn(c.name, "vx-btn vx-btn-quiet", () => { pick(c, true); mark(); });
    b.dataset.guard = c.id;
    return [b, c.protects, el("span", `vx-outcome vx-outcome-${STATE_CLS[c.state_kind]}`, c.state), `${c.tests_passed} of ${c.tests_total}`];
  })));
  const mark = () => listBox.querySelectorAll("[data-guard]").forEach((b) => {
    if (b.dataset.guard === S.filter) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
  });
  listBox.appendChild(el("p", "vx-small vx-muted", "Also always on, and shown inside every incident: the security brain's decision (Risk assessment), alert correlation (Alert groups), two-person approval (Response plan) and the audit ledger (Verification & audit)."));
  pick(rows.find((c) => c.id === S.filter) || acting[0] || rows[0], false);
  mark();
  if (m.crypto_readiness) main.appendChild(btn("Open post-quantum readiness", "vx-btn", () => go({ view: "crypto" })));
}
