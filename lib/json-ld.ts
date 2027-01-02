// JSON-LD inside a <script> tag must not be able to break out of
// it: a chapter/photo title containing "</script>" would otherwise
// inject markup. Escape the HTML-significant characters as JSON
// unicode escapes, which parsers read back identically.
export const jsonLdScript=(value:unknown)=>JSON.stringify(value)
 .replace(/</g,"\\u003c").replace(/>/g,"\\u003e")
 .replace(/&/g,"\\u0026")
 .replace(/\u2028/g,"\\u2028").replace(/\u2029/g,"\\u2029");
