// Small in-memory limiter for login/inquiry abuse. Serverless instances
// each keep their own window, so this is a speed bump layered with the
// honeypot/timing-safe password check, not a distributed quota.
type Hit={count:number;reset:number;blockedUntil:number};
const buckets=new Map<string,Hit>();
export function clientIp(req:Request){
 const fwd=req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
 return fwd||req.headers.get("x-real-ip")||"unknown";
}
export function rateLimit(key:string,limit:number,windowMs:number){
 const now=Date.now();
 if(buckets.size>5000){
  for(const [k,v] of buckets)if(v.reset<now&&v.blockedUntil<now)buckets.delete(k);
 }
 let hit=buckets.get(key);
 if(!hit||hit.reset<now){hit={count:0,reset:now+windowMs,blockedUntil:0};buckets.set(key,hit)}
 if(hit.blockedUntil>now)
  return {ok:false,retryAfter:Math.ceil((hit.blockedUntil-now)/1000)};
 hit.count++;
 if(hit.count>limit){
  hit.blockedUntil=now+windowMs;
  return {ok:false,retryAfter:Math.ceil(windowMs/1000)};
 }
 return {ok:true,retryAfter:0};
}
export function clearRateLimit(key:string){buckets.delete(key)}
