"use client";
// Admin building blocks split out of page.tsx: icons, the location
// typeahead, photo sorting, and the focal-crop editor. page.tsx
// keeps state and orchestration only.
import {useId,useRef,useState} from "react";
import type {Photo,Crop} from "../../lib/pool";

const Ico=({d}:{d:string})=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
 aria-hidden="true"><path d={d}/></svg>);
export const PlusIco=()=><Ico d="M12 5v14M5 12h14"/>;
export const CloseIco=()=><Ico d="M6 6l12 12M18 6L6 18"/>;
export const CheckIco=()=><Ico d="m4.5 12.5 5 5 10-11"/>;
export const ArrowLeftIco=()=><Ico d="M19 12H5m6-7-7 7 7 7"/>;
export const SearchIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>);
export const BarsIco=()=>(<svg className="ico" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
 <path d="M4 6h16M4 12h16M4 18h16"/></svg>);
export const SelectIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 5-5.5"/></svg>);
export const RearrangeIco=()=><Ico d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4"/>;
export const EyeIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>);
export const EyeOffIco=()=><Ico d="M4 4l16 16M9.9 5.9A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.6M6.1 8A16.4 16.4 0 0 0 2.5 12S6 18.5 12 18.5c1 0 2-.2 2.9-.5"/>;
export const TrashIco=()=><Ico d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m3 0-1 13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1L6 7M10 11v6M14 11v6"/>;
export const DownloadIco=()=><Ico d="M12 4v11m0 0 4.5-4.5M12 15 7.5 10.5M4 20h16"/>;
export const CopyIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>);
export const CoverIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m5 19 5-5 3 3 3-3 3 3"/></svg>);
export const PencilIco=()=><Ico d="M16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4.5 1L4.5 15.5z"/>;
export const CropIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
 aria-hidden="true"><path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/></svg>);
export const ChevDownIco=()=><Ico d="m6 9 6 6 6-6"/>;
export const MoveIco=()=><Ico d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/>;
export const GridIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
 <rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/>
 <rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>);
export const ListIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
 <path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.15" fill="currentColor" stroke="none"/>
 <circle cx="4.5" cy="12" r="1.15" fill="currentColor" stroke="none"/>
 <circle cx="4.5" cy="18" r="1.15" fill="currentColor" stroke="none"/></svg>);
export const UploadIco=()=><Ico d="M12 16V5m0 0-4.5 4.5M12 5l4.5 4.5M4 20h16"/>;
export const ExternalIco=()=><Ico d="M14 4h6v6M20 4l-9 9M19 13.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5.5"/>;
export const LockIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.3" fill="currentColor" stroke="none"/></svg>);
export const PasteIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V6H9z"/></svg>);
export const StarIco=({filled}:{filled?:boolean})=>(<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" fill={filled?"currentColor":"none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>);
export const heart=(filled:boolean)=>(<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 20.5C6 16.5 3 13.2 3 9.6 3 6.8 5.1 5 7.6 5c1.7 0 3.4 1 4.4 2.5C13 6 14.7 5 16.4 5 18.9 5 21 6.8 21 9.6c0 3.6-3 6.9-9 10.9z" fill={filled?"currentColor":"none"} stroke="currentColor" strokeWidth="1.8"/></svg>);

export type LocationOption={name:string;count:number};
export const foldLoc=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"")
 .trim().toLowerCase();
/* Location field with a typeahead of places already used on photos.
   Free text stays allowed, so a brand-new place can just be typed. */
