// Split/reverse obfuscation for the public email address: SSR HTML
// carries only the scrambled form; EmailLink reassembles it in the
// browser. Deterrence against bulk scrapers, not secrecy.
export const obfuscateEmail=(email:string)=>
 email.split("").reverse().join("");
