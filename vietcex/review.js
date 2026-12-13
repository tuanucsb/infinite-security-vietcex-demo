import { el, btn, pageHead } from "./util.js";
import { panel, table } from "./ui.js";
import { disclosure } from "./product.js";

// Reference boundaries are deliberately separate from the sensor records.
const paths = [
  ["02","Egress","Data protection","Customer database|Notification service|Regional boundary|External recipient",
   "Can the team account for every destination that received customer data?",
   "The scenario records a cross-region transfer. Missing network evidence leaves onward disclosure unknown. Network metadata alone cannot establish which fields were sent.",
   "Compare the permitted destination, application transfer audit, DNS and VPC flow coverage. Obtain independent confirmation of recipients and deletion where required.",
   "Data minimization|Transfer review|Recipient confirmation","Investigation and notification costs remain uncertain."],
  ["04","Ingress","Fraud operations","Cloudflare edge|Account recovery|Partner session|Bank payout",
   "Did the bank settle a payment after session revocation?",
   "The edge reported unusual activity. Bank evidence conflicts. A blocked edge request cannot establish the outcome of an authenticated session.",
   "Match edge request references to gateway and session records. Reconcile disputed payouts against an independent bank statement.",
   "Edge filtering|Session revocation|Bank reconciliation","Possible reimbursement depends on which payments settled."],
  ["12","East–west","Network security","Service identity|Mesh configuration|Regional gateways|Customer traffic",
   "Did the running connection meet the approved encryption profile?",
   "Five gateways reported success. The observed TLS profile differed from policy. Traffic capture remains unconfirmed.",
   "Validate the approved configuration and compare fresh endpoint observations at both ends. Review the affected interval separately.",
   "Change approval|TLS measurement|Peer verification","Recovery work and a confidentiality review may be required."],
  ["05","AWS access","Identity security","Emergency identity|AWS role change|Ledger service|Audit archive",
   "Can the team reconstruct privileged activity during the audit gap?",
   "A protection blocked archive deletion. A continuity gap remains. CloudTrail activity alone does not verify ledger integrity.",
   "Reconcile the temporary role and reviewer with a retained audit copy and an independent ledger comparison.",
   "Independent approval|CloudTrail review|Ledger verification","Reconciliation and recovery may disrupt settlement."],
  ["08","Backups","Cloud operations","Backup policy|AWS Backup|Regional copy|Restore or share",
   "Was the additional copy permitted and who could read it?",
   "The inventory locates three copies in another region. Access and onward sharing remain unknown.",
   "Match the copy rule to the approved locations and inspect independently retained access and restore records.",
   "Region policy|Copy inventory|Restore audit","Potential recovery and data handling costs."],
  ["01","Releases","Platform engineering","Build approval|Deployment|Withdrawal service|Partner wallet",
   "Did the changed service affect the queued withdrawals?",
   "The timeline reports 14 requests worth $1.8M. The partner signing state and settlement are unverified.",
   "Reconcile change approval, image verification, running identity and the independent partner queue record.",
   "Task authorization|Image verification|Partner confirmation","$1.8M queued. Realized loss is unknown."],
  ["03","Cold custody","Custody operations","Treasury intent|Signing ceremony|Local check|Custody provider",
   "Can the provider independently corroborate the requested transaction?",
   "The local model refused the changed example. Provider records and independent transaction verification are unavailable.",
   "Compare approved intent, independent signer observations and final settlement. Validate the exchange’s actual RigSec integration separately.",
   "Treasury quorum|Intent comparison|Settlement check","$4.2M instruction disputed. Payment is unconfirmed."],
];
const owners = ["Platform engineering","Data protection","Custody operations","Fraud operations","Identity security","SOC operations","Market surveillance","Cloud operations","Finance operations","AI operations","Identity security","Network security","Mobile security","SOC operations"];
const grid = (headers, rows) => table(headers, rows, {mobileLabels:true});
const link = (label, view, filter, go) => btn(label, "vx-btn", () => go({view,filter}));
const open = (id,go) => btn("Open " + id + " →", "vx-btn vx-btn-primary", () => go({view:"incident",incident:id,step:"overview",evidence:[],coa:null}));
function picker(items, selected, view, go) {
  const list = el("div","vx-row vx-review-picker");
  for (const [key,label] of items) {
    const b = link(label,view,key,go);
    b.setAttribute("aria-pressed",String(key === selected));
    list.appendChild(b);
  }
  return list;
}
const number = c => c.id.slice(-2);
const pathFor = c => paths.find(p=>p[0]===number(c));
const sensorRows = c => c.coverage.sensors.map(s=>[s.label, s.words, s.blind ? "Request independent evidence" : "Check scope and timestamp"]);
const scope = "Original synthetic assessment · No live connections or execution authority";
function chain(steps) {
  const line = el("div","vx-review-chain");
  for (const word of steps.split("|")) line.appendChild(el("strong",null,word));
  return line;
}