export function LocationInput({value,onChange,options,disabled,onEnter}:{
 value:string;onChange:(v:string)=>void;options:LocationOption[];
 disabled?:boolean;onEnter?:()=>void}){
 const [open,setOpen]=useState(false); const [active,setActive]=useState(-1);
 const listId=useId().replace(/:/g,"");
 const q=foldLoc(value);
 const matches=options
  .filter(o=>!q||foldLoc(o.name).includes(q))
  .sort((a,b)=>{
    const as=q&&foldLoc(a.name).startsWith(q)?0:1;
    const bs=q&&foldLoc(b.name).startsWith(q)?0:1;
    return as-bs||b.count-a.count||a.name.localeCompare(b.name)})
  .slice(0,8);
 const show=open&&!disabled&&matches.length>0&&
  !(matches.length===1&&foldLoc(matches[0].name)===q);
 const pick=(name:string)=>{onChange(name);setOpen(false);setActive(-1)};
 return (
  <span className="loc-field">
   <input value={value} disabled={disabled} autoComplete="off"
    role="combobox" aria-expanded={show} aria-controls={listId}
    aria-autocomplete="list"
    aria-activedescendant={show&&active>=0?`${listId}-${active}`:undefined}
    placeholder="Start typing a place"
    onFocus={()=>{setOpen(true);setActive(-1)}}
    onBlur={()=>setTimeout(()=>{setOpen(false);setActive(-1)},120)}
    onChange={e=>{onChange(e.target.value);setOpen(true);setActive(-1)}}
    onKeyDown={e=>{
      if(e.key==="ArrowDown"||e.key==="ArrowUp"){
        e.preventDefault();
        if(!show){setOpen(true);setActive(e.key==="ArrowDown"?0:matches.length-1);return}
        setActive(i=>{
          const n=matches.length;if(!n)return -1;
          return e.key==="ArrowDown"?(i+1)%n:(i-1+n)%n})}
      else if(e.key==="Enter"){
        if(show&&active>=0&&matches[active]){e.preventDefault();pick(matches[active].name)}
        else if(onEnter)onEnter()}
      else if(e.key==="Escape"&&show){e.stopPropagation();setOpen(false);setActive(-1)}
      else if(e.key==="Tab"){setOpen(false);setActive(-1)}}}/>
   <button type="button" className="loc-chev" disabled={disabled}
    aria-label="Show existing locations" tabIndex={-1}
    onMouseDown={e=>{e.preventDefault();setOpen(o=>!o);setActive(-1)}}>
    <ChevDownIco/></button>
   {show&&<span className="loc-menu" id={listId} role="listbox"
     aria-label="Existing locations">
    {matches.map((o,i)=>(
     <button type="button" key={o.name} id={`${listId}-${i}`} role="option"
      aria-selected={i===active}
      className={"loc-option"+(i===active?" on":"")}
      onMouseDown={e=>{e.preventDefault();pick(o.name)}}
      onMouseEnter={()=>setActive(i)}>
      <span>{o.name}</span>
      <small>{o.count} photo{o.count===1?"":"s"}</small>
     </button>))}
   </span>}
  </span>)}

/* Photo list sorting (Dec 29, 2026). View sorting only reorders what
   Sabrina sees; the saved manual order changes solely through the
   explicit "Apply to order" action. Blank title/location/date always
   sort last, ties keep manual order. */
export const SORT_OPTIONS:[string,string][]=[
 ["manual","Manual order"],["title-asc","Title A to Z"],
 ["title-desc","Title Z to A"],["location","Location A to Z"],
 ["date-new","Newest first"],["date-old","Oldest first"]];
export const sortLabel=(v:string)=>SORT_OPTIONS.find(o=>o[0]===v)?.[1]||"Manual order";
export function sortPhotos(list:Photo[],sortBy:string):Photo[]{
 if(sortBy==="manual")return list;
 const key=(ph:Photo)=>sortBy.startsWith("title")?(ph.caption||"").trim()
   :sortBy==="location"?(ph.location||"").trim():(ph.date||"").trim();
 const dir=sortBy==="title-desc"||sortBy==="date-new"?-1:1;
 return list.map((ph,i)=>({ph,i})).sort((a,b)=>{
   const ka=key(a.ph),kb=key(b.ph);
   if(!ka&&!kb)return a.i-b.i;
   if(!ka)return 1; if(!kb)return -1;
   const c=ka.localeCompare(kb,undefined,{numeric:true,sensitivity:"base"});
   if(c)return c*dir;
   const t=(a.ph.caption||"").localeCompare(b.ph.caption||"",
     undefined,{numeric:true,sensitivity:"base"});
   return t||a.i-b.i}).map(x=>x.ph)}

