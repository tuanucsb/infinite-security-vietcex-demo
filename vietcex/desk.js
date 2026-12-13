import {queuedWithdrawals} from "./dashboard.js";
import {reference} from "./about.js";
import {lab} from "./lab.js";
import {el,btn,clear,svg} from "./util.js";
import {scenario,performance} from "./custody.js";
import {desk} from "./desk-data.js";
import {report} from "./tracking.js";

const n=(tag,cls,...children)=>{const item=el(tag,cls); item.append(...children);return item};
const p=t=>el("p","ex-copy",t), small=t=>el("span","ex-note",t);
const label=t=>el("span","ex-label",t), title=t=>el("h2","ex-title",t);
const group=(...parts)=>n("section","ex-box",...parts);
const line=(...parts)=>n("div","ex-line",...parts);
const cash=v=>"$"+Math.round(v).toLocaleString("en-US");
const pct=v=>(100*v).toFixed(2)+"%";
const sum=(a,f)=>a.reduce((s,v)=>s+f(v),0);
const base=scenario();
const page=(view,filter="")=>({view,filter});
const incident=(id,step="overview")=>({view:"incident",incident:id,step,evidence:[],coa:null});
const button=(text,fn,primary=false)=>btn(text,"vx-btn"+(primary?" vx-btn-primary":""),fn);
const roleNames={landing:"CISO",engineering:"CTO",operations:"COO",treasury:"Treasury",governance:"Compliance"};
const caseList=m=>m.cases.filter(c=>!c.benign).sort((a,b)=>a.priority.rank-b.priority.rank);
const checks=Object.values(desk.sources).flat(),ready=checks.filter(c=>c[2].length===0).length;

function metric(name,value,sub,fn){
 const b=btn("","ex-metric",fn);
 b.append(small(name),el("strong",null,value),small(sub+" →"));return b;
}
function bars(rows,denom){
 const list=n("div","ex-bars");
 for(const [text,num,val,tone] of rows){
  const g=svg("svg",{viewBox:"0 0 300 10",preserveAspectRatio:"none","aria-hidden":"true"});
  g.append(svg("rect",{x:0,y:1,width:300,height:8,rx:3,fill:"var(--surface-3)"}),
   svg("rect",{x:0,y:1,width:300*Math.min(1,num/denom),height:8,rx:3,fill:"var(--ex-"+tone+")"}));
  list.append(n("div","ex-bar",n("div","ex-between",el("span",null,text),el("b",null,val)),g));
 }
 return list;
}
const explanations=[
 ["14 withdrawals · $1.8M queued","The queue shows customer intent. An independent wallet record is needed to establish whether any transfer was signed or settled."],
 ["Customer information","An outbound flow establishes movement. Determine which records crossed the boundary and whether the destination was approved."],
 ["$4.2M instruction disputed","A local refusal answers only what the simulated check did. Reconcile the approved instruction with independent custody and settlement records."],
 ["Customer payout","A valid session can still accompany an unauthorized payout. Confirm the beneficiary and bank response independently."],
 ["Ledger integrity","A missing audit entry leaves a period of privileged activity unexplained. Preserve the protected copy before deciding which balances to trust."],
 ["Monitoring capacity","A planned change can generate a burst of alerts. Match its scope and timing before closing unrelated alerts."],
 ["Trading authority","An order can look valid while its authorization remains uncertain. Reconcile accepted orders with the independent issuance record."],
 ["Customer backups","Finding a copy establishes its location. Verify permissions and access records separately to establish who could read it."],
 ["Customer balances","A recorded credit may lack a matching deposit. Reconcile each credit before relying on the total."],
 ["Automated changes","Approval applies to a specific version. A changed task needs fresh review even when the requester is the same."],
 ["Withdrawal limits","Being on call does not establish authority to change a limit. Check independent roles against the roster in force at the time."],
 ["Transport protection","A weaker connection creates uncertainty about data protection. Determine which endpoints and records were involved."],
 ["Customer sessions","A familiar session can outlive the trusted application that created it. Verify the app and affected sessions against an independent record."],
 ["Incident closure","A recovery message can be wrong. Confirm recovery through a separate observer before lifting a restriction."]
];
function explain(c){
 const i=Number(c.id.slice(-2))-1;
 return explanations[i]||["Review scope",c.summary];
}
export function decision(work,assessment,proceed){
 const [impact,why]=explain(work);
 return n("section","ex-call",line(label(assessment.replay?"Selected evidence · original scope":"Decision required"),small(work.id+" · "+work.owner)),
  title(impact),p(why),line(button(assessment.next.label+" →",proceed,true),small("Suggested team · "+work.specialist)),
  n("details","ex-more",el("summary",null,"What would resolve this?"),p(work.restore),
  small("The exchange controls any restriction or release. This review cannot establish actual financial loss.")));
}
export function finding(f){
 const linked=f.related_incidents.length;
 return n("section","ex-find",label(f.source_kind==="twin"?"Simulation finding":"Standing control finding"),
 p(f.source_kind==="twin"?"This scenario identifies a dependency to verify. It does not establish that an incident occurred.":"This check identified a policy exception. Confirm which services use the affected configuration before estimating customer impact."),
 n("div","ex-path",...[[linked+" linked cases",f.type],["Suggested team",f.suggested_owner||"Review needed"],["Closure","Independent retest"]].map(([a,b])=>n("div","",small(a),el("strong",null,b)))),
 n("details","ex-more",el("summary",null,"How to verify closure"),p(f.verification),small("A proposed fix leaves the finding open until evidence is reviewed.")));
}

