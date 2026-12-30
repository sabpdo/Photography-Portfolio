import type {NextConfig} from "next";
// Image optimizer is only ever fed Sabrina's own Wix/Blob originals
// (server-side, by the /api/photo proxy) — no open remote pattern.
// Widths match the proxy buckets so capped copies resize exactly.
const c:NextConfig={
 poweredByHeader:false,
 images:{
  remotePatterns:[
   {protocol:"https",hostname:"static.wixstatic.com"},
   {protocol:"https",hostname:"*.public.blob.vercel-storage.com"}],
  deviceSizes:[640,800,960,1000,1100,1200,1280,1400,1600],
  imageSizes:[48,200,256,400,560,640],
  qualities:[75,82]},
 async headers(){
  return [
   {source:"/api/photo/:path*",headers:[
    {key:"X-Robots-Tag",value:"noindex, noimageindex, noai, noimageai"},
    {key:"Cross-Origin-Resource-Policy",value:"same-site"},
    {key:"X-Content-Type-Options",value:"nosniff"}]},
   {source:"/:path*",headers:[
    {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},
    {key:"X-Content-Type-Options",value:"nosniff"}]}]}};
export default c;
