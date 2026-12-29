// Title/location hygiene shared by the public site and admin.
// Placeholder or generic titles are never shown publicly; admin flags
// them (plus duplicates and missing locations) for Sabrina to fill in.
// Nothing here invents a title or location.
export type MetaPhoto={id:string;caption?:string|null;location?:string|null};
const norm=(v?:string|null)=>(v||"").trim().replace(/\s+/g," ").toLowerCase();
export const cleanTitle=(v?:string|null)=>(v||"").trim().replace(/\s+/g," ");
export function isGenericTitle(caption?:string|null,location?:string|null){
 const raw=norm(caption),loc=norm(location);
 if(!raw)return true;
 // Camera filenames are not titles, with or without their extension:
 // "039A1868" (Canon), "img20250425…"/"IMG 20250425 123456" (phone
 // date names; import turns "_" into spaces), "DSC_1234", "PXL_…".
 const c=raw.replace(/\.(jpe?g|png|heic|heif|webp|tiff?|raw|cr[23]|nef|arw|dng)$/,"");
 if(/^(untitled|no title|photo|photograph|image|picture|miscellaneous|copy|img|dsc|pxl|screenshot)( \d+)?$/.test(c))return true;
 if(/^\d{3}[a-z]\d{4}$/.test(c))return true;
 if(/^img[-_ ]?\d{8}([ -_].*)?$/.test(c))return true;
 if(/^(img|dsc|dscf|dscn|pxl|mvi|mov|vid|gopr|dji|screenshot)[-_ ]?\d{4,}([ -_]\d+)*$/.test(c))return true;
 if(/^[a-z]{2,3}\d{5,}$/.test(c))return true;
 if(/^\d{8,}([ -_]\d+)*$/.test(c))return true;
 if(/^(img|dsc|pxl)[-_ ]?\d+$/.test(c))return true;
 if(loc&&c===loc)return true;
 // "Florida 13", "SoCal 18": place name plus a number is a placeholder.
 if(loc&&new RegExp(`^${loc.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")} \\d+$`).test(c))return true;
 if(/^miscellaneous \d+$/.test(c))return true;
 return false;
}
/** Public title: empty when missing/generic, so callers render nothing. */
export const displayTitle=(p:MetaPhoto)=>
 isGenericTitle(p.caption,p.location)?"":cleanTitle(p.caption);
export const displayLocation=(p:MetaPhoto)=>{
 const loc=cleanTitle(p.location);
 if(!loc)return "";
 // A placeholder title ("Florida 13") shows nothing at all publicly,
 // not a bare location that reads like a title.
 if(cleanTitle(p.caption)&&isGenericTitle(p.caption,p.location))return "";
 // Don't repeat the title as its own location.
 const title=displayTitle(p);
 if(norm(loc)===norm(title))return "";
 // "Paris" + "Paris, France" reads twice; keep only the remainder.
 if(title&&norm(loc).startsWith(norm(title)+","))
   return loc.slice(title.length+1).trim();
 return loc;
};
export type MetaIssue="Missing title"|"Generic title"|"Duplicate title"|"Missing location";
export function metadataIssues(photos:MetaPhoto[]):Map<string,MetaIssue[]>{
 const counts=new Map<string,number>();
 for(const p of photos){
   if(isGenericTitle(p.caption,p.location))continue;
   const k=norm(p.caption);counts.set(k,(counts.get(k)||0)+1);
 }
 const out=new Map<string,MetaIssue[]>();
 for(const p of photos){
   const issues:MetaIssue[]=[];
   if(!cleanTitle(p.caption))issues.push("Missing title");
   else if(isGenericTitle(p.caption,p.location))issues.push("Generic title");
   else if((counts.get(norm(p.caption))||0)>1)issues.push("Duplicate title");
   if(!cleanTitle(p.location))issues.push("Missing location");
   if(issues.length)out.set(p.id,issues);
 }
 return out;
}
