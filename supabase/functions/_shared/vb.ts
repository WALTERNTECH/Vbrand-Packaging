// Shared helpers for VBrand edge functions (copied into each function folder on deploy).
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.49.4";
import nodemailer from "npm:nodemailer@6.9.16";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-vb-internal",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

export const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

export const db: SupabaseClient = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export type Caller = { id: string; email: string | null; isAdmin: boolean } | null;

export async function getCaller(req: Request): Promise<Caller> {
  const auth = req.headers.get("Authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data?.user) return null;
  const { data: adm } = await db.from("vb_admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
  return { id: data.user.id, email: data.user.email ?? null, isAdmin: !!adm };
}

export async function loadConfig() {
  const [{ data: settings }, { data: secure }] = await Promise.all([
    db.from("vb_settings").select("*").eq("id", 1).single(),
    db.from("vb_secure_settings").select("*").eq("id", 1).single(),
  ]);
  return { settings: settings as Record<string, any>, secure: secure as Record<string, any> };
}

export const STATUS_LABEL: Record<string, string> = {
  received: "Order received",
  artwork_review: "Artwork review",
  designing: "Design in progress",
  approved: "Artwork approved",
  plate_making: "Plate making",
  printing: "Printing",
  converting: "Bag making & cutting",
  packing: "Counting & packing",
  ready: "Ready for collection / delivery",
  dispatched: "Dispatched",
  delivered: "Delivered",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const KIND_LABEL: Record<string, string> = {
  print: "Print order",
  download: "Design download",
  design_service: "Design by VBrand",
};

export const money = (n: number, cur = "KES") =>
  `${cur} ${Number(n || 0).toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

// ---------- Branded email layout ----------
export function layout(opts: { title: string; intro: string; body?: string; cta?: { label: string; url: string }; footer?: string; brand?: string }) {
  const brand = esc(opts.brand || "VBrand Packaging");
  return `<!doctype html><html><body style="margin:0;background:#eef2fb;font-family:Fira Sans,Segoe UI,Arial,sans-serif;color:#0b1d45">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2fb;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e6e9f2">
<tr><td style="background:#ffffff;padding:18px 28px;border-bottom:4px solid #fec300"><img src="https://vbrand-packaging-flame.vercel.app/media/brand/logo.png" alt="VBrand Packaging" height="52" style="display:block;height:52px;width:auto"></td></tr>
<tr><td style="background:#012056;height:6px;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:30px 28px 8px">
  <h1 style="margin:0 0 10px;font-size:22px;line-height:1.3;color:#0b1530">${esc(opts.title)}</h1>
  <p style="margin:0;font-size:15px;line-height:1.6;color:#46506a">${opts.intro}</p>
</td></tr>
${opts.body ? `<tr><td style="padding:18px 28px 0">${opts.body}</td></tr>` : ""}
${opts.cta ? `<tr><td style="padding:26px 28px 6px"><a href="${esc(opts.cta.url)}" style="display:inline-block;background:#fec300;color:#0b1d45;text-decoration:none;font-weight:700;font-size:15px;padding:14px 26px;border-radius:10px">${esc(opts.cta.label)}</a></td></tr>` : ""}
<tr><td style="padding:28px;font-size:12px;line-height:1.6;color:#8a93ab;border-top:1px solid #eef0f6;margin-top:24px">
  ${opts.footer ? esc(opts.footer) + "<br>" : ""}${brand} · Packaging that makes lasting impressions · 0714 596 596
</td></tr>
</table></td></tr></table></body></html>`;
}

export function orderTable(o: Record<string, any>, cur = "KES") {
  const rows: [string, string][] = [
    ["Order", o.order_no],
    ["Type", KIND_LABEL[o.kind] || o.kind],
  ];
  if (o.product_name) rows.push(["Product", o.product_name]);
  if (o.size) rows.push(["Size", o.size]);
  if (o.material) rows.push(["Material", o.material]);
  if (o.quantity) rows.push(["Quantity", Number(o.quantity).toLocaleString("en-KE")]);
  rows.push(["Total", o.kind === "print" && !Number(o.total) ? "To be confirmed" : money(o.total, cur)]);
  if (Number(o.amount_due_now) > 0 && Number(o.amount_due_now) < Number(o.total)) rows.push(["Due now", money(o.amount_due_now, cur)]);
  if (Number(o.amount_paid) > 0) rows.push(["Paid", money(o.amount_paid, cur)]);
  rows.push(["Status", STATUS_LABEL[o.status] || o.status]);
  const tr = rows
    .map(([k, v]) => `<tr><td style="padding:9px 0;color:#8a93ab;font-size:13px;width:38%">${esc(k)}</td><td style="padding:9px 0;font-size:14px;font-weight:600;color:#0b1530">${esc(v)}</td></tr>`)
    .join("");
  const img = o.preview_url && /\.(png|jpe?g|webp|gif)(\?|$)/i.test(o.preview_url)
    ? `<div style="margin:0 0 16px;background:#f4f6fb;border-radius:12px;padding:12px;text-align:center"><img src="${esc(o.preview_url)}" alt="Design preview" style="max-width:100%;max-height:320px;border-radius:8px"></div>`
    : "";
  return `${img}<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #eef0f6">${tr}</table>`;
}

export function customerTable(o: Record<string, any>) {
  const rows = [
    ["Customer", o.customer_name],
    ["Business", o.business_name],
    ["Phone", o.customer_phone],
    ["Email", o.customer_email],
    ["Delivery", [o.delivery_method, o.delivery_location].filter(Boolean).join(" · ")],
    ["Brief / notes", [o.brief, o.notes].filter(Boolean).join(" — ")],
  ].filter(([, v]) => v);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;border-top:1px solid #eef0f6">${rows
    .map(([k, v]) => `<tr><td style="padding:9px 0;color:#8a93ab;font-size:13px;width:38%">${esc(k)}</td><td style="padding:9px 0;font-size:14px;color:#0b1530">${esc(v)}</td></tr>`)
    .join("")}</table>`;
}

// ---------- Sending (Resend) with log + idempotency ----------
export async function sendEmail(args: {
  kind: string;
  to: string[];
  subject: string;
  html: string;
  orderId?: string | null;
  once?: boolean; // skip if this kind was already sent to this address (for this order)
  secure: Record<string, any>;
  replyTo?: string | null;
}) {
  const sec = args.secure || {};
  const smtpUser = String(sec.smtp_user || "").trim(), smtpPass = String(sec.smtp_pass || "").replace(/\s+/g, "");
  const useSmtp = sec.email_provider !== "resend" && !!smtpUser && !!smtpPass;
  const key = useSmtp ? "smtp" : sec.resend_api_key || Deno.env.get("RESEND_API_KEY");
  const from = sec.email_from || "VBrand Packaging <onboarding@resend.dev>";
  const senderName = (from.match(/^\s*"?([^"<]+?)"?\s*</)?.[1] || "VBrand Packaging").trim();
  const mailer = useSmtp ? smtpTransport(sec, smtpUser, smtpPass) : null;
  const results: { to: string; status: string; error?: string }[] = [];
  for (const raw of args.to) {
    const to = (raw || "").trim().toLowerCase();
    if (!to || !to.includes("@")) continue;
    if (args.once) {
      let q = db.from("vb_email_log").select("id").eq("kind", args.kind).eq("to_email", to).eq("status", "sent");
      q = args.orderId ? q.eq("order_id", args.orderId) : q.is("order_id", null);
      const { data: prior } = await q.limit(1);
      if (prior && prior.length) { results.push({ to, status: "duplicate" }); continue; }
    }
    if (!key) {
      await db.from("vb_email_log").insert({ kind: args.kind, to_email: to, subject: args.subject, order_id: args.orderId ?? null, status: "skipped", error: "No email account set up in Admin → Settings → Email" });
      results.push({ to, status: "skipped" });
      continue;
    }
    try {
      if (mailer) {
        const info = await mailer.sendMail({ from: { name: senderName, address: smtpUser }, to, subject: args.subject, html: args.html, ...(args.replyTo ? { replyTo: args.replyTo } : {}) });
        await db.from("vb_email_log").insert({ kind: args.kind, to_email: to, subject: args.subject, order_id: args.orderId ?? null, status: "sent", provider_id: info?.messageId ?? null });
        results.push({ to, status: "sent" });
        continue;
      }
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [to], subject: args.subject, html: args.html, ...(args.replyTo ? { reply_to: args.replyTo } : {}) }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body?.message || body?.error || `Resend HTTP ${r.status}`);
      await db.from("vb_email_log").insert({ kind: args.kind, to_email: to, subject: args.subject, order_id: args.orderId ?? null, status: "sent", provider_id: body?.id ?? null });
      results.push({ to, status: "sent" });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await db.from("vb_email_log").insert({ kind: args.kind, to_email: to, subject: args.subject, order_id: args.orderId ?? null, status: "failed", error: msg.slice(0, 500) });
      results.push({ to, status: "failed", error: msg });
    }
  }
  return results;
}

export function adminRecipients(settings: Record<string, any>) {
  const list: string[] = Array.isArray(settings?.notify_emails) ? settings.notify_emails : [];
  const all = [...list, settings?.support_email].filter(Boolean) as string[];
  return [...new Set(all.map((e) => e.trim().toLowerCase()))];
}

// Gmail (or any SMTP mailbox). Supabase blocks ports 25/587, so 465 with TLS is used.
function smtpTransport(sec: Record<string, any>, user: string, pass: string) {
  const host = String(sec.smtp_host || "smtp.gmail.com").trim();
  const port = Number(sec.smtp_port) === 587 ? 465 : Number(sec.smtp_port) || 465;
  return nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass }, connectionTimeout: 15000, greetingTimeout: 10000 });
}

/** True when either Gmail/SMTP or Resend can send. */
export function emailReady(sec: Record<string, any>) {
  return (sec?.email_provider !== "resend" && !!sec?.smtp_user && !!sec?.smtp_pass) || !!sec?.resend_api_key || !!Deno.env.get("RESEND_API_KEY");
}
