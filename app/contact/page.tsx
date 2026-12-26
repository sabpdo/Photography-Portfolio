"use client";
import {useEffect,useMemo,useState} from "react";
import "../globals.css";
type P={id:string;sectionId:string;url:string;caption:string;location:string;favorite?:boolean};
type S={id:string;title:string};
const sized=(u:string,w:number)=>u.includes("static.wixstatic.com")?u.replace(/w_\d+,h_\d+/g,`w_${w},h_${w}`):u;
const PRINT_SIZES=["8 × 10 in","11 × 14 in","16 × 20 in","24 × 36 in","Not sure yet"];
const TOPICS=["Collaboration","Print inquiry","Other"];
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
 const [secs,setSecs]=useState<S[]>([]); const [photos,setPhotos]=useState<P[]>([]);
 const [name,setName]=useState(""); const [email,setEmail]=useState("");
 const [topic,setTopic]=useState(TOPICS[0]); const [message,setMessage]=useState("");
 const [photoId,setPhotoId]=useState<string|null>(null);
 const [size,setSize]=useState(PRINT_SIZES[1]);
 const [busy,setBusy]=useState(false); const [sent,setSent]=useState(false);
 const [error,setError]=useState(""); const [website,setWebsite]=useState("");
 const isPrint=topic==="Print inquiry";
 useEffect(()=>{const q=new URLSearchParams(location.search);
   const pid=q.get("print"),sz=q.get("size");
   if(pid){setPhotoId(pid);setTopic("Print inquiry")}
   if(sz&&PRINT_SIZES.includes(sz))setSize(sz);
   fetch("/api/content").then(r=>r.ok?r.json():null).then(d=>{
     if(d){setSecs(d.sections||[]);setPhotos(d.photos||[])}}).catch(()=>{})},[]);
 const picker=useMemo(()=>{
   const favs=photos.filter(x=>x.favorite);
   let list=favs.length?favs.slice(0,12)
     :secs.map(sec=>photos.find(x=>x.sectionId===sec.id)).filter(Boolean) as P[];
   const chosen=photos.find(x=>x.id===photoId);
   if(chosen&&!list.some(x=>x.id===chosen.id))list=[chosen,...list];
   return list},[photos,secs,photoId]);
 const chosen=photos.find(x=>x.id===photoId)||null;
 const secTitle=(id:string)=>secs.find(x=>x.id===id)?.title||"";
 const mailto=()=>{
   const subject=isPrint
     ?`Print inquiry: ${chosen?.caption||"photograph"} (${size})`
     :`${topic} — from ${name||"your website"}`;
   const body=[message,"",name,email,
     isPrint&&chosen?`Photograph: ${chosen.caption} (${secTitle(chosen.sectionId)})`:"",
     isPrint?`Print size: ${size}`:""].filter(Boolean).join("\n");
   return `mailto:sabpdo@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`};
 async function submit(e:React.FormEvent){
   e.preventDefault();setError("");
   if(!name.trim()){setError("Please add your name.");return}
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())){
     setError("Please add a valid email so Sabrina can reply.");return}
   if(message.trim().length<3){setError("Please write a short message.");return}
   if(isPrint&&!photoId){setError("Please choose a photograph for the print.");return}
   setBusy(true);
   try{
     const r=await fetch("/api/inquiry",{method:"POST",
       headers:{"content-type":"application/json"},
       body:JSON.stringify({kind:isPrint?"print":"contact",name:name.trim(),
         email:email.trim(),topic,message:message.trim(),website,
         photoId:isPrint?photoId:"",photoCaption:chosen?.caption||"",
         printSize:isPrint?size:""})});
     const d=await r.json().catch(()=>({}));
     if(!r.ok)throw new Error(d.error||"Something went wrong. Please try again.");
     setSent(true);
   }catch(err:any){setError(err?.message||"Something went wrong. Please try again.")}
   setBusy(false)}
 return <main>
  <section className="talk talk-page">
    <nav className="talk-nav" aria-label="Primary"><a href="/">Home</a><a href="/#work">Work</a><a href="/#about">About</a><a href="/#prints">Prints</a>
      <span className="on" aria-current="page">Contact</span></nav>
    <div className="talk-body contact-body">
      <div className="contact-intro">
        <h1 className="talk-title">Let’s talk.</h1>
        <p>For collaborations, prints, and enquiries. Send the form and
          Sabrina will reply by email — or write directly:</p>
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
         <h2>Thanks{name?`, ${name.split(" ")[0]}`:""} — your message was sent.</h2>
         <p>{isPrint
           ?`Your print inquiry${chosen?` for “${chosen.caption}”`:""} (${size}) is with Sabrina. She'll reply to ${email} with details. No payment has been taken.`
           :`Sabrina will reply to ${email}.`}</p>
         <div className="contact-sent-actions">
           <a className="btn-primary" href="/">Back to the photographs <ArrowRight/></a>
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
        {isPrint&&<div className="print-fields">
          <div className="field-label">Choose a photograph</div>
          {picker.length>0
          ?<div className="print-thumbs contact-thumbs" role="radiogroup"
              aria-label="Choose a photograph to print">
             {picker.map(ph=>(
               <button key={ph.id} type="button" role="radio"
                 aria-checked={photoId===ph.id}
                 aria-label={`${ph.caption||"Photograph"}, ${secTitle(ph.sectionId)}`}
                 className={`print-thumb${photoId===ph.id?" on":""}`}
                 onClick={()=>setPhotoId(ph.id)}>
                 <img src={sized(ph.url,300)} alt="" loading="lazy" decoding="async"/>
                 <span>{ph.caption}</span>
               </button>))}
           </div>
          :<p className="contact-note">Loading photographs…</p>}
          {chosen&&<figure className="print-preview contact-preview">
            <span className="mat"><img src={sized(chosen.url,800)} alt={chosen.caption}/></span>
            <figcaption>{chosen.caption} — {secTitle(chosen.sectionId)}</figcaption>
          </figure>}
          <div className="field-label" id="contact-size-label">Print size</div>
          <div className="size-chips" role="radiogroup" aria-labelledby="contact-size-label">
            {PRINT_SIZES.map(sz=>(
              <button key={sz} type="button" role="radio" aria-checked={size===sz}
                className={`size-chip${size===sz?" on":""}`}
                onClick={()=>setSize(sz)}>{sz}</button>))}
          </div>
          <p className="contact-note">Prints are made to order and priced by
            reply — no payment is taken here.</p>
        </div>}
        <div className="contact-row">
          <label>Your name
            <input value={name} onChange={e=>setName(e.target.value)}
              autoComplete="name" placeholder="Your name"/></label>
          <label>Email
            <input type="email" value={email} onChange={e=>setEmail(e.target.value)}
              autoComplete="email" placeholder="you@example.com"/></label>
        </div>
        <label>{isPrint?"Anything Sabrina should know?":"Message"}
          <textarea value={message} onChange={e=>setMessage(e.target.value)} rows={5}
            placeholder={isPrint
              ?"Framing, timing, where it will hang…"
              :"Tell Sabrina a little about what you have in mind…"}/></label>
        <input className="hp-field" tabIndex={-1} autoComplete="off" aria-hidden="true"
          value={website} onChange={e=>setWebsite(e.target.value)} name="website"/>
        {error&&<div className="contact-error" role="alert">
          <p>{error}</p>
          <a href={mailto()}>Email Sabrina instead <ArrowUpRight/></a>
        </div>}
        <button className="btn-primary contact-submit" disabled={busy}>
          {busy?"Sending…":isPrint?"Send print inquiry":"Send message"} <ArrowRight/></button>
        <p className="contact-note">Prefer email?{" "}
          <a href={mailto()}>Write to sabpdo@gmail.com</a> with this filled in.</p>
      </form>}
      </div>
    </div>
    <footer className="talk-foot"><span>© Sabrina Do Photography</span>
      <span>New York — and elsewhere</span><a className="foot-admin" href="/admin">admin</a></footer>
  </section>
 </main>;
}