function ciso(m,go){
 const open=caseList(m),first=open[0],wallet=open.find(c=>c.id==="SOC-VN-01");
 const amount=queuedWithdrawals(wallet);
 const next=(c)=>button("Investigate "+c.id,()=>go(incident(c.id)),true);
 const top=n("div","ex-focus",
  n("section","ex-call",line(label("Priority "+first.priority.rank+" · "+first.severity),small(first.id+" · "+first.owner)),
    title(first.title),p(first.first_action),line(next(first),small("Suggested team · "+first.specialist))),
  n("section","ex-call ex-funds",line(label("Customer funds"),small("Priority "+wallet.priority.rank)),title(amount&&!amount.conflict?amount.count+" withdrawals · "+amount.value+" queued":"Verify the queued amount"),
    p("Confirm approval and partner signing status before release. The amount queued is not a confirmed loss."),
    line(button("Check wallet evidence",()=>go(incident(wallet.id,"ask"))),small("Suggested · Wallet Ops + "+wallet.specialist))));
 const strip=n("div","ex-kpis",
  metric("Active investigations",open.length+m.software_tracker.cases.length,open.length+" response + "+m.software_tracker.cases.length+" software",()=>go(page("incidents"))),
  metric("Critical findings",m.metrics.critical_findings,"Of "+m.findings.length+" open",()=>go(page("findings","critical"))),
  metric("6-month loss chance",pct(base.prob),"Custody assumptions",()=>go(page("risk"))),
  metric("Expected custody loss",cash(base.mean),"6-month drivers",()=>go(page("custody","expected"))));
 const distribution=group(title("What drives potential loss?"),small("Expected loss by shared control · six months"),
  bars(base.paths.map((r,i)=>{const value=sum(base.events.filter(e=>e.name===r.name),e=>e.impact*e.probability);
   return [r.name,value,cash(value),i<2?"orange":"blue"]}),base.mean),
  small("Orange · hot wallet   /   Blue · cold storage"),n("details","ex-more",el("summary",null,"Why does breach risk differ from loss risk?"),p("A breach can be interrupted before settlement. The scenario puts breach probability at "+pct(base.breach)+" and loss probability at "+pct(base.prob)+". Expected loss averages possible outcomes. It is not a cap on losses.")),
  line(button("Compare controls",()=>go(page("risk","fixes"))),button("Explore $1B in custody",()=>go(page("custody")))));
 const confidence=group(title("Evidence readiness"),small("Consistency of the recorded checks"),
  bars([["Consistent",ready,ready+" / "+checks.length,"green"],["Review needed",checks.length-ready,(checks.length-ready)+" / "+checks.length,"orange"]],checks.length),
  p("The model covers "+m.metrics.simulations+" scenarios. "+m.metrics.twin_deployed_tests+" were verified on exchange controls."),
  line(button("Inspect gaps",()=>go(page("risk","coverage"))),button("Defense performance",()=>go(page("timing")))));
 return [top,strip,n("div","ex-pair",distribution,confidence),
  group(title("Where to start next"),p(m.metrics.unassigned_incidents+" response cases still need owners. Priority reflects evidence and affected assets. Start with the highest-ranked case and confirm an owner before handoff."),
   line(button("Open priority queue",()=>go(page("incidents","live"))),button("Review approvals",()=>go(page("response"))),
   button("Explore the AI immune system",()=>go(page("assurance","immune"))),button("Full CISO dashboard",()=>go(page("complete")))))];
}
function roleView(view,m,go){
 const controls=m.controls,gaps=m.coverage_gaps.length;
 if(view==="engineering")return [
  group(label("Technical review"),title("From release to customer funds"),
   n("div","ex-path",...[
     ["1 · Workload","Confirm the deployed version","cloud","01"],
     ["2 · Authorization","Compare intent with the approval","controls",""],
     ["3 · Settlement","Reconcile independent records","lab","funds"]].map(([step,text,name,key])=>
     n("div","",small(step),button(text,()=>go(page(name,key)))))),
   small("The settlement example uses a separate XLM exercise. It does not verify the withdrawal incident.")),
  group(label("Operational dependencies"),title("Which systems lack independent evidence?"),
  p("Check the deployed release, service identity and approval history together. A successful rehearsal does not verify the running service."),
  line(button("Inspect cloud dependencies",()=>go(page("cloud")),true),button("Open digital twin",()=>go(page("twins"))))),
  group(title("Open findings by source"),bars([["Standing checks",m.metrics.control_findings,String(m.metrics.control_findings),"blue"],["Twin simulations",m.metrics.twin_findings,String(m.metrics.twin_findings),"orange"]],m.findings.length),
  line(button("Review "+controls.length+" controls",()=>go(page("controls"))),button("Deployment findings",()=>go(page("findings","control"))),button("Software cases",()=>go(page("incidents","software")))))];
 if(view==="governance")return [
  group(label("Assurance and reporting"),title(gaps+" coverage gaps need evidence"),
   p("First establish the event time, who became aware and which duty applies. A simulated clock cannot establish a reporting deadline."),
   line(button("Inspect the exception history",()=>go(page("compliance","01")),true),button("Open assurance",()=>go(page("assurance"))))),
  group(title("Verify the decision record"),p("A request, an approval, an execution receipt and independent verification answer different questions. Keep each record."),
   line(button("Review example receipt",()=>go(incident("SOC-VN-01","prove"))),button("See pending approvals",()=>go(page("response"))),
    button("Evidence sources",()=>go(page("about","inputs")))))];
 if(view==="treasury")return [
  group(label("Separate treasury exercise · XLM"),title("A reversed refill reopens a 20 XLM shortfall"),
   bars(desk.frames.map(f=>[f.label,f.gap,f.gap+" XLM",f.t===5?"green":"orange"]),20),
   p("The queue needs 60 XLM. Only 40 are available before the refill. Count the incoming 15 once on confirmation and remove it on reversal."),
   line(button("Reconcile both legs",()=>go(page("lab","funds")),true),button("Stress liquidity",()=>go(page("lab","twin"))))),
  group(title("Portfolio concentration"),p("The 100-asset scenario allocates $950M to cold and $50M to hot wallets. The XLM exercise is a separate book."),
  line(button("Review wallet risk",()=>go(page("custody"))),button("Compare scenarios",()=>go(page("risk")))))];
 const t=desk.impact[1],b=desk.impact[2];
 return [group(label("Customer impact · 24-request exercise"),title("How many legitimate withdrawals would wait?"),
  bars([["Targeted review",t.held,t.held+" / "+t.legitimate,"green"],["Broad pause",b.held,b.held+" / "+b.legitimate,"orange"]],b.legitimate),
  p("One existing lock is excluded. The modeled wait totals "+t.minutes+" minutes with targeted review and "+b.minutes+" with a broad pause. This queue is separate from the 14-request incident."),
  line(button("Review requests",()=>go(page("lab","queue")),true),button("Compare strategies",()=>go(page("lab","queue&compare=1"))))),
  group(title("Operations and recovery"),p("Review the simulated deadline, unresolved evidence and release criteria before interpreting a hold."),
  line(button("Treasury",()=>go(page("treasury"))),button("Withdrawal replay",()=>go(page("withdrawals"))),button("Ask COO",()=>go(page("lab","home")))))];
}

