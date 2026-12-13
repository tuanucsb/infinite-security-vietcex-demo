import { openIssues } from "./interpretation.js";
import { CHECK_COPY, pathLabel } from "./product.js";
export function policySummary(counts) {
  const parts = [`${counts.ALERT || 0} alerts`, `${counts.UNCOVERED || 0} unknown`, `${counts.VERIFIED || 0} verified`];
  for (const [key, n] of Object.entries(counts)) {
    if (!["ALERT", "UNCOVERED", "VERIFIED"].includes(key) && n) parts.push(`${n} ${key.toLowerCase()}`);
  }
  return parts.join(" · ");
}
export function selectedAssessment(view, savedCase, assessedAt) {
  const id = view.scenario_id;
  if (savedCase && savedCase.id !== id) throw new Error("The saved record belongs to another incident.");
  const { path, policy } = view.verdicts;
  const counts = { ...policy.status_counts };
  const { decision } = path;
  const issues = openIssues(view);
  const words = decision === "SHIP" ? "The modeled path is incomplete. Review evidence and policy exceptions before closure." : path.words;
  const check = view.steps.ask.empty ? null : view.steps.ask.check;
  const openPolicy = issues.length > 0 || policy.not_verified.length > 0 || counts.VERIFIED !== policy.total ||
    Object.entries(counts).some(([key, value]) => key !== "VERIFIED" && value > 0);
  let next;
  if (decision === "RESTRICT") next = { step: "act", label: "Compare containment responses" };
  else if (decision === "HOLD" && check) next = { step: "ask", label: CHECK_COPY[check.check_id] || check.title };
  else if (decision === "SHIP") next = openPolicy
    ? { step: "policy", label: "Review standing policy findings" }
    : { step: "scope", label: "Review the assessed scope and limits" };
  else next = { step: "handoff", label: "Review the specialist handoff" };
  const receipt = view.steps.prove?.receipt;
  const selected = {
    decision, words, evidenceIds: [...view.evidence_ids], digest: view.provenance.output_sha256,
    recordedAt: receipt?.recorded ? receipt.recorded_at ?? null : null,
  };
  const saved = {
    decision: savedCase?.path.decision ?? null, assessedAt: assessedAt ?? null,
    digest: savedCase?.analysis_digest ?? null,
  };
  const replay = selected.evidenceIds.length > 0;
  const gaps = (view.steps.connect.edges || []).filter(e => e.state === "unknown").map(e => e.unknown_reason).filter(Boolean);
  const work = savedCase && {
    ...savedCase, path, policy, check, analysis_digest: selected.digest,
    actions: view.steps.act.actions || [], unknown_links: view.steps.connect.unknown_links,
    lanes: {
      ...savedCase.lanes,
      ai: { state: pathLabel(decision), body: path.reason || words, source: replay ? "Selected synthetic evidence" : "Original assessment" },
      platform: { state: next.label, body: "Recommendation only. Execution and verification are separate records.", source: "Selected assessment" },
    },
    next_action: { step: next.step, text: next.label },
    state: {
      ...savedCase.state,
      headline: pathLabel(decision),
      assessment: {
        engine_decision: decision, words: pathLabel(decision), status: decision,
        evidence_check_pending: next.step === "ask", policy_unmet: counts.ALERT || 0,
      },
    },
  };
  return { issues, version: 1, id, replay, selected, saved, policy: counts, next, gaps, work };
}
export function matchingPreview(view, preview, actionId) {
  const ids = (values) => JSON.stringify([...values].sort());
  return preview?.scenario_id === view.scenario_id && !!preview.preview &&
    preview.selected_coa_ids?.length === 1 && preview.selected_coa_ids[0] === actionId &&
    view.steps.act.actions.some(a => a.action_id === actionId) &&
    ids(preview.evidence_ids) === ids(view.evidence_ids) &&
    preview.preview.before.decision === view.verdicts.path.decision;
}
