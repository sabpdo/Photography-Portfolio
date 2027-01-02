
import {neon,Pool} from "@neondatabase/serverless";
import {del} from "@vercel/blob";
import seedJson from "./seed.json";
import {ensureSchema,getContentWith,mutateWith,isBlobUrl} from "./content";
import type {Seed,Sql} from "./content";
import {filterPublicPhotos,publicSections,toSectionId} from "./pool";
import {DEFAULT_PROFILE} from "./profile";
import {PROFILE_PHOTO} from "./profile-photo";
export type {Photo,Section} from "./pool";

const seed=seedJson as Seed;
export const dbUrl=()=>process.env.DATABASE_URL||process.env.POSTGRES_URL||"";
// Schema DDL runs once per server instance, and only on write-capable
// paths (admin reads/mutations, inquiry submission). Public reads use
// sqlRead(): no DDL, no seeding — if the tables do not exist yet they
// fall back to the bundled seed in memory (see getContent).
let sqlReady:Promise<Sql|null>|null=null;
function sql():Promise<Sql|null>{ if(!dbUrl()) return Promise.resolve(null);
 if(!sqlReady){ const s=neon(dbUrl()) as unknown as Sql;
  sqlReady=(async()=>{ await ensureSchema(s); return s; })()
   .catch(e=>{sqlReady=null;throw e}); }
 return sqlReady; }
function sqlRead():Sql|null{
 return dbUrl()?(neon(dbUrl()) as unknown as Sql):null}

// includePrivate=true is admin-only (pool + hidden included). Public reads
// exclude unassigned/hidden/orphan photos — see lib/pool.ts.
export async function getContent(includePrivate=false){
 // Admin reads may seed/migrate; public reads never write.
 const s=includePrivate?await sql():sqlRead();
 const seedFallback=()=>{
   const allSections=seed.sections.map(x=>({...x,
     subtitle:includePrivate?x.subtitle:""}));
   const sections=includePrivate?allSections:publicSections(allSections);
   const photos=seed.photos.map(p=>({...p,altText:p.altText||"",camera:p.camera||"",exif:p.exif||"",sectionId:toSectionId(p.sectionId),
     cropX:p.cropX??50,cropY:p.cropY??50,cropZoom:p.cropZoom??1}));
   return {configured:false,sections,profile:{...DEFAULT_PROFILE,profileImageUrl:PROFILE_PHOTO},
     photos:includePrivate?photos:filterPublicPhotos(photos,allSections)};
 };
 if(!s)return seedFallback();
 try{
  return await getContentWith(s,seed,includePrivate);
 }catch(e){
  // Public read against a database whose tables do not exist yet:
  // serve the seed from memory instead of creating anything.
  if(!includePrivate&&/does not exist|relation/i.test(
      String((e as any)?.message||e)))return seedFallback();
  throw e;
 }
}
// Mutations run in one Postgres transaction (single pooled client,
// BEGIN/COMMIT) so a multi-row edit — reorder, bulk delete, section
// delete — can never half-apply. If the pooled connection itself
// cannot be established, fall back to the HTTP driver rather than
// refusing the edit; validation still runs before any SQL.
export async function mutate(action:string,p:any){
 const s=await sql(); if(!s) throw new Error("Saving isn't available right now. Please try again later.");
 let client:any=null,pool:any=null,started=false;
 try{
  pool=new Pool({connectionString:dbUrl(),max:1});
  client=await pool.connect();
  await client.query("BEGIN");started=true;
  const tx:Sql=async(strings,...values)=>{
   let text=strings[0];
   values.forEach((v,i)=>{text+=`$${i+1}`+strings[i+1]});
   const r=await client.query(text,
     values.map(v=>v===undefined?null:v));
   return r.rows;};
  const out=await mutateWith(tx,seed,action,p);
  await client.query("COMMIT");started=false;
  await purgeDueBlobDeletes().catch(()=>{});
  return out;
 }catch(e){
  if(started&&client){try{await client.query("ROLLBACK")}catch{}}
  if(started)throw e;
  // Connection never started: HTTP fallback.
  const out=await mutateWith(s,seed,action,p);
  await purgeDueBlobDeletes().catch(()=>{});
  return out;
 }finally{
  try{client?.release()}catch{}
  try{await pool?.end()}catch{}
 }
}

// Permanently delete queued Blob originals whose undo grace period
// has passed and which nothing references anymore. Runs
// opportunistically on admin login/mutation/content reads; a
// queued original is an unguessable random-suffix URL in the
// meantime, and is never linked from any public payload.
export async function purgeDueBlobDeletes():Promise<number>{
 const s=await sql(); if(!s||!process.env.BLOB_READ_WRITE_TOKEN)return 0;
 let rows:any[]=[];
 try{rows=await s`SELECT url FROM sabrina_photo_pending_blob_deletes
   WHERE delete_after<now() LIMIT 50`}catch{return 0}
 let done=0;
 for(const r of rows){
  const url=String(r.url||"");
  try{
   if(!isBlobUrl(url)){
    await s`DELETE FROM sabrina_photo_pending_blob_deletes
      WHERE url=${url}`;continue}
   const refs=await s`SELECT id FROM sabrina_photo_photos
     WHERE url=${url} LIMIT 1`;
   const prof=await s`SELECT value FROM sabrina_photo_settings
     WHERE key='profile'`;
   if(refs.length||(prof.length&&
       String(prof[0].value||"").includes(url))){
    await s`DELETE FROM sabrina_photo_pending_blob_deletes
      WHERE url=${url}`;continue}
   await del(url);
   await s`DELETE FROM sabrina_photo_pending_blob_deletes
     WHERE url=${url}`;
   done++;
  }catch{/* keep the row; next admin visit retries */}
 }
 return done;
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
const mapInquiry=(r:any):Inquiry=>({id:r.id,kind:r.kind,name:r.name,
 email:r.email,topic:r.topic,message:r.message,photoId:r.photo_id,
 photoCaption:r.photo_caption,printSize:r.print_size,
 createdAt:String(r.created_at)});
// Paginated: the inbox used to silently cap at the newest 100, so
// older inquiries became unreachable. Page size is clamped server-side.
export async function listInquiries(limit=25,offset=0):
 Promise<{inquiries:Inquiry[];total:number;hasMore:boolean}>{
 const s=await sql(); if(!s) return {inquiries:[],total:0,hasMore:false};
 const lim=Math.min(100,Math.max(1,Math.floor(limit)||25));
 const off=Math.max(0,Math.floor(offset)||0);
 const rows=await s`SELECT *,count(*) OVER() AS total
   FROM sabrina_photo_inquiries ORDER BY created_at DESC
   LIMIT ${lim} OFFSET ${off}`;
 const total=rows.length?Number(rows[0].total):0;
 return {inquiries:rows.map(mapInquiry),total,
  hasMore:off+rows.length<total};
}
export async function deleteInquiry(id:string){
 const s=await sql(); if(!s) throw new Error("not-configured");
 await s`DELETE FROM sabrina_photo_inquiries WHERE id=${id}`;
}
