"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { Box, CalendarDays, Copy, Download, Eye, EyeOff, Globe, Lock, LockOpen, Pencil, Plus, RotateCcw, Search, Trash2, Upload, Users, type LucideIcon, ChevronDown } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAdmin, useSeesPoints } from "@/lib/adminStore";
import { num } from "@/lib/format";
import { blankClient, clientsCSV, clientsFromCSV, days, loadClients, saveClient, type Client, type ClientProduct } from "@/lib/clients";
import { NavyTable, PageHead, Stats } from "@/components/admin/ui";
import ClientEditor from "@/components/admin/ClientEditor";
import WebsiteClients from "@/components/admin/WebsiteClients";
import { Bottle, Call, Cart, Cup, Letter, Lorry, Office, Padlock, People, Person as PersonIcon, Pin, Plant, Shop } from "@/components/admin/icons";

const TONES = ["bg-[#dbe7ff] text-[#123f9c]", "bg-[#ecd9fb] text-[#6b1fa3]", "bg-[#d5f3df] text-[#0d6b3c]", "bg-[#ffe3c2] text-[#94480a]", "bg-[#ffd9ea] text-[#a3165c]", "bg-[#d3f1f5] text-[#0c626e]"];
const tone = (s: string) => TONES[/flexo/i.test(s) ? 0 : /die/i.test(s) ? 1 : /lamin/i.test(s) ? 2 : /label/i.test(s) ? 3 : /digital/i.test(s) ? 4 : [...s].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length];
const catIcon = (s?: string | null): LucideIcon => (/bak/i.test(s || "") ? Shop : /coffee|bever/i.test(s || "") ? Cup : /retail|super|shop/i.test(s || "") ? Cart : /deterg|clean|fmcg/i.test(s || "") ? Bottle : Office);
const catTone = (s?: string | null) => (/bak/i.test(s || "") ? "text-[#f08a1c]" : /coffee|bever/i.test(s || "") ? "text-[#7a3f1d]" : /retail|super|shop/i.test(s || "") ? "text-[#0b2f86]" : "text-[#1d74e8]");
const uniq = (l: (string | null | undefined)[]) => [...new Set(l.map((x) => x?.trim()).filter(Boolean) as string[])].sort();
const kes = (n: number) => n.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const price = (p: ClientProduct) => (p.price == null || p.price === "" ? "—" : `${kes(Number(p.price))} / ${p.unit}`);
const LOCK_AFTER = 5 * 60_000;