/* Per-photo crop editor: drag the preview to move the focal point,
   zoom with the slider, check other frame shapes with the aspect
   toggle. Non-destructive — only focal/zoom metadata is saved, the
   original file is untouched. Reuses the cover editor's styling. */
export function FocalCrop({url,value,onChange,label,previewId}:{
 url:string;value:Crop;onChange:(c:Crop)=>void;label:string;
 previewId?:string}){
 const [aspect,setAspect]=useState("16/10");
 const drag=useRef<{x:number;y:number;cx:number;cy:number;w:number;h:number}|null>(null);
 const clamp=(n:number)=>Math.min(100,Math.max(0,n));
 return <div className="photo-crop">
  <div className="cover-preview photo-crop-preview" id={previewId}
    tabIndex={0} role="slider" style={{aspectRatio:aspect}}
    aria-label={`${label}. Drag to reposition, arrow keys move, plus and minus zoom`}
    aria-valuetext={`Horizontal ${Math.round(value.x)} percent, vertical ${Math.round(value.y)} percent, zoom ${value.zoom.toFixed(2)}`}
    onKeyDown={e=>{const step=e.shiftKey?5:1;
      if(e.key.startsWith("Arrow")){e.preventDefault();
        onChange({...value,
          x:clamp(value.x+(e.key==="ArrowRight"?step:e.key==="ArrowLeft"?-step:0)),
          y:clamp(value.y+(e.key==="ArrowDown"?step:e.key==="ArrowUp"?-step:0))})}
      if(e.key==="+"||e.key==="=")
        onChange({...value,zoom:Math.min(2.5,value.zoom+.05)});
      if(e.key==="-"||e.key==="_")
        onChange({...value,zoom:Math.max(1,value.zoom-.05)})}}
    onPointerDown={e=>{(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      const r=(e.currentTarget as HTMLElement).getBoundingClientRect();
      drag.current={x:e.clientX,y:e.clientY,cx:value.x,cy:value.y,
        w:r.width,h:r.height}}}
    onPointerMove={e=>{const d=drag.current;if(!d)return;
      onChange({...value,
        x:clamp(d.cx-(e.clientX-d.x)/d.w*100/value.zoom),
        y:clamp(d.cy-(e.clientY-d.y)/d.h*100/value.zoom)})}}
    onPointerUp={()=>{drag.current=null}}
    onPointerCancel={()=>{drag.current=null}}>
    <img src={url} alt="" draggable={false}
      style={{objectPosition:`${value.x}% ${value.y}%`,
        transform:`scale(${value.zoom})`,
        transformOrigin:`${value.x}% ${value.y}%`}}/>
    <span className="cover-focal" aria-hidden="true"
      style={{left:`${value.x}%`,top:`${value.y}%`}}/>
  </div>
  <div className="photo-crop-controls">
    <label className="cover-zoom">Zoom
      <input type="range" min={1} max={2.5} step={0.01} value={value.zoom}
        aria-label="Crop zoom"
        onChange={e=>onChange({...value,zoom:Number(e.target.value)})}/>
      <span>{value.zoom.toFixed(2)}x</span></label>
    <span className="segmented photo-crop-aspects" role="group"
      aria-label="Preview frame shape">
      {[["16/10","Wide"],["4/3","Classic"],["1/1","Square"],["3/4","Tall"]]
        .map(([v,label2])=>(
        <button key={v} type="button" aria-pressed={aspect===v}
          className={"seg-btn"+(aspect===v?" on":"")}
          onClick={()=>setAspect(v)}>{label2}</button>))}
    </span>
  </div>
 </div>}
