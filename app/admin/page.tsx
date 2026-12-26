"use client";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import "../globals.css";

type Sec={id:string;title:string;subtitle:string;sort?:number};
type Photo={id:string;sectionId:string;url:string;caption:string;location:string;date:string;sort?:number;favorite?:boolean;hidden?:boolean};
type Pending={file:File;url:string;caption:string;location:string};
type Mode="normal"|"select"|"edit";
const useIso=typeof window!=="undefined"?useLayoutEffect:useEffect;
const heart=(filled:boolean)=>(<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M12 20.5C6 16.5 3 13.2 3 9.6 3 6.8 5.1 5 7.6 5c1.7 0 3.4 1 4.4 2.5C13 6 14.7 5 16.4 5 18.9 5 21 6.8 21 9.6c0 3.6-3 6.9-9 10.9z" fill={filled?"currentColor":"none"} stroke="currentColor" strokeWidth="1.8"/></svg>);

export default function Admin(){
 const [pw,setPw]=useState(""); const [authed,setAuthed]=useState(false);
 const [data,setData]=useState<{configured:boolean;sections:Sec[];photos:Photo[]}|null>(null);
 const [sel,setSel]=useState(""); const [toast,setToast]=useState("");
 const [busy,setBusy]=useState(false); const [pending,setPending]=useState<Pending[]>([]);
 const [newTitle,setNewTitle]=useState(""); const [dragOver,setDragOver]=useState(false);
 const [mode,setMode]=useState<Mode>("normal");
 const [selected,setSelected]=useState<Set<string>>(new Set());
 const [query,setQuery]=useState(""); const [filter,setFilter]=useState("all"); const [sortBy,setSortBy]=useState("manual");
 const [draftSecs,setDraftSecs]=useState<string[]|null>(null);
 const [draftPhotos,setDraftPhotos]=useState<Record<string,string[]>|null>(null);
 const [drag,setDrag]=useState<{kind:string;id:string;x:number;y:number;w:number;h:number;img:string;title:string}|null>(null);
 const [modal,setModal]=useState<Photo|null>(null);
 const [mCap,setMCap]=useState(""); const [mLoc,setMLoc]=useState(""); const [mSec,setMSec]=useState("");
 const [mFav,setMFav]=useState(false); const [mHid,setMHid]=useState(false);
 const [bulkEdit,setBulkEdit]=useState(false);
 const [bCap,setBCap]=useState(""); const [bLoc,setBLoc]=useState("");
 const [bUseCap,setBUseCap]=useState(true); const [bUseLoc,setBUseLoc]=useState(false);
 const [undo,setUndo]=useState<{photos:Photo[];label:string}|null>(null);
 const fileRef=useRef<HTMLInputElement>(null);
 const photoEls=useRef(new Map<string,HTMLElement>()); const secEls=useRef(new Map<string,HTMLElement>());
 const flipRef=useRef<{kind:string;rects:Map<string,DOMRect>}|null>(null);
 const suppressClick=useRef(0); const lastPick=useRef<string|null>(null);
 const paint=useRef<{on:boolean;add:boolean}|null>(null);
 const undoTimer=useRef<any>(null);

 const say=(m:string)=>{if(!m)return;setToast(m);setTimeout(()=>setToast(""),3600)};
 const load=async()=>{const r=await fetch("/api/content");const d=await r.json();
   setData(d);setSel(s=>s&&d.sections.some((x:Sec)=>x.id===s)?s:(d.sections[0]?.id||""))};
 const loadAdmin=async()=>{const r=await fetch("/api/admin/content");
   if(r.ok){const d=await r.json();setData(d);
     setSel(s=>s&&d.sections.some((x:Sec)=>x.id===s)?s:(d.sections[0]?.id||""));return true}return false};
 useEffect(()=>{load()},[]);
 async function login(e?:React.FormEvent){e?.preventDefault();setBusy(true);
   const r=await fetch("/api/admin/login",{method:"POST",headers:{"content-type":"application/json"},
     body:JSON.stringify({password:pw})});const d=await r.json();setBusy(false);
   if(r.ok){setAuthed(true);await loadAdmin();say("Welcome back, Sabrina")}else say(d.error||"Wrong password — try again")}
 async function act(action:string,payload:any,ok="Saved"){
   setBusy(true);
   const r=await fetch("/api/admin/content",{method:"POST",headers:{"content-type":"application/json"},
     body:JSON.stringify({action,payload})});const d=await r.json();setBusy(false);
   if(r.ok){setData(d);say(ok);return d}
   if(r.status===401){setAuthed(false);say("Session expired — log in again")}
   else say(d.error||"Something went wrong");return null}

 const secs=data?.sections||[]; const photos=data?.photos||[];
 const secPhotos=(id:string)=>photos.filter(p=>p.sectionId===id);
 const orderedSecs:Sec[]=mode==="edit"&&draftSecs
   ?draftSecs.map(id=>secs.find(s=>s.id===id)).filter(Boolean) as Sec[]:secs;
 const basePhotos:Photo[]=mode==="edit"&&draftPhotos&&draftPhotos[sel]
   ?draftPhotos[sel].map(id=>photos.find(p=>p.id===id)).filter(Boolean) as Photo[]:secPhotos(sel);
 const current=secs.find(s=>s.id===sel);
 const coverId=secPhotos(sel).find(p=>!p.hidden)?.id;
 let visible=basePhotos.filter(p=>{
   if(filter==="favorites"&&!p.favorite)return false;
   if(filter==="hidden"&&!p.hidden)return false;
   if(filter==="visible"&&p.hidden)return false;
   const q=query.trim().toLowerCase();
   return !q||(p.caption+" "+p.location).toLowerCase().includes(q)});
 if(sortBy==="name")visible=[...visible].sort((a,b)=>(a.caption||"").localeCompare(b.caption||""));
 if(sortBy==="date")visible=[...visible].sort((a,b)=>(b.date||"").localeCompare(a.date||""));
 const selPhotos=photos.filter(p=>selected.has(p.id));

 /* ---------- edit (rearrange) mode ---------- */
 function enterEdit(){
   setQuery("");setFilter("all");setSortBy("manual");setSelected(new Set());
   setDraftSecs(secs.map(s=>s.id));
   const dp:Record<string,string[]>={};secs.forEach(s=>dp[s.id]=secPhotos(s.id).map(p=>p.id));
   setDraftPhotos(dp);setMode("edit")}
 function cancelEdit(){setDraftSecs(null);setDraftPhotos(null);setMode("normal");say("Rearranging cancelled")}
 async function doneEdit(){
   if(!draftSecs||!draftPhotos){setMode("normal");return}
   const secChanged=draftSecs.join()!==secs.map(s=>s.id).join();
   const changedSecs=secs.filter(s=>(draftPhotos[s.id]||[]).join()!==secPhotos(s.id).map(p=>p.id).join());
   if(secChanged){if(!await act("reorderSections",{sections:draftSecs.map((id,i)=>({id,sort:i}))},""))return}
   for(const s of changedSecs){
     if(!await act("reorderPhotos",{photos:draftPhotos[s.id].map((id,i)=>({id,sort:i,sectionId:s.id}))},""))return}
   setDraftSecs(null);setDraftPhotos(null);setMode("normal");
   say(secChanged||changedSecs.length?"Order saved":"No changes")}
 const captureFlip=(kind:string)=>{
   const map=kind==="photo"?photoEls.current:secEls.current;const rects=new Map<string,DOMRect>();
   map.forEach((el,id)=>rects.set(id,el.getBoundingClientRect()));flipRef.current={kind,rects}};
 useIso(()=>{
   const f=flipRef.current;if(!f)return;flipRef.current=null;
   const map=f.kind==="photo"?photoEls.current:secEls.current;
   map.forEach((el,id)=>{const old=f.rects.get(id);if(!old)return;
     const now=el.getBoundingClientRect();const dx=old.left-now.left,dy=old.top-now.top;
     if(dx||dy)el.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:"none"}],
       {duration:240,easing:"cubic-bezier(.22,1,.36,1)"})})});
 function moveDraft(kind:string,id:string,toIndex:number){
   if(kind==="photo"&&draftPhotos){
     const list=[...(draftPhotos[sel]||[])];const a=list.indexOf(id);
     if(a<0||a===toIndex)return;captureFlip("photo");
     list.splice(a,1);list.splice(toIndex,0,id);
     setDraftPhotos({...draftPhotos,[sel]:list});
   }else if(kind==="section"&&draftSecs){
     const list=[...draftSecs];const a=list.indexOf(id);
     if(a<0||a===toIndex)return;captureFlip("section");
     list.splice(a,1);list.splice(toIndex,0,id);setDraftSecs(list)}}
 function startDrag(kind:string,id:string,img:string,title:string,e:React.PointerEvent){
   if(mode!=="edit")return;
   if(e.pointerType==="mouse"&&e.button!==0)return;
   const el=e.currentTarget as HTMLElement;const r=el.getBoundingClientRect();
   const st={active:false,sx:e.clientX,sy:e.clientY,timer:0 as any};
   const activate=(x:number,y:number)=>{if(st.active)return;st.active=true;
     (navigator as any).vibrate?.(12);
     setDrag({kind,id,x:x-(e.clientX-r.left),y:y-(e.clientY-r.top),w:r.width,h:kind==="photo"?r.width*0.82:r.height,img,title})};
   if(e.pointerType!=="mouse")st.timer=setTimeout(()=>activate(e.clientX,e.clientY),220);
   const move=(ev:PointerEvent)=>{
     if(!st.active){
       if(e.pointerType==="mouse"&&Math.hypot(ev.clientX-st.sx,ev.clientY-st.sy)>7)activate(ev.clientX,ev.clientY);
       else if(e.pointerType!=="mouse"&&Math.hypot(ev.clientX-st.sx,ev.clientY-st.sy)>12){clearTimeout(st.timer);cleanup();return}
       else return}
     ev.preventDefault();
     setDrag(d=>d?{...d,x:ev.clientX-(e.clientX-r.left),y:ev.clientY-(e.clientY-r.top)}:d);
     if(ev.clientY<70)window.scrollBy(0,-14);else if(ev.clientY>innerHeight-70)window.scrollBy(0,14);
     const map=kind==="photo"?photoEls.current:secEls.current;
     const list=kind==="photo"?(draftPhotos?.[sel]||[]):(draftSecs||[]);
     map.forEach((node,tid)=>{if(tid===id)return;const b=node.getBoundingClientRect();
       if(ev.clientX>b.left&&ev.clientX<b.right&&ev.clientY>b.top&&ev.clientY<b.bottom)
         moveDraft(kind,id,list.indexOf(tid))})};
   const up=()=>{clearTimeout(st.timer);cleanup();
     if(st.active){suppressClick.current=Date.now();setDrag(null)}};
   const cleanup=()=>{window.removeEventListener("pointermove",move);
     window.removeEventListener("pointerup",up);window.removeEventListener("pointercancel",up)};
   window.addEventListener("pointermove",move,{passive:false});
   window.addEventListener("pointerup",up);window.addEventListener("pointercancel",up)}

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
   setSelected(prev=>{const n=new Set(prev);
     paint.current!.add?n.add(p.id):n.delete(p.id);return n})}
 const clearSel=()=>{setSelected(new Set());lastPick.current=null};

 /* ---------- bulk + undo ---------- */
 function offerUndo(deleted:Photo[],label:string){
   clearTimeout(undoTimer.current);setUndo({photos:deleted,label});
   undoTimer.current=setTimeout(()=>setUndo(null),12000)}
 async function deletePhotos(list:Photo[]){
   if(!list.length)return;
   if(!confirm(`Delete ${list.length} photo${list.length>1?"s":""}? You can undo for a few seconds after.`))return;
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
 function pickFiles(files:FileList|File[]){
   const imgs=Array.from(files).filter(f=>f.type.startsWith("image/"));
   if(!imgs.length){say("Those weren't image files");return}
   setPending(p=>[...p,...imgs.map(f=>({file:f,url:URL.createObjectURL(f),
     caption:f.name.replace(/\.[^.]+$/,"").replace(/[-_]+/g," "),location:current?.title||""}))]);
   say(imgs.length+" photo"+(imgs.length>1?"s":"")+" ready — check captions, then Save")}
 async function savePending(){
   if(!sel){say("Pick a section first");return} setBusy(true);let n=0;
   for(const p of pending){
     const fd=new FormData();fd.append("file",p.file);
     const r=await fetch("/api/admin/upload",{method:"POST",body:fd});const d=await r.json();
     if(!r.ok){say(d.error||"Upload failed");setBusy(false);return}
     const ok=await act("addPhoto",{id:crypto.randomUUID(),sectionId:sel,url:d.url,
       caption:p.caption,location:p.location,date:"",sort:Date.now()%1000000+n},"");
     if(!ok){setBusy(false);return} n++}
   setPending([]);setBusy(false);await loadAdmin();
   say(n+" photo"+(n>1?"s":"")+" added to "+(current?.title||"section"))}
 async function createSection(){
   const t=newTitle.trim();if(!t){say("Type a section name first");return}
   const id=t.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+(Date.now()%10000);
   if(await act("createSection",{id,title:t,subtitle:"",sort:secs.length},"Section “"+t+"” created")){
     setNewTitle("");setSel(id)}}

 /* ---------- modal ---------- */
 function openModal(p:Photo){setModal(p);setMCap(p.caption||"");setMLoc(p.location||"");
   setMSec(p.sectionId);setMFav(!!p.favorite);setMHid(!!p.hidden)}
 useEffect(()=>{const h=(e:KeyboardEvent)=>{if(e.key==="Escape"){setModal(null);setBulkEdit(false)}};
   window.addEventListener("keydown",h);return()=>window.removeEventListener("keydown",h)},[]);
 async function saveModal(){if(!modal)return;
   const d=await act("updatePhoto",{id:modal.id,caption:mCap,location:mLoc,
     date:modal.date||"",sectionId:mSec,favorite:mFav,hidden:mHid},"Caption saved");
   if(d)setModal(null)}

 if(!data) return <div className="admin2"><p className="admin-loading">Loading your photos…</p></div>;
 if(!authed) return <div className="admin2 admin-login-wrap">
   <form className="admin-login" onSubmit={login}>
     <p className="eyebrow">Sabrina Do Photography</p>
     <h1>Photo admin</h1>
     <p className="admin-sub">Log in to add photos and sections.</p>
     <label>Password
       <input type="password" autoFocus value={pw} onChange={e=>setPw(e.target.value)}
         placeholder="Your admin password"/></label>
     <button className="btn-primary" disabled={busy||!pw}>{busy?"Checking…":"Log in"}</button>
     <a href="/">← Back to gallery</a>
   </form>
   {toast&&<div className="toast">{toast}</div>}
 </div>;

 return <div className={"admin2"+(mode==="edit"?" editing":"")+(mode==="select"?" selecting":"")}>
  <header className="admin-head">
    <div><p className="eyebrow">Sabrina Do Photography</p>
      <h1>Photo admin</h1>
      <p className="admin-sub">{photos.length} photos · {secs.length} sections
        {photos.some(p=>p.hidden)?` · ${photos.filter(p=>p.hidden).length} hidden`:""}
        {photos.some(p=>p.favorite)?` · ${photos.filter(p=>p.favorite).length} favorites`:""}</p></div>
    <div className="main-actions">
      {mode==="normal"&&<>
        <button className="btn-ghost" onClick={()=>setMode("select")}>Select</button>
        <button className="btn-primary" onClick={enterEdit}>Edit</button></>}
      {mode==="select"&&<button className="btn-primary" onClick={()=>{setMode("normal");clearSel()}}>Done</button>}
      {mode==="edit"&&<>
        <button className="btn-ghost" onClick={cancelEdit} disabled={busy}>Cancel</button>
        <button className="btn-primary" onClick={doneEdit} disabled={busy}>{busy?"Saving…":"Done"}</button></>}
      <a className="btn-ghost" href="/">View site</a>
    </div>
  </header>

  {mode==="edit"&&<div className="edit-bar">
    <b>Rearranging</b><span>Drag photos or sections into place
      {typeof window!=="undefined"&&matchMedia("(pointer:coarse)").matches?" — press and hold a photo, then drag":""}.
      Arrow keys work too. Done saves, Cancel reverts.</span></div>}

  <div className="admin-layout">
   <aside className="admin-side">
    <div className="side-head"><h2>Sections</h2>
      <span>{mode==="edit"?"drag to reorder":secs.length+" albums"}</span></div>
    {orderedSecs.map(s=>{const ps=secPhotos(s.id);const cover=ps.find(p=>!p.hidden)||ps[0];return (
      <div key={s.id}
        ref={el=>{el?secEls.current.set(s.id,el):secEls.current.delete(s.id)}}
        tabIndex={mode==="edit"?0:-1}
        onPointerDown={e=>startDrag("section",s.id,cover?.url||"",s.title,e)}
        onKeyDown={e=>{if(mode!=="edit"||!draftSecs)return;const i=draftSecs.indexOf(s.id);
          if(e.key==="ArrowUp"&&i>0){e.preventDefault();moveDraft("section",s.id,i-1)}
          if(e.key==="ArrowDown"&&i<draftSecs.length-1){e.preventDefault();moveDraft("section",s.id,i+1)}}}
        className={"sec-card"+(s.id===sel?" on":"")+(drag?.id===s.id?" drag-slot":"")}
        onClick={()=>{if(Date.now()-suppressClick.current<250)return;setSel(s.id)}}>
        {cover?<img src={cover.url} alt="" draggable={false}/>:<span className="sec-empty">＋</span>}
        <span className="sec-meta"><b>{s.title}</b><small>{ps.length} photos</small></span>
        {mode==="edit"&&<span className="drag-handle" aria-hidden="true">⠿</span>}
      </div>)})}
    {mode!=="edit"&&<div className="new-sec">
      <label>New section name
        <input value={newTitle} onChange={e=>setNewTitle(e.target.value)}
          placeholder="e.g. Iceland" onKeyDown={e=>e.key==="Enter"&&createSection()}/></label>
      <button className="btn-primary" onClick={createSection} disabled={busy}>＋ Create section</button>
    </div>}
   </aside>

   <main className="admin-main">
    {current&&<>
    <div className="main-head">
      <h2>{current.title}</h2>
      {mode!=="edit"&&<div className="main-actions">
        <button className="btn-ghost" onClick={()=>{
          const t=prompt("Rename section",current.title);
          if(t?.trim())act("renameSection",{id:current.id,title:t.trim(),subtitle:current.subtitle},"Renamed")}}>Rename</button>
        <button className="btn-danger" onClick={async()=>{
          const list=secPhotos(sel);
          if(confirm(`Delete “${current.title}” and its ${list.length} photos? This can't be undone.`)){
            const d=await act("deleteSection",{id:current.id},"Section deleted");
            if(d&&d.sections[0])setSel(d.sections[0].id)}}}>Delete section</button>
      </div>}
    </div>

    {mode!=="edit"&&<div className="admin-toolbar">
      <input className="search" placeholder="Search caption or location" value={query}
        onChange={e=>setQuery(e.target.value)} aria-label="Search photos"/>
      <select value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filter">
        <option value="all">All photos</option><option value="favorites">Favorites</option>
        <option value="visible">Visible</option><option value="hidden">Hidden</option></select>
      <select value={sortBy} onChange={e=>setSortBy(e.target.value)} aria-label="Sort">
        <option value="manual">Sort: manual order</option>
        <option value="date">Sort: date</option><option value="name">Sort: name</option></select>
      {mode==="select"&&<>
        <button className="btn-ghost" onClick={()=>setSelected(prev=>{
          const n=new Set(prev);visible.forEach(p=>n.add(p.id));return n})}>Select all shown</button>
        <button className="btn-ghost" onClick={clearSel}>Clear</button></>}
    </div>}

    {mode==="normal"&&<div className={"dropzone"+(dragOver?" over":"")}
      onDragOver={e=>{e.preventDefault();setDragOver(true)}}
      onDragLeave={()=>setDragOver(false)}
      onDrop={e=>{e.preventDefault();setDragOver(false);pickFiles(e.dataTransfer.files)}}
      onClick={()=>fileRef.current?.click()}>
      <span className="drop-icon">＋</span>
      <b>Add photos to {current.title}</b>
      <span>Drag and drop here, or click to choose from your computer</span>
      <input ref={fileRef} type="file" accept="image/*" multiple hidden
        onChange={e=>{if(e.target.files)pickFiles(e.target.files);e.target.value=""}}/>
    </div>}

    {mode==="normal"&&pending.length>0&&<div className="pending">
      <h3>Ready to save ({pending.length})</h3>
      {pending.map((p,i)=>(
        <div className="pending-row" key={p.url}>
          <img src={p.url} alt=""/>
          <label>Caption<input value={p.caption} onChange={e=>
            setPending(q=>q.map((x,j)=>j===i?{...x,caption:e.target.value}:x))}/></label>
          <label>Location<input value={p.location} onChange={e=>
            setPending(q=>q.map((x,j)=>j===i?{...x,location:e.target.value}:x))}/></label>
          <button className="btn-ghost" onClick={()=>setPending(q=>q.filter((_,j)=>j!==i))}>Remove</button>
        </div>))}
      <div className="pending-actions">
        <button className="btn-primary" onClick={savePending} disabled={busy}>
          {busy?"Saving…":"Save "+pending.length+" photo"+(pending.length>1?"s":"")+" to "+current.title}</button>
        <button className="btn-ghost" onClick={()=>setPending([])}>Cancel</button>
      </div>
    </div>}

    <h3 className="photos-head">{visible.length} of {secPhotos(sel).length} photos
      <span>{mode==="edit"?" drag to rearrange":mode==="select"?" tap to select · shift-click for a range · drag across photos to paint-select":" click a photo to edit its caption"}</span></h3>
    {visible.length===0&&<p className="admin-empty">No photos match.</p>}
    <div className="photo-grid" onPointerUp={()=>paint.current=null}>
      {visible.map((p,idx)=>{
        const isSel=selected.has(p.id);
        return (
        <figure key={p.id}
          ref={el=>{el?photoEls.current.set(p.id,el):photoEls.current.delete(p.id)}}
          tabIndex={mode==="edit"?0:-1}
          className={(isSel?"picked ":"")+(drag?.id===p.id?"drag-slot ":"")+(p.hidden?"is-hidden":"")}
          onPointerDown={e=>{
            if(mode==="edit")startDrag("photo",p.id,p.url,p.caption,e);
            else if(mode==="select"&&e.pointerType==="mouse"){
              paint.current={on:true,add:!isSel};togglePick(p,e as any);
              const up=()=>{paint.current=null;window.removeEventListener("pointerup",up)};
              window.addEventListener("pointerup",up)}}}
          onPointerEnter={()=>{if(mode==="select")paintPick(p)}}
          onKeyDown={e=>{if(mode!=="edit"||!draftPhotos)return;
            const list=draftPhotos[sel]||[];const i=list.indexOf(p.id);
            if(e.key==="ArrowLeft"&&i>0){e.preventDefault();moveDraft("photo",p.id,i-1)}
            if(e.key==="ArrowRight"&&i<list.length-1){e.preventDefault();moveDraft("photo",p.id,i+1)}}}
          onClick={e=>{
            if(Date.now()-suppressClick.current<250)return;
            if(mode==="normal")openModal(p);
            else if(mode==="select"&&(e as any).pointerType!=="mouse")togglePick(p,e)}}>
          <span className="tile-img">
            <img src={p.url} alt={p.caption} loading="lazy" draggable={false}/>
            {mode==="edit"&&<span className="order-badge">{idx+1}</span>}
            {mode==="select"&&<span className={"pick-badge"+(isSel?" on":"")}>{isSel?"✓":""}</span>}
            {p.id===coverId&&mode!=="edit"&&<span className="cover-badge">Cover</span>}
            {p.hidden&&<span className="hidden-badge">Hidden</span>}
            {p.favorite&&<span className="fav-badge">{heart(true)}</span>}
          </span>
          <figcaption>
            <span className="cap-text">{p.caption||"Untitled"}</span>
            {p.location&&<small className="cap-loc">{p.location}</small>}
          </figcaption>
        </figure>)})}
    </div>
    </>}
   </main>
  </div>

  {mode==="select"&&<div className="bulk-bar">
    <b>{selected.size} selected</b>
    <select aria-label="Move selected to section" value="" disabled={!selected.size||busy}
      onChange={async e=>{const t=e.target.value;if(!t)return;
        const name=secs.find(s=>s.id===t)?.title;
        if(await act("bulkMove",{ids:[...selected],sectionId:t},`Moved ${selected.size} to ${name}`))clearSel()}}>
      <option value="">Move to…</option>
      {secs.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}
    </select>
    <button className="btn-ghost" disabled={!selected.size} onClick={()=>setBulkEdit(true)}>Caption / location</button>
    <button className="btn-ghost" disabled={!selected.size||busy} onClick={async()=>{
      const fav=!selPhotos.every(p=>p.favorite);
      await act("bulkFavorite",{ids:[...selected],favorite:fav},fav?"Favorited":"Unfavorited")}}>
      {selPhotos.length&&selPhotos.every(p=>p.favorite)?"Unfavorite":"Favorite"}</button>
    <button className="btn-ghost" disabled={!selected.size||busy} onClick={async()=>{
      const hid=!selPhotos.every(p=>p.hidden);
      await act("bulkHidden",{ids:[...selected],hidden:hid},hid?"Hidden from site":"Shown on site")}}>
      {selPhotos.length&&selPhotos.every(p=>p.hidden)?"Show":"Hide"}</button>
    <button className="btn-ghost" disabled={!selected.size||busy} onClick={async()=>{
      if(await act("duplicatePhotos",{ids:[...selected]},`Duplicated ${selected.size}`))clearSel()}}>Duplicate</button>
    <button className="btn-ghost" disabled={!selected.size} onClick={()=>download(selPhotos)}>Download</button>
    <button className="btn-danger" disabled={!selected.size||busy}
      onClick={()=>deletePhotos(selPhotos)}>Delete</button>
  </div>}

  {drag&&<div className="drag-ghost" style={{left:drag.x,top:drag.y,width:drag.w}}>
    {drag.img&&<img src={drag.img} alt="" style={{height:drag.h}}/>}
    <span>{drag.title}</span></div>}

  {modal&&<div className="modal-overlay" onClick={e=>{if(e.target===e.currentTarget)setModal(null)}}>
    <div className="photo-modal" role="dialog" aria-modal="true" aria-label="Edit photo">
      <button className="modal-x" aria-label="Close" onClick={()=>setModal(null)}>×</button>
      <img className="modal-img" src={modal.url} alt={modal.caption}/>
      <div className="modal-fields">
        <label>Caption<input autoFocus value={mCap} onChange={e=>setMCap(e.target.value)}
          onKeyDown={e=>e.key==="Enter"&&saveModal()}/></label>
        <label>Location<input value={mLoc} onChange={e=>setMLoc(e.target.value)}
          onKeyDown={e=>e.key==="Enter"&&saveModal()}/></label>
        <label>Section<select value={mSec} onChange={e=>setMSec(e.target.value)}>
          {secs.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label>
        <div className="modal-toggles">
          <button className={"chip"+(mFav?" on":"")} onClick={()=>setMFav(!mFav)}>{heart(mFav)} Favorite</button>
          <button className={"chip"+(mHid?" on":"")} onClick={()=>setMHid(!mHid)}>{mHid?"Hidden from site":"Visible on site"}</button>
        </div>
        <div className="modal-actions">
          <button className="btn-primary" onClick={saveModal} disabled={busy}>{busy?"Saving…":"Save"}</button>
          <button className="btn-ghost" onClick={()=>setModal(null)}>Cancel</button>
        </div>
        <div className="modal-more">
          <button className="btn-ghost" disabled={busy} onClick={async()=>{
            if(await act("setCover",{id:modal.id,sectionId:modal.sectionId},"Set as section cover"))setModal(null)}}>Set as cover</button>
          <button className="btn-ghost" disabled={busy} onClick={async()=>{
            if(await act("duplicatePhotos",{ids:[modal.id]},"Duplicated"))setModal(null)}}>Duplicate</button>
          <button className="btn-ghost" onClick={()=>download([modal])}>Download</button>
          <button className="btn-danger" disabled={busy} onClick={()=>deletePhotos([modal])}>Delete</button>
        </div>
      </div>
    </div>
  </div>}

  {bulkEdit&&<div className="modal-overlay" onClick={e=>{if(e.target===e.currentTarget)setBulkEdit(false)}}>
    <div className="photo-modal small" role="dialog" aria-modal="true" aria-label="Bulk edit">
      <button className="modal-x" aria-label="Close" onClick={()=>setBulkEdit(false)}>×</button>
      <div className="modal-fields">
        <h3>Edit {selected.size} photos</h3>
        <label className="check"><input type="checkbox" checked={bUseCap}
          onChange={e=>setBUseCap(e.target.checked)}/> Set caption for all</label>
        <label>Caption<input value={bCap} disabled={!bUseCap} onChange={e=>setBCap(e.target.value)}/></label>
        <label className="check"><input type="checkbox" checked={bUseLoc}
          onChange={e=>setBUseLoc(e.target.checked)}/> Set location for all</label>
        <label>Location<input value={bLoc} disabled={!bUseLoc} onChange={e=>setBLoc(e.target.value)}/></label>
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

  {undo&&<div className="undo-bar"><span>{undo.label}</span>
    <button onClick={doUndo}>Undo</button>
    <button aria-label="Dismiss" onClick={()=>setUndo(null)}>×</button></div>}
  {toast&&!undo&&<div className="toast">{toast}</div>}
 </div>;
}
