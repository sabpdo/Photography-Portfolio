// About / profile settings, editable in admin (Dec 29, 2026).
// Stored as one JSON row in sabrina_photo_settings; every field falls
// back to the site's current public values below, so an empty or
// missing settings row renders exactly what the site shows today.
// Image fields: an uploaded image stores its URL; a picked existing
// photo stores its id (resolved at read time, so moving it to the
// private pool or hiding it also removes it from About) plus a URL
// snapshot for the admin preview. Empty = current automatic choice
// (About background photo / /headshot.svg).
import type {Crop} from "./pool";
// The default headshot's bytes live server-side only (lib/profile-photo,
// substituted in lib/content.ts): importing the 146KB data URI here put
// it in every client bundle and twice in the homepage HTML.

export type Profile={
 name:string;title:string;bio:string;
 aboutImageUrl:string;aboutImagePhotoId:string;aboutCrop:Crop;
 profileImageUrl:string;profileImagePhotoId:string;profileCrop:Crop;
 instagramUrl:string;email:string;
 // Public-copy protection, Sabrina's call in admin. Defaults preserve
 // the current site exactly: 1600px cap, no watermark.
 photoMaxWidth:1600|1200;photoWatermark:boolean};

export const DEFAULT_PROFILE:Profile={
 name:"Sabrina Do",
 title:"",
 bio:[
  "Hi, I'm Sabrina, a landscape and wildlife photographer. I also shoot portraits, street, and still life.",
  "Photography is how I show my appreciation for the beauty around me. I love that it's both technical and creative: a camera is methodical and scientific, but what I make with it is entirely my own. There's always a new technique or composition to learn.",
  "I studied computer science at MIT and now work as a software engineer in New York. Outside of photography, I enjoy science, running, baking, research, and social activism.",
 ].join("\n\n"),
 aboutImageUrl:"",aboutImagePhotoId:"",aboutCrop:{x:50,y:50,zoom:1},
 profileImageUrl:"/api/photo/__profile",profileImagePhotoId:"",profileCrop:{x:55,y:36,zoom:1},
 instagramUrl:"https://www.instagram.com/sabrinaa.do",
 // Blank on purpose: the real address is filled in server-side
 // (lib/content.ts) and stripped from public payloads, so it is
 // not sitting in the client bundle for scrapers.
 email:"",photoMaxWidth:1600,photoWatermark:false};

const str=(v:unknown,max:number)=>typeof v==="string"?v.slice(0,max):"";
const crop=(v:any):Crop=>{
 const n=(x:unknown,lo:number,hi:number,f:number)=>{
  const num=Number(x);return Number.isFinite(num)?Math.min(hi,Math.max(lo,num)):f};
 return {x:n(v?.x,0,100,50),y:n(v?.y,0,100,50),zoom:n(v?.zoom,1,2.5,1)}};
// Only web-safe image/link targets: https/http, site-relative paths.
// A leading "//" (or "/\") is protocol-relative — it inherits the
// page scheme and points at another host, so it is not site-relative
// and is rejected, as is any whitespace/control-character smuggling.
const safeUrl=(v:unknown)=>{
 const u=str(v,600).trim();
 if(!u||/[\s\u0000-\u001f\u007f]/.test(u))return "";
 if(u.startsWith("/"))
  return u.startsWith("//")||u.startsWith("/\\")?"":u;
 try{
  const parsed=new URL(u);
  return parsed.protocol==="https:"||parsed.protocol==="http:"?u:"";
 }catch{return ""}};
// Profile/about images may also be embedded data URIs (uploaded
// photos set as defaults); cap keeps a settings row sane.
const safeImageUrl=(v:unknown)=>{
 const u=typeof v==="string"?v.trim():"";
 if(/^data:image\/(jpeg|png|webp);base64,/.test(u))return u.slice(0,600000);
 return safeUrl(u)};

export function normalizeProfile(raw:any):Profile{
 const d=DEFAULT_PROFILE;
 if(!raw||typeof raw!=="object")return {...d};
 const bio=str(raw.bio,4000);
 const email=str(raw.email,160).trim();
 return {
  name:str(raw.name,80).trim()||d.name,
  title:str(raw.title,120).trim(),
  bio:bio.trim()?bio:d.bio,
  aboutImageUrl:safeImageUrl(raw.aboutImageUrl),
  aboutImagePhotoId:str(raw.aboutImagePhotoId,120).trim(),
  aboutCrop:crop(raw.aboutCrop),
  profileImageUrl:safeImageUrl(raw.profileImageUrl)||d.profileImageUrl,
  profileImagePhotoId:str(raw.profileImagePhotoId,120).trim(),
  profileCrop:crop(raw.profileCrop),
  instagramUrl:safeUrl(raw.instagramUrl)||d.instagramUrl,
  email:/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?email:"",
  photoMaxWidth:raw.photoMaxWidth===1200?1200:1600,
  photoWatermark:raw.photoWatermark===true}}
// Partial-update merge: fields absent from `raw` keep the current
// profile's values instead of resetting to defaults. (A payload with
// only {photoWatermark:true} used to wipe the bio, email, images and
// width cap.) Explicit values — including empty strings — still win,
// then the whole thing is normalized/validated as usual.
export function mergeProfile(current:Profile,raw:any):Profile{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return current;
 return normalizeProfile({...current,...raw})}

// "@sabrinaa.do" from the Instagram URL, for link text.
export const instagramHandle=(url:string)=>{
 const m=url.match(/instagram\.com\/([^/?#]+)/i);
 return m?"@"+m[1]:"Instagram"};
