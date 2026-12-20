"use client";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import type { Order, OrderEvent } from "./types";

export function useOrder(id: string | null | undefined) {
  const [order, setOrder] = useState<Order | null>(null);
  const [events, setEvents] = useState<OrderEvent[]>([]);
  const [loading, setLoading] = useState(!!id);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    if (!id) return;
    const [{ data: o, error: e1 }, { data: ev }] = await Promise.all([
      supabase.from("vb_orders").select("*").eq("id", id).maybeSingle(),
      supabase.from("vb_order_events").select("*").eq("order_id", id).order("created_at", { ascending: true }),
    ]);
    if (e1) setError(e1.message);
    setOrder((o as Order) || null);
    setEvents((ev as OrderEvent[]) || []);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    if (!id) return;
    reload();
    const ch = supabase
      .channel(`order-${id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "vb_orders", filter: `id=eq.${id}` }, (p) => setOrder(p.new as Order))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "vb_order_events", filter: `order_id=eq.${id}` }, (p) => setEvents((x) => [...x, p.new as OrderEvent]))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id, reload]);

  return { order, events, loading, error, reload, setOrder };
}

export function balanceDue(o: Order) {
  if (o.payment_status === "paid" || o.payment_status === "not_required" || o.status === "cancelled") return 0;
  const paid = Number(o.amount_paid);
  const due = paid < Number(o.amount_due_now) ? Number(o.amount_due_now) - paid : Number(o.total) - paid;
  return Math.max(0, Math.ceil(due));
}

export const canDownload = (o: Order) =>
  !!o.print_file_url && (o.payment_status === "paid" || o.payment_status === "not_required" || (o.kind === "print" && o.payment_status === "partial"));
