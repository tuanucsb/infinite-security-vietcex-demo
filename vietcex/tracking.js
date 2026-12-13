import {el,btn,clear,svg} from "./util.js";
import {scenario,routes} from "./custody.js";
import {desk} from "./desk-data.js";

const key="infisec.vietcex.review.v1";
const baseline=scenario();
const cash=n=>"$"+Math.round(n).toLocaleString("en-US");
const pct=n=>(n*100).toFixed(2)+"%";
const button=(name,click)=>btn(name,"vx-btn",click);
let memory=[], ephemeral=false;
function read(){
 try {
   const saved=JSON.parse(localStorage.getItem(key)||"[]");
   if(!Array.isArray(saved))throw Error();
   return saved.filter(r=>r&&r.version===desk.model&&Number.isInteger(r.mask)&&r.mask>=0&&r.mask<16&&
     typeof r.at==="string"&&Number.isFinite(Date.parse(r.at))).slice(-365);
 }catch{ephemeral=true;return memory}
}
export function series(rows,days,now){
 return rows.filter(r=>r.version===desk.model&&Date.parse(r.at)<=now&&Date.parse(r.at)>=now-days*86400000)
    .sort((a,b)=>Date.parse(a.at)-Date.parse(b.at))
    .map(r=>({at:r.at,mask:r.mask,value:scenario(r.mask).mean}));
}
function plot(rows){
 const g=svg("svg",{viewBox:"0 0 640 105",role:"img","aria-label":"Expected loss in saved plans, by date"});
 const start=Date.parse(rows[0].at),span=Math.max(1,Date.parse(rows.at(-1).at)-start);
 const points=rows.map(r=>[10+620*(Date.parse(r.at)-start)/span,95-85*r.value/baseline.mean]);
 g.append(svg("polyline",{points:points.map(v=>v.join(",")).join(" "),fill:"none",stroke:"var(--accent)","stroke-width":3}));
 points.forEach(([cx,cy],i)=>{const dot=svg("circle",{cx,cy,r:4,fill:"var(--ex-green)"});
  dot.append(svg("title",{},rows[i].at+" · "+cash(rows[i].value)));g.append(dot)});
 return g;
}
export function report(main,m,go){
 let rows=read(),mask=rows.at(-1)?.mask||0,days=90;
 const summary=el("section","ex-box"),actions=el("section","ex-box"),history=el("section","ex-box");
 const notice=el("p","ex-note");notice.setAttribute("role","status");
 const heading=el("div","ex-between");
 const h=t=>el("h2","ex-title",t), copy=t=>el("p","ex-copy",t);
 const output=()=>{
  const s=scenario(mask);
  return {assessment:m.assessed_at,source:desk.model,synthetic:true,authority:false,actual_loss:null,verification:"unverified",history_type:"local scenario checkpoints",
   active_response:m.metrics.active_incidents,software_cases:m.software_tracker.cases.length,
   critical_findings:m.metrics.critical_findings,unassigned:m.metrics.unassigned_incidents,
   evidence_gaps:m.coverage_gaps.length,forecast_months:6,
   baseline:{expected_usd:Math.round(baseline.mean),probability:baseline.prob},
   plan:{expected_usd:Math.round(s.mean),probability:s.prob},
   proposed:routes.filter((_,i)=>mask&(1<<i)).map(r=>({control:r.control,check:r.stop,
     suggested_team:m.cases.find(c=>c.id==="SOC-VN-"+r.case)?.specialist})),
   history:series(rows,days,Date.now()),history_days:days};
 };
 const download=()=>{const a=el("a");a.download="VietCEX-board-review.json";
  a.href=URL.createObjectURL(new Blob([JSON.stringify(output(),null,2)],{type:"application/json"}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
 heading.append(el("h1","ex-h1","Board report"),button("Print report",()=>window.print()),button("Download JSON",download));
 main.append(heading,summary,actions,history);
 function update(){
  const result=output();
  clear(summary).append(el("span","ex-label","Recorded "+m.assessed_at.slice(0,10)+" · Six-month custody scenarios"),
   h(cash(result.baseline.expected_usd)+" baseline → "+cash(result.plan.expected_usd)+" proposed"),
   copy("Modeled loss probability changes from "+pct(baseline.prob)+" to "+pct(result.plan.probability)+". Actual loss is unknown. A proposal does not confirm deployment or financial savings."),
   copy("Largest modeled single loss · "+cash(baseline.severe.impact)+". The four controls are scenario assumptions. Deployment and effectiveness need independent evidence."),
   copy(result.active_response+" response cases, "+result.software_cases+" software investigations and "+result.critical_findings+" critical findings. "+result.unassigned+" unassigned response cases and "+result.evidence_gaps+" evidence gaps need follow-up."),
   button("Inspect model assumptions",()=>go({view:"risk"})));
  drawHistory();
 }
 actions.append(h("Proposed improvements"),copy("Select controls to model their effect. No change is applied to the exchange."));
 const boxes=routes.map((r,i)=>{
  const row=el("label","ex-check"),check=el("input");check.type="checkbox";check.checked=!!(mask&(1<<i));
  const body=el("div");body.append(el("strong",null,r.control),el("div","ex-note","SOC-VN-"+r.case+" · "+m.cases.find(c=>c.id==="SOC-VN-"+r.case)?.specialist+" · "+r.stop));
  check.onchange=()=>{mask=check.checked?mask|(1<<i):mask&~(1<<i);notice.textContent="Proposed plan changed. Save a checkpoint to keep this comparison.";update()};
  row.append(check,body);actions.append(row);return check;
 });
 const audit=el("details","ex-more");
 audit.append(el("summary",null,"Evidence required before marking a change effective"));
 for(const r of routes){
  const item=el("div","ex-check");
  const c=m.cases.find(x=>x.id==="SOC-VN-"+r.case);
  const body=el("div");
  body.append(el("strong",null,r.name+" · "+c.owner),copy(c.restore),
   button("Review "+c.id,()=>go({view:"incident",incident:c.id,step:"prove",evidence:[]})));
  item.append(body);audit.append(item);
 }
 actions.append(audit);
 const buttons=el("div","ex-line");
 buttons.append(button("Save plan checkpoint",()=>{
   rows=[...rows,{version:desk.model,at:new Date().toISOString(),mask}].slice(-365);
   memory=rows;
   try{localStorage.setItem(key,JSON.stringify(rows));ephemeral=false}catch{ephemeral=true}
   notice.textContent=ephemeral?"Storage unavailable. This checkpoint lasts only until reload.":"Saved in this browser. No data was sent.";drawHistory();
 }),button("Reset comparison",()=>{mask=0;boxes.forEach(x=>x.checked=false);notice.textContent="Baseline restored. Saved checkpoints are unchanged.";update()}));
 actions.append(buttons,notice);
 function drawHistory(){
  const samples=series(rows,days,Date.now());
  const tools=el("div","ex-line");
  for(const d of [30,90,180]){
   const b=button(d+" days",()=>{days=d;drawHistory()});b.setAttribute("aria-pressed",String(d===days));tools.append(b);
  }
  clear(history).append(h("Plan history"),tools,copy("Local comparisons only. The exchange supplied one dated assessment, so an observed risk trend is unavailable."));
  if(new Set(samples.map(r=>r.at.slice(0,10))).size>1)history.append(plot(samples));
  else history.append(el("p","ex-note","Save plans on two different UTC dates to chart changes. No missing dates are filled in."));
  const list=el("div","ex-history");
  for(const r of samples.slice().reverse()){
   const row=el("div","ex-between");
   row.append(el("span",null,r.at.slice(0,19).replace("T"," ")+" UTC · "+cash(r.value)),
    button("Restore comparison",()=>{mask=r.mask;boxes.forEach((x,i)=>x.checked=!!(mask&(1<<i)));notice.textContent="Restored a local comparison. No operational changes.";update()}));
   list.append(row);
  }
  history.append(list);
 }
 update();
}
