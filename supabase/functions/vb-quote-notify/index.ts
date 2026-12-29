// vb-quote-notify — a request from the website's quote form: email and WhatsApp to the sales team, and a welcome to the customer.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";
import nodemailer from "npm:nodemailer@6.9.16";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
const msisdn = (v: unknown) => { const d = String(v || "").replace(/\D/g, ""); return /^0\d{9}$/.test(d) ? "254" + d.slice(1) : /^[17]\d{8}$/.test(d) ? "254" + d : d.length >= 10 ? d : null; };

function layout(title: string, intro: string, body: string, cta: { label: string; url: string }, site: string) {
  return `<!doctype html><html><body style="margin:0;background:#eef2fb;font-family:Fira Sans,Segoe UI,Arial,sans-serif;color:#0b1d45"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2fb;padding:32px 12px"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e6e9f2"><tr><td style="padding:18px 28px;border-bottom:4px solid #fec300"><img src="${esc(site)}/media/brand/logo.png" alt="VBrand Packaging" height="52" style="display:block;height:52px;width:auto"></td></tr><tr><td style="padding:28px 28px 8px"><h1 style="margin:0 0 10px;font-size:22px;line-height:1.3">${esc(title)}</h1><p style="margin:0;font-size:15px;line-height:1.6;color:#46506a">${intro}</p></td></tr><tr><td style="padding:14px 28px 0">${body}</td></tr><tr><td style="padding:24px 28px 8px"><a href="${esc(cta.url)}" style="display:inline-block;background:#fec300;color:#0b1d45;text-decoration:none;font-weight:700;font-size:15px;padding:14px 26px;border-radius:10px">${esc(cta.label)}</a></td></tr><tr><td style="padding:24px 28px;font-size:12px;color:#6a7490">VBrand Packaging · Packaging that makes lasting impressions · 0714 596 596</td></tr></table></td></tr></table></body></html>`;
}
const table = (rows: [string, unknown][]) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #eef0f6">${rows.filter(([, v]) => v).map(([k, v]) => `<tr><td style="padding:8px 0;color:#6a7490;font-size:13px;width:40%">${esc(k)}</td><td style="padding:8px 0;font-size:14px;font-weight:600">${esc(v)}</td></tr>`).join("")}</table>`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const { token } = await req.json().catch(() => ({}));
    if (!/^[0-9a-f-]{36}$/.test(String(token || ""))) return json({ error: "Not found" }, 404);
    const [{ data: o }, { data: s }, { data: sec }] = await Promise.all([
      db.from("vb_orders").select("*").eq("share_token", token).not("request", "is", null).gte("created_at", new Date(Date.now() - 2 * 36e5).toISOString()).maybeSingle(),
      db.from("vb_settings").select("*").eq("id", 1).single(), db.from("vb_secure_settings").select("*").eq("id", 1).single(),
    ]);
    if (!o) return json({ error: "Not found" }, 404);
    if (s?.notifications_on === false) return json({ ok: true, skipped: "notifications are off" });
    // the first call for a request does the sending; any repeat stops here
    const { data: mine } = await db.from("vb_orders").update({ request: { ...o.request, told: new Date().toISOString() } }).eq("id", o.id).is("request->>told", null).select("id");
    if (!mine?.length) return json({ ok: true, skipped: "already sent" });
    const site = String(s?.site_url || "https://vbrand-packaging-flame.vercel.app").replace(/\/$/, ""), welcome = String(s?.wa_quote_message || "").trim(), first = String(o.customer_name || "").trim().split(" ")[0];

    const user = String(sec?.smtp_user || "").trim(), pass = String(sec?.smtp_pass || "").replace(/\s+/g, ""), smtp = sec?.email_provider !== "resend" && !!user && !!pass, key = sec?.resend_api_key;
    const from = sec?.email_from || "VBrand Packaging <onboarding@resend.dev>", port = Number(sec?.smtp_port) || 465;
    const mailer = smtp ? nodemailer.createTransport({ host: String(sec.smtp_host || "smtp.gmail.com").trim(), port: port === 587 ? 465 : port, secure: true, auth: { user, pass }, connectionTimeout: 15000, greetingTimeout: 10000 }) : null;
    async function send(kind: string, to: string, subject: string, html: string, replyTo?: string | null) {
      const log = (status: string, error: string | null = null) => db.from("vb_email_log").insert({ kind, to_email: to, subject, order_id: o!.id, status, error });
      if (!mailer && !key) { await log("skipped", "No email account set up in Admin → Settings → Notifications"); return "skipped"; }
      try {
        if (mailer) await mailer.sendMail({ from: { name: "VBrand Packaging", address: user }, to, subject, html, ...(replyTo ? { replyTo } : {}) });
        else { const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ from, to: [to], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }) }); if (!r.ok) throw new Error(`Resend HTTP ${r.status}`); }
        await log("sent"); return "sent";
      } catch (e) { await log("failed", String(e instanceof Error ? e.message : e).slice(0, 500)); return "failed"; }
    }
    // WhatsApp Cloud API. The approved template reads: Hello {{1}}, {{2}}
    const waOn = !!s?.wa_enabled && !!s?.wa_phone_number_id && !!sec?.wa_access_token, tpl = String(s?.wa_template_name || "").trim();
    async function chat(raw: unknown, name: string, message: string) {
      const to = msisdn(raw); if (!waOn || !to || !message) return "skipped";
      const text = message.replace(/\s+/g, " ").slice(0, 1000);
      const body = tpl ? { messaging_product: "whatsapp", to, type: "template", template: { name: tpl, language: { code: s!.wa_template_lang || "en" }, components: [{ type: "body", parameters: [{ type: "text", text: name }, { type: "text", text }] }] } } : { messaging_product: "whatsapp", to, type: "text", text: { body: `Hello ${name}, ${text}` } };
      let error: string | null = null;
      try { const r = await fetch(`https://graph.facebook.com/v21.0/${s!.wa_phone_number_id}/messages`, { method: "POST", headers: { Authorization: `Bearer ${sec!.wa_access_token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) }); if (!r.ok) { const b = await r.json().catch(() => ({})); error = b?.error?.message || `HTTP ${r.status}`; } } catch (e) { error = String(e instanceof Error ? e.message : e); }
      await db.from("vb_wa_log").insert({ phone: to, status: error ? "failed" : "sent", error: error?.slice(0, 300) ?? null });
      return error ? "failed" : "sent";
    }

    const asked = (o.request.items as { name: string; rows: [string, string][] }[]).map((i) => `<h3 style="margin:16px 0 6px;font-size:16px">${esc(i.name)}</h3>${table(i.rows)}`).join("");
    const team = [...new Set([...(Array.isArray(s?.notify_emails) ? s.notify_emails : []), s?.support_email].filter(Boolean).map((e: string) => e.trim().toLowerCase()))];
    const jobs: Promise<string>[] = team.map((to) => send("admin_quote_request", to, `New quote request ${o.qt_no}: ${String(o.product_name || "").slice(0, 80)}`, layout(`New quote request ${o.qt_no}`, `${esc(o.customer_name)}${o.business_name ? ` (${esc(o.business_name)})` : ""} asked for a quotation on the website.`, table([["WhatsApp", o.customer_phone], ["Other phone", o.request.phone], ["Email", o.customer_email], ["Location", o.delivery_location], ["Fulfilment", o.delivery_method === "pickup" ? "Self collection" : "Delivery"], ["Needed by", o.due_date], ["Quotation price", o.request.vat === "exclusive" ? "VAT exclusive" : "VAT inclusive"], ["Additional requirements", o.notes]]) + asked, { label: "Prepare the quotation", url: `${site}/admin/quotations?o=${o.id}` }, site), o.customer_email));
    if (o.customer_email) jobs.push(send("customer_quote_request", o.customer_email, `We have your quote request ${o.qt_no}`, layout(`Your quote request ${o.qt_no}`, `Hello ${esc(first)}. ${esc(welcome)}`, asked, { label: "Track my request", url: `${site}/quote/${token}` }, site), s?.support_email));
    jobs.push(chat(s?.wa_alert_phone || s?.whatsapp, "VBrand team", `new quote request ${o.qt_no}: ${String(o.product_name || "").slice(0, 200)}. From ${o.customer_name}${o.business_name ? ` (${o.business_name})` : ""}, ${o.delivery_location}. WhatsApp ${o.customer_phone}. Prepare it here: ${site}/admin/quotations?o=${o.id}`));
    jobs.push(chat(o.customer_phone, first || "there", welcome));
    return json({ ok: true, results: await Promise.all(jobs) });
  } catch (e) { return json({ error: e instanceof Error ? e.message : String(e) }, 500); }
});
