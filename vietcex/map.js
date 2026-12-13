import {el,svg} from "./util.js";
const n=(tag,cls)=>el(tag,cls),small=t=>el("span","ex-note",t);
const sum=(a,f)=>a.reduce((s,v)=>s+f(v),0);
const cash=v=>"$"+Math.round(v).toLocaleString("en-US");
export function assetMap(items,choose){
 const map=n("div","ex-map");
 if(!items.length)return map;
 const chart=svg("svg",{viewBox:"0 0 960 400",role:"group","aria-label":"Asset size by holding and color by expected loss"});
 function draw(a,x,y,w,h){
  if(a.length===1){
   const r=a[0],desc=r.symbol+" · "+cash(r.hot+r.cold)+" · "+cash(r.mean)+" expected loss";
   const g=svg("g",{role:"button",tabindex:0,"aria-label":desc});
   const caption=svg("title");caption.textContent=desc;
   g.append(caption,svg("rect",{x,y,width:w,height:h,fill:r.mean>=10000?"#99452d":r.mean>=1000?"#235994":"#126859",stroke:"var(--surface)","stroke-width":2}));
   if(w>r.symbol.length*11+12&&h>24)g.append(svg("text",{x:x+w/2,y:y+h/2+5,"text-anchor":"middle",fill:"white","font-size":17,"font-weight":700},r.symbol));
   g.addEventListener("click",()=>choose(r));g.addEventListener("keydown",e=>{if(["Enter"," "].includes(e.key)){e.preventDefault();choose(r)}});
   chart.append(g);return;
  }
  const total=sum(a,r=>r.hot+r.cold);let i=0,v=0;
  while(i<a.length-1&&v<total/2){v+=a[i].hot+a[i].cold;i++}
  const f=v/total;
  if(w>=h){draw(a.slice(0,i),x,y,w*f,h);draw(a.slice(i),x+w*f,y,w*(1-f),h)}
  else{draw(a.slice(0,i),x,y,w,h*f);draw(a.slice(i),x,y+h*f,w,h*(1-f))}
 }
 draw(items,0,0,960,400);
 map.append(small("Area shows holdings. Six-month expected loss is orange from $10,000, blue from $1,000 and green below $1,000. Use the table for smaller tiles."),chart);
 return map;
}
