"use client";
import {startTransition,useEffect,useId,useLayoutEffect,useMemo,useRef,useState} from "react";
import "../globals.css";
import {POOL_ID,POOL_TITLE,toSectionId,photoCrop,cropImgStyle,isDefaultCrop,DEFAULT_CROP} from "../../lib/pool";
import type {Photo,Section as Sec,Crop} from "../../lib/pool";
import {metadataIssues} from "../../lib/metadata";
import {prepareImageForUpload,uploadPhotoFile,readJsonSafe,friendlyHttpError}
 from "../../lib/upload-client";
import {DEFAULT_PROFILE,normalizeProfile,instagramHandle}
 from "../../lib/profile";
import type {Profile} from "../../lib/profile";
type PendingStatus="waiting"|"shrinking"|"uploading"|"adding"|"done"|"error";
type Pending={id:string;file:File;url:string;caption:string;location:string;
 status:PendingStatus;progress:number;error:string;uploadedUrl:string;note:string;
 checked:boolean;duplicate:boolean};
type Mode="normal"|"select"|"edit";
type Inquiry={id:string;kind:string;name:string;email:string;topic:string;message:string;
 photoId:string;photoCaption:string;printSize:string;createdAt:string};
const meaningfulSubtitle=(sub?:string)=>{
 const t=(sub||"").trim();
 return /^from the original wix gallery/i.test(t)?"":t};
const useIso=typeof window!=="undefined"?useLayoutEffect:useEffect;
const Ico=({d}:{d:string})=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
 aria-hidden="true"><path d={d}/></svg>);
const PlusIco=()=><Ico d="M12 5v14M5 12h14"/>;
const CloseIco=()=><Ico d="M6 6l12 12M18 6L6 18"/>;
const CheckIco=()=><Ico d="m4.5 12.5 5 5 10-11"/>;
const ArrowLeftIco=()=><Ico d="M19 12H5m6-7-7 7 7 7"/>;
const SearchIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>);
const BarsIco=()=>(<svg className="ico" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
 <path d="M4 6h16M4 12h16M4 18h16"/></svg>);
const SelectIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 5-5.5"/></svg>);
const RearrangeIco=()=><Ico d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4"/>;
const EyeIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/></svg>);
const EyeOffIco=()=><Ico d="M4 4l16 16M9.9 5.9A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.6M6.1 8A16.4 16.4 0 0 0 2.5 12S6 18.5 12 18.5c1 0 2-.2 2.9-.5"/>;
const TrashIco=()=><Ico d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m3 0-1 13a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1L6 7M10 11v6M14 11v6"/>;
const DownloadIco=()=><Ico d="M12 4v11m0 0 4.5-4.5M12 15 7.5 10.5M4 20h16"/>;
const CopyIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>);
const CoverIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m5 19 5-5 3 3 3-3 3 3"/></svg>);
const PencilIco=()=><Ico d="M16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4.5 1L4.5 15.5z"/>;
const CropIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
 aria-hidden="true"><path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/></svg>);
const ChevDownIco=()=><Ico d="m6 9 6 6 6-6"/>;
const MoveIco=()=><Ico d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/>;
const GridIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
 <rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/>
 <rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>);
const ListIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
 <path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.15" fill="currentColor" stroke="none"/>
 <circle cx="4.5" cy="12" r="1.15" fill="currentColor" stroke="none"/>
 <circle cx="4.5" cy="18" r="1.15" fill="currentColor" stroke="none"/></svg>);
const UploadIco=()=><Ico d="M12 16V5m0 0-4.5 4.5M12 5l4.5 4.5M4 20h16"/>;
const ExternalIco=()=><Ico d="M14 4h6v6M20 4l-9 9M19 13.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5.5"/>;
const LockIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1.3" fill="currentColor" stroke="none"/></svg>);
const PasteIco=()=>(<svg className="ico ico-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5V6H9z"/></svg>);
const StarIco=({filled}:{filled?:boolean})=>(<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" fill={filled?"currentColor":"none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>);
const heart=(filled:boolean)=>(<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 20.5C6 16.5 3 13.2 3 9.6 3 6.8 5.1 5 7.6 5c1.7 0 3.4 1 4.4 2.5C13 6 14.7 5 16.4 5 18.9 5 21 6.8 21 9.6c0 3.6-3 6.9-9 10.9z" fill={filled?"currentColor":"none"} stroke="currentColor" strokeWidth="1.8"/></svg>);

export type LocationOption={name:string;count:number};
const foldLoc=(s:string)=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"")
 .trim().toLowerCase();
/* Location field with a typeahead of places already used on photos.
   Free text stays allowed, so a brand-new place can just be typed. */
