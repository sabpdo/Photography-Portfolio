"use client";
import {useEffect,useRef,useState} from "react";
import "../globals.css";
import "../book.css";
import {SiteHeader,SiteFooter} from "../SiteChrome";
import {DEFAULT_PROFILE,normalizeProfile,instagramHandle}
 from "../../lib/profile";

const Ico=({d}:{d:string})=>(<svg className="ico" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
 aria-hidden="true"><path d={d}/></svg>);
const ArrowUpRight=()=><Ico d="M7 17 17 7M8 7h9v9"/>;
const ArrowRight=()=><Ico d="M5 12h14m-6-7 7 7-7 7"/>;
const CheckIco=()=><Ico d="m4.5 12.5 5 5 10-11"/>;
const MailIco=()=>(<svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
 <rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>);
const IgIco=()=>(<svg className="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor"
 strokeWidth="2" strokeLinecap="round" aria-hidden="true">
 <rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/>
 <circle cx="17.2" cy="6.8" r=".6" fill="currentColor"/></svg>);

type Field="name"|"email"|"message";
type Errors=Partial<Record<Field,string>>;

export default function Contact(){
 const [name,setName]=useState(""); const [email,setEmail]=useState("");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false); const [sent,setSent]=useState(false);
 const [errors,setErrors]=useState<Errors>({});
 const [formError,setFormError]=useState("");
 const [website,setWebsite]=useState("");
 // Profile settings from admin; defaults are the current public values,
 // so nothing changes until Sabrina edits them.
 const [profile,setProfile]=useState(DEFAULT_PROFILE);
 useEffect(()=>{fetch("/api/content").then(r=>r.ok?r.json():null)
   .then(d=>{if(d?.profile)setProfile(normalizeProfile(d.profile))})
   .catch(()=>{})},[]);
 const nameRef=useRef<HTMLInputElement>(null);
 const emailRef=useRef<HTMLInputElement>(null);
 const messageRef=useRef<HTMLTextAreaElement>(null);
 const mailto=()=>`mailto:${profile.email}?subject=${encodeURIComponent(`Message from ${name||"your website"}`)}&body=${encodeURIComponent([message,"",name,email].filter(Boolean).join("\n"))}`;
 const clearField=(field:Field)=>{
   setFormError("");
   setErrors(current=>{
     if(!current[field])return current;
     const next={...current};delete next[field];return next})};
 async function submit(e:React.FormEvent){
   e.preventDefault();setFormError("");
   const next:Errors={};
   if(!name.trim())next.name="Add your name.";
   if(!email.trim())next.email="Add your email.";
   else if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
     next.email="Enter a valid email, like you@example.com.";
   if(message.trim().length<3)next.message="Write a short message.";
   setErrors(next);
   const first=(["name","email","message"] as Field[]).find(f=>next[f]);
   if(first){
     ({name:nameRef,email:emailRef,message:messageRef}[first].current)?.focus();
     return}
   setBusy(true);
   try{
     const r=await fetch("/api/inquiry",{method:"POST",
       headers:{"content-type":"application/json"},
       body:JSON.stringify({kind:"contact",name:name.trim(),
         email:email.trim(),message:message.trim(),website})});
     const d=await r.json().catch(()=>({}));
     if(!r.ok)throw new Error(d.error||"Your message could not be sent. Please try again.");
     setSent(true);
   }catch(err:any){
     // Keep every typed value in place so a failed send loses nothing.
     setFormError(err?.message||"Your message could not be sent. Please try again.")}
   setBusy(false)}
 const fieldError=(field:Field)=>errors[field]
   ?<span className="contact-field-error" id={`contact-${field}-error`}>{errors[field]}</span>
   :null;
 return <main className="talk talk-page">
    <div className="bk-showcase-top contact-top">
      <SiteHeader dark current="contact" name={profile.name}/>
    </div>
    <div className="talk-body contact-body">
      <div className="contact-intro">
        <h1 className="talk-title">Let’s talk.</h1>
        <p>Send a message, or email me directly:</p>
        <p className="talk-meta">
          <a href={`mailto:${profile.email}`}><MailIco/> {profile.email}</a><br/>
          <a href={profile.instagramUrl}><IgIco/> {instagramHandle(profile.instagramUrl)}</a></p>
      </div>
      <figure className="contact-photo">
        <img src={profile.profileImageUrl||"/headshot.svg"} draggable={false} onContextMenu={e=>e.preventDefault()}
          alt={profile.name}
          style={profile.profileImageUrl?{
            objectPosition:`${profile.profileCrop.x}% ${profile.profileCrop.y}%`,
            transform:`scale(${profile.profileCrop.zoom})`,
            transformOrigin:`${profile.profileCrop.x}% ${profile.profileCrop.y}%`}
           :undefined}/>
      </figure>
      <div className="contact-card">
      {sent
      ?<div className="contact-sent" role="status">
         <span className="sent-check"><CheckIco/></span>
         <h2>Thanks{name?`, ${name.split(" ")[0]}`:""}. Message sent.</h2>
         <p>I&rsquo;ll reply to {email}.</p>
         <div className="contact-sent-actions">
           <a className="btn-primary" href="/">Photos <ArrowRight/></a>
           <button className="btn-ghost" onClick={()=>{setSent(false);setMessage("")}}>
             Send another message</button>
         </div>
       </div>
      :<form className="contact-form" onSubmit={submit} noValidate aria-busy={busy}>
        <div className="contact-row">
          <label>Your name
            <input ref={nameRef} value={name} disabled={busy}
              onChange={e=>{setName(e.target.value);clearField("name")}}
              autoComplete="name" placeholder="Your name"
              aria-invalid={!!errors.name}
              aria-describedby={errors.name?"contact-name-error":undefined}/>
            {fieldError("name")}</label>
          <label>Email
            <input ref={emailRef} type="email" value={email} disabled={busy}
              onChange={e=>{setEmail(e.target.value);clearField("email")}}
              autoComplete="email" placeholder="you@example.com"
              aria-invalid={!!errors.email}
              aria-describedby={errors.email?"contact-email-error":undefined}/>
            {fieldError("email")}</label>
        </div>
        <label>Message
          <textarea ref={messageRef} value={message} disabled={busy}
            onChange={e=>{setMessage(e.target.value);clearField("message")}}
            rows={5} placeholder="What do you have in mind?"
            aria-invalid={!!errors.message}
            aria-describedby={errors.message?"contact-message-error":undefined}/>
          {fieldError("message")}</label>
        <input className="hp-field" tabIndex={-1} autoComplete="off" aria-hidden="true"
          value={website} onChange={e=>setWebsite(e.target.value)} name="website"/>
        {busy&&<p className="contact-status" role="status">Sending your message…</p>}
        {formError&&<div className="contact-error" role="alert">
          <p>{formError} Your message is still here.</p>
          <a href={mailto()}>Email me instead <ArrowUpRight/></a>
        </div>}
        <button className="btn-primary contact-submit" disabled={busy}>
          {busy?"Sending…":"Send message"} <ArrowRight/></button>
      </form>}
      </div>
    </div>
    <SiteFooter name={profile.name} instagramUrl={profile.instagramUrl}/>
 </main>;
}
