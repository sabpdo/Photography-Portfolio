import {test} from "node:test";
import assert from "node:assert/strict";
import {cappedWixUrl, snapPhotoWidth} from "../lib/photo-url";
import {normalizeProfile} from "../lib/profile";
import {base32Encode, verifyTotp} from "../lib/totp";
import {signWebhook, verifyWebhook, webhookTarget} from "../lib/webhook";
import {getContentWith, validateMutation, MutationError} from "../lib/content";
import type {Seed, Sql} from "../lib/content";

// 1. Wix 1600 cap is unconditional.
test("bare Wix original gets a canonical capped transform", () => {
  const bare = "https://static.wixstatic.com/media/abc123~mv2.jpg";
  assert.equal(cappedWixUrl(bare, 1600),
    "https://static.wixstatic.com/media/abc123~mv2.jpg" +
    "/v1/fit/w_1600,h_1600,q_82,enc_avif,quality_auto/abc123~mv2.jpg");
});
test("oversized stored Wix transform is replaced, not kept", () => {
  const big = "https://static.wixstatic.com/media/x~mv2.jpg" +
    "/v1/fill/w_4000,h_3000,q_95/x~mv2.jpg";
  assert.match(cappedWixUrl(big, 800)!, /w_800,h_800,q_82/);
});
test("non-Wix and non-https URLs are refused", () => {
  assert.equal(cappedWixUrl("https://example.com/media/x.jpg", 800), null);
  assert.equal(cappedWixUrl("http://static.wixstatic.com/media/x.jpg", 800), null);
  assert.equal(cappedWixUrl("not a url", 800), null);
});
test("width snapping never exceeds the cap", () => {
  assert.equal(snapPhotoWidth("99999"), 1600);
  assert.equal(snapPhotoWidth("99999", 1200), 1200);
  assert.equal(snapPhotoWidth(null), 1400);
  assert.equal(snapPhotoWidth("47"), 48);
});

// 9. Profile URLs: protocol-relative targets are rejected.
test("protocol-relative profile URLs are rejected", () => {
  const p = normalizeProfile({
    instagramUrl: "//evil.example/phish",
    profileImageUrl: "//evil.example/x.jpg",
    aboutImageUrl: "/\\evil.example/x.jpg",
  });
  assert.equal(p.instagramUrl, "https://www.instagram.com/sabrinaa.do");
  assert.equal(p.profileImageUrl, "/api/photo/__profile");
  assert.equal(p.aboutImageUrl, "");
});
test("site-relative and https profile URLs still work", () => {
  const p = normalizeProfile({
    instagramUrl: "https://www.instagram.com/sabrinaa.do",
    profileImageUrl: "/headshot.svg",
  });
  assert.equal(p.profileImageUrl, "/headshot.svg");
  assert.match(p.instagramUrl, /instagram\.com/);
});
test("defaults preserve 1600px and no watermark", () => {
  const p = normalizeProfile({});
  assert.equal(p.photoMaxWidth, 1600);
  assert.equal(p.photoWatermark, false);
});

// 4. TOTP MFA.
test("TOTP verifies current and adjacent steps, rejects others", () => {
  const secret = base32Encode(Buffer.from("0123456789abcdef0123"));
  const now = 1_700_000_000_000;
  // RFC 6238 test vector secret "12345678901234567890" at T=59 -> 287082
  const rfc = base32Encode(Buffer.from("12345678901234567890"));
  assert.equal(verifyTotp("287082", rfc, 59_000), 1);
  assert.equal(verifyTotp("000000", secret, now), null);
  assert.equal(verifyTotp("12345", secret, now), null);
  assert.equal(verifyTotp("abcdef", secret, now), null);
  assert.equal(verifyTotp("287082", "!!!not-base32!!!", 59_000), null);
});

