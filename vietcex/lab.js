import {desk as d} from "./desk-data.js";
const pages = {home:"Overview",wallets:"Wallet risk",queue:"Investigations",funds:"Treasury",
  twin:"Digital Twin",review:"Risk drivers",checks:"Defense performance"};
const esc = v => String(v).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll('"',"&quot;").replaceAll(">","&gt;");
const sum = (rows,key) => rows.reduce((v,r)=>v+r[key],0);
const cash = v => "$"+Math.round(v).toLocaleString("en-US");
const money = v => v>=1e9?"$"+(v/1e9).toFixed(2)+"B":v>=1e6?"$"+(v/1e6).toFixed(2)+"M":cash(v);
const pct = v => (100*v).toFixed(2)+"%";
const url = (page,params={}) => "#"+new URLSearchParams({page:"lab",filter:page+"&"+new URLSearchParams(params)});
const link = (text,page,params={},cls="button") => `<a class="${cls}" href="${url(page,params)}">${text}</a>`;
const tag = (text,warn=false) => `<span class="status${warn?" warn":""}">${text}</span>`;
const card = (title,value,sub,page,params) => {
  const e=page?"a":"div";
  return `<${e} class="card" ${page?'href="'+url(page,params)+'"':""}><small>${title}</small><strong>${value}</strong><small>${sub}${page?" →":""}</small></${e}>`;
};
const grid = (...cards)=>'<div class="cards">'+cards.join("")+'</div>';
const box = (title,body)=>`<section class="box"><h2>${title}</h2>${body}</section>`;
const table = (heads,rows)=>`<table><thead><tr>${heads.map(h=>"<th>"+h+"</th>").join("")}</tr></thead><tbody>${rows.map(r=>"<tr>"+r.map((c,i)=>`<td data-label="${heads[i]}">${c}</td>`).join("")+"</tr>").join("")}</tbody></table>`;
const bar = (name,v,max)=>`<div class="row between"><span>${name}</span><b>${cash(v)}</b></div><progress max="${max}" value="${v}" aria-label="${name}"></progress>`;
const severe = d.routes.reduce((a,b)=>a.severe>b.severe?a:b);
const mean = sum(d.routes,"mean"), prob=sum(d.routes,"prob"), checks=Object.values(d.sources).flat();
const ready=checks.filter(c=>!c[2].length).length;
const pending=d.requests.filter(r=>r.status!=="ordinary");
const labels={outputs:"Output review",account:"Account transfers",stable:"Stable assets",token:"Token registry",program:"Program transfers",memo:"Routed payments",private:"Restricted visibility",reserve:"Reserve-backed tokens"};
const signals=r=>r.status==="restrict"?"Recipient mismatch":r.status==="unknown"?"Missing transfer details":r.reasons.join(", ")||"Usual workflow";
function home(){
 const r=pending[0], impact=d.impact[1];
 return `<section class="box call"><div class="row between"><span class="kicker">Requires attention now · ${r.id}</span>${tag("Critical · "+r.owner,true)}</div>
 <h2>Review the changed recipient before signing</h2>
 <p>${r.amount} XLM could reach the wrong account. Verify the original destination with Wallet Ops. Confirmed loss is unknown.</p>
 <div class="row">${link("Review decision","queue",{id:r.id},"button primary")}${link(pending.length+" requests to review","queue")}</div></section>`+
 grid(card("Assets in custody",money(sum(d.assets,"hot")+sum(d.assets,"cold")),"100 assets","wallets"),
 card("6-month loss chance",pct(prob),"Model assumptions","review",{detail:"chance"}),
 card("Expected loss",cash(mean),"Six-month drivers","review",{detail:"drivers"}),
 card("Largest single loss",money(severe.severe),"Stress scenario","review",{detail:"severe"}))+
 `<div class="pair">${box("Customer impact",`<p>Targeted review delays <b>${impact.held} of ${impact.legitimate}</b> eligible legitimate withdrawals. A broad pause delays all ${impact.legitimate}.</p>
 <p class="note">24 synthetic requests · Independent of the portfolio model.</p>${link("Compare responses","queue",{compare:1})}`)}
 ${box("Treasury alert",`<p>After a refill reversal the queue is <b>${d.frames[2].gap} XLM short</b>. Confirm settlement before proposing another transfer.</p><p class="note">Finance has ${d.exceptions.length} unmatched movements to investigate.</p>${link("Replay the refill","funds",{stage:2})}`)}</div>`+
 `<div class="pair">${box("Risk drivers",d.routes.map(r=>bar(r.name,r.mean,mean)).join("")+link("Compare proposed controls","review"))}
 ${box("Defense performance",`<p><b>${ready} of ${checks.length}</b> evidence checks consistent. This measures evidence readiness.</p>
 <p>${d.stats.requests.toLocaleString()} synthetic requests · ${d.stats.missed} missed local receipts.</p>${link("Inspect the timing test","checks")}`)}</div>`+
 box("Ask COO",`<p class="note">Choose an evidence-backed question. This local lookup does not call a model.</p>
 <select id="question" aria-label="Question">${Object.keys(d.answers).map(q=>"<option>"+q+"</option>").join("")}</select><p id="answer" role="status">${Object.values(d.answers)[0]}</p>`);
}
function queue(p){
 const r=d.requests.find(t=>t.id===p.id);
 if(p.id&&!r)return link("Unknown request · Show queue","queue");
 if(r){
 const action=r.locks.length?"Respect the existing customer lock":r.status==="restrict"?"Compare original approval and observed recipient before signing":
 r.status==="unknown"?"Request a decoded transfer from Wallet Ops":r.actions.join(", ")||"Follow the usual exchange policy";
 return link("← Investigations","queue")+box(r.id+" · "+signals(r),`<h2>${action}</h2>
 <p>${r.amount} XLM requested · ${r.owner} · Confirmed loss unknown.</p>
 <p>Linked evidence · ${r.refs.join(", ")}. Only the exchange can change a withdrawal. No customer messages are sent.</p>
 <p>${tag(r.locks.length?"Existing restriction":r.status,r.status!=="ordinary"||r.locks.length)} ${tag(r.release)}</p>
 <button id="export">Export decision record</button>`)+
 box("Evidence and verification",`<p>${r.status==="restrict"?"The independently observed recipient differs from the approved destination. Waiting risks an unintended payout.":r.status==="unknown"?"The transfer could not be decoded. The decision deadline is unknown.":r.reasons.length?"Behavioral signals require investigation. They do not establish fraud.":"No added review from the modeled checks."}</p>
 <p>Simulated effect timing · <b>${r.timing}</b>. Release requires independent verification and clearance of all standing restrictions.</p>
 ${r.status!=="ordinary"?table(["Synthetic event","Time from request"],r.timeline.map(t=>[t.event,t.ms+" ms"])):""}
 <details><summary>Technical references</summary><p>Revision 1 · ${r.refs.join(", ")} · ${d.receipt}</p></details>
 <div class="row">${link("Compare impact","queue",{compare:1})}${link("Review rule evidence","checks",{rule:1})}${link("Stress withdrawals","twin")}</div>`);
 }
 const compare=box("Simulated customer impact",table(["Response","Added reviews","Legitimate delays","Wait minutes","Risk cases outside review","Value reviewed"],d.impact.map(x=>[x.strategy,x.reviews+" / "+x.eligible,x.held+" / "+x.legitimate,x.minutes,x.missed,x.value+" XLM"]))+
 '<p class="note">24 requests, including one existing customer lock excluded from all strategies. Wait minutes are summed across legitimate requests. Usual means no extra intervention in this exercise. Outcomes are synthetic.</p>');
 const list=box("Requests needing attention",table(["Request","Reason","Amount","Owner","Recommended status"],pending.map(x=>[link(x.id,"queue",{id:x.id},"link"),signals(x),x.amount+" XLM",x.owner,tag(x.status,true)]))+
 `<details><summary>Other requests and existing locks</summary>${table(["Request","Status"],d.requests.filter(x=>x.status==="ordinary").map(x=>[link(x.id,"queue",{id:x.id},"link"),x.locks.join(", ")||"Usual workflow"]))}</details>`);
 return (p.compare?compare+list:list+compare)+box("Related oversight exercises",table(["Evidence","Review owner","Signal","Comparison","Next check"],d.oversight));
}
function funds(p){
 const f=d.frames.find((_,i)=>String(i)===p.stage)||d.frames[0];
 if(p.outage==="yes"){
  const gap=d.outage.outages[0];
  return box("Settlement observer offline",`<h2>Balance and shortfall unknown</h2>
   <p>One stale ${gap.source} source · Owner ${gap.owner} · Affected refill ${gap.affected.join(", ")}.</p>
   <p>Do not count a pending refill or submit a duplicate. Finance needs a fresh, independent observation of both legs. This exercise has no signing authority.</p>
   ${link("Return to replay","funds",{stage:p.stage||0})}`);
 }
 return box("Cold-to-hot refill · R-15",`<div class="row">${d.frames.map((x,i)=>link(x.label,"funds",{stage:i},"button"+(x===f?" active":""))).join("")}</div>
 <h2>${f.gap} XLM short · ${f.status}</h2><p>${f.balances.hot} hot − 20 committed − 10 outgoing − 30 protected = ${f.balances.hot-60} available for a 60 XLM queue.</p>
 <p>Cold balance ${f.balances.cold} XLM · Fee ${f.fee} XLM · Reserve coverage ${f.reserve.percent}% of 980 XLM in liabilities.</p>
 <p>${f.t===7?"Reopen the case. Confirm the reversal with Finance before considering another refill.":f.t===5?"The 15 XLM refill is counted once. Treasury still needs a plan for the remaining gap.":"Do not count the 15 XLM refill as available until confirmed."}</p>
 <details><summary>Evidence at tick ${f.t}</summary><p>Offline approval · ${f.ceremony}. ${f.refs.join(", ")}. Provider deployment is unverified.</p></details>
 <div class="row">${tag("4 source feeds current")}${link("Simulate observer outage","funds",{outage:"yes",stage:p.stage||0})}</div>`)+
 box("Independent reconciliation exceptions",table(["Reference","Movement","Unmatched","Evidence needed","Owner"],d.exceptions.map(x=>[x.id,x.kind,x.amount+" XLM",x.issues.join(", "),x.owner]))+
 '<p class="note">Separate book. Investigate the individual records even if net totals offset. These discrepancies are not confirmed losses.</p>');
}
function twin(p){
 const s=d.shocks.find((_,i)=>String(i)===p.shock)||d.shocks[0];
 return box("Withdrawal stress test",`<div class="row">${d.shocks.map((x,i)=>link(x.name,"twin",{shock:i},"button"+(s===x?" active":""))).join("")}</div>
 <h2>${s.first===null?"No shortfall within 24 hours":"First shortfall at hour "+s.first+" · "+s.routes.filter(r=>r.first===s.first).map(r=>r.network).join(", ")}</h2>
 <p>Unavailable exposure at outage onset · ${cash(s.exposed)} at par, ${cash(s.marked)} marked. Shared funding is counted once.</p>
 ${table(["Route","First gap (h)","1h gap","6h gap","24h gap"],s.routes.map(r=>[r.asset+" · "+r.network,r.first??"None",...r.gaps]))}
 <p class="note">Gaps are native units by route, including the protected floor. This separate stress test assumes 30% higher demand for each outage, a planned refill at hour 5 and no recovery within 24 hours unless specified. Prices change valuation only.</p>`);
}
function review(p){
 const key=["chance","drivers","severe"].includes(p.detail)?p.detail:"drivers";
 const choice=d.routes.find((_,i)=>String(i)===p.control);
 const reduction=choice?[choice]:d.routes;
 const after=mean-sum(reduction,"mean")*.625, chance=prob-sum(reduction,"prob")*.625;
 return box({chance:"How loss probability is calculated",drivers:"Expected loss by control",severe:"Largest single loss"}[key],
 `<h2>${key==="severe"?money(severe.severe)+" · "+severe.name+" · "+labels[severe.group]:key==="chance"?pct(prob)+" over six months":cash(mean)+" over six months"}</h2>
 <p>One event at most. Loss chance combines breach frequency with the chance funds settle. Expected loss weights each impact by its probability. Actual loss rates are unknown.</p>
 ${table(["Control area","Tier","Loss chance","Expected loss","Largest loss"],d.routes.map((r,i)=>[link(r.name,"review",{control:i},"link"),r.side,pct(r.prob),cash(r.mean),cash(r.severe)]))}`)+
 box("Before and after proposed controls",`<p>${choice?choice.action:"Apply all four proposed improvements."} Each selected control reduces assumed breach frequency by 25% and halves conditional settlement probability.</p>
 ${bar("Current",mean,mean)}${bar("Proposed",after,mean)}<p>Modeled loss chance moves from ${pct(prob)} to ${pct(chance)}.</p>
 ${choice?link("Compare all controls","review"):""}`);
}
function performance(p){
 const perf=box("AI defense performance",`<h2>${d.stats.missed} missed local receipts across ${d.stats.requests.toLocaleString()} requests</h2>
 <p>Slowest local observation ${d.stats.slowest} ms · 100 ms lab window · ${d.stats.runs} synthetic fault trials.</p>
 <p>${ready} of ${checks.length} evidence checks consistent · ${Math.round(100*ready/checks.length)}% evidence readiness. An independent exchange effect was never measured.</p>
 <details><summary>Inspect evidence gaps</summary>${table(["Case","Source","Issue"],Object.entries(d.sources).flatMap(([id,list])=>list.filter(x=>x[2].length).map(x=>["SOC-VN-"+id,x[0],x[2].join(", ")])))}</details>`);
 const rule=box("Immune System · Shadow review",`<h2>Keep the proposed rule offline</h2><p>Recent account recovery and a changed destination identified ${d.rule.detected} of ${d.rule.total} positive examples and sent ${d.rule.false_reviews} legitimate example for review across ${d.rule.tested} held-out fixtures.</p>
 <p>${d.rule.history.join(" → ")}. No rule was applied to a live queue.</p>`);
 return p.rule?rule+perf:perf+rule;
}

