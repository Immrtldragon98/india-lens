import {NextResponse} from "next/server";
import {researchWithGrok} from "../../../lib/research/grok";
import {limitedResponse,rateLimit,readJsonLimited,safeError} from "../../../lib/server/security";

export async function POST(req:Request){
  const rl=rateLimit(req,"research",20);if(!rl.ok)return limitedResponse(rl.retryAfter);
  try{
    const body=await readJsonLimited(req,16_000);
    if(typeof body?.question!=="string"||!body.question.trim())return NextResponse.json({error:"question is required"},{status:400});
    const question=body.question.trim();
    if(question.length>2000)return NextResponse.json({error:"Question is too long."},{status:400});
    const answer=await researchWithGrok(question,body.mode==="analyst"?"analyst":"beginner");
    return NextResponse.json({answer},{headers:{"cache-control":"no-store"}});
  }catch(e:unknown){
    const err=safeError(e,"Research failed");
    return NextResponse.json({error:err.message},{status:err.status,headers:{"cache-control":"no-store"}});
  }
}
