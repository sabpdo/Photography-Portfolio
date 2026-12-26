"use client";
import {useEffect,useRef,useState} from "react";
import "../globals.css";

type Sec={id:string;title:string;subtitle:string;sort?:number};
type Photo={id:string;sectionId:string;url:string;caption:string;location:string;date:string;sort?:number};
type Pending={file:File;url:string;caption:string;location:string};

export default function Admin(){
 const [pw,setPw]=useState(""); const [authed,setAuthed]=useState(false);
 const [data,setData]=useState<{configured:boolean;sections:Sec[];photos:Photo[]}|null>(null);
 const [sel,setSel]=useState<string>(""); const [toast,setToast]=useState("");
 const [busy,setBusy]=useState(false); const [pending,setPending]=useState<Pending[]>([]);
 const [newTitle,setNewTitle]=useState(""); const [dragOver,setDragOver]=useState(false);
 const dragPhoto=useRef<string|null>(null); const dragSec=useRef<string|null>(null);
 const fileRef=useRef<HTMLInputElement>(null);

 const say=(m:string)=>{setToast(m);setTimeout(()=>setToast(""),3600)};
 const load=async()=>{const r=await fetch("/api/content");const d=await r.json();
   setData(d);setSel(s=>s&&d.sections.some((x:Sec)=>x.id===s)?s:(d.sections[0]?.id||""))};
 useEffect(()=>{load()},[]);
 async function login(e?:React.FormEvent){e?.preventDefault();setBusy(true);
   const r=await fetch("/api/admin/login",{method:"POST",headers:{"content-type":"application/json"},
     body:JSON.stringify({password:pw})});const d=await r.json();setBusy(false);
   if(r.ok){setAuthed(true);say("Welcome back, Sabrina ✓")}else say(d.error||"Wrong password — try again")}
 async function act(action:string,payload:any,ok="Saved ✓"){
   setBusy(true);
   const r=await fetch("/api/admin/content",{method:"POST",headers:{"content-type":"application/json"},
     body:JSON.stringify({action,payload})});const d=await r.json();setBusy(false);
   if(r.ok){setData(d);say(ok);return true}
   if(r.status===401){setAuthed(false);say("Session expired — log in again")}
   else say(d.error||"Something went wrong");return false}
 const secs=data?.sections||[]; const photos=data?.photos||[];
 const secPhotos=(id:string)=>photos.filter(p=>p.sectionId===id);
 const current=secs.find(s=>s.id===sel);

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
   setPending([]);setBusy(false);await load();
   say("✓ "+n+" photo"+(n>1?"s":"")+" added to "+(current?.title||"section"))}
 async function createSection(){
   const t=newTitle.trim();if(!t){say("Type a section name first");return}
   const id=t.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+(Date.now()%10000);
   if(await act("createSection",{id,title:t,subtitle:"",sort:secs.length},"✓ Section “"+t+"” created")){
     setNewTitle("");setSel(id)}}
 async function dropPhoto(targetId:string){
   const src=dragPhoto.current;dragPhoto.current=null;
   if(!src||src===targetId)return;
   const list=[...secPhotos(sel)];const a=list.findIndex(p=>p.id===src);
   const b=list.findIndex(p=>p.id===targetId);if(a<0||b<0)return;
   const [m]=list.splice(a,1);list.splice(b,0,m);
   await act("reorderPhotos",{photos:list.map((p,i)=>({id:p.id,sort:i,sectionId:sel}))},"Order saved ✓")}
 async function dropSec(targetId:string){
   const src=dragSec.current;dragSec.current=null;
   if(!src||src===targetId)return;
   const list=[...secs];const a=list.findIndex(s=>s.id===src);
   const b=list.findIndex(s=>s.id===targetId);if(a<0||b<0)return;
   const [m]=list.splice(a,1);list.splice(b,0,m);
   await act("reorderSections",{sections:list.map((s,i)=>({id:s.id,sort:i}))},"Section order saved ✓")}

 if(!data) return <div className="admin2"><p className="admin-loading">Loading your photos…</p></div>;
 if(!authed) return <div className="admin2 admin-login-wrap">
   <form className="admin-login" onSubmit={login}>
     <p className="eyebrow">Sabrina Do Photography</p>
     <h1>Photo admin</h1>
     <p className="admin-sub">Log in to add photos and sections.</p>
     <label>Password
       <input type="password" autoFocus value={pw} onChange={e=>setPw(e.target.value)}
         placeholder="Your admin password"/></label>
     <button className="btn-primary" disabled={busy||!pw}>{busy?"Checking…":"Log in →"}</button>
     <a href="/">← Back to gallery</a>
   </form>
   {toast&&<div className="toast">{toast}</div>}
 </div>;

 return <div className="admin2">
  <header className="admin-head">
    <div><p className="eyebrow">Sabrina Do Photography</p>
      <h1>Photo admin</h1>
      <p className="admin-sub">{photos.length} photos · {secs.length} sections
        {data.configured?" · database connected ✓":" · ⚠ database not connected"}</p></div>
    <a className="btn-ghost" href="/">View site ↗</a>
  </header>

  <div className="admin-layout">
   <aside className="admin-side">
    <div className="side-head"><h2>Sections</h2><span>drag to reorder</span></div>
    {secs.map(s=>{const ps=secPhotos(s.id);return (
      <div key={s.id} draggable
        onDragStart={()=>dragSec.current=s.id}
        onDragOver={e=>e.preventDefault()} onDrop={()=>dropSec(s.id)}
        className={"sec-card"+(s.id===sel?" on":"")} onClick={()=>setSel(s.id)}>
        {ps[0]?<img src={ps[0].url} alt=""/>:<span className="sec-empty">＋</span>}
        <span className="sec-meta"><b>{s.title}</b><small>{ps.length} photos</small></span>
        <span className="drag-handle" title="Drag to reorder">⠿</span>
      </div>)})}
    <div className="new-sec">
      <label>New section name
        <input value={newTitle} onChange={e=>setNewTitle(e.target.value)}
          placeholder="e.g. Iceland" onKeyDown={e=>e.key==="Enter"&&createSection()}/></label>
      <button className="btn-primary" onClick={createSection} disabled={busy}>＋ Create section</button>
    </div>
   </aside>

   <main className="admin-main">
    {current&&<>
    <div className="main-head">
      <h2>{current.title}</h2>
      <div className="main-actions">
        <button className="btn-ghost" onClick={()=>{
          const t=prompt("Rename section",current.title);
          if(t?.trim())act("renameSection",{id:current.id,title:t.trim(),subtitle:current.subtitle},"Renamed ✓")}}>Rename</button>
        <button className="btn-danger" onClick={()=>{
          if(confirm(`Delete “${current.title}” and its ${secPhotos(sel).length} photos? This can't be undone.`))
            act("deleteSection",{id:current.id},"Section deleted")}}>Delete section</button>
      </div>
    </div>

    <div className={"dropzone"+(dragOver?" over":"")}
      onDragOver={e=>{e.preventDefault();setDragOver(true)}}
      onDragLeave={()=>setDragOver(false)}
      onDrop={e=>{e.preventDefault();setDragOver(false);pickFiles(e.dataTransfer.files)}}
      onClick={()=>fileRef.current?.click()}>
      <span className="drop-icon">＋</span>
      <b>Add photos to {current.title}</b>
      <span>Drag &amp; drop here, or click to choose from your computer</span>
      <input ref={fileRef} type="file" accept="image/*" multiple hidden
        onChange={e=>{if(e.target.files)pickFiles(e.target.files);e.target.value=""}}/>
    </div>

    {pending.length>0&&<div className="pending">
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

    <h3 className="photos-head">Photos in {current.title} <span>drag to reorder · click caption to edit</span></h3>
    {secPhotos(sel).length===0&&<p className="admin-empty">No photos yet — drop some above ↑</p>}
    <div className="photo-grid">
      {secPhotos(sel).map(p=>(
        <figure key={p.id} draggable
          onDragStart={()=>dragPhoto.current=p.id}
          onDragOver={e=>e.preventDefault()} onDrop={()=>dropPhoto(p.id)}>
          <img src={p.url} alt={p.caption} loading="lazy"/>
          <figcaption>
            <button className="cap-edit" title="Edit caption / location" onClick={()=>{
              const c=prompt("Caption",p.caption);if(c===null)return;
              const l=prompt("Location",p.location||"");if(l===null)return;
              act("updatePhoto",{id:p.id,caption:c,location:l,date:p.date||"",sectionId:sel},"Caption saved ✓")}}>
              {p.caption||"Untitled"} ✎</button>
            <span className="photo-actions">
              <select aria-label="Move to section" value={sel} onChange={e=>
                act("updatePhoto",{id:p.id,caption:p.caption,location:p.location,date:p.date||"",sectionId:e.target.value},"Moved ✓")}>
                {secs.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
              <button className="btn-danger small" onClick={()=>{
                if(confirm(`Delete “${p.caption}”?`))act("deletePhoto",{id:p.id},"Photo deleted")}}>Delete</button>
            </span>
          </figcaption>
        </figure>))}
    </div>
    </>}
   </main>
  </div>
  {toast&&<div className="toast">{toast}</div>}
 </div>;
}
