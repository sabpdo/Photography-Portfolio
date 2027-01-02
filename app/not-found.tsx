import "./book.css";
import {SiteHeader,SiteFooter} from "./SiteChrome";

/* Branded 404 (was the default Next page with no way back). */
export default function NotFound(){
 return <main className="bk-notfound">
  <SiteHeader dark/>
  <div className="bk-notfound-body">
   <h1>Page not found</h1>
   <p>
    <a href="/">Photos</a>
    <a href="/#about">About</a>
    <a href="/contact">Contact</a>
   </p>
  </div>
  <SiteFooter/>
 </main>;
}
