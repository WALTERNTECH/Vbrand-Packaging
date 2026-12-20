// vb-canva — Canva Connect API for the V Brand design studio.
// Customers link their own Canva account (OAuth + PKCE), we create a design at the pack's exact size
// (optionally starting from their current VBrand artwork), and when they return from Canva we export
// the design as PNG and hand it back to the studio as a data URL.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import { encodeBase64 } from "jsr:@std/encoding@1.0.5/base64";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });

const API = "https://api.canva.com/rest/v1";
const SCOPES = "asset:read asset:write design:meta:read design:content:read design:content:write";

class Fail extends Error { constructor(msg: string, public status = 400) { super(msg); } }

const b64url = (bytes: Uint8Array) => encodeBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const randomString = (n = 48) => b64url(crypto.getRandomValues(new Uint8Array(n)));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function caller(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const { data } = await db.auth.getUser(token);
  if (!data?.user) throw new Fail("Sign in to VBrand first", 401);
  return data.user;
}

async function creds() {
  const [{ data: s }, { data: sec }] = await Promise.all([
    db.from("vb_settings").select("canva_client_id").eq("id", 1).single(),
    db.from("vb_secure_settings").select("canva_client_secret").eq("id", 1).single(),
  ]);
  const id = (s as any)?.canva_client_id?.trim(), secret = (sec as any)?.canva_client_secret?.trim();
  if (!id || !secret) throw new Fail("Canva isn't set up yet. Add the Client ID and secret in Admin → Settings → Design integrations.");
  return { id, secret };
}

