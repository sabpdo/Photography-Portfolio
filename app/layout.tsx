import type {Metadata,Viewport} from "next";
// Belize cover ("Flight") as the share image, cropped to OG size by Wix.
const OG="https://static.wixstatic.com/media/5add34_a048f939719a4375b5cf48bf182dfd9c~mv2.jpg/v1/fill/w_1200,h_630,q_88,enc_avif,quality_auto/5add34_a048f939719a4375b5cf48bf182dfd9c~mv2.jpg";
export const metadata:Metadata={
 metadataBase:new URL("https://sabrina-photography.vercel.app"),
 title:"Sabrina Do Photography",
 description:"Photos by Sabrina Do, a New York photographer from Southern California. Coastlines, mountains, cities, and good light.",
 openGraph:{title:"Sabrina Do Photography",type:"website",url:"/",
  description:"Photos by Sabrina Do, a New York photographer from Southern California.",
  images:[{url:OG,width:1200,height:630,alt:"Flight — Belize, by Sabrina Do"}]},
 twitter:{card:"summary_large_image",title:"Sabrina Do Photography",
  description:"Photos by Sabrina Do, a New York photographer from Southern California.",
  images:[OG]}};
export const viewport:Viewport={width:"device-width",initialScale:1,themeColor:"#FAF6EF"};
export default function L({children}:{children:React.ReactNode}){
 return <html lang="en"><head>
   {/* Photos live on Wix's CDN; warm the connection before first paint. */}
   <link rel="preconnect" href="https://static.wixstatic.com"/>
   <link rel="dns-prefetch" href="https://static.wixstatic.com"/>
  </head><body>{children}</body></html>}
