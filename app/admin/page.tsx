"use client";
import {useEffect,useState} from "react";
import "../globals.css";
export default function Admin(){
 const [pw,setPw]=useState(""); const [msg,setMsg]=useState(""); const [data,setData]=useState<any>(null);
 const [title,setTitle]=useState(""); const [sec,setSec]=useState(""); const [cap,setCap]=useState("");
 const load=()=>fetch("/api/content").then(r=>r.json()).then(d=>{setData(d);setSec(d.sections[0]?.id||"")});
 useEffect(()=>{load()},[]);
 async function login(){ const r=await fetch("/api/admin/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({password:pw})});
   const d=await r.json(); setMsg(r.ok?"logged in ✅":d.error); }
 async function act(action:string,payload:any){ const r=await fetch("/api/admin/content",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action,payload})});
   const d=await r.json(); if(r.ok){setData(d);setMsg("saved ✅")}else setMsg(d.error); }
 async function upload(files:FileList){ for(const f of Array.from(files)){
   const fd=new FormData(); fd.append("file",f);
   const r=await fetch("/api/admin/upload",{method:"POST",body:fd}); const d=await r.json();
   if(!r.ok){setMsg(d.error);return;}
   await act("addPhoto",{id:crypto.randomUUID(),sectionId:sec,url:d.url,caption:cap||f.name.replace(/\.[^.]+$/,""),location:"",date:"",sort:Date.now()%100000});
 } }
 if(!data) return <div className="admin">loading…</div>;
 return <div className="admin">
  <h1 style={{fontSize:44}}>photo admin 🫧</h1>
  <p><a href="/">← back to gallery</a> · database: {data.configured?"connected ✅":"not connected — seed photos shown, edits need DATABASE_URL"}</p>
  <div className="card"><h2>login</h2>
    <input type="password" placeholder="admin password" value={pw} onChange={e=>setPw(e.target.value)}/>
    <button onClick={login}>log in</button>
    <p>Setup (one time, in Vercel → project → Settings → Environment Variables, Production, then redeploy):<br/>
    <code>ADMIN_PASSWORD</code> = a password only you know · <code>DATABASE_URL</code> = Neon connection string (new Neon project or same account, separate tables <code>sabrina_photo_*</code>) · <code>BLOB_READ_WRITE_TOKEN</code> = added automatically when you create a Vercel Blob store and connect it.</p>
    {msg&&<p><b>{msg}</b></p>}</div>
  <div className="card"><h2>upload photos</h2>
    <select value={sec} onChange={e=>setSec(e.target.value)}>{data.sections.map((s:any)=><option key={s.id} value={s.id}>{s.title}</option>)}</select>
    <input placeholder="caption (optional)" value={cap} onChange={e=>setCap(e.target.value)}/>
    <div className="drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();upload(e.dataTransfer.files)}}>
      drag &amp; drop photos here<br/><input type="file" accept="image/*" multiple onChange={e=>e.target.files&&upload(e.target.files)}/></div></div>
  <div className="card"><h2>sections</h2>
    <input placeholder="new section title" value={title} onChange={e=>setTitle(e.target.value)}/>
    <button onClick={()=>act("createSection",{id:title.toLowerCase().replace(/[^a-z0-9]+/g,"-")+"-"+Date.now()%10000,title,subtitle:"",sort:data.sections.length})}>+ create section</button>
    {data.sections.map((s:any,i:number)=><div className="row" key={s.id}><b>{s.title}</b>
      <button onClick={()=>{const t=prompt("rename section",s.title); if(t) act("renameSection",{id:s.id,title:t,subtitle:s.subtitle})}}>rename</button>
      <button onClick={()=>{if(i===0)return; const a=[...data.sections];[a[i-1],a[i]]=[a[i],a[i-1]];
        act("reorderSections",{sections:a.map((x:any,j:number)=>({id:x.id,sort:j}))})}}>↑</button>
      <button onClick={()=>confirm("delete section + its photos?")&&act("deleteSection",{id:s.id})}>delete</button>
    </div>)}</div>
  <div className="card"><h2>photos ({data.photos.length})</h2>
    {data.photos.map((p:any,i:number)=><div className="row" key={p.id}><img src={p.url} alt=""/><span>{p.caption}</span>
      <select value={p.sectionId} onChange={e=>act("reorderPhotos",{photos:[{id:p.id,sort:p.sort??i,sectionId:e.target.value}]})}>
        {data.sections.map((s:any)=><option key={s.id} value={s.id}>{s.title}</option>)}</select>
      <button onClick={()=>{if(i===0)return; const a=[...data.photos];[a[i-1],a[i]]=[a[i],a[i-1]];
        act("reorderPhotos",{photos:a.map((x:any,j:number)=>({id:x.id,sort:j,sectionId:x.sectionId}))})}}>↑</button>
      <button onClick={()=>confirm("delete photo?")&&act("deletePhoto",{id:p.id})}>delete</button>
    </div>)}</div>
 </div>;
}
