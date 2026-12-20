"use client";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, MessageCircle, Smartphone } from "lucide-react";
import type { Order } from "@/lib/types";
import { callFn, supabase } from "@/lib/supabase";
import { useApp } from "@/lib/store";
import { money, waLink } from "@/lib/format";
import { balanceDue } from "@/lib/useOrder";
import { Field, Spinner } from "./ui";

export default function PaymentPanel({ order, onChange }: { order: Order; onChange?: (o: Order) => void }) {
  const settings = useApp((s) => s.settings);
  const profile = useApp((s) => s.profile);
  const due = balanceDue(order);
  const [phone, setPhone] = useState(order.payment_phone?.replace(/^254/, "0") || order.customer_phone || profile?.phone || "");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState<string | null>(null);
  const [tab, setTab] = useState<"stk" | "manual">(settings.mpesa_stk_enabled ? "stk" : "manual");
  const timer = useRef<any>(null);

  useEffect(() => () => clearInterval(timer.current), []);
  useEffect(() => { if (due === 0 && waiting) { clearInterval(timer.current); setWaiting(null); } }, [due, waiting]);
  useEffect(() => { setTab(settings.mpesa_stk_enabled ? "stk" : "manual"); }, [settings.mpesa_stk_enabled]);

  const refresh = async () => {
    const { data } = await supabase.from("vb_orders").select("*").eq("id", order.id).maybeSingle();
    if (data) onChange?.(data as Order);
    return data as Order | null;
  };

  async function stk() {
    setBusy(true);
    try {
      const r = await callFn<{ checkout_request_id: string; message: string }>("vb-mpesa", { order_id: order.id, phone }, "stk");
      setWaiting(r.checkout_request_id);
      toast.success(r.message || "Check your phone and enter your M-Pesa PIN");
      let n = 0;
      clearInterval(timer.current);
      timer.current = setInterval(async () => {
        n++;
        try {
          const q = await callFn<{ status: string; desc?: string }>("vb-mpesa", { checkout_request_id: r.checkout_request_id }, "query");
          if (q.status === "success") { clearInterval(timer.current); setWaiting(null); await refresh(); toast.success("Payment received"); }
          else if (q.status === "failed" || q.status === "cancelled") { clearInterval(timer.current); setWaiting(null); await refresh(); toast.error(q.status === "cancelled" ? "Payment was cancelled on the phone. Try again." : q.desc || "Payment didn't go through. Try again."); }
        } catch { /* keep polling */ }
        if (n > 30) { clearInterval(timer.current); setWaiting(null); toast("Still waiting for M-Pesa. If you paid, it will update here shortly."); }
      }, 4000);
    } catch (e: any) {
      toast.error(e.message || "Couldn't start the M-Pesa payment");
    } finally { setBusy(false); }
  }

  async function manual() {
    setBusy(true);
    try {
      const { data, error } = await supabase.rpc("vb_submit_payment_code", { p_order: order.id, p_code: code, p_phone: phone });
      if (error) throw error;
      onChange?.(data as Order);
      setCode("");
      toast.success("Thanks. We'll confirm your payment shortly.");
    } catch (e: any) { toast.error(e.message || "Couldn't submit the code"); }
    finally { setBusy(false); }
  }

  if (order.payment_status === "pending" && order.payment_method === "mpesa_manual") {
    return (
      <div className="rounded-2xl bg-warn-soft p-5">
        <div className="flex items-center gap-2 font-bold text-warn"><Spinner /> Verifying your payment</div>
        <p className="mt-1.5 text-sm text-ink-2">You submitted M-Pesa code <b>{order.mpesa_receipt}</b>. V Brand will confirm it and this page updates automatically.</p>
      </div>
    );
  }
  if (due <= 0) {
    return order.payment_status === "paid" || order.payment_status === "not_required" ? (
      <div className="flex items-center gap-3 rounded-2xl bg-ok-soft p-5 font-bold text-ok"><CheckCircle2 className="h-5 w-5" /> {order.payment_status === "paid" ? `Paid in full${order.mpesa_receipt ? ` · ${order.mpesa_receipt}` : ""}` : "No payment needed"}</div>
    ) : null;
  }

  const hasTill = settings.mpesa_type === "till" && (settings.mpesa_till_number || settings.mpesa_shortcode);
  const hasPaybill = settings.mpesa_type === "paybill" && settings.mpesa_shortcode;
  const manualReady = settings.manual_payment_enabled && (hasTill || hasPaybill);
  const wa = waLink(settings.whatsapp || settings.phone, `Hello V Brand, I'd like to pay for order ${order.order_no}.`);

  return (
    <div className="rounded-2xl border-[1.5px] border-line p-5">
      <div className="flex items-baseline justify-between gap-3">
        <div className="font-bold">{order.amount_paid > 0 ? "Pay the balance" : order.amount_due_now < order.total ? `Pay ${settings.deposit_percent}% deposit to start` : "Pay to continue"}</div>
        <div className="text-2xl font-extrabold tabular wide">{money(due, settings.currency)}</div>
      </div>

      {settings.mpesa_stk_enabled && manualReady && (
        <div className="mt-4 grid grid-cols-2 rounded-xl bg-mist p-1 text-sm font-semibold">
          <button className={`rounded-lg py-2 ${tab === "stk" ? "bg-white shadow-sm" : "text-ink-3"}`} onClick={() => setTab("stk")}>M-Pesa prompt</button>
          <button className={`rounded-lg py-2 ${tab === "manual" ? "bg-white shadow-sm" : "text-ink-3"}`} onClick={() => setTab("manual")}>Pay with code</button>
        </div>
      )}

      {settings.mpesa_stk_enabled && tab === "stk" ? (
        waiting ? (
          <div className="mt-5 rounded-xl bg-blue-soft p-4 text-center">
            <Smartphone className="mx-auto h-8 w-8 text-blue" />
            <div className="mt-2 font-bold">Check your phone</div>
            <p className="mt-1 text-sm text-ink-2">Enter your M-Pesa PIN on {phone} to pay {money(due, settings.currency)}.</p>
            <div className="mt-3 flex items-center justify-center gap-2 text-sm text-ink-3"><Spinner /> Waiting for confirmation</div>
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <Field label="M-Pesa phone number"><input className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678" /></Field>
            <button className="btn btn-primary btn-lg btn-shine w-full" onClick={stk} disabled={busy || phone.replace(/\D/g, "").length < 9}>{busy ? <Spinner /> : <Smartphone className="h-5 w-5" />} Pay {money(due, settings.currency)} with M-Pesa</button>
          </div>
        )
      ) : manualReady ? (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-mist p-4 text-sm">
            {hasPaybill ? (
              <>
                <div><div className="text-ink-3">Paybill</div><div className="text-lg font-extrabold tabular">{settings.mpesa_shortcode}</div></div>
                <div><div className="text-ink-3">Account no.</div><div className="text-lg font-extrabold tabular">{order.order_no}</div></div>
              </>
            ) : (
              <div className="col-span-2"><div className="text-ink-3">Buy Goods till</div><div className="text-lg font-extrabold tabular">{settings.mpesa_till_number || settings.mpesa_shortcode}</div></div>
            )}
          </div>
          {settings.manual_payment_instructions && <p className="text-sm text-ink-3">{settings.manual_payment_instructions}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="M-Pesa code"><input className="input uppercase" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. SKL4ABC123" /></Field>
            <Field label="Phone you paid from"><input className="input" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          </div>
          <button className="btn btn-primary btn-lg w-full" onClick={manual} disabled={busy || code.replace(/\s/g, "").length < 8}>{busy && <Spinner />} I've paid, confirm my order</button>
        </div>
      ) : (
        <div className="mt-4 rounded-xl bg-mist p-4 text-sm text-ink-2">
          V Brand will send you payment details for order <b>{order.order_no}</b> shortly.
          {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn btn-soft btn-sm mt-3 w-full"><MessageCircle className="h-4 w-4" /> Ask on WhatsApp now</a>}
        </div>
      )}
    </div>
  );
}