export function lab(main,filter,go){
 const [name,...args]=filter.split("&"),p=Object.fromEntries(new URLSearchParams(args.join("&")));
 const views={home,queue,funds,twin,checks:performance,review};
 const page=Object.hasOwn(views,name)?name:"home";
 if(name==="wallets"){go({view:"custody"});return}
 const root=document.createElement("div");
 root.className="ex-lab";
 const $=q=>root.querySelector(q);
 const tabs=Object.entries(pages).filter(([k])=>k!=="wallets").map(([k,v])=>link(v,k,{},k===page?"button active":"button")).join("");
 root.innerHTML='<h1 class="ex-h1">Operations lab · '+pages[page]+'</h1><div class="row">'+tabs+'</div>'+views[page](p);
 main.appendChild(root);
 if($("#question"))$("#question").onchange=e=>$("#answer").textContent=d.answers[e.target.value];
 if($("#export"))$("#export").onclick=()=>{
  const {id,status,refs,amount,owner,timing,release,timeline,locks}=d.requests.find(x=>x.id===p.id);
  const receipt={synthetic:true,authority:false,asOf:d.as_of,snapshot:d.receipt,id,status,refs,amount,asset:"XLM",owner,timing,release,timeline,locks,confirmedLoss:null};
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(receipt,null,2)],{type:"application/json"}));a.download=id+"-review.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 };
}
