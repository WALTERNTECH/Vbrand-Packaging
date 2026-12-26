"use client";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, Search } from "lucide-react";
import { toCSV, useAdmin } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { KIND_LABEL, money, num, PAYMENT_LABEL, payTone, STATUS_LABEL, statusTone, timeAgo } from "@/lib/format";
import type { Order, OrderStatus, PaymentStatus } from "@/lib/types";
import { Badge } from "@/components/ui";
import { inFactory, PageHead, Stats, Thumb, toPrice } from "@/components/admin/ui";
import OrderDrawer from "@/components/admin/OrderDrawer";
import { Cart, Doc, Lorry, Plant, Purse } from "@/components/admin/icons";

function Orders() {
  const orders = useAdmin((s) => s.orders);
  const products = useAdmin((s) => s.products);
  const pic = (id: string | null) => products?.find((p) => p.id === id)?.image_url;
  const settings = useApp((s) => s.settings);
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"all" | OrderStatus | "active">("active");
  const [pay, setPay] = useState<"all" | PaymentStatus>("all");
  const [kind, setKind] = useState<"all" | "print" | "download" | "design_service">("all");
  const open = params.get("o");
  const setOpen = (id: string | null) => router.replace(id ? `/admin/orders?o=${id}` : "/admin/orders", { scroll: false });

  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (orders || []).filter((o) =>
      (status === "all" || (status === "active" ? !["delivered", "completed", "cancelled"].includes(o.status) : o.status === status)) &&
      (pay === "all" || o.payment_status === pay) &&
      (kind === "all" || o.kind === kind) &&
      (!t || [o.order_no, o.customer_name, o.business_name, o.customer_phone, o.customer_email, o.product_name, o.mpesa_receipt].some((v) => v?.toLowerCase().includes(t)))
    );
  }, [orders, q, status, pay, kind]);

  const n = (f: (o: Order) => boolean) => (orders || []).filter(f).length, v = (x: number) => (orders ? num(x) : "…");

  function exportCSV() {
    const blob = new Blob([toCSV(list)], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `vbrand-orders-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  }

  return (
    <div className="space-y-5">
      <PageHead icon={Cart} title="Orders" sub="Every order from the website, from request to delivery.">
        <button className="btn btn-out" onClick={exportCSV} disabled={!list.length}><Download className="h-4 w-4" /> Export</button>
      </PageHead>
      <Stats items={[
        { icon: Cart, label: "Open Orders", value: v(n((o) => !["delivered", "completed", "cancelled"].includes(o.status))) },
        { icon: Doc, label: "To Price", value: v(n(toPrice)), href: "/admin/quotations", alert: n(toPrice) > 0 },
        { icon: Plant, label: "In Manufacturing", value: v(n(inFactory)), href: "/admin/board" },
        { icon: Lorry, label: "Ready & On the Way", value: v(n((o) => ["ready", "dispatched"].includes(o.status))), href: "/admin/deliveries" },
        { icon: Purse, label: "Awaiting Payment", value: v(n((o) => o.status !== "cancelled" && ["unpaid", "failed"].includes(o.payment_status) && Number(o.amount_due_now) > 0)) },
      ]} />

      <div className="flex flex-wrap gap-2.5">
        <label className="relative min-w-[220px] flex-1"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" /><input className="input !pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by Order, Customer, Phone or M-Pesa Code…" /></label>
        <select className="input !w-auto" value={status} onChange={(e) => setStatus(e.target.value as any)} aria-label="Stage">
          <option value="active">Open orders</option><option value="all">All stages</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="input !w-auto" value={pay} onChange={(e) => setPay(e.target.value as any)} aria-label="Payment">
          <option value="all">Any payment</option>
          {Object.entries(PAYMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="input !w-auto" value={kind} onChange={(e) => setKind(e.target.value as any)} aria-label="Type">
          <option value="all">All types</option>
          {Object.entries(KIND_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>

      <div className="overflow-hidden rounded-xl bg-white ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)]">
        {orders === null ? <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skel h-14 rounded-xl" />)}</div> : list.length === 0 ? (
          <p className="p-12 text-center text-ink-3">{orders.length ? "No orders match these filters." : "No orders yet. They appear here the moment a customer sends one."}</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="hidden bg-[#012056] text-left text-[13px] text-white md:table-header-group">
              <tr><th className="px-4 py-3 font-semibold">Order</th><th className="px-4 py-3 font-semibold">Customer</th><th className="px-4 py-3 font-semibold">Product</th><th className="px-4 py-3 text-right font-semibold">Total</th><th className="px-4 py-3 font-semibold">Payment</th><th className="px-4 py-3 font-semibold">Stage</th><th className="px-4 py-3 font-semibold">Placed</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((o) => (
                <tr key={o.id} onClick={() => setOpen(o.id)} className="cursor-pointer hover:bg-mist/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Thumb src={o.preview_url || pic(o.product_id)} />
                      <span><span className="block font-bold tabular">{o.order_no}</span><span className="block text-xs text-ink-3 md:hidden">{o.customer_name} · {money(o.total, settings.currency)}</span></span>
                    </div>
                    <div className="mt-2 flex gap-1.5 md:hidden"><Badge tone={statusTone(o.status)}>{STATUS_LABEL[o.status]}</Badge><Badge tone={payTone(o.payment_status)}>{PAYMENT_LABEL[o.payment_status]}</Badge></div>
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell"><div className="font-semibold">{o.customer_name}</div><div className="text-xs text-ink-3">{o.business_name || o.customer_phone}</div></td>
                  <td className="hidden px-4 py-3 md:table-cell"><div>{o.product_name || KIND_LABEL[o.kind]}</div>{o.quantity > 0 && <div className="text-xs text-ink-3 tabular">{num(o.quantity)} pcs</div>}</td>
                  <td className="hidden px-4 py-3 text-right font-bold tabular md:table-cell">{toPrice(o) ? <Badge tone="warn">To price</Badge> : money(o.total, settings.currency)}</td>
                  <td className="hidden px-4 py-3 md:table-cell"><Badge tone={payTone(o.payment_status)}>{PAYMENT_LABEL[o.payment_status]}</Badge></td>
                  <td className="hidden px-4 py-3 md:table-cell"><Badge tone={statusTone(o.status)} dot>{STATUS_LABEL[o.status]}</Badge></td>
                  <td className="hidden px-4 py-3 text-ink-3 md:table-cell">{timeAgo(o.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <OrderDrawer orderId={open} onClose={() => setOpen(null)} />
    </div>
  );
}

export default function OrdersAdmin() { return <Suspense><Orders /></Suspense>; }
