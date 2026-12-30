import type {Metadata,Viewport} from "next";
import {Fraunces,Inter} from "next/font/google";
const serif=Fraunces({subsets:["latin"],weight:["400","500","600"],style:["normal","italic"],variable:"--font-serif",display:"swap"});
const sans=Inter({subsets:["latin"],variable:"--font-sans",display:"swap"});
export const metadata:Metadata={
 metadataBase:new URL("https://sabrina-photography.vercel.app"),
 title:"Sabrina Do Photography",
 description:"Travel, landscape and portrait photos by Sabrina Do.",
 robots:{index:true,follow:true,noimageindex:true,
  googleBot:{index:true,follow:true,noimageindex:true}},
 icons:{icon:[{url:"/icon.svg",type:"image/svg+xml"},{url:"/favicon-32.png",sizes:"32x32",type:"image/png"}],apple:[{url:"/apple-touch-icon.png",sizes:"180x180",type:"image/png"}]},
 openGraph:{title:"Sabrina Do Photography",type:"website",url:"/",siteName:"Sabrina Do Photography",
  description:"Travel, landscape and portrait photos.",
  images:[{url:"/og-photo",width:1200,height:630,alt:"Sabrina Do Photography"}]},
 twitter:{card:"summary_large_image",title:"Sabrina Do Photography",
  description:"Travel, landscape and portrait photos.",
  images:["/og-photo"]}};
export const viewport:Viewport={width:"device-width",initialScale:1,themeColor:"#0a0a0a"};
export default function L({children}:{children:React.ReactNode}){
 return <html lang="en" className={`${serif.variable} ${sans.variable}`}><head>
   {/* Photos live on Wix's CDN; warm the connection before first paint. */}
   <link rel="preconnect" href="https://static.wixstatic.com"/>
   <link rel="dns-prefetch" href="https://static.wixstatic.com"/>
  </head><body>{children}</body></html>}