export function render(main,m,go,view,filter){
 if(view==="about"){
   const doc=el("section","ex-reference");doc.innerHTML=reference;main.append(doc);
   if(filter)requestAnimationFrame(()=>document.getElementById(filter)?.scrollIntoView());
   return;
 }
 if(view==="board")return report(main,m,go);
 if(view==="timing"){main.append(title("Defense performance"),performance(),button("Review withdrawal timing",()=>go(page("withdrawals"))));return;}
 if(view==="lab")return lab(main,filter,go);
 const h=n("div","ex-between",n("div","",label("VietCEX  /  "+m.assessed_at.slice(0,10)+"  /  Recorded assessment"),el("h1","ex-h1",roleNames[view]+" dashboard")),
 button("Board report",()=>go(page("board"))));
 main.append(h,...(view==="landing"?ciso(m,go):roleView(view,m,go)));
}


// Navigation is scoped to the existing read-only projection. A view never changes privileges.
export function install(go,getWorkspace){
 const rail=document.querySelector(".vx-rail"),nav=rail.querySelector("nav");
 const toggle=button("Menu",()=>{toggle.setAttribute("aria-expanded",String(rail.classList.toggle("ex-open")))});
 toggle.id="ex-toggle";toggle.setAttribute("aria-expanded","false");rail.id="ex-rail";
 toggle.setAttribute("aria-controls",rail.id);
 document.querySelector(".vx-tools").prepend(toggle);
 const exit=()=>{rail.classList.remove("ex-open");toggle.setAttribute("aria-expanded","false")};
 const links=[...nav.querySelectorAll("a")];
 clear(nav);
 const select=el("select","ex-select");
 select.setAttribute("aria-label","Dashboard perspective");
 for(const [key,name] of Object.entries(roleNames)){
  const option=el("option",null,name+" dashboard");option.value=key;select.append(option);
 }
 const placeholder=el("option",null,"Switch dashboard");placeholder.value="";placeholder.disabled=true;select.prepend(placeholder);
 select.onchange=()=>{exit();go(page(select.value))};
 rail.querySelector(".vx-rail-label").replaceWith(select);
 for(const [name,keys,opened] of [
   ["Overview",["landing","board"],true],["Operations",["incidents","findings","response"],true],
   ["Assets",["custody","risk","withdrawals","operations","treasury"],true],
   ["Technology",["cloud","twins","timing","engineering"],false],
   ["Governance",["controls","compliance","assurance","crypto","governance"],false],
   ["Reference",["manual","complete","reference"],false]]){
  const section=n("details","ex-section",el("summary",null,name));section.open=opened;
  for(const k of keys){
   if(k==="reference"){section.append(...links.filter(a=>!a.dataset.view));continue}
   let a=links.find(x=>x.dataset.view===k);
   if(!a){
    a=el("a",null,roleNames[k]?roleNames[k]+" dashboard":({complete:"Full CISO view",board:"Board report",timing:"Defense performance"})[k]);
    a.href="#page="+k;a.dataset.view=k;
   }
   section.append(a);
  }
  nav.append(section);
 }
 const identity=rail.querySelector(".vx-rail-identity");
 clear(identity).append(small("These dashboards use the same read-only records."));
 const q=el("input","ex-search");q.type="search";q.placeholder="Search cases, assets, controls…";
 q.setAttribute("aria-label","Search all recorded examples");
 const list=el("div","ex-results");list.hidden=true;
 const search=n("div","ex-searchbox",q,list);
 document.querySelector(".vx-tenant").after(search);
 function close(){list.hidden=true;clear(list)}
 q.oninput=()=>{
  close(); const term=q.value.trim().toLowerCase(),m=getWorkspace();
  if(!term||!m)return;
  const records=[
   ...m.cases.map(c=>[c.id+" · "+c.title,incident(c.id),c.summary+" "+c.specialist+" "+c.technical]),
   ...m.findings.map(f=>[f.id+" · "+f.title,{view:"findings",extra:{finding:f.id}},f.meaning]),
   ...base.assets.map(a=>[a.symbol+" · "+a.name,page("custody",a.symbol),a.book]),
   ...m.software_tracker.findings.map(f=>[f.title+" · "+f.service,{view:"findings",extra:{software:f.id}},[f.id,f.advisory_id,f.action].join(" ")]),
   ...m.controls.map(c=>[c.name,page("controls",c.id),c.protects]),
   ...m.software_tracker.cases.map(c=>[c.id+" · "+c.title,page("incidents","software:"+c.id),c.summary]),
   ...base.paths.map(r=>[r.name,page("risk","fixes"),JSON.stringify(r.steps)])
  ];
  const hits=records.filter(([a,,b])=>(a+" "+b).toLowerCase().includes(term));
  hits.sort((a,b)=>Number(b[0].toLowerCase().startsWith(term))-Number(a[0].toLowerCase().startsWith(term)));
  list.hidden=false;list.append(small(hits.length?("Showing "+Math.min(8,hits.length)+" of "+hits.length):"No matching records"));
  for(const [name,where] of hits.slice(0,8)) list.append(button(name,()=>{close();q.value="";go(where)}));
 };
 q.onkeydown=e=>{if(e.key==="Enter")list.querySelector("button")?.click();if(e.key==="ArrowDown"){e.preventDefault();list.querySelector("button")?.focus()}};
 document.addEventListener("click",e=>{if(!search.contains(e.target))close()});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"){exit();close()}});
 return view=>{
   exit();close();
   select.value=Object.hasOwn(roleNames,view)?view:"";
   const active=nav.querySelector("a[aria-current]");
   if(active)active.parentElement.open=true;
 };
}

