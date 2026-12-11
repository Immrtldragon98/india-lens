import test from "node:test";
import assert from "node:assert/strict";
import {readJsonLimited,safeError,fetchWithTimeout,rateLimit} from "../lib/server/security.ts";
import {technicalAnalysis} from "../lib/market-lens/technical.ts";

function candles(count,price=100){return Array.from({length:count},(_,i)=>({time:i,open:price,high:price,low:price,close:price,volume:1000}))}

test("flat price history has neutral RSI and zero volatility",()=>{
  const result=technicalAnalysis(candles(220));
  assert.equal(result.rsi14,50);
  assert.equal(result.trend,"sideways");
  assert.equal(result.annualizedVolPct,0);
  assert.equal(result.atr14,0);
});

test("insufficient price history does not produce technical analysis",()=>{
  assert.equal(technicalAnalysis(candles(19)),null);
});

test("JSON body limits count UTF-8 bytes without relying on Content-Length",async()=>{
  const body=JSON.stringify({text:"é".repeat(10)});
  await assert.rejects(readJsonLimited(new Request("https://test.local",{method:"POST",body}),25),/REQUEST_TOO_LARGE/);
  assert.deepEqual(await readJsonLimited(new Request("https://test.local",{method:"POST",body}),100),{text:"é".repeat(10)});
});

test("oversized streams are cancelled before the rest is consumed",async()=>{
  let cancelled=false;
  const body=new ReadableStream({start(controller){controller.enqueue(new Uint8Array(20))},cancel(){cancelled=true}});
  await assert.rejects(readJsonLimited(new Request("https://test.local",{method:"POST",body,duplex:"half"}),10),/REQUEST_TOO_LARGE/);
  assert.equal(cancelled,true);
});

test("malformed JSON maps to a client error and internal details remain private",async()=>{
  let caught;
  try{await readJsonLimited(new Request("https://test.local",{method:"POST",body:"{"}))}catch(error){caught=error}
  assert.deepEqual(safeError(caught,"Research failed"),{message:"Invalid JSON request.",status:400});
  assert.deepEqual(safeError(new Error("secret configuration"),"Research failed"),{message:"Research failed",status:500});
  assert.deepEqual(safeError(new SyntaxError("upstream JSON failed"),"Research failed"),{message:"Research failed",status:500});
});

test("upstream fetch is aborted when its deadline expires",async()=>{
  const original=globalThis.fetch;
  globalThis.fetch=(_input,init)=>new Promise((resolve,reject)=>{
    const fallback=setTimeout(()=>resolve(new Response("{}")),500);
    init.signal.addEventListener("abort",()=>{clearTimeout(fallback);reject(init.signal.reason)},{once:true});
  });
  try{await assert.rejects(fetchWithTimeout("https://test.local",{},25),{name:"TimeoutError"})}
  finally{globalThis.fetch=original}
});

test("upstream deadline covers a stalled response body after headers",async()=>{
  const original=globalThis.fetch;
  globalThis.fetch=async(_input,init)=>new Response(new ReadableStream({
    start(controller){
      const fallback=setTimeout(()=>{controller.enqueue(new TextEncoder().encode("{}"));controller.close()},500);
      init.signal.addEventListener("abort",()=>{clearTimeout(fallback);controller.error(init.signal.reason)},{once:true});
    }
  }));
  try{
    const response=await fetchWithTimeout("https://test.local",{},25);
    await assert.rejects(response.json(),{name:"TimeoutError"});
  }finally{globalThis.fetch=original}
});

test("upstream fetch preserves caller cancellation",async()=>{
  const original=globalThis.fetch;
  globalThis.fetch=async(_input,init)=>{
    init.signal.throwIfAborted();
    return new Response("{}");
  };
  const controller=new AbortController();
  controller.abort();
  try{await assert.rejects(fetchWithTimeout("https://test.local",{signal:controller.signal}),{name:"AbortError"})}
  finally{globalThis.fetch=original}
});

test("upstream deadline preserves successful JSON responses",async()=>{
  const original=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify({ok:true}),{headers:{"content-type":"application/json"},status:201});
  try{
    const response=await fetchWithTimeout("https://test.local",{},500);
    assert.equal(response.status,201);
    assert.deepEqual(await response.json(),{ok:true});
  }finally{globalThis.fetch=original}
});

test("rate-limit cleanup preserves another scope's longer active window",()=>{
  const originalNow=Date.now;
  let now=1_000_000;
  const scope=`expiry-${originalNow()}`;
  Date.now=()=>now;
  const request=(ip)=>new Request("https://test.local",{headers:{"x-real-ip":ip}});
  const longClient=request("198.51.100.1");
  const trigger=request("198.51.100.2");
  try{
    assert.equal(rateLimit(longClient,scope+"-long",1,600_000).ok,true);
    for(let i=0;i<5001;i++)rateLimit(request(`2001:db8::${i.toString(16)}`),scope+"-short",2,1000);
    now+=2000;
    rateLimit(trigger,scope+"-short",2,1000);
    rateLimit(trigger,scope+"-short",2,1000);
    assert.equal(rateLimit(longClient,scope+"-long",1,600_000).ok,false,"cleanup must not reset an unexpired quota in another scope");
    now=1_600_000;
    assert.equal(rateLimit(longClient,scope+"-long",1,600_000).ok,true,"quota resets at its own deadline");
  }finally{Date.now=originalNow}
});
