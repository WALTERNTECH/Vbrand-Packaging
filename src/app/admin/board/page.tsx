"use client";
import { useState } from "react";
import toast from "react-hot-toast";
import { ChevronLeft, ChevronRight, Layers, PackageCheck, Printer, ReceiptText } from "lucide-react";
import { notify, supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { num, PAYMENT_LABEL, payTone, PRINT_FLOW, STATUS_LABEL, timeAgo } from "@/lib/format";
import type { Order, OrderStatus } from "@/lib/types";
import { Badge } from "@/components/ui";
import { PageHead, Stats, Thumb } from "@/components/admin/ui";
import OrderDrawer from "@/components/admin/OrderDrawer";
import { Plant } from "@/components/admin/icons";

export default function Board() {
  const orders = useAdmin((s) => s.orders);
  const products = useAdmin((s) => s.products);
  const pic = (id: string | null) => products?.find((p) => p.id === id)?.image_url;
  const upsert = useAdmin((s) => s.upsertOrder);
  const [open, setOpen] = useState<string | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  const cols = PRINT_FLOW.filter((s) => s !== "delivered");
  const print = (orders || []).filter((o) => o.kind === "print" && o.status !== "cancelled" && o.status !== "delivered");

  const at = (...s: OrderStatus[]) => print.filter((o) => s.includes(o.status)).length;

  async function move(o: Order, dir: 1 | -1) {
    const to = PRINT_FLOW[PRINT_FLOW.indexOf(o.status) + dir] as OrderStatus | undefined;
    if (!to) return;
    setMoving(o.id);
    const { data, error } = await supabase.from("vb_orders").update({ status: to }).eq("id", o.id).select("*").single();
    setMoving(null);
    if (error) return toast.error(error.message);
    upsert(data as Order);
    notify("status_update", { order_id: o.id });
    toast.success(`${o.order_no} → ${STATUS_LABEL[to]}`);
  }

  return (
    <div>
      <PageHead icon={Plant} title="Manufacturing" sub="Move orders along as they go through the factory. Customers get an email at each move." />
      <Stats items={[
        { icon: ReceiptText, label: "New & Artwork", value: orders ? num(at("received", "artwork_review", "approved")) : "…" },
        { icon: Layers, label: "Plate Making", value: orders ? num(at("plate_making")) : "…" },
        { icon: Printer, label: "Printing", value: orders ? num(at("printing")) : "…" },
        { icon: Plant, label: "Cutting & Packing", value: orders ? num(at("converting", "packing")) : "…" },
        { icon: PackageCheck, label: "Ready & Dispatched", value: orders ? num(at("ready", "dispatched")) : "…", href: "/admin/deliveries" },
      ]} />
      <div className="mt-4 flex gap-3 overflow-x-auto pb-4">
        {cols.map((s) => {
          const items = print.filter((o) => o.status === s);
          return (
            <section key={s} className="w-[264px] shrink-0 overflow-hidden rounded-xl bg-white p-3 pt-0 ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)]">
              <div className="-mx-3 flex items-center justify-between bg-[#012056] px-4 py-3 text-white"><h2 className="text-[14px] font-semibold">{STATUS_LABEL[s]}</h2><span className="rounded-full bg-[#fec300] px-2 py-0.5 text-xs font-bold text-ink tabular">{items.length}</span></div>
              <div className="mt-3 space-y-2">
                {items.length === 0 && <div className="rounded-2xl border border-dashed border-line px-3 py-6 text-center text-xs text-ink-3">Nothing here</div>}
                {items.map((o) => (
                  <article key={o.id} className={`rounded-2xl bg-mist/70 p-3 transition ${moving === o.id ? "opacity-50" : ""}`}>
                    <button className="flex w-full gap-3 text-left" onClick={() => setOpen(o.id)}>
                      <Thumb src={o.preview_url || pic(o.product_id)} />
                      <span className="min-w-0"><span className="block text-sm font-bold tabular">{o.order_no}</span><span className="block truncate text-xs text-ink-2">{o.business_name || o.customer_name}</span><span className="block text-xs text-ink-3">{num(o.quantity)} pcs · {timeAgo(o.created_at)}</span></span>
                    </button>
                    <div className="mt-2.5 flex items-center justify-between">
                      <Badge tone={payTone(o.payment_status)}>{PAYMENT_LABEL[o.payment_status]}</Badge>
                      <span className="flex gap-1">
                        <button className="grid h-8 w-8 place-items-center rounded-lg bg-white disabled:opacity-30" disabled={s === "received" || !!moving} onClick={() => move(o, -1)} aria-label="Move back"><ChevronLeft className="h-4 w-4" /></button>
                        <button className="grid h-8 w-8 place-items-center rounded-lg bg-blue text-white disabled:opacity-30" disabled={!!moving} onClick={() => move(o, 1)} aria-label="Move forward"><ChevronRight className="h-4 w-4" /></button>
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <OrderDrawer orderId={open} onClose={() => setOpen(null)} />
    </div>
  );
}
