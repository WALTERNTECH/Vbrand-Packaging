"use client";
import { useEffect, useState } from "react";
import { FileDown } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { dayOf, shortDate } from "@/lib/ops";
import type { Order } from "@/lib/types";

/** What a customer asked for on the website's quote form, with the artwork they sent. */
export default function RequestInfo({ order: o }: { order: Order }) {
  const [files, setFiles] = useState<{ name: string; url: string }[] | null>(null), token = o.request ? o.share_token : null;
  useEffect(() => {
    setFiles(null); if (!token) return; let live = true;
    (async () => {
      const box = supabase.storage.from("vb-quotes"), { data } = await box.list(token, { limit: 30, sortBy: { column: "name", order: "asc" } });
      const { data: links } = data?.length ? await box.createSignedUrls(data.map((f) => `${token}/${f.name}`), 3600, { download: true }) : { data: [] };
      if (live) setFiles((links || []).flatMap((l) => (l.signedUrl ? [{ name: (l.path || "").split("/").pop() || "File", url: l.signedUrl }] : [])));
    })().catch(() => live && setFiles([]));
    return () => { live = false; };
  }, [token]);
  if (!o.request) return null;
  const many = o.request.items.length > 1, tail = ([["Other phone", o.request.phone || ""], ["Needed by", o.due_date ? shortDate(dayOf(o.due_date)) : ""], ["Fulfilment", o.delivery_method === "pickup" ? "Self collection" : `Delivery to ${o.delivery_location}`], ["Quotation price", o.request.vat === "exclusive" ? "VAT exclusive" : "VAT inclusive"]] as [string, string][]).filter(([, v]) => v);
  const rows = (l: [string, string][]) => <dl className="grid gap-x-5 text-[14.5px] sm:grid-cols-2">{l.map(([a, b]) => <div key={a} className="flex justify-between gap-3 border-b border-[#dfe7fa] py-1"><dt className="text-ink-2">{a}</dt><dd className="text-right font-semibold [overflow-wrap:anywhere]">{b}</dd></div>)}</dl>;
  return (
    <section aria-label="Website quote request" className="mt-2 rounded-lg bg-[#f1f5ff] p-3 ring-1 ring-[#c3cff0]">
      <h3 className="text-[15.5px] font-bold text-[#0b2a86]">Asked on the website, {shortDate(o.created_at)}</h3>
      {o.request.items.map((x, i) => { const mine = (files || []).filter((f) => f.name.startsWith(`${i + 1}-`)); return <div key={i} className="mt-1.5"><b className="text-[15px]">{many ? `${i + 1}. ` : ""}{x.name}</b>{rows(x.rows.filter(([a]) => a !== "Files"))}{x.rows.some(([a]) => a === "Files") && <div className="mt-1.5 flex flex-wrap gap-1.5">{files === null ? <span className="text-[14px] text-ink-3">Loading files…</span> : mine.length ? mine.map((f) => <a key={f.name} href={f.url} className="inline-flex min-h-[34px] max-w-full items-center gap-1.5 rounded-lg bg-white px-2.5 text-[14px] font-semibold text-[#1238c4] ring-1 ring-[#b9c8ea] hover:bg-mist"><FileDown className="h-4 w-4 shrink-0" /><span className="truncate">{f.name.replace(/^\d-\d-/, "")}</span></a>) : <span className="text-[14px] text-[#b45309]">The customer&apos;s file didn&apos;t upload. Ask for it on WhatsApp.</span>}</div>}</div>; })}
      <div className="mt-1.5">{rows(tail)}</div>
      {o.notes && <p className="mt-1.5 whitespace-pre-line text-[14.5px]"><b>Additional requirements:</b> {o.notes}</p>}
    </section>
  );
}
