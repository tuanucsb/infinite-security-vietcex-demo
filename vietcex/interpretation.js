// Interpretation of the frozen synthetic assessments. Keep original digests and policy counts intact.
export const extraChecks = {
  "SOC-VN-08": {id:"PV-08-1", status:"Review required", title:"Unapproved backup location",
    verification:"Validate the allowed regions and independently reconcile access, restore and sharing records."},
  "SOC-VN-12": {id:"PV-12-1", status:"Review required", title:"Transport profile differs from policy",
    verification:"Verify both endpoints against the approved transport profile and retest the affected interval."}
};

export function openIssues(v) {
  const result = [];
  const extra = extraChecks[v.scenario_id];
  if (extra) result.push(extra.id+" · "+extra.title+". The standing policy pack does not cover this exception.");
  const missing = v.verdicts.path.blind_sensors || [];
  if (missing.length) result.push("Evidence still missing · "+missing.map(s=>s==="sensor.cyberark_pam_export" ? "PAM approval record" : s).join(", "));
  const applied = v.steps.ask.applied || [];
  const escalations = applied.filter(a=>a.direction==="confirming");
  if (escalations.length) {
    const mixed = applied.some(a=>a.direction==="refuting");
    result.push((mixed ? "Conflicting replay evidence · " : "Review selected evidence · ")+
      escalations.map(a=>a.evidence_id==="ev.vn01.pam.confirm" ? "Approval violation · "+a.label : a.label).join(" · "));
  }
  return result;
}

// Narrative corrections apply to display strings only. No alteration of the source files or decision codes.
const replacements = [
  ["External Breach Confirmed: 18.4 MB Exfiltrated via Unapproved Egress IP","18.4 MB outbound flow to an unapproved destination · content unverified"],
  ["A blind sensor always forces Hold", "Missing evidence on an open route requires review"],
  ["PII exfiltration confirmed","Outbound flow recorded · personal data content unverified"],
  ["Records with five restricted fields cross the Hanoi-to-Singapore boundary over the service mesh.","The mesh reports four restricted identity fields at the regional boundary. Confirm delivery separately."],
  ["blocking the five restricted fields","blocking restricted fields"],
  ["Compliance decides on reporting under the personal-data law; the 72-hour clock is already running.","Compliance must verify the applicable reporting rule, trigger and deadline immediately."],
  ["The same place drafts the filing each regulator needs within its deadline.","Compliance reviews notification requirements separately. No filing is evidenced."],
  ["Drafts the 72-hour data-breach filing.","Flags a potential data-breach reporting obligation for compliance review."],
  ["Drafts the 24-hour suspicious-transaction report.","Flags the transaction for a separate compliance review."],
  ["Refused to sign the $4.2M transfer: all seven vault checks failed.","Local simulation only · seven checks failed on a $4.2M example. Provider signing is unverified."],
  ["Compares approved and proposed bytes; the mismatch blocks signing.","The local model tests a mismatch. Independent signing evidence is missing."],
  ["Records the blocked ceremony.","Records the simulated response. Provider status is unknown."],
  ["Refused to sign: 7 of 7 checks failed.","Local simulation · seven of seven checks failed. Actual signing is unverified."],
  ["The MPC fallback signer is invoked and the bridge transaction payload differs from the one approved.","The scenario raises a possible fallback payload mismatch. Independent verification is pending."],
  ["(the vault guard refuses the changed ones)","in a simulated refusal"],
  ["Infinite Security finds a route by which the audit logs could be deleted, alerts the CISO and board out of band, and proposes isolating the Tier-0 principal within 15 minutes.","Archive deletion was blocked. Ledger integrity remains unverified. Review emergency access and preserve an independent audit copy."],
  ["Records the benign closure.","Records a benign interpretation pending independent review."],
  ["Closed as benign","Likely benign · review required"],
  ["Closed benign","Likely benign · review required"],
  ["All standing policies verified","All checks in the mapped policy set passed. Unmapped exceptions require separate review"]
];

export function displayCopy(data) {
  if (typeof data==="string") {
    if (data.length<12) return data;
    for (const [from,to] of replacements) if(data.includes(from)) data=data.replaceAll(from,to);
    return data;
  }
  if (Array.isArray(data)) return data.map(displayCopy);
  if (data && typeof data==="object") return Object.fromEntries(Object.entries(data).map(([k,v])=>[k,displayCopy(v)]));
  return data;
}
