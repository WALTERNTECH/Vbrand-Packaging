"use client";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Plus, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { money } from "@/lib/format";
import { loadClients, type Client } from "@/lib/clients";
import { isoDay, itemsOf, vatNow } from "@/lib/ops";
import type { Order } from "@/lib/types";
import { Field, Sheet, Spinner } from "@/components/ui";

const LINE = { product_id: "", size: "", material: "", quantity: "", unit_price: "" };
const EMPTY = { client_id: "", customer_name: "", business_name: "", customer_phone: "", customer_email: "", due_date: "", valid_until: "", delivery_method: "delivery", delivery_location: "", notes: "" };
export type DocMode = "order" | "quote" | "invoice";
const WORD = { order: "order", quote: "quotation", invoice: "invoice" };

/** Staff make an order, a quotation or an invoice, for one product or several. `from` fills it in: to edit that one, or to copy it. */
export default function NewOrder({ open, mode = "order", from, copy, onClose, onDone }: { open: boolean; mode?: DocMode; from?: Order | null; copy?: boolean; onClose: () => void; onDone: (o: Order) => void }) {
  const products = useAdmin((s) => s.products);
  const cur = useApp((s) => s.settings.currency), auto = useApp((s) => s.settings.auto_numbers !== false);
  const [no, setNo] = useState("");
  const rate = vatNow();
  const [clients, setClients] = useState<Client[] | null>(null);
  const [f, setF] = useState(EMPTY);
  const [lines, setLines] = useState([LINE]);
  const [vat, setVat] = useState(false);
  const [busy, setBusy] = useState(false);
  const quote = mode === "quote", editing = !!from && !copy;
  const set = (k: keyof typeof EMPTY, v: string) => setF((x) => ({ ...x, [k]: v }));
  const line = (i: number, p: Partial<typeof LINE>) => setLines((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)));
  useEffect(() => {
    if (!open) return;
    setNo("");
    const week = new Date(); week.setDate(week.getDate() + 7);
    const s = (v: unknown) => (v == null ? "" : String(v));
    setF(from ? { client_id: s(from.client_id), customer_name: s(from.customer_name), business_name: s(from.business_name), customer_phone: s(from.customer_phone), customer_email: s(from.customer_email), due_date: copy ? "" : s(from.due_date), valid_until: copy || !from.valid_until ? (quote ? isoDay(week) : "") : from.valid_until, delivery_method: from.delivery_method || "delivery", delivery_location: s(from.delivery_location), notes: s(from.notes) } : { ...EMPTY, valid_until: quote ? isoDay(week) : "" });
    setLines(from ? itemsOf(from).map((i) => ({ product_id: s(i.product_id), size: s(i.size), material: s(i.material), quantity: s(i.quantity || ""), unit_price: Number(i.unit_price) ? s(i.unit_price) : "" })) : [LINE]);
    setVat(from ? Number(from.vat) > 0 || (quote && !Number(from.unit_price)) : mode !== "order" && vatNow() > 0);
    loadClients().then(setClients).catch(() => setClients([]));
  }, [open, from, copy, quote, mode]);
  const sub = lines.reduce((a, l) => a + Math.round((Number(l.unit_price) || 0) * (Number(l.quantity) || 0) * 100) / 100, 0) + (editing ? Number(from!.design_fee || 0) : 0), tax = vat ? Math.round(sub * rate) / 100 : 0;
  const sorted = useMemo(() => [...(clients || [])].sort((a, b) => (a.company || a.name).localeCompare(b.company || b.name)), [clients]);

  function pick(id: string) {
    const c = clients?.find((x) => x.id === id);
    setF((x) => (c ? { ...x, client_id: id, customer_name: c.name, business_name: c.company || "", customer_phone: c.phone || c.company_phone || "", customer_email: c.email || c.company_email || "", delivery_location: c.location || "" } : { ...x, client_id: "", customer_name: "", business_name: "", customer_phone: "", customer_email: "", delivery_location: "" }));
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f.customer_name.trim()) return toast.error("Enter the customer name");
    if (lines.some((l) => !l.product_id)) return toast.error("Choose a product");
    if (lines.some((l) => !(Number(l.quantity) >= 1))) return toast.error("Enter the quantity");
    if (!quote && !editing && lines.some((l) => !(Number(l.unit_price) > 0))) return toast.error("Enter the price for one, or make it a quotation");
    if (!auto && !editing && !no.trim()) return toast.error("Enter the order number");
    setBusy(true);
    const { data, error } = await supabase.rpc("vb_admin_save_order", { p: { ...f, ...(!auto && !editing ? { order_no: no.trim() } : {}), ...(editing ? { id: from!.id } : {}), quote, vat, items: lines } });
    setBusy(false);
    if (error) return toast.error(error.message);
    const o = (Array.isArray(data) ? data[0] : data) as Order;
    useAdmin.getState().upsertOrder(o);
    toast.success(editing ? "Saved" : `New ${WORD[mode]} created`);
    onDone(o);
  }
  return (
    <Sheet open={open} onClose={onClose} side="right" title={editing ? `Edit ${WORD[mode]}` : `New ${WORD[mode]}`}>
      <form onSubmit={save} className="grid gap-4 p-5 sm:grid-cols-2">
        {!auto && !editing && <Field label="Order number" className="sm:col-span-2"><input className="input" value={no} onChange={(e) => setNo(e.target.value)} placeholder="ORD-1068" maxLength={12} /></Field>}
        <Field label="Customer" className="sm:col-span-2"><select className="input" value={f.client_id} onChange={(e) => pick(e.target.value)}><option value="">{clients ? "Someone new" : "Loading customers…"}</option>{sorted.map((c) => <option key={c.id} value={c.id}>{c.company ? `${c.company} · ${c.name}` : c.name}</option>)}</select></Field>
        <Field label="Name"><input className="input" value={f.customer_name} onChange={(e) => set("customer_name", e.target.value)} /></Field>
        <Field label="Company"><input className="input" value={f.business_name} onChange={(e) => set("business_name", e.target.value)} /></Field>
        <Field label="Phone"><input className="input" type="tel" value={f.customer_phone} onChange={(e) => set("customer_phone", e.target.value)} /></Field>
        <Field label="Email"><input className="input" type="email" value={f.customer_email} onChange={(e) => set("customer_email", e.target.value)} /></Field>
        {lines.map((l, i) => { const p = products?.find((x) => x.id === l.product_id); return (
          <fieldset key={i} className="grid gap-3 rounded-2xl bg-mist p-4 sm:col-span-2 sm:grid-cols-2">
            <Field label={lines.length > 1 ? `Product ${i + 1}` : "Product"} className="sm:col-span-2"><span className="flex gap-2"><select className="input" aria-label={`Product ${i + 1}`} value={l.product_id} onChange={(e) => line(i, { product_id: e.target.value, size: "", material: "" })}><option value="">Choose a product</option>{(products || []).map((x) => <option key={x.id} value={x.id}>{x.name}{x.active ? "" : " (hidden)"}</option>)}</select>{lines.length > 1 && <button type="button" className="grid w-12 shrink-0 place-items-center rounded-xl bg-white text-bad ring-1 ring-line" aria-label={`Remove product ${i + 1}`} onClick={() => setLines(lines.filter((_, k) => k !== i))}><Trash2 className="h-4 w-4" /></button>}</span></Field>
            <Field label="Size"><input className="input" list={`no-sizes-${i}`} value={l.size} onChange={(e) => line(i, { size: e.target.value })} /><datalist id={`no-sizes-${i}`}>{p?.sizes.map((s) => <option key={s.label} value={s.label} />)}</datalist></Field>
            <Field label="Material"><input className="input" list={`no-mats-${i}`} value={l.material} onChange={(e) => line(i, { material: e.target.value })} /><datalist id={`no-mats-${i}`}>{p?.materials.map((s) => <option key={s.label} value={s.label} />)}</datalist></Field>
            <Field label="Quantity"><input className="input" inputMode="numeric" value={l.quantity} onChange={(e) => line(i, { quantity: e.target.value.replace(/\D/g, "") })} /></Field>
            <Field label={`Price for one (${cur})`} hint={quote && !l.unit_price ? "Blank = price it later" : undefined}><input className="input" inputMode="decimal" value={l.unit_price} onChange={(e) => line(i, { unit_price: e.target.value.replace(/[^\d.]/g, "") })} /></Field>
          </fieldset>); })}
        <button type="button" className="btn btn-out sm:col-span-2" onClick={() => setLines([...lines, LINE])}><Plus className="h-4 w-4" /> Add another product</button>
        {quote && <Field label="Valid until"><input className="input" type="date" value={f.valid_until} onChange={(e) => set("valid_until", e.target.value)} /></Field>}
        <Field label={mode === "invoice" ? "Due date" : "Est. delivery"}><input className="input" type="date" value={f.due_date} onChange={(e) => set("due_date", e.target.value)} /></Field>
        <Field label="Delivery"><select className="input" value={f.delivery_method} onChange={(e) => set("delivery_method", e.target.value)}><option value="delivery">Deliver to customer</option><option value="pickup">Customer picks up</option></select></Field>
        {f.delivery_method === "delivery" && <Field label="Deliver to"><input className="input" value={f.delivery_location} onChange={(e) => set("delivery_location", e.target.value)} /></Field>}
        <Field label="Notes" className="sm:col-span-2"><textarea className="input" value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        <div className="rounded-lg bg-mist px-4 py-3 sm:col-span-2">
          <label className="flex items-center justify-between gap-3 text-[15px]"><span className="flex items-center gap-2.5"><input type="checkbox" className="h-5 w-5 accent-[#fda100]" checked={vat} onChange={(e) => setVat(e.target.checked)} /> Add VAT ({rate}%)</span><span className="tabular">{tax ? money(tax, cur) : "—"}</span></label>
          <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-[17px] font-bold"><span>Total</span><span className="tabular">{sub ? money(sub + tax, cur) : "To be quoted"}</span></div>
        </div>
        <button className="btn btn-primary btn-lg sm:col-span-2" disabled={busy}>{busy && <Spinner />} {editing ? "Save" : `Create ${WORD[mode]}`}</button>
      </form>
    </Sheet>
  );
}
