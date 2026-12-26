import type {MetadataRoute} from "next";
export default function sitemap():MetadataRoute.Sitemap{
 const base="https://sabrina-photography.vercel.app";
 return [{url:base,changeFrequency:"weekly",priority:1},
  {url:`${base}/contact`,changeFrequency:"monthly",priority:.6}]}
