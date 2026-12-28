"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { FileText, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAdmin, useSeesPoints } from "@/lib/adminStore";
import { num } from "@/lib/format";
import { orderSheet, PLANTS, type SheetKind } from "@/lib/ops";
import { REGIONS } from "@/lib/routes";
import type { Order } from "@/lib/types";
import { Field } from "@/components/ui";
import InvoiceSetup from "@/components/admin/InvoiceSetup";
import { Numbering, SCARD, Toggle, type Part } from "@/components/admin/SettingsHome";

/* The smaller Settings pages. Lists that already have a home elsewhere are shown here with a link to it. */
const T = ({ children }: { children: ReactNode }) => <h2 className="text-[18px] font-bold 2xl:text-[20px]">{children}</h2>;
const Go = ({ href, children }: { href: string; children: ReactNode }) => <Link href={href} className="btn btn-out btn-sm shrink-0">{children}</Link>;
const LIST = "mt-3 divide-y divide-line rounded-lg ring-1 ring-line [&>li]:flex [&>li]:items-center [&>li]:justify-between [&>li]:gap-3 [&>li]:px-3.5 [&>li]:py-2.5 text-[15px]";

const NOTES: ["quotation" | "invoice" | "delivery", string, string][] = [["quotation", "Terms on quotations", "50% deposit before production. Prices valid until the date above."], ["invoice", "How to pay, on invoices", "M-Pesa paybill and bank details"], ["delivery", "Note on delivery notes", "Check the goods before signing."]];
export function Templates({ s, put }: Part) {
  const [n, setN] = useState(s.doc_notes || {});
  const sample = async (k: SheetKind) => {
    const day = (d: number) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10), v = Math.round(6000 * Number(s.vat_rate ?? 16)) / 100;
    const o = { order_no: "ORD-SAMPLE", qt_no: "QT-SAMPLE", dn_no: "DN-SAMPLE", inv_no: "INV-SAMPLE", kind: "print", status: "received", created_at: new Date().toISOString(), due_date: day(10), delivery_date: day(10), valid_until: day(7), customer_name: "Sample Customer", business_name: "Sample Company", customer_phone: "0700 000 000", customer_email: "", delivery_method: "delivery", delivery_location: "Nairobi", quantity: 1000, unit_price: 6, subtotal: 6000, design_fee: 0, vat: v, total: 6000 + v, amount_paid: 0, items: [{ product_id: null, name: "Sample product", size: "10 x 12 in", material: null, quantity: 1000, unit_price: 6, total: 6000 }] } as unknown as Order;
    try { (await orderSheet(o, null, s.currency, k)).save(`Sample ${k}.pdf`); } catch { toast.error("The PDF couldn't be made. Try again."); }
  };
  return (
    <div className="grid items-start gap-2.5 xl:grid-cols-2">
      <section className={SCARD}>
        <T>Words on your documents</T><p className="mt-1 text-[14.5px] text-ink-2">The company name, phone, email and address come from Company Profile.</p>
        <div className="mt-3 space-y-3">{NOTES.map(([k, l, p]) => <Field key={k} label={l}><textarea className="input !min-h-[84px]" maxLength={600} value={n[k] || ""} placeholder={p} onChange={(e) => setN({ ...n, [k]: e.target.value })} /></Field>)}</div>
        <button className="btn btn-primary mt-3" onClick={() => put({ doc_notes: n }, "Saved")}>Save</button>
        <div className="mt-4 border-t border-line pt-3"><b className="text-[15px]">See a sample</b><p className="text-[14px] text-ink-3">Uses what you last saved.</p><div className="mt-2 flex flex-wrap gap-2">{(["quotation", "invoice", "delivery"] as const).map((k) => <button key={k} className="btn btn-out btn-sm" onClick={() => sample(k)}><FileText className="h-4 w-4" /> {{ quotation: "Quotation", invoice: "Invoice", delivery: "Delivery note" }[k]}</button>)}</div></div>
      </section>
      <div className="space-y-2.5"><section className={SCARD}><T>Tax and bank details on invoices</T><div className="mt-3"><InvoiceSetup /></div></section><Numbering /></div>
    </div>
  );
}

