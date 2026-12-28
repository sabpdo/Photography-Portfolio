import {getContent} from '@/lib/store';
export const dynamic='force-dynamic';
// Public content changes only when Sabrina edits in admin. A short
// shared cache keeps repeat visits off Neon (0.4-2s cold, Dec 27 2026
// audit) while admin edits still show publicly within ~30s.
export async function GET(){
 return Response.json(await getContent(),{headers:{
  'Cache-Control':'public, s-maxage=30, stale-while-revalidate=300'}})}
