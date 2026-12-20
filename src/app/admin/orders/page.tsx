"use client";
import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, Search } from "lucide-react";
import { toCSV, useAdmin } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { KIND_LABEL, money, num, PAYMENT_LABEL, payTone, STATUS_LABEL, statusTone, timeAgo } from "@/lib/format";
import type { OrderStatus, PaymentStatus } from "@/lib/types";
import { Badge } from "@/components/ui";
import OrderDrawer from "@/components/admin/OrderDrawer";

function Orders() {
  const orders = useAdmin((s) => s.orders);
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

  function exportCSV() {
    const blob = new Blob([toCSV(list)], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `vbrand-orders-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="display-md text-[30px] lg:text-[38px]">Orders</h1><p className="text-ink-3">{num(list.length)} shown</p></div>
        <button className="btn btn-line btn-sm" onClick={exportCSV}><Download className="h-4 w-4" /> Export CSV</button>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <label className="relative min-w-[220px] flex-1"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" /><input className="input !pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search order, customer, phone, M-Pesa code" /></label>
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

      <div className="overflow-hidden rounded-[18px] bg-white border border-ink shadow-[3px_3px_0_#191919]">
        {orders === null ? <div className="space-y-2 p-4">{[0, 1, 2, 3].map((i) => <div key={i} className="skel h-14 rounded-xl" />)}</div> : list.length === 0 ? (
          <p className="p-10 text-center text-ink-3">No orders match these filters.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="hidden border-b border-line text-left text-xs text-ink-3 md:table-header-group">
              <tr><th className="px-4 py-3 font-semibold">Order</th><th className="px-4 py-3 font-semibold">Customer</th><th className="px-4 py-3 font-semibold">Product</th><th className="px-4 py-3 text-right font-semibold">Total</th><th className="px-4 py-3 font-semibold">Payment</th><th className="px-4 py-3 font-semibold">Stage</th><th className="px-4 py-3 font-semibold">Placed</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {list.map((o) => (
                <tr key={o.id} onClick={() => setOpen(o.id)} className="cursor-pointer hover:bg-mist/60">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="checker grid h-11 w-9 shrink-0 place-items-center overflow-hidden rounded-md">{o.preview_url && <img src={o.preview_url} alt="" className="max-h-full max-w-full" />}</span>
                      <span><span className="block font-bold tabular">{o.order_no}</span><span className="block text-xs text-ink-3 md:hidden">{o.customer_name} · {money(o.total, settings.currency)}</span></span>
                    </div>
                    <div className="mt-2 flex gap-1.5 md:hidden"><Badge tone={statusTone(o.status)}>{STATUS_LABEL[o.status]}</Badge><Badge tone={payTone(o.payment_status)}>{PAYMENT_LABEL[o.payment_status]}</Badge></div>
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell"><div className="font-semibold">{o.customer_name}</div><div className="text-xs text-ink-3">{o.business_name || o.customer_phone}</div></td>
                  <td className="hidden px-4 py-3 md:table-cell"><div>{o.product_name || KIND_LABEL[o.kind]}</div>{o.quantity > 0 && <div className="text-xs text-ink-3 tabular">{num(o.quantity)} pcs</div>}</td>
                  <td className="hidden px-4 py-3 text-right font-bold tabular md:table-cell">{money(o.total, settings.currency)}</td>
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