const STATE: Record<string, string> = { running: "Running", idle: "Idle", maintenance: "Maintenance", off: "Off" };
export function Production({ s, put }: Part) {
  const sees = useSeesPoints();
  const [m, setM] = useState<{ id: string; name: string; state: string; utilization: number }[] | null>(null);
  useEffect(() => { supabase.from("vb_machines").select("id, name, state, utilization").order("sort").order("name").then(({ data }) => setM(data || [])); }, []);
  return (
    <div className="grid items-start gap-2.5 xl:grid-cols-2">
      <section className={SCARD}><div className="flex items-center justify-between gap-3"><T>Machines and lines</T><Go href="/admin/board">Change in Manufacturing</Go></div>
        <ul className={LIST}>{m?.map((x) => <li key={x.id}><span className="font-medium">{x.name}</span><span className="text-ink-2">{STATE[x.state] || x.state} · {x.utilization}%</span></li>)}{m && !m.length && <li>No machines yet</li>}{!m && <li>Loading…</li>}</ul></section>
      <section className={SCARD}><T>Where jobs run</T>
        {sees && <><Field label="Factory for new jobs" className="mt-3"><select className="input" value={s.default_location || ""} onChange={(e) => put({ default_location: e.target.value })}>{[...new Set(["Nairobi – Main Factory", ...PLANTS, ...(s.default_location ? [s.default_location] : [])])].map((p) => <option key={p}>{p}</option>)}</select></Field>
        <p className="mt-2 text-[14px] text-ink-3">A product with its own production point still goes there.</p></>}
        <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3 text-[15px] font-medium">Take materials out of stock when production starts<Toggle on={s.auto_deduct !== false} label="Take materials out of stock when production starts" onChange={(v) => put({ auto_deduct: v })} /></div></section>
    </div>
  );
}

type Mat = { product_id: string; stock_id: string; per_1000: number };
export function Stock({ s, put }: Part) {
  const products = useAdmin((x) => x.products);
  const [stock, setStock] = useState<{ id: string; name: string; sku: string | null; unit: string; reorder_at: number }[] | null>(null), [mats, setMats] = useState<Mat[]>([]), [f, setF] = useState({ product_id: "", stock_id: "", per: "" });
  const load = () => Promise.all([supabase.from("vb_stock").select("id, name, sku, unit, reorder_at").order("name"), supabase.from("vb_materials").select("*")]).then(([a, b]) => { setStock(a.data || []); setMats((b.data as Mat[]) || []); });
  useEffect(() => { load(); }, []);
  const item = (id: string) => stock?.find((x) => x.id === id), unset = (stock || []).filter((x) => !Number(x.reorder_at)).length;
  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!f.product_id || !f.stock_id || !(Number(f.per) > 0)) return toast.error("Choose the product, the material and how much it uses");
    const { error } = await supabase.from("vb_materials").upsert({ product_id: f.product_id, stock_id: f.stock_id, per_1000: Number(f.per) });
    if (error) return toast.error(error.message);
    toast.success("Saved"); setF({ product_id: f.product_id, stock_id: "", per: "" }); load();
  }
  const drop = async (m: Mat) => { const { error } = await supabase.from("vb_materials").delete().eq("product_id", m.product_id).eq("stock_id", m.stock_id); if (error) toast.error(error.message); else load(); };
  return (
    <div className="grid items-start gap-2.5 xl:grid-cols-[1.4fr_1fr]">
      <section className={SCARD}><T>What each product uses</T><p className="mt-1 text-[14.5px] text-ink-2">When an order goes into production, these amounts come out of stock.</p>
        <ul className={LIST}>{mats.map((m) => <li key={m.product_id + m.stock_id}><span className="min-w-0"><b className="block">{products?.find((p) => p.id === m.product_id)?.name || "Product"}</b><span className="text-ink-2">{num(Number(m.per_1000))} {item(m.stock_id)?.unit} of {item(m.stock_id)?.name} for every 1,000 pcs</span></span><button className="grid h-10 w-10 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-bad/10 hover:text-bad" onClick={() => drop(m)} aria-label={`Remove ${item(m.stock_id)?.name}`}><Trash2 className="h-4 w-4" /></button></li>)}{!mats.length && <li className="text-ink-3">Nothing set yet</li>}</ul>
        {stock && !stock.length ? <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-mist p-3 text-[14.5px]">Add your stock items first.<Go href="/admin/inventory">Open Inventory</Go></div> :
          <form onSubmit={add} className="mt-3 grid gap-2.5 sm:grid-cols-2"><Field label="Product"><select className="input" value={f.product_id} onChange={(e) => setF({ ...f, product_id: e.target.value })}><option value="">Choose</option>{(products || []).filter((p) => p.active).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field><Field label="Material from stock"><select className="input" value={f.stock_id} onChange={(e) => setF({ ...f, stock_id: e.target.value })}><option value="">Choose</option>{(stock || []).map((x) => <option key={x.id} value={x.id}>{x.sku ? `${x.sku} · ` : ""}{x.name}</option>)}</select></Field><Field label={`How much for 1,000 pcs${item(f.stock_id) ? ` (${item(f.stock_id)!.unit})` : ""}`}><input className="input" inputMode="decimal" value={f.per} onChange={(e) => setF({ ...f, per: e.target.value.replace(/[^\d.]/g, "") })} /></Field><button className="btn btn-primary self-end"><Plus className="h-4 w-4" /> Add</button></form>}
      </section>
      <section className={SCARD}><T>Stock rules</T>
        <ul className={LIST}><li><span className="font-medium">Low stock alerts</span><Toggle on={s.low_stock_alerts !== false} label="Low stock alerts" onChange={(v) => put({ low_stock_alerts: v })} /></li><li><span className="font-medium">Auto-deduct on production</span><Toggle on={s.auto_deduct !== false} label="Auto-deduct on production" onChange={(v) => put({ auto_deduct: v })} /></li><li><span><b className="font-medium">Reorder levels and units</b><span className="block text-[14px] text-ink-3">{!stock ? "Loading…" : !stock.length ? "No stock items yet" : unset ? `${unset} of ${stock.length} items have no reorder level` : `Set on all ${stock.length} items`}</span></span><Go href="/admin/inventory">Set per item</Go></li></ul></section>
    </div>
  );
}

