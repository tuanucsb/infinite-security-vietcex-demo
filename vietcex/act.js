import { S } from "./state.js";
import { matchingPreview, policySummary } from "./assessment.js";
import { getCase, request } from "./api.js";
import { el, clear, btn, pct, announce, errorBox, kindTag } from "./util.js";
import { hint, disclosure, fact, ACTION_COPY } from "./product.js";
import { estimateBox, stateRows } from "./ui.js";
import { PUBLIC, OFF } from "./mode.js";
let go = () => {};
export function init(hooks) { go = hooks.go; }
const policy = () => (S.workspace && S.workspace.approval_policy) || null;
const roleLabel = (r) => (policy()?.roles[r]?.label) || r;
const YOU = () => (policy()?.personas || []).find((p) => p.you) || { id: "minh", name: "Lê Quang Minh", roles: ["CISO"] };
export function render(box, v, assessment) {
  const a = v.steps.act;
  box.appendChild(el("p", "vx-small", `Selected assessment · ${assessment.selected.decision}. Standing policies · ${policySummary(assessment.policy)}. Service impact and duration are modeled. Duration does not set a release time.`));
  if (assessment.work) box.appendChild(el("p", "vx-small", `Before restoring service · ${assessment.work.restore}`));
  box.appendChild(el("h2", "vx-h3", "Responses Infinite Security proposes"));
  if (a.missing) {
    box.appendChild(el("p", "vx-muted", "Responses: not reported by the engine."));
    return;
  }
  box.appendChild(el("p", "vx-small", a.note));
  const terms = el("div", "vx-row");
  ["Response preview", "Two-person approval", "SLA"].forEach((t) => terms.appendChild(hint(t)));
  box.appendChild(terms);
  const list = el("div", "vx-actions-list");
  list.setAttribute("role", "radiogroup");
  list.setAttribute("aria-label", "Choose one response to preview");
  a.actions.forEach((x) => {
    const card = el("label", "vx-action-card" + (S.coa === x.action_id ? " is-selected" : ""));
    const r = el("input");
    r.type = "radio";
    r.name = "vx-coa";
    r.value = x.action_id;
    r.checked = S.coa === x.action_id;
    r.disabled = S.inflight;
    r.addEventListener("change", () => go({ view: "incident", incident: v.scenario_id, step: "act", evidence: S.evidence, coa: x.action_id }));
    card.appendChild(r);
    const body = el("div");
    const top = el("div", "vx-row");
    top.appendChild(el("span", x.is_surgical ? "vx-badge vx-badge-ok" : "vx-badge vx-badge-warn", x.is_surgical ? "Targeted response" : "Broader impact"));
    top.appendChild(el("strong", null, ACTION_COPY[x.action_id] || x.title));
    body.appendChild(top);
    body.appendChild(disclosure("Technical action details", (d) => { d.appendChild(el("p", null, x.title)); if (x.description) d.appendChild(el("p", null, x.description)); d.appendChild(el("div", "vx-mono vx-muted", x.action_id)); }));
    const kept = x.services_kept == null ? "services: not reported" : `${x.services_kept} of ${a.services_total} critical services keep running`;
    body.appendChild(el("div", "vx-small", `Modeled impact · ${kept} · ${x.admissible_within_sla ? "fits the SLA" : "breaks the SLA"} · ${x.reversibility || "reversibility not reported"}`));
    if (x.services_broken.length) body.appendChild(el("div", "vx-small vx-v-warn", `Cuts off: ${x.services_broken.join(", ")}`));
    const spec = policy()?.actions[x.action_id];
    body.appendChild(el("div", "vx-small", spec && spec.roles.length ? `Must be approved by: ${spec.roles.map(roleLabel).join(" + ")}` : spec ? "No approval path" : "Approval policy: not loaded"));
    const facts = el("dl", "vx-facts vx-facts-inline");
    fact(facts, "Expected duration", x.expected_duration_s == null ? null : `${x.expected_duration_s} seconds (modeled)`);
    fact(facts, "How to undo it", x.rollback_procedure);
    body.appendChild(facts);
    card.appendChild(body);
    list.appendChild(card);
  });
  box.appendChild(list);
  const panel = el("div", "vx-card vx-act-panel");
  box.appendChild(panel);
  if (!S.coa) {
    panel.appendChild(el("p", "vx-muted", "Choose one response to see what the model predicts. Previewing applies nothing and records nothing."));
    return;
  }
  const chosen = a.actions.find((x) => x.action_id === S.coa);
  if (!chosen) {
    panel.appendChild(el("p", "vx-error", `This incident offers no action ${S.coa}.`));
    return;
  }
  renderPreview(panel, v, chosen);
}
async function renderPreview(panel, v, chosen) {
  const gen = S.gen;
  const out = el("div", "vx-preview");
  out.setAttribute("aria-live", "polite");
  out.appendChild(el("p", "vx-muted", PUBLIC ? "Loading the saved prediction…" : "Computing the prediction…"));
  panel.appendChild(out);
  const sign = el("div", "vx-sign");
  panel.appendChild(sign);
  try {
    const p = await getCase(v.scenario_id, { evidence: S.evidence, coa: [chosen.action_id], signal: S.ctl && S.ctl.signal });
    if (gen !== S.gen) return;
    clear(out);
    if (!matchingPreview(v, p, chosen.action_id)) throw new Error("Preview unavailable for this evidence and response. No action was taken.");
    const pv = p.preview;
    out.appendChild(el("h3", "vx-h3", "If this response were applied"));
    out.appendChild(el("p", "vx-preview-line", pv.plain));
    const dl = el("dl", "vx-facts");
    fact(dl, "Policy alerts · unknowns counted separately", `${pv.policy_unmet_before} unmet now, ${pv.policy_unmet_after} unmet if applied. A response changes these only when it fixes the rule itself.`);
    const est = el("span");
    est.append(kindTag("modeled"), ` ${pct(pv.before.p_path)} now → ${pct(pv.after.p_path)} if applied. Modeled route estimate, not calibrated; not a chance of losing funds.`);
    fact(dl, "Modeled route estimate", est);
    const check = v.steps.ask.check;
    fact(dl, "Evidence completeness", `${check ? "1 evidence check still open" : "No evidence check open"} · ${v.verdicts.path.blind_sensors.length} sensor(s) blind or stale on this incident`);
    fact(dl, "Applied?", pv.applied_words);
    out.appendChild(dl);
    out.appendChild(disclosure("What the number means and what it rests on", (d) => d.appendChild(estimateBox(p.estimate))));
    out.appendChild(disclosure("Technical verdicts", (d) => {
      d.appendChild(el("p", "vx-mono vx-small", `engine decision ${pv.before.decision} → ${pv.after.decision} · p_path ${pv.before.p_path} → ${pv.after.p_path} · range ${pv.before.p_lo}–${pv.before.p_hi} → ${pv.after.p_lo}–${pv.after.p_hi}`));
      d.appendChild(el("p", "vx-small vx-muted", "SHIP, HOLD and RESTRICT are the engine's gate words. SHIP means no open route was found within the assessed scope; it is not a statement that the exchange is safe."));
    }));
    const lab = el("p", "vx-small");
    lab.appendChild(kindTag("preview"));
    lab.appendChild(el("span", null, ` ${PUBLIC ? "Saved prediction from the release build" : p.origin_words}. Same incident, same evidence, action ${chosen.action_id}.`));
    out.appendChild(lab);
    announce(`Prediction: ${pv.plain} Nothing is applied.`);
    renderApproval(sign, v, chosen);
  } catch (e) {
    if (gen !== S.gen || e.superseded) return;
    clear(out).appendChild(errorBox(e, () => { clear(panel); renderPreview(panel, v, chosen); }));
  }
}
const sameEvidence = (rec, view) => rec.binding.evidence_digest === view.provenance.output_sha256 &&
  JSON.stringify(rec.binding.evidence_ids) === JSON.stringify([...view.evidence_ids].sort());
