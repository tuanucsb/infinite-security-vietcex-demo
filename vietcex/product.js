import { el, btn, nice, verdictClass } from "./util.js";
export const CASE_COPY = {
  "SOC-VN-01": { title: "Possible hot-wallet exposure via AI tooling", summary: "A compromised developer laptop appears connected to a change that lets a withdrawal check fail open. The starting snapshot contains 14 queued withdrawals totaling $1.8M, with two connections initially missing supporting records.", impact: "A hot wallet handles day-to-day withdrawals. If its checks can be bypassed, customer funds could be exposed. Queued transfers are not proof of money lost." },
  "SOC-VN-02": { title: "Customer records crossing a data boundary", summary: "The scenario follows Vietnamese customer identity and bank records moving from Hanoi to Singapore through shared cloud infrastructure. Investigators need to distinguish internal movement from an external leak.", impact: "Customer records may have crossed the exchange's permitted storage boundary. Check where the records went and who could read them before claiming an external breach." },
  "SOC-VN-03": { title: "Suspicious change to cold-wallet signing", summary: "A vault anomaly and signing-hardware outage coincide with a switch to another signing method. The investigation checks whether the transaction being approved is the transaction that would actually be signed.", impact: "Cold wallets protect reserves. A substituted transaction or an unauthorized fallback could bypass the people and devices intended to protect those reserves." },
  "SOC-VN-04": { title: "Customer account takeover and disputed payouts", summary: "The scenario combines suspected phone-number takeovers, delayed session revocation, and an unsigned bank callback. A callback is a message about a payment; it is not independent proof that the bank paid it.", impact: "An attacker could use a customer's session to request withdrawals. Reconcile the bank's signed records and account access before deciding which payouts are genuine." },
  "SOC-VN-05": { title: "Emergency admin access and an audit-log gap", summary: "Emergency administrator access appears without the expected incident record, while an alert channel is muted and the audit chain has a gap. The missing record needs an independent check.", impact: "Powerful access plus weaker monitoring can hide unauthorized changes. Compare the protected archive with the latest ledger before declaring that the audit trail is intact." },
  "SOC-VN-06": { title: "Alert surge explained by scheduled activity", summary: "A market-volatility spike and a scheduled key ceremony generate many alerts. This benign test checks whether the engine can recognize ordinary activity without inventing an attack.", impact: "Avoiding unnecessary shutdowns matters too. A cleared attack-path assessment applies to this alert; standing-policy checks still have their own result." },
  "SOC-VN-07": { title: "Forged customer tokens trading in the order book", summary: "A shared build job read the key that signs customer tokens. Tokens made with it for 212 customers are accepted by the trading core, which checks them locally, and are used to push two thin VND pairs up 38%.", impact: "Whoever holds the signing key can act as any customer in the order book. Confirm with the partner whether orders filled; hold only the affected accounts while the key is rotated into the HSM." },
  "SOC-VN-08": { title: "Customer database backups copied outside Vietnam", summary: "A backup plan change copies snapshots of the Hanoi KYC database, 4.1 million customers, to a backup account in Singapore. No record crossed the cross-zone contract, so the field checks stayed silent.", impact: "Customer data must stay in Vietnam. Check whether any copy was restored or can be decrypted abroad; that decides whether the 72-hour notice applies." },
  "SOC-VN-09": { title: "Forged deposit credits on the event bus", summary: "A service that may write to every event-bus topic appends 9 deposit credits worth VND 6.2 billion. The hash chain checks out, balances rise, and USDT withdrawals follow within minutes.", impact: "A valid hash chain proves order, not who wrote. Hold the 9 accounts and confirm with the hot wallet that nothing was signed before re-opening them." },
  "SOC-VN-10": { title: "AI worker tries to change an approved step", summary: "Hidden instructions in an evidence note steer an AI worker to ask for the whole withdrawal deny list to be cleared, although two people approved blocking one session. The check at the moment of use refuses the call eight times.", impact: "If the deny list were cleared, three held sessions with queued withdrawals would be free again. Confirm the list's real state with the independent verifier before trusting the refusals." },
  "SOC-VN-11": { title: "Approval attempt through a changed on-call roster", summary: "A roster change makes a compromised account the on-call custody manager and the absent CISO's delegate. It signs a plan to raise the hot-wallet withdrawal limit twice; both signatures are refused.", impact: "A raised limit lets more money leave per withdrawal. Check whether a genuine role holder's session also signed before treating the plan as dead." },
  "SOC-VN-12": { title: "Encryption downgrade on the Hanoi to Singapore link", summary: "A stolen mesh administrator token lowers one cross-zone hop to classical-only key exchange. The hop stays encrypted and nothing fails, but traffic recorded on it now could be decrypted years later.", impact: "Customer tokens and status messages cross this hop and must stay confidential for years. Find out whether anyone is copying the hop's traffic today." },
  "SOC-VN-13": { title: "Tampered mobile app replaying customer sessions", summary: "A repackaged Android app on 57 devices copies refresh tokens. A second device replays them, adds 31 withdrawal addresses and asks to withdraw from 12 accounts.", impact: "Each request looks like the customer. Check whether the new-address hold stopped the 12 withdrawals; revoke only the affected sessions." },
  "SOC-VN-14": { title: "Forged telemetry meant to close a case", summary: "A retired collector's key is used to send events saying a suspicious support session ended normally, and to propose a memory entry that would ignore the pattern in future.", impact: "If the case closed on forged events, the incident behind it would run unseen. Recompute the case before and after the late events." },
};
export const copyForCase = (v) => CASE_COPY[v.scenario_id] || { title: nice(v.scenario?.title || v.title), summary: v.scenario?.subtitle || "Inspect the evidence supporting this incident.", impact: "Review the affected assets and unresolved evidence before choosing a response." };
export const pathLabel = (d) => ({ HOLD: "Needs more evidence", RESTRICT: "Containment required", SHIP: "Path not established · review required" }[d] || "Assessment unavailable");
export const CHECK_COPY = {
  "chk.vn01.w1_tap_status": "Check whether the wallet is blocking or allowing the 14 queued withdrawals",
  "chk.vn01.cyberark_p06": "Check who independently approved the temporary administrator access",
  "chk.vn02.sg_egress_flow": "Check whether customer records left the internal cloud environment",
  "chk.vn02.kms_decrypt": "Check whether the encryption key was used to read the protected records",
  "chk.vn03.z4_antisub_bytes": "Compare the approved transaction with the exact transaction to be signed",
  "chk.vn03.mpc_ddq_residency": "Independently confirm the approvers and the replacement signing provider",
  "chk.vn04.mb_bank_b3_poll": "Ask the bank's trusted records whether the disputed payouts actually occurred",
  "chk.vn04.telecom_sim_port": "Check recent phone-number transfers for the 38 affected customer accounts",
  "chk.vn05.dr_s5_worm_walk": "Compare the protected archive with the latest audit ledger to locate the gap",
};
export const ACTION_COPY = {
  "act.vn01.surgical_d2_rollback": "Restore the withdrawal safety check and hold the 14 flagged transfers",
  "act.vn01.revoke_irsa_and_jit": "Remove the compromised administrator access and isolate the AI session",
  "act.vn01.blunt_sever_privatelink": "Disconnect the trading partner and halt platform trading",
  "act.vn02.enforce_kong_5field_and_netpol": "Restore the data-boundary checks and restrict the offending network route",
  "act.vn02.rotate_patroni_irsa_kms_and_worm10y": "Replace affected access credentials and protect the audit archive",
  "act.vn02.blunt_sever_zone_b_mesh": "Disconnect the entire affected cloud zone",
  "act.vn03.hardblock_mpc_and_quarantine_payload": "Block the replacement signer and isolate the suspicious transaction",
  "act.vn03.seal_z4_and_run_on_hot_float": "Seal the cold-vault signing zone and use the available hot-wallet balance",
  "act.vn03.blunt_freeze_all_platform_withdrawals": "Freeze every platform withdrawal",
  "act.vn04.lock_38_vips_force_d5_and_harden_b4": "Lock the 38 affected accounts, revoke their sessions, and strengthen bank-message checks",
  "act.vn04.blunt_halt_all_vnd_and_logins": "Halt all VND payouts and customer logins",
  "act.vn05.revoke_tier0_restore_scp_and_drs5": "Revoke emergency administrator access and restore the protective controls",
  "act.vn05.blunt_freeze_trading_and_ledger": "Freeze trading and ledger operations",
  "act.vn06.no_containment_normal_ops": "Continue normal operations without containment",
  "act.vn06.overreact_halt_ceremony_and_wdr": "Stop the scheduled ceremony and withdrawals",
};
export function decision(path) {
  const s = el("span", `vx-verdict ${verdictClass(path.decision==="SHIP" ? "HOLD" : path.decision)}`, pathLabel(path.decision));
  s.title = `${path.decision} · ${path.words || ""}`;
  return s;
}
export const TERMS = {
  "Attack path": "A connected route an attacker could use to reach money, customer data, or critical controls. Some links may be supported by evidence while others remain unknown.",
  "Proven link": "The scenario contains evidence supporting this connection. One proven connection does not prove the entire route or establish that funds were lost.",
  "Unknown link": "There is not enough evidence to confirm or rule out this connection. Missing information is not evidence of safety.",
  "Hot wallet": "The online signing system used for everyday customer withdrawals. It is more exposed to connected systems than offline reserve storage.",
  "MCP": "Model Context Protocol: a way an AI assistant connects to tools. Here it helps explain how AI tooling could reach deployment or administration systems.",
  "PAM / JIT": "Privileged access management controls administrator access. Just-in-time (JIT) access grants it temporarily. The investigation must check who requested and independently approved it.",
  "Fail-open": "A safety check allows the operation to continue when it times out or fails. For withdrawals, that could allow a transfer without the intended check. Fail-closed stops it instead.",
  "Model estimate": "The engine's estimate that a route is open, using its assumptions and the available evidence. This is not a measured probability of losing money. The range shows uncertainty.",
  "Standing policies": "The exchange's rules checked against this scenario's snapshot. This is separate from the incident's attack-path assessment; clearing one does not clear the other.",
  "Response preview": "A what-if calculation for the selected action. It predicts an effect; it does not deploy a change, stop transfers, or collect new evidence.",
  "Two-person approval": "Two different identities sign the same proposed action. This environment simulates the signatures. Approval is separate from execution and verification.",
  "SLA": "Service-level agreement: the operational limits a response should respect, such as keeping critical exchange services available.",
  "Evidence replay": "A prepared synthetic evidence file is passed through the real engine. No bank, wallet, or outside system is queried.",
};
let hintId = 0;
let activeDismiss = null, helpWired = false;
export function dismissHelp() { if (activeDismiss) activeDismiss(); }
export function hint(label, description = TERMS[label]) {
  if (!helpWired) { document.addEventListener("keydown", (e) => { if (e.key === "Escape") dismissHelp(); }); helpWired = true; }
  const wrap = el("span", "vx-tooltip");
  const trigger = btn(`${label} ⓘ`, "vx-term");
  const tip = el("span", "vx-tooltip-text", description || label);
  tip.id = `vx-help-${++hintId}`;
  tip.setAttribute("role", "tooltip");
  tip.hidden = true;
  trigger.setAttribute("aria-describedby", tip.id);
  trigger.setAttribute("aria-expanded", "false");
  let pinned = false, hovering = false, focused = false, dismissed = false;
  const dismiss = () => { pinned = false; dismissed = true; update(); };
  const update = () => {
    const show = !dismissed && (pinned || hovering || focused);
    if (show && activeDismiss && activeDismiss !== dismiss) activeDismiss();
    activeDismiss = show ? dismiss : activeDismiss === dismiss ? null : activeDismiss;
    tip.hidden = !show; trigger.setAttribute("aria-expanded", String(show));
  };
  wrap.addEventListener("mouseenter", () => { hovering = true; dismissed = false; update(); });
  wrap.addEventListener("mouseleave", () => { hovering = false; update(); });
  trigger.addEventListener("focus", () => { focused = true; dismissed = false; update(); });
  trigger.addEventListener("blur", () => { focused = false; pinned = false; update(); });
  trigger.addEventListener("click", () => { pinned = !pinned; dismissed = !pinned; update(); });
  wrap.addEventListener("keydown", (e) => { if (e.key === "Escape") { pinned = false; dismissed = true; update(); e.stopPropagation(); } });
  wrap.append(trigger, tip);
  return wrap;
}
export function disclosure(title, render, open = false) {
  const d = el("details", "vx-disclosure");
  d.open = open;
  d.appendChild(el("summary", null, title));
  const body = el("div", "vx-disclosure-body");
  render(body);
  d.appendChild(body);
  return d;
}
export function fact(box, label, value) {
  const row = el("div", "vx-fact");
  const dd = value instanceof Node ? el("dd") : el("dd", null, value == null || value === "" ? "Not reported" : value);
  if (value instanceof Node) dd.appendChild(value);
  row.append(el("dt", null, label), dd);
  box.appendChild(row);
}
export function intro(box, title, body) {
  const n = el("section", "vx-view-intro");
  n.append(el("h2", "vx-h2", title), el("p", null, body));
  box.appendChild(n);
}
