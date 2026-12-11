"use client";
import {useEffect,useMemo,useRef,useState} from "react";

type Pt={t:number;v:number};
type Series={code:string;name:string;unit:string;category:string;latest:number|null;dayPct:number|null;weekPct:number|null;monthPct:number|null;z60:number|null;mean30:number|null;median30:number|null;vol30:number|null;history:Pt[];source:string};
type Dash={generatedAt:string;series:Series[];rbi:any;news:any[];correlations:any[];releaseBoard:any[]};

const isNumeric=(value:unknown)=>value!==null&&value!==undefined&&value!==""&&Number.isFinite(Number(value));
const pct=(n:number|null)=>n==null?"—":`${n>=0?"+":""}${n.toFixed(2)}%`;
const fmt=(n:number|null)=>n==null?"—":n.toLocaleString("en-IN",{maximumFractionDigits:2});
const mean=(xs:number[])=>xs.length?xs.reduce((a,b)=>a+b,0)/xs.length:null;
const sd=(xs:number[])=>{if(xs.length<2)return null;const m=mean(xs)!;return Math.sqrt(xs.reduce((s,x)=>s+(x-m)**2,0)/(xs.length-1))};

function pearsonPairs(rows:{x:number;y:number}[]){
  if(rows.length<3)return null;const ax=rows.map(r=>r.x),ay=rows.map(r=>r.y),mx=mean(ax)!,my=mean(ay)!;
  const num=rows.reduce((s,r)=>s+(r.x-mx)*(r.y-my),0),dx=Math.sqrt(ax.reduce((s,v)=>s+(v-mx)**2,0)),dy=Math.sqrt(ay.reduce((s,v)=>s+(v-my)**2,0));
  return dx&&dy?num/(dx*dy):null;
}
function regression(rows:{x:number;y:number}[]){
  if(rows.length<3)return null;const xs=rows.map(r=>r.x),ys=rows.map(r=>r.y),mx=mean(xs)!,my=mean(ys)!;
  const den=xs.reduce((s,v)=>s+(v-mx)**2,0);if(!den)return null;
  const slope=rows.reduce((s,r)=>s+(r.x-mx)*(r.y-my),0)/den,intercept=my-slope*mx;
  const pred=rows.map(r=>intercept+slope*r.x),ssRes=rows.reduce((s,r,i)=>s+(r.y-pred[i])**2,0),ssTot=ys.reduce((s,v)=>s+(v-my)**2,0);
  return {slope,intercept,r2:ssTot?1-ssRes/ssTot:0};
}
function returns(s?:Series){if(!s)return[];const out:{t:number;v:number}[]=[];for(let i=1;i<s.history.length;i++){const a=s.history[i-1],b=s.history[i];if(a.v!==0)out.push({t:b.t,v:(b.v/a.v-1)*100})}return out}
function rollingCorrelation(a?:Series,b?:Series,window=30){
  if(!a||!b)return[] as {t:number;v:number}[];const ar=returns(a),br=returns(b),bm=new Map(br.map(p=>[p.t,p.v]));
  const rows=ar.map(p=>({t:p.t,x:p.v,y:bm.get(p.t)})).filter((p:any)=>Number.isFinite(p.y)) as {t:number;x:number;y:number}[];
  const out:{t:number;v:number}[]=[];for(let i=window-1;i<rows.length;i++){const r=pearsonPairs(rows.slice(i-window+1,i+1));if(r!=null)out.push({t:rows[i].t,v:r})}return out;
}
function pathFor(points:{x:number;y:number}[],w=520,h=190,pad=24){
  if(!points.length)return"";const xs=points.map(p=>p.x),ys=points.map(p=>p.y),xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
  const sx=(x:number)=>pad+(x-xmin)/(xmax-xmin||1)*(w-pad*2),sy=(y:number)=>h-pad-(y-ymin)/(ymax-ymin||1)*(h-pad*2);
  return points.map((p,i)=>`${i?"L":"M"} ${sx(p.x)} ${sy(p.y)}`).join(" ");
}

