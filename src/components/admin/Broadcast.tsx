"use client";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Download, MessageCircle, Search, Users } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { num, waLink } from "@/lib/format";
import { saveCSV, shortDate } from "@/lib/ops";

export type Contact = { tail: string; phone: string; name: string | null; business: string | null; source: string; requests: number; last_at: string; opt_out: boolean };
export async function loadContacts() {
  const out: Contact[] = [];
  for (let at = 0; ; at += 1000) {
    const { data, error } = await supabase.rpc("vb_broadcast_list").order("last_at", { ascending: false }).range(at, at + 999);
    if (error) throw error;
    out.push(...((data as Contact[]) || [])); if ((data?.length || 0) < 1000) return out;
  }
}
const PER = 25;

/** Everyone a broadcast reaches: all who ever asked for a quotation, with customers and website accounts. */
export default function Broadcast({ list, failed, message, onChange, onRetry }: { list: Contact[] | null; failed: boolean; message: string; onChange: (l: Contact[]) => void; onRetry: () => void }) {
  const [q, setQ] = useState(""), [from, setFrom] = useState(""), [show, setShow] = useState(PER), [busy, setBusy] = useState("");
  useEffect(() => setShow(PER), [q, from]);
  const rows = useMemo(() => { const t = q.trim().toLowerCase(); return (list || []).filter((c) => (!from || c.source === from) && (!t || [c.name, c.business, c.phone].some((x) => x?.toLowerCase().includes(t)))); }, [list, q, from]);
  const kinds = ["Quotation", "Customer", "Website account"], count = (k: string) => (list || []).filter((c) => c.source === k).length;
  async function stop(c: Contact) {
    setBusy(c.tail); const { error } = await supabase.rpc("vb_contact_stop", { p_tail: c.tail, p_stop: !c.opt_out }); setBusy("");
    if (error) return toast.error(error.message);
    onChange(list!.map((x) => (x.tail === c.tail ? { ...x, opt_out: !c.opt_out } : x))); toast.success(c.opt_out ? `${c.name || c.phone} is back on the list` : `${c.name || c.phone} won't get broadcasts`);
  }
  const toggle = (c: Contact) => <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-[14.5px]"><input type="checkbox" className="h-5 w-5 accent-[#1450f0]" disabled={busy === c.tail} checked={!c.opt_out} onChange={() => stop(c)} aria-label={`Send broadcasts to ${c.name || c.phone}`} />{c.opt_out ? "Off" : "On"}</label>;
  const chat = (c: Contact) => { const text = message.trim() && `Hello ${c.name?.split(" ")[0] || "there"}, ${message.trim()}`; return <a className="btn btn-out btn-sm" href={waLink(c.phone, text || undefined) || "#"} target="_blank" rel="noreferrer" title={text ? "Opens WhatsApp with your message typed in" : "Opens the chat"}><MessageCircle className="h-4 w-4 text-[#0b7a36]" /> Message</a>; };
  const tag = (c: Contact) => <span className={`whitespace-nowrap rounded-md px-2 py-0.5 text-[13px] font-semibold ${c.source === "Quotation" ? "bg-[#ffe184] text-[#3d2a00]" : c.source === "Customer" ? "bg-[#c9f2cc] text-[#0b4a17]" : "bg-[#d3e1ff] text-[#0b2f86]"}`}>{c.source}{c.requests > 1 ? ` × ${c.requests}` : ""}</span>;
  return (
    <section className="rounded-xl bg-white p-4 ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)] lg:p-5" aria-label="Broadcast list">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-[17px] font-bold"><Users className="h-5 w-5 text-blue" /> Broadcast list{list && ` (${num(list.length)})`}</h2>
        <button className="btn btn-out btn-sm" disabled={!rows.length} onClick={() => saveCSV("vbrand-contacts", [["Name", "Business", "WhatsApp", "From", "Quotations", "Last Contact", "Broadcasts"], ...rows.map((c) => [c.name, c.business, c.phone, c.source, c.requests, c.last_at.slice(0, 10), c.opt_out ? "Off" : "On"])])}><Download className="h-4 w-4" /> Export</button></div>
      <p className="mt-1 text-[14.5px] text-ink-3">Everyone who asks for a quotation is added here on their own, along with customers and website accounts.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_220px]"><label className="relative block"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" /><input type="search" className="input !pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, business or number" aria-label="Search contacts" /></label>
        <select className="input" aria-label="Where they came from" value={from} onChange={(e) => setFrom(e.target.value)}><option value="">All contacts</option>{kinds.map((k) => <option key={k} value={k}>{k}s ({num(count(k))})</option>)}</select></div>
      {failed ? <p className="py-8 text-center">Couldn&apos;t load the list. <button className="font-semibold text-[#1d4fc4]" onClick={onRetry}>Try again</button></p> : !list ? <div className="skel mt-3 h-32 rounded-lg" /> : !rows.length ? <p className="py-8 text-center text-[15px] text-ink-3">{list.length ? "No contacts match." : "No contacts yet. The first person to ask for a quotation will show here."}</p> : <>
        <div className="mt-3 hidden overflow-x-auto rounded-lg ring-1 ring-line md:block"><table className="w-full min-w-[640px] text-[15px]"><thead className="bg-[#012056] text-left text-white"><tr>{["Name", "Business", "WhatsApp", "From", "Last Contact", "Broadcasts", ""].map((h, i) => <th key={i} className="px-3 py-2 text-[14px] font-semibold" aria-label={h || "Message"}>{h}</th>)}</tr></thead>
          <tbody>{rows.slice(0, show).map((c) => <tr key={c.tail} className="border-t border-line"><td className="px-3 py-1.5 font-semibold">{c.name || "—"}</td><td className="px-3 py-1.5">{c.business || "—"}</td><td className="whitespace-nowrap px-3 py-1.5 tabular">{c.phone}</td><td className="px-3 py-1.5">{tag(c)}</td><td className="whitespace-nowrap px-3 py-1.5">{shortDate(c.last_at)}</td><td className="px-3 py-1.5">{toggle(c)}</td><td className="px-3 py-1.5 text-right">{chat(c)}</td></tr>)}</tbody></table></div>
        <ul className="mt-3 grid gap-2 md:hidden">{rows.slice(0, show).map((c) => <li key={c.tail} className="rounded-lg p-3 text-[15px] ring-1 ring-line"><div className="flex items-start justify-between gap-2"><span className="min-w-0 leading-snug"><b className="block">{c.name || c.phone}</b>{c.business && <span className="block text-ink-2">{c.business}</span>}<span className="tabular text-ink-2">{c.phone}</span></span>{tag(c)}</div><div className="mt-2 flex items-center justify-between">{toggle(c)}{chat(c)}</div></li>)}</ul>
        {rows.length > show && <button className="btn btn-out mt-3 w-full" onClick={() => setShow(show + PER)}>Show more ({num(rows.length - show)} left)</button>}
      </>}
    </section>
  );
}
