"use client";
import RequestInfo from "@/components/admin/RequestInfo";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Box, Check, Download, Image as ImageIcon, Mail, MessageCircle, Phone, Trash2, ChevronRight } from "lucide-react";
import type { Order, OrderEvent, OrderStatus } from "@/lib/types";
import { notify, supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { dateTime, flowFor, KIND_LABEL, money, num, PAYMENT_LABEL, payTone, STATUS_LABEL, statusTone, waLink } from "@/lib/format";
import { itemsOf, vatOf } from "@/lib/ops";
import { balanceDue } from "@/lib/useOrder";
import { downloadPDF, downloadPNG } from "@/lib/download";
import { Badge, Field, Sheet, Spinner } from "../ui";

const Mockup3D = dynamic(() => import("../Mockup3D"), { ssr: false, loading: () => <div className="skel h-full w-full" /> });

export default function OrderDrawer({ orderId, onClose }: { orderId: string | null; onClose: () => void }) {
  const orders = useAdmin((s) => s.orders);
  const products = useAdmin((s) => s.products);
  const upsert = useAdmin((s) => s.upsertOrder);
  const removeOrder = useAdmin((s) => s.removeOrder);
  const settings = useApp((s) => s.settings);
  const o = orders?.find((x) => x.id === orderId) || null;
  const [events, setEvents] = useState<OrderEvent[]>([]);
  const [view, setView] = useState<"art" | "3d">("art");
  const [status, setStatus] = useState<OrderStatus>("received");
  const [note, setNote] = useState("");
  const [emailCustomer, setEmailCustomer] = useState(true);
  const [pay, setPay] = useState({ amount: "", receipt: "" });
  const [price, setPrice] = useState({ total: "", due: "" });
  const [adminNotes, setAdminNotes] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!o) return;
    setStatus(o.status); setNote(""); setAdminNotes(o.admin_notes || ""); setConfirmDelete(false); setView("art");
    setPay({ amount: String(balanceDue(o) || ""), receipt: o.mpesa_receipt || "" });
    setPrice({ total: String(o.total), due: String(o.amount_due_now) });
    supabase.from("vb_order_events").select("*").eq("order_id", o.id).order("created_at").then(({ data }) => setEvents((data as OrderEvent[]) || []));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [o?.id]);
  useEffect(() => { if (o) setStatus(o.status); }, [o?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!o) return <Sheet open={false} onClose={onClose}>{null}</Sheet>;

  const product = products?.find((p) => p.id === o.product_id);
  const flow = [...flowFor(o.kind), "cancelled" as OrderStatus];
  const next = flowFor(o.kind)[flowFor(o.kind).indexOf(o.status) + 1];
  const wa = waLink(o.customer_phone, `Hello ${o.customer_name?.split(" ")[0] || ""}, this is VBrand about your order ${o.order_no}.`);
  const fname = `${o.order_no}-${o.product_name || "design"}`;

  async function patch(p: Partial<Order>, msg?: string) {
    const { data, error } = await supabase.from("vb_orders").update(p).eq("id", o!.id).select("*").single();
    if (error) { toast.error(error.message); return null; }
    upsert(data as Order);
    if (msg) toast.success(msg);
    const { data: ev } = await supabase.from("vb_order_events").select("*").eq("order_id", o!.id).order("created_at");
    setEvents((ev as OrderEvent[]) || []);
    return data as Order;
  }

  async function updateStatus(s: OrderStatus) {
    setBusy("status");
    const updated = s === o!.status ? o : await patch({ status: s }, `Moved to ${STATUS_LABEL[s]}`);
    if (updated && note.trim()) await supabase.from("vb_order_events").insert({ order_id: o!.id, status: s, title: "Note from VBrand", note: note.trim() });
    if (updated && emailCustomer) notify("status_update", { order_id: o!.id, note: note.trim() || undefined });
    if (updated && s === o!.status && !note.trim()) toast("Status unchanged");
    setNote(""); setBusy(null);
  }

  async function recordPayment(confirmManual = false) {
    const amt = Number(pay.amount);
    if (!(amt > 0)) return toast.error("Enter the amount received");
    setBusy("pay");
    const { data, error } = await supabase.rpc("vb_record_payment", { p_order: o!.id, p_amount: amt, p_method: confirmManual || pay.receipt.trim() ? "mpesa_manual" : "cash", p_receipt: pay.receipt.trim() || null });
    if (error) { setBusy(null); return toast.error(error.message); }
    upsert((Array.isArray(data) ? data[0] : data) as Order);
    toast.success("Payment recorded"); setPay({ amount: "", receipt: "" });
    notify("payment_received", { order_id: o!.id });
    setBusy(null);
  }

  async function savePrice() {
    const total = Number(price.total), due = Number(price.due);
    if (!(total >= 0) || !(due >= 0) || due > total) return toast.error("Check the amounts: due now can't exceed the total");
    const lines = itemsOf(o!), net = Number(o!.vat) ? total / (1 + vatOf(o!) / 100) : total, goods = Math.round((net - Number(o!.design_fee || 0)) * 100) / 100, was = lines.reduce((a, i) => a + Number(i.total), 0);
    if (o!.items && lines.length > 1 && !was) return toast.error("This one has several products. Price each from Quotations.");
    const items = o!.items?.map((i) => { const t = lines.length === 1 ? goods : Math.round(((Number(i.total) * goods) / was) * 100) / 100; return { ...i, total: t, unit_price: Math.round((t / i.quantity) * 1e4) / 1e4 }; });
    setBusy("price");
    await patch({ total, amount_due_now: due, ...(items ? { items, subtotal: goods, unit_price: Math.round((goods / Math.max(1, o!.quantity)) * 1e4) / 1e4 } : {}), ...(Number(o!.vat) ? { vat: Math.round((total - net) * 100) / 100 } : {}), ...(!items && o!.kind === "print" && !Number(o!.unit_price) && o!.quantity > 0 ? { subtotal: total - Number(o!.design_fee || 0), unit_price: Math.round(((total - Number(o!.design_fee || 0)) / o!.quantity) * 100) / 100 } : {}), payment_status: o!.payment_status === "not_required" && due > 0 ? "unpaid" : o!.payment_status }, "Price updated");
    setBusy(null);
  }

  async function del() {
    setBusy("del");
    const { error } = await supabase.from("vb_orders").delete().eq("id", o!.id);
    setBusy(null);
    if (error) return toast.error(error.message);
    removeOrder(o!.id); toast.success("Order deleted"); onClose();
  }

  return (
    <Sheet open={!!o} onClose={onClose} side="right" wide title={<span className="flex flex-wrap items-center gap-2"><span className="tabular">{o.order_no}</span><Badge tone={statusTone(o.status)} dot>{STATUS_LABEL[o.status]}</Badge><Badge tone={payTone(o.payment_status)}>{PAYMENT_LABEL[o.payment_status]}</Badge></span>}>
      <div className="grid gap-6 p-5 lg:grid-cols-[300px_1fr] lg:p-6">
        {/* left: artwork */}
        <div className="space-y-3">
          {o.preview_url && product && o.kind !== "design_service" && (
            <div className="grid grid-cols-2 rounded-xl bg-mist p-1 text-sm font-semibold">
              <button className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 ${view === "art" ? "bg-white shadow-sm" : "text-ink-3"}`} onClick={() => setView("art")}><ImageIcon className="h-4 w-4" /> Artwork</button>
              <button className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 ${view === "3d" ? "bg-white shadow-sm" : "text-ink-3"}`} onClick={() => setView("3d")}><Box className="h-4 w-4" /> 3D</button>
            </div>
          )}
          <div className={`grid aspect-[3/4] place-items-center overflow-hidden rounded-2xl ${view === "3d" ? "" : "checker p-4"}`}>
            {view === "3d" && product && o.preview_url ? (
              <Mockup3D url={o.preview_url} mockup={product.mockup} aspect={product.canvas_w / product.canvas_h} material={o.material} className="h-full w-full" />
            ) : o.preview_url ? (
              <img src={o.preview_url} alt="Design" className="max-h-full max-w-full rounded shadow-sm" />
            ) : <span className="text-sm text-ink-3">No artwork attached</span>}
          </div>
          {o.print_file_url && (
            <div className="grid grid-cols-2 gap-2">
              <button className="btn btn-ink btn-sm" onClick={() => downloadPDF(o.print_file_url!, fname).catch(() => toast.error("Download failed"))}><Download className="h-4 w-4" /> PDF</button>
              <button className="btn btn-out btn-sm" onClick={() => downloadPNG(o.print_file_url!, fname).catch(() => toast.error("Download failed"))}><Download className="h-4 w-4" /> PNG</button>
            </div>
          )}
          {o.kind === "design_service" && o.preview_url && <a href={o.preview_url} target="_blank" rel="noreferrer" className="btn btn-out btn-sm w-full"><Download className="h-4 w-4" /> Customer's logo file</a>}

          <div className="rounded-2xl border border-line p-4 text-sm">
            <div className="font-bold">{o.customer_name || "Customer"}</div>
            {o.business_name && <div className="text-ink-3">{o.business_name}</div>}
            <div className="mt-3 grid grid-cols-3 gap-2">
              {o.customer_phone && <a href={`tel:${o.customer_phone}`} className="btn btn-soft btn-sm !px-0" aria-label="Call"><Phone className="h-4 w-4" /></a>}
              {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn btn-soft btn-sm !px-0" aria-label="WhatsApp"><MessageCircle className="h-4 w-4" /></a>}
              {o.customer_email && <a href={`mailto:${o.customer_email}?subject=${encodeURIComponent(`Your order ${o.order_no}`)}`} className="btn btn-soft btn-sm !px-0" aria-label="Email"><Mail className="h-4 w-4" /></a>}
            </div>
            <div className="mt-3 space-y-0.5 text-xs text-ink-3">{o.customer_phone && <div>{o.customer_phone}</div>}{o.customer_email && <div className="truncate">{o.customer_email}</div>}</div>
          </div>
        </div>

        {/* right: details + actions */}
        <div className="min-w-0 space-y-6">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-2.5 text-sm">
            <div><dt className="text-ink-3">Type</dt><dd className="font-semibold">{KIND_LABEL[o.kind]}</dd></div>
            <div><dt className="text-ink-3">Placed</dt><dd className="font-semibold">{dateTime(o.created_at)}</dd></div>
            {itemsOf(o).length > 1 && <div className="col-span-2"><dt className="text-ink-3">Products</dt><dd className="mt-1 divide-y divide-line rounded-xl ring-1 ring-line">{itemsOf(o).map((i, k) => <div key={k} className="flex justify-between gap-3 px-3 py-2"><span><b>{i.name}</b>{(i.size || i.material) && <span className="block text-xs text-ink-3">{[i.size, i.material].filter(Boolean).join(" · ")}</span>}</span><span className="whitespace-nowrap text-right tabular">{num(i.quantity)} × {Number(i.unit_price) || "to price"}</span></div>)}</dd></div>}
            {itemsOf(o).length === 1 && o.product_name && <div><dt className="text-ink-3">Product</dt><dd className="font-semibold">{o.product_name}</dd></div>}
            {o.size && <div><dt className="text-ink-3">Size</dt><dd className="font-semibold">{o.size}</dd></div>}
            {o.material && <div><dt className="text-ink-3">Material</dt><dd className="font-semibold">{o.material}</dd></div>}
            {itemsOf(o).length === 1 && o.quantity > 0 && <div><dt className="text-ink-3">Quantity</dt><dd className="font-semibold tabular">{num(o.quantity)} × {money(o.unit_price, settings.currency)}</dd></div>}
            {o.delivery_method && <div><dt className="text-ink-3">Delivery</dt><dd className="font-semibold">{o.delivery_method === "pickup" ? "Pick up" : o.delivery_location || "Delivery"}</dd></div>}
            {o.design_fee > 0 && <div><dt className="text-ink-3">Design fee</dt><dd className="font-semibold tabular">{money(o.design_fee, settings.currency)}</dd></div>}
            {Number(o.vat) > 0 && <div><dt className="text-ink-3">VAT ({vatOf(o)}%)</dt><dd className="font-semibold tabular">{money(o.vat, settings.currency)}</dd></div>}
            <div><dt className="text-ink-3">Total</dt><dd className="text-base font-extrabold tabular">{money(o.total, settings.currency)}</dd></div>
            <div><dt className="text-ink-3">Paid</dt><dd className="text-base font-extrabold tabular text-ok">{money(o.amount_paid, settings.currency)}</dd></div>
          </dl>
          <RequestInfo order={o} />
          {!o.request && (o.brief || o.notes) && (
            <div className="whitespace-pre-line rounded-2xl bg-gold/10 p-4 text-sm"><div className="mb-1 font-bold">From the customer</div>{[o.brief, o.notes].filter(Boolean).join("\n\n")}</div>
          )}

          {/* status */}
          <section className="rounded-2xl border border-line p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-bold">Production stage</h3>
              {next && <button className="btn btn-primary btn-sm" disabled={!!busy} onClick={() => { setStatus(next); updateStatus(next); }}>Move to {STATUS_LABEL[next]} <ChevronRight className="h-4 w-4" /></button>}
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {flow.map((s) => (
                <button key={s} onClick={() => setStatus(s)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${status === s ? (s === "cancelled" ? "bg-bad text-white" : "bg-ink text-white") : "bg-mist text-ink-2 hover:bg-line"}`}>{STATUS_LABEL[s]}</button>
              ))}
            </div>
            <textarea className="input mt-3 !min-h-[72px]" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional note for the customer, e.g. proof attached on WhatsApp" />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={emailCustomer} onChange={(e) => setEmailCustomer(e.target.checked)} className="h-4 w-4 accent-blue" /> Email the customer</label>
              <button className="btn btn-ink btn-sm" disabled={!!busy} onClick={() => updateStatus(status)}>{busy === "status" && <Spinner />} Update</button>
            </div>
          </section>

          {/* payment */}
          <section className="rounded-2xl border border-line p-4">
            <h3 className="font-bold">Payment</h3>
            {o.payment_status === "pending" && o.payment_method === "mpesa_manual" && (
              <div className="mt-3 rounded-xl bg-warn-soft p-3 text-sm">Customer says they paid with M-Pesa code <b className="tabular">{o.mpesa_receipt}</b>{o.payment_phone ? ` from ${o.payment_phone}` : ""}. Check your M-Pesa statement, then confirm.</div>
            )}
            <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <Field label="Amount received"><input className="input" inputMode="decimal" value={pay.amount} onChange={(e) => setPay({ ...pay, amount: e.target.value })} /></Field>
              <Field label="M-Pesa receipt"><input className="input uppercase" value={pay.receipt} onChange={(e) => setPay({ ...pay, receipt: e.target.value })} /></Field>
              <button className="btn btn-primary" disabled={!!busy} onClick={() => recordPayment(o.payment_method === "mpesa_manual")}>{busy === "pay" ? <Spinner /> : <Check className="h-4 w-4" />} {o.payment_status === "pending" && o.payment_method === "mpesa_manual" ? "Confirm" : "Record"}</button>
            </div>
            {o.payment_status === "pending" && o.payment_method === "mpesa_manual" && (
              <button className="mt-2 text-sm font-semibold text-bad" onClick={() => patch({ payment_status: "failed" }, "Marked as not received")}>Code not found on statement</button>
            )}
            <details className="mt-4 text-sm" open={o.kind === "print" && !Number(o.total)}>
              <summary className="cursor-pointer font-semibold text-blue">{o.kind === "print" && !Number(o.total) ? "Set the price for this custom order" : "Adjust price"}</summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <Field label="Order total"><input className="input" inputMode="decimal" value={price.total} onChange={(e) => setPrice({ ...price, total: e.target.value })} /></Field>
                <Field label="Due before production"><input className="input" inputMode="decimal" value={price.due} onChange={(e) => setPrice({ ...price, due: e.target.value })} /></Field>
                <button className="btn btn-out" disabled={!!busy} onClick={savePrice}>Save</button>
              </div>
            </details>
            {Number(o.total) > 0 && o.payment_status !== "paid" && o.customer_phone && <a className="btn btn-soft btn-sm mt-3" target="_blank" rel="noreferrer" href={waLink(o.customer_phone, `Hello ${o.customer_name?.split(" ")[0] || ""}, your VBrand quote for ${[o.product_name, o.size, o.quantity ? `${num(o.quantity)} pcs` : ""].filter(Boolean).join(", ")} is ${money(o.total, settings.currency)}. View and pay here: ${window.location.origin}/orders/${o.id}`) || undefined}><MessageCircle className="h-4 w-4" /> Send quote on WhatsApp</a>}
          </section>

          <section>
            <Field label="Internal notes (customers don't see these)"><textarea className="input" value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} onBlur={() => adminNotes !== (o.admin_notes || "") && patch({ admin_notes: adminNotes }, "Notes saved")} /></Field>
          </section>

          <section>
            <h3 className="font-bold">Timeline</h3>
            <ul className="mt-3 space-y-2.5">
              {[...events].reverse().map((e) => (
                <li key={e.id} className="flex gap-3 text-sm"><span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue" /><span><span className="font-semibold">{e.title}</span>{e.note && <span className="block text-ink-2">{e.note}</span>}<span className="block text-xs text-ink-3">{dateTime(e.created_at)}</span></span></li>
              ))}
            </ul>
          </section>

          <div className="border-t border-line pt-4">
            {confirmDelete ? (
              <div className="flex flex-wrap items-center gap-3 text-sm"><span>Delete {o.order_no} permanently?</span><button className="btn btn-danger btn-sm" onClick={del} disabled={!!busy}>Delete order</button><button className="btn btn-out btn-sm" onClick={() => setConfirmDelete(false)}>Keep it</button></div>
            ) : (
              <button className="flex items-center gap-2 text-sm font-semibold text-bad" onClick={() => setConfirmDelete(true)}><Trash2 className="h-4 w-4" /> Delete order</button>
            )}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
