"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Package } from "lucide-react";
import type { Order } from "@/lib/types";
import { supabase } from "@/lib/supabase";
import { useApp } from "@/lib/store";
import { KIND_LABEL, money, PAYMENT_LABEL, payTone, STATUS_LABEL, statusTone, timeAgo } from "@/lib/format";
import { Badge, Empty } from "@/components/ui";

export default function OrdersPage() {
  const session = useApp((s) => s.session);
  const booted = useApp((s) => s.booted);
  const openAuth = useApp((s) => s.openAuth);
  const settings = useApp((s) => s.settings);
  const [orders, setOrders] = useState<Order[] | null>(null);

  useEffect(() => {
    if (!session) { setOrders(null); return; }
    supabase.from("vb_orders").select("*").eq("user_id", session.user.id).order("created_at", { ascending: false }).then(({ data }) => setOrders((data as Order[]) || []));
    const ch = supabase.channel("my-orders").on("postgres_changes", { event: "*", schema: "public", table: "vb_orders", filter: `user_id=eq.${session.user.id}` }, (p) => {
      setOrders((list) => {
        if (!list) return list;
        const n = p.new as Order;
        const i = list.findIndex((x) => x.id === n.id);
        if (i === -1) return [n, ...list];
        const c = [...list]; c[i] = n; return c;
      });
    }).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [session]);

  return (
    <div className="mx-auto max-w-[920px] px-4 py-8 lg:px-8 lg:py-12">
      <h1 className="display text-[32px] lg:text-[46px]">Your orders</h1>
      {!booted ? null : !session ? (
        <div className="mt-8"><Empty icon={<Package className="h-6 w-6" />} title="Sign in to see your orders" body="Track production, pay balances and download your designs." action={<button className="btn btn-primary" onClick={() => openAuth("signin")}>Sign in</button>} /></div>
      ) : orders === null ? (
        <div className="mt-8 space-y-3">{[0, 1, 2].map((i) => <div key={i} className="skel h-24 rounded-2xl" />)}</div>
      ) : orders.length === 0 ? (
        <div className="mt-8"><Empty icon={<Package className="h-6 w-6" />} title="No orders yet" body="Order your packaging online and it will show up here." action={<Link href="/shop" className="btn btn-primary">Browse products</Link>} /></div>
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/orders/${o.id}`} className="flex items-center gap-4 py-4 hover:bg-mist/50">
                <div className="checker grid h-16 w-14 shrink-0 place-items-center overflow-hidden rounded-xl">{o.preview_url ? <img src={o.preview_url} alt="" className="max-h-full max-w-full" /> : <Package className="h-5 w-5 text-ink-3" />}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><span className="font-bold tabular">{o.order_no}</span><Badge tone={statusTone(o.status)}>{STATUS_LABEL[o.status]}</Badge></div>
                  <div className="mt-0.5 truncate text-sm text-ink-3">{o.product_name || KIND_LABEL[o.kind]} · {timeAgo(o.created_at)}</div>
                </div>
                <div className="hidden text-right sm:block">
                  <div className="font-bold tabular">{o.kind === "print" && !Number(o.total) ? "Price to be confirmed" : money(o.total, settings.currency)}</div>
                  <Badge tone={payTone(o.payment_status)}>{PAYMENT_LABEL[o.payment_status]}</Badge>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