async function renderApproval(box, v, chosen) {
  clear(box);
  const pol = policy();
  const spec = pol?.actions[chosen.action_id];
  box.appendChild(el("h3", "vx-h3", spec && spec.roles.length ? `Approval · ${spec.roles.length} roles` : "Approval"));
  if (!pol || !spec) { box.appendChild(el("p", "vx-error", "The approval policy for this response is not loaded, so nothing can be requested.")); return; }
  if (!spec.roles.length) { box.appendChild(el("p", "vx-small", spec.none_reason)); return; }
  const lede = el("p", "vx-small");
  lede.append(`Policy ${pol.version} requires: ${spec.roles.map(roleLabel).join(" + ")}, each a different person. `,
    `The engine's own wording: "${chosen.authority_required}". People here are simulated identities.`);
  box.appendChild(lede);
  box.appendChild(el("p", "vx-small", `Requests expire after ${pol.request_ttl_minutes} minutes. An approval remains valid for ${pol.approval_valid_minutes} minutes. Neither timer releases a hold.`));
  if (PUBLIC) { box.appendChild(el("p", "vx-banner", OFF.approvals)); return; }
  const status = el("div", "vx-small");
  status.setAttribute("aria-live", "polite");
  const body = el("div");
  box.append(body, status);
  const gen = S.gen;
  const draw = async () => {
    let recs;
    try { recs = (await request(`/api/vietcex/approvals?incident=${encodeURIComponent(v.scenario_id)}`)).approvals; } catch (e) { clear(body).appendChild(errorBox(e, draw)); return; }
    if (gen !== S.gen) return;
    clear(body);
    const history = recs.filter(r => r.incident === v.scenario_id && r.action_id === chosen.action_id);
    const mine = history.filter(r => sameEvidence(r, v));
    if (history.length !== mine.length) body.appendChild(el("p", "vx-small", "Other requests cover different evidence. See saved history in Verification & audit."));
    const rec = mine.slice().reverse().find((r) => ["pending", "approved"].includes(r.status)) || mine[mine.length - 1];
    const you = YOU();
    if (rec && rec.status !== "pending" && rec.status !== "approved") {
      body.appendChild(el("p", "vx-small vx-v-warn", `Last request ${rec.id}: ${rec.status_words}${rec.reason ? ` · ${rec.reason}` : ""}`));
    }
    if (!rec || !["pending", "approved"].includes(rec.status)) {
      body.appendChild(lockBtn(`Request approval as ${you.name} (${you.roles.map(roleLabel).join(", ")}, you)`, "vx-btn vx-btn-primary", async () => {
        try {
          const r = await request("/api/vietcex/approvals/request", { body: { incident: v.scenario_id, action_id: chosen.action_id, evidence_ids: S.evidence, requester: you.id } });
          announce(`Approval requested: ${r.status_words}.`);
          await draw();
        } catch (e) { status.appendChild(errorBox(e)); }
      }));
      return;
    }
    body.appendChild(el("p", rec.status === "approved" ? "vx-v-ok" : "vx-small", `${rec.id} · ${rec.status_words}`));
    const tbl = el("table", "vx-table");
    const hr = el("tr");
    ["Required role", "Who may sign (simulated)", "Status"].forEach((h) => hr.appendChild(el("th", null, h)));
    const thead = el("thead"); thead.appendChild(hr); tbl.appendChild(thead);
    const tb = el("tbody");
    rec.roles.forEach((r) => {
      const tr = el("tr");
      tr.appendChild(el("td", null, r.label));
      tr.appendChild(el("td", null, r.eligible.map((p) => p.name + (p.you ? " (you)" : "")).join(", ") || "Nobody in the roster"));
      const cell = el("td");
      if (r.signed) cell.appendChild(el("span", "vx-v-ok", `Signed by ${r.by}`));
      else if (rec.status === "pending" && r.eligible.length) {
        const p = r.eligible.find((x) => x.you) || r.eligible[0];
        cell.appendChild(lockBtn(p.you ? `Approve as ${r.label} (you)` : `Sign as ${p.name}`, "vx-btn vx-btn-primary", () => sign(rec, p.id, r.role, S.evidence, status, draw)));
      } else cell.appendChild(el("span", "vx-muted", "Missing"));
      tr.appendChild(cell);
      tb.appendChild(tr);
    });
    tbl.appendChild(tb);
    body.appendChild(tbl);
    const bind = el("dl", "vx-facts");
    fact(bind, "Covers", `${ACTION_COPY[rec.action_id] || rec.action_id} on ${rec.incident}`);
    fact(bind, "Targets", rec.binding.targets.join(", ") || "None named");
    fact(bind, "Action digest", `${rec.binding.action_digest.slice(0, 16)}…`);
    fact(bind, "Evidence", rec.binding.evidence_ids.length ? rec.binding.evidence_ids.join(", ") : "Original snapshot, no replayed results");
    fact(bind, "Policy version", rec.policy_version);
    fact(bind, rec.status === "approved" ? "Approval valid until" : "Request expires", (rec.status === "approved" ? rec.valid_until : rec.expires_at).replace("T", " ").replace("+00:00", " UTC"));
    body.appendChild(disclosure("What this approval covers", (d) => d.appendChild(bind)));
    if (rec.status === "approved") {
      body.appendChild(stateRows({ approval: { words: rec.status_words }, execution: rec.execution, verification: rec.verification }));
      body.appendChild(btn("Open verification & audit →", "vx-btn", () => go({ view: "incident", incident: v.scenario_id, step: "prove", evidence: S.evidence, coa: S.coa })));
      return;
    }
    body.appendChild(disclosure("Test the approval rules (the server must refuse each one)", (d) => testRules(d, rec, status, draw)));
    body.appendChild(disclosure("Reject this request", (d) => rejectForm(d, rec, status, draw)));
  };
  await draw();
}
async function sign(rec, person, role, evidence, status, draw) {
  try {
    const r = await request("/api/vietcex/approvals/sign", { body: { approval_id: rec.id, person, role, evidence_ids: evidence, action_digest: rec.binding.action_digest } });
    announce(r.status === "approved" ? "Approved, not executed: every required role has signed. Nothing has run." : `${r.status_words}.`);
    await draw();
  } catch (e) { status.appendChild(errorBox(e)); }
}
function refusal(status, title, fn) {
  return lockBtn(title, "vx-btn", async () => {
    try {
      await fn();
      status.appendChild(el("div", "vx-error", `${title}: the server accepted it, which it should not have.`));
    } catch (e) {
      const card = el("div", "vx-card vx-small");
      card.append(el("div", "vx-v-danger", `Refused by the server · ${title}`), el("div", "vx-mono", e.message));
      status.appendChild(card);
      announce(`Refused by the server: ${e.message}`);
    }
  });
}
function testRules(d, rec, status, draw) {
  const pol = policy();
  const you = YOU();
  const open = rec.roles.filter((r) => !r.signed);
  const notHeld = open.find((r) => !you.roles.includes(r.role));
  const target = notHeld || open[0];
  const outsider = pol.personas.find((p) => !p.roles.some((x) => rec.required_roles.includes(x)));
  const unneeded = Object.keys(pol.roles).find((r) => !rec.required_roles.includes(r) && pol.personas.some((p) => p.roles.includes(r) && !p.you));
  const unneededBy = pol.personas.find((p) => p.roles.includes(unneeded));
  const post = (person, role, evidence) => request("/api/vietcex/approvals/sign", { body: { approval_id: rec.id, person, role, evidence_ids: evidence, action_digest: rec.binding.action_digest } });
  d.appendChild(el("p", "vx-small", "Each button sends a signature the rules forbid. Nothing changes when the server refuses it."));
  const row = el("div", "vx-row");
  if (notHeld) row.appendChild(refusal(status, `You sign for ${notHeld.label}`, () => post(you.id, notHeld.role, S.evidence)));
  if (outsider && target) row.appendChild(refusal(status, `${outsider.name} (${outsider.roles.map(roleLabel).join(", ")}) signs for ${target.label}`, () => post(outsider.id, target.role, S.evidence)));
  if (unneededBy) row.appendChild(refusal(status, `${unneededBy.name} signs as ${roleLabel(unneeded)}, a role this response does not need`, () => post(unneededBy.id, unneeded, S.evidence)));
  if (open.length) {
    const r = open[0];
    const p = r.eligible[0];
    if (p) row.appendChild(refusal(status, `${p.name} signs with different evidence than the request`, () => post(p.id, r.role, [...rec.binding.evidence_ids, "ev.changed-after-request"])));
  }
  d.appendChild(row);
}
function rejectForm(d, rec, status, draw) {
  const you = YOU();
  const role = rec.required_roles.find((r) => you.roles.includes(r));
  if (!role) { d.appendChild(el("p", "vx-small", "You hold none of the required roles, so you cannot reject it.")); return; }
  const label = el("label", "vx-field");
  label.appendChild(el("span", null, `Reason (as ${roleLabel(role)})`));
  const t = el("textarea", "vx-input");
  t.rows = 2; t.maxLength = 500;
  label.appendChild(t);
  d.append(label, lockBtn("Reject", "vx-btn", async () => {
    try {
      await request("/api/vietcex/approvals/reject", { body: { approval_id: rec.id, person: you.id, role, reason: t.value } });
      announce("Request rejected.");
      await draw();
    } catch (e) { status.appendChild(errorBox(e)); }
  }));
}
function lockBtn(label, cls, fn) {
  const b = btn(label, cls, async () => {
    if (S.inflight) return;
    S.inflight = true;
    document.querySelectorAll(".vx-sign button, .vx-actions-list input").forEach((n) => { n.disabled = true; });
    try { await fn(); } finally {
      S.inflight = false;
      document.querySelectorAll(".vx-sign button, .vx-actions-list input").forEach((n) => { n.disabled = false; });
    }
  });
  b.disabled = S.inflight;
  return b;
}
