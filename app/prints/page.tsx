"use client";
import {useEffect,useState} from "react";
import "../globals.css";
import "../book.css";
import {SiteHeader,SiteFooter} from "../SiteChrome";
import {DEFAULT_PROFILE,normalizeProfile,instagramHandle}
 from "../../lib/profile";

const SIZES=["8 × 10 in","11 × 14 in","16 × 20 in","24 × 36 in","Not sure yet"];

export default function Prints(){
 const [profile,setProfile]=useState(DEFAULT_PROFILE);
 const [kind,setKind]=useState<"print"|"licensing">("print");
 const [name,setName]=useState("");const [email,setEmail]=useState("");
 const [photo,setPhoto]=useState("");const [size,setSize]=useState(SIZES[4]);
 const [message,setMessage]=useState("");const [website,setWebsite]=useState("");
 const [busy,setBusy]=useState(false);const [sent,setSent]=useState(false);
 const [error,setError]=useState("");
 useEffect(()=>{fetch("/api/content").then(r=>r.ok?r.json():null)
   .then(d=>{if(d?.profile)setProfile(normalizeProfile(d.profile))})
   .catch(()=>{})},[]);
 // Arriving from a photo's "Order a print" button prefills its title.
 useEffect(()=>{const q=new URLSearchParams(location.search).get("photo");
   if(q)setPhoto(q.slice(0,200))},[]);
 async function submit(e:React.FormEvent){
  e.preventDefault();setError("");
  if(!name.trim()){setError("Add your name.");return}
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())){
   setError("Enter a valid email, like you@example.com.");return}
  if(kind==="print"&&!photo.trim()){
   setError("Add the photo title, or open the photo and tap Order a print.");return}
  if(message.trim().length<3){setError("Write a short message.");return}
  setBusy(true);
  try{
   const r=await fetch("/api/inquiry",{method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({
     kind:kind==="print"?"print":"contact",
     topic:kind==="print"?"Print order":"Licensing",
     name:name.trim(),email:email.trim(),message:message.trim(),website,
     photoId:"",photoCaption:photo.trim(),
     printSize:kind==="print"?size:""})});
   const d=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(d.error||"Your message could not be sent. Please try again.");
   setSent(true);
  }catch(err:any){setError(err?.message||"Your message could not be sent.")}
  setBusy(false)}
 return <main className="talk talk-page">
  <div className="bk-showcase-top contact-top">
   <SiteHeader dark current="prints" name={profile.name}/>
  </div>
  <div className="talk-body contact-body prints-body">
   <div className="contact-intro">
    <h1 className="talk-title">Prints &amp; licensing.</h1>
    <p>Most photographs here are available as prints, and licensing
     is available for editorial and commercial use. Tell me which
     photo you have in mind and how you would like to use it, and
     I&rsquo;ll reply with sizes, pricing, and next steps.</p>
    <p className="talk-meta">
     <a href={`mailto:${profile.email}`}>{profile.email}</a><br/>
     <a href={profile.instagramUrl}>{instagramHandle(profile.instagramUrl)}</a></p>
   </div>
   <div className="contact-card">
    {sent
    ?<div className="contact-sent" role="status">
      <h2>Thanks{name?`, ${name.split(" ")[0]}`:""}. Message sent.</h2>
      <p>I&rsquo;ll reply to {email}.</p>
      <div className="contact-sent-actions">
       <a className="btn-primary" href="/">Photos</a>
       <button className="btn-ghost"
        onClick={()=>{setSent(false);setMessage("")}}>Send another</button>
      </div>
     </div>
    :<form className="contact-form" onSubmit={submit} noValidate aria-busy={busy}>
      <div className="segmented" role="group" aria-label="Inquiry type">
       {(["print","licensing"] as const).map(k=>(
        <button key={k} type="button" aria-pressed={kind===k}
         className={`seg-btn${kind===k?" on":""}`}
         onClick={()=>setKind(k)}>{k==="print"?"Order a print":"Licensing"}</button>))}
      </div>
      <div className="contact-row">
       <label>Your name
        <input value={name} disabled={busy} autoComplete="name"
         onChange={e=>setName(e.target.value)} placeholder="Your name"/></label>
       <label>Email
        <input type="email" value={email} disabled={busy} autoComplete="email"
         onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
      </div>
      <label>Photo title
       <input value={photo} disabled={busy}
        onChange={e=>setPhoto(e.target.value)}
        placeholder="Which photograph?"/></label>
      {kind==="print"&&<label>Print size
       <select value={size} disabled={busy}
        onChange={e=>setSize(e.target.value)}>
        {SIZES.map(s=><option key={s} value={s}>{s}</option>)}
       </select></label>}
      <label>Message
       <textarea value={message} disabled={busy} rows={5}
        onChange={e=>setMessage(e.target.value)}
        placeholder={kind==="print"
         ?"Where would it hang? Any framing in mind?"
         :"How would the photo be used, and for how long?"}/></label>
      <input className="hp-field" tabIndex={-1} autoComplete="off"
       aria-hidden="true" value={website}
       onChange={e=>setWebsite(e.target.value)} name="website"/>
      {error&&<div className="contact-error" role="alert"><p>{error}</p></div>}
      <button className="btn-primary contact-submit" disabled={busy}>
       {busy?"Sending…":kind==="print"?"Request print":"Request licensing"}</button>
     </form>}
   </div>
  </div>
  <SiteFooter name={profile.name} instagramUrl={profile.instagramUrl}/>
 </main>;
}