export function Delivery() {
  const products = useAdmin((x) => x.products), [fleet, setFleet] = useState<{ id: string; kind: string; name: string; plate: string | null; phone: string | null; active: boolean }[] | null>(null);
  useEffect(() => { supabase.from("vb_fleet").select("id, kind, name, plate, phone, active").order("kind").order("name").then(({ data }) => setFleet(data || [])); }, []);
  return (
    <div className="grid items-start gap-2.5 xl:grid-cols-2">
      <section className={SCARD}><div className="flex items-center justify-between gap-3"><T>Drivers and vehicles</T><Go href="/admin/deliveries">Change in Deliveries</Go></div>
        <ul className={LIST}>{fleet?.map((x) => <li key={x.id}><span className="font-medium">{x.name}</span><span className="text-ink-2">{[{ driver: "Driver", van: "Van", truck: "Truck" }[x.kind], x.plate || x.phone, !x.active && "Not in use"].filter(Boolean).join(" · ")}</span></li>)}{fleet && !fleet.length && <li className="text-ink-3">None added yet</li>}{!fleet && <li>Loading…</li>}</ul>
        <div className="mt-5"><T>Delivery zones</T></div><p className="mt-1 text-[14.5px] text-ink-2">Each delivery is put in a zone from its address.</p><div className="mt-2.5 flex flex-wrap gap-1.5">{REGIONS.map((r) => <span key={String(r)} className="rounded-full bg-[#dfe9ff] px-3 py-1 text-[14px] font-medium">{String(r)}</span>)}</div></section>
      <section className={SCARD}><div className="flex items-center justify-between gap-3"><T>Lead times</T><Go href="/admin/products">Change in Products</Go></div>
        <ul className={LIST}>{(products || []).filter((p) => p.active).map((p) => <li key={p.id}><span className="font-medium">{p.name}</span><span className="text-ink-2">{p.lead_time || "Not set"}</span></li>)}</ul></section>
    </div>
  );
}
