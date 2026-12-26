"use client";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { notify, supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { money } from "@/lib/format";
import { invNo, isInvoiced, owing } from "@/lib/ops";
import type { Order } from "@/lib/types";
import { Field, Sheet, Spinner } from "@/components/ui";

/** Money received outside the website: M-Pesa, bank, cash or cheque. */
export default function RecordPayment({ open, order, onClose, onDone }: { open: boolean; order?: string | null; onClose: () => void; onDone: () => void }) {
  const orders = useAdmin((s) => s.orders);
  const cur = useApp((s) => s.settings.currency);
  const [f, setF] = useState({ id: "", amount: "", method: "mpesa_manual", receipt: "" });
  const [email, setEmail] = useState(true);
  const [busy, setBusy] = useState(false);
  const list = (orders || []).filter((o) => isInvoiced(o) && owing(o) > 0), o = orders?.find((x) => x.id === f.id);
  const pick = (id: string) => { const x = useAdmin.getState().orders?.find((y) => y.id === id); setF((v) => ({ ...v, id, amount: x ? String(owing(x)) : "" })); };
  useEffect(() => { if (open) { setF({ id: "", amount: "", method: "mpesa_manual", receipt: "" }); setEmail(true); if (order) pick(order); } }, [open, order]);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!o) return toast.error("Choose an invoice");
    if (!(Number(f.amount) > 0)) return toast.error("Enter the amount received");
    if (Number(f.amount) > owing(o) + 0.5) return toast.error(`Only ${money(owing(o), cur)} is owed on this one`);
    setBusy(true);
    const { data, error } = await supabase.rpc("vb_record_payment", { p_order: o.id, p_amount: Number(f.amount), p_method: f.method, p_receipt: f.receipt.trim() || null });
    setBusy(false);
    if (error) return toast.error(error.message);
    useAdmin.getState().upsertOrder((Array.isArray(data) ? data[0] : data) as Order);
    if (email) notify("payment_received", { order_id: o.id });
    toast.success("Payment recorded"); onDone();
  }
  return (
    <Sheet open={open} onClose={onClose} title="Record payment">
      <form onSubmit={save} className="grid gap-4 p-5">
        <Field label="Invoice"><select className="input" value={f.id} onChange={(e) => pick(e.target.value)}><option value="">{list.length ? "Choose an invoice" : "Nothing is owed right now"}</option>{list.map((x) => <option key={x.id} value={x.id}>{invNo(x)} · {x.business_name || x.customer_name} · {money(owing(x), cur)}</option>)}</select></Field>
        <Field label={`Amount received (${cur})`}><input className="input" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
        <Field label="Paid by"><select className="input" value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}><option value="mpesa_manual">M-Pesa</option><option value="bank">Bank</option><option value="cash">Cash</option><option value="cheque">Cheque</option></select></Field>
        <Field label={f.method === "mpesa_manual" ? "M-Pesa code" : "Reference"}><input className="input uppercase" value={f.receipt} onChange={(e) => setF({ ...f, receipt: e.target.value })} /></Field>
        <label className="flex items-center gap-2.5 text-[15px]"><input type="checkbox" className="h-5 w-5 accent-[#fda100]" checked={email} onChange={(e) => setEmail(e.target.checked)} /> Email the customer</label>
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy && <Spinner />} Record payment</button>
      </form>
    </Sheet>
  );
}
