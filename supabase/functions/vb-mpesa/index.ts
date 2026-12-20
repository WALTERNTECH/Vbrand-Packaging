// vb-mpesa — Daraja STK push, callback, status query and credential test for V Brand.
import { cors, db, getCaller, json, loadConfig, SUPABASE_URL } from "../_shared/vb.ts";

const base = (env: string) => (env === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke");

function nairobiTimestamp() {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Nairobi", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })
    .formatToParts(new Date()).reduce((a: Record<string, string>, x) => ((a[x.type] = x.value), a), {});
  return `${p.year}${p.month}${p.day}${p.hour === "24" ? "00" : p.hour}${p.minute}${p.second}`;
}

function normalizePhone(raw: string) {
  const d = String(raw || "").replace(/\D/g, "");
  if (/^254[17]\d{8}$/.test(d)) return d;
  if (/^0[17]\d{8}$/.test(d)) return "254" + d.slice(1);
  if (/^[17]\d{8}$/.test(d)) return "254" + d;
  return null;
}

async function darajaToken(secure: Record<string, any>) {
  if (!secure?.mpesa_consumer_key || !secure?.mpesa_consumer_secret) throw new Error("M-Pesa consumer key/secret not set in Admin → Settings → Payments");
  const r = await fetch(`${base(secure.mpesa_env)}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: "Basic " + btoa(`${secure.mpesa_consumer_key}:${secure.mpesa_consumer_secret}`) },
  });
  const b = await r.json().catch(() => ({}));
  if (!r.ok || !b.access_token) throw new Error(b?.errorMessage || `Daraja auth failed (HTTP ${r.status}) — check consumer key/secret and environment`);
  return b.access_token as string;
}

function stkPassword(shortcode: string, passkey: string, ts: string) {
  return btoa(`${shortcode}${passkey}${ts}`);
}

async function notify(orderId: string, secret: string) {
  try {
    await fetch(`${SUPABASE_URL}/functions/v1/vb-notify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-vb-internal": secret },
      body: JSON.stringify({ type: "payment_received", order_id: orderId }),
    });
  } catch (_) { /* email is best-effort */ }
}

// Apply a successful payment exactly once.
async function applySuccess(paymentId: string, amount: number, receipt: string | null, raw: unknown, secret: string) {
  const { data: pay } = await db.from("vb_payments").update({ status: "success", receipt, result_code: "0", raw })
    .eq("id", paymentId).eq("status", "pending").select("*").maybeSingle();
  if (!pay) return; // already processed
  const { data: o } = await db.from("vb_orders").select("*").eq("id", pay.order_id).single();
  const paid = Number(o.amount_paid) + Number(amount || pay.amount);
  const fully = paid >= Number(o.total) - 0.5;
  const patch: Record<string, unknown> = {
    amount_paid: paid,
    payment_status: fully ? "paid" : "partial",
    mpesa_receipt: receipt || o.mpesa_receipt,
    payment_method: "mpesa_stk",
  };
  if (o.kind === "download" && fully) patch.status = "completed";
  if (o.kind === "print" && o.status === "received") patch.status = "artwork_review";
  await db.from("vb_orders").update(patch).eq("id", o.id);
  await notify(o.id, secret);
}