export function cloud(main,m,go,filter) {
  const [key,label,team,steps,question,limit,proof,guards,impact] = paths.find(p=>p[0]===filter) || paths[0];
  const c = m.cases.find(c=>number(c)===key);
  main.append(pageHead("VietCEX · Architecture","Cloud and network",scope),picker(paths,key,"cloud",go));
  const box = panel(label + " · " + question,"Reference route · Connections describe the scope of review. The last step may be unverified.");
  box.append(chain(steps),el("p",null,limit),el("h3","vx-h3","Layers of defense"),chain(guards),
    el("p",null,impact),el("p","vx-small","Suggested owner · "+team+" · "+proof));
  const bar = el("div","vx-row");
  bar.append(open(c.id,go),link("Review compliance","compliance",key,go));
  box.appendChild(bar);
  const sensors = c.coverage.sensors;
  const health = panel("Integration health",sensors.filter(s=>s.blind).length+" of "+sensors.length+" sources have evidence gaps in this case. Reporting alone does not prove the control worked.");
  health.append(grid(["Expected input","Case coverage","Review"],sensorRows(c)),
    el("p","vx-small vx-muted","Live delivery latency, last successful export and account coverage are unverified. Silent means no signal was reported."));
  main.append(box,health);
  const design = panel("Deployment checklist","Proposed read-only inputs from the exchange or its existing monitoring platform. Confirm scope, timestamps, retention and delivery gaps per account and region.");
  design.appendChild(grid(["Boundary","Evidence to request","Question"],[
    ["Cloudflare ingress","HTTP and firewall events, account audit history, gateway request IDs","Did the same request reach the origin, and what changed at the edge?"],
    ["AWS control plane","CloudTrail management activity, IAM session history, AWS Config changes","Who changed the effective configuration and was it approved?"],
    ["Workloads","EKS audit events, Inspector findings, image inventory and deployment digest","Is the affected build actually running on this route?"],
    ["Service traffic","Gateway, mesh identity and TLS observations","Which services communicated and under which identity?"],
    ["Egress and DNS","VPC Flow Logs, resolver and proxy records, destination policy","Where did traffic go? Verify content separately from application records."],
    ["Storage and replicas","AWS Backup, configured object data events and access audit","Was data copied, accessed, shared or restored?"],
    ["Infinite Security itself","Outbound connection policy, export log, retention and model settings","Can the exchange account for every copy and disable external processing?"]
  ]));
  main.appendChild(design);
}

