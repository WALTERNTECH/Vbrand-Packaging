"use client";
import { useEffect, useMemo, useState } from "react";
import { BadgeCheck, CalendarDays, Clock3, Eye, FileText, HandCoins, Search, Wallet } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { money, num, PAYMENT_LABEL, payTone } from "@/lib/format";
import { shortDate } from "@/lib/ops";
import { Badge } from "@/components/ui";
import { Act, NavyTable, PageHead, Pager, Stats, Tab, TD, TopSearch } from "@/components/admin/ui";
import OrderDrawer from "@/components/admin/OrderDrawer";
import { Coins } from "@/components/admin/icons";

type Pay = { id: string; order_id: string | null; method: string; amount: number; status: string; receipt: string | null; phone: string | null; payer_name: string | null; created_at: string };
type Inv = { id: string; invoice_no: string; order_id: string | null; amount: number; receipt: string | null; created_at: string };
const METHOD: Record<string, string> = { mpesa_stk: "M-Pesa prompt", mpesa_c2b: "Paybill / till", mpesa_manual: "M-Pesa code", manual: "M-Pesa code", cash: "Cash", bank: "Bank", recorded: "Recorded by staff" };
const PER = 10;

export default function Finance() {
  const orders = useAdmin((s) => s.orders);
  const cur = useApp((s) => s.settings.currency);
  const [pays, setPays] = useState<Pay[] | null>(null);
  const [invs, setInvs] = useState<Inv[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<"owed" | "pays" | "invs">("owed");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const load = () => Promise.all([
    supabase.from("vb_payments").select("id, order_id, method, amount, status, receipt, phone, payer_name, created_at").order("created_at", { ascending: false }).limit(1000),
    supabase.from("vb_invoices").select("id, invoice_no, order_id, amount, receipt, created_at").order("created_at", { ascending: false }).limit(1000),
  ]).then(([a, b]) => { setFailed(!!(a.error || b.error)); if (!a.error) setPays(a.data as Pay[]); if (!b.error) setInvs(b.data as Inv[]); });
  useEffect(() => { load(); }, []);
  useEffect(() => { setPage(1); }, [q, tab]);

  const all = useMemo(() => (orders || []).filter((o) => o.status !== "cancelled"), [orders]);
  const left = (o: { total: number; amount_paid: number }) => Math.max(0, Number(o.total) - Number(o.amount_paid));
  const owed = all.filter((o) => left(o) > 0), start = new Date(); start.setDate(1); start.setHours(0, 0, 0, 0);
  const month = all.filter((o) => new Date(o.created_at) >= start), verify = all.filter((o) => o.payment_status === "pending" && o.payment_method === "mpesa_manual").length;
  const by = (id: string | null) => orders?.find((o) => o.id === id), t = q.trim().toLowerCase(), hit = (...x: (string | null | undefined)[]) => !t || x.some((y) => y?.toLowerCase().includes(t));
  const who = (id: string | null) => { const o = by(id); return o ? o.business_name || o.customer_name || "—" : "—"; };
  const lists = { owed: owed.filter((o) => hit(o.order_no, o.customer_name, o.business_name, o.customer_phone)), pays: (pays || []).filter((p) => hit(p.receipt, p.phone, p.payer_name, by(p.order_id)?.order_no, who(p.order_id))), invs: (invs || []).filter((i) => hit(i.invoice_no, i.receipt, by(i.order_id)?.order_no, who(i.order_id))) };
  const total = lists[tab].length, pages = Math.max(1, Math.ceil(total / PER)), now = Math.min(page, pages), a0 = (now - 1) * PER, cut = <T,>(l: T[]) => l.slice(a0, a0 + PER);
  const ready = tab === "owed" ? orders : tab === "pays" ? pays : invs;
  const HEAD = { owed: ["#", "Customer", "Order", `Total (${cur})`, `Paid (${cur})`, `Balance (${cur})`, "Payment", "Actions"], pays: ["#", "Customer", "Order", `Amount (${cur})`, "Method", "Receipt", "Date", "Status", "Actions"], invs: ["#", "Customer", "Invoice", "Order", `Amount (${cur})`, "Receipt", "Date", "Actions"] }[tab];
  const see = (id: string | null) => <td className={`${TD} border-l`}>{id && by(id) && <Act icon={Eye} label={`See ${by(id)!.order_no}`} onClick={() => setOpen(id)} />}</td>;
  return (
    <div className="fit-z space-y-2.5">
      <PageHead icon={Coins} title="Finance" sub="Payments, balances and invoices." search={<TopSearch value={q} onChange={setQ} placeholder="Search customer, order or receipt…" />} />
      <Stats flip items={[
        { icon: Wallet, label: "Money Received", value: orders ? money(all.reduce((a, o) => a + Number(o.amount_paid), 0), cur) : "…" },
        { icon: CalendarDays, label: "Ordered This Month", value: orders ? money(month.reduce((a, o) => a + Number(o.total), 0), cur) : "…" },
        { icon: HandCoins, color: "text-[#f08a00]", label: "Still to Collect", value: orders ? money(owed.reduce((a, o) => a + left(o), 0), cur) : "…" },
        { icon: Clock3, color: verify ? "text-[#e4283c]" : undefined, label: "To Verify", value: orders ? num(verify) : "…" },
        { icon: FileText, color: "text-[#15892b]", label: "Invoices", value: invs ? num(invs.length) : "…" },
      ]} />
      <div className="overflow-hidden rounded-xl bg-white ring-1 ring-line">
        <div role="tablist" className="no-scrollbar flex overflow-x-auto border-b border-line"><Tab on={tab === "owed"} icon={HandCoins} onClick={() => setTab("owed")}>To Collect ({num(owed.length)})</Tab><Tab on={tab === "pays"} icon={BadgeCheck} onClick={() => setTab("pays")}>Payments ({num(pays?.length)})</Tab><Tab on={tab === "invs"} icon={FileText} onClick={() => setTab("invs")}>Invoices ({num(invs?.length)})</Tab></div>
        <NavyTable flat min={820} loading={!ready && !failed} head={HEAD} empty={failed && !ready ? <>Couldn&apos;t load this. <button className="font-semibold text-[#1d4fc4]" onClick={load}>Try again</button></> : ready && !total ? (t ? <span className="inline-flex items-center gap-2"><Search className="h-4 w-4" /> Nothing found.</span> : { owed: "Nothing to collect.", pays: "No payments yet. M-Pesa payments appear here on their own.", invs: "No invoices yet. Each payment makes one." }[tab]) : undefined}>
          {tab === "owed" ? cut(lists.owed).map((o, i) => <tr key={o.id} className="hover:bg-mist/50"><td className={`${TD} text-center font-bold`}>{a0 + i + 1}</td><td className={`${TD} border-l font-bold`}>{o.business_name || o.customer_name}</td><td className={`${TD} border-l`}><b className="block">{o.order_no}</b><span className="text-[13px] text-ink-3">{shortDate(o.created_at)}</span></td><td className={`${TD} border-l text-right tabular`}>{num(o.total)}</td><td className={`${TD} border-l text-right tabular`}>{num(o.amount_paid)}</td><td className={`${TD} border-l text-right font-bold tabular`}>{num(left(o))}</td><td className={`${TD} border-l`}><Badge tone={payTone(o.payment_status)}>{PAYMENT_LABEL[o.payment_status]}</Badge></td>{see(o.id)}</tr>)
            : tab === "pays" ? cut(lists.pays).map((p, i) => <tr key={p.id} className="hover:bg-mist/50"><td className={`${TD} text-center font-bold`}>{a0 + i + 1}</td><td className={`${TD} border-l font-bold`}>{who(p.order_id) === "—" ? p.payer_name || p.phone || "—" : who(p.order_id)}</td><td className={`${TD} border-l`}>{by(p.order_id)?.order_no || "Not matched"}</td><td className={`${TD} border-l text-right font-bold tabular`}>{num(p.amount)}</td><td className={`${TD} border-l`}>{METHOD[p.method] || p.method}</td><td className={`${TD} border-l`}>{p.receipt || "—"}</td><td className={`${TD} border-l`}>{shortDate(p.created_at)}</td><td className={`${TD} border-l`}><Badge tone={p.status === "success" ? "ok" : ["pending", "unmatched"].includes(p.status) ? "warn" : "bad"}>{{ success: "Received", pending: "Waiting", unmatched: "Not matched", cancelled: "Cancelled" }[p.status] || "Failed"}</Badge></td>{see(p.order_id)}</tr>)
              : cut(lists.invs).map((v, i) => <tr key={v.id} className="hover:bg-mist/50"><td className={`${TD} text-center font-bold`}>{a0 + i + 1}</td><td className={`${TD} border-l font-bold`}>{who(v.order_id)}</td><td className={`${TD} border-l`}>{v.invoice_no}</td><td className={`${TD} border-l`}>{by(v.order_id)?.order_no || "—"}</td><td className={`${TD} border-l text-right font-bold tabular`}>{num(v.amount)}</td><td className={`${TD} border-l`}>{v.receipt || "—"}</td><td className={`${TD} border-l`}>{shortDate(v.created_at)}</td>{see(v.order_id)}</tr>)}
        </NavyTable>
        {total > 0 && <Pager page={now} pages={pages} onPage={setPage} text={`Showing ${a0 + 1} – ${Math.min(a0 + PER, total)} of ${num(total)}`} />}
      </div>
      <OrderDrawer orderId={open} onClose={() => setOpen(null)} />
    </div>
  );
}