function Scatter({rows}:{rows:{x:number;y:number}[]}){
  if(rows.length<3)return <div className="chartEmpty">Not enough matched data.</div>;
  const w=520,h=220,pad=28,xs=rows.map(r=>r.x),ys=rows.map(r=>r.y),xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
  const sx=(x:number)=>pad+(x-xmin)/(xmax-xmin||1)*(w-pad*2),sy=(y:number)=>h-pad-(y-ymin)/(ymax-ymin||1)*(h-pad*2);
  const reg=regression(rows);const line=reg?[{x:xmin,y:reg.intercept+reg.slope*xmin},{x:xmax,y:reg.intercept+reg.slope*xmax}]:[];
  return <svg className="mathChart" viewBox={`0 0 ${w} ${h}`} role="img" aria-label="Scatter plot">
    <line x1={pad} y1={h-pad} x2={w-pad} y2={h-pad}/><line x1={pad} y1={pad} x2={pad} y2={h-pad}/>
    {rows.slice(-140).map((r,i)=><circle key={i} cx={sx(r.x)} cy={sy(r.y)} r="3"/>)}
    {line.length===2&&<line className="regLine" x1={sx(line[0].x)} y1={sy(line[0].y)} x2={sx(line[1].x)} y2={sy(line[1].y)}/>}
  </svg>
}
function RollingChart({points}:{points:{t:number;v:number}[]}){
  if(points.length<3)return <div className="chartEmpty">Not enough history.</div>;
  const vals=points.map((p,i)=>({x:i,y:p.v}));return <svg className="mathChart rolling" viewBox="0 0 520 190"><line x1="24" y1="95" x2="496" y2="95"/><path d={pathFor(vals,520,190,24)}/></svg>
}
function Histogram({series}:{series?:Series}){
  const vals=returns(series).map(x=>x.v);if(vals.length<10)return <div className="chartEmpty">Not enough observations.</div>;
  const m=mean(vals)!,s=sd(vals)??0,bins=12,min=Math.min(...vals),max=Math.max(...vals),width=(max-min)/bins||1,counts=Array(bins).fill(0);
  vals.forEach(v=>counts[Math.min(bins-1,Math.floor((v-min)/width))]++);const top=Math.max(...counts);
  return <div><div className="histogram">{counts.map((n,i)=><i key={i} style={{height:`${12+70*n/(top||1)}px`}} title={`${n} observations`}/>)}</div><p className="mathHint">Average daily move {m.toFixed(2)}% · standard deviation {s.toFixed(2)}%</p></div>
}