export function packet(c, assessedAt) {
  const p = pathFor(c);
  const gaps=c.coverage.sensors.filter(s=>s.blind);
  return {
    scope:"Synthetic VietCEX · original assessment only",caseId:c.id,assessedAt,
    objective:p?.[4] || c.title, suggestedOwner:owners[Number(number(c))-1], assignedOwner:c.owner,
    reviewer:"Exchange compliance lead", status:"Review required",
    controls:c.policy.not_verified.map(r=>({id:r.policy_id,status:r.status})),
    evidence:c.coverage.sensors.map(s=>({id:s.sensor_id,state:s.status})),
    gaps:gaps.map(s=>s.sensor_id),verification:p?.[6] || c.restore,
    clocks:c.clocks.deadlines.map(d=>({reference:d.id,owner:d.owner,trigger:"Validate with counsel",due:null})),
    exception:"No approval evidenced", notification:"No filing evidenced", closure:"Independent retest required"
  };
}
function exportReview(report) {
  const data = new Blob([JSON.stringify(report,null,2)],{type:"application/json"});
  const url = URL.createObjectURL(data);
  const a = el("a"); a.href=url; a.download=report.caseId+"-review.json";
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export function compliance(main,m,go,filter) {
  const c = m.cases.find(c=>number(c)===filter) || m.cases.find(c=>number(c)==="02");
  const key=number(c), report=packet(c,m.assessed_at), path=pathFor(c);
  main.append(pageHead("VietCEX · Governance","Compliance review","Illustrative internal controls · Original synthetic records · No legal determination or filing"));
  const pick=el("select","vx-select vx-review-select");
  pick.setAttribute("aria-label","Incident for compliance review");
  for (const row of m.cases) {
    const opt=el("option",null,row.id+" · "+row.title); opt.value=number(row);opt.selected=row.id===c.id;pick.appendChild(opt);
  }
  pick.addEventListener("change",()=>go({view:"compliance",filter:pick.value}));
  main.appendChild(pick);
  const box=panel(report.objective,"Review required · Suggested owner · "+report.suggestedOwner+" · Assigned owner · "+c.owner);
  if(path) box.appendChild(el("p",null,path[5]));
  const bar=el("div","vx-row");
  bar.appendChild(open(c.id,go));
  if(path) bar.appendChild(link("Inspect cloud route","cloud",key,go));
  bar.appendChild(btn("Export review JSON","vx-btn",()=>exportReview(report)));
  box.append(bar,el("p","vx-small vx-muted","The export contains synthetic references and open review items. It excludes raw events, customer data and selected replay answers."));
  main.appendChild(box);
  const review=panel("Control evidence",report.controls.length+" unresolved policy checks · "+report.gaps.length+" source gaps. A gap can overlap a policy check.");
  if(report.controls.length) review.appendChild(grid(["Check","Status","Next review"],report.controls.map(r=>{
    const match=m.findings.find(f=>f.id===c.id+":"+r.id);
    return [match ? r.id + " · " + match.title : r.id,r.status,match?.verification || "Obtain current evidence and repeat the control review."];
  })));
  review.append(el("h3","vx-h3","Source coverage"),grid(["Evidence","Status","Action"],sensorRows(c)));
  main.appendChild(review);
  const steps=panel("Escalation and closure","Scenario references require local validation. The exchange decides applicability, recipients, timing and any filing.");
  steps.appendChild(chain("Assess scope|Validate trigger|Review exception|Retest and sign off"));
  if(report.clocks.length) steps.appendChild(grid(["Reference","Proposed reviewer","Reporting clock"],report.clocks.map(r=>[r.reference,r.owner,"Unconfirmed · No due time calculated"])));
  else steps.appendChild(el("p",null,"No scenario clock configured. Review applicability separately."));
  steps.append(el("p",null,"Record awareness, confirmation, declaration and notification separately. Escalate an uncertain deadline to legal immediately."),
    el("p",null,"Any exception needs a named approver, reason, compensating control and expiry. No approved exception is evidenced here."),
    el("h3","vx-h3","Evidence required to close"),el("p",null,report.verification),
    el("p","vx-small vx-muted","Preserve the original assessment, retest and independent sign-off. Reopen for new contradictory evidence or an expired exception."));
  main.appendChild(steps);
}

export function reviewLinks(c,go) {
  const row=el("div","vx-row");
  if(c.owner==="Unassigned") row.appendChild(el("strong","vx-small","Suggested team · "+owners[Number(number(c))-1]));
  if(pathFor(c)) row.appendChild(link("Cloud and network","cloud",number(c),go));
  row.appendChild(link("Compliance review","compliance",number(c),go));
  if(["01","03","09"].includes(number(c))) row.appendChild(link("Withdrawal replay","withdrawals","",go));
  return row;
}

const runs = [
  ["timely","On time",13.867,4.916],["late","Late",187.290,4.384],
  ["missing","Missing observation",null,null],["held","Already held",null,null]
];
export function timing(observed,limit,uncertainty) {
  if (![observed,limit,uncertainty].every(n=>Number.isFinite(n)&&n>=0) || limit<=uncertainty) return null;
  return Math.round((limit-uncertainty-observed)*1000)/1000;
}
export function reserve(available,queued,pending,received) {
  return Math.max(0,queued-available-(received ? pending : 0));
}
export function withdrawals(main,m,go,filter) {
  const [id,label,when,ack]=runs.find(r=>r[0]===filter)||runs[0];
  const margin=timing(when,150,1);
  const result = id==="held" ? "Existing hold · No additional credit" : margin===null ? "Unknown · Verification missing" :
    margin>0 ? "Verified in time · "+margin+" ms remaining" : "Late · "+Math.abs(margin)+" ms past cutoff";
  main.append(pageHead("VietCEX · Operations","Withdrawal replay","Synthetic XLM lab · Separate from the 14 queued withdrawals. No production signing or custody connection."),
    picker(runs,id,"withdrawals",go));
  const card=panel(result,when===null?"Illustrative branch · No measured timing":"Recorded simulation · One host · Model disconnected · Human approval and custody network delays excluded");
  card.append(chain("Request|Recommendation|Independent observation|Reversible cutoff"),
    grid(["Timing","Selected example"],[
      ["Recommendation",ack===null?"Unavailable":ack.toFixed(3)+" ms"],
      ["Independent observation",when===null?"Unavailable":when.toFixed(3)+" ms"],
      ["Effective cutoff","149 ms · Assumed 150 ms less 1 ms clock uncertainty"]
    ]),el("p","vx-small","A late observation earns no on-time credit. The exchange must establish its own cutoff and verify what actually happened."));
  main.appendChild(card);
  const compare=panel("Which customers would wait?","The first two examples share a recorded pair in the timed runs. The missing-evidence example is illustrative. Customer-wide rates are unknown.");
  compare.append(grid(["Request","Existing workflow","With the advisory","Verified effect"],[
    ["Destination changed",id==="held"?"Already held":"Baseline unavailable",id==="held"?"Avoid duplicate review":"Recommend review of this request",result],
    ["Ordinary peer","Normal checks","No extra review",when===null?"Illustration only":"Unaffected in this run"],
    ["Missing evidence","Policy applies","Ask for independent evidence","Unverified"]
  ]),el("p",null,"Measure incremental holds per 10,000 eligible withdrawals, delay, support contacts and recovery time against the same baseline."));
  main.appendChild(compare);
  const treasury=panel("Treasury and service continuity","Separate synthetic reserve exercise · 60 units queued, 40 available above reserve, 15 pending.");
  const summary=el("p");summary.setAttribute("aria-live","polite");
  const update=received=>{summary.textContent=(received?"Receipt confirmed":"Transfer pending")+" · "+reserve(40,60,15,received)+" units short. Count the refill only once.";};
  update(false);
  treasury.append(summary,btn("Confirm simulated receipt","vx-btn",()=>update(true)),btn("Reset reserve","vx-btn",()=>update(false)),
    el("p","vx-small","Cold custody still requires independent evidence of the instruction, approvals and settlement. RigSec verification is pending."),
    open("SOC-VN-03",go));
  main.appendChild(treasury);
  const pilot=panel("Four-week evaluation","Proposed acceptance criteria · No exchange pilot results yet");
  pilot.appendChild(grid(["Week","Exchange-owned decision"],[
    ["1 · Scope","Pick one route and a benign peer. Agree the cutoff, disruption budget and minimum evidence. Test local import and deletion."],
    ["2 · Compare","Use at least 20 matched cases and independent reviewers. Count unresolved outcomes and compare hands-on time."],
    ["3 · Shadow","Run on approved exports. Measure incremental interruptions, late outcomes, recovery and analyst effort."],
    ["4 · Decide","Require reproducible decisions, no added material misses or unjustified broad freezes, and either a confirmed new material gap or 30% lower median hands-on time."]
  ]));
  main.appendChild(pilot);
}