function LocationInput({value,onChange,options,disabled,onEnter}:{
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
const SORT_OPTIONS:[string,string][]=[
 ["manual","Manual order"],["title-asc","Title A to Z"],
 ["title-desc","Title Z to A"],["location","Location A to Z"],
 ["date-new","Newest first"],["date-old","Oldest first"]];
const sortLabel=(v:string)=>SORT_OPTIONS.find(o=>o[0]===v)?.[1]||"Manual order";
function sortPhotos(list:Photo[],sortBy:string):Photo[]{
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
function FocalCrop({url,value,onChange,label,previewId}:{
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

export default function Admin(){
 const [pw,setPw]=useState(""); const [authed,setAuthed]=useState(false);
 const [checkingSession,setCheckingSession]=useState(true);
 const [data,setData]=useState<{configured:boolean;sections:Sec[];photos:Photo[];profile?:Profile}|null>(null);
 const [sel,setSel]=useState(""); const [toast,setToast]=useState("");
 const [busy,setBusy]=useState(false); const [pending,setPending]=useState<Pending[]>([]);
 const [importFocus,setImportFocus]=useState(""); const [importSize,setImportSize]=useState("m");
 const [metaFlagsHidden,setMetaFlagsHidden]=useState(false);
 useEffect(()=>{try{setMetaFlagsHidden(localStorage.getItem("metaFlagsHidden")==="1")}catch{}},[]);
 const toggleMetaFlags=()=>setMetaFlagsHidden(h=>{
   try{localStorage.setItem("metaFlagsHidden",h?"0":"1")}catch{}
   return !h});
 const importAnchor=useRef(-1);
 const [newTitle,setNewTitle]=useState(""); const [dragOver,setDragOver]=useState(false);
 const [mode,setMode]=useState<Mode>("normal");
 const [selected,setSelected]=useState<Set<string>>(new Set());
 const [query,setQuery]=useState(""); const [filter,setFilter]=useState("all"); const [sortBy,setSortBy]=useState("manual");
 const [viewMode,setViewMode]=useState<"grid"|"list">("grid");
 useEffect(()=>{try{if(localStorage.getItem("photoViewMode")==="list")setViewMode("list")}catch{}},[]);
 const changeViewMode=(v:"grid"|"list")=>{setViewMode(v);
   try{localStorage.setItem("photoViewMode",v)}catch{}};
 const [profileDrop,setProfileDrop]=useState<"about"|"profile"|null>(null);
 const [draftSecs,setDraftSecs]=useState<string[]|null>(null);
 const [draftPhotos,setDraftPhotos]=useState<Record<string,string[]>|null>(null);
 const [drag,setDrag]=useState<{kind:string;id:string;ids:string[];x:number;y:number;w:number;h:number;img:string;title:string}|null>(null);
 const [moveUndo,setMoveUndo]=useState<{secs:string[];photos:Record<string,string[]>;label:string}|null>(null);
 const [modal,setModal]=useState<Photo|null>(null);
 const [mCap,setMCap]=useState(""); const [mLoc,setMLoc]=useState(""); const [mSec,setMSec]=useState("");
 const [mFav,setMFav]=useState(false); const [mHid,setMHid]=useState(false);
 const [mAlt,setMAlt]=useState(""); const [mCamera,setMCamera]=useState("");
 const [mExif,setMExif]=useState(""); const [mDate,setMDate]=useState("");
 const [mCrop,setMCrop]=useState<Crop>(DEFAULT_CROP);
 const [cropSpotlight,setCropSpotlight]=useState(false);
 const [profileOpen,setProfileOpen]=useState(false);
 const [profileDraft,setProfileDraft]=useState<Profile>(DEFAULT_PROFILE);
 const [pickerFor,setPickerFor]=useState<"about"|"profile"|null>(null);
 const [pickerQuery,setPickerQuery]=useState("");
 const [profileUploading,setProfileUploading]=useState("");
 const profileFileRef=useRef<HTMLInputElement>(null);
 const profileUploadFor=useRef<"about"|"profile">("about");
 const [bulkEdit,setBulkEdit]=useState(false);
 const [bCap,setBCap]=useState(""); const [bLoc,setBLoc]=useState("");
 const [bUseCap,setBUseCap]=useState(true); const [bUseLoc,setBUseLoc]=useState(false);
 const [undo,setUndo]=useState<{photos:Photo[];label:string}|null>(null);
 const [moveOpen,setMoveOpen]=useState(false); const [sortOpen,setSortOpen]=useState(false);
 const [confirmDlg,setConfirmDlg]=useState<{title:string;body:string;label:string;danger?:boolean;run:()=>void}|null>(null);
 const [renameOpen,setRenameOpen]=useState(false); const [renameVal,setRenameVal]=useState("");
 const [secMenu,setSecMenu]=useState<{id:string;x:number;y:number}|null>(null);
 const [subVal,setSubVal]=useState("");
 const [crop,setCrop]=useState({x:50,y:50,zoom:1});
 const cropDrag=useRef<{x:number;y:number;cx:number;cy:number;w:number;h:number}|null>(null);
 const [inquiries,setInquiries]=useState<Inquiry[]|null>(null);
 const [inquiryTotal,setInquiryTotal]=useState(0);
 const [inquiryHasMore,setInquiryHasMore]=useState(false);
 const [newInquiries,setNewInquiries]=useState(0);
 const [clip,setClip]=useState<string[]|null>(null);
 const [paletteOpen,setPaletteOpen]=useState(false);
 const [paletteQuery,setPaletteQuery]=useState("");
 const [paletteIdx,setPaletteIdx]=useState(0);
 const [renameBatchOpen,setRenameBatchOpen]=useState(false);
 const [renamePattern,setRenamePattern]=useState("{chapter} {n:02}");
 const [renameScope,setRenameScope]=useState<"selected"|"shown"|"section">("shown");
 const [dupeOpen,setDupeOpen]=useState(false);
 const [dupeSizes,setDupeSizes]=useState<Record<string,string>>({});
 const [dupeChecking,setDupeChecking]=useState(false);
 const [dropTarget,setDropTarget]=useState<string|null>(null);
 const [moveMenu,setMoveMenu]=useState<{id:string;caption:string;x:number;y:number;anchorTop:number}|null>(null);
 const moveMenuOpenedAt=useRef(0);
 // Toggle so tapping Move again closes it; the scrim below also closes
 // on any outside tap, which is the obvious way out Sabrina asked for.
 const toggleMoveMenu=(photo:Photo,el:HTMLElement)=>{
   if(moveMenu?.id===photo.id){setMoveMenu(null);return}
   const r=el.getBoundingClientRect();
   moveMenuOpenedAt.current=Date.now();
   setMoveMenu({id:photo.id,caption:photo.caption||"Untitled",
     x:r.left,y:r.bottom+6,anchorTop:r.top})};
 const [focusId,setFocusId]=useState<string|null>(null);
 const selRef=useRef(sel); selRef.current=sel;
 const ghostRef=useRef<HTMLDivElement>(null);
 const draftPhotosRef=useRef<typeof draftPhotos>(null); draftPhotosRef.current=draftPhotos;
 const draftSecsRef=useRef<typeof draftSecs>(null); draftSecsRef.current=draftSecs;
 const fileRef=useRef<HTMLInputElement>(null);
 const photoEls=useRef(new Map<string,HTMLElement>()); const secEls=useRef(new Map<string,HTMLElement>());
 const flipRef=useRef<{kind:string;rects:Map<string,DOMRect>}|null>(null);
 const suppressClick=useRef(0); const lastPick=useRef<string|null>(null);
 // Was this tile already selected when the pointer went down? A plain
 // click on a selected tile in Select mode deselects it (dragging it
 // still moves the selection; a real drag suppresses the click).
 const pickDown=useRef<{id:string;wasSelected:boolean}|null>(null);
 const paint=useRef<{on:boolean;add:boolean}|null>(null);
 const undoTimer=useRef<any>(null); const longPress=useRef<any>(null);
 const moveUndoTimer=useRef<any>(null);

 const say=(m:string)=>{if(!m)return;setToast(m);setTimeout(()=>setToast(""),3600)};
 const keepSel=(d:any)=>(s:string)=>
   s&&(s===POOL_ID||d.sections.some((x:Sec)=>x.id===s))?s:(d.sections[0]?.id||"");
 const loadAdmin=async()=>{const r=await fetch("/api/admin/content");
   if(r.ok){const d=await r.json();setData(d);
     setSel(keepSel(d));return true}return false};
 // Restore an existing session on arrival: the cookie is checked
 // server-side, so reloading /admin no longer demands the password
 // again while the session is alive.
 useEffect(()=>{(async()=>{
   try{if(await loadAdmin())setAuthed(true)}catch{}
   setCheckingSession(false)})()},[]); // eslint-disable-line
 // Paginated inbox (25/page) with a new-since-last-visit count:
 // the last-seen timestamp lives in this browser, so arriving at
 // admin flags inquiries that landed while Sabrina was away.
 const loadInquiries=async(offset=0)=>{
   const r=await fetch(`/api/admin/inquiries?limit=25&offset=${offset}`);
   if(!r.ok)return;
   const d=await r.json();
   const page:Inquiry[]=d.inquiries||[];
   setInquiryTotal(d.total||page.length);
   setInquiryHasMore(!!d.hasMore);
   if(offset===0){
     try{
       const seen=Number(localStorage.getItem("photo-inbox-seen")||0);
       if(seen)setNewInquiries(page.filter(q=>
         new Date(q.createdAt).getTime()>seen).length);
       localStorage.setItem("photo-inbox-seen",String(Date.now()));
     }catch{}
     setInquiries(page);
   }else setInquiries(cur=>[...(cur||[]),...page]);
 };
 useEffect(()=>{if(authed)loadInquiries()},[authed]);
 // Tile Move menu is fixed-position: close it when the page scrolls
 // under it (scrolling inside the menu itself stays), on resize, Esc.
 useEffect(()=>{if(!moveMenu)return;
   const onScroll=(e:Event)=>{
     if(Date.now()-moveMenuOpenedAt.current<450)return;
     if((e.target as HTMLElement)?.closest?.(".tile-move-menu"))return;
     setMoveMenu(null)};
   const onKey=(e:KeyboardEvent)=>{if(e.key==="Escape")setMoveMenu(null)};
   const onResize=()=>setMoveMenu(null);
   addEventListener("scroll",onScroll,true);
   addEventListener("keydown",onKey);
   addEventListener("resize",onResize);
   return ()=>{removeEventListener("scroll",onScroll,true);
     removeEventListener("keydown",onKey);
     removeEventListener("resize",onResize)}},[moveMenu]);
 // Subtitle editor follows the selected chapter (blank = none shown).
 useEffect(()=>{const sec=(data?.sections||[]).find(x=>x.id===sel);
   setSubVal(meaningfulSubtitle(sec?.subtitle));
   setCrop({x:sec?.coverX??50,y:sec?.coverY??50,zoom:sec?.coverZoom??1})},[sel]); // eslint-disable-line
 async function login(e?:React.FormEvent){e?.preventDefault();setBusy(true);
   const r=await fetch("/api/admin/login",{method:"POST",headers:{"content-type":"application/json"},
     body:JSON.stringify({password:pw})});const d=await r.json();setBusy(false);
   if(r.ok){setAuthed(true);setPw("");await loadAdmin();say("Welcome back, Sabrina")}else say(d.error||"Wrong password — try again")}
 async function logout(){
   try{await fetch("/api/admin/logout",{method:"POST"})}catch{}
   setAuthed(false);setData(null);setPw("");setInquiries(null);setNewInquiries(0);
   say("Logged out")}
 async function act(action:string,payload:any,ok="Saved"){
   setBusy(true);
   try{
     const r=await fetch("/api/admin/content",{method:"POST",headers:{"content-type":"application/json"},
       body:JSON.stringify({action,payload})});
     // Never assume JSON: platform errors (e.g. 413) come back as plain text.
     const d=await readJsonSafe(r);setBusy(false);
     if(r.ok&&d){setData(d);say(ok);return d}
     if(r.status===401){setAuthed(false);say("Session expired — log in again")}
     else say(friendlyHttpError(r.status,d?.error));return null}
   catch{setBusy(false);say("No connection — check your internet, then retry.");return null}}

 const secs=data?.sections||[]; const photos=data?.photos||[];
 // Derived lists are memoized: typing in rename/search/caption fields and
 // dragging used to recompute metadata, locations and every section's
 // photos on each keystroke/swap, which made the whole admin feel laggy.
 const bySection=useMemo(()=>{
   const m=new Map<string,Photo[]>();
   for(const ph of photos){const k=ph.sectionId||POOL_ID;
     const list=m.get(k); if(list)list.push(ph); else m.set(k,[ph])}
   return m},[photos]);
 const photoById=useMemo(()=>new Map(photos.map(ph=>[ph.id,ph])),[photos]);
 const poolPhotos=bySection.get(POOL_ID)||[];
 const isPool=sel===POOL_ID;
 const secPhotos=(id:string)=>bySection.get(id)||[];
 const listTitle=(id:string)=>id===POOL_ID?POOL_TITLE:(secs.find(s=>s.id===id)?.title||"section");
 const orderedSecs:Sec[]=mode==="edit"&&draftSecs
   ?draftSecs.map(id=>secs.find(s=>s.id===id)).filter(Boolean) as Sec[]:secs;
 const basePhotos:Photo[]=useMemo(()=>mode==="edit"&&draftPhotos&&draftPhotos[sel]
   ?draftPhotos[sel].map(id=>photoById.get(id)).filter(Boolean) as Photo[]
   :(bySection.get(sel)||[]),[mode,draftPhotos,sel,photoById,bySection]);
 const current=secs.find(s=>s.id===sel);
 const currentTitle=isPool?POOL_TITLE:(current?.title||"");
 const coverId=isPool?undefined:secPhotos(sel).find(p=>!p.hidden)?.id;
 const metaIssues=useMemo(()=>metadataIssues(photos),[photos]);
 const flagged=useMemo(()=>photos.filter(p=>metaIssues.has(p.id)),[photos,metaIssues]);
 const visible=useMemo(()=>{
   const q=query.trim().toLowerCase();
   let list=basePhotos.filter(p=>{
     if(filter==="favorites"&&!p.favorite)return false;
     if(filter==="hidden"&&!p.hidden)return false;
     if(filter==="visible"&&p.hidden)return false;
     if(filter==="flagged"&&!metaIssues.has(p.id))return false;
     return !q||(p.caption+" "+p.location).toLowerCase().includes(q)});
   return sortPhotos(list,sortBy)},[basePhotos,filter,query,sortBy,metaIssues]);
 const selPhotos=useMemo(()=>photos.filter(p=>selected.has(p.id)),[photos,selected]);
 const locationOptions:LocationOption[]=useMemo(()=>{
   const byKey=new Map<string,LocationOption>();
   for(const raw of [...photos.map(p=>p.location),...pending.map(p=>p.location)]){
     const name=(raw||"").trim();if(!name)continue;
     const key=foldLoc(name);const hit=byKey.get(key);
     if(hit)hit.count++;else byKey.set(key,{name,count:1})}
   return [...byKey.values()]},[photos,pending]);

 /* ---------- edit (rearrange) mode ---------- */
 function draftSnapshot(){
   const dp:Record<string,string[]>={[POOL_ID]:poolPhotos.map(p=>p.id)};
   secs.forEach(s=>dp[s.id]=secPhotos(s.id).map(p=>p.id));
   return {secs:secs.map(s=>s.id),photos:dp}}
 function enterEdit(keepSel=false){
   setQuery("");setFilter("all");setSortBy("manual");
   if(!keepSel)setSelected(new Set());
   const snap=draftSnapshot();
   draftSecsRef.current=snap.secs;draftPhotosRef.current=snap.photos;
   setDraftSecs(snap.secs);setDraftPhotos(snap.photos);setMode("edit")}
 function cancelEdit(){setDraftSecs(null);setDraftPhotos(null);setMode("normal");say("Rearranging cancelled")}
 async function saveDraft(snap:{secs:string[];photos:Record<string,string[]>}){
   const ds=draftSecsRef.current,dp=draftPhotosRef.current;
   if(!ds||!dp)return false;
   const secChanged=ds.join()!==snap.secs.join();
   const changedLists=[POOL_ID,...snap.secs]
     .filter(id=>(dp[id]||[]).join()!==(snap.photos[id]||[]).join());
   if(secChanged){if(!await act("reorderSections",{sections:ds.map((id,i)=>({id,sort:i}))},""))return false}
   for(const listId of changedLists){
     if(!await act("reorderPhotos",{photos:(dp[listId]||[])
       .map((id,i)=>({id,sort:i,sectionId:toSectionId(listId)}))},""))return false}
   return secChanged||changedLists.length>0}
 async function doneEdit(){
   if(!draftSecsRef.current||!draftPhotosRef.current){setMode("normal");return}
   const changed=await saveDraft(draftSnapshot());
   setDraftSecs(null);setDraftPhotos(null);
   draftSecsRef.current=null;draftPhotosRef.current=null;setMode("normal");
   say(changed?"Order saved":"No changes")}
 function confirmApplySort(){
   const all=secPhotos(sel);
   if(sortBy==="manual"||all.length<2)return;
   const label=sortLabel(sortBy).toLowerCase();
   setConfirmDlg({title:`Apply ${label} sort to ${currentTitle}?`,
     body:`This replaces the manual order of all ${all.length} photos in `+
       `${currentTitle} with ${label} order${isPool?"":", so the first photo (the section cover) may change"}. `+
       `Viewing a sort never changes anything by itself — this does, and Undo is offered right after.`,
     label:"Apply sort",danger:false,
     run:()=>{void (async()=>{
       const snap=draftSnapshot();
       const sorted=sortPhotos(secPhotos(sel),sortBy);
       const d=await act("reorderPhotos",{photos:sorted.map((ph,i)=>(
         {id:ph.id,sort:i,sectionId:toSectionId(sel)}))},
         `${currentTitle} sorted by ${label}`);
       if(d){offerMoveUndo(snap,`Sorted ${currentTitle} by ${label}`);
         setSortBy("manual")}})()}})}
 function offerMoveUndo(snap:{secs:string[];photos:Record<string,string[]>},label:string){
   clearTimeout(moveUndoTimer.current);
   setMoveUndo({...snap,label});
   moveUndoTimer.current=setTimeout(()=>setMoveUndo(null),12000)}
 async function doMoveUndo(){if(!moveUndo)return;const u=moveUndo;setMoveUndo(null);
   // Restore exact pre-drag lists/order in Neon.
   draftSecsRef.current=u.secs;draftPhotosRef.current=u.photos;
   const now=draftSnapshot();
   // saveDraft diffs draft vs snapshot arg; here draft=target, arg=current
   await saveDraft(now);
   draftSecsRef.current=null;draftPhotosRef.current=null;
   setDraftSecs(null);setDraftPhotos(null);setMode("normal");
   say("Move undone")}
 const captureFlip=(kind:string)=>{
   const map=kind==="photo"?photoEls.current:secEls.current;const rects=new Map<string,DOMRect>();
   map.forEach((el,id)=>rects.set(id,el.getBoundingClientRect()));flipRef.current={kind,rects}};
 useIso(()=>{
   const f=flipRef.current;if(!f)return;flipRef.current=null;
   if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
   const map=f.kind==="photo"?photoEls.current:secEls.current;
   map.forEach((el,id)=>{const old=f.rects.get(id);if(!old)return;
     const now=el.getBoundingClientRect();const dx=old.left-now.left,dy=old.top-now.top;
     if(dx||dy){el.getAnimations().forEach(a=>a.cancel());
       el.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:"none"}],
       {duration:240,easing:"cubic-bezier(.22,1,.36,1)"})}})});
 function moveDraft(kind:string,id:string,toIndex:number,ids:string[]=[id]){
   if(kind==="photo"&&draftPhotosRef.current){
     const cur=selRef.current;
     const orig=[...(draftPhotosRef.current[cur]||[])];
     const group=orig.filter(x=>ids.includes(x));
     if(!group.length)return;
     const rest=orig.filter(x=>!ids.includes(x));
     const at=Math.max(0,Math.min(rest.length,toIndex-(orig.indexOf(id)<toIndex?group.length-1:0)));
     const list=[...rest.slice(0,at),...group,...rest.slice(at)];
     if(list.join()===orig.join())return;captureFlip("photo");
     const next={...draftPhotosRef.current,[cur]:list};
     draftPhotosRef.current=next;setDraftPhotos(next);
   }else if(kind==="section"&&draftSecsRef.current){
     const list=[...draftSecsRef.current];const a=list.indexOf(id);
     if(a<0||a===toIndex)return;captureFlip("section");
     list.splice(a,1);list.splice(toIndex,0,id);
     draftSecsRef.current=list;setDraftSecs(list)}}
 // Dragging a photo onto a section / pool card in the list moves it to that
 // list (appended) and opens the list so it can be positioned in the grid.
 // Nothing persists until Done; Cancel reverts every list.
 function transferDraft(photoId:string,target:string,ids:string[]=[photoId]){
   const dp=draftPhotosRef.current;if(!dp)return;
   const from=selRef.current;if(from===target)return;
   const group=(dp[from]||[]).filter(x=>ids.includes(x));
   if(!group.length)return;
   const next={...dp,
     [from]:(dp[from]||[]).filter(x=>!ids.includes(x)),
     [target]:[...(dp[target]||[]).filter(x=>!ids.includes(x)),...group]};
   draftPhotosRef.current=next;setDraftPhotos(next);
   selRef.current=target;setSel(target);setDropTarget(null);
   flipRef.current=null}
 async function movePhotoTo(photoId:string,target:string){
   const snap=draftSnapshot();
   draftSecsRef.current=snap.secs;draftPhotosRef.current=snap.photos;
   setDraftSecs(snap.secs);setDraftPhotos(snap.photos);setMode("edit");
   transferDraft(photoId,target,[photoId]);
   const changed=await saveDraft(snap);
   setDraftSecs(null);setDraftPhotos(null);
   draftSecsRef.current=null;draftPhotosRef.current=null;setMode("normal");
   if(changed){offerMoveUndo(snap,`Moved photo to ${listTitle(target)}`);
     say(`Moved to ${listTitle(target)}`)}}
 function startDrag(kind:string,id:string,img:string,title:string,e:React.PointerEvent,
   opts?:{handle?:boolean;rectEl?:HTMLElement|null;ghostW?:number;ghostH?:number}){
   if(e.pointerType==="mouse"&&e.button!==0)return;
   const el=opts?.rectEl||(e.currentTarget as HTMLElement);
   const r=el.getBoundingClientRect();
   const ghostW=opts?.ghostW??r.width;
   const grabX=Math.min(e.clientX-r.left,Math.max(24,ghostW-24)),grabY=e.clientY-r.top;
   const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
   // Dragging a selected photo drags the whole selection with it.
   const ids=kind==="photo"&&selected.has(id)&&selected.size>1
     ?secPhotos(selRef.current).map(x=>x.id).filter(x=>selected.has(x)):[id];
   const auto=mode!=="edit"; // drag from any mode; drop saves, no Done needed
   const snap=draftSnapshot();
   const fromList=selRef.current;
   const wasCover=kind==="photo"&&ids.includes(secPhotos(fromList).find(x=>!x.hidden)?.id||"");
   const st={active:false,cancelled:false,sx:e.clientX,sy:e.clientY,timer:0 as any,raf:0,
     tx:e.clientX-grabX,ty:e.clientY-grabY,cx:e.clientX-grabX,cy:e.clientY-grabY,
     lx:e.clientX,ly:e.clientY,
     rects:new Map<string,DOMRect>(),secRects:new Map<string,DOMRect>(),
     secCenters:new Map<string,number>(),
     secBounds:null as null|{left:number;right:number;top:number;bottom:number},
     rectsDirty:true,lastSwap:0,hoverTarget:null as string|null,hoverTimer:0 as any};
   const layoutRect=(node:HTMLElement)=>{
     const r=node.getBoundingClientRect();
     // Only animated tiles carry a transform; asking every tile for its
     // computed style after each swap forced layout and made drags stutter.
     if(!node.getAnimations().some(a=>a.playState==="running"))return r;
     const t=getComputedStyle(node).transform;
     if(!t||t==="none")return r;
     const m=t.match(/matrix\(([^)]+)\)/);if(!m)return r;
     const parts=m[1].split(",").map(Number);
     const tx=parts[4]||0,ty=parts[5]||0;
     return new DOMRect(r.left-tx,r.top-ty,r.width,r.height)};
   const captureRects=()=>{
     st.rects.clear();st.secRects.clear();
     if(kind==="photo"){
       photoEls.current.forEach((node,tid)=>st.rects.set(tid,layoutRect(node)));
       secEls.current.forEach((node,tid)=>st.secRects.set(tid,layoutRect(node)));
     }else{
       secEls.current.forEach((node,tid)=>{if(tid!==POOL_ID)
         st.rects.set(tid,layoutRect(node))});
       // Document-coordinate reference frame for section rows: entering
       // rearrange mode shrinks the page and the browser clamps scroll,
       // so viewport rects shift mid-drag and swaps oscillated. Doc
       // centers are immune to scroll and to the rows reordering.
       st.secCenters.clear();
       let top=Infinity,bottom=-Infinity,left=Infinity,right=-Infinity;
       st.rects.forEach((b,tid)=>{
         st.secCenters.set(tid,b.top+scrollY+b.height/2);
         top=Math.min(top,b.top+scrollY);bottom=Math.max(bottom,b.bottom+scrollY);
         left=Math.min(left,b.left+scrollX);right=Math.max(right,b.right+scrollX)});
       if(st.rects.size)st.secBounds={left,right,top,bottom};
     }
     st.rectsDirty=false};
   let lastTick=0,tiltNow=1.5;
   const tick=(now:number)=>{if(!st.active)return;
     const dt=lastTick?Math.min(50,now-lastTick):16;lastTick=now;
     const k=reduced?1:1-Math.exp(-dt/55);
     const px=st.cx;st.cx+=(st.tx-st.cx)*k;st.cy+=(st.ty-st.cy)*k;
     const tiltTarget=reduced?0:
       Math.max(-3.5,Math.min(3.5,(st.cx-px)*.45))+1.5;
     tiltNow+=(tiltTarget-tiltNow)*(reduced?1:1-Math.exp(-dt/90));
     const g=ghostRef.current;
     if(g)g.style.transform=
       `translate3d(${st.cx}px,${st.cy}px,0) rotate(${tiltNow}deg) scale(1.04)`;
     // Edge auto-scroll runs every frame, so holding still at the edge
     // keeps scrolling at a steady, distance-based speed.
     const edge=90;
     if(st.ly<edge||st.ly>innerHeight-edge){
       const depth=st.ly<edge?edge-st.ly:st.ly-(innerHeight-edge);
       const dir=st.ly<edge?-1:1;
       window.scrollBy(0,dir*Math.min(18,depth*.22)*(dt/16));
       st.rectsDirty=true}
     st.raf=requestAnimationFrame(tick)};
   const activate=(x:number,y:number)=>{if(st.active)return;st.active=true;
     clearTimeout(longPress.current);
     (navigator as any).vibrate?.(12);
     if(auto){ // enter rearrange draft silently, keep selection for group drag
       draftSecsRef.current=snap.secs;draftPhotosRef.current=snap.photos;
       setDraftSecs(snap.secs);setDraftPhotos(snap.photos);
       setQuery("");setFilter("all");setSortBy("manual");setMode("edit")}
     st.tx=st.cx=x-grabX;st.ty=st.cy=y-grabY;captureRects();
     // Entering rearrange mode re-renders and shifts the grid; recapture
     // hit rects once that layout lands or swaps aim at stale positions.
     requestAnimationFrame(()=>requestAnimationFrame(()=>{
       if(st.active)captureRects()}));
     document.body.classList.add("is-dragging");
     setDrag({kind,id,ids,x:st.cx,y:st.cy,w:ghostW,
       h:opts?.ghostH??(kind==="photo"?r.width*0.82:r.height),img,
       title:ids.length>1?`${ids.length} photos`:title});
     lastTick=0;tiltNow=1.5;st.raf=requestAnimationFrame(tick)};
   if(e.pointerType!=="mouse")st.timer=setTimeout(()=>activate(e.clientX,e.clientY),160);
   const revert=()=>{
     draftSecsRef.current=snap.secs;draftPhotosRef.current=snap.photos;
     setDraftSecs(snap.secs);setDraftPhotos(snap.photos);
     selRef.current=fromList;setSel(fromList);flipRef.current=null};
   const onKey=(ev:KeyboardEvent)=>{
     if(ev.key==="Escape"&&st.active){st.cancelled=true;finish()}};
   const move=(ev:PointerEvent)=>{
     const pvx=st.lx,pvy=st.ly;
     st.lx=ev.clientX;st.ly=ev.clientY;
     if(!st.active){
       // Dragging by the three-bar handle starts at once (touch too —
       // the handle has touch-action:none, so it never scrolls instead).
       if(opts?.handle&&Math.hypot(ev.clientX-st.sx,ev.clientY-st.sy)>5)activate(ev.clientX,ev.clientY);
       else if(e.pointerType==="mouse"&&Math.hypot(ev.clientX-st.sx,ev.clientY-st.sy)>7)activate(ev.clientX,ev.clientY);
       else if(e.pointerType!=="mouse"&&Math.hypot(ev.clientX-st.sx,ev.clientY-st.sy)>18){clearTimeout(st.timer);cleanup();return}
       else return}
     ev.preventDefault();
     st.tx=ev.clientX-grabX;st.ty=ev.clientY-grabY;
     if(st.rectsDirty&&kind!=="section")captureRects();
     if(kind==="photo"){
       let hover:string|null=null;
       st.secRects.forEach((b,tid)=>{if(tid!==selRef.current&&
         ev.clientX>b.left-16&&ev.clientX<b.right+16&&
         ev.clientY>b.top-10&&ev.clientY<b.bottom+10)hover=tid});
       if(hover!==st.hoverTarget){
         clearTimeout(st.hoverTimer);st.hoverTarget=hover;setDropTarget(hover);
         if(hover){const target=hover;
           st.hoverTimer=setTimeout(()=>{if(st.active&&st.hoverTarget===target){
             st.hoverTarget=null;transferDraft(id,target,ids);st.rectsDirty=true;
             st.lastSwap=performance.now()}},350)}}
       if(hover)return;
     }
     const list=kind==="photo"?(draftPhotosRef.current?.[selRef.current]||[]):(draftSecsRef.current||[]);
     if(kind==="section"){
       // Vertical rows: target slot = how many other rows' centers the
       // pointer has passed. Stable with unequal row heights (a hidden
       // row is taller), where hover-swap oscillated back and forth.
       if(!st.secCenters.size)captureRects();
       const pointerDocY=ev.clientY+scrollY;
       const others=[...st.secCenters.entries()].filter(([tid])=>tid!==id)
         .sort((a,b)=>a[1]-b[1]);
       const toIndex=others.filter(([,cy])=>pointerDocY>cy).length;
       if(toIndex!==list.indexOf(id)){
         const now=performance.now();
         if(now-st.lastSwap<90)return;
         st.lastSwap=now;moveDraft(kind,id,toIndex,ids)}
       return}
     st.rects.forEach((b,tid)=>{if(ids.includes(tid))return;
       if(ev.clientX>b.left-12&&ev.clientX<b.right+12&&
          ev.clientY>b.top-12&&ev.clientY<b.bottom+12){
         const cx=b.left+b.width/2,cy=b.top+b.height/2;
         const wide=b.width>b.height*3; // list row: vertical crossing only
         const past=wide
           ?((ev.clientY>pvy&&ev.clientY>cy)||(ev.clientY<pvy&&ev.clientY<cy))
           :((ev.clientX>pvx&&ev.clientX>cx)||(ev.clientX<pvx&&ev.clientX<cx)||
             (ev.clientY>pvy&&ev.clientY>cy)||(ev.clientY<pvy&&ev.clientY<cy));
         if(!past)return;
         const now=performance.now();
         if(now-st.lastSwap<70)return;
         st.lastSwap=now;moveDraft(kind,id,list.indexOf(tid),ids);
         st.rectsDirty=true}})};
   const finish=async()=>{
     clearTimeout(st.timer);clearTimeout(st.hoverTimer);
     setDropTarget(null);cleanup();
     if(!st.active)return;
     suppressClick.current=Date.now();setDrag(null);
     // Dropped outside the grid and section list (or Esc): cancel the drag.
     let inside=false;
     // Forgiving drop: releasing near (not just exactly on) the grid or
     // section list still counts; only a drop well away cancels.
     st.secRects.forEach(b=>{if(st.lx>b.left-56&&st.lx<b.right+56&&st.ly>b.top-56&&st.ly<b.bottom+56)inside=true});
     st.rects.forEach(b=>{if(st.lx>b.left-56&&st.lx<b.right+56&&st.ly>b.top-56&&st.ly<b.bottom+56)inside=true});
     if(kind==="section"&&st.secBounds){
       const px=st.lx+scrollX,py=st.ly+scrollY,b=st.secBounds;
       inside=px>b.left-64&&px<b.right+64&&py>b.top-72&&py<b.bottom+72}
     // Released over a section card before the hover timer fired:
    // that is still a drop — transfer now, don't discard the move.
    if(kind==="photo"&&!st.cancelled){
      let dropSec:string|null=null;
      st.secRects.forEach((b,tid)=>{if(st.lx>b.left-16&&st.lx<b.right+16&&st.ly>b.top-10&&st.ly<b.bottom+10)dropSec=tid});
      if(dropSec&&dropSec!==selRef.current)transferDraft(id,dropSec,ids)}
    if(st.cancelled||!inside){
       revert();
       if(auto){setDraftSecs(null);setDraftPhotos(null);
         draftSecsRef.current=null;draftPhotosRef.current=null;setMode("normal")}
       say("Drag cancelled");return}
     // Persist on drop (optimistic: draft already shows the result).
     const changed=await saveDraft(snap);
     if(auto){setDraftSecs(null);setDraftPhotos(null);
       draftSecsRef.current=null;draftPhotosRef.current=null;setMode("normal");
       if(selected.size)clearSel()}
     if(changed){
       const dest=selRef.current;
       let label=kind==="section"?`Moved ${title} in the chapter order`
         :dest!==fromList?`Moved ${ids.length>1?ids.length+" photos":title} to ${listTitle(dest)}`
         :`Reordered ${ids.length>1?ids.length+" photos":title} in ${listTitle(dest)}`;
       if(wasCover&&dest!==fromList){
         const next=secPhotos(fromList).find(x=>!x.hidden&&!ids.includes(x.id));
         if(next)label+=` — ${listTitle(fromList)} cover is now ${next.caption||"the next photo"}`}
       offerMoveUndo(snap,label);say(label)}
   };
   const cleanup=()=>{cancelAnimationFrame(st.raf);
     document.body.classList.remove("is-dragging");
     window.removeEventListener("pointermove",move);
     window.removeEventListener("pointerup",finish);
     window.removeEventListener("pointercancel",finish);
     window.removeEventListener("keydown",onKey)};
   window.addEventListener("pointermove",move,{passive:false});
   window.addEventListener("pointerup",finish);
   window.addEventListener("pointercancel",finish);
   window.addEventListener("keydown",onKey)}

 /* ---------- select mode ---------- */
 function togglePick(p:Photo,e?:React.MouseEvent){
   const next=new Set(selected);
   if(e?.shiftKey&&lastPick.current){
     const ids=visible.map(x=>x.id);const a=ids.indexOf(lastPick.current),b=ids.indexOf(p.id);
     if(a>=0&&b>=0){const[lo,hi]=a<b?[a,b]:[b,a];
       ids.slice(lo,hi+1).forEach(id=>next.add(id));setSelected(next);return}}
   next.has(p.id)?next.delete(p.id):next.add(p.id);
   lastPick.current=p.id;setSelected(next)}
 function paintPick(p:Photo){
   if(!paint.current?.on)return;
   // Capture now: the updater can run after pointerup nulls paint.
   const add=paint.current.add;
   setSelected(prev=>{const n=new Set(prev);
     add?n.add(p.id):n.delete(p.id);return n})}
 // Drag to multiselect: press a checkbox (or an unselected tile in Select
 // mode) and drag across tiles. Works for mouse, touch and pen - tiles
 // under the pointer are found with elementFromPoint, since pointerenter
 // never fires for touch. Dragging a selected photo itself still moves
 // the whole selection (startDrag), so select-then-drop is one flow.
 function startPaint(p:Photo,e:React.PointerEvent){
   if(e.pointerType==="mouse"&&e.button!==0)return;
   const add=!selected.has(p.id);paint.current={on:true,add};
   togglePick(p,e as any);if(mode==="normal")setMode("select");
   const move=(ev:PointerEvent)=>{
     if(!paint.current?.on)return;ev.preventDefault();
     const el=document.elementFromPoint(ev.clientX,ev.clientY)
       ?.closest("[data-photo-id]") as HTMLElement|null;
     const id=el?.dataset.photoId;if(!id)return;
     setSelected(prev=>{if(add===prev.has(id))return prev;
       const n=new Set(prev);add?n.add(id):n.delete(id);return n})};
   const up=()=>{paint.current=null;
     window.removeEventListener("pointermove",move);
     window.removeEventListener("pointerup",up);
     window.removeEventListener("pointercancel",up)};
   window.addEventListener("pointermove",move,{passive:false});
   window.addEventListener("pointerup",up);
   window.addEventListener("pointercancel",up)}
 // Clear means everything: selection in every section, the shift-click
 // anchor, and any in-progress paint-select (releasing the pointer
 // outside the grid used to leave painting on, so moving the mouse back
 // across the grid silently re-selected photos after Clear).
 const clearSel=()=>{setSelected(new Set());lastPick.current=null;paint.current=null};
 useEffect(()=>{
   const stop=()=>{paint.current=null};
   addEventListener("pointerup",stop);addEventListener("pointercancel",stop);
   return ()=>{removeEventListener("pointerup",stop);
     removeEventListener("pointercancel",stop)}},[]);

 /* ---------- copy / paste ---------- */
 function copyPhotos(list:Photo[]){
   if(!list.length)return;
   setClip(list.map(p=>p.id));
   say(`Copied ${list.length} photo${list.length>1?"s":""} — open a section or the ${POOL_TITLE} and paste`)}
 async function pastePhotos(){
   if(!clip?.length||busy)return;
   if(mode==="edit"){say("Finish rearranging first (Done or Cancel), then paste");return}
   const before=new Set(photos.map(p=>p.id));
   const d=await act("duplicatePhotos",
     {ids:clip,targetSectionId:toSectionId(sel),keepCaption:true},
     `Pasted ${clip.length} photo${clip.length>1?"s":""} into ${currentTitle}`);
   if(d){const fresh=d.photos.filter((p:Photo)=>!before.has(p.id));
     if(fresh.length){setSelected(new Set(fresh.map((p:Photo)=>p.id)));
       setMode("select");lastPick.current=fresh[0].id}}}
 useEffect(()=>{
   const h=(e:KeyboardEvent)=>{
     if(!(e.metaKey||e.ctrlKey)||e.altKey)return;
     const t=e.target as HTMLElement|null;
     if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable))return;
     const key=e.key.toLowerCase();
     if(key==="c"){
       if(window.getSelection()?.toString())return; // real text copy wins
       const list=selected.size?selPhotos
         :modal?[modal]
         :focusId?photos.filter(p=>p.id===focusId):[];
       if(list.length){e.preventDefault();copyPhotos(list)}}
     if(key==="v"&&clip?.length){e.preventDefault();void pastePhotos()}};
   window.addEventListener("keydown",h);
   return()=>window.removeEventListener("keydown",h)});

 /* ---------- bulk + undo ---------- */
 function offerUndo(deleted:Photo[],label:string){
   clearTimeout(undoTimer.current);setUndo({photos:deleted,label});
   undoTimer.current=setTimeout(()=>setUndo(null),12000)}
 function deletePhotos(list:Photo[]){
   if(!list.length)return;
   setConfirmDlg({title:`Delete ${list.length} photo${list.length>1?"s":""}?`,
     body:"You can undo for a few seconds after deleting.",label:"Delete",
     run:()=>{void reallyDeletePhotos(list)}})}
 async function reallyDeletePhotos(list:Photo[]){
   const d=await act("bulkDelete",{ids:list.map(p=>p.id)},"");
   if(d){offerUndo(list,`${list.length} photo${list.length>1?"s":""} deleted`);
     setSelected(prev=>{const n=new Set(prev);list.forEach(p=>n.delete(p.id));return n});
     setModal(null)}}
 async function doUndo(){if(!undo)return;const u=undo;setUndo(null);
   await act("restorePhotos",{photos:u.photos},"Restored")}
 async function download(list:Photo[]){
   let ok=0;
   for(const p of list){
     try{const r=await fetch(p.url);if(!r.ok)throw 0;const blob=await r.blob();
       const a=document.createElement("a");a.href=URL.createObjectURL(blob);
       a.download=((p.caption||"photo").replace(/[^\w\- ]+/g,"").trim()||"photo")+".jpg";
       a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);ok++}
     catch{window.open(p.url,"_blank")}}
   say(ok?`Downloading ${ok} photo${ok>1?"s":""}`:"Opened originals in new tabs")}

 /* ---------- upload / sections ---------- */
 const [uploading,setUploading]=useState(false);
 const patchPending=(id:string,patch:Partial<Pending>)=>
   setPending(q=>q.map(x=>x.id===id?{...x,...patch}:x));
 function pickFiles(files:FileList|File[]){
   const imgs=Array.from(files).filter(f=>f.type.startsWith("image/"));
   if(!imgs.length){say("Those weren't image files");return}
   // Lightroom-style import preview: nothing uploads until Import is
   // pressed, and only checked photos go. A file already in the queue
   // (same name, size and modified time) starts unchecked as a likely
   // duplicate; she can still check it back on.
   const key=(f:File)=>f.name+"|"+f.size+"|"+f.lastModified;
   const seen=new Set(pending.map(x=>key(x.file)));
   const added=imgs.map(f=>{
     const duplicate=seen.has(key(f)); seen.add(key(f));
     return {id:crypto.randomUUID(),file:f,url:URL.createObjectURL(f),
       caption:f.name.replace(/\.[^.]+$/,"").replace(/[-_]+/g," "),
       location:isPool?"":(current?.title||""),
       status:"waiting" as PendingStatus,progress:0,error:"",uploadedUrl:"",
       note:"",checked:!duplicate,duplicate}});
   setPending(p=>[...p,...added]);
   setImportFocus(cur=>cur||added[0]?.id||"");
   const dupes=added.filter(x=>x.duplicate).length;
   say(imgs.length+" photo"+(imgs.length>1?"s":"")+" in import preview — "+
     "uncheck any you don't want, then Import"+
     (dupes?` (${dupes} likely duplicate${dupes>1?"s":""} unchecked)`:""))}
 const togglePending=(item:Pending,index:number,shift:boolean)=>{
   const next=!item.checked;
   setPending(q=>q.map((x,i)=>{
     if(shift&&importAnchor.current>=0&&
       i>=Math.min(importAnchor.current,index)&&
       i<=Math.max(importAnchor.current,index)&&x.status!=="done")
       return {...x,checked:next};
     return x.id===item.id?{...x,checked:next}:x}));
   importAnchor.current=index; setImportFocus(item.id)};
 const clearPending=()=>{
   pending.forEach(x=>URL.revokeObjectURL(x.url));
   setPending([]);setImportFocus("");importAnchor.current=-1};
 // Uploads run one photo at a time: each is shrunk in the browser to
 // under the server body limit, sent straight to Blob storage, then
 // recorded. A failure marks that one photo and the rest keep going —
 // failed photos stay in the list with a Retry button. Retrying reuses
 // the same photo id (and the already-uploaded file, if it got that far),
 // so it can't create duplicates.
 async function runUploads(items:Pending[]){
   if(!sel){say("Pick a section first");return}
   if(uploading||!items.length)return;
   setUploading(true);setBusy(true);
   const sectionId=toSectionId(sel);const title=currentTitle;const pool=isPool;
   let done=0;let failed=0;
   for(const item of items){
     try{
       let url=item.uploadedUrl;
       if(!url){
         patchPending(item.id,{status:"shrinking",progress:0,error:""});
         const prepared=await prepareImageForUpload(item.file);
         patchPending(item.id,{status:"uploading",
           note:prepared.resized
             ?`Shrunk from ${(prepared.originalBytes/1e6).toFixed(1)} MB to ${(prepared.file.size/1e6).toFixed(1)} MB for upload`
             :""});
         url=await uploadPhotoFile(prepared.file,
           percent=>patchPending(item.id,{progress:percent}));
         patchPending(item.id,{uploadedUrl:url,progress:100});
       }
       patchPending(item.id,{status:"adding"});
       const r=await fetch("/api/admin/content",{method:"POST",
         headers:{"content-type":"application/json"},
         body:JSON.stringify({action:"addPhoto",payload:{id:item.id,
           sectionId,url,caption:item.caption,location:item.location,
           date:"",sort:Date.now()%1000000+done}})});
       const d=await readJsonSafe(r);
       if(!r.ok||!d)throw new Error(friendlyHttpError(r.status,d?.error));
       setData(d);
       patchPending(item.id,{status:"done",error:""});
       done++;
     }catch(e){
       failed++;
       patchPending(item.id,{status:"error",
         error:e instanceof Error?e.message:"Upload failed. Please retry."});
     }
   }
   setUploading(false);setBusy(false);
   await loadAdmin();
   // Clear the ones that made it; failures stay for retry.
   setPending(q=>q.filter(x=>x.status!=="done"));
   if(done&&!failed)
     say(done+" photo"+(done>1?"s":"")+" added to "+title+
       (pool?" — not shown on the site":""));
   else if(done&&failed)
     say(done+" added, "+failed+" failed — retry the failed one"+(failed>1?"s":"")+" below");
   else if(failed)
     say("Upload failed — see the note under the photo, then retry");
 }
 const savePending=()=>{
   const chosen=pending.filter(p=>p.checked&&p.status!=="done");
   if(!chosen.length){say("No photos checked — check at least one to import");return}
   runUploads(chosen)};
 const retryPending=(item:Pending)=>runUploads([item]);
 async function createSection(){
   const t=newTitle.trim();if(!t){say("Type a section name first");return}
   const id=t.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+(Date.now()%10000);
   if(await act("createSection",{id,title:t,subtitle:"",sort:secs.length},"Section “"+t+"” created")){
     setNewTitle("");setSel(id)}}

 function confirmDeleteSection(sec:Sec){
   const list=secPhotos(sec.id);
   setSecMenu(null);
   setConfirmDlg({title:`Delete “${sec.title}”?`,
     body:list.length
       ?`This deletes the section. Its ${list.length} photo${list.length===1?"":"s"} move to the ${POOL_TITLE} — kept private, not shown on the site, and ready to drag into another section.`
       :"This deletes the empty section. This can't be undone.",
     label:"Delete section",run:()=>{void (async()=>{
       const d=await act("deleteSection",{id:sec.id},list.length
         ?`Section deleted — ${list.length} photo${list.length===1?"":"s"} moved to the ${POOL_TITLE}`
         :"Section deleted");
       if(d)setSel(list.length?POOL_ID:(d.sections[0]?.id||""))})()}})}
 const previewUrl=(sec:Sec)=>`/admin/preview?section=${encodeURIComponent(sec.id)}`;
 async function toggleSectionHidden(sec:Sec){
   setSecMenu(null);
   await act("setSectionHidden",{id:sec.id,hidden:!sec.hidden},
     sec.hidden?`“${sec.title}” is shown on the site again`
       :`“${sec.title}” hidden — its photos stay here, off the public site`)}
 function openSecMenu(sec:Sec,x:number,y:number){
   setSel(sec.id);
   setSecMenu({id:sec.id,
     x:Math.max(8,Math.min(x,innerWidth-228)),
     y:Math.max(8,Math.min(y,innerHeight-196))})}

 /* ---------- command palette / batch rename / duplicates ---------- */
 const renameTargets:Photo[]=renameScope==="selected"&&selected.size
   ?selPhotos:renameScope==="section"?secPhotos(sel):visible;
 const renderPattern=(pattern:string,photo:Photo,i:number)=>{
   const chapter=photo.sectionId?listTitle(photo.sectionId):POOL_TITLE;
   return pattern
     .replace(/\{n:(\d+)\}/g,(_m,w)=>String(i+1).padStart(Number(w),"0"))
     .replace(/\{n\}/g,String(i+1))
     .replace(/\{chapter\}/gi,chapter)
     .replace(/\{caption\}/gi,photo.caption||"Untitled")
     .replace(/\{location\}/gi,photo.location||"")
     .replace(/\s+/g," ").trim()};
 const renamePreview=useMemo(()=>renameBatchOpen
   ?renameTargets.map((photo,i)=>({photo,next:renderPattern(renamePattern,photo,i)}))
   :[],[renameBatchOpen,renameTargets,renamePattern]);
 async function applyBatchRename(){
   const items=renamePreview.filter(x=>x.next&&x.next!==x.photo.caption)
     .map(x=>({id:x.photo.id,caption:x.next}));
   if(!items.length){say("Nothing would change with that pattern");return}
   if(await act("bulkRename",{items},
     `Renamed ${items.length} photo${items.length>1?"s":""}`))
     setRenameBatchOpen(false)}
 // Duplicate groups: same underlying image file (id embedded in the URL),
 // else same caption + location, else same caption. Review only — this
 // never deletes anything by itself.
 const fileKey=(url:string)=>{
   const m=url.match(/([0-9a-f]{6,}_[0-9a-f]{16,})/i)||url.match(/\/([^/?#]+\.(?:jpe?g|png|webp|avif))/i);
   return m?m[1].toLowerCase():url.split("?")[0].toLowerCase()};
 type DupeGroup={reason:string;photos:Photo[]};
 const dupeGroups:DupeGroup[]=(()=>{
   const groups:DupeGroup[]=[];const seen=new Set<string>();
   const collect=(reason:string,keyOf:(x:Photo)=>string)=>{
     const byKey=new Map<string,Photo[]>();
     photos.forEach(x=>{const k=keyOf(x);if(!k)return;
       byKey.set(k,[...(byKey.get(k)||[]),x])});
     byKey.forEach(list=>{if(list.length<2)return;
       const sig=list.map(x=>x.id).sort().join(",");
       if(seen.has(sig))return;seen.add(sig);
       groups.push({reason,photos:list})})};
   collect("Same image file",x=>fileKey(x.url));
   collect("Same caption and location",x=>{
     const c=(x.caption||"").trim().toLowerCase();
     return c?c+"|"+(x.location||"").trim().toLowerCase():""});
   collect("Same caption",x=>(x.caption||"").trim().toLowerCase());
   return groups})();
 async function checkDupeSizes(){
   const ids=[...new Set(dupeGroups.flatMap(g=>g.photos.map(x=>x.id)))];
   if(!ids.length)return;setDupeChecking(true);
   const out:Record<string,string>={};
   await Promise.all(ids.map(async id=>{
     const photo=photos.find(x=>x.id===id);if(!photo)return;
     try{const r=await fetch(photo.url,{method:"HEAD"});
       const len=r.headers.get("content-length");
       out[id]=len?`${(Number(len)/1024).toFixed(0)} KB`:"size not reported"}
     catch{out[id]="size unavailable"}}));
   setDupeSizes(out);setDupeChecking(false)}
 function selectForReview(list:Photo[]){
   setSelected(new Set(list.map(x=>x.id)));setMode("select");
   setDupeOpen(false);
   say(`${list.length} photos selected for review — nothing deleted`)}
 type PaletteAction={label:string;hint:string;run:()=>void};
 const paletteActions:PaletteAction[]=(()=>{
   const list:PaletteAction[]=[];
   const go=(id:string,title:string)=>list.push({
     label:`Go to ${title}`,hint:"Section",
     run:()=>{if(mode==="edit")cancelEdit();setSel(id)}});
   go(POOL_ID,POOL_TITLE+" (private)");
   secs.forEach(sec=>go(sec.id,sec.title));
   list.push({label:"Find duplicates",hint:"Review only",
     run:()=>setDupeOpen(true)});
   list.push({label:selected.size
       ?`Batch rename ${selected.size} selected photos`:"Batch rename photos",
     hint:"Pattern with numbering",
     run:()=>{setRenameScope(selected.size?"selected":"shown");
       setRenameBatchOpen(true)}});
   if(mode!=="edit")list.push({label:"Rearrange photos and sections",
     hint:"Drag to reorder",run:enterEdit});
   if(mode!=="select")list.push({label:"Select photos",hint:"Bulk actions",
     run:()=>setMode("select")});
   if(mode!=="normal")list.push({label:"Done — back to normal view",
     hint:"Mode",run:()=>{if(mode==="edit")cancelEdit();
       setMode("normal");clearSel()}});
   if(mode==="normal")list.push({
     label:`Add photos to ${currentTitle}`,hint:"Upload",
     run:()=>fileRef.current?.click()});
   if(current&&mode!=="edit"){
     list.push({label:`Rename section ${current.title}`,hint:"Section",
       run:()=>{setRenameVal(current.title);setRenameOpen(true)}});
     list.push({label:`Preview section ${current.title}`,
       hint:current.hidden?"As it would look publicly, stays hidden":"As shown publicly",
       run:()=>{window.open(previewUrl(current),"_blank","noopener")}});
     list.push({label:current.hidden
         ?`Show section ${current.title} on site`
         :`Hide section ${current.title} from site`,
       hint:"Photos stay in the section",
       run:()=>{void toggleSectionHidden(current)}});
     list.push({label:`Delete section ${current.title}`,
       hint:"Photos move to private pool",
       run:()=>confirmDeleteSection(current)})}
   if(selected.size){
     list.push({label:`Copy ${selected.size} selected photos`,hint:"Paste elsewhere",
       run:()=>copyPhotos(selPhotos)});
     list.push({label:`Favorite ${selected.size} selected photos`,hint:"Selected",
       run:()=>{void act("bulkFavorite",{ids:[...selected],favorite:true},"Favorited")}});
     list.push({label:`Hide ${selected.size} selected photos from site`,hint:"Selected",
       run:()=>{void act("bulkHidden",{ids:[...selected],hidden:true},"Hidden from site")}});
     list.push({label:`Download ${selected.size} selected photos`,hint:"Selected",
       run:()=>download(selPhotos)});
     list.push({label:`Delete ${selected.size} selected photos`,
       hint:"Asks first, undo after",run:()=>deletePhotos(selPhotos)});
     list.push({label:"Clear selection",hint:"Selected",run:clearSel})}
   if(clip?.length&&mode!=="edit")list.push({
     label:`Paste ${clip.length} copied photos into ${currentTitle}`,
     hint:"Copy / paste",run:()=>{void pastePhotos()}});
   if(mode!=="edit")SORT_OPTIONS.filter(([v])=>v!==sortBy)
     .forEach(([v,label])=>list.push({
       label:v==="manual"?"Sort photos by manual order"
         :`Sort photos by ${label.toLowerCase()}`,
       hint:"View only — manual order unchanged",
       run:()=>setSortBy(v)}));
   if(query||filter!=="all")list.push({label:"Clear search and filter",
     hint:"Photos",run:()=>{setQuery("");setFilter("all")}});
   list.push({label:"Edit About image and profile settings",
     hint:"Name, title, bio, images",run:openProfile});
   list.push({label:"Refresh messages",hint:"Inbox",
     run:()=>{void loadInquiries();say("Messages refreshed")}});
   list.push({label:"View public site",hint:"Opens home page",
     run:()=>{window.location.href="/"}});
   return list})();
 const paletteFiltered=paletteActions.filter(a=>{
   const q=paletteQuery.trim().toLowerCase();
   return !q||(a.label+" "+a.hint).toLowerCase().includes(q)});
 useEffect(()=>{setPaletteIdx(0)},[paletteQuery,paletteOpen]);
 useEffect(()=>{
   const h=(e:KeyboardEvent)=>{
     if((e.metaKey||e.ctrlKey)&&!e.altKey&&e.key.toLowerCase()==="k"){
       e.preventDefault();
       if(authed){setPaletteQuery("");setPaletteOpen(o=>!o)}}};
   window.addEventListener("keydown",h);
   return()=>window.removeEventListener("keydown",h)},[authed]);

 /* ---------- modal ---------- */
 function openModal(p:Photo,focusCrop=false){setModal(p);setMCap(p.caption||"");setMLoc(p.location||"");
   setMAlt(p.altText||"");setMCamera(p.camera||"");setMExif(p.exif||"");
   setMDate(p.date||"");
   setMSec(p.sectionId??POOL_ID);setMFav(!!p.favorite);setMHid(!!p.hidden);
   setMCrop(photoCrop(p));setCropSpotlight(focusCrop)}
 useEffect(()=>{if(!modal||!cropSpotlight)return;
   const el=document.getElementById("photo-crop-preview");
   if(el){el.scrollIntoView({block:"center",behavior:"smooth"});
     el.focus({preventScroll:true})}
   setCropSpotlight(false)},[modal,cropSpotlight]);
 // Dialogs scroll internally; the page behind them must not. Lock
 // body scroll (compensating for the scrollbar so nothing shifts
 // sideways) whenever any modal is open.
 const anyDialog=!!(modal||profileOpen||pickerFor||bulkEdit||confirmDlg||
   renameBatchOpen||dupeOpen||paletteOpen);
 useEffect(()=>{if(!anyDialog)return;
   const html=document.documentElement,body=document.body;
   const prev={htmlOverflow:html.style.overflow,bodyOverflow:body.style.overflow,
     paddingRight:body.style.paddingRight,overscroll:body.style.overscrollBehavior};
   const bar=innerWidth-html.clientWidth;
   html.style.overflow="hidden";body.style.overflow="hidden";
   body.style.overscrollBehavior="none";
   if(bar>0)body.style.paddingRight=`${bar}px`;
   return ()=>{html.style.overflow=prev.htmlOverflow;
     body.style.overflow=prev.bodyOverflow;
     body.style.paddingRight=prev.paddingRight;
     body.style.overscrollBehavior=prev.overscroll}},[anyDialog]);
 useEffect(()=>{const h=(e:KeyboardEvent)=>{if(e.key==="Escape"){setModal(null);setBulkEdit(false);
     setPickerFor(null);setProfileOpen(false);
   setMoveOpen(false);setSortOpen(false);setConfirmDlg(null);setRenameOpen(false);setSecMenu(null);
   setPaletteOpen(false);setRenameBatchOpen(false);setDupeOpen(false)}};
   window.addEventListener("keydown",h);return()=>window.removeEventListener("keydown",h)},[]);
 async function saveModal(){if(!modal)return;
   const d=await act("updatePhoto",{id:modal.id,caption:mCap,location:mLoc,
     altText:mAlt,camera:mCamera,exif:mExif,
     date:mDate,sectionId:toSectionId(mSec),favorite:mFav,hidden:mHid,
     cropX:mCrop.x,cropY:mCrop.y,cropZoom:mCrop.zoom},
     mSec===POOL_ID&&modal.sectionId?`Moved to the ${POOL_TITLE} — off the site`:"Caption saved");
   if(d)setModal(null)}

 /* Move / Edit / Crop / Cover for one photo. Shown in normal AND select
    mode: tapping a tile used to enter select mode and the Edit button
    vanished, so there was no obvious way to edit that photo. */
 const renderPhotoActions=(photo:Photo,variant:"tile"|"row")=>(
  <span className={variant==="tile"?"tile-bar":"row-actions"}>
   <button type="button" className="tile-btn tile-move"
     aria-label={`Move photo ${photo.caption||"Untitled"} to another section`}
     aria-haspopup="menu" aria-expanded={moveMenu?.id===photo.id}
     onPointerDown={e=>e.stopPropagation()}
     onClick={e=>{e.stopPropagation();
       toggleMoveMenu(photo,e.currentTarget as HTMLElement)}}>
     <MoveIco/><span className="tile-btn-label">Move</span></button>
   <button type="button" className="tile-btn"
     aria-label={`Edit ${photo.caption||"photo"}`}
     onPointerDown={e=>e.stopPropagation()}
     onClick={e=>{e.stopPropagation();openModal(photo)}}>
     <PencilIco/><span className="tile-btn-label">Edit</span></button>
   <button type="button" className="tile-btn"
     aria-label={`Adjust crop for ${photo.caption||"photo"}`}
     onPointerDown={e=>e.stopPropagation()}
     onClick={e=>{e.stopPropagation();openModal(photo,true)}}>
     <CropIco/><span className="tile-btn-label">Crop</span></button>
   {!isPool&&photo.id!==coverId&&<button type="button" className="tile-btn"
     aria-label={`Set ${photo.caption||"photo"} as section cover`}
     onPointerDown={e=>e.stopPropagation()}
     onClick={async e=>{e.stopPropagation();
       await act("setCover",{id:photo.id,sectionId:sel},"Set as section cover")}}>
     <StarIco/><span className="tile-btn-label">Cover</span></button>}
  </span>);

 /* ---------- About / profile settings ---------- */
 function openProfile(){
   setProfileDraft(normalizeProfile(data?.profile??DEFAULT_PROFILE));
   setPickerFor(null);setPickerQuery("");setProfileOpen(true)}
 const patchProfile=(patch:Partial<Profile>)=>
   setProfileDraft(d=>({...d,...patch}));
 function pickProfilePhoto(ph:Photo){
   if(pickerFor==="about")patchProfile({aboutImageUrl:ph.url,
     aboutImagePhotoId:ph.id,aboutCrop:photoCrop(ph)});
   else if(pickerFor==="profile")patchProfile({profileImageUrl:ph.url,
     profileImagePhotoId:ph.id,profileCrop:photoCrop(ph)});
   setPickerFor(null)}
 async function uploadProfileImage(file:File){
   const target=profileUploadFor.current;
   setProfileUploading(target);
   try{
     const prepared=await prepareImageForUpload(file);
     const url=await uploadPhotoFile(prepared.file);
     if(target==="about")patchProfile({aboutImageUrl:url,
       aboutImagePhotoId:"",aboutCrop:DEFAULT_CROP});
     else patchProfile({profileImageUrl:url,profileImagePhotoId:"",
       profileCrop:DEFAULT_CROP});
     say("Image uploaded — press Save profile to publish it");
   }catch(e){say(e instanceof Error?e.message:"Upload failed. Please retry.")}
   setProfileUploading("")}
 const isDefaultProfileImage=
   (profileDraft.profileImageUrl===DEFAULT_PROFILE.profileImageUrl||
    profileDraft.profileImageUrl.startsWith("data:image/"))&&
   !profileDraft.profileImagePhotoId;
 // Empty profileImageUrl falls back to the embedded default in
 // normalizeProfile, so "revert" must set the default explicitly or the
 // preview would show /headshot.svg while the site kept the default.
 const revertProfileImage=()=>patchProfile({
   profileImageUrl:DEFAULT_PROFILE.profileImageUrl,
   profileImagePhotoId:"",profileCrop:DEFAULT_PROFILE.profileCrop});
 const dropProfileImage=(target:"about"|"profile")=>(e:React.DragEvent)=>{
   e.preventDefault();setProfileDrop(null);
   const f=Array.from(e.dataTransfer.files).find(x=>x.type.startsWith("image/"));
   if(!f){say("Drop an image file to change the photo");return}
   profileUploadFor.current=target;void uploadProfileImage(f)};
 const dragProfileImage=(target:"about"|"profile")=>(e:React.DragEvent)=>{
   e.preventDefault();setProfileDrop(target)};
 async function saveProfile(){
   const d=await act("updateProfile",
     {profile:normalizeProfile(profileDraft)},"About / profile saved");
   if(d)setProfileOpen(false)}
 // Picker offers only photos already public (in a shown section, not
 // hidden): pool/hidden photos must never leak onto the About page.
 const pickerPhotos=photos.filter(ph=>ph.sectionId&&!ph.hidden&&
   secs.some(x=>x.id===ph.sectionId&&!x.hidden)&&
   (!pickerQuery.trim()||(ph.caption+" "+ph.location).toLowerCase()
     .includes(pickerQuery.trim().toLowerCase())));

 if(checkingSession) return <div className="admin2"><p className="admin-loading" role="status">Loading your photos…</p></div>;
 if(!authed) return <div className="admin2 admin-login-wrap">
   <form className="admin-login" onSubmit={login}>
     <p className="eyebrow"><a className="brand-home admin-brand" href="/" aria-label="Sabrina Do Photography — home">Sabrina Do Photography</a></p>
     <h1>Photo admin</h1>
     <p className="admin-sub">Log in to add photos and sections.</p>
     <label>Password
       <input type="password" autoFocus autoComplete="current-password"
        value={pw} onChange={e=>setPw(e.target.value)}
         placeholder="Your admin password"/></label>
     <button className="btn-primary" disabled={busy||!pw}>{busy?"Checking…":"Log in"}</button>
     <a className="admin-back" href="/"><ArrowLeftIco/> Back to gallery</a>
   </form>
   {toast&&<div className="toast" role="status">{toast}</div>}
 </div>;

 if(!data) return <div className="admin2"><p className="admin-loading" role="status">Loading your photos…</p></div>;
 return <div data-lenis-prevent className={"admin2"+(mode==="edit"?" editing":"")+(mode==="select"?" select-mode":"")+(mode==="select"&&selected.size?" selecting":"")}>
  <header className="admin-head">
    <div><p className="eyebrow"><a className="brand-home admin-brand" href="/" aria-label="Sabrina Do Photography — home">Sabrina Do Photography</a></p>
      <h1>Photo admin</h1></div>
    <div className="main-actions">
      {mode==="normal"&&<>
        <button className="btn-ghost" onClick={()=>setMode("select")}><SelectIco/> Select</button>
        <button className="btn-primary" onClick={()=>enterEdit()}><RearrangeIco/> Rearrange</button></>}
      {mode==="select"&&<button className="btn-primary" onClick={()=>{setMode("normal");clearSel()}}>Done</button>}
      {mode==="edit"&&<>
        <button className="btn-ghost" onClick={cancelEdit} disabled={busy}>Cancel</button>
        <button className="btn-primary" onClick={doneEdit} disabled={busy}>{busy?"Saving…":"Done"}</button></>}
      <button className="btn-ghost" onClick={()=>{setPaletteQuery("");setPaletteOpen(true)}}
        aria-haspopup="dialog"><SearchIco/> Commands
        <span className="palette-kbd">Ctrl/⌘ K</span></button>
      <button className="btn-ghost" onClick={openProfile}>
        <CoverIco/> About / profile</button>
      <a className="btn-ghost" href="/"><ExternalIco/> View site</a>
      <button className="btn-ghost" onClick={logout}>Log out</button>
    </div>
  </header>

  {mode==="edit"&&<div className="edit-bar">
    <b>Rearranging</b><span>Drag section rows by their three-bar handle
      to change the public chapter order. Drag photos to reorder, or hold a photo over a
      section or the {POOL_TITLE} in the list to move it there
      {typeof window!=="undefined"&&matchMedia("(pointer:coarse)").matches?" — press and hold a photo, then drag":""}.
      Selected photos drag together. Dropping saves right away, with
      Undo; Esc or dropping outside cancels.</span></div>}

  <div className="admin-layout">
   <aside className="admin-side">
    <div className="side-head"><h2>Sections</h2>
      <span>{mode==="edit"?"drag rows to reorder":secs.length+" albums · drag to reorder"}</span></div>
    <div className="sec-list" role="listbox" aria-label="Sections and private pool">
    <div
        ref={el=>{el?secEls.current.set(POOL_ID,el):secEls.current.delete(POOL_ID)}}
        tabIndex={0} role="button" aria-pressed={isPool}
        aria-label={`${POOL_TITLE}, ${poolPhotos.length} unassigned photos, not shown on the site`}
        onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();setSel(POOL_ID)}}}
        className={"sec-card pool-card"+(isPool?" on":"")+(dropTarget===POOL_ID?" drop-hover":"")}
        onClick={()=>{if(Date.now()-suppressClick.current<250)return;setSel(POOL_ID)}}>
        <span className="sec-empty pool-thumb"><LockIco/></span>
        <span className="sec-meta"><b>{POOL_TITLE}</b>
          <small>{dropTarget===POOL_ID&&drag?`Drop to move ${drag.ids.length} here · ${poolPhotos.length} → ${poolPhotos.length+drag.ids.length}`
            :mode==="edit"?"drop photos here to unassign"
            :`${poolPhotos.length} unassigned · off site`}</small></span>
        {isPool&&mode!=="edit"&&<span className="sec-current" aria-hidden="true"><CheckIco/></span>}
      </div>
    {orderedSecs.map(s=>{const ps=secPhotos(s.id);const cover=ps.find(p=>!p.hidden)||ps[0];return (
      <div key={s.id}
        ref={el=>{el?secEls.current.set(s.id,el):secEls.current.delete(s.id)}}
        tabIndex={0} role="button" aria-pressed={s.id===sel}
        aria-label={`${s.title}, ${ps.length} photos${s.hidden?", hidden from the public site":""}. Drag the three-bar handle to reorder. Right-click or long-press for section options`}
        onContextMenu={e=>{e.preventDefault();openSecMenu(s,e.clientX,e.clientY)}}
        onPointerDown={e=>{startDrag("section",s.id,cover?.url||"",s.title,e);
          if(mode!=="edit"&&e.pointerType!=="mouse"){
            clearTimeout(longPress.current);
            longPress.current=setTimeout(()=>{suppressClick.current=Date.now();
              openSecMenu(s,e.clientX,e.clientY)},550)}}}
        onPointerUp={()=>clearTimeout(longPress.current)}
        onPointerLeave={()=>clearTimeout(longPress.current)}
        onPointerCancel={()=>clearTimeout(longPress.current)}
        onKeyDown={e=>{if(e.key==="ContextMenu"||(e.shiftKey&&e.key==="F10")){
            e.preventDefault();const r=(e.currentTarget as HTMLElement).getBoundingClientRect();
            openSecMenu(s,r.left+16,r.bottom-8);return}
          if(mode!=="edit"){if(e.key==="Enter"||e.key===" "){e.preventDefault();setSel(s.id)}return}
          if(!draftSecs)return;const i=draftSecs.indexOf(s.id);
          if(e.key==="ArrowUp"&&i>0){e.preventDefault();moveDraft("section",s.id,i-1)}
          if(e.key==="ArrowDown"&&i<draftSecs.length-1){e.preventDefault();moveDraft("section",s.id,i+1)}}}
        className={"sec-card"+(s.id===sel?" on":"")+(s.hidden?" is-hidden-sec":"")+(drag?.id===s.id?" drag-slot":"")+(dropTarget===s.id?" drop-hover":"")}
        onClick={()=>{if(Date.now()-suppressClick.current<250)return;setSel(s.id)}}>
        <span className="sec-drag-handle" aria-hidden="true"
          title="Drag to reorder"
          onPointerDown={e=>{e.stopPropagation();
            startDrag("section",s.id,cover?.url||"",s.title,e,
              {handle:true,rectEl:(e.currentTarget as HTMLElement)
                .closest(".sec-card") as HTMLElement|null})}}><BarsIco/></span>
        {cover?(()=>{const secCrop={x:s.coverX??50,y:s.coverY??50,zoom:s.coverZoom??1};
          const cc=isDefaultCrop(secCrop)?photoCrop(cover):secCrop;
          return <img src={cover.url} alt="" draggable={false} style={{objectPosition:`${cc.x}% ${cc.y}%`,transform:`scale(${cc.zoom})`,transformOrigin:`${cc.x}% ${cc.y}%`}}/>})():<span className="sec-empty"><CoverIco/></span>}
        <span className="sec-meta"><b>{s.title}
          {s.hidden&&<span className="sec-hidden-badge"><EyeOffIco/> Hidden</span>}</b>
          <small>{dropTarget===s.id&&drag?`Drop to move ${drag.ids.length} here · ${ps.length} → ${ps.length+drag.ids.length}`:`${ps.length} photos${s.hidden?" · off site":""}`}</small></span>
        <a className="sec-row-btn" href={previewUrl(s)}
          target="_blank" rel="noopener noreferrer"
          aria-label={`Preview ${s.title} as it looks publicly${s.hidden?" (stays hidden)":""}`}
          title={s.hidden?"Preview as it would look publicly — stays hidden":"Preview as shown publicly"}
          onPointerDown={e=>e.stopPropagation()}
          onClick={e=>e.stopPropagation()}><ExternalIco/></a>
        <button type="button" className="sec-row-btn" disabled={busy}
          aria-pressed={!!s.hidden}
          aria-label={s.hidden?`Show section ${s.title} on the public site`:`Hide section ${s.title} from the public site`}
          title={s.hidden?"Show on public site":"Hide from public site"}
          onPointerDown={e=>e.stopPropagation()}
          onClick={e=>{e.stopPropagation();void toggleSectionHidden(s)}}>
          {s.hidden?<EyeIco/>:<EyeOffIco/>}</button>
      </div>)})}
    </div>
    {mode!=="edit"&&<div className="new-sec">
      <label>New section name
        <input value={newTitle} onChange={e=>setNewTitle(e.target.value)}
          placeholder="e.g. Iceland" aria-describedby="new-sec-hint"
          onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();createSection()}}}/></label>
      <span className="new-sec-hint" id="new-sec-hint">Press Enter to create</span>
    </div>}
   </aside>

   <main className="admin-main">
    {(current||isPool)&&<>
    <div className="main-head">
      <h2>{currentTitle}</h2>
      {mode!=="edit"&&current&&<div className="main-actions">
        <a className="btn-ghost" href={previewUrl(current)} target="_blank"
          rel="noopener noreferrer"><ExternalIco/> Preview</a>
        <button className="btn-ghost" disabled={busy}
          aria-pressed={!!current.hidden}
          onClick={()=>toggleSectionHidden(current)}>
          {current.hidden?<><EyeIco/> Show section</>:<><EyeOffIco/> Hide section</>}</button>
        <button className="btn-ghost" onClick={()=>{setRenameVal(current.title);setRenameOpen(true)}}><PencilIco/> Rename</button>
        <button className="btn-danger" onClick={()=>confirmDeleteSection(current)}><TrashIco/> Delete section</button>
      </div>}
    </div>
    {mode!=="edit"&&current?.hidden&&<p className="pool-note"><EyeOffIco/>
      <span>This section is <b>hidden from the public site</b> — it and
      its photos are out of the homepage, ring, chapter lists and deep
      links. Photos stay right here, untouched. Use <b>Preview</b> to see
      it as it would look publicly, or <b>Show section</b> to bring it
      back.</span></p>}
    {isPool&&mode!=="edit"&&<p className="pool-note"><LockIco/>
      <span>Unassigned photos live here. They are <b>not shown anywhere on
      the public site</b> — not in chapters, Selected, or search. Drag them
      into a section, copy &amp; paste them into one, or upload
      straight here to keep new photos private.</span></p>}
    {clip&&clip.length>0&&mode!=="edit"&&<div className="paste-bar">
      <span className="paste-label"><CopyIco/> {clip.length} photo{clip.length>1?"s":""} copied</span>
      <button className="btn-primary" disabled={busy} onClick={pastePhotos}>
        <PasteIco/> Paste into {currentTitle}</button>
      <button className="btn-ghost" onClick={()=>setClip(null)}>Clear</button>
      <span className="paste-hint">or press Ctrl/⌘+V</span>
    </div>}

    {mode!=="edit"&&current&&(()=>{const cover=secPhotos(sel).find(x=>!x.hidden)||secPhotos(sel)[0];
      if(!cover)return null;
      const dirty=Math.abs(crop.x-(current.coverX??50))>.01||
        Math.abs(crop.y-(current.coverY??50))>.01||
        Math.abs(crop.zoom-(current.coverZoom??1))>.001;
      return <div className="cover-editor">
        <div className="cover-editor-head">
          <span className="field-label">Cover photo crop</span>
          <span className="subtitle-note">Drag the preview to reposition. Original photo is untouched.</span>
        </div>
        <div className="cover-preview" tabIndex={0} role="slider"
          aria-label={`Cover focal point for ${current.title}. Arrow keys move, plus and minus zoom`}
          aria-valuetext={`Horizontal ${Math.round(crop.x)} percent, vertical ${Math.round(crop.y)} percent, zoom ${crop.zoom.toFixed(2)}`}
          onKeyDown={e=>{const step=e.shiftKey?5:1;
            if(e.key.startsWith("Arrow")){e.preventDefault();
              setCrop(c=>({...c,
                x:Math.min(100,Math.max(0,c.x+(e.key==="ArrowRight"?step:e.key==="ArrowLeft"?-step:0))),
                y:Math.min(100,Math.max(0,c.y+(e.key==="ArrowDown"?step:e.key==="ArrowUp"?-step:0)))}))}
            if(e.key==="+"||e.key==="=")setCrop(c=>({...c,zoom:Math.min(2.5,c.zoom+.05)}));
            if(e.key==="-"||e.key==="_")setCrop(c=>({...c,zoom:Math.max(1,c.zoom-.05)}))}}
          onPointerDown={e=>{(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            const r=(e.currentTarget as HTMLElement).getBoundingClientRect();
            cropDrag.current={x:e.clientX,y:e.clientY,cx:crop.x,cy:crop.y,w:r.width,h:r.height}}}
          onPointerMove={e=>{const d=cropDrag.current;if(!d)return;
            setCrop(c=>({...c,
              x:Math.min(100,Math.max(0,d.cx-(e.clientX-d.x)/d.w*100/c.zoom)),
              y:Math.min(100,Math.max(0,d.cy-(e.clientY-d.y)/d.h*100/c.zoom))}))}}
          onPointerUp={()=>{cropDrag.current=null}}
          onPointerCancel={()=>{cropDrag.current=null}}>
          <img src={cover.url} alt="" draggable={false}
            style={{objectPosition:`${crop.x}% ${crop.y}%`,
              transform:`scale(${crop.zoom})`,transformOrigin:`${crop.x}% ${crop.y}%`}}/>
          <span className="cover-focal" aria-hidden="true"
            style={{left:`${crop.x}%`,top:`${crop.y}%`}}/>
        </div>
        <label className="cover-zoom">Zoom
          <input type="range" min={1} max={2.5} step={0.01} value={crop.zoom}
            aria-label="Cover zoom"
            onChange={e=>setCrop(c=>({...c,zoom:Number(e.target.value)}))}/>
          <span>{crop.zoom.toFixed(2)}×</span></label>
        <div className="cover-editor-actions">
          <button className="btn-primary" disabled={busy||!dirty}
            onClick={()=>act("updateCoverCrop",{id:current.id,...crop},"Cover crop saved")}>
            <CheckIco/> Save cover crop</button>
          <button className="btn-ghost" disabled={busy}
            onClick={()=>setCrop({x:50,y:50,zoom:1})}>Reset</button>
        </div>
      </div>})()}

    {mode!=="edit"&&isPool&&flagged.length>0&&(
      <section className="meta-flags"
      aria-label="Photos needing a title or location">
      <div className="meta-flags-head">
        <h3>Needs title or location ({flagged.length})</h3>
        <button type="button" className={"meta-flags-arrow"+(metaFlagsHidden?" closed":"")}
          aria-expanded={!metaFlagsHidden}
          aria-label={metaFlagsHidden?"Show photos needing a title or location":"Hide photos needing a title or location"}
          onClick={toggleMetaFlags}><ChevDownIco/></button>
      </div>
      {!metaFlagsHidden&&<>
      <p>Missing and generic titles are hidden on the public site.
        Click a photo to fill it in.</p>
      <ul>{flagged.map(ph=>(
        <li key={ph.id}><button type="button" onClick={()=>openModal(ph)}>
          <img src={ph.url} alt="" loading="lazy"/>
          <span><b>{ph.caption||"No title"}</b>
            <small>{listTitle(ph.sectionId||POOL_ID)} · {(metaIssues.get(ph.id)||[]).join(", ")}</small>
          </span></button></li>))}
      </ul></>}
    </section>)}

    {mode!=="edit"&&<div className="admin-toolbar">
      <span className="search-wrap"><SearchIco/>
        <input className="search" type="search" placeholder="Search caption or location" value={query}
          onChange={e=>{const v=e.target.value;startTransition(()=>setQuery(v))}} aria-label="Search photos"/></span>
      <span className="segmented" role="radiogroup" aria-label="Filter photos">
        {[["all","All"],["favorites","Favorites"],["visible","Visible"],["hidden","Hidden"],["flagged","Needs title/location"]].map(([v,label])=>(
          <button key={v} role="radio" aria-checked={filter===v}
            className={"seg-btn"+(filter===v?" on":"")} onClick={()=>setFilter(v)}>{label}</button>))}
      </span>
      <span className="move-wrap">
        <button className="btn-ghost" aria-haspopup="listbox" aria-expanded={sortOpen}
          onClick={()=>setSortOpen(o=>!o)}>
          Sort: {sortLabel(sortBy)} <ChevDownIco/></button>
        {sortOpen&&<>
          <span className="menu-scrim" onClick={()=>setSortOpen(false)}/>
          <span className="move-menu sort-menu" role="listbox" aria-label="Sort photos">
            {SORT_OPTIONS.map(([v,label])=>(
              <button key={v} role="option" aria-selected={sortBy===v}
                className={"move-item"+(sortBy===v?" on":"")}
                onClick={()=>{setSortBy(v);setSortOpen(false)}}>
                <span className="move-name">{label}</span>{sortBy===v&&<CheckIco/>}
              </button>))}
          </span></>}
      </span>
      {mode==="select"&&<>
        <button className="btn-ghost" onClick={()=>setSelected(prev=>{
          const n=new Set(prev);visible.forEach(p=>n.add(p.id));return n})}>Select all shown</button>
        <button className="btn-ghost" onClick={clearSel}>Clear</button></>}
    </div>}

    {mode!=="edit"&&sortBy!=="manual"&&<div className="sort-note" role="status">
      <span>Viewing <b>{sortLabel(sortBy).toLowerCase()}</b> — your manual
        order is unchanged. Dragging photos between sections still works;
        rearrange mode always uses manual order.</span>
      <button className="btn-ghost" disabled={busy||secPhotos(sel).length<2}
        onClick={confirmApplySort}>
        Apply to {currentTitle} order</button>
      <button className="btn-ghost" onClick={()=>setSortBy("manual")}>
        Back to manual order</button>
    </div>}

    {mode==="normal"&&<div className={"dropzone"+(dragOver?" over":"")} role="button" tabIndex={0}
      aria-label={`Add photos to ${currentTitle}`}
      onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();fileRef.current?.click()}}}
      onDragOver={e=>{e.preventDefault();setDragOver(true)}}
      onDragLeave={()=>setDragOver(false)}
      onDrop={e=>{e.preventDefault();setDragOver(false);pickFiles(e.dataTransfer.files)}}
      onClick={()=>fileRef.current?.click()}>
      <span className="drop-icon"><PlusIco/></span>
      <b>Add photos to {isPool?`the ${POOL_TITLE.toLowerCase()}`:currentTitle}</b>
      <span>{isPool?"They stay private until you move them into a section. ":""}Drag and drop here, or click to choose from your computer</span>
      <input ref={fileRef} type="file" accept="image/*" multiple hidden
        onChange={e=>{if(e.target.files)pickFiles(e.target.files);e.target.value=""}}/>
    </div>}

    {mode==="normal"&&pending.length>0&&(()=>{ 
      const chosen=pending.filter(p=>p.checked&&p.status!=="done");
      const focus=pending.find(p=>p.id===importFocus)||pending[0];
      const focusActive=focus&&["shrinking","uploading","adding"].includes(focus.status);
      const fmtSize=(n:number)=>n>=1e6?(n/1e6).toFixed(1)+" MB":Math.max(1,Math.round(n/1e3))+" KB";
      return (
    <div className="pending import-preview">
      <div className="import-head">
        <div>
          <h3>Import preview</h3>
          <p>{chosen.length} of {pending.length} checked · importing to {isPool?`the ${POOL_TITLE.toLowerCase()} (private)`:currentTitle}. Nothing uploads until you press Import.</p>
        </div>
        <div className="import-tools">
          <button className="btn-ghost" disabled={uploading}
            onClick={()=>setPending(q=>q.map(x=>x.status==="done"?x:{...x,checked:true}))}>Check all</button>
          <button className="btn-ghost" disabled={uploading}
            onClick={()=>setPending(q=>q.map(x=>({...x,checked:false})))}>Uncheck all</button>
          <span className="segmented import-size" role="group" aria-label="Thumbnail size">
            {[["s","S"],["m","M"],["l","L"]].map(([v,label])=>(
              <button key={v} className={"seg-btn"+(importSize===v?" on":"")}
                aria-pressed={importSize===v} onClick={()=>setImportSize(v)}>{label}</button>))}
          </span>
        </div>
      </div>
      {pending.some(p=>p.duplicate)&&<p className="import-dupe-note" role="status">
        Likely duplicates start unchecked. Check one back on if you want it anyway.</p>}
      {uploading&&<p className="pending-overall" role="status">
        Importing {pending.filter(p=>p.status==="done").length+
          (pending.some(p=>["shrinking","uploading","adding"].includes(p.status))?1:0)}
        {" "}of {chosen.length+pending.filter(p=>p.status==="done").length} checked — large photos are shrunk automatically</p>}
      {focus&&<div className="import-loupe">
        <img src={focus.url} alt={focus.caption||focus.file.name}/>
        <div className="import-loupe-fields">
          <b>{focus.file.name}</b>
          <span>{fmtSize(focus.file.size)}{focus.duplicate?" · likely duplicate":""}{focus.checked?"":" · not importing"}</span>
          <label>Caption<input value={focus.caption} disabled={!!focusActive||focus.status==="done"}
            onChange={e=>patchPending(focus.id,{caption:e.target.value})}/></label>
          <label>Location<LocationInput value={focus.location} options={locationOptions}
            disabled={!!focusActive||focus.status==="done"}
            onChange={v=>patchPending(focus.id,{location:v})}/></label>
          {focus.note&&focus.status!=="error"&&<span className="pending-note">{focus.note}</span>}
          {focus.status==="error"&&<span className="pending-error">{focus.error}</span>}
          <span className="import-loupe-actions">
            {focus.status==="error"&&<button className="btn-ghost" disabled={uploading}
              onClick={()=>retryPending(focus)}>Retry</button>}
            {!focusActive&&focus.status!=="done"&&
              <button className="btn-ghost" disabled={uploading}
                onClick={()=>{URL.revokeObjectURL(focus.url);
                  setPending(q=>q.filter(x=>x.id!==focus.id));setImportFocus("")}}>Remove from import</button>}
          </span>
        </div>
      </div>}
      <div className={"import-grid size-"+importSize}>
      {pending.map((p,index)=>{
        const active=["shrinking","uploading","adding"].includes(p.status);
        const statusText=p.status==="shrinking"?"Shrinking…"
          :p.status==="uploading"?`Uploading ${p.progress}%`
          :p.status==="adding"?"Adding…"
          :p.status==="done"?"Imported"
          :p.status==="error"?"Failed":"";
        return (
        <figure key={p.id}
          className={"import-tile"+(p.checked?" checked":" unchecked")+
            (focus?.id===p.id?" focused":"")+(p.status==="error"?" failed":"")}>
          <button type="button" className="import-thumb" disabled={uploading&&!active}
            aria-label={`Preview ${p.file.name}`}
            onClick={()=>setImportFocus(p.id)}>
            <img src={p.url} alt="" loading="lazy"/>
          </button>
          <button type="button" role="checkbox" aria-checked={p.checked}
            aria-label={`${p.checked?"Uncheck":"Check"} ${p.file.name} for import`}
            className={"import-check"+(p.checked?" on":"")}
            disabled={uploading||active||p.status==="done"}
            onClick={e=>togglePending(p,index,e.shiftKey)}>
            {p.checked&&<CheckIco/>}
          </button>
          {p.duplicate&&<span className="import-dupe">Duplicate?</span>}
          {statusText&&<span className={"import-status "+p.status} role="status">{statusText}</span>}
          {p.status==="uploading"&&<span className="pending-bar import-bar" aria-hidden="true">
            <span style={{width:p.progress+"%"}}/></span>}
          <figcaption>
            <b title={p.file.name}>{p.file.name}</b>
            <span>{fmtSize(p.file.size)}{p.caption&&p.caption!==p.file.name.replace(/\.[^.]+$/,"").replace(/[-_]+/g," ")?" · "+p.caption:""}</span>
          </figcaption>
        </figure>)})}
      </div>
      <p className="import-hint">Click a photo to preview and edit its caption. Shift-click a checkbox to check a range.</p>
      <div className="pending-actions">
        <button className="btn-primary" onClick={savePending}
          disabled={uploading||!chosen.length}>
          {uploading?"Importing…":
            "Import "+chosen.length+" photo"+(chosen.length===1?"":"s")+" to "+currentTitle}</button>
        <button className="btn-ghost" disabled={uploading}
          onClick={()=>fileRef.current?.click()}>Add more photos</button>
        <button className="btn-ghost" disabled={uploading}
          onClick={clearPending}>Cancel import</button>
      </div>
    </div>)})()}

    <div className="photos-head-row">
     <h3 className="photos-head">{visible.length} of {secPhotos(sel).length} photos
      <span>{viewMode==="list"
        ?" drag rows by the three-bar handle to reorder · Edit on each row"
        :mode==="edit"?" drag to rearrange":mode==="select"?" drag across photos to select many · shift-click for a range · drag selected photos to move them together · Move / Edit / Crop stay on the tile":" drag a checkbox across photos to select many · drag selected photos onto a section to move them · Move / Edit / Crop / Cover on the tile"}</span></h3>
     <span className="segmented view-mode-toggle" role="group" aria-label="Photo view">
       <button type="button" className={"seg-btn"+(viewMode==="grid"?" on":"")}
         aria-pressed={viewMode==="grid"} onClick={()=>changeViewMode("grid")}>
         <GridIco/> Grid</button>
       <button type="button" className={"seg-btn"+(viewMode==="list"?" on":"")}
         aria-pressed={viewMode==="list"} onClick={()=>changeViewMode("list")}>
         <ListIco/> List</button>
     </span>
    </div>
    {visible.length===0&&(secPhotos(sel).length===0
      ?<p className="admin-empty">{isPool?`The ${POOL_TITLE.toLowerCase()} is empty — upload photos above to keep them private, or drag photos here from a section.`:`No photos in ${currentTitle} yet — add some above, or drag some in from the ${POOL_TITLE.toLowerCase()} .`}</p>
      :<p className="admin-empty">No photos match your search or filter.{" "}
        <button className="btn-ghost" onClick={()=>{setQuery("");setFilter("all")}}>Clear search &amp; filter</button></p>)}
    {viewMode==="list"&&visible.length>0&&(()=>{
      const listDraggable=mode==="edit"||
        (sortBy==="manual"&&filter==="all"&&!query.trim());
      return <>
      {!listDraggable&&<div className="sort-note" role="status">
        <span>Drag-to-reorder in List view works in <b>manual order</b> with
          no search or filter, so the order you drag is the order that saves.</span>
        <button className="btn-ghost" onClick={()=>{setSortBy("manual");
          setFilter("all");setQuery("")}}>Clear search, filter and sort</button>
      </div>}
      <div className="photo-list" onPointerUp={()=>paint.current=null}>
      {visible.map((p,idx)=>{
        const isSel=selected.has(p.id);
        return (
        <div key={p.id} data-photo-id={p.id}
          ref={el=>{el?photoEls.current.set(p.id,el):photoEls.current.delete(p.id)}}
          tabIndex={0} role="button"
          aria-label={`${isSel?"Deselect":"Select"} ${p.caption||"photo"}`}
          aria-pressed={isSel}
          className={"photo-row"+(isSel?" picked":"")+
            (drag?.ids.includes(p.id)?" drag-slot":"")+
            (p.hidden&&!isPool?" is-hidden":"")}
          onFocus={()=>setFocusId(p.id)}
          onPointerDown={e=>{
            pickDown.current={id:p.id,wasSelected:isSel};
            if(mode==="select"&&!isSel)startPaint(p,e);
            else if(listDraggable)startDrag("photo",p.id,p.url,p.caption,e,
              {ghostW:280,ghostH:150})}}
          onPointerEnter={()=>{if(mode==="select")paintPick(p)}}
          onKeyDown={e=>{if(mode!=="edit"){if(e.key==="Enter"||e.key===" "){e.preventDefault();
              togglePick(p);if(mode==="normal")setMode("select")}return}
            if(!draftPhotos)return;
            const list=draftPhotos[sel]||[];const i=list.indexOf(p.id);
            if((e.key==="ArrowUp"||e.key==="ArrowLeft")&&i>0){e.preventDefault();moveDraft("photo",p.id,i-1)}
            if((e.key==="ArrowDown"||e.key==="ArrowRight")&&i<list.length-1){e.preventDefault();moveDraft("photo",p.id,i+1)}}}
          onClick={e=>{
            if(Date.now()-suppressClick.current<250)return;
            if(mode==="normal"){togglePick(p,e);setMode("select")}
            else if(mode==="select"&&pickDown.current?.id===p.id&&
              pickDown.current.wasSelected)togglePick(p,e);
            pickDown.current=null}}
          onDoubleClick={()=>{if(mode!=="edit")openModal(p)}}>
          <span className={"row-drag-handle"+(listDraggable?"":" disabled")}
            aria-hidden="true"
            title={listDraggable?"Drag to reorder":"Clear search, filter and sort to drag"}
            onPointerDown={e=>{e.stopPropagation();
              if(!listDraggable){say("Clear search, filter and sort to drag rows into order");return}
              startDrag("photo",p.id,p.url,p.caption,e,
                {handle:true,ghostW:280,ghostH:150,
                 rectEl:(e.currentTarget as HTMLElement)
                   .closest(".photo-row") as HTMLElement|null})}}><BarsIco/></span>
          <span className="row-order" aria-hidden="true">{idx+1}</span>
          <img className="row-thumb" src={p.url} alt="" loading="lazy"
            decoding="async" draggable={false}
            style={{...cropImgStyle(p),
              objectFit:isDefaultCrop(photoCrop(p))?"contain":"cover"} as React.CSSProperties}/>
          <span className="row-meta">
            <span className="cap-text">{p.caption||"No title"}</span>
            {p.location
              ?<small className="cap-loc">{p.location}</small>
              :<small className="cap-flag">Missing location</small>}
            <span className="row-badges">
              {p.favorite&&<span className="fav-badge row-badge">{heart(true)}</span>}
              {p.id===coverId&&mode!=="edit"&&<span className="cover-badge row-badge"><StarIco filled/> Cover</span>}
              {isPool&&mode!=="edit"
                ?<span className="hidden-badge pool-badge row-badge"><LockIco/> Private</span>
                :p.hidden&&<span className="hidden-badge row-badge">Hidden</span>}
              {metaIssues.has(p.id)&&<span className="meta-badge row-badge">
                {(metaIssues.get(p.id)||[]).join(" · ")}</span>}
            </span>
          </span>
          {mode!=="edit"&&renderPhotoActions(p,"row")}
          {mode!=="edit"&&<button type="button"
            className={"pick-badge row-pick"+(isSel?" on":"")}
            aria-label={`${isSel?"Deselect":"Select"} ${p.caption||"photo"}`}
            aria-pressed={isSel}
            onPointerDown={e=>{e.stopPropagation();startPaint(p,e)}}
            onClick={e=>{e.stopPropagation();
              if((e as any).detail===0){togglePick(p,e);
                if(mode==="normal")setMode("select")}}}>{isSel?<CheckIco/>:""}</button>}
        </div>)})}
      </div>
      </>})()}
    {viewMode==="grid"&&<div className="photo-grid" onPointerUp={()=>paint.current=null}>
      {visible.map((p,idx)=>{
        const isSel=selected.has(p.id);
        return (
        <figure key={p.id} data-photo-id={p.id}
          ref={el=>{el?photoEls.current.set(p.id,el):photoEls.current.delete(p.id)}}
          tabIndex={0} role="button"
          aria-label={`${isSel?"Deselect":"Select"} ${p.caption||"photo"}`}
          aria-pressed={isSel}
          className={(isSel?"picked ":"")+(drag?.ids.includes(p.id)?"drag-slot ":"")+(p.hidden&&!isPool?"is-hidden":"")}
          onFocus={()=>setFocusId(p.id)}
          onPointerDown={e=>{
            pickDown.current={id:p.id,wasSelected:isSel};
            if(mode!=="select"||isSel)startDrag("photo",p.id,p.url,p.caption,e);
            else startPaint(p,e)}}
          onPointerEnter={()=>{if(mode==="select")paintPick(p)}}
          onKeyDown={e=>{if(mode!=="edit"){if(e.key==="Enter"||e.key===" "){e.preventDefault();
              togglePick(p);if(mode==="normal")setMode("select")}return}
            if(!draftPhotos)return;
            const list=draftPhotos[sel]||[];const i=list.indexOf(p.id);
            if(e.key==="ArrowLeft"&&i>0){e.preventDefault();moveDraft("photo",p.id,i-1)}
            if(e.key==="ArrowRight"&&i<list.length-1){e.preventDefault();moveDraft("photo",p.id,i+1)}}}
          onClick={e=>{
            if(Date.now()-suppressClick.current<250)return;
            if(mode==="normal"){togglePick(p,e);setMode("select")}
            // Select mode: the whole tile is the target. An unselected
            // tile already toggled on pointer-down (drag paint), so
            // only a tile that was selected at pointer-down toggles
            // here — a plain click deselects, a drag moves instead.
            else if(mode==="select"&&pickDown.current?.id===p.id&&
              pickDown.current.wasSelected)togglePick(p,e);
            pickDown.current=null}}
          onDoubleClick={()=>{if(mode!=="edit")openModal(p)}}>
          <span className="tile-img">
            <img src={p.url} alt={p.caption} loading="lazy" decoding="async" draggable={false}
              style={{...cropImgStyle(p),
                objectFit:isDefaultCrop(photoCrop(p))?"contain":"cover"} as React.CSSProperties}/>
            {mode==="edit"&&<span className="order-badge">{idx+1}</span>}
            {mode!=="edit"&&<button type="button"
              className={"pick-badge"+(isSel?" on":"")}
              aria-label={`${isSel?"Deselect":"Select"} ${p.caption||"photo"}`}
              aria-pressed={isSel}
              onPointerDown={e=>{e.stopPropagation();startPaint(p,e)}}
              onClick={e=>{e.stopPropagation();
                if((e as any).detail===0){togglePick(p,e);
                  if(mode==="normal")setMode("select")}}}>{isSel?<CheckIco/>:""}</button>}
            <span className="tile-badges">
            {p.favorite&&<span className="fav-badge">{heart(true)}</span>}
            {p.id===coverId&&mode!=="edit"&&<span className="cover-badge"><StarIco filled/> Cover</span>}
            {isPool&&mode!=="edit"
              ?<span className="hidden-badge pool-badge"><LockIco/> Private</span>
              :p.hidden&&<span className="hidden-badge">Hidden</span>}
            </span>
            {mode!=="edit"&&renderPhotoActions(p,"tile")}
          </span>
          <figcaption>
            <span className="cap-main">
              <span className="cap-text">{p.caption||"No title"}</span>
              <small className={metaIssues.has(p.id)?"cap-flag":"cap-loc"}>
                {[p.location||"Missing location",
                  ...(metaIssues.get(p.id)||[])
                    .filter(x=>x!=="Missing location")].join(" · ")}</small>
            </span>
            <span className="cap-actions">
              {mode==="normal"&&<>
              <button type="button" className="tile-copy"
                aria-label={`Copy photo ${p.caption||"Untitled"}`}
                title="Copy photo (paste into a section or the pool)"
                onPointerDown={e=>e.stopPropagation()}
                onClick={e=>{e.stopPropagation();copyPhotos([p])}}><CopyIco/></button>
              <button type="button" className="tile-delete"
                aria-label={`Delete photo ${p.caption||"Untitled"}`}
                title="Delete photo"
                onPointerDown={e=>e.stopPropagation()}
                onClick={e=>{e.stopPropagation();deletePhotos([p])}}><TrashIco/></button>
              </>}
            </span>
          </figcaption>
        </figure>)})}
    </div>}
    </>}
   </main>
  </div>

  <section className="inbox" aria-label="Messages">
    <div className="inbox-head">
      <h2>Messages{inquiryTotal?` (${inquiryTotal})`:""}
       {newInquiries>0&&<span className="inbox-new">
        {newInquiries} new since your last visit</span>}</h2>
      <button className="btn-ghost" onClick={()=>loadInquiries()}>Refresh</button>
    </div>
    {inquiries===null&&<p className="admin-empty">Loading messages…</p>}
    {inquiries!==null&&inquiries.length===0&&
      <p className="admin-empty">No messages yet. Contact-form and print
        inquiries from the site will appear here.</p>}
    {inquiries&&inquiries.length>0&&<ul className="inbox-list">
      {inquiries.map(q=>(
        <li key={q.id} className="inbox-item">
          <div className="inbox-meta">
            <b>{q.name}</b>
            <span className={`inbox-kind${q.kind==="print"?" print":""}`}>
              {q.kind==="print"?"Print inquiry":(q.topic||"Message")}</span>
            <span className="inbox-date">
              {new Date(q.createdAt).toLocaleDateString([],{month:"short",day:"numeric",year:"numeric"})}</span>
          </div>
          {q.kind==="print"&&<p className="inbox-print">
            {q.photoCaption||"Photograph"}{q.printSize?` · ${q.printSize}`:""}</p>}
          <p className="inbox-msg">{q.message}</p>
          <div className="inbox-actions">
            <a className="btn-ghost"
              href={`mailto:${q.email}?subject=${encodeURIComponent(
                q.kind==="print"?`Re: Print inquiry — ${q.photoCaption||"photograph"}`:"Re: your message")}`}>
              Reply to {q.email}</a>
            <button className="btn-danger" onClick={()=>
              setConfirmDlg({title:"Delete this message?",
                body:`The message from ${q.name} will be removed. This can't be undone.`,
                label:"Delete message",
                run:()=>{void (async()=>{
                  const r=await fetch("/api/admin/inquiries",{method:"POST",
                    headers:{"content-type":"application/json"},
                    body:JSON.stringify({action:"deleteInquiry",id:q.id})});
                  if(r.ok){const d=await r.json();setInquiries(d.inquiries||[]);setInquiryTotal(d.total||0);setInquiryHasMore(!!d.hasMore);say("Message deleted")}
                  else say("Couldn't delete that message")})()}})}>
              <TrashIco/> Delete</button>
          </div>
        </li>))}
    </ul>}
    {inquiryHasMore&&<button className="btn-ghost"
      onClick={()=>loadInquiries(inquiries?.length||0)}>
      Load older messages ({inquiries?.length||0} of {inquiryTotal})</button>}
  </section>

  {mode==="select"&&selected.size>0&&<div className="bulk-bar">
    <b>{selected.size} selected</b>
    <button className="btn-ghost"
      disabled={visible.length>0&&visible.every(p=>selected.has(p.id))}
      onClick={()=>setSelected(prev=>new Set([...prev,...visible.map(p=>p.id)]))}>
      Select all shown</button>
    <button className="btn-ghost" disabled={!selected.size}
      onClick={clearSel}>Clear</button>
    <span className="move-wrap">
      <button className="btn-ghost" disabled={!selected.size||busy}
        aria-haspopup="listbox" aria-expanded={moveOpen}
        onClick={()=>setMoveOpen(o=>!o)}><MoveIco/> Move to <ChevDownIco/></button>
      {moveOpen&&<>
        <span className="menu-scrim" onClick={()=>setMoveOpen(false)}/>
        <span className="move-menu" role="listbox" aria-label="Move selected to section or private pool">
          <button role="option" aria-selected={isPool}
            className={"move-item"+(isPool?" on":"")}
            onClick={async()=>{setMoveOpen(false);
              if(await act("bulkMove",{ids:[...selected],sectionId:null},
                `Moved ${selected.size} to the ${POOL_TITLE} — off the site`))clearSel()}}>
            <span className="move-thumb-empty pool-thumb"><LockIco/></span>
            <span className="move-name">{POOL_TITLE}</span>
            <span className="move-count">{poolPhotos.length}</span>
            {isPool&&<CheckIco/>}
          </button>
          {secs.map(sec=>{const ps=secPhotos(sec.id);const cover=ps.find(x=>!x.hidden)||ps[0];return (
            <button key={sec.id} role="option" aria-selected={sec.id===sel}
              className={"move-item"+(sec.id===sel?" on":"")}
              onClick={async()=>{setMoveOpen(false);
                if(await act("bulkMove",{ids:[...selected],sectionId:sec.id},
                  `Moved ${selected.size} to ${sec.title}`))clearSel()}}>
              {cover?<img src={cover.url} alt=""/>:<span className="move-thumb-empty"><CoverIco/></span>}
              <span className="move-name">{sec.title}{sec.hidden?" (hidden)":""}</span>
              <span className="move-count">{ps.length}</span>
              {sec.id===sel&&<CheckIco/>}
            </button>)})}
        </span></>}
    </span>
    {selected.size===1&&<button className="btn-ghost"
      onClick={()=>{const one=selPhotos[0];if(one)openModal(one)}}>
      <PencilIco/> Edit / crop</button>}
    <button className="btn-ghost" disabled={!selected.size} onClick={()=>setBulkEdit(true)}><PencilIco/> Caption / location</button>
    <button className="btn-ghost" disabled={!selected.size}
      onClick={()=>{setRenameScope("selected");setRenameBatchOpen(true)}}>
      <PencilIco/> Batch rename</button>
    <button className="btn-ghost" disabled={!selected.size||busy} onClick={async()=>{
      const fav=!selPhotos.every(p=>p.favorite);
      await act("bulkFavorite",{ids:[...selected],favorite:fav},fav?"Favorited":"Unfavorited")}}>
      {heart(!!selPhotos.length&&selPhotos.every(p=>p.favorite))} {selPhotos.length&&selPhotos.every(p=>p.favorite)?"Unfavorite":"Favorite"}</button>
    <button className="btn-ghost" disabled={!selected.size||busy} onClick={async()=>{
      const hid=!selPhotos.every(p=>p.hidden);
      await act("bulkHidden",{ids:[...selected],hidden:hid},hid?"Hidden from site":"Shown on site")}}>
      {selPhotos.length&&selPhotos.every(p=>p.hidden)?<><EyeIco/> Show</>:<><EyeOffIco/> Hide</>}</button>
    <button className="btn-ghost" disabled={!selected.size}
      onClick={()=>copyPhotos(selPhotos)}><CopyIco/> Copy</button>
    <button className="btn-ghost" disabled={!selected.size||busy} onClick={async()=>{
      if(await act("duplicatePhotos",{ids:[...selected]},`Duplicated ${selected.size}`))clearSel()}}><CopyIco/> Duplicate</button>
    <button className="btn-ghost" disabled={!selected.size} onClick={()=>download(selPhotos)}><DownloadIco/> Download</button>
    <button className="btn-danger" disabled={!selected.size||busy}
      onClick={()=>deletePhotos(selPhotos)}><TrashIco/> Delete</button>
  </div>}

  {moveMenu&&<>
    <span className="tile-move-scrim" aria-hidden="true"
      onClick={()=>setMoveMenu(null)}
      onContextMenu={e=>{e.preventDefault();setMoveMenu(null)}}/>
    {(()=>{const menuH=Math.min(360,innerHeight-24);
      const below=innerHeight-moveMenu.y;
      const top=below>=220?moveMenu.y
        :Math.max(12,Math.min(moveMenu.anchorTop-menuH-6,innerHeight-menuH-12));
      return <div className="tile-move-menu" role="menu"
      aria-label={`Move ${moveMenu.caption} to`}
      style={{left:Math.max(8,Math.min(moveMenu.x,innerWidth-240)),top,
        maxHeight:`calc(100dvh - ${top+12}px)`}}>
      <p>Move “{moveMenu.caption}” to</p>
      {[{id:POOL_ID,title:POOL_TITLE},...secs].filter(x=>x.id!==sel).map(x=>(
        <button key={x.id} role="menuitem" onClick={()=>{const id=moveMenu.id;setMoveMenu(null);movePhotoTo(id,x.id)}}>{x.title}</button>))}
      <button className="move-menu-cancel" onClick={()=>setMoveMenu(null)}>Cancel</button>
    </div>})()}
  </>}
  {drag&&<div ref={ghostRef} className="drag-ghost" aria-hidden="true"
    style={{left:0,top:0,width:drag.w,
      transform:`translate3d(${drag.x}px,${drag.y}px,0) rotate(1.5deg) scale(1.04)`}}>
    {drag.img&&<img src={drag.img} alt="" style={{height:drag.h}}/>}
    {drag.ids.length>1&&<span className="drag-count">{drag.ids.length}</span>}
    <span>{drag.title}</span></div>}

  {modal&&<div className="modal-overlay" onClick={e=>{if(e.target===e.currentTarget)setModal(null)}}>
    <div className="photo-modal edit-photo-modal" role="dialog" aria-modal="true" aria-label="Edit photo">
      <button className="modal-x" aria-label="Close" onClick={()=>setModal(null)}><CloseIco/></button>
      <img className="modal-img" src={modal.url} alt={modal.caption}/>
      <div className="modal-fields">
        <h3>Edit photo</h3>
        <label>Caption<input
          autoFocus={typeof window!=="undefined"&&matchMedia("(pointer:fine)").matches}
          value={mCap} onChange={e=>setMCap(e.target.value)}
          onKeyDown={e=>e.key==="Enter"&&saveModal()}/></label>
        <label>Location<LocationInput value={mLoc} options={locationOptions}
          onChange={setMLoc} onEnter={saveModal}/></label>
        <label>Alt text (screen readers)
          <textarea rows={2} value={mAlt} maxLength={500}
            placeholder="Describe the photo for someone who can't see it"
            onChange={e=>setMAlt(e.target.value)}/></label>
        <span className="photo-crop-note">Blank falls back to title + location.</span>
        <label>Date<input value={mDate} placeholder="e.g. June 2025"
          onChange={e=>setMDate(e.target.value)}/></label>
        <label>Camera<input value={mCamera} placeholder="e.g. Canon EOS R6"
          onChange={e=>setMCamera(e.target.value)}/></label>
        <label>Settings<input value={mExif} placeholder="e.g. 24mm · f/8 · 1/250 · ISO 100"
          onChange={e=>setMExif(e.target.value)}/></label>
        <span className="photo-crop-note">Date, camera and settings show in
          the caption only when filled in — nothing is guessed.</span>
        <div className="photo-crop-block">
          <div className="photo-crop-head">
            <span className="field-label">Crop</span>
            <button type="button" className="btn-ghost photo-crop-reset"
              disabled={busy||isDefaultCrop(mCrop)}
              onClick={()=>setMCrop(DEFAULT_CROP)}>Reset crop</button>
          </div>
          <FocalCrop url={modal.url} value={mCrop} onChange={setMCrop}
            previewId="photo-crop-preview"
            label={`Crop focal point for ${modal.caption||"photo"}`}/>
          <p className="photo-crop-note">Drag the preview to reposition,
            zoom to tighten. Applies wherever this photo is shown cropped
            — chapter cover, showcase, ring and grid — and saves with
            Save below. The original photo is untouched, and the
            full-photo view always shows the whole frame.
            {(()=>{const saved=photoCrop(modal);
              return Math.abs(mCrop.x-saved.x)>.01||
                Math.abs(mCrop.y-saved.y)>.01||
                Math.abs(mCrop.zoom-saved.zoom)>.001
                ?" Unsaved crop change.":""})()}</p>
        </div>
        <div className="field-label" id="modal-section-label">Section</div>
        <div className="sec-chips" role="radiogroup" aria-labelledby="modal-section-label">
          <button role="radio" aria-checked={mSec===POOL_ID}
            className={"sec-chip pool-chip"+(mSec===POOL_ID?" on":"")} onClick={()=>setMSec(POOL_ID)}>
            <span className="move-thumb-empty pool-thumb"><LockIco/></span>
            <span>{POOL_TITLE}</span><small>{poolPhotos.length}</small>
            {mSec===POOL_ID&&<CheckIco/>}
          </button>
          {secs.map(sec=>{const ps=secPhotos(sec.id);const cover=ps.find(x=>!x.hidden)||ps[0];return (
            <button key={sec.id} role="radio" aria-checked={mSec===sec.id}
              className={"sec-chip"+(mSec===sec.id?" on":"")} onClick={()=>setMSec(sec.id)}>
              {cover?<img src={cover.url} alt=""/>:<span className="move-thumb-empty"><CoverIco/></span>}
              <span>{sec.title}{sec.hidden?" (hidden)":""}</span><small>{ps.length}</small>
              {mSec===sec.id&&<CheckIco/>}
            </button>)})}
        </div>
        <div className="modal-toggles">
          <button className={"chip"+(mFav?" on":"")} onClick={()=>setMFav(!mFav)}>{heart(mFav)} Selected works</button>
          <button className={"chip"+(mHid?" on":"")} onClick={()=>setMHid(!mHid)}>{mHid?<><EyeOffIco/> Hidden from site</>:<><EyeIco/> Visible on site</>}</button>
        </div>
        <div className="modal-actions edit-save-bar">
          <button className="btn-primary" onClick={saveModal} disabled={busy}>{busy?"Saving…":"Save"}</button>
          <button className="btn-ghost" onClick={()=>setModal(null)}>Cancel</button>
        </div>
        <div className="modal-more">
          {modal.sectionId&&<button className="btn-ghost" disabled={busy} onClick={async()=>{
            if(await act("setCover",{id:modal.id,sectionId:modal.sectionId},"Set as section cover"))setModal(null)}}><CoverIco/> Set as cover</button>}
          <button className="btn-ghost" onClick={()=>{copyPhotos([modal]);setModal(null)}}><CopyIco/> Copy</button>
          <button className="btn-ghost" disabled={busy} onClick={async()=>{
            if(await act("duplicatePhotos",{ids:[modal.id]},"Duplicated"))setModal(null)}}><CopyIco/> Duplicate</button>
          <button className="btn-ghost" onClick={()=>download([modal])}><DownloadIco/> Download</button>
          <button className="btn-danger" disabled={busy} onClick={()=>deletePhotos([modal])}><TrashIco/> Delete photo</button>
        </div>
      </div>
    </div>
  </div>}

  {bulkEdit&&<div className="modal-overlay" onClick={e=>{if(e.target===e.currentTarget)setBulkEdit(false)}}>
    <div className="photo-modal small" role="dialog" aria-modal="true" aria-label="Bulk edit">
      <button className="modal-x" aria-label="Close" onClick={()=>setBulkEdit(false)}><CloseIco/></button>
      <div className="modal-fields">
        <h3>Edit {selected.size} photos</h3>
        <label className="check"><input type="checkbox" checked={bUseCap}
          onChange={e=>setBUseCap(e.target.checked)}/> Set caption for all</label>
        <label>Caption<input value={bCap} disabled={!bUseCap} onChange={e=>setBCap(e.target.value)}/></label>
        <label className="check"><input type="checkbox" checked={bUseLoc}
          onChange={e=>setBUseLoc(e.target.checked)}/> Set location for all</label>
        <label>Location<LocationInput value={bLoc} options={locationOptions}
          disabled={!bUseLoc} onChange={setBLoc}/></label>
        <div className="modal-actions">
          <button className="btn-primary" disabled={busy||(!bUseCap&&!bUseLoc)} onClick={async()=>{
            if(bUseCap&&!await act("bulkCaption",{ids:[...selected],caption:bCap},""))return;
            if(bUseLoc&&!await act("bulkLocation",{ids:[...selected],location:bLoc},""))return;
            setBulkEdit(false);say(`Updated ${selected.size} photos`)}}>Apply</button>
          <button className="btn-ghost" onClick={()=>setBulkEdit(false)}>Cancel</button>
        </div>
      </div>
    </div>
  </div>}

  {secMenu&&(()=>{const sec=secs.find(x=>x.id===secMenu.id);if(!sec)return null;return <>
    <span className="menu-scrim" onClick={()=>setSecMenu(null)}
      onContextMenu={e=>{e.preventDefault();setSecMenu(null)}}/>
    <div className="sec-context-menu" role="menu" aria-label={`Options for ${sec.title}`}
      style={{left:secMenu.x,top:secMenu.y}}>
      <span className="sec-context-title">{sec.title}{sec.hidden?" · Hidden":""}</span>
      <a role="menuitem" autoFocus className="sec-context-item"
        href={previewUrl(sec)} target="_blank" rel="noopener noreferrer"
        onClick={()=>setSecMenu(null)}>
        <EyeIco/> Preview section</a>
      <button role="menuitem" className="sec-context-item"
        onClick={()=>toggleSectionHidden(sec)}>
        {sec.hidden?<><EyeIco/> Show section</>:<><EyeOffIco/> Hide section</>}</button>
      <button role="menuitem" className="sec-context-delete"
        onClick={()=>confirmDeleteSection(sec)}>
        <TrashIco/> Delete section</button>
    </div></>})()}

  {confirmDlg&&<div className="modal-overlay" onClick={e=>{if(e.target===e.currentTarget)setConfirmDlg(null)}}>
    <div className="photo-modal small confirm-modal" role="alertdialog" aria-modal="true"
      aria-label={confirmDlg.title}>
      <div className="modal-fields">
        <h3>{confirmDlg.title}</h3>
        <p className="confirm-body">{confirmDlg.body}</p>
        <div className="modal-actions">
          <button className={confirmDlg.danger===false?"btn-primary":"btn-danger solid"} autoFocus
            onClick={()=>{const r=confirmDlg.run;setConfirmDlg(null);r()}}>
            {confirmDlg.danger===false?<CheckIco/>:<TrashIco/>} {confirmDlg.label}</button>
          <button className="btn-ghost" onClick={()=>setConfirmDlg(null)}>Cancel</button>
        </div>
      </div>
    </div>
  </div>}

  {renameOpen&&current&&<div className="modal-overlay" onClick={e=>{if(e.target===e.currentTarget)setRenameOpen(false)}}>
    <div className="photo-modal small" role="dialog" aria-modal="true" aria-label="Rename section">
      <button className="modal-x" aria-label="Close" onClick={()=>setRenameOpen(false)}><CloseIco/></button>
      <div className="modal-fields">
        <h3>Rename section</h3>
        <label>Section name<input autoFocus value={renameVal}
          onChange={e=>setRenameVal(e.target.value)}
          onKeyDown={e=>{if(e.key==="Enter"&&renameVal.trim()){
            act("renameSection",{id:current.id,title:renameVal.trim(),subtitle:current.subtitle},"Renamed");
            setRenameOpen(false)}}}/></label>
        <div className="modal-actions">
          <button className="btn-primary" disabled={!renameVal.trim()} onClick={()=>{
            act("renameSection",{id:current.id,title:renameVal.trim(),subtitle:current.subtitle},"Renamed");
            setRenameOpen(false)}}><CheckIco/> Save name</button>
          <button className="btn-ghost" onClick={()=>setRenameOpen(false)}>Cancel</button>
        </div>
      </div>
    </div>
  </div>}

  {paletteOpen&&<div className="modal-overlay palette-overlay"
    onClick={e=>{if(e.target===e.currentTarget)setPaletteOpen(false)}}>
    <div className="palette" role="dialog" aria-modal="true" aria-label="Command palette">
      <div className="palette-input"><SearchIco/>
        <input autoFocus value={paletteQuery}
          onChange={e=>setPaletteQuery(e.target.value)}
          placeholder="Search actions — sections, rename, duplicates…"
          aria-label="Search actions"
          onKeyDown={e=>{
            if(e.key==="ArrowDown"){e.preventDefault();
              setPaletteIdx(i=>Math.min(paletteFiltered.length-1,i+1))}
            if(e.key==="ArrowUp"){e.preventDefault();
              setPaletteIdx(i=>Math.max(0,i-1))}
            if(e.key==="Enter"){const a=paletteFiltered[paletteIdx];
              if(a){setPaletteOpen(false);a.run()}}}}/>
        <span className="palette-kbd">esc</span>
      </div>
      <div className="palette-list" role="listbox" aria-label="Actions">
        {paletteFiltered.length===0&&
          <p className="palette-empty">No actions match “{paletteQuery}”.</p>}
        {paletteFiltered.map((a,i)=>(
          <button key={a.label} role="option" aria-selected={i===paletteIdx}
            className={"palette-item"+(i===paletteIdx?" on":"")}
            onMouseEnter={()=>setPaletteIdx(i)}
            onClick={()=>{setPaletteOpen(false);a.run()}}>
            <span className="palette-label">{a.label}</span>
            <span className="palette-hint">{a.hint}</span>
          </button>))}
      </div>
    </div>
  </div>}

  {renameBatchOpen&&<div className="modal-overlay"
    onClick={e=>{if(e.target===e.currentTarget)setRenameBatchOpen(false)}}>
    <div className="photo-modal small" role="dialog" aria-modal="true"
      aria-label="Batch rename photos">
      <button className="modal-x" aria-label="Close"
        onClick={()=>setRenameBatchOpen(false)}><CloseIco/></button>
      <div className="modal-fields">
        <h3>Batch rename</h3>
        <p className="tool-note">Rename captions from a pattern. Numbering
          follows the order shown below; nothing else about the photos
          changes.</p>
        <div className="segmented" role="radiogroup" aria-label="Rename scope">
          {([["selected",`Selected (${selected.size})`],
             ["shown",`Shown here (${visible.length})`],
             ["section",`All in ${currentTitle} (${secPhotos(sel).length})`]] as const)
            .map(([v,label])=>(
            <button key={v} role="radio" aria-checked={renameScope===v}
              disabled={v==="selected"&&!selected.size}
              className={"seg-btn"+(renameScope===v?" on":"")}
              onClick={()=>setRenameScope(v)}>{label}</button>))}
        </div>
        <label>Pattern
          <input autoFocus value={renamePattern}
            onChange={e=>setRenamePattern(e.target.value)}
            placeholder="{chapter} {n:02}"/></label>
        <div className="token-row" aria-label="Insert pattern token">
          {["{n}","{n:02}","{n:03}","{chapter}","{caption}","{location}"].map(tok=>(
            <button key={tok} className="token-chip"
              onClick={()=>setRenamePattern(p=>(p+" "+tok).trim())}>{tok}</button>))}
        </div>
        <div className="rename-preview" aria-label="Rename preview">
          {renamePreview.length===0&&
            <p className="tool-note">No photos in this scope.</p>}
          {renamePreview.slice(0,60).map(({photo,next})=>(
            <div className="rename-row" key={photo.id}>
              <span className="old">{photo.caption||"Untitled"}</span>
              <span aria-hidden="true">→</span>
              <span className="new">{next||"(blank — skipped)"}</span>
            </div>))}
          {renamePreview.length>60&&<p className="tool-note">
            Showing first 60 of {renamePreview.length} — all of them rename.</p>}
        </div>
        <div className="modal-actions">
          <button className="btn-primary" disabled={busy||!renamePreview.length}
            onClick={applyBatchRename}>
            {busy?"Renaming…":`Rename ${renamePreview.length} photos`}</button>
          <button className="btn-ghost"
            onClick={()=>setRenameBatchOpen(false)}>Cancel</button>
        </div>
      </div>
    </div>
  </div>}

  {dupeOpen&&<div className="modal-overlay"
    onClick={e=>{if(e.target===e.currentTarget)setDupeOpen(false)}}>
    <div className="photo-modal small" role="dialog" aria-modal="true"
      aria-label="Duplicate finder">
      <button className="modal-x" aria-label="Close"
        onClick={()=>setDupeOpen(false)}><CloseIco/></button>
      <div className="modal-fields">
        <h3>Possible duplicates</h3>
        <p className="tool-note">Grouped by identical image file, then by
          caption and location. This is a review list only — nothing is
          deleted automatically. Select a group to act on it yourself
          (delete still asks first, with undo).</p>
        <div className="modal-actions">
          <button className="btn-ghost" disabled={dupeChecking||!dupeGroups.length}
            onClick={checkDupeSizes}>
            {dupeChecking?"Checking file sizes…":"Check file sizes"}</button>
        </div>
        <div className="dupe-list">
          {dupeGroups.length===0&&
            <p className="tool-note">No duplicates found — every photo has a
              distinct file and caption.</p>}
          {dupeGroups.map((g,gi)=>(
            <div className="dupe-group" key={gi}>
              <p className="dupe-reason">{g.reason}</p>
              {g.photos.map(photo=>(
                <div className="dupe-row" key={photo.id}>
                  <img src={photo.url} alt="" loading="lazy"/>
                  <span className="dupe-meta">
                    <b>{photo.caption||"Untitled"}</b>
                    <small>{photo.sectionId?listTitle(photo.sectionId):POOL_TITLE}
                      {photo.location?` · ${photo.location}`:""}
                      {photo.hidden?" · hidden":""}
                      {dupeSizes[photo.id]?` · ${dupeSizes[photo.id]}`:""}</small>
                  </span>
                  <button className="btn-ghost"
                    onClick={()=>{setDupeOpen(false);
                      if(photo.sectionId!==sel&&!(photo.sectionId===null&&isPool))
                        setSel(photo.sectionId??POOL_ID);
                      openModal(photo)}}>Open</button>
                </div>))}
              <div className="modal-actions">
                <button className="btn-ghost"
                  onClick={()=>selectForReview(g.photos)}>
                  Select these for review</button>
              </div>
            </div>))}
        </div>
        <div className="modal-actions">
          <button className="btn-primary" onClick={()=>setDupeOpen(false)}>Done</button>
        </div>
      </div>
    </div>
  </div>}

  {profileOpen&&<div className="modal-overlay profile-overlay"
    onClick={e=>{if(e.target===e.currentTarget)setProfileOpen(false)}}>
    <div className="photo-modal profile-modal" role="dialog" aria-modal="true"
      aria-label="About and profile settings">
      <button className="modal-x" aria-label="Close"
        onClick={()=>setProfileOpen(false)}><CloseIco/></button>
      <div className="profile-preview" aria-label="About preview">
        <span className="field-label">Preview</span>
        <div className="profile-preview-card">
          {profileDraft.aboutImageUrl
            ?<img className="profile-preview-bg" src={profileDraft.aboutImageUrl}
              alt="" style={{objectPosition:`${profileDraft.aboutCrop.x}% ${profileDraft.aboutCrop.y}%`,
                transform:`scale(${profileDraft.aboutCrop.zoom})`,
                transformOrigin:`${profileDraft.aboutCrop.x}% ${profileDraft.aboutCrop.y}%`}}/>
            :<span className="profile-preview-bg profile-preview-auto">
              About background: automatic photo</span>}
          <div className="profile-preview-body">
            <div className="profile-preview-text">
              <h3>About</h3>
              {profileDraft.title&&
                <p className="profile-preview-role">{profileDraft.title}</p>}
              {profileDraft.bio.split(/\n\s*\n/).map((para,i)=>
                <p key={i}>{para.trim()}</p>)}
              <p className="profile-preview-links"><span>Contact</span>
                <span>{instagramHandle(profileDraft.instagramUrl)}</span></p>
            </div>
            <button type="button"
              className={"profile-preview-figure profile-change-target"+
                (profileDrop==="profile"?" drop-over":"")}
              aria-label="Change profile photo"
              title="Click to upload a new profile photo, or drop an image here"
              onClick={()=>{profileUploadFor.current="profile";
                profileFileRef.current?.click()}}
              onDragOver={dragProfileImage("profile")}
              onDragLeave={()=>setProfileDrop(null)}
              onDrop={dropProfileImage("profile")}>
              <img src={profileDraft.profileImageUrl||DEFAULT_PROFILE.profileImageUrl}
                alt={profileDraft.name}
                style={{
                  objectPosition:`${profileDraft.profileCrop.x}% ${profileDraft.profileCrop.y}%`,
                  transform:`scale(${profileDraft.profileCrop.zoom})`,
                  transformOrigin:`${profileDraft.profileCrop.x}% ${profileDraft.profileCrop.y}%`}}/>
              <span className="profile-change-pill"><PencilIco/> Change</span>
            </button>
          </div>
        </div>
        <p className="photo-crop-note">This is how the About section will
          look. Click the profile photo in the preview (or drop an image
          on it) to change it. Nothing changes on the site until you
          press Save profile.</p>
      </div>
      <div className="modal-fields profile-fields">
        <h3>About / profile</h3>
        <div className="profile-image-block profile-photo-block">
          <span className="field-label">Profile photo</span>
          <div className="profile-change-row">
            <button type="button"
              className={"profile-change-thumb profile-change-target"+
                (profileDrop==="profile"?" drop-over":"")}
              aria-label="Change profile photo"
              title="Click to upload a new profile photo, or drop an image here"
              onClick={()=>{profileUploadFor.current="profile";
                profileFileRef.current?.click()}}
              onDragOver={dragProfileImage("profile")}
              onDragLeave={()=>setProfileDrop(null)}
              onDrop={dropProfileImage("profile")}>
              <img src={profileDraft.profileImageUrl||DEFAULT_PROFILE.profileImageUrl}
                alt=""
                style={{
                  objectPosition:`${profileDraft.profileCrop.x}% ${profileDraft.profileCrop.y}%`,
                  transform:`scale(${profileDraft.profileCrop.zoom})`,
                  transformOrigin:`${profileDraft.profileCrop.x}% ${profileDraft.profileCrop.y}%`}}/>
              <span className="profile-change-pill"><PencilIco/> Change</span>
            </button>
            <div className="profile-change-copy">
              <p className="photo-crop-note">{isDefaultProfileImage
                ?"Using the default profile photo, also shown on Contact. Click it, drop an image on it, or pick one below to change it."
                :profileDraft.profileImagePhotoId
                  ?"Using a photo from your sections, also shown on Contact. If it is hidden or moved to the private pool, the default profile photo returns."
                  :"Using an uploaded image, also shown on Contact. It is not added to any section."}</p>
              <div className="modal-actions">
                <button type="button" className="btn-primary"
                  disabled={!!profileUploading}
                  onClick={()=>{profileUploadFor.current="profile";
                    profileFileRef.current?.click()}}>
                  <UploadIco/> {profileUploading==="profile"?"Uploading…":"Upload new photo"}</button>
                <button type="button" className="btn-ghost"
                  onClick={()=>{setPickerQuery("");setPickerFor("profile")}}>
                  Choose from photos</button>
                {!isDefaultProfileImage&&
                  <button type="button" className="btn-ghost"
                    onClick={revertProfileImage}>
                    Use default photo</button>}
              </div>
            </div>
          </div>
          {profileDraft.profileImageUrl&&
            <FocalCrop url={profileDraft.profileImageUrl}
              value={profileDraft.profileCrop}
              onChange={c=>patchProfile({profileCrop:c})}
              label="Profile photo crop focal point"/>}
        </div>

        <label>Name<input value={profileDraft.name}
          onChange={e=>patchProfile({name:e.target.value})}/></label>
        <label>Title (optional, shown under About)
          <input value={profileDraft.title}
            placeholder="e.g. Landscape and wildlife photographer"
            onChange={e=>patchProfile({title:e.target.value})}/></label>
        <label>Bio<textarea rows={7} value={profileDraft.bio}
          onChange={e=>patchProfile({bio:e.target.value})}/></label>
        <span className="photo-crop-note">Blank line between paragraphs.
          Clearing the bio restores the current text on save.</span>
        <label>Email<input type="email" value={profileDraft.email}
          onChange={e=>patchProfile({email:e.target.value})}/></label>
        <label>Instagram URL<input value={profileDraft.instagramUrl}
          onChange={e=>patchProfile({instagramUrl:e.target.value})}/></label>

        <div className="profile-image-block">
          <span className="field-label">Photo protection</span>
          <p className="photo-crop-note">Public copies are capped at
            {profileDraft.photoMaxWidth}px{profileDraft.photoWatermark
             ?" with a small © Sabrina Do credit burned in":""}.
            1600px with no watermark is the current site. 1200px and/or
            a watermark make prints and training scrapes harder, at
            some cost to how sharp the site looks. Your call — nothing
            changes until you save.</p>
          <div className="modal-actions">
            <button type="button" aria-pressed={profileDraft.photoMaxWidth===1600}
              className={"chip"+(profileDraft.photoMaxWidth===1600?" on":"")}
              onClick={()=>patchProfile({photoMaxWidth:1600})}>1600px</button>
            <button type="button" aria-pressed={profileDraft.photoMaxWidth===1200}
              className={"chip"+(profileDraft.photoMaxWidth===1200?" on":"")}
              onClick={()=>patchProfile({photoMaxWidth:1200})}>1200px</button>
            <button type="button" aria-pressed={profileDraft.photoWatermark}
              className={"chip"+(profileDraft.photoWatermark?" on":"")}
              onClick={()=>patchProfile({photoWatermark:!profileDraft.photoWatermark})}>
              Watermark {profileDraft.photoWatermark?"on":"off"}</button>
          </div>
          <p className="photo-crop-note">Selected works on the homepage
            are your favorited photos ({photos.filter(x=>x.favorite&&!x.hidden&&x.sectionId).length} marked).
            Mark up to 12 with the heart / Selected works toggle on a photo.</p>
        </div>

        <div className="profile-image-block">
          <span className="field-label">About background image</span>
          <p className="photo-crop-note">{profileDraft.aboutImageUrl
            ?profileDraft.aboutImagePhotoId
              ?"Using a photo from your sections. If it is hidden or moved to the private pool, About falls back to the automatic photo."
              :"Using an uploaded image. It is not added to any section."
            :"Automatic: the site picks the About background photo for you."}</p>
          <div className="modal-actions">
            <button type="button" className="btn-ghost"
              onClick={()=>{setPickerQuery("");setPickerFor("about")}}>
              Choose from photos</button>
            <button type="button" className="btn-ghost"
              disabled={!!profileUploading}
              onClick={()=>{profileUploadFor.current="about";
                profileFileRef.current?.click()}}>
              {profileUploading==="about"?"Uploading…":"Upload image"}</button>
            {profileDraft.aboutImageUrl&&
              <button type="button" className="btn-ghost"
                onClick={()=>patchProfile({aboutImageUrl:"",
                  aboutImagePhotoId:"",aboutCrop:DEFAULT_CROP})}>
                Use automatic</button>}
          </div>
          {profileDraft.aboutImageUrl&&
            <FocalCrop url={profileDraft.aboutImageUrl}
              value={profileDraft.aboutCrop}
              onChange={c=>patchProfile({aboutCrop:c})}
              label="About background crop focal point"/>}
        </div>

        <input ref={profileFileRef} type="file" accept="image/*" hidden
          onChange={e=>{const f=e.target.files?.[0];
            if(f)void uploadProfileImage(f);e.target.value=""}}/>
        <div className="modal-actions">
          <button className="btn-ghost"
            onClick={()=>setProfileDraft(DEFAULT_PROFILE)}>
            Reset to current defaults</button>
        </div>
        <div className="modal-actions profile-save-bar">
          <button className="btn-primary" onClick={saveProfile}
            disabled={busy||!!profileUploading}>
            {busy?"Saving…":"Save profile"}</button>
          <button className="btn-ghost"
            onClick={()=>setProfileOpen(false)}>Cancel</button>
        </div>
      </div>
    </div>
  </div>}

  {pickerFor&&<div className="modal-overlay picker-overlay"
    onClick={e=>{if(e.target===e.currentTarget)setPickerFor(null)}}>
    <div className="photo-modal picker-modal" role="dialog" aria-modal="true"
      aria-label={pickerFor==="about"
        ?"Choose About background photo":"Choose profile photo"}>
      <button className="modal-x" aria-label="Close"
        onClick={()=>setPickerFor(null)}><CloseIco/></button>
      <div className="modal-fields">
        <h3>{pickerFor==="about"
          ?"Choose About background photo":"Choose profile photo"}</h3>
        <p className="photo-crop-note">Only photos already shown on the
          site are listed — private pool and hidden photos stay private.</p>
        <span className="search-wrap"><SearchIco/>
          <input className="search" type="search" autoFocus
            placeholder="Search caption or location" value={pickerQuery}
            onChange={e=>setPickerQuery(e.target.value)}
            aria-label="Search photos"/></span>
        {pickerPhotos.length===0
          ?<p className="admin-empty">No public photos match.</p>
          :<div className="picker-grid">
            {pickerPhotos.map(ph=>(
              <button key={ph.id} type="button" className="picker-item"
                onClick={()=>pickProfilePhoto(ph)}
                aria-label={`Use ${ph.caption||"photo"} from ${listTitle(ph.sectionId||POOL_ID)}`}>
                <img src={ph.url} alt="" loading="lazy"
                  style={{...cropImgStyle(ph),
                    objectFit:isDefaultCrop(photoCrop(ph))?"contain":"cover"} as React.CSSProperties}/>
                <span><b>{ph.caption||"No title"}</b>
                  <small>{listTitle(ph.sectionId||POOL_ID)}
                    {ph.location?` · ${ph.location}`:""}</small></span>
              </button>))}
          </div>}
        <div className="modal-actions">
          <button className="btn-ghost"
            onClick={()=>setPickerFor(null)}>Cancel</button>
        </div>
      </div>
    </div>
  </div>}

  {moveUndo&&<div className="undo-bar"><span>{moveUndo.label}</span>
    <button onClick={doMoveUndo}>Undo</button>
    <button aria-label="Dismiss" onClick={()=>setMoveUndo(null)}><CloseIco/></button></div>}
  {undo&&<div className="undo-bar"><span>{undo.label}</span>
    <button onClick={doUndo}>Undo</button>
    <button aria-label="Dismiss" onClick={()=>setUndo(null)}><CloseIco/></button></div>}
  {toast&&!undo&&!moveUndo&&<div className="toast" role="status">{toast}</div>}
 </div>;
}
