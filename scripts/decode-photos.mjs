// Seed photos are stored as base64 text in assets/photos-b64 so the repo
// can be pushed through text-only tooling. Decode them into public/photos
// before dev/build. Existing files are left untouched.
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const src = join(process.cwd(), "assets/photos-b64");
const dest = join(process.cwd(), "public/photos");
if (!existsSync(src)) process.exit(0);
mkdirSync(dest, { recursive: true });
let decoded = 0;
for (const name of readdirSync(src)) {
  if (!name.endsWith(".b64")) continue;
  const out = join(dest, name.slice(0, -4));
  if (existsSync(out)) continue;
  writeFileSync(out, Buffer.from(readFileSync(join(src, name), "utf8"), "base64"));
  decoded++;
}
if (decoded) console.log(`decoded ${decoded} seed photos`);