async function applyFailure(paymentId: string, code: string, desc: string, raw: unknown) {
  const { data: pay } = await db.from("vb_payments").update({ status: code === "1032" ? "cancelled" : "failed", result_code: code, result_desc: desc, raw })
    .eq("id", paymentId).eq("status", "pending").select("*").maybeSingle();
  if (!pay) return;
  const { data: o } = await db.from("vb_orders").select("amount_paid,payment_status").eq("id", pay.order_id).single();
  if (o && Number(o.amount_paid) === 0 && o.payment_status === "pending") {
    await db.from("vb_orders").update({ payment_status: "failed" }).eq("id", pay.order_id);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const url = new URL(req.url);
  const action = url.searchParams.get("action") || "";

  try {
    const { settings, secure } = await loadConfig();

    // ---------- Safaricom callback (no JWT; protected by secret token in URL) ----------
    if (action === "callback") {
      if (url.searchParams.get("k") !== secure.internal_secret) return json({ ResultCode: 1, ResultDesc: "Rejected" }, 403);
      const body = await req.json().catch(() => ({}));
      const cb = body?.Body?.stkCallback;
      if (!cb?.CheckoutRequestID) return json({ ResultCode: 0, ResultDesc: "Ignored" });
      const { data: pay } = await db.from("vb_payments").select("*").eq("checkout_request_id", cb.CheckoutRequestID).maybeSingle();
      if (!pay) return json({ ResultCode: 0, ResultDesc: "Unknown request" });
      if (String(cb.ResultCode) === "0") {
        const items: { Name: string; Value: unknown }[] = cb.CallbackMetadata?.Item || [];
        const get = (n: string) => items.find((i) => i.Name === n)?.Value;
        await applySuccess(pay.id, Number(get("Amount") ?? pay.amount), (get("MpesaReceiptNumber") as string) ?? null, body, secure.internal_secret);
      } else {
        await applyFailure(pay.id, String(cb.ResultCode), cb.ResultDesc || "Failed", body);
      }
      return json({ ResultCode: 0, ResultDesc: "Accepted" });
    }

    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
    const caller = await getCaller(req);
    if (!caller) return json({ error: "Please sign in" }, 401);
    const body = await req.json().catch(() => ({}));

    // ---------- Admin: test credentials ----------
    if (action === "test") {
      if (!caller.isAdmin) return json({ error: "Not allowed" }, 403);
      await darajaToken(secure);
      const missing = [!settings.mpesa_shortcode && "shortcode", !secure.mpesa_passkey && "passkey", settings.mpesa_type === "till" && !settings.mpesa_till_number && "till number"].filter(Boolean);
      return json({ ok: true, message: missing.length ? `Connected to Daraja (${secure.mpesa_env}). Still missing: ${missing.join(", ")}.` : `Connected to Daraja (${secure.mpesa_env}). STK push is ready.` });
    }

    // ---------- Customer: start STK push ----------
    if (action === "stk") {
      if (!settings.mpesa_stk_enabled) return json({ error: "M-Pesa prompt is not enabled. Use the manual payment option." }, 400);
      if (!settings.mpesa_shortcode || !secure.mpesa_passkey) return json({ error: "M-Pesa is not fully configured yet." }, 400);
      const phone = normalizePhone(body.phone);
      if (!phone) return json({ error: "Enter a valid Safaricom number, e.g. 0712 345 678" }, 400);
      const { data: o } = await db.from("vb_orders").select("*").eq("id", body.order_id).maybeSingle();
      if (!o || (o.user_id !== caller.id && !caller.isAdmin)) return json({ error: "Order not found" }, 404);
      const target = Number(o.amount_due_now) > Number(o.amount_paid) ? Number(o.amount_due_now) : Number(o.total);
      const amount = Math.ceil(target - Number(o.amount_paid));
      if (amount < 1) return json({ error: "Nothing to pay on this order" }, 400);

      const token = await darajaToken(secure);
      const ts = nairobiTimestamp();
      const shortcode = String(settings.mpesa_shortcode).trim();
      const isTill = settings.mpesa_type === "till";
      const payload = {
        BusinessShortCode: shortcode,
        Password: stkPassword(shortcode, secure.mpesa_passkey, ts),
        Timestamp: ts,
        TransactionType: isTill ? "CustomerBuyGoodsOnline" : "CustomerPayBillOnline",
        Amount: amount,
        PartyA: phone,
        PartyB: isTill ? String(settings.mpesa_till_number || shortcode).trim() : shortcode,
        PhoneNumber: phone,
        CallBackURL: `${SUPABASE_URL}/functions/v1/vb-mpesa?action=callback&k=${secure.internal_secret}`,
        AccountReference: String(o.order_no).slice(0, 12),
        TransactionDesc: "VBrand order",
      };
      const r = await fetch(`${base(secure.mpesa_env)}/mpesa/stkpush/v1/processrequest`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const res = await r.json().catch(() => ({}));
      if (!r.ok || String(res.ResponseCode) !== "0") return json({ error: res.errorMessage || res.ResponseDescription || "M-Pesa request failed. Try again." }, 400);
      await db.from("vb_payments").insert({ order_id: o.id, checkout_request_id: res.CheckoutRequestID, merchant_request_id: res.MerchantRequestID, phone, amount, status: "pending", raw: res });
      await db.from("vb_orders").update({ payment_status: Number(o.amount_paid) > 0 ? o.payment_status : "pending", mpesa_checkout_id: res.CheckoutRequestID, payment_phone: phone, payment_method: "mpesa_stk" }).eq("id", o.id);
      return json({ ok: true, checkout_request_id: res.CheckoutRequestID, amount, message: res.CustomerMessage || "Check your phone and enter your M-Pesa PIN" });
    }

    // ---------- Customer: poll status (falls back to STK Query if callback is late) ----------
    if (action === "query") {
      const { data: pay } = await db.from("vb_payments").select("*, vb_orders!inner(user_id)").eq("checkout_request_id", body.checkout_request_id).maybeSingle();
      if (!pay || ((pay as any).vb_orders.user_id !== caller.id && !caller.isAdmin)) return json({ error: "Not found" }, 404);
      if (pay.status !== "pending") return json({ status: pay.status, desc: pay.result_desc });
      const ageSec = (Date.now() - new Date(pay.created_at).getTime()) / 1000;
      if (ageSec < 20) return json({ status: "pending" });
      const token = await darajaToken(secure);
      const ts = nairobiTimestamp();
      const shortcode = String(settings.mpesa_shortcode).trim();
      const r = await fetch(`${base(secure.mpesa_env)}/mpesa/stkpushquery/v1/query`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ BusinessShortCode: shortcode, Password: stkPassword(shortcode, secure.mpesa_passkey, ts), Timestamp: ts, CheckoutRequestID: pay.checkout_request_id }),
      });
      const q = await r.json().catch(() => ({}));
      if (q.ResultCode === undefined) return json({ status: "pending" }); // still processing
      if (String(q.ResultCode) === "0") {
        await applySuccess(pay.id, Number(pay.amount), null, q, secure.internal_secret);
        return json({ status: "success" });
      }
      await applyFailure(pay.id, String(q.ResultCode), q.ResultDesc || "Failed", q);
      return json({ status: String(q.ResultCode) === "1032" ? "cancelled" : "failed", desc: q.ResultDesc });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
