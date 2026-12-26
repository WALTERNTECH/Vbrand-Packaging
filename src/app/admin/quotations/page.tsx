"use client";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { BadgeCheck, Clock3, Eye, MessageCircle, Search, Send } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { money, num, timeAgo, waLink } from "@/lib/format";
import type { Order } from "@/lib/types";
import { Badge, Spinner } from "@/components/ui";
import { Act, NavyTable, PageHead, Stats, TD, Thumb, toPrice } from "@/components/admin/ui";
import OrderDrawer from "@/components/admin/OrderDrawer";
import { Doc, Purse } from "@/components/admin/icons";

const state = (o: Order) => (toPrice(o) ? "new" : Number(o.amount_paid) > 0 ? "won" : "sent");
const TABS = [["all", "All"], ["new", "To price"], ["sent", "Price given"], ["won", "Accepted"]] as const;

export default function Quotations() {
  const orders = useAdmin((s) => s.orders), products = useAdmin((s) => s.products), upsert = useAdmin((s) => s.upsertOrder);
  const settings = useApp((s) => s.settings), cur = settings.currency;
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("all");
  const [q, setQ] = useState("");
  const [price, setPrice] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const all = useMemo(() => (orders || []).filter((o) => o.kind === "print" && o.status !== "cancelled"), [orders]);
  const n = (s: string) => all.filter((o) => state(o) === s).length;
  const t = q.trim().toLowerCase();
  const list = all.filter((o) => (tab === "all" || state(o) === tab) && (!t || [o.order_no, o.customer_name, o.business_name, o.customer_phone, o.product_name].some((v) => v?.toLowerCase().includes(t))));
  const pic = (o: Order) => products?.find((p) => p.id === o.product_id)?.image_url;

  async function save(o: Order) {
    const unit = Number(price[o.id]);
    if (!(unit > 0)) return toast.error("Enter the price for one");
    const subtotal = Math.round(unit * o.quantity * 100) / 100, total = subtotal + Number(o.design_fee || 0);
    const due = settings.print_payment_mode === "full" ? total : settings.print_payment_mode === "deposit" ? Math.ceil((total * settings.deposit_percent) / 100) : 0;
    setBusy(o.id);
    const { data, error } = await supabase.from("vb_orders").update({ unit_price: unit, subtotal, total, amount_due_now: due, ...(o.payment_status === "not_required" && due > 0 ? { payment_status: "unpaid" } : {}) }).eq("id", o.id).select("*").single();
    setBusy(null);
    if (error) return toast.error(error.message);
    upsert(data as Order); setPrice(({ [o.id]: _, ...r }) => r);
    toast.success(`${o.order_no} priced at ${money(total, cur)}`);
  }
  const wa = (o: Order) => waLink(o.customer_phone, `Hello ${o.customer_name?.split(" ")[0] || ""}, your VBrand quotation ${o.order_no}: ${o.product_name}${o.size ? `, ${o.size}` : ""}, ${num(o.quantity)} at ${money(o.unit_price, cur)} each. Total ${money(o.total, cur)}. You can pay from your order page: ${location.origin}/orders`);

  return (
    <div className="space-y-4">
      <PageHead icon={Doc} title="Quotations" sub="Quote requests from the website. Set the price and send it to the customer." />
      <Stats items={[
        { icon: Clock3, label: "To Price", value: orders ? num(n("new")) : "…", alert: n("new") > 0 },
        { icon: Send, label: "Price Given", value: orders ? num(n("sent")) : "…" },
        { icon: BadgeCheck, label: "Accepted", value: orders ? num(n("won")) : "…" },
        { icon: Purse, label: "Value Waiting", value: orders ? money(all.filter((o) => state(o) === "sent").reduce((a, o) => a + Number(o.total), 0), cur) : "…" },
      ]} />
      <div className="flex flex-wrap gap-2">
        <label className="relative min-w-[220px] flex-1"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" /><input className="input !pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by Name, Company, Phone or Product…" /></label>
        <div className="no-scrollbar flex overflow-x-auto rounded-xl bg-white p-1 ring-1 ring-line">{TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`shrink-0 rounded-lg px-3.5 py-2 text-[14px] font-semibold transition ${tab === k ? "bg-[#012056] text-white" : "text-ink-2 hover:bg-mist"}`}>{l}</button>)}</div>
      </div>
      <NavyTable min={980} loading={!orders} head={["#", "Customer", "Product", "Quantity", `Price for One (${cur})`, `Total (${cur})`, "Status", "Actions"]}
        empty={orders && !list.length ? (all.length ? "No quotations match." : "No quote requests yet. They appear here the moment a customer asks for a price.") : undefined}>
        {list.map((o, i) => (
          <tr key={o.id} className="hover:bg-mist/50">
            <td className={`${TD} text-center font-bold`}>{i + 1}</td>
            <td className={`${TD} border-l`}><div className="text-[15px] font-bold">{o.customer_name}</div><div className="text-ink-3">{[o.business_name, o.customer_phone].filter(Boolean).join(" · ")}</div><div className="text-[12px] text-ink-3">{o.order_no} · {timeAgo(o.created_at)}</div></td>
            <td className={`${TD} border-l`}><span className="flex items-center gap-2.5"><Thumb src={pic(o)} /><span><span className="block font-semibold">{o.product_name}</span><span className="text-ink-3">{[o.size, o.material].filter(Boolean).join(" · ")}</span></span></span></td>
            <td className={`${TD} border-l font-semibold tabular`}>{num(o.quantity)}</td>
            <td className={`${TD} border-l tabular`}>{toPrice(o) ? <span className="flex gap-1.5"><input className="input !min-h-[38px] !w-24" inputMode="decimal" placeholder="0.00" aria-label={`Price for ${o.order_no}`} value={price[o.id] || ""} onChange={(e) => setPrice({ ...price, [o.id]: e.target.value.replace(/[^\d.]/g, "") })} onKeyDown={(e) => e.key === "Enter" && save(o)} /><button className="btn btn-primary btn-sm" disabled={busy === o.id || !price[o.id]} onClick={() => save(o)}>{busy === o.id ? <Spinner /> : "Save"}</button></span> : Number(o.unit_price).toLocaleString("en-KE", { minimumFractionDigits: 2 })}</td>
            <td className={`${TD} border-l font-bold tabular`}>{toPrice(o) ? (Number(price[o.id]) > 0 ? num(Math.round(Number(price[o.id]) * o.quantity * 100) / 100 + Number(o.design_fee || 0)) : "—") : num(o.total)}</td>
            <td className={`${TD} border-l`}>{state(o) === "new" ? <Badge tone="warn" dot>To price</Badge> : state(o) === "sent" ? <Badge tone="blue" dot>Price given</Badge> : <Badge tone="ok" dot>Accepted</Badge>}</td>
            <td className={`${TD} border-l`}><span className="flex gap-1.5"><Act icon={Eye} label={`Open ${o.order_no}`} onClick={() => setOpen(o.id)} />{!toPrice(o) && wa(o) && <Act icon={MessageCircle} tone="ok" label="Send the price on WhatsApp" href={wa(o)!} />}</span></td>
          </tr>
        ))}
      </NavyTable>
      <OrderDrawer orderId={open} onClose={() => setOpen(null)} />
    </div>
  );
}
