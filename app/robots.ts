import type {MetadataRoute} from "next";
// Pages stay indexable; photos do not. The proxy path is disallowed
// for everyone, and AI-training / image-harvest crawlers are refused
// the whole site. Robots is advisory — the /api/photo route also
// enforces these user agents server-side.
const AI_CRAWLERS=["GPTBot","ChatGPT-User","ClaudeBot","anthropic-ai",
 "CCBot","Google-Extended","Applebot-Extended","Meta-ExternalAgent",
 "Bytespider","Amazonbot","cohere-ai","Diffbot","ImagesiftBot",
 "Omgilibot","PerplexityBot","AI2Bot","Timpibot","YouBot"];
export default function robots():MetadataRoute.Robots{
 return {rules:[
  {userAgent:"*",allow:"/",disallow:["/admin","/api/photo/"]},
  {userAgent:AI_CRAWLERS,disallow:"/"}],
  sitemap:"https://sabrina-photography.vercel.app/sitemap.xml"}}
