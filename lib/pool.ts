// Shared photo/section types plus the private "unassigned pool" rules.
// A photo in the pool has sectionId === null (section_id IS NULL in Neon).
// Pool photos (and photos in hidden sections) are admin-only: they must
// never reach the public site, the
// public API, the Selected/favorites strip, or any gallery/modal view.
export type Section={id:string;title:string;subtitle:string;sort:number;
 coverX?:number;coverY?:number;coverZoom?:number;hidden?:boolean};
export type Photo={id:string;sectionId:string|null;url:string;caption:string;
 location:string;date:string;sort:number;favorite?:boolean;hidden?:boolean};

// Admin UI sentinel for the pool "section". Never stored in the database;
// toSectionId() converts it (and ""/null/undefined) to a real null.
export const POOL_ID="__pool__";
export const POOL_TITLE="Private pool";

export const isPoolId=(id:unknown)=>id===POOL_ID;
export function toSectionId(id:unknown):string|null{
 if(id===null||id===undefined||id===""||id===POOL_ID)return null;
 return String(id);
}
// The list key a photo belongs to in admin drafts: its section id, or POOL_ID.
export const listKeyOf=(p:Pick<Photo,"sectionId">)=>p.sectionId??POOL_ID;

export function isPublicPhoto(p:Photo,sectionIds:Set<string>):boolean{
 return !p.hidden&&!!p.sectionId&&sectionIds.has(p.sectionId);
}
// Hidden sections are admin-only, like the pool: the section itself and
// every photo in it stay out of public reads (homepage, ring, chapter
// lists, deep links, Selected). Photos are untouched in the database.
export const publicSections=(sections:Section[]):Section[]=>
 sections.filter(s=>!s.hidden);
export function filterPublicPhotos(photos:Photo[],sections:Section[]):Photo[]{
 const ids=new Set(publicSections(sections).map(s=>s.id));
 return photos.filter(p=>isPublicPhoto(p,ids));
}
