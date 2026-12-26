"use client";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, Eye, MapPin, PackageCheck, Phone, Search, Store } from "lucide-react";
import { notify, supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { num, STATUS_LABEL, statusTone, timeAgo } from "@/lib/format";
import type { Order, OrderStatus } from "@/lib/types";
import { Badge, Spinner } from "@/components/ui";
import { Act, NavyTable, PageHead, Stats, TD, Thumb } from "@/components/admin/ui";
import OrderDrawer from "@/components/admin/OrderDrawer";
import { Lorry, Shop } from "@/components/admin/icons";

const TABS = [["open", "To deliver"], ["ready", "Ready"], ["dispatched", "On the way"], ["delivered", "Delivered"]] as const;

export default function Deliveries() {
  const orders = useAdmin((s) => s.orders), products = useAdmin((s) => s.products), upsert = useAdmin((s) => s.upsertOrder);
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("open");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const all = useMemo(() => (orders || []).filter((o) => o.kind === "print" && ["ready", "dispatched", "delivered"].includes(o.status)), [orders]);
  const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
  const t = q.trim().toLowerCase();
  const list = all.filter((o) => (tab === "open" ? o.status !== "delivered" : o.status === tab) && (!t || [o.order_no, o.customer_name, o.business_name, o.customer_phone, o.delivery_location, o.product_name].some((v) => v?.toLowerCase().includes(t))));

  async function move(o: Order, status: OrderStatus) {
    setBusy(o.id);
    const { data, error } = await supabase.from("vb_orders").update({ status }).eq("id", o.id).select("*").single();
    setBusy(null);
    if (error) return toast.error(error.message);
    upsert(data as Order); notify("status_update", { order_id: o.id });
    toast.success(`${o.order_no} → ${STATUS_LABEL[status]}`);
  }
  const v = (n: number) => (orders ? num(n) : "…");

  return (
    <div className="space-y-4">
      <PageHead icon={Lorry} title="Deliveries" sub="Finished orders on their way to customers. Customers get an email at each move." />
      <Stats items={[
        { icon: PackageCheck, label: "Ready to Go", value: v(all.filter((o) => o.status === "ready").length) },
        { icon: Lorry, label: "On the Way", value: v(all.filter((o) => o.status === "dispatched").length) },
        { icon: Shop, label: "Waiting for Pick-up", value: v(all.filter((o) => o.status === "ready" && o.delivery_method !== "delivery").length) },
        { icon: CheckCircle2, label: "Delivered This Month", value: v(all.filter((o) => o.status === "delivered" && new Date(o.updated_at) >= month).length) },
      ]} />
      <div className="flex flex-wrap gap-2">
        <label className="relative min-w-[220px] flex-1"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" /><input className="input !pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by Name, Company, Phone or Location…" /></label>
        <div className="no-scrollbar flex overflow-x-auto rounded-xl bg-white p-1 ring-1 ring-line">{TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`shrink-0 rounded-lg px-3.5 py-2 text-[14px] font-semibold transition ${tab === k ? "bg-[#012056] text-white" : "text-ink-2 hover:bg-mist"}`}>{l}</button>)}</div>
      </div>
      <NavyTable min={920} loading={!orders} head={["#", "Customer", "Deliver To", "Product", "Quantity", "Status", "Next Step", "Actions"]}
        empty={orders && !list.length ? (all.length ? "Nothing here." : "Nothing to deliver yet. Orders appear here once Manufacturing marks them Ready.") : undefined}>
        {list.map((o, i) => (
          <tr key={o.id} className="hover:bg-mist/50">
            <td className={`${TD} text-center font-bold`}>{i + 1}</td>
            <td className={`${TD} border-l`}><div className="text-[15px] font-bold">{o.customer_name}</div><div className="text-ink-3">{o.business_name}</div><div className="text-[12px] text-ink-3">{o.order_no} · {timeAgo(o.updated_at)}</div></td>
            <td className={`${TD} border-l`}><span className="flex items-center gap-1.5">{o.delivery_method === "delivery" ? <><MapPin className="h-4 w-4 shrink-0 text-[#1d4fc4]" />{o.delivery_location}</> : <><Store className="h-4 w-4 shrink-0 text-[#1d4fc4]" />Customer picks up</>}</span></td>
            <td className={`${TD} border-l`}><span className="flex items-center gap-2.5"><Thumb src={products?.find((p) => p.id === o.product_id)?.image_url} /><span><span className="block font-semibold">{o.product_name}</span><span className="text-ink-3">{o.size}</span></span></span></td>
            <td className={`${TD} border-l font-semibold tabular`}>{num(o.quantity)}</td>
            <td className={`${TD} border-l`}><Badge tone={statusTone(o.status)} dot>{STATUS_LABEL[o.status]}</Badge></td>
            <td className={`${TD} border-l`}>{o.status === "delivered" ? <span className="text-ink-3">Done</span> : <button className="btn btn-primary btn-sm whitespace-nowrap" disabled={!!busy} onClick={() => move(o, o.status === "ready" && o.delivery_method === "delivery" ? "dispatched" : "delivered")}>{busy === o.id ? <Spinner /> : o.status === "ready" && o.delivery_method === "delivery" ? "Send out" : o.delivery_method === "delivery" ? "Mark delivered" : "Picked up"}</button>}</td>
            <td className={`${TD} border-l`}><span className="flex gap-1.5"><Act icon={Eye} label={`Open ${o.order_no}`} onClick={() => setOpen(o.id)} />{o.customer_phone && <Act icon={Phone} label={`Call ${o.customer_name}`} href={`tel:${o.customer_phone}`} />}</span></td>
          </tr>
        ))}
      </NavyTable>
      <OrderDrawer orderId={open} onClose={() => setOpen(null)} />
    </div>
  );
}
