import { S,writeHash } from "./state.js";
import { assetMap } from "./map.js";
import { snapshot } from "./custody-data.js";
import { el, btn, clear, pageHead } from "./util.js";
import { panel, table } from "./ui.js";

// Public what-if arithmetic uses only the assumptions printed on the scenario page.
const books = {
  outputs:["Output review","recipient outputs and exchange-owned change","destination and change ownership","Compare the full output list with the approved payment and change register."],
  account:["Account transfer","sender account, network and destination","account ownership and transfer amount","Compare sender, network, recipient and amount against an independent account record."],
  stable:["Stable assets","issuer, network and token units","authorized token and network pair","Confirm issuer and token registry, decimal units and destination on the selected network."],
  token:["Token registry","token identifier and decoded transfer","asset identifier and unit conversion","Compare decoded asset, amount and destination with the approved token register."],
  program:["Program transfers","asset type, program and receiving account","recipient ownership and decoded effects","Check the asset identity and resulting account balances against a separate transaction preview."],
  memo:["Routed payments","destination and routing reference","beneficiary and required routing fields","Match the destination and any required tag or memo with the receiving account record."],
  private:["Restricted visibility","recipient record and private transfer receipt","independent evidence of payment","Require recipient-side confirmation and reconcile it to the private accounting record."],
  reserve:["Reserve-backed tokens","issuer register and delivery account","approved reserve token and custody account","Verify issuer, token, recipient and redemption account using a second registry."]
};
// Each shared control has a different review question for each custody group.
const failures={
  outputs:["Unapproved change output","Recipient output differs","Batch total or change differs","Change ownership unverified"],
  account:["Wrong transfer network","Beneficiary account differs","Source account mismatch","Restored account outside policy"],
  stable:["Incorrect token units","Wrong issuer or network","Refill asset differs","Stale issuer registry"],
  token:["Decoded amount differs","Unexpected asset identifier","Token contract mismatch","Unapproved token registry"],
  program:["Unreviewed state change","Receiving account differs","Unexpected program effect","Program allowlist drift"],
  memo:["Routing field lost","Wrong beneficiary reference","Batch routing mismatch","Routing register out of date"],
  private:["Payment proof unavailable","Recipient cannot be verified","Private receipt mismatch","Independent review access lost"],
  reserve:["Token delivery differs","Wrong redemption account","Issuer register mismatch","Redemption policy drift"]
};
function assetFlow(asset,route){
  const issue=failures[asset.book][routes.findIndex(r=>r.name===route.name)];
  return flow(route.steps.map(([component,gap,evidence],i)=>
    i===1?[asset.symbol+" · "+component,issue,evidence]:[component,gap,evidence]));
}
export const routes=[
  {side:"hot",name:"Withdrawal release",breach:.06,loss:.32,share:.24,control:"Bind the running build to approved intent",
   case:"01",failure:"A changed withdrawal service produces a payment that differs from the customer request.",
   steps:[["AWS identity","Unapproved deployment","CloudTrail + change ticket"],["Withdrawal service","Intent mismatch","Build provenance + runtime digest"],["Hot signer","Payment accepted","Wallet intent + signer receipt"]],
   stop:"Compare the approved build, running workload and independent payment intent before signing."},
  {side:"hot",name:"Payout authorization",breach:.04,loss:.25,share:.10,control:"Recheck the destination independently",
   case:"04",failure:"A payout reaches an unintended beneficiary after the account session changes.",
   steps:[["Cloudflare edge","Session change","Edge + origin request IDs"],["Identity service","Approval no longer valid","Session audit + destination history"],["Withdrawal queue","Wrong recipient paid","Approval + ledger receipt"]],
   stop:"Revalidate the session and beneficiary at payout. Request step-up review for mismatches only."},
  {side:"cold",name:"Treasury instruction",breach:.02,loss:.15,share:.08,control:"Require an independent transaction preview",
   case:"03",failure:"A cold refill differs from the approved treasury instruction and the discrepancy survives signing review.",
   steps:[["Treasury","Instruction changed","Approved batch + registry"],["Offline review","Difference missed","Independent decoded preview"],["RigSec / HSM","Disputed transfer signed","Quorum record + settlement"]],
   stop:"Require a second reviewer to match the final decoded batch to the approved instruction before the ceremony."},
  {side:"cold",name:"Recovery authority",breach:.01,loss:.10,share:.20,control:"Separate recovery authority from signing",
   case:"05",failure:"A recovery change leaves the wrong people authorized and an unauthorized transfer settles.",
   steps:[["Recovery roster","Privilege drift","IAM audit + recovery register"],["Approval quorum","Roles overlap","Independent reviewer log"],["Restored vault","Invalid order accepted","HSM policy + custody ledger"]],
   stop:"Reconcile recovery roles and signer policy after every change. Require a separate approver before resuming transfers."}
];
const sum=(rows,fn)=>rows.reduce((n,r)=>n+fn(r),0);
const cash=n=>n.toLocaleString("en-US",{style:"currency",currency:"USD",maximumFractionDigits:0});
const money=n=>n>=1e9?"$"+(n/1e9).toFixed(2)+"B":n>=1e6?"$"+(n/1e6).toFixed(2)+"M":n>=1e4?"$"+(n/1e3).toFixed(1)+"K":cash(n);
const pct=n=>n.toLocaleString("en-US",{style:"percent",minimumFractionDigits:2,maximumFractionDigits:2});
const total=a=>a.hot+a.cold;
const funds=sum(snapshot.assets,total);
const pools=Object.keys(books).map(book=>{
  const group=snapshot.assets.filter(a=>a.book===book);
  const value=sum(group,total);
  return {book,group,value,weight:.5*(1/Object.keys(books).length+value/funds)};
});
const checks=Object.values(snapshot.sources).flat();
const consistent=checks.filter(c=>!c[2].length).length;
const score=Math.round(100*consistent/checks.length);
const row=()=>el("div","vx-row");
const action=(label,fn,primary=false)=>btn(label,"vx-btn"+(primary?" vx-btn-primary":""),fn);
const dataTable=(heads,items)=>table(heads,items,{mobileLabels:true});
const nav=(go,view,filter="")=>()=>go({view,filter});
const incident=(go,id)=>()=>go({view:"incident",incident:"SOC-VN-"+id,step:"overview",evidence:[],coa:null});
const note=text=>el("p","vx-small vx-muted",text);
const tag=text=>el("span","cr-tag",text);
const sideName=s=>s==="hot"?"Hot":"Cold";
const h3=t=>el("h3","vx-h3",t);
function metric(label,value,sub,fn){
  const node=btn("","cr-metric",fn);
  node.append(el("span",null,label),el("strong",null,value),el("small",null,sub+" →"));
  return node;
}

