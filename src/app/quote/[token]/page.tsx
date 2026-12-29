"use client";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { ArrowRight, Check, Link2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useApp } from "@/lib/store";
import { STATUS_LABEL } from "@/lib/format";
import { dayOf, shortDate } from "@/lib/ops";
import type { OrderStatus } from "@/lib/types";
import { PANEL, Pill } from "@/components/site/QuoteBits";
import { WaIcon, waUrl } from "@/components/site/SiteChrome";

type Req = { no: string; order_no: string; created_at: string; name: string; items: { name: string; rows: [string, string][] }[]; status: OrderStatus; valid_until: string | null; needed: string | null; stage: "new" | "sent" | "order" | "closed"; open: boolean };

/** Where a quote request stands. No sign-in: the long code in the link is the key. */
export default function Track({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params), conf = useApp((s) => s.settings), auto = !!conf.wa_enabled && !!conf.wa_phone_number_id;
  const [r, setR] = useState<Req | null | undefined>(undefined), [failed, setFailed] = useState(false), [here, setHere] = useState({ sent: false, lost: 0, url: "" });
  const load = () => { setFailed(false); supabase.rpc("vb_quote_track", { p_token: token }).then(({ data, error }) => { if (error && error.code !== "22P02") setFailed(true); else setR((data as Req) || null); }); };
  useEffect(() => { const q = new URLSearchParams(location.search); setHere({ sent: q.has("sent"), lost: Number(q.get("lost")) || 0, url: `${location.origin}/quote/${token}` }); load(); window.scrollTo(0, 0); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  if (failed || r === null) return <div className="grid min-h-[50vh] place-items-center p-6 text-center"><div className="max-w-[380px]"><h1 className="text-[24px] font-bold">{failed ? "Couldn't load your request" : "We can't find this request"}</h1><p className="mt-2 text-[16px] text-[#46506a]">{failed ? "Check your internet and try again." : "Check that you opened the full link, or message us on WhatsApp."}</p><div className="mt-4 flex flex-wrap justify-center gap-2">{failed && <button className="btn btn-primary" onClick={load}>Try again</button>}<a className="btn btn-out" href={waUrl("Hello VBrand, my quote request link isn't opening.")} target="_blank" rel="noreferrer">WhatsApp us</a><Link className="btn btn-out" href="/quote">New request</Link></div></div></div>;
  if (!r) return <div className="mx-auto max-w-[760px] p-4"><div className="skel h-[60vh] rounded-2xl" /></div>;

  const at = r.stage === "new" ? 1 : r.stage === "sent" ? 2 : 3, steps = [["Request received", shortDate(r.created_at)], ["Preparing your quotation", at === 1 ? "Our team is working on it" : ""], ["Quotation sent", at === 2 && r.valid_until ? `Valid until ${shortDate(dayOf(r.valid_until))}` : ""], ["Order", at === 3 ? `${r.order_no} · ${STATUS_LABEL[r.status]}` : ""]];
  const msg = here.lost ? `Hello VBrand, here is the artwork for quote request ${r.no}.` : `Hello VBrand, I have sent quote request ${r.no} for ${r.items.map((i) => i.name).join(", ").slice(0, 300)}. ${here.url}`;
  return (
    <div className="mx-auto max-w-[820px] px-3 py-6 sm:px-4 sm:py-9">
      <section className={`${PANEL} p-5 sm:p-7`}>
        {here.sent && at === 1 && <p className="mb-2 flex items-center gap-2.5 text-[18px] font-bold text-[#0b7a26]"><span className="grid h-8 w-8 place-items-center rounded-full bg-[#0b7a26] text-white"><Check className="h-5 w-5" strokeWidth={3.500} /></span>Thank you, {r.name.split(" ")[0]}. We have your request.</p>}
        <p className="text-[16px] text-[#46506a]">Quote Request Number</p><h1 className="text-[38px] font-bold leading-tight tabular text-[#012056]">{r.no}</h1>
        {at === 1 && r.stage === "new" && <p className="mt-2 rounded-[11px] bg-[#eafaee] px-4 py-3 text-[17px] font-medium leading-snug text-[#0b4a17]">{conf.wa_quote_message || "Welcome to VBrand packaging, your quotation request is being worked on and we will respond within 4 working hours."}</p>}
        {here.sent && at === 1 && !auto && !here.lost && <div className="mt-3 rounded-[11px] p-4 ring-2 ring-[#0b7a36]"><p className="text-[16.5px] font-semibold">One last step: send it to us on WhatsApp, so we can reply to you there right away.</p><a className="btn mt-3 !min-h-[52px] w-full !bg-[#0b7a36] !text-[17px] !text-white hover:!bg-[#096a2e] sm:w-auto sm:!px-7" href={waUrl(msg)} target="_blank" rel="noreferrer"><WaIcon className="h-6 w-6" /> Send on WhatsApp</a></div>}
        {here.lost > 0 && <p role="alert" className="mt-2 rounded-[11px] bg-[#fff3d6] px-4 py-3 text-[16px]">{here.lost === 1 ? "One file" : `${here.lost} files`} didn&apos;t upload. Your request is safe. Please send the artwork on WhatsApp.</p>}
        {r.stage === "closed" ? <p className="mt-4 rounded-[11px] bg-[#f3f6fe] px-4 py-3 text-[16px]">This request is closed. Start a new one any time.</p> : (
          <ol className="mt-5 grid gap-0">{steps.map(([t, d], i) => { const done = i < at, now = i === at; return <li key={t} className="flex gap-3.5"><span className="flex flex-col items-center"><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-[16px] font-bold ${done || (now && at > 1) ? "bg-[#0b7a26] text-white" : now ? "bg-[#fec300] text-[#0b1d45]" : "bg-[#e4eaf8] text-[#46506a]"}`}>{done || (now && at > 1) ? <Check className="h-5 w-5" strokeWidth={3} /> : i + 1}</span>{i < 3 && <span className={`min-h-[22px] w-[3px] flex-1 ${done ? "bg-[#0b7a26]" : "bg-[#e4eaf8]"}`} />}</span><span className="pb-3 pt-1 leading-snug"><b className={`block text-[17px] ${done || now ? "" : "font-medium text-[#46506a]"}`}>{t}</b>{d && <span className="text-[15.5px] text-[#46506a]">{d}</span>}</span></li>; })}</ol>)}
        <div className="mt-3 flex flex-wrap gap-2.5 [&>*]:min-h-[48px] max-sm:[&>*]:w-full">
          {r.open && <Link className="btn btn-primary" href={`/i/${token}`}>{at === 3 ? "See your invoice" : "See your quotation"} <ArrowRight className="h-4 w-4" /></Link>}
          {!(here.sent && at === 1 && !auto && !here.lost) && <a className="btn !bg-[#0b7a36] !text-white hover:!bg-[#096a2e]" href={waUrl(msg)} target="_blank" rel="noreferrer"><WaIcon className="h-5 w-5" /> {here.lost ? "Send artwork on WhatsApp" : "Message us on WhatsApp"}</a>}
          <button className="btn btn-out" onClick={() => navigator.clipboard.writeText(here.url).then(() => toast.success("Link copied"), () => toast.error("Couldn't copy the link"))}><Link2 className="h-4 w-4" /> Copy tracking link</button>
        </div>
        <p className="mt-3 text-[15px] text-[#46506a]">Keep this page&apos;s link. Open it any time to see where your request is.</p>
      </section>
      <section className={`${PANEL} mt-4 p-5 sm:p-7`}><Pill>Your Request</Pill>
        {r.items.map((x, i) => <div key={i} className="mt-4 border-t border-[#e1e8f8] pt-4 first-of-type:border-0 first-of-type:pt-0"><h3 className="text-[18px] font-bold">{r.items.length > 1 ? `${i + 1}. ` : ""}{x.name}</h3><dl className="mt-1.5 grid gap-x-6 gap-y-1 text-[16px] sm:grid-cols-2">{x.rows.map(([a, b]) => <div key={a} className="flex justify-between gap-4 border-b border-[#eef2fb] py-1.5"><dt className="text-[#46506a]">{a}</dt><dd className="text-right font-semibold [overflow-wrap:anywhere]">{b}</dd></div>)}</dl></div>)}
        <Link href="/quote" className="btn btn-out mt-5">New quote request</Link>
      </section>
    </div>
  );
}