// 8. Signed webhook.
test("webhook signature verifies and rejects tampering/replay", () => {
  const body = JSON.stringify({id: "1"});
  const ts = String(1_700_000_000_000);
  const sig = signWebhook("a-long-enough-secret", ts, body);
  assert.ok(verifyWebhook("a-long-enough-secret", ts, body, sig, 1_700_000_000_000));
  assert.ok(!verifyWebhook("a-long-enough-secret", ts, body + "x", sig, 1_700_000_000_000));
  assert.ok(!verifyWebhook("a-long-enough-secret", ts, body, sig, 1_700_000_000_000 + 10 * 60_000));
  assert.ok(!verifyWebhook("wrong-secret-wrong-secret", ts, body, sig, 1_700_000_000_000));
});
test("webhook target requires https and a real secret", () => {
  const saved = {...process.env};
  try {
    process.env.INQUIRY_NOTIFY_WEBHOOK_URL = "http://example.com/hook";
    process.env.INQUIRY_NOTIFY_WEBHOOK_SECRET = "a-long-enough-secret";
    assert.equal(webhookTarget(), null);
    process.env.INQUIRY_NOTIFY_WEBHOOK_URL = "https://example.com/hook";
    process.env.INQUIRY_NOTIFY_WEBHOOK_SECRET = "short";
    assert.equal(webhookTarget(), null);
    process.env.INQUIRY_NOTIFY_WEBHOOK_SECRET = "a-long-enough-secret";
    assert.equal(webhookTarget()?.url, "https://example.com/hook");
  } finally {
    process.env = saved;
  }
});

// 3. Public reads never write to the database.
const seed: Seed = {
  sections: [{id: "coastlines", title: "Coastlines", subtitle: "s",
    sort: 0} as any],
  photos: [{id: "p1", sectionId: "coastlines",
    url: "https://static.wixstatic.com/media/x~mv2.jpg",
    caption: "B&W", location: "Lucca, Italy", date: "", sort: 0} as any],
};
function fakeSql(rows: Record<string, any[]>) {
  const writes: string[] = [];
  const sql = (async (strings: TemplateStringsArray) => {
    const text = strings.join("?");
    if (/^\s*(INSERT|UPDATE|DELETE|CREATE|ALTER)/i.test(text)) {
      writes.push(text.trim().slice(0, 40));
      return [];
    }
    if (text.includes("sabrina_photo_sections")) return rows.sections ?? [];
    if (text.includes("sabrina_photo_photos")) return rows.photos ?? [];
    if (text.includes("sabrina_photo_settings")) return rows.settings ?? [];
    return [];
  }) as Sql;
  return {sql, writes};
}
test("public read of an empty database seeds from memory, writes nothing", async () => {
  const {sql, writes} = fakeSql({});
  const content = await getContentWith(sql, seed, false);
  assert.equal(content.sections.length, 1);
  assert.equal(content.photos.length, 1);
  assert.deepEqual(writes, []);
});
test("public read applies renames in memory without writing", async () => {
  const {sql, writes} = fakeSql({
    sections: [{id: "golden-hour", title: "Golden Hour", subtitle: "",
      sort: 0, cover_x: 50, cover_y: 50, cover_zoom: 1, hidden: false}],
    photos: [{id: "wix-italy-15", section_id: "golden-hour",
      url: "https://static.wixstatic.com/media/y~mv2.jpg",
      caption: "B&W", location: "Lucca, Italy", date: "", sort: 0,
      favorite: false, hidden: false, crop_x: 50, crop_y: 50,
      crop_zoom: 1, alt_text: "", camera: "", exif: ""}],
    settings: [{key: "content_initialized", value: "1"}],
  });
  const content = await getContentWith(sql, seed, false);
  assert.equal(content.sections[0].title, "Golden Hour & Night");
  assert.equal(content.photos[0].caption, "Black & White");
  assert.equal(content.photos[0].location, "Italy");
  assert.deepEqual(writes, []);
});
test("admin read still seeds a fresh database", async () => {
  const {sql, writes} = fakeSql({});
  await getContentWith(sql, seed, true);
  assert.ok(writes.some((w) => w.startsWith("INSERT")));
});

// Mutation validation stays strict.
test("mutation validation rejects bad photo URLs and actions", () => {
  assert.throws(() => validateMutation("addPhoto",
    {id: "x", url: "https://evil.example/x.jpg"}), MutationError);
  assert.throws(() => validateMutation("addPhoto",
    {id: "x", url: "//static.wixstatic.com/media/x.jpg"}), MutationError);
  assert.throws(() => validateMutation("nukeEverything", {}), MutationError);
  validateMutation("addPhoto",
    {id: "x", url: "https://static.wixstatic.com/media/x~mv2.jpg"});
});