export function scenario(mask=0,stress=1){
  const paths=routes.map((r,i)=>{
    const active=!!(mask & (1<<i));
    const breach=r.breach*stress*(active ? 0.75 : 1);
    const loss=r.loss*(active ? 0.5 : 1);
    return {...r,breach,loss,active,p:breach*loss};
  });
  const assets=snapshot.assets.map(a=>{
    const pool=pools.find(g=>g.book===a.book);
    const cases=paths.map(r=>{
      const probability=r.p*pool.weight, impact=a[r.side]*r.share;
      return {...r,probability,impact,mean:probability*impact};
    });
    const exposure=side=>sum(cases,c=>c.side===side?c.mean:0);
    return {...a,pool,cases,prob:sum(cases,c=>c.probability),mean:sum(cases,c=>c.mean),hotRisk:exposure("hot"),coldRisk:exposure("cold")};
  });
  const events=pools.flatMap(g=>paths.map(r=>({...r,book:g.book,impact:sum(g.group,a=>a[r.side])*r.share,
      weight:g.weight,probability:r.p*g.weight})));
  const severe=events.sort((a,b)=>b.impact-a.impact)[0];
  return {assets,paths,severe,events,mean:sum(assets,a=>a.mean),breach:sum(paths,r=>r.breach),prob:sum(paths,r=>r.p)};
}
const base=scenario();
const improved=scenario(15);
function split(){
  const box=el("div","cr-split");
  const line=el("div","cr-bar");
  line.setAttribute("aria-hidden","true");
  line.append(el("i"),el("i"));
  const labels=el("div","cr-legend");
  labels.append(el("strong",null,"Cold · $950M / 95%"),el("strong",null,"Hot · $50M / 5%"));
  box.append(labels,line);
  return box;
}
export function executive(go){
  const box=panel("Six-month custody risk","VietCEX · Scenario estimates for the next six months. Actual breach and loss rates are unknown.");
  const grid=el("div","cr-grid");
  grid.append(metric("Assets in custody","$1.00B","Explore 100 assets",nav(go,"custody")),
    metric("Breach chance",pct(base.breach),"Four custody events",nav(go,"risk")),
    metric("Loss chance",pct(base.prob),"Current controls",nav(go,"risk")),
    metric("Expected loss",money(base.mean),"View drivers",nav(go,"custody","expected")),
    metric("Severe loss",money(base.severe.impact),"Largest single case",nav(go,"risk","severity")),
    metric("Control score",score+"/100",consistent+" of "+checks.length+" checks consistent",nav(go,"risk","coverage")),
    metric("Evidence received",Math.round(100*checks.filter(c=>!c[2].includes("missing")).length/checks.length)+"%","Inspect gaps",nav(go,"risk","coverage")),
    metric("Loss after four fixes",pct(improved.prob),"Simulate changes",nav(go,"risk","fixes")));
  const bar=row();
  bar.append(action("Explore wallet risk",nav(go,"custody"),true),action("Compare controls",nav(go,"risk","fixes")),
    action("AI defense performance",nav(go,"timing")),action("Compliance review",nav(go,"compliance","01")));
  box.append(split(),grid,bar);
  return box;
}
function assumptions(){
  const box=el("details","cr-method");
  box.append(el("summary",null,"How the estimates work"),
    el("p",null,"Balances use inverse rank, rounded in $20 lots. Each asset holds 5% hot and 95% cold. The reference list follows CoinMarketCap’s 6 December 2026 snapshot. Values are assigned USD balances, with no live prices."),
    el("p",null,"Over six months the model allows at most one of four custody breaches. The remainder is the no-breach case. Each breach has a conditional chance of an unauthorized transfer settling. Sum breach probability × settlement chance across routes to obtain portfolio loss probability."),
    el("p",null,"A loss affects one shared custody group. Its selection weight is half equal allocation across eight groups and half its portfolio weight. Assets in that group share the event. Adding individual probabilities would count it repeatedly."),
    el("p",null,"Asset expected loss sums each route’s probability × group weight × wallet balance × fraction lost. Severe loss is the largest single group and route impact. Multiple simultaneous events, trading losses, depegs and recoveries are excluded."),
    el("p",null,"Groups, rates, severity and control benefits are planning assumptions. Group names describe review procedures chosen for this scenario. No live asset listings, provider support, incident attribution or exchange calibration is implied."));
  const a=el("a",null,"View the source ranking ↗");
  a.href="https://coinmarketcap.com/historical/20261206/";
  a.target="_blank"; a.rel="noopener noreferrer"; box.appendChild(a);
  return box;
}
function choice(label,options,value){
  const input=el("select","cr-input");
  input.setAttribute("aria-label",label);
  for(const [key,title] of options){
    const opt=el("option",null,title);
    opt.value=key;opt.selected=value===key;input.appendChild(opt);
  }
  return input;
}
function rankTag(a){
  const t=tag(a.mean>=10000?"High":a.mean>=1000?"Elevated":"Lower");
  t.dataset.level=t.textContent;
  return t;
}
export function custody(main,go,filter=""){
  const chosen=base.assets.find(a=>a.symbol.toUpperCase()===filter.toUpperCase());
  if(chosen) return detail(main,chosen,go);
  main.append(pageHead("VietCEX · Treasury","Wallet risk","100 assets · $1 billion in custody · Select an asset to inspect both wallets and their loss paths."));
  const box=panel();
  if(filter && filter!=="expected")box.append(note("Asset not found. Showing the complete register."));
  const grid=el("div","cr-grid");
  grid.append(metric("Total holdings",money(funds),"Portfolio scenarios",nav(go,"risk")),
    metric("Hot expected loss",money(sum(base.assets,a=>a.hotRisk)),"Withdrawal controls",nav(go,"risk","fixes")),
    metric("Cold expected loss",money(sum(base.assets,a=>a.coldRisk)),"Treasury controls",nav(go,"risk","fixes")),
    metric("Total expected loss",money(base.mean),"Six months",nav(go,"risk")));
  box.append(split(),grid,assumptions());
  const tools=el("div","cr-tools");
  const query=el("input","cr-input");
  query.type="search"; query.placeholder="Search symbol or asset";query.setAttribute("aria-label","Search symbol or asset");
  const book=choice("Custody group",[["","All custody groups"],...pools.map(p=>[p.book,books[p.book][0]])],"");
  const order=choice("Sort assets",[["rank","Largest holding"],["expected","Expected loss"],["prob","Loss probability"],["hotRisk","Hot expected loss"],["coldRisk","Cold expected loss"],["symbol","Symbol A–Z"]],filter==="expected"?"expected":"rank");
  const rows=el("div"),count=el("p","vx-small");
  count.setAttribute("aria-live","polite");
  const saved=S.view==="custody"?S.extra||{}:{};
  let number=Math.max(1,parseInt(saved.n,10)||1),mapped=saved.map==="1";
  query.value=saved.q||"";
  for(const [field,v] of [[order,saved.sort],[book,saved.book]])if(v&&[...field.options].some(o=>o.value===v))field.value=v;
  const switcher=action("Portfolio map",()=>{mapped=!mapped;draw()});
  const selectAsset=a=>go({view:"custody",filter:a.symbol,extra:S.extra});
  const reset=()=>{number=1;mapped=false;query.value="";book.value="";order.value="rank";draw();};
  tools.append(query,book,order,switcher,action("Reset",reset));
  function draw(){
    const match=query.value.trim().toLowerCase();
    const items=base.assets.filter(a=>(!book.value||a.book===book.value)&&
      (a.symbol+" "+a.name).toLowerCase().includes(match));
    const key=order.value==="expected"?"mean":order.value;
    items.sort((a,b)=>key==="symbol"?a.symbol.localeCompare(b.symbol):key==="rank"?a.rank-b.rank:b[key]-a[key]||a.rank-b.rank);
    count.textContent=items.length+" of 100 assets · "+cash(sum(items,total))+" shown · "+cash(sum(items,a=>a.mean))+" expected loss";
    clear(rows);
    const pages=Math.max(1,Math.ceil(items.length/10)); number=Math.min(pages,number);
    switcher.textContent=mapped?"Asset table":"Portfolio map";
    if(S.view==="custody"){
      S.extra={q:query.value,book:book.value,sort:order.value,n:String(number),map:mapped?"1":""};
      writeHash();
    }
    if(!items.length){rows.append(note("No matching assets. Clear the search or reset the group."));return;}
    if(mapped){rows.append(assetMap(items,selectAsset));return}
    const list=items.slice((number-1)*10,number*10).map(a=>{
      const name=el("div","cr-title");
      name.append(action(a.symbol+" →",()=>selectAsset(a)),el("small",null,a.rank+" · "+a.name));
      const leg=s=>{
        const e=el("div","cr-num");
        e.append(el("b",null,cash(a[s])),el("small",null,cash(a[s+"Risk"])+" risk"));
        return e;
      };
      return [name,cash(total(a)),leg("hot"),leg("cold"),pct(a.prob),cash(a.mean),rankTag(a)];
    });
    rows.append(dataTable(["Asset","Holding","Hot · 5%","Cold · 95%","6m loss chance","6m expected loss","Priority"],list));
    const pager=row();
    for(const [text,delta] of [["Previous",-1],["Next",1]]){
      const b=action(text,()=>{number+=delta;draw();tools.scrollIntoView({block:"start"})});
      b.disabled=number+delta<1||number+delta>pages;
      pager.append(b);
      if(delta===-1)pager.append(note("Page "+number+" of "+pages));
    }
    rows.append(pager);
  }
  const refresh=()=>{number=1;draw()};
  query.addEventListener("input",refresh);book.addEventListener("change",refresh);order.addEventListener("change",refresh);
  box.append(tools,count,note("Risk under each balance means six-month expected loss. High starts at $10,000 total expected loss, elevated at $1,000. Amounts round to the nearest dollar."),rows);
  main.append(box);draw();
}
function flow(steps){
  const list=el("ol","cr-flow");
  for(const [component,gap,evidence] of steps){
    const node=el("li");
    node.append(el("b",null,component),el("span",null,gap),el("small",null,evidence));
    list.appendChild(node);
  }
  return list;
}
function detail(main,a,go){
  const [group,fields,rule,check]=books[a.book];
  const bar=row();
  const select=choice("Switch asset",base.assets.map(i=>[i.symbol,i.symbol+" · "+i.name]),a.symbol);
  select.addEventListener("change",()=>go({view:"custody",filter:select.value,extra:S.extra}));
  bar.append(action("← Asset list",()=>go({view:"custody",extra:S.extra})),select,action("Compare portfolio controls",nav(go,"risk","fixes")));
  main.append(bar,pageHead("Wallet risk · "+group,a.symbol+" · "+a.name,
    cash(total(a))+" in custody · "+pct(total(a)/funds)+" of the portfolio · "+pct(a.prob)+" chance of a custody loss over six months"));
  const focus=panel("What needs review?","For "+a.symbol+", verify "+fields+". "+check);
  const compare=el("div","ex-compare");
  for(const side of ["hot","cold"]){
    const leg=el("div","ex-compare-leg");
    const progress=el("progress");progress.max=a.mean;progress.value=a[side+"Risk"];
    progress.setAttribute("aria-label",side+" share of expected loss");
    leg.append(el("strong",null,sideName(side)+" · "+cash(a[side])),
      note(cash(a[side+"Risk"])+" expected loss · "+pct(a[side+"Risk"]/a.mean)+" of this asset’s modeled loss"),progress);
    compare.append(leg);
  }
  main.append(compare);
  const groupList=el("details","cr-method");
  groupList.append(el("summary",null,"Shared exposure · "+a.pool.group.length+" assets · "+cash(a.pool.value)),
    note("Each modeled loss selects this group with "+pct(a.pool.weight)+" probability. One shared control failure can affect these holdings together."));
  const related=row();
  for(const other of a.pool.group) related.append(action(other.symbol,nav(go,"custody",other.symbol)));
  groupList.append(related);
  groupList.append(note("These assets share an assumed control. Review all affected holdings together, without adding overlapping exposures twice."));
  focus.append(groupList,assumptions());main.appendChild(focus);
  const pair=el("div","cr-legs");
  for(const side of ["hot","cold"]){
    const paths=a.cases.filter(r=>r.side===side);
    const card=panel(sideName(side)+" wallet · "+cash(a[side]),pct(sum(paths,p=>p.probability))+
      " loss chance · "+cash(a[side+"Risk"])+" expected loss");
    card.dataset.wallet=side;
    card.append(note(side==="hot"?"Owner · Wallet operations. Check before the online signer commits.":"Owner · Treasury. RigSec and HSM evidence requires independent verification."));
    for(const r of paths){
      const block=el("article","cr-route");
      block.append(h3(r.name),el("p",null,r.failure),
        assetFlow(a,r),el("strong",null,a.symbol+" check · "+rule),el("p","vx-small",r.stop),
        el("p","cr-cost",pct(r.probability)+" loss chance · "+cash(r.impact)+" impact · "+cash(r.mean)+" expected loss"),
        note(pct(r.share)+" of this wallet in this scenario. The full balance is the exposure ceiling. Related incidents show control examples only."),
        action("Related incident "+r.case,incident(go,r.case)),action("Control evidence",nav(go,"cloud",r.case)));
      card.appendChild(block);
    }
    pair.appendChild(card);
  }
  main.append(pair);
  const sim=panel(a.symbol+" · Before and after controls","Select a proposed control to compare the two wallet legs. No transaction or policy changes.");
  sim.append(simulator(a));main.appendChild(sim);
}
function simulator(asset=null,initial=0){
  let mask=initial;
  const node=el("div","cr-sim"),buttons=row(),result=el("div"),options=[];
  const stress=choice("Breach frequency scenario",[["1","Base frequency"],["0.5","Half frequency"],["2","Double frequency"]],"1");
  const list=el("div","cr-controls");
  routes.forEach((r,i)=>{
    const b=action(sideName(r.side)+" · "+r.control,()=>{mask^=1<<i;draw();});
    options.push(b);list.appendChild(b);
  });
  result.setAttribute("aria-live","polite");
  function draw(){
    options.forEach((o,i)=>o.setAttribute("aria-pressed",String(!!(mask&(1<<i)))));
    const m=Number(stress.value),from=scenario(0,m),to=scenario(mask,m);
    const x=asset?from.assets[asset.rank-1]:from,y=asset?to.assets[asset.rank-1]:to;
    const items=asset?[["Hot expected loss",cash(x.hotRisk),cash(y.hotRisk)],["Cold expected loss",cash(x.coldRisk),cash(y.coldRisk)]]
      :[["Custody breach",pct(x.breach),pct(y.breach)]];
    items.push(["Custody loss chance",pct(x.prob),pct(y.prob)],["Expected loss",cash(x.mean),cash(y.mean)]);
    clear(result);
    result.append(dataTable(["Six months","Before","With selected controls"],items),
      el("p","cr-cost",cash(x.mean-y.mean)+" reduction in modeled expected loss"),
      note("Frequency applies to both columns. Each toggle assumes a 25% reduction in that route’s breach chance and halves the chance of loss given breach. Actual control effectiveness is unknown."));
  }
  stress.addEventListener("change",draw);
  buttons.append(stress,action("Select all four",()=>{mask=15;draw();}),action("Reset",()=>{mask=0;stress.value="1";draw();}));
  node.append(buttons,list,result);draw();return node;
}
const feedNames={iam:"AWS CloudTrail",change:"Change ticket",artifact:"Artifact provenance",runtime:"Runtime inventory",intent:"Wallet intent",flow:"VPC flow and DNS",transfer:"Transfer audit",edge:"Cloudflare",origin:"Origin log",mesh:"Mesh policy",backup:"Backup inventory",restore:"Restore audit",custody:"Custody evidence"};
export function sources(key){
  const entries=snapshot.sources[key];
  const box=panel("Evidence checks · Route "+key,"Separate source rehearsal at tick 100. Check the same case, tenant, account, region, service, request and policy. Evidence expires after 30 ticks.");
  box.append(dataTable(["Component","Input","Status"],entries.map(([component,feed,issues])=>
    [component,feedNames[feed],issues.length?issues.join(" · ").replaceAll("_"," "):"Consistent"])));
  return box;
}
export function risk(main,go,filter){
  main.append(pageHead("VietCEX · Six months","Custody risk scenarios","A breach means unauthorized access or a change in a custody workflow. A loss also requires an unauthorized transfer to settle. These estimates cover wallet custody only."));
  const buttons=row();
  for(const [key,label] of [["","Loss model"],["fixes","Before and after"],["severity","Severe loss"],["coverage","Control score"]]){
    const b=action(label,nav(go,"risk",key),filter===key);
    b.setAttribute("aria-pressed",String(key===filter));buttons.appendChild(b);
  }
  buttons.append(action("View all assets",nav(go,"custody")));main.append(buttons);
  if(filter==="coverage"){
    const box=panel("Control score · "+score+"/100",consistent+" of "+checks.length+" expected source checks were consistent across seven route exercises. Shared sources count once per route. This measures evidence readiness only.");
    box.append(dataTable(["Scenario","Received","Consistent","Review"],Object.entries(snapshot.sources).sort().map(([k,v])=>
      [action("SOC-VN-"+k,incident(go,k)),v.filter(c=>!c[2].includes("missing")).length+" / "+v.length,v.filter(c=>!c[2].length).length+" / "+v.length,action("View source gaps",nav(go,"cloud",k))])),
      note("Received includes stale, conflicting and repeated evidence. An out-of-scope record cannot fill a missing source. A full set of sources can still reveal a policy violation."));
    main.appendChild(box);return;
  }
  if(filter==="fixes"){
    const box=panel("Compare four proposed controls","Change one assumption at a time. Selections apply only to this comparison.");
    box.append(simulator(null,15),assumptions());main.appendChild(box);return;
  }
  if(filter==="severity"){
    const box=panel("Severe loss · "+cash(base.severe.impact),"Largest of 32 single-event scenarios. This is a stress amount, not a maximum possible loss or a statistical percentile.");
    box.append(dataTable(["Group","Route","Chance","Group loss","Largest holding"],base.events.map(e=>{
      const top=pools.find(g=>g.book===e.book).group[0];
      return [books[e.book][0],e.name,pct(e.probability),cash(e.impact),action(top.symbol+" →",nav(go,"custody",top.symbol))];
    })),assumptions());main.appendChild(box);return;
  }
  const box=panel("What drives the estimate?",pct(base.breach)+" custody breach chance · "+pct(base.prob)+" loss chance · "+cash(base.mean)+" expected loss");
  box.append(dataTable(["Route","Breach","Loss if breached","Loss chance","Wallet fraction lost","Expected loss"],base.paths.map(p=>[
    action(p.name,incident(go,p.case)),pct(p.breach),pct(p.loss),pct(p.p),pct(p.share),cash(sum(base.events,e=>e.name===p.name?e.impact*e.probability:0))])),
    note("Each row is a mutually exclusive six-month scenario. Select a route to inspect a related incident. Independent validation of these assumptions is pending."),assumptions());
  main.appendChild(box);
  const map=panel("Dependencies and control evidence","Select a review to trace the source records. A route describes a possible failure, with no assertion of actual loss.");
  for(const p of routes){
    map.append(h3(sideName(p.side)+" · "+p.name),flow(p.steps),action("Review "+p.name.toLowerCase(),nav(go,"cloud",p.case)),action("Compliance evidence",nav(go,"compliance",p.case)));
  }
  main.appendChild(map);
}
export function performance(){
  const s=snapshot.stats;
  const box=panel("AI defense · Local recovery test",s.requests.toLocaleString("en-US")+" requests · "+s.runs+" worker faults · "+s.missed+" receipts late or missing against a 100 ms local budget. Slowest receipt "+s.slowest+" ms.");
  box.append(note("A separate process observed the decision journal. The fast path used deterministic checks. Model inference, network delivery, exchange action and customer delays were outside the test."),
    dataTable(["Fault","Detection ms","Promotion ms"],s.detection.map(([k,d,p])=>[({before:"Exit before commit",after:"Exit after commit",stale:"Stall"})[k],d,p])),
    h3("Would a legitimate withdrawal wait?"),
    el("p",null,s.clean+" of "+s.pairs+" clean controls avoided extra review. Removing one required source triggered review in "+s.flagged+" of "+s.pairs+" cases."),
    note("These are constructed pairs. Actual false holds, queue delay and timely intervention remain unmeasured."));
  return box;
}
export function historyPanel(){
  const box=panel("Exception walkthrough · SOC-VN-01","Separate exercise with a temporary dual-review requirement during a change window. The exception expires at tick 106. A later challenge reopens the signed review.");
  const people={awareness:"Operator",confirmation:"Reviewer",exception:"Compliance",expired:"Clock",remediate:"Operator",retest:"Reviewer",signoff:"Compliance",challenge:"Reviewer"};
  box.append(dataTable(["Tick","Event","Responsible role","Status"],snapshot.history.map(([t,e,s])=>[t,e,people[e],s.replaceAll("_"," ")])),
    note("Exercise ticks have no regulatory meaning. The original assessment and any real filing remain separate."));
  return box;
}
