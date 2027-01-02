"use client";

/* Shared homepage/contact chrome. Keep the markup in one place so the
   header height, type, spacing, and footer cannot drift by page. */
export const ChromeIco=({d}:{d:string})=>(<svg className="ico" viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
 aria-hidden="true"><path d={d}/></svg>);

export function SiteHeader({dark,onHome,onAbout,onChapters,onClose,current,name="Sabrina Do",navLabel="Primary"}:
 {dark?:boolean;onHome?:()=>void;onAbout?:()=>void;
  onChapters?:()=>void;onClose?:()=>void;current?:"contact"|"prints";name?:string;navLabel?:string}){
 return <div className={`bk-top${dark?" bk-top-dark":""}`}>
  <a className="bk-name" href="/" aria-label={`${name} — home`}
    onClick={onHome?e=>{e.preventDefault();onHome()}:undefined}>{name}</a>
  <nav aria-label={navLabel}>
   {onChapters
    ?<button onClick={onChapters}>Chapters</button>
    :<a href="/#work">Chapters</a>}
   {onAbout
    ?<button onClick={onAbout}>About</button>
    :<a href="/#about">About</a>}
   {current==="prints"
    ?<span className="on" aria-current="page">Prints</span>
    :<a href="/prints">Prints</a>}
   {current==="contact"
    ?<span className="on" aria-current="page">Contact</span>
    :<a href="/contact">Contact</a>}
   {onClose&&<button className="bk-close-x" aria-label="Close chapter"
     onClick={onClose}><ChromeIco d="M6 6l12 12M18 6L6 18"/></button>}
  </nav>
 </div>;
}

export function SiteFooter({name="Sabrina Do",
 instagramUrl="https://www.instagram.com/sabrinaa.do"}:
 {name?:string;instagramUrl?:string}={}){
 return <footer className="bk-bottom-bar">
  <span>© {new Date().getFullYear()} {name} Photography</span>
  <a href={instagramUrl}>Instagram</a>
 </footer>;
}