export default function EconomyDashboard(){
  const [data,setData]=useState<Dash|null>(null);
  const [x,setX]=useState("usdinr");
  const [y,setY]=useState("nifty50");
  const [error,setError]=useState("");
  const [briefing,setBriefing]=useState("");
  const [briefingSource,setBriefingSource]=useState("");
  const [briefingLoading,setBriefingLoading]=useState(false);
  const [raceWindow,setRaceWindow]=useState(90);
  const [replay,setReplay]=useState("crude");
  const [hypX,setHypX]=useState("brent");
  const [hypY,setHypY]=useState("usdinr");
  const [hypSign,setHypSign]=useState<"same"|"opposite">("same");
  const [hypResult,setHypResult]=useState<any>(null);
  const [journal,setJournal]=useState<any[]>([]);
  const [score,setScore]=useState({tested:0,supported:0,challenged:0});
  const [wolfram,setWolfram]=useState<any>(null);
  const [wolframLoading,setWolframLoading]=useState(false);
  const [wolframError,setWolframError]=useState("");
  const [mathAgent,setMathAgent]=useState<any>(null);
  const [mathAgentLoading,setMathAgentLoading]=useState(false);
  const [transmission,setTransmission]=useState("crude");
  const [selectedExposure,setSelectedExposure]=useState<any>(null);
  const [briefingError,setBriefingError]=useState("");
  const [loading,setLoading]=useState(false);
  const loadingRef=useRef(false);
  const briefingRef=useRef(false);
  const pairVersion=useRef(0);

  async function load(){
    if(loadingRef.current)return;
    loadingRef.current=true;setLoading(true);setError("");
    try{const r=await fetch("/api/economy",{cache:"no-store"});const j=await r.json();if(!r.ok)throw new Error(j.error||"Economy feed unavailable");setData(j)}
    catch(e:any){setError(e?.message||"Economy feed unavailable")}
    finally{loadingRef.current=false;setLoading(false)}
  }
  function updateLearning(domains:string[],amount=5){
    try{
      const raw=localStorage.getItem("indiaLensLearningProfile");
      const base=raw?JSON.parse(raw):{level:"simple",auto:true,interactions:0,domains:{macro:10,markets:10,companies:10,fundamentals:5,technical:0,statistics:0,bonds:0,currency:5}};
      const next={...base,interactions:(base.interactions||0)+1,domains:{...base.domains}};
      for(const d of domains)next.domains[d]=Math.min(100,(next.domains[d]||0)+amount);
      const vals=Object.values(next.domains) as number[];const avg=vals.reduce((a,b)=>a+b,0)/vals.length;
      if(next.auto)next.level=next.interactions>=20&&avg>=45?"deep":next.interactions>=6&&avg>=20?"learner":"simple";
      localStorage.setItem("indiaLensLearningProfile",JSON.stringify(next));
      document.documentElement.dataset.learning=next.level;
      window.dispatchEvent(new CustomEvent("india-lens-learning-change",{detail:next}));
    }catch{}
  }

  async function loadBriefing(){
    if(briefingRef.current)return;
    briefingRef.current=true;setBriefingLoading(true);setBriefingError("");
    try{
      const level=document.documentElement.dataset.learning||"simple";
      const r=await fetch("/api/economy/briefing?level="+encodeURIComponent(level),{cache:"no-store"});
      const j=await r.json();if(!r.ok)throw new Error(j.error||"Briefing unavailable");setBriefing(j.briefing||"");setBriefingSource(j.source||"");
    }catch(e:any){setBriefingError(e?.message||"Briefing unavailable. Try again.")}
    finally{briefingRef.current=false;setBriefingLoading(false)}
  }
  useEffect(()=>{
    load();loadBriefing();
    try{
      const saved=JSON.parse(localStorage.getItem("indiaLensHypothesisJournal")||"[]");
      if(Array.isArray(saved)){setJournal(saved);const supported=saved.filter((x:any)=>x.matched).length;setScore({tested:saved.length,supported,challenged:saved.length-supported})}
    }catch{}
    const id=setInterval(()=>{load();loadBriefing()},900000);return()=>clearInterval(id)
  },[]);

  useEffect(()=>{pairVersion.current++;setWolfram(null);setMathAgent(null);setWolframError("")},[x,y,data]);

  const xs=data?.series.find(s=>s.code===x),ys=data?.series.find(s=>s.code===y);
  
  const returnPairs=useMemo(()=>{
    const a=returns(xs),b=returns(ys),bm=new Map(b.map(p=>[p.t,p.v]));
    return a.map(p=>({x:p.v,y:bm.get(p.t)})).filter((p:any)=>Number.isFinite(p.y)) as {x:number;y:number}[];
  },[xs,ys]);
  const corr=useMemo(()=>pearsonPairs(returnPairs),[returnPairs]);
  const reg=useMemo(()=>regression(returnPairs),[returnPairs]);
  const rolling=useMemo(()=>rollingCorrelation(xs,ys,30),[xs,ys]);
  const corrText=corr==null?"Not enough matched observations":Math.abs(corr)>=.7?"Strong relationship":Math.abs(corr)>=.4?"Moderate relationship":Math.abs(corr)>=.2?"Weak relationship":"Very weak relationship";

  const raceSeries=useMemo(()=>data?.series.map(s=>{
    const h=s.history.slice(-raceWindow);const base=h[0]?.v;
    return {name:s.name,code:s.code,points:base?h.map(p=>({t:p.t,v:(p.v/base)*100})):[],end:base&&h.at(-1)?(h.at(-1)!.v/base)*100:null};
  }).filter((q:any)=>q.points.length>1)||[],[data,raceWindow]);

  const replayMap:any={
    crude:{title:"Crude oil shock",event:"Oil rises sharply",expect:["India imports much of its crude, so the import bill can rise.","A larger import bill can pressure the rupee.","Fuel and logistics costs can feed inflation.","Rate expectations and company margins can react."],check:["USD/INR","India VIX","NIFTY 50","Brent crude"]},
    rupee:{title:"Currency shock",event:"The rupee weakens",expect:["Imports become more expensive in rupee terms.","Some exporters may gain translation benefits.","Inflation risk can rise depending on commodity prices.","Foreign flows and RBI actions become more important."],check:["USD/INR","Brent crude","NIFTY 50","Gold"]},
    rates:{title:"Rate shock",event:"Interest rates rise",expect:["Loans and refinancing become more expensive.","Bond yields and discount rates can move higher.","Rate-sensitive demand can cool.","Banks, housing, autos and leveraged firms can react differently."],check:["NIFTY Bank","NIFTY 50","India VIX","USD/INR"]}
  };
  const replayCase=replayMap[replay];
  const exposureMap:any={
    crude:{title:"Crude oil exposure",sectors:[
      {name:"Aviation",bias:"Cost pressure",why:"Jet fuel is a major operating input; pass-through to fares and hedging matter.",companies:["InterGlobe Aviation"],watch:"ATF prices · fares · fuel CASK"},
      {name:"Paints & chemicals",bias:"Input pressure",why:"Crude-linked derivatives can affect raw-material costs and gross margins.",companies:["Asian Paints"],watch:"gross margin · raw material basket"},
      {name:"Upstream energy",bias:"Revenue sensitivity",why:"Higher realised crude can support upstream revenue, while taxes and policy can alter pass-through.",companies:["ONGC","Oil India"],watch:"realisation · production · levies"},
      {name:"Oil marketing",bias:"Mixed",why:"Refining margins, inventory effects and retail pricing can move in different directions.",companies:["IOC","BPCL","HPCL"],watch:"GRM · marketing margin · inventory"}
    ]},
    rupee:{title:"Rupee exposure",sectors:[
      {name:"IT services",bias:"Foreign revenue",why:"Large foreign-currency revenue can translate differently when INR moves; hedges and overseas costs matter.",companies:["TCS","Infosys","HCLTech"],watch:"constant-currency growth · hedge rate · margin"},
      {name:"Pharma exporters",bias:"Export sensitivity",why:"Foreign sales may benefit from translation, but imported inputs and geographic mix matter.",companies:["Sun Pharma","Dr Reddy's"],watch:"US revenue · API costs · FX gains/losses"},
      {name:"Import-heavy businesses",bias:"Cost pressure",why:"Dollar-priced inputs become more expensive in INR unless hedged or passed to customers.",companies:["Sector-specific"],watch:"import share · hedging · pricing power"}
    ]},
    rates:{title:"Interest-rate exposure",sectors:[
      {name:"Banks",bias:"Two-sided",why:"Asset yields, deposit costs, loan growth and credit quality can respond at different speeds.",companies:["HDFC Bank","ICICI Bank","SBI"],watch:"NIM · deposit cost · credit growth · GNPA"},
      {name:"Housing & real estate",bias:"Demand sensitivity",why:"Mortgage affordability and developer funding costs can change with rates.",companies:["DLF","Godrej Properties"],watch:"bookings · mortgage rates · net debt"},
      {name:"Autos",bias:"Financing sensitivity",why:"EMI affordability can influence financed vehicle demand, but income and product cycles also matter.",companies:["Maruti Suzuki","M&M"],watch:"retail volumes · financing penetration"},
      {name:"Leveraged firms",bias:"Interest cost",why:"Floating-rate or refinancing-heavy balance sheets can see earnings sensitivity.",companies:["Company-specific"],watch:"net debt/EBITDA · interest coverage · maturity schedule"}
    ]}
  };
  const exposureCase=exposureMap[transmission];

  function testHypothesis(){
    const a=data?.series.find(s=>s.code===hypX),b=data?.series.find(s=>s.code===hypY);
    const ar=returns(a),br=returns(b),bm=new Map(br.map(p=>[p.t,p.v]));
    const rows=ar.map(p=>({x:p.v,y:bm.get(p.t)})).filter((p:any)=>Number.isFinite(p.y)) as {x:number;y:number}[];
    const r=pearsonPairs(rows),fit=regression(rows);
    if(r==null){setHypResult({ok:false,text:"Not enough matched data to test this hypothesis."});return}
    const matched=hypSign==="same"?r>0:r<0;
    const item={
      id:Date.now(),createdAt:new Date().toISOString(),
      x:a?.name||hypX,y:b?.name||hypY,sign:hypSign,
      matched,r,fit,count:rows.length,
      text:matched?"Historical data supports the direction of your hypothesis.":"Historical data challenges the direction of your hypothesis."
    };
    setHypResult({ok:true,...item});
    updateLearning(["macro","statistics"],8);
    const next=[item,...journal].slice(0,30);
    setJournal(next);
    try{localStorage.setItem("indiaLensHypothesisJournal",JSON.stringify(next))}catch{}
    const supported=next.filter((z:any)=>z.matched).length;
    setScore({tested:next.length,supported,challenged:next.length-supported});
  }

  async function verifyWithWolfram(){
    if(wolframLoading)return;
    const version=pairVersion.current;
    setWolframLoading(true);setWolframError("");setWolfram(null);
    try{
      const payload={x:returnPairs.map(r=>r.x),y:returnPairs.map(r=>r.y)};
      const r=await fetch("/api/wolfram/stats",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
      const j=await r.json();
      if(!r.ok)throw new Error(j.error||"Wolfram verification failed");
      if(version!==pairVersion.current)return;
      setWolfram(j);updateLearning(["statistics"],6);
    }catch(e:any){if(version===pairVersion.current)setWolframError(e?.message||"Wolfram verification failed")}
    finally{setWolframLoading(false)}
  }

  async function runMathAgent(){
    if(mathAgentLoading)return;
    const version=pairVersion.current;
    setMathAgentLoading(true);setWolframError("");setMathAgent(null);
    try{
      const payload={x:returnPairs.map(r=>r.x),y:returnPairs.map(r=>r.y)};
      const r=await fetch("/api/wolfram/analyze",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(payload)});
      const j=await r.json();if(!r.ok)throw new Error(j.error||"Math Agent failed");
      if(version!==pairVersion.current)return;
      setMathAgent(j);updateLearning(["statistics","macro"],8);
    }catch(e:any){if(version===pairVersion.current)setWolframError(e?.message||"Math Agent failed")}
    finally{setMathAgentLoading(false)}
  }

  function clearJournal(){
    setJournal([]);setScore({tested:0,supported:0,challenged:0});
    try{localStorage.removeItem("indiaLensHypothesisJournal")}catch{}
  }

  return <main>
    <section className="economyHero">
      <p className="eyebrow">INDIA LENS / ECONOMY LAB</p><h1>Play with the Indian economy.</h1>
      <p>Markets move every day. GST, inflation, GDP and reserves update on their own release schedules. India Lens keeps the clocks separate, then connects them so you can see cause, reaction and evidence.</p>
      <div className="economyActions"><button onClick={load} disabled={loading}>{loading?"Refreshing…":"Refresh now"}</button><span>{data?.generatedAt?new Date(data.generatedAt).toLocaleString("en-IN"):"Loading…"}</span></div>
    </section>

    {error&&<div className="economyError">{error}</div>}

    <section className="economySection briefingLab">
      <div className="economyTitle"><p>00 / TODAY IN INDIA</p><h2>Your daily economy story.</h2><span>Market data + economy headlines are condensed into one beginner-friendly briefing.</span></div>
      <div className="briefingCard"><div className="briefingTop"><span>{briefingSource||"India Lens"}</span><button onClick={loadBriefing} disabled={briefingLoading}>{briefingLoading?"Refreshing…":"Refresh briefing"}</button></div><pre>{briefing||(briefingLoading?"Building today's story…":"No briefing available.")}</pre></div>
      {briefingError&&<p role="alert">{briefingError}</p>}
    </section>

    <section className="economySection">
      <div className="economyTitle"><p>01 / DAILY PULSE</p><h2>What changed in the market-facing economy?</h2><span>These variables update much faster than GDP or GST and often transmit shocks first.</span></div>
      <div className="pulseGrid">{data?.series.map(s=><article key={s.code}><small>{s.category}</small><h3>{s.name}</h3><strong>{fmt(s.latest)}</strong><p className={(s.dayPct??0)>=0?"pos":"neg"}>{pct(s.dayPct)} today</p><div><span>1W {pct(s.weekPct)}</span><span>1M {pct(s.monthPct)}</span></div><em>Z-score {fmt(s.z60)} · volatility {fmt(s.vol30)}</em></article>)}</div>
    </section>

    <section className="economySection light">
      <div className="economyTitle"><p>02 / RELEASE BOARD</p><h2>Not every economic number should refresh daily.</h2><span>Freshness follows the official release schedule.</span></div>
      <div className="releaseGrid"><article className="rbiCard"><small>RBI QUICK PULSE</small><h3>Policy & prices</h3><div><span>Repo rate</span><b>{data?.rbi?.repoRate??"—"}{data?.rbi?.repoRate!=null?"%":""}</b></div><div><span>CPI</span><b>{data?.rbi?.cpi??"—"}{data?.rbi?.cpi!=null?"%":""}</b></div><div><span>WPI</span><b>{data?.rbi?.wpi??"—"}{data?.rbi?.wpi!=null?"%":""}</b></div><p>Source: RBI DBIE. Blanks are shown when the source cannot be read safely.</p></article>{data?.releaseBoard.map((r:any)=><article key={r.name}><small>{r.cadence}</small><h3>{r.name}</h3><p>{r.why}</p><span>{r.source}</span></article>)}</div>
    </section>

    <section className="economySection raceLab">
      <div className="economyTitle"><p>03 / RACE TO 100</p><h2>Put different markets on the same starting line.</h2><span>Every series starts at 100 so you can compare relative movement directly.</span></div>
      <div className="raceControls">{[30,90,180,252].map(n=><button key={n} onClick={()=>setRaceWindow(n)} className={raceWindow===n?"on":""}>{n===252?"1Y":n+"D"}</button>)}</div>
      <div className="raceGrid">{[...raceSeries].sort((a:any,b:any)=>(b.end??0)-(a.end??0)).map((s:any,i:number)=><article key={s.code}><span>#{i+1}</span><h3>{s.name}</h3><strong>{s.end==null?"—":s.end.toFixed(1)}</strong><p>{s.end==null?"":(s.end>=100?"+":"")+((s.end-100).toFixed(1))+"% from start"}</p><div className="sparkline">{s.points.filter((_:any,j:number)=>j%Math.max(1,Math.floor(s.points.length/24))===0).map((p:any,j:number)=><i key={j} style={{height:Math.max(3,Math.min(42,18+(p.v-100)*1.5))}} title={p.v.toFixed(1)}/>)}</div></article>)}</div>
    </section>

    <section className="economySection transmissionLab">
      <div className="economyTitle"><p>04 / TRANSMISSION MAP</p><h2>Follow a shock through India.</h2><span>A causal-learning map: mechanism first, then observable evidence. Arrows are hypotheses to test, not claims that one variable alone causes the next.</span></div>
      <div className="transmissionTabs">{[
        ["crude","Crude oil"],["rupee","Rupee"],["rates","Interest rates"]
      ].map(([k,label])=><button key={k} className={transmission===k?"on":""} onClick={()=>{setTransmission(k);setSelectedExposure(null);updateLearning(["macro"],3)}}>{label}</button>)}</div>
      {transmission==="crude"&&<div className="transmissionFlow">
        <article><small>SHOCK</small><b>Brent crude ↑</b><span>Imported energy costs can rise</span></article><i>→</i>
        <article><small>EXTERNAL</small><b>Import bill ↑</b><span>More foreign currency may be needed</span></article><i>→</i>
        <article><small>CURRENCY</small><b>INR pressure</b><span>Check USD/INR rather than assume</span><em>LIVE: {pct(data?.series.find(s=>s.code==="usdinr")?.dayPct??null)}</em></article><i>→</i>
        <article><small>PRICES</small><b>Inflation risk</b><span>Fuel/logistics pass-through varies</span><em>CPI: {data?.rbi?.cpi??"—"}{data?.rbi?.cpi!=null?"%":""}</em></article><i>→</i>
        <article><small>CAPITAL</small><b>Rates / margins</b><span>Watch policy, yields and exposed sectors</span><em>Repo: {data?.rbi?.repoRate??"—"}{data?.rbi?.repoRate!=null?"%":""}</em></article>
      </div>}
      {transmission==="rupee"&&<div className="transmissionFlow">
        <article><small>SHOCK</small><b>INR weakens</b><span>Imported goods cost more in rupees</span><em>LIVE: {pct(data?.series.find(s=>s.code==="usdinr")?.dayPct??null)}</em></article><i>→</i>
        <article><small>COMPANIES</small><b>Importers / exporters</b><span>Exposure differs by revenue and input currency</span></article><i>→</i>
        <article><small>PRICES</small><b>Imported inflation</b><span>Commodity prices determine pass-through</span></article><i>→</i>
        <article><small>POLICY</small><b>RBI response</b><span>Rates, liquidity and FX operations matter</span></article><i>→</i>
        <article><small>MARKET</small><b>Valuation reaction</b><span>Check NIFTY, banks and volatility</span><em>VIX: {pct(data?.series.find(s=>s.code==="indiavix")?.dayPct??null)}</em></article>
      </div>}
      {transmission==="rates"&&<div className="transmissionFlow">
        <article><small>SHOCK</small><b>Rates ↑</b><span>Cost of money increases</span><em>Repo: {data?.rbi?.repoRate??"—"}{data?.rbi?.repoRate!=null?"%":""}</em></article><i>→</i>
        <article><small>CREDIT</small><b>Borrowing cost ↑</b><span>Loans and refinancing can become dearer</span></article><i>→</i>
        <article><small>DEMAND</small><b>Rate-sensitive demand</b><span>Housing, autos and capex may react</span></article><i>→</i>
        <article><small>VALUATION</small><b>Discount rate ↑</b><span>Future cash flows can be valued differently</span></article><i>→</i>
        <article><small>MARKET</small><b>Sector divergence</b><span>Test rather than assume one market-wide effect</span><em>Bank: {pct(data?.series.find(s=>s.code==="banknifty")?.dayPct??null)}</em></article>
      </div>}
      <div className="transmissionRule"><b>Research rule</b><span>Mechanism → measurable variable → historical test → counter-evidence → company exposure.</span></div>
      <div className="exposureHeader"><div><small>SECTOR → COMPANY</small><h3>{exposureCase.title}</h3></div><span>Select an exposure to see what should actually be measured.</span></div>
      <div className="exposureGrid">{exposureCase.sectors.map((s:any)=><button key={s.name} onClick={()=>{setSelectedExposure(s);updateLearning(["macro","companies","fundamentals"],4)}} className={selectedExposure?.name===s.name?"on":""}><small>{s.bias}</small><b>{s.name}</b><span>{s.companies.join(" · ")}</span></button>)}</div>
      {selectedExposure&&<div className="exposureDetail"><div><small>MECHANISM</small><h3>{selectedExposure.name}</h3><p>{selectedExposure.why}</p></div><div><small>COMPANY EXAMPLES — RESEARCH, NOT RECOMMENDATIONS</small><p>{selectedExposure.companies.join(" · ")}</p></div><div><small>WHAT WOULD PROVE IT?</small><p>{selectedExposure.watch}</p></div><a href={transmission==="crude"?"/sector/energy":transmission==="rates"?"/sector/financials":"/sector/technology"}>Understand the sector →</a></div>}
    </section>

    <section className="economySection statsLab">
      <div className="economyTitle"><p>05 / STATISTICS LAB</p><h2>Test relationships instead of guessing.</h2><span>Daily returns are used for correlation and regression so unrelated price levels do not fool the analysis.</span></div>
      <div className="statControls"><label>X variable<select value={x} onChange={e=>setX(e.target.value)}>{data?.series.map(s=><option key={s.code} value={s.code}>{s.name}</option>)}</select></label><label>Y variable<select value={y} onChange={e=>setY(e.target.value)}>{data?.series.map(s=><option key={s.code} value={s.code}>{s.name}</option>)}</select></label></div>
      <div className="statResult"><div><small>RETURN CORRELATION</small><strong>{corr==null?"—":corr.toFixed(3)}</strong><span>{corrText}</span></div><div><small>REGRESSION SLOPE</small><strong>{reg?reg.slope.toFixed(3):"—"}</strong><span>Estimated Y move for a 1-unit X move</span></div><div><small>R²</small><strong>{reg?reg.r2.toFixed(3):"—"}</strong><span>How much variation this simple line explains</span></div></div>
      <div className="wolframVerify">
        <div><small>EXTERNAL MATH CHECK</small><h3>Verify this relationship with Wolfram</h3><p>India Lens calculates locally first. Wolfram Cloud MCP independently recomputes correlation, regression and significance from the same matched daily returns.</p></div>
        <button onClick={verifyWithWolfram} disabled={wolframLoading||returnPairs.length<5}>{wolframLoading?"Checking…":"Verify with Wolfram →"}</button>
      </div>
      {wolframError&&<div className="wolframError">{wolframError}</div>}
      <div className="mathAgentBox">
        <div><small>MATH AGENT V2</small><h3>Ask Wolfram whether the relationship survives harder tests.</h3><p>Tests same-day significance, 1–10 trading-day lags and whether the relationship changed between the first and second halves of the sample.</p></div>
        <button onClick={runMathAgent} disabled={mathAgentLoading||returnPairs.length<20}>{mathAgentLoading?"Running tests…":"Run Math Agent →"}</button>
      </div>
      {mathAgent&&<div className="mathAgentResult">
        <article><small>SAMPLE</small><strong>{mathAgent.count}</strong><span>matched days</span></article>
        <article><small>P-VALUE</small><strong>{isNumeric(mathAgent.pValue)?Number(mathAgent.pValue).toPrecision(3):"—"}</strong><span>{mathAgent.interpretation?.significance}</span></article>
        <article><small>BEST TESTED LAG</small><strong>{mathAgent.bestLagDays??"—"}D</strong><span>r {isNumeric(mathAgent.bestLagCorrelation)?Number(mathAgent.bestLagCorrelation).toFixed(2):"—"}</span></article>
        <article><small>REGIME Δr</small><strong>{isNumeric(mathAgent.regimeChange)?Number(mathAgent.regimeChange).toFixed(2):"—"}</strong><span>early → recent</span></article>
        <div><b>{mathAgent.interpretation?.lagText}</b><p>{mathAgent.interpretation?.regime}</p><em>{mathAgent.interpretation?.caution}</em></div>
      </div>}
      {wolfram&&<div className="wolframResult">
        <div><small>WOLFRAM CORRELATION</small><strong>{isNumeric(wolfram.correlation)?Number(wolfram.correlation).toFixed(3):"—"}</strong></div>
        <div><small>WOLFRAM SLOPE</small><strong>{isNumeric(wolfram.slope)?Number(wolfram.slope).toFixed(3):"—"}</strong></div>
        <div><small>WOLFRAM R²</small><strong>{isNumeric(wolfram.r2)?Number(wolfram.r2).toFixed(3):"—"}</strong></div>
        <div><small>P-VALUE</small><strong>{isNumeric(wolfram.pValue)?Number(wolfram.pValue).toPrecision(3):"—"}</strong></div>
        <p>{isNumeric(wolfram.correlation)&&corr!=null&&Math.abs(Number(wolfram.correlation)-corr)<0.002?"✓ Wolfram independently matches the India Lens correlation.":"The external result differs from the local calculation; treat this as a signal to inspect the data alignment."} <span>{wolfram.count} matched observations · {wolfram.provider}</span></p>
      </div>}
      <div className="chartGrid">
        <article><div className="chartTitle"><b>Scatter plot</b><span>{xs?.name} return vs {ys?.name} return</span></div><Scatter rows={returnPairs}/></article>
        <article><div className="chartTitle"><b>Rolling 30-day correlation</b><span>Watch the relationship change across regimes</span></div><RollingChart points={rolling}/></article>
        <article><div className="chartTitle"><b>Return distribution</b><span>{xs?.name}: see normal days vs extremes</span></div><Histogram series={xs}/></article>
        <article><div className="chartTitle"><b>Level context</b><span>Mean / median / z-score</span></div><div className="levelContext"><strong>Z {fmt(xs?.z60??null)}</strong><p>30D mean {fmt(xs?.mean30??null)}</p><p>30D median {fmt(xs?.median30??null)}</p><p>30D volatility {fmt(xs?.vol30??null)}</p></div></article>
      </div>
      <div className="mathLessons"><article><b>Correlation</b><p>Shows whether returns tend to move together. It does not prove one causes the other.</p></article><article><b>Regression</b><p>Fits a simple line: if X changes, how much has Y tended to change in the same sample?</p></article><article><b>R²</b><p>Shows how much variation the line explains. Low R² means the relationship is noisy.</p></article><article><b>Rolling correlation</b><p>Shows regime change: a relationship can be strong this quarter and weak next quarter.</p></article></div>
    </section>

    <section className="economySection hypothesisLab">
      <div className="economyTitle"><p>06 / BUILD A HYPOTHESIS</p><h2>Predict first. Then make the data argue with you.</h2><span>This is the fun part: form a macro idea and test whether recent history supports its direction.</span></div>
      <div className="hypothesisBuilder">
        <select value={hypX} onChange={e=>setHypX(e.target.value)}>{data?.series.map(s=><option key={s.code} value={s.code}>{s.name}</option>)}</select>
        <select value={hypSign} onChange={e=>setHypSign(e.target.value as any)}><option value="same">moves in the same direction as</option><option value="opposite">moves opposite to</option></select>
        <select value={hypY} onChange={e=>setHypY(e.target.value)}>{data?.series.map(s=><option key={s.code} value={s.code}>{s.name}</option>)}</select>
        <button onClick={testHypothesis}>Test my idea →</button>
      </div>
      {hypResult&&<div className={"hypothesisResult "+(hypResult.matched?"supported":"challenged")}><small>{!hypResult.ok?"INSUFFICIENT DATA":hypResult.matched?"SUPPORTED DIRECTION":"CHALLENGED DIRECTION"}</small><h3>{hypResult.text}</h3>{hypResult.ok&&<p>Correlation {hypResult.r.toFixed(3)} · R² {hypResult.fit?.r2?.toFixed(3)??"—"} · {hypResult.count} matched trading days. This is evidence about historical co-movement, not proof of causation or a forecast.</p>}</div>}
      <div className="hypothesisExamples"><span>Try:</span><button onClick={()=>{setHypX("brent");setHypY("usdinr");setHypSign("same")}}>Oil ↑ ↔ USD/INR ↑</button><button onClick={()=>{setHypX("indiavix");setHypY("nifty50");setHypSign("opposite")}}>VIX ↑ ↔ NIFTY ↓</button><button onClick={()=>{setHypX("gold");setHypY("nifty50");setHypSign("opposite")}}>Gold ↑ ↔ NIFTY ↓</button></div>
      <div className="hypothesisScore">
        <div><small>HYPOTHESES TESTED</small><strong>{score.tested}</strong></div>
        <div><small>SUPPORTED</small><strong>{score.supported}</strong></div>
        <div><small>CHALLENGED</small><strong>{score.challenged}</strong></div>
        <div><small>LEARNING RULE</small><span>Being wrong is useful if you can explain why.</span></div>
      </div>
      {journal.length>0&&<div className="journalBox">
        <div className="journalHead"><div><small>YOUR HYPOTHESIS JOURNAL</small><h3>Ideas you tested on this device</h3></div><button onClick={clearJournal}>Clear journal</button></div>
        <div className="journalList">{journal.slice(0,8).map((j:any)=><article key={j.id}>
          <div><span className={j.matched?"journalGood":"journalBad"}>{j.matched?"supported":"challenged"}</span><time>{new Date(j.createdAt).toLocaleDateString("en-IN")}</time></div>
          <h4>{j.x} {j.sign==="same"?"moves with":"moves opposite to"} {j.y}</h4>
          <p>Correlation {j.r.toFixed(3)} · R² {j.fit?.r2?.toFixed(3)??"—"} · {j.count} observations</p>
        </article>)}</div>
      </div>}
    </section>

    <section className="economySection eventReplay">
      <div className="economyTitle"><p>07 / EVENT REPLAY</p><h2>Make a prediction before looking at the reaction.</h2><span>Train causal thinking, then check the real variables.</span></div>
      <div className="replayTabs">{Object.entries(replayMap).map(([k,v]:any)=><button key={k} className={replay===k?"on":""} onClick={()=>{setReplay(k);updateLearning(["macro"],3)}}>{v.title}</button>)}</div>
      <div className="replayCard"><div><small>EVENT</small><h3>{replayCase.event}</h3><p>Before opening the chain, write down what you think should happen.</p></div><div><small>EXPECTED TRANSMISSION</small>{replayCase.expect.map((z:string,i:number)=><p key={i}><b>{i+1}</b>{z}</p>)}</div><div><small>CHECK THESE VARIABLES</small>{replayCase.check.map((z:string)=><span key={z}>{z}</span>)}</div></div>
    </section>

    <section className="economySection newsRadar">
      <div className="economyTitle"><p>08 / DAILY ECONOMIC RADAR</p><h2>One economy feed, translated into impact.</h2><span>Headline-level updates are tagged by transmission channel and linked back to the original source.</span></div>
      <div className="newsGrid">{data?.news.map((n:any,i:number)=><article key={n.link+i}><div><span>{n.tag}</span><time>{n.pubDate?new Date(n.pubDate).toLocaleDateString("en-IN"):""}</time></div><h3>{n.title}</h3><p><b>Why it could matter:</b> {n.effect}</p><a href={n.link} target="_blank" rel="noreferrer">Read original →</a></article>)}</div>
    </section>
  </main>
}
