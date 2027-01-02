
import {neon} from "@neondatabase/serverless";
import seedJson from "./seed.json";
import {ensureSchema,getContentWith,mutateWith} from "./content";
import type {Seed,Sql} from "./content";
import {filterPublicPhotos,publicSections,toSectionId} from "./pool";
import {DEFAULT_PROFILE} from "./profile";
import {PROFILE_PHOTO} from "./profile-photo";
export type {Photo,Section} from "./pool";

const seed=seedJson as Seed;
export const dbUrl=()=>process.env.DATABASE_URL||process.env.POSTGRES_URL||"";
// Schema DDL runs once per server instance, not on every request.
let sqlReady:Promise<Sql|null>|null=null;
function sql():Promise<Sql|null>{ if(!dbUrl()) return Promise.resolve(null);
 if(!sqlReady){ const s=neon(dbUrl()) as unknown as Sql;
  sqlReady=(async()=>{ await ensureSchema(s); return s; })()
   .catch(e=>{sqlReady=null;throw e}); }
 return sqlReady; }

// includePrivate=true is admin-only (pool + hidden included). Public reads
// exclude unassigned/hidden/orphan photos — see lib/pool.ts.
export async function getContent(includePrivate=false){
 const s=await sql();
 if(!s){
   const allSections=seed.sections.map(x=>({...x,
     subtitle:includePrivate?x.subtitle:""}));
   const sections=includePrivate?allSections:publicSections(allSections);
   const photos=seed.photos.map(p=>({...p,altText:p.altText||"",camera:p.camera||"",exif:p.exif||"",sectionId:toSectionId(p.sectionId),
     cropX:p.cropX??50,cropY:p.cropY??50,cropZoom:p.cropZoom??1}));
   return {configured:false,sections,profile:{...DEFAULT_PROFILE,profileImageUrl:PROFILE_PHOTO},
     photos:includePrivate?photos:filterPublicPhotos(photos,allSections)};
 }
 return getContentWith(s,seed,includePrivate);
}
export async function mutate(action:string,p:any){
 const s=await sql(); if(!s) throw new Error("Saving isn't available right now. Please try again later.");
 return mutateWith(s,seed,action,p);
}

export type Inquiry={id:string;kind:string;name:string;email:string;topic:string;message:string;
 photoId:string;photoCaption:string;printSize:string;createdAt:string};
export async function createInquiry(p:any):Promise<Inquiry>{
 const s=await sql(); if(!s) throw new Error("not-configured");
 const id=crypto.randomUUID();
 const rows=await s`INSERT INTO sabrina_photo_inquiries(id,kind,name,email,topic,message,photo_id,photo_caption,print_size)
  VALUES(${id},${p.kind},${p.name},${p.email},${p.topic||""},${p.message},${p.photoId||""},${p.photoCaption||""},${p.printSize||""})
  RETURNING *`;
 const r=rows[0];
 return {id:r.id,kind:r.kind,name:r.name,email:r.email,topic:r.topic,message:r.message,
  photoId:r.photo_id,photoCaption:r.photo_caption,printSize:r.print_size,createdAt:String(r.created_at)};
}
export async function listInquiries():Promise<Inquiry[]>{
 const s=await sql(); if(!s) return [];
 const rows=await s`SELECT * FROM sabrina_photo_inquiries ORDER BY created_at DESC LIMIT 100`;
 return rows.map((r:any)=>({id:r.id,kind:r.kind,name:r.name,email:r.email,topic:r.topic,
  message:r.message,photoId:r.photo_id,photoCaption:r.photo_caption,printSize:r.print_size,
  createdAt:String(r.created_at)}));
}
export async function deleteInquiry(id:string){
 const s=await sql(); if(!s) throw new Error("not-configured");
 await s`DELETE FROM sabrina_photo_inquiries WHERE id=${id}`;
}
