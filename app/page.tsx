import {unstable_cache} from "next/cache";
import {getContent} from "@/lib/store";
import {protectPublicContent} from "@/lib/protected-content";
import HomeClient from "./HomeClient";
import type {InitialContent} from "./HomeClient";

// Content changes only when Sabrina edits in admin (which revalidates
// the tag). Caching it server-side + rendering it into the HTML kills
// the old waterfall: HTML -> JS -> /api/content (0.5-0.7s, uncached
// despite its headers) -> only then could any photo start loading.
export const revalidate=60;
const cachedContent=unstable_cache(
 async()=>getContent(false),
 ["photo-content"],
 {revalidate:60,tags:["photo-content"]});
export default async function Page(){
 let initial:InitialContent=null;
 try{initial=protectPublicContent(await cachedContent()) as InitialContent}catch{initial=null}
 return <HomeClient initial={initial}/>;
}
