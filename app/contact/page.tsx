"use client";
import {useState} from "react";
import "../globals.css";
const TOPICS=["Collaboration","Other"];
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

export default function Contact(){
 const [shot,setShot]=useState(false);
 const [name,setName]=useState(""); const [email,setEmail]=useState("");
 const [topic,setTopic]=useState(TOPICS[0]); const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false); const [sent,setSent]=useState(false);
 const [error,setError]=useState(""); const [website,setWebsite]=useState("");
 const mailto=()=>`mailto:sabpdo@gmail.com?subject=${encodeURIComponent(`${topic} — from ${name||"your website"}`)}&body=${encodeURIComponent([message,"",name,email].filter(Boolean).join("\n"))}`;
 async function submit(e:React.FormEvent){
   e.preventDefault();setError("");
   if(!name.trim()){setError("Add your name.");return}
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())){
     setError("Add a valid email so I can reply.");return}
   if(message.trim().length<3){setError("Write a short message.");return}
   setBusy(true);
   try{
     const r=await fetch("/api/inquiry",{method:"POST",
       headers:{"content-type":"application/json"},
       body:JSON.stringify({kind:"contact",name:name.trim(),
         email:email.trim(),topic,message:message.trim(),website})});
     const d=await r.json().catch(()=>({}));
     if(!r.ok)throw new Error(d.error||"Something went wrong. Please try again.");
     setSent(true);
   }catch(err:any){setError(err?.message||"Something went wrong. Please try again.")}
   setBusy(false)}
 return <main>
  <section className="talk talk-page">
    <nav className="talk-nav" aria-label="Primary"><a className="brand-home contact-brand" href="/" aria-label="Sabrina Do, Photographer — home"><b>Sabrina Do</b><i>Photographer</i></a><a href="/">Home</a><a href="/#work">Work</a><a href="/#about">About</a>
      <span className="on" aria-current="page">Contact</span></nav>
    <div className="talk-body contact-body">
      <div className="contact-intro">
        <h1 className="talk-title">Let’s talk.</h1>
        <p>Want to work together, or just say hi? Send this form and
          I&rsquo;ll reply by email. Or write me directly:</p>
        <p className="talk-meta">
          <a href="mailto:sabpdo@gmail.com"><MailIco/> sabpdo@gmail.com</a><br/>
          <a href="https://www.instagram.com/sabrinaa.do"><IgIco/> @sabrinaa.do</a></p>
        <div className={`camera-wrap contact-camera${shot?" shot":""}`}
          onMouseMove={e=>{const r=e.currentTarget.getBoundingClientRect();
            e.currentTarget.style.setProperty("--rx",`${((e.clientY-r.top)/r.height-.5)*-9}deg`);
            e.currentTarget.style.setProperty("--ry",`${((e.clientX-r.left)/r.width-.5)*13}deg`)}}
          onMouseLeave={e=>{e.currentTarget.style.setProperty("--rx","0deg");e.currentTarget.style.setProperty("--ry","0deg")}}>
          <button type="button" className="camera-btn" aria-label="Take a photo"
            onClick={()=>{setShot(true);setTimeout(()=>setShot(false),1400)}}>

          </button>
        </div>
      </div>
      <div className="contact-card">
      {sent
      ?<div className="contact-sent" role="status">
         <span className="sent-check"><CheckIco/></span>
         <h2>Thanks{name?`, ${name.split(" ")[0]}`:""}. Message sent.</h2>
         <p>I&rsquo;ll reply to {email}.</p>
         <div className="contact-sent-actions">
           <a className="btn-primary" href="/">Back to the photos <ArrowRight/></a>
           <button className="btn-ghost" onClick={()=>{setSent(false);setMessage("")}}>
             Send another message</button>
         </div>
       </div>
      :<form className="contact-form" onSubmit={submit} noValidate>
        <div className="field-label" id="topic-label">What is this about?</div>
        <div className="segmented topic-toggle" role="radiogroup" aria-labelledby="topic-label">
          {TOPICS.map(t=>(
            <button key={t} type="button" role="radio" aria-checked={topic===t}
              className={`seg-btn${topic===t?" on":""}`}
              onClick={()=>setTopic(t)}>{t}</button>))}
        </div>
        <div className="contact-row">
          <label>Your name
            <input value={name} onChange={e=>setName(e.target.value)}
              autoComplete="name" placeholder="Your name"/></label>
          <label>Email
            <input type="email" value={email} onChange={e=>setEmail(e.target.value)}
              autoComplete="email" placeholder="you@example.com"/></label>
        </div>
        <label>Message
          <textarea value={message} onChange={e=>setMessage(e.target.value)} rows={5}
            placeholder="What do you have in mind?"/></label>
        <input className="hp-field" tabIndex={-1} autoComplete="off" aria-hidden="true"
          value={website} onChange={e=>setWebsite(e.target.value)} name="website"/>
        {error&&<div className="contact-error" role="alert">
          <p>{error}</p>
          <a href={mailto()}>Email me instead <ArrowUpRight/></a>
        </div>}
        <button className="btn-primary contact-submit" disabled={busy}>
          {busy?"Sending…":"Send message"} <ArrowRight/></button>
        <p className="contact-note">Prefer email?{" "}
          <a href={mailto()}>This opens a draft</a> to sabpdo@gmail.com.</p>
      </form>}
      </div>
    </div>
    <footer className="talk-foot"><span>© Sabrina Do Photography</span>
      <span>New York, NY</span><a className="foot-admin" href="/admin">admin</a></footer>
  </section>
 </main>;
}
