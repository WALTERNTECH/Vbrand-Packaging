"use client";
import { useState } from "react";
import toast from "react-hot-toast";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { notify, supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { num, PAYMENT_LABEL, payTone, PRINT_FLOW, STATUS_LABEL, timeAgo } from "@/lib/format";
import type { Order, OrderStatus } from "@/lib/types";
import { Badge } from "@/components/ui";
import OrderDrawer from "@/components/admin/OrderDrawer";

export default function Board() {
  const orders = useAdmin((s) => s.orders);
  const upsert = useAdmin((s) => s.upsertOrder);
  const [open, setOpen] = useState<string | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  const cols = PRINT_FLOW.filter((s) => s !== "delivered");
  const print = (orders || []).filter((o) => o.kind === "print" && o.status !== "cancelled" && o.status !== "delivered");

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
      <h1 className="display-md text-[30px] lg:text-[38px]">Production</h1>
      <p className="text-ink-3">Move orders along as they go through the factory. Customers get an email at each move.</p>
      <div className="no-scrollbar -mx-4 mt-6 flex gap-3 overflow-x-auto px-4 pb-4 lg:-mx-8 lg:px-8">
        {cols.map((s) => {
          const items = print.filter((o) => o.status === s);
          return (
            <section key={s} className="w-[280px] shrink-0 rounded-[18px] bg-white p-3 border border-ink shadow-[3px_3px_0_#191919]">
              <div className="flex items-center justify-between px-1.5 py-1"><h2 className="text-sm font-bold">{STATUS_LABEL[s]}</h2><span className="rounded-full bg-mist px-2 py-0.5 text-xs font-bold tabular">{items.length}</span></div>
              <div className="mt-2 space-y-2">
                {items.length === 0 && <div className="rounded-2xl border border-dashed border-line px-3 py-6 text-center text-xs text-ink-3">Nothing here</div>}
                {items.map((o) => (
                  <article key={o.id} className={`rounded-2xl bg-mist/70 p-3 transition ${moving === o.id ? "opacity-50" : ""}`}>
                    <button className="flex w-full gap-3 text-left" onClick={() => setOpen(o.id)}>
                      <span className="checker grid h-14 w-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-white">{o.preview_url && <img src={o.preview_url} alt="" className="max-h-full max-w-full" />}</span>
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
