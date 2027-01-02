"use client";
import {useRef,useState} from "react";
import "../talk.css";
import "../book.css";
import {SiteHeader,SiteFooter} from "../SiteChrome";
import {instagramHandle,type Profile} from "../../lib/profile";
import EmailLink from "../EmailLink";

const SIZES=["8 × 10 in","11 × 14 in","16 × 20 in","24 × 36 in","Not sure yet"];

export default function PrintsClient({profile,scrambledEmail,
 initialPhoto,initialPhotoId,thumbnail}:
 {profile:Profile;scrambledEmail:string;initialPhoto:string;
  initialPhotoId:string;
  thumbnail:{src:string;width:number;height:number;alt:string}|null}){
 const [kind,setKind]=useState<"print"|"licensing">("print");
 const [name,setName]=useState("");const [email,setEmail]=useState("");
 const [photo,setPhoto]=useState(initialPhoto);const [size,setSize]=useState(SIZES[4]);
 const [message,setMessage]=useState("");const [website,setWebsite]=useState("");
 const [busy,setBusy]=useState(false);const [sent,setSent]=useState(false);
 const [error,setError]=useState("");
 const [photoId,setPhotoId]=useState(initialPhotoId);
 const [fieldErrors,setFieldErrors]=useState<Record<string,string>>({});
 const startedAt=useRef(Date.now());
 const nameRef=useRef<HTMLInputElement>(null);
 const emailRef=useRef<HTMLInputElement>(null);
 const photoRef=useRef<HTMLInputElement>(null);
 const messageRef=useRef<HTMLTextAreaElement>(null);
 // Arriving from a photo's "Order a print" button prefills its title
 // and exact photo id server-side, so Sabrina knows precisely which
 // photograph — and the thumbnail below proves it to the visitor.
 const clearField=(f:string)=>setFieldErrors(cur=>{
   if(!cur[f])return cur;const n={...cur};delete n[f];return n});
 async function submit(e:React.FormEvent){
  e.preventDefault();setError("");
  const errs:Record<string,string>={};
  if(!name.trim())errs.name="Add your name.";
  if(!email.trim())errs.email="Add your email.";
  else if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
   errs.email="Enter a valid email, like you@example.com.";
  if(kind==="print"&&!photo.trim())
   errs.photo="Add the photo title, or open the photo and tap Order a print.";
  if(message.trim().length<3)errs.message="Write a short message.";
  setFieldErrors(errs);
  const first=(["name","email","photo","message"] as const)
   .find(f=>errs[f]);
  if(first){
   ({name:nameRef,email:emailRef,photo:photoRef,
     message:messageRef}[first].current)?.focus();
   return}
  setBusy(true);
  try{
   const r=await fetch("/api/inquiry",{method:"POST",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({
     kind:kind==="print"?"print":"contact",
     topic:kind==="print"?"Print order":"Licensing",
     name:name.trim(),email:email.trim(),
     message:(!photoId&&photo.trim()
       ?`Photo I'm asking about: ${photo.trim()}\n\n`:"")+message.trim(),
     hpConfirm:website,startedAt:startedAt.current,
     photoId,photoCaption:photoId?photo.trim():"",
     // (server canonicalizes the caption from photoId anyway)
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
     <EmailLink scrambled={scrambledEmail}/><br/>
     <a href={profile.instagramUrl}>{instagramHandle(profile.instagramUrl)}</a></p>
    <h2 className="prints-sizes-title">Sizes</h2>
    <ul className="prints-sizes">
     {SIZES.filter(s=>s!=="Not sure yet").map(s=>
      <li key={s}><span>{s}</span><span>Price on request</span></li>)}
    </ul>
    <p className="prints-sizes-note">Other sizes and licensing are
     quoted by email — tell me the photo and how you would use it.</p>
    {thumbnail&&<figure className="prints-thumb">
     <img src={thumbnail.src} width={thumbnail.width}
      height={thumbnail.height} alt={thumbnail.alt}
      loading="eager" decoding="async" draggable={false}/>
     <figcaption>{initialPhoto||"The photograph you opened"}</figcaption>
    </figure>}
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
      <div className="segmented" role="radiogroup" aria-label="Inquiry type">
       {(["print","licensing"] as const).map(k=>(
        <button key={k} type="button" role="radio" aria-checked={kind===k}
         className={`seg-btn${kind===k?" on":""}`}
         onClick={()=>setKind(k)}>{k==="print"?"Order a print":"Licensing"}</button>))}
      </div>
      <div className="contact-row">
       <label>Your name
        <input ref={nameRef} value={name} disabled={busy} autoComplete="name"
         required aria-invalid={!!fieldErrors.name}
         aria-describedby={fieldErrors.name?"prints-name-error":undefined}
         onChange={e=>{setName(e.target.value);clearField("name")}}
         placeholder="Your name"/>
        {fieldErrors.name&&<span className="contact-field-error"
         id="prints-name-error">{fieldErrors.name}</span>}</label>
       <label>Email
        <input ref={emailRef} type="email" value={email} disabled={busy}
         autoComplete="email" required aria-invalid={!!fieldErrors.email}
         aria-describedby={fieldErrors.email?"prints-email-error":undefined}
         onChange={e=>{setEmail(e.target.value);clearField("email")}}
         placeholder="you@example.com"/>
        {fieldErrors.email&&<span className="contact-field-error"
         id="prints-email-error">{fieldErrors.email}</span>}</label>
      </div>
      <label>Photo title
       <input ref={photoRef} value={photo} disabled={busy}
        required={kind==="print"} aria-invalid={!!fieldErrors.photo}
        aria-describedby={fieldErrors.photo?"prints-photo-error":
         photoId?"prints-photo-note":undefined}
        onChange={e=>{setPhoto(e.target.value);clearField("photo");
         // Editing the title away from the linked photo drops the
         // exact-id claim; the typed title is then what's sent.
         if(photoId)setPhotoId("")}}
        placeholder="Which photograph?"/>
       {photoId&&!fieldErrors.photo&&<span className="contact-field-note"
        id="prints-photo-note">Linked to the exact photograph you opened.</span>}
       {fieldErrors.photo&&<span className="contact-field-error"
        id="prints-photo-error">{fieldErrors.photo}</span>}</label>
      {kind==="print"&&<label>Print size
       <select value={size} disabled={busy}
        onChange={e=>setSize(e.target.value)}>
        {SIZES.map(s=><option key={s} value={s}>{s}</option>)}
       </select></label>}
      <label>Message
       <textarea ref={messageRef} value={message} disabled={busy} rows={5}
        required aria-invalid={!!fieldErrors.message}
        aria-describedby={fieldErrors.message?"prints-message-error":undefined}
        onChange={e=>{setMessage(e.target.value);clearField("message")}}
        placeholder={kind==="print"
         ?"Where would it hang? Any framing in mind?"
         :"How would the photo be used, and for how long?"}/>
       {fieldErrors.message&&<span className="contact-field-error"
        id="prints-message-error">{fieldErrors.message}</span>}</label>
      <span className="hp-field" aria-hidden="true" inert>
       <input tabIndex={-1} autoComplete="new-password" value={website}
        onChange={e=>setWebsite(e.target.value)} name="hp_confirm"/>
      </span>
      {busy&&<p className="contact-status" role="status">Sending your message…</p>}
      {error&&<div className="contact-error" role="alert"><p>{error} Your message is still here.</p></div>}
      <button className="btn-primary contact-submit" disabled={busy}>
       {busy?"Sending…":kind==="print"?"Request print":"Request licensing"}</button>
     </form>}
   </div>
  </div>
  <SiteFooter name={profile.name} instagramUrl={profile.instagramUrl}/>
 </main>;
}