function Line({ icon: I, href, children }: { icon: LucideIcon; href?: string; children: React.ReactNode }) {
  const body = <><I className="mt-px h-4 w-4 shrink-0 text-[#123a94]" /><span className="min-w-0 break-words [overflow-wrap:anywhere]">{children}</span></>;
  return href ? <a href={href} className="flex gap-2 hover:text-[#1d4fc4]">{body}</a> : <span className="flex gap-2">{body}</span>;
}
const Person = ({ c }: { c: Client }) => (
  <div className="space-y-0.5 cust-lines text-[13.5px] leading-snug 2xl:text-[14.5px]">
    <div className="flex items-center gap-1.5 cust-name text-[16px] font-bold"><PersonIcon className="-ml-0.5 h-5 w-5 shrink-0 text-[#012056]" />{c.name}</div>
    {c.phone && <Line icon={Call} href={`tel:${c.phone}`}>{c.phone}</Line>}
    {c.email && <Line icon={Letter} href={`mailto:${c.email}`}>{c.email}</Line>}
  </div>
);
const Company = ({ c }: { c: Client }) => {
  const I = catIcon(c.category);
  if (![c.company, c.category, c.location, c.company_phone, c.company_email].some(Boolean)) return <span className="text-ink-3">—</span>;
  return (
    <div className="flex gap-1.5 cust-lines text-[13.5px] leading-snug 2xl:text-[14.5px]"><I className={`h-7 w-7 shrink-0 ${catTone(c.category)}`} />
      <div className="min-w-0 space-y-0.5">
        {c.company && <div className="cust-name text-[16px] font-bold leading-tight">{c.company}</div>}
        {c.category && <span className="inline-block rounded-md bg-[#ffd84a] px-2 py-px text-[12px] font-semibold text-[#0b1d45]">{c.category}</span>}
        {c.location && <Line icon={Pin}>{c.location}</Line>}
        {c.company_phone && <Line icon={Call} href={`tel:${c.company_phone}`}>{c.company_phone}</Line>}
        {c.company_email && <Line icon={Letter} href={`mailto:${c.company_email}`}>{c.company_email}</Line>}
      </div>
    </div>
  );
};
const Pic = ({ p }: { p: ClientProduct }) => <span className="grid h-10 w-11 shrink-0 place-items-center overflow-hidden rounded-md bg-mist text-ink-3 xl:h-9 xl:w-10">{p.image_url ? <img src={p.image_url} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Box className="h-5 w-5" />}</span>;
const Point = ({ p }: { p: ClientProduct }) => (p.manufacturing_point ? <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 text-[12px] font-semibold ${tone(p.manufacturing_point)}`}><Plant className="h-4 w-4 shrink-0" />{p.manufacturing_point}</span> : <span className="text-ink-3">—</span>);

export default function Customers() {
  const orders = useAdmin((s) => s.orders), sees = useSeesPoints();
  const [tab, setTab] = useState<"db" | "web">("db");
  const [list, setList] = useState<Client[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [f, setF] = useState({ q: "", loc: "", prod: "", point: "", cat: "" });
  const [show, setShow] = useState(50);
  const [edit, setEdit] = useState<Client | null>(null);
  const [importing, setImporting] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  // Production cost: kept only in this page's memory, and dropped after five minutes.
  const [costs, setCosts] = useState<Record<string, number> | null>(null);
  const [pass, setPass] = useState<string | null>(null);
  const [status, setStatus] = useState<"unset" | "set" | null>(null);
  const [pop, setPop] = useState<{ x: number; y: number } | null>(null);
  const [word, setWord] = useState("");
  const [see, setSee] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = () => { setCosts(null); setPass(null); setWord(""); };
  useEffect(() => { if (!pass || edit) return; const t = setTimeout(lock, LOCK_AFTER); return () => clearTimeout(t); }, [pass, edit]);

  const load = () => loadClients().then((l) => { setList(l); setFailed(false); }).catch(() => setFailed(true));
  const refresh = async () => { await load(); if (pass) { const { data } = await supabase.rpc("vb_cost_view", { p_password: pass }); if (data?.status === "ok") setCosts(data.costs); else lock(); } };
  useEffect(() => { load(); supabase.rpc("vb_cost_status").then(({ data }) => setStatus(data)); if (new URLSearchParams(window.location.search).has("add")) setEdit(blankClient()); const find = new URLSearchParams(window.location.search).get("q"); if (find) setF((x) => ({ ...x, q: find })); }, []);

  const opt = useMemo(() => ({ loc: uniq((list || []).map((c) => c.location)), cat: uniq((list || []).map((c) => c.category)), prod: uniq((list || []).flatMap((c) => c.products.map((p) => p.name))), point: uniq((list || []).flatMap((c) => c.products.map((p) => p.manufacturing_point))) }), [list]);
  const rows = useMemo(() => {
    const t = f.q.trim().toLowerCase();
    return (list || []).filter((c) => (!f.loc || c.location?.trim() === f.loc) && (!f.cat || c.category?.trim() === f.cat) && (!f.prod || c.products.some((p) => p.name.trim() === f.prod)) && (!f.point || c.products.some((p) => p.manufacturing_point?.trim() === f.point))
      && (!t || [c.name, c.company, c.phone, c.email, c.company_phone, c.company_email, c.location, ...c.products.map((p) => p.name)].some((v) => v?.toLowerCase().includes(t))));
  }, [list, f]);
  const stats = useMemo(() => {
    const ps = (list || []).flatMap((c) => c.products), timed = ps.filter((p) => p.days_min != null || p.days_max != null);
    const avg = (g: (p: ClientProduct) => number) => Math.round(timed.reduce((a, p) => a + g(p), 0) / timed.length);
    const a = timed.length ? avg((p) => Number(p.days_min ?? p.days_max)) : 0, b = timed.length ? avg((p) => Number(p.days_max ?? p.days_min)) : 0;
    return [
      { icon: People, label: "Total Customers", value: list ? num(list.length) : "…" },
      { icon: Box, label: "Total Products", value: list ? num(ps.length) : "…" },
      ...(sees ? [{ icon: Plant, label: "Manufacturing Points", value: list ? num(opt.point.length) : "…" }] : []),
      { icon: Lorry, label: "Active Orders", value: orders ? num(orders.filter((o) => !["delivered", "completed", "cancelled"].includes(o.status)).length) : "…" },
      { icon: CalendarDays, label: "Avg. Delivery Time", value: !timed.length ? "—" : a === b ? `${a} Days` : `${a} – ${b} Days` },
    ];
  }, [list, orders, opt.point.length, sees]);

  const openLock = (e: React.MouseEvent) => { if (costs) return lock(); const r = e.currentTarget.getBoundingClientRect(); setWord(""); setPop({ x: Math.max(12, Math.min(r.left, window.innerWidth - 246)), y: Math.min(r.bottom + 8, window.innerHeight - 210) }); };
  async function unlock(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    try {
      if (status === "unset") {
        const { data, error } = await supabase.rpc("vb_cost_set_password", { p_new: word });
        if (error) throw error;
        if (data !== "ok") throw new Error("A password is already set");
        setStatus("set");
      }
      const { data, error } = await supabase.rpc("vb_cost_view", { p_password: word });
      if (error) throw error;
      if (data.status === "locked") throw new Error("Too many wrong tries. Wait 10 minutes.");
      if (data.status !== "ok") throw new Error("Wrong password");
      setCosts(data.costs); setPass(word); setPop(null); setWord("");
    } catch (x: any) { toast.error(x.message || "Couldn't unlock"); }
    setBusy(false);
  }

  const withCosts = (c: Client, copy = false): Client => ({ ...c, products: c.products.map(({ id, ...p }) => ({ ...p, ...(copy ? {} : { id }), ...(costs && id ? { cost: costs[id] ?? "" } : {}) })), ...(copy ? { id: undefined } : {}) });
  async function remove(c: Client) {
    if (!confirm(`Delete ${c.name}${c.company ? ` (${c.company})` : ""} and ${c.products.length} product${c.products.length === 1 ? "" : "s"}? This can't be undone.`)) return;
    const { error, data } = await supabase.from("vb_clients").delete().eq("id", c.id!).select("id");
    if (error || !data?.length) return toast.error(error?.message || "Couldn't delete");
    toast.success("Customer deleted"); load();
  }
  function exportCSV() {
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([clientsCSV(rows, costs, sees)], { type: "text/csv;charset=utf-8" }));
    a.download = `vbrand-customers-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function importCSV(fl?: File) {
    if (file.current) file.current.value = "";
    if (!fl || !list) return;
    try {
      const have = new Set(list.map((c) => `${c.name}|${c.company || ""}`.toLowerCase()));
      const all = clientsFromCSV(await fl.text()), fresh = all.filter((c) => !have.has(`${c.name}|${c.company || ""}`.toLowerCase()));
      if (!fresh.length) return toast(all.length ? "Everyone in this file is already in the database" : "No customers found in this file");
      if (!confirm(`Add ${fresh.length} customer${fresh.length === 1 ? "" : "s"}?${all.length - fresh.length ? ` ${all.length - fresh.length} already in the database will be skipped.` : ""}`)) return;
      let done = 0; const bad: string[] = [];
      for (const c of fresh) { setImporting(`${done + 1} of ${fresh.length}`); try { await saveClient(c, null); } catch { bad.push(c.name); } done++; }
      if (bad.length) toast.error(`${bad.length} not added: ${bad.slice(0, 3).join(", ")}${bad.length > 3 ? "…" : ""}`, { duration: 8000 });
      if (bad.length < fresh.length) toast.success(`${fresh.length - bad.length} added`);
      load();
    } catch (e: any) { toast.error(e.message || "Couldn't read this file"); }
    setImporting(null);
  }

  const Cost = ({ p }: { p: ClientProduct }) => costs ? <span className="font-semibold tabular">{p.id && costs[p.id] != null ? kes(Number(costs[p.id])) : "—"}</span> : <button onClick={openLock} className="relative grid h-7 w-[72px] place-items-center rounded-md" aria-label="Unlock production cost"><span aria-hidden className="absolute inset-x-1 inset-y-1.5 rounded bg-[#c9d3e8] blur-[5px]" /><Padlock className="relative h-[18px] w-[18px] text-[#2a2f3c]" /></button>;
  const Actions = ({ c }: { c: Client }) => (
    <div className="cust-act flex gap-1.5">
      {([[Pencil, "Edit", () => setEdit(withCosts(c)), "text-[#1d4fc4]"], [Copy, "Duplicate", () => setEdit(withCosts(c, true)), "text-[#1d4fc4]"], [Trash2, "Delete", () => remove(c), "text-bad"]] as const).map(([I, l, on, cl]) => <button key={l} onClick={on} title={l} aria-label={`${l} ${c.name}`} className={`grid h-9 w-9 place-items-center rounded-md bg-white ring-1 ring-current transition hover:bg-mist xl:h-7 xl:w-7 ${cl}`}><I className="h-4 w-4" /></button>)}
    </div>
  );
  const select = (k: "loc" | "prod" | "point" | "cat", all: string) => <select className="input !min-h-[44px] !text-[14px] lg:!min-h-[38px] lg:!pl-3 lg:!text-[13.5px] lg:font-medium" aria-label={all} value={f[k]} onChange={(e) => { setF({ ...f, [k]: e.target.value }); setShow(50); }}><option value="">{all}</option>{opt[k].map((o) => <option key={o}>{o}</option>)}</select>;
  const th = "px-2 py-2 text-left text-[12.5px] font-semibold leading-tight 2xl:text-[14px]";

  return (
    <div className="space-y-2.5">
      <PageHead icon={People} title="Customer Database" sub="Manage customers, companies, products, pricing, manufacturing and delivery.">
        <button className="btn btn-primary" onClick={() => setEdit(blankClient())}><Plus className="h-4 w-4" /> Add Customer</button>
        <button className="btn btn-out" onClick={exportCSV} disabled={!rows.length}><Download className="h-4 w-4" /> Export</button>
        <button className="btn btn-out" onClick={() => file.current?.click()} disabled={!list || !!importing}><Upload className="h-4 w-4" /> {importing || "Import"}</button>
      </PageHead>
      <input ref={file} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => importCSV(e.target.files?.[0])} />
      <Stats items={stats} />

      {tab === "web" ? <WebsiteClients onAdd={(c) => setEdit(blankClient(c))} /> : (<>
        <div className={`grid grid-cols-2 gap-2 ${sees ? "lg:grid-cols-[2.1fr_.85fr_.85fr_1.25fr_.95fr_auto]" : "lg:grid-cols-[2.1fr_1fr_1fr_1fr_auto]"} lg:[&_.btn]:min-h-[38px] lg:[&_.btn]:text-[14px]`}>
          <label className="relative col-span-2 block lg:col-span-1"><Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-3" /><input className="input !pl-10 !text-[14px] lg:!min-h-[38px]" value={f.q} onChange={(e) => { setF({ ...f, q: e.target.value }); setShow(50); }} placeholder="Search by Name, Company, Contact or Product…" /></label>
          {select("loc", "All Locations")}{select("prod", "All Products")}{sees && select("point", "All Manufacturing Points")}{select("cat", "All Customers")}
          <button className="btn btn-out max-lg:col-span-2" onClick={() => setF({ q: "", loc: "", prod: "", point: "", cat: "" })}><RotateCcw className="h-4 w-4" /> Reset</button>
        </div>

        {failed ? <div className="rounded-xl bg-white p-8 text-center ring-1 ring-line">Couldn&apos;t load customers. <button className="font-semibold text-[#1d4fc4]" onClick={load}>Try again</button></div>
          : list === null ? <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="skel h-24 rounded-xl" />)}</div>
          : !rows.length ? <NavyTable head={["#", "Customer Name", "Company", "Products", "Price (KES)", "Production Cost", ...(sees ? ["Manufacturing Point"] : []), "Est. Delivery", "Actions"]}
              empty={list.length ? "No customers match." : <><p className="text-[16px] font-semibold text-ink">No customers yet</p><p>Add them one by one, or bring in a whole list from a spreadsheet with Import.</p><button className="btn btn-primary mt-4" onClick={() => setEdit(blankClient())}><Plus className="h-4 w-4" /> Add Customer</button></>} /> : (<>
          <div className="hidden overflow-x-auto rounded-xl bg-white ring-1 ring-line xl:block">
            <table className="cust-t w-full min-w-[1040px] border-collapse text-[13.5px] 2xl:text-[15px]">
              <thead className="bg-[#012056] text-white"><tr>
                <th className={`${th} text-center`}>#</th><th className={`${th} border-l border-white/20`}>Customer Name</th><th className={`${th} border-l border-white/20 whitespace-nowrap`}>Company<span className="block text-[11.5px] font-normal text-white/75">(Details, Location &amp; Contact)</span></th><th className={`${th} border-l border-white/20`}>Products (Multiple)</th><th className={`${th} border-l border-white/20 whitespace-nowrap`}>Price (KES)</th>
                <th className="border-l border-white/20 bg-[#00133a] p-0"><button onClick={openLock} className="flex h-full items-center gap-1.5 whitespace-nowrap px-2 py-2.5 text-left text-[12.5px] font-semibold leading-tight text-[#fec300] hover:bg-white/10" aria-label={costs ? "Lock production cost" : "Unlock production cost"}>{costs ? <LockOpen className="h-4 w-4 shrink-0" /> : <Padlock className="h-4 w-4 shrink-0" />}Production Cost</button></th>
                {sees && <th className={`${th} border-l border-white/20`}>Manufacturing<br />Point</th>}<th className={`${th} border-l border-white/20 whitespace-nowrap text-center`}>Est. Delivery<br />(Days)</th><th className={`${th} border-l border-white/20 text-center`}>Actions</th></tr></thead>
              {rows.slice(0, show).map((c, i) => {
                const ps: (ClientProduct | null)[] = c.products.length ? c.products : [null], n = ps.length;
                const td = "border-t border-line px-2 py-1 align-middle";
                return <tbody key={c.id} className="border-t-2 border-[#c9d5ee]">{ps.map((p, k) => (
                  <tr key={p?.id || k}>
                    {k === 0 && <><td rowSpan={n} className={`${td} text-center font-bold`}>{i + 1}</td><td rowSpan={n} className={`${td} border-l`}><Person c={c} /></td><td rowSpan={n} className={`${td} border-l`}><Company c={c} /></td></>}
                    <td className={`${td} border-l`}>{p ? <span className="flex items-center gap-2"><Pic p={p} /><button onClick={() => setEdit(withCosts(c))} title={`Edit ${p.name}`} className="flex min-w-0 flex-1 items-center justify-between gap-1 rounded-md bg-white px-1.5 py-1 2xl:min-w-[190px] text-left leading-tight ring-1 ring-line hover:ring-[#1d4fc4]">{p.name}<ChevronDown className="h-3.5 w-3.5 shrink-0" /></button></span> : <span className="text-ink-3">No products yet</span>}</td>
                    <td className={`${td} whitespace-nowrap border-l tabular`}>{p && price(p)}</td><td className={`${td} border-l`}>{p && <Cost p={p} />}</td>{sees && <td className={`${td} border-l`}>{p && <Point p={p} />}</td>}<td className={`${td} whitespace-nowrap border-l text-center tabular`}>{p && days(p)}</td>
                    {k === 0 && <td rowSpan={n} className={`${td} border-l [&>div]:justify-center`}><Actions c={c} /></td>}
                  </tr>))}</tbody>;
              })}
            </table>
          </div>

          <div className="space-y-3 xl:hidden">
            <button onClick={openLock} className="btn btn-ink w-full">{costs ? <><LockOpen className="h-4 w-4" /> Lock production cost</> : <><Lock className="h-4 w-4" /> View production cost</>}</button>
            <div className="grid gap-3 md:grid-cols-2">
              {rows.slice(0, show).map((c) => (
                <article key={c.id} className="rounded-xl bg-white p-4 ring-1 ring-line">
                  <div className="grid gap-3"><Person c={c} /><div className="border-t border-line pt-3"><Company c={c} /></div></div>
                  <ul className="mt-3 space-y-2">{c.products.map((p) => (
                    <li key={p.id} className="rounded-lg bg-mist p-2.5 text-[13px]"><div className="flex items-center gap-2.5"><Pic p={p} /><div className="min-w-0 flex-1"><div className="font-semibold leading-tight">{p.name}</div><div className="tabular">{p.price == null ? "No price" : `KES ${price(p)}`}</div></div></div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">{sees && <Point p={p} />}<span className="tabular">{days(p)}</span>{costs && <span className="ml-auto">Cost <Cost p={p} /></span>}</div></li>))}</ul>
                  <div className="mt-3"><Actions c={c} /></div>
                </article>))}
            </div>
          </div>
          {rows.length > show && <button className="btn btn-out w-full" onClick={() => setShow(show + 50)}>Show more ({num(rows.length - show)} left)</button>}
        </>)}
      </>)}

      <button onClick={() => setTab(tab === "db" ? "web" : "db")} className="btn btn-out">{tab === "db" ? <><Globe className="h-4 w-4" /> See website sign-ups</> : <><Users className="h-4 w-4" /> Back to the customer database</>}</button>

      {pop && (
        <div className="fixed inset-0 z-[70]" onClick={() => setPop(null)}>
          <form onSubmit={unlock} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.key === "Escape" && setPop(null)} style={{ left: pop.x, top: pop.y }} className="absolute w-[230px] space-y-2.5 rounded-xl bg-white p-3.5 shadow-[0_18px_40px_-12px_rgba(1,32,86,.55)] ring-1 ring-line">
            <div className="flex items-center gap-2 text-[14px] font-semibold"><Padlock className="h-4 w-4" /> {status === "unset" ? "Set the cost password" : "View Production Cost"}</div>
            {status === "unset" && <p className="text-[12.5px] leading-snug text-ink-3">Owner only. Choose a password of 6 or more characters. Staff need it to see production cost.</p>}
            <span className="relative block"><input autoFocus className="input !pr-11" type={see ? "text" : "password"} autoComplete="off" value={word} onChange={(e) => setWord(e.target.value)} aria-label="Production cost password" /><button type="button" onClick={() => setSee(!see)} className="absolute right-1 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center text-ink-3" aria-label={see ? "Hide password" : "Show password"}>{see ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></span>
            <button className="btn btn-primary w-full" disabled={busy || !word}>{busy ? "Checking…" : status === "unset" ? "Save and unlock" : "Unlock"}</button>
          </form>
        </div>
      )}
      {edit && <ClientEditor value={edit} points={opt.point} password={pass} onClose={() => setEdit(null)} onSaved={refresh} />}
    </div>
  );
}
