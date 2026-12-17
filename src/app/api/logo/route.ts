import { json, withAuth } from "@/auth/session";
import { postCompanies } from "@/industries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const IMAGE_TYPES = /^image\/(png|jpeg|webp|gif)$/;

/**
 * GET ?id=<company id> -> the company's website icon.
 * Served from our own origin so the page can draw it on a canvas and export it.
 * The domain always comes from our config, never from the request.
 */
export const GET = withAuth(async (req) => {
  const domain = postCompanies.get(req.nextUrl.searchParams.get("id") ?? "")?.domain;
  if (!domain) return json({ error: "Unknown company" }, 404);

  const res = await fetch(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`, {
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (!res || res.status >= 500) return json({ error: "Icon service not available" }, 502);
  const type = res.headers.get("content-type")?.split(";")[0] ?? "";
  // 404 = the service only has its generic globe.
  if (!res.ok || !IMAGE_TYPES.test(type)) return json({ error: "No icon" }, 404);
  return new Response(await res.arrayBuffer(), {
    headers: { "content-type": type, "cache-control": "private, max-age=604800" },
  });
});
