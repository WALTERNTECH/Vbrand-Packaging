// vb-c2b — M-Pesa C2B (customer pays to the paybill/till directly).
// Safaricom rejects callback URLs that contain "mpesa", so this lives apart from vb-mpesa.
// register (admin): tells Daraja where to send confirmations. confirm/validate: called by Safaricom.
import { cors, db, getCaller, json, loadConfig, SUPABASE_URL } from "../_shared/vb.ts";

const base = (env: string) => (env === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke");

async function token(secure: Record<string, any>) {
  if (!secure?.mpesa_consumer_key || !secure?.mpesa_consumer_secret) throw new Error("Add the consumer key and secret in Settings → Payments first");
  const r = await fetch(`${base(secure.mpesa_env)}/oauth/v1/generate?grant_type=client_credentials`, { headers: { Authorization: "Basic " + btoa(`${secure.mpesa_consumer_key}:${secure.mpesa_consumer_secret}`) } });
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.access_token) throw new Error(b?.errorMessage || `Daraja login failed (HTTP ${r.status})`);
  return b.access_token as string;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);
  const action = url.searchParams.get("action") || "";
  try {
    const { settings, secure } = await loadConfig();

    if (action === "validate") return json({ ResultCode: "0", ResultDesc: "Accepted" });

    if (action === "confirm") {
      if (url.searchParams.get("k") !== secure.internal_secret) return json({ ResultCode: "C2B00016", ResultDesc: "Rejected" }, 403);
      const b = await req.json().catch(() => ({}));
      const transId = String(b.TransID || "");
      if (!transId) return json({ ResultCode: "0", ResultDesc: "Ignored" });
      const { data: seen } = await db.from("vb_payments").select("id").eq("trans_id", transId).maybeSingle();
      if (seen) return json({ ResultCode: "0", ResultDesc: "Duplicate" });
      const ref = String(b.BillRefNumber || "").trim().toUpperCase();
      const amount = Number(b.TransAmount || 0);
      const { data: o } = ref ? await db.from("vb_orders").select("*").ilike("order_no", ref).maybeSingle() : { data: null };
      const payer = [b.FirstName, b.MiddleName, b.LastName].filter(Boolean).join(" ") || null;
      const { data: pay } = await db.from("vb_payments").insert({
        order_id: o?.id || null, method: "mpesa_c2b", trans_id: transId, receipt: transId, phone: String(b.MSISDN || ""), payer_name: payer,
        amount, status: o ? "pending" : "unmatched", raw: b,
      }).select("*").single();
      if (o && pay) {
        await db.from("vb_payments").update({ status: "success", result_code: "0" }).eq("id", pay.id); // trigger issues the invoice
        const paid = Number(o.amount_paid) + amount;
        const fully = paid >= Number(o.total) - 0.5;
        const patch: Record<string, unknown> = { amount_paid: paid, payment_status: fully ? "paid" : "partial", mpesa_receipt: transId, payment_method: "mpesa_c2b" };
        if (o.kind === "print" && o.status === "received") patch.status = "artwork_review";
        await db.from("vb_orders").update(patch).eq("id", o.id);
        fetch(`${SUPABASE_URL}/functions/v1/vb-notify`, { method: "POST", headers: { "Content-Type": "application/json", "x-vb-internal": secure.internal_secret }, body: JSON.stringify({ type: "payment_received", order_id: o.id }) }).catch(() => {});
      }
      return json({ ResultCode: "0", ResultDesc: "Accepted" });
    }

    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
    const caller = await getCaller(req);
    if (!caller?.isAdmin) return json({ error: "Not allowed" }, 403);
    const body = await req.json().catch(() => ({}));

    if (action === "register") {
      const shortcode = String((settings.mpesa_type === "till" ? settings.mpesa_till_number : settings.mpesa_shortcode) || "").trim();
      if (!shortcode) return json({ error: "Save your paybill or till number first" }, 400);
      const t = await token(secure);
      const r = await fetch(`${base(secure.mpesa_env)}/mpesa/c2b/${secure.mpesa_env === "production" ? "v2" : "v1"}/registerurl`, {
        method: "POST", headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ShortCode: shortcode, ResponseType: "Completed", ConfirmationURL: `${SUPABASE_URL}/functions/v1/vb-c2b?action=confirm&k=${secure.internal_secret}`, ValidationURL: `${SUPABASE_URL}/functions/v1/vb-c2b?action=validate` }),
      });
      const res = await r.json().catch(() => ({}));
      if (!r.ok || (res.ResponseCode && String(res.ResponseCode) !== "0")) return json({ error: res.errorMessage || res.ResponseDescription || `Safaricom said no (HTTP ${r.status})` }, 400);
      await db.from("vb_settings").update({ c2b_registered_at: new Date().toISOString() }).eq("id", 1);
      return json({ ok: true, message: `Paybill ${shortcode} connected. Payments made with an order number as the account will be matched and invoiced automatically.` });
    }

    if (action === "match") {
      // Admin links an unmatched payment to an order.
      const { data: pay } = await db.from("vb_payments").select("*").eq("id", body.payment_id).eq("status", "unmatched").maybeSingle();
      const { data: o } = await db.from("vb_orders").select("*").eq("id", body.order_id).maybeSingle();
      if (!pay || !o) return json({ error: "Not found" }, 404);
      await db.from("vb_payments").update({ order_id: o.id, status: "success" }).eq("id", pay.id);
      const paid = Number(o.amount_paid) + Number(pay.amount);
      await db.from("vb_orders").update({ amount_paid: paid, payment_status: paid >= Number(o.total) - 0.5 ? "paid" : "partial", mpesa_receipt: pay.receipt, payment_method: "mpesa_c2b" }).eq("id", o.id);
      fetch(`${SUPABASE_URL}/functions/v1/vb-notify`, { method: "POST", headers: { "Content-Type": "application/json", "x-vb-internal": secure.internal_secret }, body: JSON.stringify({ type: "payment_received", order_id: o.id }) }).catch(() => {});
      return json({ ok: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
