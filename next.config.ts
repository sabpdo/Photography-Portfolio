import type {NextConfig} from "next";
// Image optimizer is only ever fed Sabrina's own Wix/Blob originals
// (server-side, by the /api/photo proxy) — no open remote pattern.
// Widths match the proxy buckets so capped copies resize exactly.
const c:NextConfig={
 poweredByHeader:false,
 serverExternalPackages:["sharp"],
 images:{
  remotePatterns:[
   {protocol:"https",hostname:"static.wixstatic.com"},
   {protocol:"https",hostname:"*.public.blob.vercel-storage.com"}],
  deviceSizes:[640,800,960,1000,1100,1200,1280,1400,1600],
  imageSizes:[48,200,256,400,560,640],
  qualities:[75,82]},
 async headers(){
  return [
   // CORP is set once, in the photo route itself (cross-origin, so
   // sabrina-do can embed capped copies; guard() decides who).
   {source:"/api/photo/:path*",headers:[
    {key:"X-Robots-Tag",value:"noindex, noimageindex, noai, noimageai"},
    {key:"X-Content-Type-Options",value:"nosniff"}]},
   {source:"/:path*",headers:[
    {key:"Referrer-Policy",value:"strict-origin-when-cross-origin"},
    {key:"X-Content-Type-Options",value:"nosniff"},
    {key:"Strict-Transport-Security",value:"max-age=63072000; includeSubDomains; preload"},
    {key:"X-Frame-Options",value:"DENY"},
    {key:"Permissions-Policy",value:"camera=(), microphone=(), geolocation=(), payment=()"},
    {key:"Content-Security-Policy",value:[
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://static.wixstatic.com https://*.public.blob.vercel-storage.com",
      "font-src 'self' data:",
      "connect-src 'self' https://*.public.blob.vercel-storage.com",
      "media-src 'self' blob:",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
     ].join("; ")}]}]}};
export default c;