async function tokenRequest(body: Record<string, string>) {
  const { id, secret } = await creds();
  const r = await fetch(`${API}/oauth/token`, {
    method: "POST",
    headers: { Authorization: "Basic " + btoa(`${id}:${secret}`), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Fail(j?.error_description || j?.message || `Canva sign-in failed (HTTP ${r.status})`);
  return j as { access_token: string; refresh_token: string; expires_in: number; scope?: string };
}

async function saveTokens(userId: string, t: { access_token: string; refresh_token: string; expires_in: number; scope?: string }) {
  await db.from("vb_canva_tokens").upsert({
    user_id: userId, access_token: t.access_token, refresh_token: t.refresh_token,
    expires_at: new Date(Date.now() + (t.expires_in - 60) * 1000).toISOString(), scope: t.scope ?? null, updated_at: new Date().toISOString(),
  });
}

async function accessToken(userId: string) {
  const { data } = await db.from("vb_canva_tokens").select("*").eq("user_id", userId).maybeSingle();
  if (!data) throw new Fail("Connect your Canva account first", 409);
  if (new Date(data.expires_at).getTime() > Date.now()) return data.access_token as string;
  try {
    const t = await tokenRequest({ grant_type: "refresh_token", refresh_token: data.refresh_token });
    await saveTokens(userId, t);
    return t.access_token;
  } catch {
    await db.from("vb_canva_tokens").delete().eq("user_id", userId);
    throw new Fail("Your Canva connection expired. Connect again.", 409);
  }
}

async function canva(userId: string, path: string, init: RequestInit = {}) {
  const token = await accessToken(userId);
  const r = await fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { await db.from("vb_canva_tokens").delete().eq("user_id", userId); throw new Fail("Canva signed you out. Connect again.", 409); }
  if (!r.ok) throw new Fail(j?.message || `Canva error (HTTP ${r.status})`, r.status >= 500 ? 502 : 400);
  return j;
}

async function poll<T>(fn: () => Promise<any>, pick: (j: any) => { status: string; value?: T; error?: string }, tries = 40): Promise<T> {
  for (let i = 0; i < tries; i++) {
    const p = pick(await fn());
    if (p.status === "success") return p.value as T;
    if (p.status === "failed") throw new Fail(p.error || "Canva couldn't finish that job");
    await sleep(Math.min(500 + i * 250, 2000));
  }
  throw new Fail("Canva is taking too long. Try again in a moment.", 504);
}

function decodeJwtPayload(jwt: string) {
  const part = jwt.split(".")[1] || "";
  const pad = part.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((part.length + 3) % 4);
  return JSON.parse(atob(pad));
}

const clampPx = (n: number) => Math.max(40, Math.min(8000, Math.round(Number(n) || 0)));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const action = new URL(req.url).searchParams.get("action") || "";
  try {
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};

    if (action === "status") {
      const user = await caller(req);
      let configured = true;
      try { await creds(); } catch { configured = false; }
      const { data } = await db.from("vb_canva_tokens").select("user_id").eq("user_id", user.id).maybeSingle();
      return json({ configured, connected: !!data });
    }

    if (action === "authorize") {
      const user = await caller(req);
      const { id } = await creds();
      const redirect = String(body.redirect_uri || "");
      if (!/^https?:\/\/[^/]+\/canva\/callback$/.test(redirect)) throw new Fail("Bad redirect address");
      const verifier = randomString(48);
      const challenge = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
      const state = randomString(24);
      await db.from("vb_canva_oauth").delete().lt("created_at", new Date(Date.now() - 3600_000).toISOString());
      await db.from("vb_canva_oauth").insert({ state, user_id: user.id, code_verifier: verifier, redirect_uri: redirect });
      const u = new URL("https://www.canva.com/api/oauth/authorize");
      u.search = new URLSearchParams({ code_challenge: challenge, code_challenge_method: "s256", scope: SCOPES, response_type: "code", client_id: id, redirect_uri: redirect, state }).toString();
      return json({ url: u.toString() });
    }

    if (action === "exchange") {
      const user = await caller(req);
      const { data: row } = await db.from("vb_canva_oauth").select("*").eq("state", String(body.state || "")).maybeSingle();
      if (!row || row.user_id !== user.id) throw new Fail("This Canva sign-in link has expired. Try connecting again.");
      await db.from("vb_canva_oauth").delete().eq("state", row.state);
      const t = await tokenRequest({ grant_type: "authorization_code", code: String(body.code || ""), code_verifier: row.code_verifier, redirect_uri: row.redirect_uri });
      await saveTokens(user.id, t);
      return json({ connected: true });
    }

    if (action === "disconnect") {
      const user = await caller(req);
      await db.from("vb_canva_tokens").delete().eq("user_id", user.id);
      return json({ connected: false });
    }

    if (action === "open") {
      const user = await caller(req);
      const width = clampPx(body.width), height = clampPx(body.height);
      let asset_id: string | undefined;
      const png = String(body.png || "");
      if (png.startsWith("data:image/")) {
        const bytes = Uint8Array.from(atob(png.split(",")[1]), (c) => c.charCodeAt(0));
        const name = String(body.title || "VBrand artwork").slice(0, 50);
        const up = await canva(user.id, "/asset-uploads", {
          method: "POST",
          headers: { "Content-Type": "application/octet-stream", "Asset-Upload-Metadata": JSON.stringify({ name_base64: encodeBase64(new TextEncoder().encode(name)) }) },
          body: bytes,
        });
        asset_id = await poll<string>(() => canva(user.id, `/asset-uploads/${up.job.id}`), (j) => ({ status: j.job?.status, value: j.job?.asset?.id, error: j.job?.error?.message }));
      }
      const d = await canva(user.id, "/designs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ design_type: { type: "custom", width, height }, title: String(body.title || "VBrand packaging").slice(0, 255), ...(asset_id ? { asset_id } : {}) }),
      });
      const edit: string = d.design?.urls?.edit_url;
      if (!edit) throw new Fail("Canva didn't return an edit link");
      const state = encodeURIComponent(String(body.correlation || "vb"));
      return json({ edit_url: `${edit}${edit.includes("?") ? "&" : "?"}correlation_state=${state}`, design_id: d.design.id });
    }

    if (action === "export") {
      const user = await caller(req);
      let designId = String(body.design_id || "");
      let correlation: string | null = null;
      if (!designId && body.correlation_jwt) {
        const p = decodeJwtPayload(String(body.correlation_jwt));
        designId = p.design_id; correlation = p.correlation_state ?? null;
      }
      if (!designId) throw new Fail("No Canva design to bring back");
      const job = await canva(user.id, "/exports", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ design_id: designId, format: { type: "png" } }) });
      const urls = await poll<string[]>(() => canva(user.id, `/exports/${job.job.id}`), (j) => ({ status: j.job?.status, value: j.job?.urls, error: j.job?.error?.message }));
      const r = await fetch(urls[0]);
      if (!r.ok) throw new Fail("Couldn't download the design from Canva", 502);
      const bytes = new Uint8Array(await r.arrayBuffer());
      return json({ design_id: designId, correlation, pages: urls.length, url: `data:image/png;base64,${encodeBase64(bytes)}` });
    }

    throw new Fail("Unknown action", 404);
  } catch (e) {
    const status = e instanceof Fail ? e.status : 500;
    const msg = e instanceof Error ? e.message : String(e);
    if (status >= 500) console.error("[vb-canva]", action, msg);
    return json({ error: msg }, status);
  }
});
