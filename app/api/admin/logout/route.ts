import {revokeSession,clearedSessionCookie,sameOrigin,csrfRejected} from "@/lib/auth";
export const dynamic="force-dynamic";
// Revokes the server-side session row, then clears the cookie, so
// the old cookie stops working everywhere immediately.
export async function POST(req:Request){
 if(!sameOrigin(req))return csrfRejected();
 await revokeSession();
 return new Response(JSON.stringify({ok:true}),{headers:{
  "content-type":"application/json",
  "set-cookie":clearedSessionCookie}});
}
