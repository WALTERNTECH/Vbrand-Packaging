"use client";
import { useMemo, useState } from "react";
import { Mail, MessageCircle, Phone, Plus, Search } from "lucide-react";
import { useAdmin } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { initials, money, num, STATUS_LABEL, timeAgo, waLink } from "@/lib/format";
import { Badge } from "@/components/ui";

const METHOD: Record<string, string> = { mpesa_stk: "M-Pesa prompt", mpesa_c2b: "Paybill", manual: "M-Pesa code" };

/** People who signed up on the website, with their orders and how they pay. */
export default function WebsiteClients({ onAdd }: { onAdd: (c: { name: string; phone: string; email: string; company: string; location: string }) => void }) {
  const customers = useAdmin((s) => s.customers);
  const orders = useAdmin((s) => s.orders);
  const settings = useApp((s) => s.settings);
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const agg: Record<string, { n: number; spent: number; last?: string; status?: string; due: number; methods: string[] }> = {};
    (orders || []).forEach((o) => { if (!o.user_id) return; const a = (agg[o.user_id] ||= { n: 0, spent: 0, due: 0, methods: [] }); a.n++; a.spent += Number(o.amount_paid); if (o.status !== "cancelled") a.due += Math.max(0, Number(o.total) - Number(o.amount_paid)); const m = o.payment_method && METHOD[o.payment_method]; if (m && !a.methods.includes(m)) a.methods.push(m); if (!a.last || o.created_at > a.last) { a.last = o.created_at; a.status = o.status; } });
    const t = q.trim().toLowerCase();
    return (customers || [])
      .map((c) => ({ ...c, ...(agg[c.id] || { n: 0, spent: 0, due: 0, methods: [] as string[] }) }) as any)
      .filter((c) => !t || [c.full_name, c.business_name, c.phone, c.email, c.location].some((v) => v?.toLowerCase().includes(t)));
  }, [customers, orders, q]);

  return (
    <div className="space-y-5">
      <p className="text-ink-3">{num(rows.length)} website sign-ups · orders, production stage and how each one pays</p>
      <label className="relative block max-w-md"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" /><input className="input !pl-10" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, business, phone, email" /></label>
      <div className="overflow-hidden rounded-xl bg-white ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)]">
        {customers === null ? <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <div key={i} className="skel h-14 rounded-xl" />)}</div> : rows.length === 0 ? <p className="p-10 text-center text-ink-3">No customers yet. Sign-ups appear here instantly.</p> : (
          <ul className="divide-y divide-line">
            {rows.map((c) => {
              const wa = waLink(c.phone, `Hello ${c.full_name?.split(" ")[0] || ""}, this is VBrand Packaging.`);
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-4 px-4 py-3.5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-soft text-sm font-bold text-blue-deep">{initials(c.full_name || c.email)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold">{c.full_name || c.email}</div>
                    <div className="truncate text-xs text-ink-3">{[c.business_name, c.phone, c.location, c.email].filter(Boolean).join(" · ")}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5">{c.status && <Badge tone="blue">Latest: {STATUS_LABEL[c.status as keyof typeof STATUS_LABEL] || c.status}</Badge>}{c.methods.map((m: string) => <Badge key={m}>{m}</Badge>)}{c.due > 0 && <Badge tone="warn">{money(c.due, settings.currency)} due</Badge>}{c.anniversary && <Badge tone="ok">Anniversary {new Date(c.anniversary).toLocaleDateString("en-KE", { day: "numeric", month: "short" })}</Badge>}</div>
                  </div>
                  <div className="text-right text-sm"><div className="font-bold tabular">{money(c.spent, settings.currency)}</div><div className="text-xs text-ink-3">{c.n} order{c.n === 1 ? "" : "s"}{c.last ? ` · ${timeAgo(c.last)}` : ` · joined ${timeAgo(c.created_at)}`}</div></div>
                  <div className="flex gap-1.5">
                    <button className="btn btn-primary btn-sm" onClick={() => onAdd({ name: c.full_name || c.email || "", phone: c.phone || "", email: c.email || "", company: c.business_name || "", location: c.location || "" })}><Plus className="h-4 w-4" /> Add to database</button>
                    {c.phone && <a href={`tel:${c.phone}`} className="btn btn-soft btn-icon" aria-label="Call"><Phone className="h-4 w-4" /></a>}
                    {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn btn-soft btn-icon" aria-label="WhatsApp"><MessageCircle className="h-4 w-4" /></a>}
                    {c.email && <a href={`mailto:${c.email}`} className="btn btn-soft btn-icon" aria-label="Email"><Mail className="h-4 w-4" /></a>}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
