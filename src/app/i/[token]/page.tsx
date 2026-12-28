"use client";
import { use, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Copy, Download, MessageCircle, Phone, Printer } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useApp } from "@/lib/store";
import { money, waLink } from "@/lib/format";
import { asQuote, docNo, invFile, invoicePdf, mpesaOf } from "@/lib/invoiceDoc";
import { dayOf, daysLeft, isProforma, owing, shortDate } from "@/lib/ops";
import type { Order } from "@/lib/types";
import { Logo, Spinner } from "@/components/ui";
import InvoicePaper from "@/components/InvoicePaper";

/** The invoice a customer opens from WhatsApp. No sign-in: the long code in the link is the key. */
export default function SharedInvoice({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params), s = useApp((x) => x.settings);
  const [o, setO] = useState<Order | null | undefined>(undefined), [failed, setFailed] = useState(false), [busy, setBusy] = useState(false);
  const load = () => { setFailed(false); supabase.rpc("vb_invoice_view", { p_token: token }).then(({ data, error }) => { if (error && error.code !== "22P02") setFailed(true); else setO(error || !data ? null : data.doc === "quote" ? asQuote(data as Order) : (data as Order)); }); };
  useEffect(load, [token]); // eslint-disable-line react-hooks/exhaustive-deps
  const qt = o?.doc === "quote", name = qt ? "quotation" : o && isProforma(o) ? "proforma" : "invoice";
  const chat = waLink(s.whatsapp || s.phone, o ? `Hello, I have a question about ${name} ${docNo(o)}.` : "Hello, my link isn't opening.");
  if (failed || o === null) return (
    <main className="grid min-h-dvh place-items-center bg-[#eef3ff] p-6 text-center"><div className="max-w-[380px]"><Logo /><h1 className="mt-5 text-[22px] font-bold">{failed ? "Couldn't load this page" : "This document isn't available"}</h1><p className="mt-2 text-ink-3">{failed ? "Check your internet and try again." : "The link may be old or incomplete. Ask us and we will send you a new one."}</p><div className="mt-5 flex justify-center gap-2">{failed && <button className="btn btn-primary" onClick={load}>Try again</button>}{chat && <a className="btn btn-out" href={chat} target="_blank" rel="noreferrer"><MessageCircle className="h-4 w-4" /> WhatsApp us</a>}</div></div></main>);
  if (!o) return <main className="min-h-dvh bg-[#eef3ff] p-4"><div className="skel mx-auto h-[80dvh] max-w-[760px] rounded-2xl" /></main>;
  const pf = isProforma(o), left = pf ? Number(o.total) : owing(o), mp = !qt && left > 0.5 ? mpesaOf(o, s) : null;
  const yes = qt && !(o.inv_due && daysLeft(dayOf(o.inv_due)) < 0) ? waLink(s.whatsapp || s.phone, `Hello, I accept quotation ${docNo(o)} for ${money(o.total, s.currency)}. Please go ahead.`) : null;
  const copy = (v: string, what: string) => navigator.clipboard.writeText(v).then(() => toast.success(`${what} copied`), () => null);
  const save = async () => { setBusy(true); try { (await invoicePdf(o)).save(invFile(o)); } catch { toast.error("The PDF couldn't be made. Try again."); } setBusy(false); };
  return (
    <main className="min-h-dvh bg-[#eef3ff] pb-10 text-[#0b1d45] print:bg-white print:p-0">
      <header className="bg-white px-4 py-3 shadow-sm print:hidden"><div className="mx-auto flex max-w-[760px] items-center justify-between gap-3"><Logo />{s.phone && <a className="flex items-center gap-2 text-[15px] font-semibold" href={`tel:${s.phone.replace(/\s/g, "")}`}><Phone className="h-4 w-4" /> {s.phone}</a>}</div></header>
      <div className="mx-auto max-w-[760px] px-3 print:max-w-none print:px-0">
        <section className="mt-4 rounded-2xl bg-white p-4 ring-1 ring-line print:hidden sm:p-5">
          <p className="text-[15px] text-ink-3">{qt ? "Quotation" : pf ? "Proforma invoice" : "Invoice"} {docNo(o)}</p>
          <div className="mt-0.5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><h1 className="text-[28px] font-bold leading-tight tabular">{left <= 0.5 ? "Paid in full" : money(left, s.currency)}</h1><p className="text-[15px]">{qt ? (o.inv_due ? (daysLeft(dayOf(o.inv_due)) < 0 ? `Expired on ${shortDate(dayOf(o.inv_due))}` : `Valid until ${shortDate(dayOf(o.inv_due))}`) : "Total") : left <= 0.5 ? `Total ${money(o.total, s.currency)}` : `${Number(o.amount_paid) > 0 && !pf ? `Balance of ${money(o.total, s.currency)}` : "To pay"}${o.inv_due ? ` by ${shortDate(dayOf(o.inv_due))}` : ""}`}</p></div>
          {mp && <div className="mt-3 rounded-xl bg-[#eafaee] p-3.5 text-[15px]"><b>Pay by M-Pesa</b><dl className="mt-1.5 space-y-1">{([[mp.label, mp.no], ...(mp.account ? [["Account", mp.account]] : []), ["Amount", String(Math.ceil(left))]] as [string, string][]).map(([k, v]) => <div key={k} className="flex items-center justify-between gap-3"><dt>{k}</dt><dd><button className="flex items-center gap-2 font-bold tabular" onClick={() => copy(v, k)} aria-label={`Copy ${k} ${v}`}>{v} <Copy className="h-4 w-4 text-ink-3" /></button></dd></div>)}</dl></div>}
          <div className="mt-4 flex flex-wrap gap-2">{yes && <a className="btn !bg-[#0b9a2f] !text-white hover:!bg-[#098327] max-sm:w-full" href={yes} target="_blank" rel="noreferrer"><MessageCircle className="h-4 w-4" /> Accept on WhatsApp</a>}<button className="btn btn-primary max-sm:flex-1" disabled={busy} onClick={save}>{busy ? <Spinner /> : <Download className="h-4 w-4" />} Download PDF</button><button className="btn btn-out max-sm:flex-1" onClick={() => window.print()}><Printer className="h-4 w-4" /> Print</button>{chat && <a className="btn btn-out max-sm:w-full" href={chat} target="_blank" rel="noreferrer"><MessageCircle className="h-4 w-4" /> Ask a question</a>}</div>
        </section>
        <div className="inv-print mt-4 space-y-3 overflow-hidden rounded-xl print:mt-0 print:space-y-0 print:rounded-none"><InvoicePaper order={o} className="ring-1 ring-line print:ring-0" /></div>
      </div>
    </main>
  );
}
