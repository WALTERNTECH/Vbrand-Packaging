"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useApp } from "@/lib/store";
import { money, num } from "@/lib/format";
import { CONTACT } from "@/lib/landing";
import { vatOf } from "@/lib/ops";

const METHOD: Record<string, string> = { mpesa_stk: "M-Pesa", mpesa_c2b: "M-Pesa Paybill", manual: "M-Pesa", mpesa_manual: "M-Pesa", cash: "Cash", bank: "Bank", cheque: "Cheque" };

export default function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const session = useApp((s) => s.session);
  const booted = useApp((s) => s.booted);
  const openAuth = useApp((s) => s.openAuth);
  const cur = useApp((s) => s.settings.currency);
  const logo = useApp((s) => s.settings.logo_url) || "/media/brand/logo-2.webp";
  const [inv, setInv] = useState<any>(undefined);

  useEffect(() => {
    if (!session) return;
    supabase.from("vb_invoices").select("*, vb_orders(*)").eq("id", id).maybeSingle().then(({ data }) => setInv(data || null));
  }, [id, session]);

  if (booted && !session) return (
    <div className="grid min-h-dvh place-items-center bg-[#f3f6fe] p-6 text-center">
      <div><img src={logo} alt="VBrand Packaging" className="mx-auto h-16" /><p className="mt-4 text-[#3b4766]">Sign in to view your invoice.</p><button className="btn btn-primary mt-4" onClick={() => openAuth("signin")}>Sign in</button></div>
    </div>
  );
  if (inv === undefined) return <div className="grid min-h-dvh place-items-center bg-[#f3f6fe]"><div className="skel h-[600px] w-full max-w-[800px] rounded-2xl" /></div>;
  if (!inv) return <div className="grid min-h-dvh place-items-center bg-[#f3f6fe] p-6 text-center"><div><p>Invoice not found.</p><Link href="/orders" className="btn btn-primary mt-4">My orders</Link></div></div>;

  const o = inv.vb_orders || {};
  const balance = Math.max(0, Number(o.total) - Number(o.amount_paid));
  const rows: string[][] = o.items?.length ? o.items.map((i: any) => [i.name, [i.size, i.material].filter(Boolean).join(" · "), num(i.quantity), money(i.unit_price, cur), money(i.total, cur)]) : [[o.product_name || "Packaging", [o.size, o.material].filter(Boolean).join(" · "), o.quantity ? num(o.quantity) : "1", money(o.unit_price || o.total, cur), money(o.subtotal || o.total, cur)]];
  if (Number(o.design_fee) > 0) rows.push(["Design service", "", "1", money(o.design_fee, cur), money(o.design_fee, cur)]);

  if (Number(o.vat) > 0) rows.push([`VAT (${vatOf(o)}%)`, "", "", "", money(o.vat, cur)]);

  return (
    <div className="min-h-dvh bg-[#f3f6fe] px-3 py-6 print:bg-white print:p-0">
      <div className="mx-auto mb-4 flex max-w-[820px] justify-between print:hidden">
        <Link href={`/orders/${o.id}`} className="btn btn-line btn-sm">← Order</Link>
        <button className="btn btn-primary btn-sm" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print / save PDF</button>
      </div>
      <article className="mx-auto max-w-[820px] overflow-hidden rounded-[18px] bg-white shadow-[0_20px_50px_-30px_rgba(1,32,86,.6)] print:rounded-none print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b-4 border-[#fec300] p-6 sm:p-8">
          <img src={logo} alt="VBrand Packaging" className="h-16 w-auto sm:h-20" />
          <div className="text-right text-[13px] text-[#3b4766]"><div className="text-[26px] font-bold tracking-wide text-[#012056]">INVOICE</div><div className="font-semibold text-[#0b1d45]">{inv.invoice_no}</div><div>{new Date(inv.created_at).toLocaleDateString("en-KE", { day: "numeric", month: "long", year: "numeric" })}</div></div>
        </header>
        <div className="grid gap-6 p-6 text-[14px] sm:grid-cols-2 sm:p-8">
          <div><div className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#66728f]">Billed to</div><div className="mt-1 font-semibold">{o.business_name || o.customer_name}</div>{o.business_name && <div>{o.customer_name}</div>}<div>{o.customer_phone}</div><div>{o.customer_email}</div></div>
          <div className="sm:text-right"><div className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#66728f]">From</div><div className="mt-1 font-semibold">VBrand Packaging</div><div>{CONTACT.city}</div><div>{CONTACT.phone}</div><div>{CONTACT.email}</div></div>
        </div>
        <div className="px-6 sm:px-8">
          <table className="w-full text-[14px]">
            <thead><tr className="bg-[#012056] text-left text-white"><th className="rounded-l-[8px] px-3 py-2.5">Item</th><th className="px-3 py-2.5">Details</th><th className="px-3 py-2.5 text-right">Qty</th><th className="hidden px-3 py-2.5 text-right sm:table-cell">Unit</th><th className="rounded-r-[8px] px-3 py-2.5 text-right">Amount</th></tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-[#e3e9f6]"><td className="px-3 py-3 font-medium">{r[0]}</td><td className="px-3 py-3 text-[#66728f]">{r[1]}</td><td className="px-3 py-3 text-right tabular">{r[2]}</td><td className="hidden px-3 py-3 text-right tabular sm:table-cell">{r[3]}</td><td className="px-3 py-3 text-right tabular">{r[4]}</td></tr>)}</tbody>
          </table>
          <div className="ml-auto mt-4 max-w-[320px] space-y-1.5 text-[14px]">
            <div className="flex justify-between"><span className="text-[#66728f]">Order {o.order_no} total</span><b className="tabular">{money(o.total, cur)}</b></div>
            <div className="flex justify-between"><span className="text-[#66728f]">This payment ({METHOD[inv.method] || "M-Pesa"}{inv.receipt ? ` · ${inv.receipt}` : ""})</span><b className="tabular text-[#10845a]">{money(inv.amount, cur)}</b></div>
            <div className="flex justify-between"><span className="text-[#66728f]">Paid to date</span><b className="tabular">{money(o.amount_paid, cur)}</b></div>
            <div className="flex justify-between rounded-[10px] bg-[#e8eefe] px-3 py-2.5 text-[16px]"><span className="font-semibold">Balance due</span><b className="tabular">{money(balance, cur)}</b></div>
          </div>
        </div>
        <footer className="mt-8 bg-[#012056] px-6 py-5 text-center text-[13px] text-white/85 sm:px-8">
          {balance > 0 ? <>Pay the balance to Paybill with account <b className="text-[#fec300]">{o.order_no}</b>, or from your order page.</> : <span className="font-semibold text-[#fec300]">PAID — thank you for your business.</span>}
          <div className="mt-1 italic">Packaging that makes lasting impressions.</div>
        </footer>
      </article>
    </div>
  );
}
