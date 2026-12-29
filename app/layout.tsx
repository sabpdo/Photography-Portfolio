import type {Metadata,Viewport} from "next";
import {Fraunces,Inter} from "next/font/google";
const serif=Fraunces({subsets:["latin"],weight:["400","500","600"],style:["normal","italic"],variable:"--font-serif",display:"swap"});
const sans=Inter({subsets:["latin"],variable:"--font-sans",display:"swap"});
// Belize cover ("Flight") as the share image, cropped to OG size by Wix.
const OG="https://static.wixstatic.com/media/5add34_a048f939719a4375b5cf48bf182dfd9c~mv2.jpg/v1/fill/w_1200,h_630,q_88,enc_avif,quality_auto/5add34_a048f939719a4375b5cf48bf182dfd9c~mv2.jpg";
export const metadata:Metadata={
 metadataBase:new URL("https://sabrina-photography.vercel.app"),
 title:"Sabrina Do Photography",
 description:"Photos by Sabrina Do. Coastlines, mountains, cities, golden hour, people, and details.",
 openGraph:{title:"Sabrina Do Photography",type:"website",url:"/",
  description:"Photos by Sabrina Do.",
  images:[{url:OG,width:1200,height:630,alt:"Flight — Belize, by Sabrina Do"}]},
 twitter:{card:"summary_large_image",title:"Sabrina Do Photography",
  description:"Photos by Sabrina Do.",
  images:[OG]}};
export const viewport:Viewport={width:"device-width",initialScale:1,themeColor:"#0a0a0a"};
export default function L({children}:{children:React.ReactNode}){
 return <html lang="en" className={`${serif.variable} ${sans.variable}`}><head>
   {/* Photos live on Wix's CDN; warm the connection before first paint. */}
   <link rel="preconnect" href="https://static.wixstatic.com"/>
   <link rel="dns-prefetch" href="https://static.wixstatic.com"/>
  </head><body>{children}</body></html>}
