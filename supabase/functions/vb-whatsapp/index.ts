// vb-whatsapp — WhatsApp Cloud API messages: broadcasts to every contact, public holidays and business anniversaries.
// Messages that start a conversation must use a template approved in Meta (Settings → WhatsApp).
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-vb-internal", "Access-Control-Allow-Methods": "POST, GET, OPTIONS" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const GRAPH = "https://graph.facebook.com/v21.0";
const BATCH = 120;

async function getCaller(req: Request) {
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data?.user) return null;
  const { data: adm } = await db.from("vb_admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
  return { id: data.user.id, isAdmin: !!adm };
}
async function loadConfig() {
  const [{ data: settings }, { data: secure }] = await Promise.all([db.from("vb_settings").select("*").eq("id", 1).single(), db.from("vb_secure_settings").select("*").eq("id", 1).single()]);
  return { settings: settings as Record<string, any>, secure: secure as Record<string, any> };
}

function phone254(raw: string | null) {
  const d = String(raw || "").replace(/\D/g, "");
  if (/^254[17]\d{8}$/.test(d)) return d;
  if (/^0[17]\d{8}$/.test(d)) return "254" + d.slice(1);
  if (/^[17]\d{8}$/.test(d)) return "254" + d;
  return null;
}

async function sendOne(settings: Record<string, any>, secure: Record<string, any>, to: string, name: string, message: string) {
  const tpl = String(settings.wa_template_name || "").trim();
  const payload = tpl
    ? { messaging_product: "whatsapp", to, type: "template", template: { name: tpl, language: { code: settings.wa_template_lang || "en" }, components: [{ type: "body", parameters: [{ type: "text", text: name || "there" }, { type: "text", text: message.replace(/\s*\n\s*/g, " ").slice(0, 1000) }] }] } }
    : { messaging_product: "whatsapp", to, type: "text", text: { body: `Hello ${name || "there"}, ${message}` } };
  const r = await fetch(`${GRAPH}/${settings.wa_phone_number_id}/messages`, { method: "POST", headers: { Authorization: `Bearer ${secure.wa_access_token}`, "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const b = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(b?.error?.message || `HTTP ${r.status}`);
}

function ready(settings: Record<string, any>, secure: Record<string, any>) {
  if (!settings.wa_phone_number_id || !secure.wa_access_token) return "Add the WhatsApp phone number ID and access token in WhatsApp Messages";
  if (!settings.wa_enabled) return "Turn on WhatsApp messages first";
  return null;
}

async function runCampaign(c: Record<string, any>, settings: Record<string, any>, secure: Record<string, any>) {
  await db.from("vb_wa_campaigns").update({ status: "sending" }).eq("id", c.id);
  let list: { id: string | null; name: string | null; to: string }[] = [], waiting = 0;
  if (c.kind === "anniversary") {
    const md = new Date(c.send_at).toISOString().slice(5, 10);
    const [{ data }, { data: done }] = await Promise.all([db.from("vb_profiles").select("id, full_name, phone, anniversary").eq("wa_opt_in", true).not("phone", "is", null).not("anniversary", "is", null), db.from("vb_wa_log").select("phone").eq("campaign_id", c.id)]);
    const sent = new Set((done || []).map((d: any) => d.phone));
    const all = (data || []).filter((p: any) => String(p.anniversary).slice(5, 10) === md).map((p: any) => ({ id: p.id, name: p.full_name, to: phone254(p.phone)! })).filter((p: any) => p.to && !sent.has(p.to));
    waiting = all.length; list = all.slice(0, BATCH);
  } else {
    // everyone who asked for a quotation, every customer and every website account, once each
    const { data, error } = await db.rpc("vb_broadcast_next", { p_campaign: c.id, p_limit: BATCH });
    if (error) throw new Error(error.message);
    list = (data || []).map((p: any) => ({ id: null, name: p.name, to: p.phone })); waiting = Number(data?.[0]?.total || 0);
  }
  let ok = 0, bad = 0;
  for (const p of list) {
    const first = String(p.name || "").trim().split(" ")[0];
    try { await sendOne(settings, secure, p.to, first, c.message); ok++; await db.from("vb_wa_log").insert({ campaign_id: c.id, profile_id: p.id, phone: p.to, status: "sent" }); }
    catch (e) { bad++; await db.from("vb_wa_log").insert({ campaign_id: c.id, profile_id: p.id, phone: p.to, status: "failed", error: e instanceof Error ? e.message.slice(0, 300) : String(e) }); }
  }
  const left = Math.max(0, waiting - list.length);
  await db.from("vb_wa_campaigns").update({ sent: Number(c.sent) + ok, failed: Number(c.failed) + bad, status: left ? "sending" : ok === 0 && bad > 0 ? "failed" : "sent" }).eq("id", c.id);
  return { ok, bad, left };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);
  const action = url.searchParams.get("action") || "";
  try {
    const { settings, secure } = await loadConfig();
    const internal = !!secure.internal_secret && req.headers.get("x-vb-internal") === secure.internal_secret;

    if (action === "daily" || action === "queue") {
      if (!internal) return json({ error: "Not allowed" }, 403);
      if (ready(settings, secure)) return json({ ok: true, skipped: ready(settings, secure) });
      if (action === "daily") {
        const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(new Date());
        const { data: h } = await db.from("vb_wa_holidays").select("*").eq("day", today).eq("enabled", true).maybeSingle();
        if (h) await db.from("vb_wa_campaigns").insert({ kind: "holiday", title: h.name, message: h.message });
        const { data: ann } = await db.from("vb_profiles").select("anniversary").eq("wa_opt_in", true).not("anniversary", "is", null);
        if ((ann || []).some((p: any) => String(p.anniversary).slice(5, 10) === today.slice(5, 10))) await db.from("vb_wa_campaigns").insert({ kind: "anniversary", title: `Anniversaries ${today}`, message: settings.wa_anniversary_message, send_at: `${today}T06:00:00Z` });
      }
      const { data: due } = await db.from("vb_wa_campaigns").select("*").in("status", ["scheduled", "sending"]).lte("send_at", new Date().toISOString()).order("send_at").limit(3);
      const out = [];
      for (const c of due || []) out.push(await runCampaign(c, settings, secure));
      return json({ ok: true, out });
    }

    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
    const caller = await getCaller(req);
    if (!caller?.isAdmin) return json({ error: "Not allowed" }, 403);
    const body = await req.json().catch(() => ({}));

    if (action === "test") {
      if (!settings.wa_phone_number_id || !secure.wa_access_token) return json({ error: "Add the phone number ID and access token first" }, 400);
      const to = phone254(body.phone);
      if (!to) return json({ error: "Enter a Kenyan number, e.g. 0712 345 678" }, 400);
      await sendOne(settings, secure, to, "VBrand", "this is a test message from your VBrand dashboard.");
      return json({ ok: true, message: `Test sent to ${to}` });
    }

    if (action === "send") {
      const msg = String(body.message || "").trim();
      if (msg.length < 3) return json({ error: "Write a message" }, 400);
      const not = ready(settings, secure);
      if (not) return json({ error: not }, 400);
      const at = body.send_at ? new Date(body.send_at) : new Date();
      const { data: c, error } = await db.from("vb_wa_campaigns").insert({ kind: "broadcast", title: String(body.title || "Special message").slice(0, 120), message: msg.slice(0, 1000), send_at: at.toISOString(), created_by: caller.id }).select("*").single();
      if (error) throw error;
      if (at.getTime() <= Date.now() + 60_000) { const r = await runCampaign(c, settings, secure); return json({ ok: true, ...r, message: r.left ? `Sent ${r.ok}. The other ${r.left} go out over the next minutes.` : `Sent to ${r.ok} contact${r.ok === 1 ? "" : "s"}${r.bad ? `, ${r.bad} failed` : ""}.` }); }
      return json({ ok: true, message: "Scheduled." });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
