import {unstable_cache} from "next/cache";
import {getContent} from "@/lib/store";
import {protectPublicContent} from "@/lib/protected-content";
// Public content changes only on admin edits, which revalidate the
// "photo-content" tag. Previously this route was force-dynamic and
// Vercel served Cache-Control: public with no s-maxage, so every
// request hit Neon (0.5-0.7s measured Dec 28, 2026).
export const revalidate=60;
const cachedContent=unstable_cache(
 async()=>getContent(false),
 ["photo-content"],
 {revalidate:60,tags:["photo-content"]});
export async function GET(){
 return Response.json(protectPublicContent(await cachedContent()),{headers:{
  "Cache-Control":"public, max-age=0, s-maxage=60, stale-while-revalidate=600",
  "Vercel-CDN-Cache-Control":"public, s-maxage=60, stale-while-revalidate=600"}})}
