type Bucket={start:number;count:number;expiresAt:number};
const buckets=new Map<string,Bucket>();
let nextCleanupAt=0;

export function clientIp(req:Request){
  const h=req.headers;
  return (h.get("cf-connecting-ip")||h.get("x-real-ip")||h.get("x-forwarded-for")?.split(",")[0]||"unknown").trim();
}

export function rateLimit(req:Request,scope:string,limit:number,windowMs=600_000){
  const now=Date.now(),key=scope+":"+clientIp(req);
  if(buckets.size>5000&&now>=nextCleanupAt){
    nextCleanupAt=now+1000;
    for(const [k,v] of buckets)if(now>=v.expiresAt)buckets.delete(k);
  }
  const current=buckets.get(key);
  if(!current||now-current.start>=windowMs){
    buckets.set(key,{start:now,count:1,expiresAt:now+windowMs});
    return {ok:true,remaining:limit-1,retryAfter:0};
  }
  current.count++;
  const retryAfter=Math.max(1,Math.ceil((windowMs-(now-current.start))/1000));
  return {ok:current.count<=limit,remaining:Math.max(0,limit-current.count),retryAfter};
}

export function limitedResponse(retryAfter:number){
  return new Response(JSON.stringify({error:"Too many requests. Please try again shortly."}),{
    status:429,
    headers:{"content-type":"application/json","retry-after":String(retryAfter),"cache-control":"no-store"}
  });
}

export function validateSymbol(value:unknown){
  const symbol=String(value||"").trim().toUpperCase();
  if(!/^[A-Z0-9&._-]{1,24}$/.test(symbol))return null;
  return symbol;
}

export async function readJsonLimited(req:Request,maxBytes=100_000){
  const declared=Number(req.headers.get("content-length")||0);
  if(declared>maxBytes)throw new Error("REQUEST_TOO_LARGE");
  const reader=req.body?.getReader();
  if(!reader)return {};
  const chunks:Uint8Array[]=[];let total=0;
  try{
    while(true){
      const {done,value}=await reader.read();if(done)break;
      total+=value.byteLength;
      if(total>maxBytes){await reader.cancel();throw new Error("REQUEST_TOO_LARGE")}
      chunks.push(value);
    }
  }finally{reader.releaseLock()}
  const bytes=new Uint8Array(total);let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}
  const text=new TextDecoder().decode(bytes);
  try{return text?JSON.parse(text):{}}catch{throw new Error("INVALID_JSON")}
}

export async function fetchWithTimeout(input:RequestInfo|URL,init:RequestInit={},timeoutMs=12_000){
  const deadline=AbortSignal.timeout(timeoutMs);
  const signal=init.signal?AbortSignal.any([init.signal,deadline]):deadline;
  return fetch(input,{...init,signal});
}

export function safeError(e:unknown,fallback:string){
  if(e instanceof Error&&e.message==="REQUEST_TOO_LARGE")return {message:"Request is too large.",status:413};
  if(e instanceof Error&&e.message==="INVALID_JSON")return {message:"Invalid JSON request.",status:400};
  return {message:fallback,status:500};
}
