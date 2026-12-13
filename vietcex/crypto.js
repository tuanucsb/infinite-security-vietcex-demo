import { el, btn, tabs, pageHead } from "./util.js";
import { panel, table } from "./ui.js";
const VIEWS = [
  { id: "exposure", label: "Exposure" },
  { id: "inventory", label: "Inventory" },
  { id: "migration", label: "Migration" },
  { id: "verification", label: "Verification" },
  { id: "advisory", label: "Advisory" },
  { id: "analysis", label: "Analysis" },
  { id: "vulnerabilities", label: "Vulnerabilities" },
  { id: "plan", label: "Plan" },
];
const RESULT = {
  pass: ["ok", "Configuration match"], fail: ["danger", "Fails policy"], unknown: ["warn", "Unknown"],
  not_applicable: ["muted", "Not applicable"],
  passes: ["ok", "Configuration match"], flags: ["warn", "Flags"],
};
const SCOPE = { configuration: "Configuration", deployment: "Deployed behavior", synthetic_fixture: "Synthetic fixture", lab: "Lab" };
const DECISION_WORDS = { SHIP: "passes at configuration scope", RESTRICT: "fails policy", HOLD: "held: evidence is missing or unsupported" };
export function verificationSummary(v) {
  const n = (r) => v.checks.filter((x) => x.result === r || (r === "fail" && x.result === "flags") || (r === "pass" && x.result === "passes")).length;
  return { decision: v.verdict, fail: n("fail"), unknown: n("unknown"), pass: n("pass"), not_applicable: n("not_applicable"),
    deployed: v.deployed_validation || "not_run" };
}
const MATCH = { affected: ["danger", "Affected"], not_affected: ["ok", "Not affected"], needs_review: ["warn", "Needs review"] };
const HOP_STATE = { passed: ["ok", "Pass"], failed: ["danger", "Fail"] };
function trackedInventory(p, t) {
  p.appendChild(el("h3", "vx-h3", "Tracked assets (imported metadata)"));
  p.appendChild(el("p", "vx-small", `${t.denominator_words} Imported metadata is not an authenticated observation, so deployed validation stays not run. A hop with no record is a gap; it never drops out of the count.`));
  t.assets.forEach((a) => {
    const [cls, words] = RESULT[a.assessment.result] || RESULT.unknown;
    const head = el("p", "vx-small");
    head.append(`${a.asset_id} · ${a.expected.service_identity} · ${a.expected.owner} · `, el("span", `vx-outcome vx-outcome-${cls}`, words));
    p.appendChild(head);
    const rec = a.record || {};
    const facts = el("p", "vx-small vx-muted", `Origin: ${rec.origin || "no record"} · confidentiality lifetime: ${rec.confidentiality_lifetime_years ?? "not recorded"} years · collected ${rec.collected_at || "never"} · assessment expires ${a.assessment.expires_at || "n/a"}`);
    p.appendChild(facts);
    const byHop = Object.fromEntries((rec.hops || []).map((h) => [h.hop, h]));
    const state = Object.fromEntries(a.aggregate.checks.map((x) => [x.check_id, x.state]));
    const cell = (id) => { const st = state[id]; const [c2, w2] = HOP_STATE[st] || ["warn", st === "missing" ? "Missing" : st === "stale" ? "Stale" : "Unknown"]; return el("span", `vx-outcome vx-outcome-${c2}`, w2); };
    p.appendChild(table(["Hop", "Declared", "Negotiated", "Peer authenticated", "Library"], a.expected.expected_hops.map((h) => {
      const r = byHop[h];
      return [h, cell(`${h}:declared`), cell(`${h}:negotiated`), cell(`${h}:authenticated`), r ? `${r.library || "?"} ${r.library_version || ""}`.trim() : "not collected"];
    })));
  });
}
function trackedAdvisories(p, t) {
  p.appendChild(el("h3", "vx-h3", "Applicability to tracked assets"));
  p.appendChild(el("p", "vx-small", "Missing parameters or versions mean Needs review, never Not affected. A theoretical result opens review or migration work, not an incident."));
  const rows = [];
  t.assets.forEach((a) => a.advisory_matches.forEach((m) => {
    const [cls, words] = MATCH[m.outcome] || MATCH.needs_review;
    rows.push([`${m.advisory_id}${m.synthetic ? " (synthetic stand-in)" : ""}`, a.asset_id, el("span", `vx-outcome vx-outcome-${cls}`, words), m.why.join("; ") || "—", m.sources.join(", ") || "—"]);
  }));
  p.appendChild(rows.length ? table(["Advisory", "Asset", "Outcome", "Why", "Sources"], rows) : el("p", "vx-small", "No advisory records are loaded, so nothing has been matched."));
}
function trackedWork(p, t) {
  p.appendChild(el("h3", "vx-h3", "Owned work for tracked assets"));
  t.assets.forEach((a) => {
    if (a.tasks.length) {
      p.appendChild(table(["Task", "Work", "Team", "Assignment", "Revision"], a.tasks.map((x) => [x.id, x.title, x.team || "—", x.state, String(x.rev)])));
    }
    const open = a.proposed_work.filter((k) => !a.tasks.some((x) => k.endsWith(`:${x.purpose}`)));
    if (open.length) {
      p.appendChild(el("p", "vx-small", `Proposed for ${a.asset_id}, not created until a person with assignment rights applies the preview: ${open.map((k) => k.split(":").pop()).join(", ")}.`));
    }
  });
}
const human = (s) => String(s || "").replace(/_/g, " ");
const LAB_RESULT = { pass: ["ok", "Passed in lab"], fail: ["danger", "Failed in lab"], unknown: ["warn", "Unknown"], not_applicable: ["muted", "Not applicable"] };
const outcome = (r) => { const [cls, words] = LAB_RESULT[r] || LAB_RESULT.unknown; return el("span", `vx-outcome vx-outcome-${cls}`, words); };
export function labEvidence(p, lab) {
  p.appendChild(el("h3", "vx-h3", "Lab evidence"));
  if (!lab) {
    p.appendChild(el("p", "vx-small", "No lab results are recorded in this snapshot, so provider behavior is Unknown."));
    return;
  }
  const t = lab.transport;
  p.appendChild(el("p", "vx-small", `Internal transport, ${t.provider ? t.provider.library : "provider unknown"} on loopback with a throwaway lab PKI: ${t.scenarios.filter((x) => x.as_expected).length} of ${t.scenarios.length} scenarios behaved as expected. Deployed validation: not run.`));
  p.appendChild(table(["Scenario", "Key exchange", "Peer authentication", "As expected"], t.scenarios.map((x) =>
    [x.words || human(x.scenario), outcome(x.observed.key_exchange), outcome(x.observed.authentication), x.as_expected ? "Yes" : "No"])));
  if (t.cost_delta) p.appendChild(el("p", "vx-small vx-muted", `Hybrid versus classical in the lab: +${t.cost_delta.client_hello_bytes_max} bytes ClientHello, +${t.cost_delta.server_hello_bytes_max} bytes ServerHello, ${t.cost_delta.handshake_ms_p50 >= 0 ? "+" : ""}${t.cost_delta.handshake_ms_p50} ms median handshake (includes tracing). ${t.within_budget ? "Within" : "Outside"} the lab budgets; the service owner's budgets are not set.`));
  const r = lab.release;
  const have = Object.entries(r.verifiers).filter(([, a]) => a).map(([k]) => k);
  p.appendChild(el("p", "vx-small", `Release signatures: verifiers available here: ${have.join(", ") || "none"}. No post-quantum signature verifier is installed, so a valid signature pair is Unknown, not a match.`));
  const VERDICT = { pass: ["ok", "Accepted"], fail: ["danger", "Rejected"], unknown: ["warn", "Unknown"] };
  p.appendChild(table(["Scenario", "Verifier decision", "As expected"], r.scenarios.map((x) => {
    const [cls, words] = VERDICT[x.result] || VERDICT.unknown;
    return [human(x.scenario), el("span", `vx-outcome vx-outcome-${cls}`, words), x.as_expected ? "Yes" : "No"];
  })));
  const h = lab.rehearsal;
  p.appendChild(el("h3", "vx-h3", "Algorithm-change rehearsal"));
  p.appendChild(el("p", "vx-small", `One lab hop moved from a hybrid-preferred profile with classical fallback to hybrid-only, rotated its trust root, survived a failed upgrade and recovered to the last good profile. Result: ${h.result === "passed" ? "every check passed" : "a check failed"}.`));
  p.appendChild(table(["Step", "Profile", "Connections failed", "Median handshake"], h.steps.map((x) =>
    [human(x.step), x.profile, x.service_down ? "Service down" : `${x.failures} of ${x.handshakes}`, x.p50_ms == null ? "—" : `${x.p50_ms} ms`])));
  const ul = el("ul", "vx-bullets vx-small");
  h.checks.forEach((x) => ul.appendChild(el("li", null, `${x.passed ? "Passed" : "Failed"}: ${x.check}`)));
  h.limits.forEach((x) => ul.appendChild(el("li", "vx-muted", x)));
  p.appendChild(ul);
}
export function readinessPage(main, c, go, selected, onSelect) {
  main.appendChild(pageHead("VietCEX · Security operations", "Post-quantum readiness",
    "Review current signing risks and plan the migration of encrypted traffic, software signatures and wallets."));
  if (!c) {
    main.appendChild(panel("Readiness data unavailable", "This workspace snapshot has no cryptographic inventory."));
    return;
  }
  main.appendChild(cryptoReadiness(c, go, selected, onSelect));
}
export function cryptoReadiness(c, go, selected = "exposure", onSelect) {
  const byId = Object.fromEntries(c.inventory.map((r) => [r.id, r]));
  const name = (id) => `${id} · ${(byId[id] || {}).system || id}`;
  const box = panel(null);
  box.id = "vx-crypto";
  const k = c.counts;
  box.append(el("h2", "vx-h2", `${k.rows} inventory items · ${k.open_actions} open actions · ${k.advisories} advisories reviewed ${c.reviewed}`),
    el("p", "vx-small vx-muted", c.preview_note));
  const t = tabs(VIEWS, selected, (p, id, byUser) => {
    if (byUser) onSelect?.(id);
    if (id === "inventory") {
      Object.entries(c.purposes).forEach(([purpose, words]) => {
        const rows = c.inventory.filter((r) => r.purpose === purpose);
        if (!rows.length) return;
        p.appendChild(el("h3", "vx-h3", words));
        p.appendChild(table(["Item", "System", "In use today", "Owner"], rows.map((r) => [r.id, r.system, r.today, r.owner])));
      });
      if (c.tracked) trackedInventory(p, c.tracked);
    } else if (id === "exposure") {
      p.appendChild(el("p", "vx-small", "No quantum computer able to break today's public-key algorithms is known to exist. The quantum rows below are theoretical exposures that national guidance says to start planning for now; the first group is a risk today with ordinary computers."));
      Object.entries(c.exposures).sort(([, a], [, b]) => a.order - b.order).forEach(([kind, x]) => {
        const rows = c.inventory.filter((r) => r.exposure === kind);
        if (!rows.length) return;
        p.append(el("h3", "vx-h3", x.label), el("p", "vx-small vx-muted", x.words));
        const ul = el("ul", "vx-bullets vx-small");
        rows.forEach((r) => ul.appendChild(el("li", null, `${name(r.id)}: ${r.exposure_note || r.today}`)));
        p.appendChild(ul);
      });
    } else if (id === "migration") {
      p.appendChild(table(["Item", "System", "Today", "Target", "Status", "Owner", "Next action"],
        c.inventory.map((r) => [r.id, r.system, r.today, r.target, c.status_words[r.status], r.owner, r.next_action])));
      if (c.tracked) trackedWork(p, c.tracked);
    } else if (["analysis", "vulnerabilities", "plan"].includes(id)) {
      const program = c.program;
      if (!program) {
        p.appendChild(el("p", "vx-small", "Cryptography analysis is unavailable in this snapshot. Contact the workspace owner for an updated preview."));
        return;
      }
      p.append(el("p", "vx-small", program.positioning), el("p", "vx-small vx-muted", `${program.scope} Reviewed ${program.reviewed}.`));
      const sourceById = Object.fromEntries(program.sources.map((s) => [s.id, s]));
      const rows = id === "analysis" ? program.analyses : id === "vulnerabilities" ? program.vulnerabilities : program.phases;
      if (id === "plan") p.appendChild(el("p", "vx-small", program.plan_note));
      if (id === "vulnerabilities") p.appendChild(el("p", "vx-small", "P0 means address before relying on production enforcement; P1 means prioritize migration work. These are implementation priorities, not CVSS scores or detected incidents. Acceptance criteria below are planned tests unless coverage explicitly says otherwise."));
      rows.forEach((r) => {
        const card = el("section", "vx-card");
        card.appendChild(el("h3", "vx-h3", `${r.id} · ${r.title}`));
        const dl = el("dl", "vx-facts");
        const fact = (term, val) => { if (val) dl.append(el("dt", null, term), el("dd", null, val)); };
        fact("Assessment", r.assessment);
        fact("Response", r.response);
        fact("Category / priority", r.category ? `${r.category} · ${r.priority}` : null);
        fact("When this matters", r.trigger);
        fact("Current coverage", r.coverage);
        fact("Required work", r.remediation || r.work);
        fact("Acceptance criteria", r.acceptance || r.exit);
        fact("Timing", r.window);
        fact("Affected inventory", r.affects?.map(name).join("; "));
        fact("Owner", r.owner);
        card.appendChild(dl);
        (r.sources || []).forEach((sid) => {
          const s = sourceById[sid];
          const row = el("p", "vx-small");
          const link = el("a", null, s.title);
          link.href = s.url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          row.appendChild(link);
          card.appendChild(row);
        });
        p.appendChild(card);
      });
    } else if (id === "verification") {
      const v = c.verification;
      const k = verificationSummary(v);
      p.appendChild(el("p", "vx-small", `Configuration assessment: ${k.decision} (${DECISION_WORDS[k.decision] || "see checks"}). ${k.fail} fail · ${k.unknown} unknown · ${k.pass} configuration match${k.not_applicable ? ` · ${k.not_applicable} not applicable` : ""}. Deployed validation: ${k.deployed === "not_run" ? "not run" : k.deployed}. ${v.scope}`));
      p.appendChild(table(["Check", "Items", "Result", "Scope", "Detail"], v.checks.map((x) => {
        const [cls, words] = RESULT[x.result] || RESULT.unknown;
        const scope = x.scope ? (SCOPE[x.scope] || x.scope) : "Unknown (not recorded in this snapshot)";
        return [x.check, x.rows.join(", ") || "—", el("span", `vx-outcome vx-outcome-${cls}`, words), scope, x.detail || "Configuration only; deployed behavior is unverified."];
      })));
      const missing = v.checks.filter((x) => x.result === "unknown");
      if (missing.length) {
        p.appendChild(el("h3", "vx-h3", "Missing or unsupported evidence"));
        const ul = el("ul", "vx-bullets vx-small");
        missing.forEach((x) => ul.appendChild(el("li", null, `${x.check_id || x.check}${x.reason_codes ? ` (${x.reason_codes.join(", ")})` : ""}`)));
        p.appendChild(ul);
      }
      p.appendChild(el("h3", "vx-h3", "Deployed behavior"));
      if (v.observation_checks) {
        p.appendChild(table(["Observation", "Items", "Result", "Scope"], v.observation_checks.map((x) => {
          const [cls, words] = RESULT[x.result] || RESULT.unknown;
          return [x.check, x.rows.join(", ") || "—", el("span", `vx-outcome vx-outcome-${cls}`, words), SCOPE[x.scope] || x.scope];
        })));
      } else {
        p.appendChild(el("p", "vx-small", "Observation results are unavailable in this snapshot, so deployed behavior is Unknown."));
      }
      labEvidence(p, c.lab);
      p.appendChild(el("p", "vx-small vx-muted", `Not read by this check: ${v.not_audited.map(name).join("; ")}.`));
      if (v.canary) {
        const row = el("div", "vx-row");
        row.append(el("span", "vx-small", `Signing-hardware health (CR-10) is checked by the signer-hardware canary: ${v.canary.passed} of ${v.canary.total} self-tests pass. It is not yet connected to the signing hardware.`),
          btn("Open the signer-hardware canary", "vx-btn vx-btn-quiet", () => go({ view: "controls", filter: "canary" })));
        p.appendChild(row);
      }
      p.appendChild(el("h3", "vx-h3", "Pilot verification steps"));
      const ul = el("ul", "vx-bullets vx-small");
      c.not_verified.forEach((x) => ul.appendChild(el("li", null, x)));
      p.appendChild(ul);
      p.appendChild(el("p", "vx-small vx-mono", `${v.evaluator || v.function}${v.evaluator_version ? ` ${v.evaluator_version}` : ""} · input ${v.input_sha256.slice(0, 16)}… · output ${v.output_sha256.slice(0, 16)}…`));
    } else {
      c.advisories.forEach((a) => {
        const card = el("section", "vx-card");
        card.appendChild(el("h3", "vx-h3", a.source));
        const src = el("p", "vx-small");
        const link = el("a", null, "Read the source");
        link.href = a.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        src.append(`Published ${a.date} · `, link);
        card.appendChild(src);
        card.appendChild(el("p", null, a.says));
        const dl = el("dl", "vx-facts");
        const fact = (term, val) => { if (val) dl.append(el("dt", null, term), el("dd", null, val)); };
        fact("Theoretical or practical", a.kind_words);
        fact("Applies to VietCEX", a.applies);
        fact("Affected inventory", a.affects.map(name).join("; "));
        fact("Owner", a.owner);
        fact("Next action", a.next_action);
        fact("Correction", a.correction);
        fact("Last reviewed", c.reviewed);
        card.appendChild(dl);
        p.appendChild(card);
      });
      if (c.tracked) trackedAdvisories(p, c.tracked);
    }
  }, "Post-quantum readiness views");
  box.appendChild(t.node);
  return box;
}
