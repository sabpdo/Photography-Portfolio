import {unstable_cache} from "next/cache";
import {getContent} from "./store";

// One shared server cache for page, chapter routes, sitemap and the
// photo proxy. Admin edits revalidate the tag.
export const cachedPublicContent = unstable_cache(
  async () => getContent(false),
  ["photo-content"],
  {revalidate: 60, tags: ["photo-content"]}
);
