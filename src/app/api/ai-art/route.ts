// Proxies Pollinations (free, no key) so generated artwork is same-origin and safe to export from the canvas.
export const maxDuration = 60;

export async function GET(req: Request) {
  const u = new URL(req.url);
  const prompt = (u.searchParams.get("prompt") || "").slice(0, 400).trim();
  if (prompt.length < 3) return Response.json({ error: "Describe the artwork you want" }, { status: 400 });
  const w = Math.min(1280, Math.max(256, Number(u.searchParams.get("w")) || 1024));
  const h = Math.min(1280, Math.max(256, Number(u.searchParams.get("h")) || 1024));
  const seed = Math.floor(Math.random() * 1e9);
  const target = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${w}&height=${h}&nologo=true&seed=${seed}&model=flux`;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 55_000);
    const r = await fetch(target, { signal: ctrl.signal, headers: { "User-Agent": "VBrand-Studio/1.0" } });
    clearTimeout(t);
    const type = r.headers.get("content-type") || "";
    if (!r.ok || !type.startsWith("image/")) return Response.json({ error: "The AI artwork service is busy. Try again in a minute." }, { status: 502 });
    return new Response(r.body, { headers: { "Content-Type": type, "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "The AI artwork service took too long. Try a shorter description." }, { status: 504 });
  }
}
