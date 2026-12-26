"use client";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { money } from "@/lib/format";
import { loadClients, type Client } from "@/lib/clients";
import type { Order } from "@/lib/types";
import { Field, Sheet, Spinner } from "@/components/ui";

const empty = { client_id: "", customer_name: "", business_name: "", customer_phone: "", customer_email: "", product_id: "", size: "", material: "", quantity: "", unit_price: "", due_date: "", delivery_method: "delivery", delivery_location: "", notes: "" };

/** Staff create an order, or a quotation, for a customer who called, wrote or walked in. */
export default function NewOrder({ open, quotation, onClose, onDone }: { open: boolean; quotation?: boolean; onClose: () => void; onDone: (o: Order) => void }) {
  const products = useAdmin((s) => s.products);
  const cur = useApp((s) => s.settings.currency);
  const [clients, setClients] = useState<Client[] | null>(null);
  const [f, setF] = useState(empty);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof empty, v: string) => setF((x) => ({ ...x, [k]: v }));
  useEffect(() => { if (open) { setF(empty); loadClients().then(setClients).catch(() => setClients([])); } }, [open]);
  const product = products?.find((p) => p.id === f.product_id);
  const total = (Number(f.unit_price) || 0) * (Number(f.quantity) || 0);
  const sorted = useMemo(() => [...(clients || [])].sort((a, b) => (a.company || a.name).localeCompare(b.company || b.name)), [clients]);

  function pick(id: string) {
    const c = clients?.find((x) => x.id === id);
    setF((x) => (c ? { ...x, client_id: id, customer_name: c.name, business_name: c.company || "", customer_phone: c.phone || c.company_phone || "", customer_email: c.email || c.company_email || "", delivery_location: c.location || "" } : { ...x, client_id: "", customer_name: "", business_name: "", customer_phone: "", customer_email: "", delivery_location: "" }));
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f.customer_name.trim()) return toast.error("Enter the customer name");
    if (!f.product_id) return toast.error("Choose a product");
    if (!(Number(f.quantity) >= 1)) return toast.error("Enter the quantity");
    if (!quotation && !(Number(f.unit_price) > 0)) return toast.error("Enter the price for one, or make it a quotation");
    setBusy(true);
    const { data, error } = await supabase.rpc("vb_admin_create_order", { p: f });
    setBusy(false);
    if (error) return toast.error(error.message);
    const o = (Array.isArray(data) ? data[0] : data) as Order;
    useAdmin.getState().upsertOrder(o);
    toast.success(`${quotation ? "Quotation" : "Order"} ${o.order_no} created`);
    onDone(o);
  }
  return (
    <Sheet open={open} onClose={onClose} side="right" title={quotation ? "New quotation" : "New order"}>
      <form onSubmit={save} className="grid gap-4 p-5 sm:grid-cols-2">
        <Field label="Customer" className="sm:col-span-2"><select className="input" value={f.client_id} onChange={(e) => pick(e.target.value)}><option value="">{clients ? "Someone new" : "Loading customers…"}</option>{sorted.map((c) => <option key={c.id} value={c.id}>{c.company ? `${c.company} · ${c.name}` : c.name}</option>)}</select></Field>
        <Field label="Name"><input className="input" value={f.customer_name} onChange={(e) => set("customer_name", e.target.value)} /></Field>
        <Field label="Company"><input className="input" value={f.business_name} onChange={(e) => set("business_name", e.target.value)} /></Field>
        <Field label="Phone"><input className="input" type="tel" value={f.customer_phone} onChange={(e) => set("customer_phone", e.target.value)} /></Field>
        <Field label="Email"><input className="input" type="email" value={f.customer_email} onChange={(e) => set("customer_email", e.target.value)} /></Field>
        <Field label="Product" className="sm:col-span-2"><select className="input" value={f.product_id} onChange={(e) => setF({ ...f, product_id: e.target.value, size: "", material: "" })}><option value="">Choose a product</option>{(products || []).map((p) => <option key={p.id} value={p.id}>{p.name}{p.active ? "" : " (hidden)"}</option>)}</select></Field>
        <Field label="Size"><input className="input" list="no-sizes" value={f.size} onChange={(e) => set("size", e.target.value)} placeholder={product?.sizes.length ? "Pick or type" : "Type the size"} /><datalist id="no-sizes">{product?.sizes.map((s) => <option key={s.label} value={s.label} />)}</datalist></Field>
        <Field label="Material"><input className="input" list="no-mats" value={f.material} onChange={(e) => set("material", e.target.value)} /><datalist id="no-mats">{product?.materials.map((s) => <option key={s.label} value={s.label} />)}</datalist></Field>
        <Field label="Quantity"><input className="input" inputMode="numeric" value={f.quantity} onChange={(e) => set("quantity", e.target.value.replace(/\D/g, ""))} /></Field>
        <Field label={`Price for one (${cur})`} hint={quotation ? "Leave blank to price it later" : undefined}><input className="input" inputMode="decimal" value={f.unit_price} onChange={(e) => set("unit_price", e.target.value.replace(/[^\d.]/g, ""))} /></Field>
        <Field label="Est. delivery"><input className="input" type="date" value={f.due_date} onChange={(e) => set("due_date", e.target.value)} /></Field>
        <Field label="Delivery"><select className="input" value={f.delivery_method} onChange={(e) => set("delivery_method", e.target.value)}><option value="delivery">Deliver to customer</option><option value="pickup">Customer picks up</option></select></Field>
        {f.delivery_method === "delivery" && <Field label="Deliver to" className="sm:col-span-2"><input className="input" value={f.delivery_location} onChange={(e) => set("delivery_location", e.target.value)} /></Field>}
        <Field label="Notes" className="sm:col-span-2"><textarea className="input" value={f.notes} onChange={(e) => set("notes", e.target.value)} /></Field>
        <div className="flex items-center justify-between rounded-lg bg-mist px-4 py-3 font-bold sm:col-span-2"><span>Total</span><span className="tabular">{total ? money(total, cur) : "To be quoted"}</span></div>
        <button className="btn btn-primary btn-lg sm:col-span-2" disabled={busy}>{busy && <Spinner />} {quotation ? "Create quotation" : "Create order"}</button>
      </form>
    </Sheet>
  );
}
