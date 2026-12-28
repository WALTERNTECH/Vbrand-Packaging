"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { Camera, ChevronRight, Globe, Hash, Info as InfoIcon, Link2, Mail, Monitor, Pencil, Phone, SlidersHorizontal, type LucideIcon } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useSeesPoints } from "@/lib/adminStore";
import { PLANTS } from "@/lib/ops";
import type { Settings } from "@/lib/types";
import { clearCache, countBackup, exportList, EXPORTS, makeBackup, readBackup, restoreBackup, type Backup } from "@/lib/backup";
import { Sheet, Spinner } from "@/components/ui";
import { BellSolid, Broom, Case, CloudDown, CloudUp, Crate, Doc, Lorry, Office, People, Pin, Plant, Shield, Stack, TrayUp } from "@/components/admin/icons";

/* The Settings front page and its cards, from the client's design (26 Dec 2026). */
export type Put = (p: Partial<Settings>, done?: string) => Promise<boolean>;
export type Part = { s: Settings; put: Put };
export const SCARD = "min-w-0 rounded-xl bg-white px-3.5 py-3 ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)]";
export const Head = ({ icon: I, children }: { icon: LucideIcon; children: ReactNode }) => <h2 className="flex items-center gap-2.5 text-[18px] font-bold text-[#0b1d45] 2xl:text-[21px]"><I className="h-6 w-6 shrink-0 text-[#012056]" />{children}</h2>;
export const Info = ({ children }: { children: string }) => <button type="button" title={children} aria-label={`About this: ${children}`} onClick={() => toast(children, { duration: 6000 })} className="ml-1 inline-grid h-5 w-5 place-items-center align-[-4px] text-[#33446b] hover:text-[#1450d8]"><InfoIcon className="h-4 w-4" /></button>;
const SMALL = "min-h-[34px] rounded-lg bg-white px-4 text-[15px] font-semibold text-[#0b1d45] ring-1 ring-[#b9c5de] transition hover:bg-mist hover:ring-[#1d4fc4] disabled:opacity-50";

export function Toggle({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-[25px] w-[48px] shrink-0 rounded-full text-[10px] font-semibold text-white transition ${on ? "bg-[#1450f0]" : "bg-[#a9b0bf]"}`}>
      <span className={`absolute top-1/2 -translate-y-1/2 ${on ? "left-[7px] opacity-70" : "right-[6px] opacity-80"}`}>{on ? "ON" : "OFF"}</span>
      <span className={`absolute top-[3px] h-[19px] w-[19px] rounded-full bg-white shadow transition-all ${on ? "left-[26px]" : "left-[3px]"}`} />
    </button>
  );
}

const intl = (p?: string | null) => { const d = (p || "").replace(/\D/g, "").replace(/^0/, "254"); return /^254\d{9}$/.test(d) ? `+254 ${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9)}` : p || "—"; };
export function LogoPick({ s, put }: Part) {
  const pick = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(false);
  async function upload(f?: File) {
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return toast.error("Choose a PNG, JPG or WebP picture");
    if (f.size > 3e6) return toast.error("Choose a picture under 3 MB");
    setBusy(true);
    const path = `brand/logo-${Date.now()}.${f.type.split("/")[1].replace("jpeg", "jpg")}`;
    const { error } = await supabase.storage.from("vb-assets").upload(path, f, { contentType: f.type, cacheControl: "31536000" });
    if (error) toast.error(error.message); else await put({ logo_url: supabase.storage.from("vb-assets").getPublicUrl(path).data.publicUrl }, "Logo changed on the website and invoices");
    setBusy(false);
  }
  return (
    <div className="flex flex-col items-center">
      <img src={s.logo_url || "/media/brand/logo-2.webp"} alt="Company logo" className="h-auto max-h-[120px] w-full max-w-[210px] object-contain" />
      <input ref={pick} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
      <button type="button" className={`${SMALL} mt-3 flex w-full max-w-[200px] items-center justify-center gap-2`} disabled={busy} onClick={() => pick.current?.click()}>{busy ? <Spinner /> : <Camera className="h-5 w-5 fill-[#012056] text-white" />} Change Logo</button>
      {s.logo_url && <button type="button" className="mt-2 text-[13px] text-ink-3 underline" onClick={() => put({ logo_url: null }, "Original logo is back")}>Use the original logo</button>}
    </div>
  );
}
function Company({ s, put, go }: Part & { go: (t: string) => void }) {
  const rows: [string, ReactNode, LucideIcon?][] = [["Company Name", s.business_name], ["Business Type", s.business_type], ["Phone", intl(s.phone), Phone], ["Email", s.public_email || s.support_email, Mail], ["Address", s.address, Pin], ["Website", s.website || window.location.host, Globe]];
  return (
    <section className={SCARD}>
      <Head icon={Office}>Company Profile</Head>
      <div className="mt-2 grid items-center gap-x-6 gap-y-4 sm:grid-cols-[minmax(150px,200px)_1fr]">
        <LogoPick s={s} put={put} />
        <dl className="min-w-0 text-[15px] 2xl:text-[16.5px]">{rows.map(([k, v, I], i) => (
          <div key={k} className="grid min-h-[36px] grid-cols-[104px_1fr] items-center gap-2 border-b border-line py-1 last:border-0 2xl:grid-cols-[122px_1fr]">
            <dt className="font-medium">{k}</dt>
            <dd className="flex min-w-0 items-center gap-2.5 font-medium">{I && <I className={`h-[18px] w-[18px] shrink-0 text-[#012056] ${I === Phone ? "fill-[#012056]" : ""}`} />}<span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{v || "—"}</span>{!i && <button className="flex min-h-[30px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-[14.5px] font-semibold ring-1 ring-[#b9c5de] hover:bg-mist" onClick={() => go("company")}><Pencil className="h-4 w-4 fill-[#012056]" /> Edit</button>}</dd>
          </div>))}</dl>
      </div>
    </section>
  );
}

const CURRENCIES = [["KES", "KES – Kenyan Shilling (KSh)"], ["UGX", "UGX – Ugandan Shilling"], ["TZS", "TZS – Tanzanian Shilling"], ["RWF", "RWF – Rwandan Franc"], ["USD", "USD – US Dollar"]];
export function Config({ s, put }: Part) {
  const sees = useSeesPoints();
  const row = (label: ReactNode, name: string, value: string, opts: string[][], save: (v: string) => void) => (
    <div className="grid items-center gap-x-3 gap-y-1 min-[430px]:grid-cols-[minmax(124px,.62fr)_1fr]"><span className="text-[15px] font-semibold 2xl:text-[16.5px]">{label}</span>
      <select aria-label={name} className="input !min-h-[36px] !rounded-lg !py-1 !text-[15px] font-medium" value={value} onChange={(e) => save(e.target.value)}>{(opts.some(([v]) => v === value) ? opts : [[value, value], ...opts]).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>);
  const vat = Number(s.vat_rate ?? 16), tot = Number(s.tot_rate || 0);
  return (
    <section className={SCARD}>
      <Head icon={Case}>Business Configuration</Head>
      <div className="mt-3 space-y-2">
        {row("Currency", "Currency", s.currency, CURRENCIES, (v) => { if (confirm(`Show ${v} everywhere? Amounts already entered are not converted.`)) put({ currency: v }); })}
        {row(<>Tax (VAT)<Info>Used on new quotations and invoices. Older ones keep the rate they were made with.</Info></>, "Tax (VAT)", String(vat), [["16", "16% (Kenya VAT)"], ["8", "8%"], ["0", "No VAT"]], (v) => put({ vat_rate: Number(v) }))}
        {row("Turnover Tax (TOT)", "Turnover Tax (TOT)", String(tot), [["0", "Disabled"], ["3", "3% (Kenya TOT)"]], (v) => put({ tot_rate: Number(v) }, Number(v) ? "Turnover tax now shows in the Financial Report" : undefined))}
        {row(<>Financial Year<Info>Used for the year-to-date totals in Accounting and for This Year in Reports.</Info></>, "Financial Year", String(s.fy_start || 1), [["1", "Jan 1 – Dec 31"], ["4", "Apr 1 – Mar 31"], ["7", "Jul 1 – Jun 30"], ["10", "Oct 1 – Sep 30"]], (v) => put({ fy_start: Number(v) }))}
        {sees && row("Default Location", "Default Location", s.default_location || "Nairobi – Main Factory", ["Nairobi – Main Factory", ...PLANTS].map((p) => [p, p]), (v) => put({ default_location: v }))}
      </div>
      {vat > 0 && tot > 0 && <p className="mt-2.5 rounded-lg bg-[#fff6dc] px-3 py-2 text-[13.5px]">VAT and turnover tax are both on. Check with your accountant, since a business normally pays one of them.</p>}
    </section>
  );
}

const QUICK: [string, string, string, LucideIcon, string][] = [
  ["users", "Users & Access", "Add users, roles and permissions", People, "text-[#1450f0]"], ["templates", "Invoice Templates", "Customize invoices, quotes & DNs", Doc, "text-[#ff6a00]"],
  ["production", "Production Setup", "Define lines, machines and capacities", Plant, "text-[#1450f0]"], ["inventory", "Inventory Rules", "Reorder levels, units and stock alerts", Crate, "text-[#7a22e8]"],
  ["delivery", "Delivery & Logistics", "Delivery zones, fleet and lead times", Lorry, "text-[#12951f]"], ["integrations", "Integrations", "Connect MPesa, eTIMS, ERP, etc.", Link2, "-rotate-45 text-[#1450f0]"],
  ["notifications", "Notifications", "Email, SMS and system alerts", BellSolid, "text-[#ff3d14]"], ["backup", "Backup & Security", "Data backup, access and security", Shield, "text-[#12951f]"],
];
const Quick = ({ go }: { go: (t: string) => void }) => (
  <section className={`${SCARD} !p-2.5`}>
    <div className="px-1 pb-2 pt-0.5"><Head icon={SlidersHorizontal}>Quick Settings</Head></div>
    <div className="grid gap-2.5 min-[520px]:grid-cols-2 xl:grid-cols-4">{QUICK.map(([id, t, d, I, c]) => (
      <button key={id} onClick={() => go(id)} className="group flex items-center gap-3.5 rounded-xl bg-white px-3.5 py-2 text-left shadow-[0_4px_10px_-8px_rgba(1,32,86,.6)] ring-1 ring-[#c9d4ea] transition hover:-translate-y-0.5 hover:ring-[#1d4fc4]">
        <I className={`h-10 w-10 shrink-0 transition group-hover:scale-110 ${c}`} strokeWidth={2.6} />
        <span className="min-w-0 flex-1"><b className="block text-[16px] leading-tight 2xl:text-[17.5px]">{t}</b><span className="mt-0.5 block text-[14px] leading-tight 2xl:max-w-[150px] 2xl:text-[15.5px]">{d}</span></span>
        <ChevronRight className="h-5 w-5 shrink-0" strokeWidth={2.5} />
      </button>))}</div>
  </section>
);

export const useDark = () => {
  const [on, set] = useState(false);
  useEffect(() => { set(localStorage.getItem("vb-dark") === "1"); }, []);
  return [on, (v: boolean) => { set(v); localStorage.setItem("vb-dark", v ? "1" : "0"); document.documentElement.classList.toggle("vb-dark", v); }] as const;
};
export function Prefs({ s, put }: Part) {
  const [dark, setDark] = useDark();
  const rows: [string, string | null, boolean, (v: boolean) => void][] = [
    ["Auto-generate Order Numbers", "On: each new order takes the next number from Document Numbering. Off: staff type the number. Website orders always get one.", s.auto_numbers !== false, (v) => put({ auto_numbers: v })],
    ["Auto-deduct Inventory on Production", "When an order goes into production, the materials set for its product come out of stock. Set them under Inventory Settings.", s.auto_deduct !== false, (v) => put({ auto_deduct: v })],
    ["Low Stock Alerts", "Shows items at or below their reorder level on the bell and the Dashboard.", s.low_stock_alerts !== false, (v) => put({ low_stock_alerts: v })],
    ["Email/WhatsApp Notifications", "Order, payment and progress messages. Sign-in codes are always sent.", s.notifications_on !== false, (v) => put({ notifications_on: v, wa_enabled: v && !!s.wa_phone_number_id })],
    ["Dark Mode", null, dark, setDark],
  ];
  return (
    <section className={SCARD}>
      <Head icon={Monitor}>System Preferences</Head>
      <div className="mt-2">{rows.map(([l, i, on, f]) => <div key={l} className="flex min-h-[35px] items-center justify-between gap-2 border-b border-line py-1 text-[15px] font-medium last:border-0 2xl:text-[16px]"><span className="min-w-0 tracking-[-.01em]">{l}{i && <Info>{i}</Info>}</span><Toggle on={on} label={l} onChange={f} /></div>)}</div>
    </section>
  );
}

type Num = { doc: string; prefix: string; next: number };
const DOCS = [["quotation", "Quotation Prefix"], ["order", "Order Prefix"], ["production", "Production Order Prefix"], ["delivery", "Delivery Note Prefix"], ["invoice", "Invoice Prefix"]];
export function Numbering() {
  const [nums, setNums] = useState<Record<string, Num>>({}), [was, setWas] = useState<Record<string, Num>>({});
  const load = () => supabase.from("vb_numbers").select("*").then(({ data }) => { const m = Object.fromEntries(((data as Num[]) || []).map((n) => [n.doc, { ...n, next: Number(n.next) }])); setNums(m); setWas(m); });
  useEffect(() => { load(); }, []);
  async function save(doc: string) {
    const n = nums[doc], o = was[doc];
    if (!n || !o || (n.prefix === o.prefix && n.next === o.next)) return;
    if (!/^[A-Za-z0-9/-]{0,6}$/.test(n.prefix) || !(n.next >= 1 && n.next <= 999999)) { toast.error(n.next >= 1 ? "Use up to 6 letters, numbers or dashes" : "Enter the next number"); setNums({ ...nums, [doc]: o }); return; }
    const { error } = await supabase.from("vb_numbers").update({ prefix: n.prefix.toUpperCase(), next: n.next }).eq("doc", doc);
    if (error) { toast.error(error.message); setNums({ ...nums, [doc]: o }); return; }
    toast.success(`Next one will be ${n.prefix.toUpperCase()}${String(n.next).padStart(4, "0")}`); load();
  }
  const box = "input !min-h-[31px] !rounded-lg !px-2 !py-0.5 !text-[14.5px] 2xl:!px-2.5 2xl:!text-[15px] font-semibold";
  return (
    <section className={SCARD}>
      <Head icon={Hash}>Document Numbering</Head>
      <div className="mt-2">{DOCS.map(([d, l]) => { const n = nums[d]; return (
        <div key={d} className="grid min-h-[35px] grid-cols-[1fr_58px_auto_58px] items-center gap-2 border-b border-line py-0.5 text-[14px] 2xl:grid-cols-[1fr_66px_auto_66px] 2xl:text-[15px] font-medium last:border-0"><span className="min-w-0 leading-tight">{l}</span>
          <input aria-label={l} className={box} maxLength={6} value={n?.prefix ?? ""} disabled={!n} onChange={(e) => setNums({ ...nums, [d]: { ...n!, prefix: e.target.value } })} onBlur={() => save(d)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
          <span className="whitespace-nowrap">Next No.</span>
          <input aria-label={`${l}: next number`} className={`${box} text-center tabular`} inputMode="numeric" disabled={!n} value={n ? String(n.next || "").padStart(n === was[d] ? 4 : 0, "0") : ""} onChange={(e) => setNums({ ...nums, [d]: { ...n!, next: Number(e.target.value.replace(/\D/g, "").slice(0, 6)) } })} onBlur={() => save(d)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
        </div>); })}</div>
    </section>
  );
}

export function Data({ last, onDone }: { last?: string | null; onDone: () => void }) {
  const pick = useRef<HTMLInputElement>(null), [busy, setBusy] = useState(""), [back, setBack] = useState<Backup | null>(null), [exp, setExp] = useState(false);
  const run = async (k: string, f: () => Promise<void>) => { setBusy(k); try { await f(); } catch (e) { toast.error(e instanceof Error ? e.message : "That didn't work. Try again."); } setBusy(""); };
  const rows: [string, string, LucideIcon, string, () => void][] = [
    ["Backup Data Now", "Backup", CloudUp, "text-[#1450f0]", () => run("Backup", async () => { const n = await makeBackup(); toast.success(`Backup downloaded: ${n.toLocaleString("en-KE")} records`); onDone(); })],
    ["Restore from Backup", "Restore", CloudDown, "text-[#12951f]", () => pick.current?.click()],
    ["Clear System Cache", "Clear", Broom, "text-[#ff6a00]", () => run("Clear", async () => { await clearCache(); toast.success("Cleared. Loading a fresh copy…"); setTimeout(() => window.location.reload(), 900); })],
    ["Export System Data", "Export", TrayUp, "text-[#7a22e8]", () => setExp(true)],
  ];
  return (
    <section className={SCARD}>
      <Head icon={Stack}>Data &amp; Maintenance</Head>
      <div className="mt-2">{rows.map(([l, b, I, c, f]) => <div key={b} className="flex min-h-[43px] items-center gap-3 border-b border-line py-1 text-[15px] font-medium last:border-0 2xl:text-[16px]"><I className={`h-7 w-7 shrink-0 ${c}`} strokeWidth={2.3} /><span className="min-w-0 flex-1">{l}</span><button className={`${SMALL} w-[86px]`} disabled={!!busy} onClick={f}>{busy === b ? <Spinner className="mx-auto h-4 w-4" /> : b}</button></div>)}</div>
      {last && <p className="mt-1 text-[13px] text-ink-3">Last backup: {new Date(last).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}</p>}
      <input ref={pick} type="file" accept=".json,application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) run("Restore", async () => setBack(await readBackup(f))); }} />
      <Sheet open={!!back} onClose={() => !busy && setBack(null)} title="Restore from backup">
        {back && <div className="space-y-4 p-5 text-[15px]">
          <p>This backup was made on <b>{new Date(back.made_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</b> and holds <b>{countBackup(back).toLocaleString("en-KE")}</b> records.</p>
          <p>Records that are missing now will be added back. Everything already here stays as it is, and nothing is deleted.</p>
          <div className="flex gap-2"><button className="btn btn-primary flex-1" disabled={!!busy} onClick={() => run("Restore", async () => { const r = await restoreBackup(back); setBack(null); toast.success(r.added ? `${r.added} records added back` : "Nothing was missing"); if (r.skipped) toast.error(`${r.skipped} records could not be added back`); onDone(); })}>{busy && <Spinner />} Add back what is missing</button><button className="btn btn-out" disabled={!!busy} onClick={() => setBack(null)}>Cancel</button></div>
        </div>}
      </Sheet>
      <Sheet open={exp} onClose={() => setExp(false)} title="Export system data">
        <div className="p-5"><p className="mb-3 text-[15px]">Each list downloads as a file that opens in Excel.</p>
          <ul className="divide-y divide-line rounded-xl ring-1 ring-line">{EXPORTS.map(([l, t, k]) => <li key={t} className="flex items-center justify-between gap-3 px-4 py-2 text-[15px] font-medium">{l}<button className={SMALL} disabled={!!busy} aria-label={`Export ${l}`} onClick={() => run(t, async () => { const n = await exportList(l, t, k); if (n) toast.success(`${l}: ${n.toLocaleString("en-KE")} rows`); else toast(`${l}: nothing to export yet`); })}>{busy === t ? <Spinner /> : "Export"}</button></li>)}</ul></div>
      </Sheet>
    </section>
  );
}

export default function SettingsHome({ s, put, go, onDone }: Part & { go: (t: string) => void; onDone: () => void }) {
  return (
    <div className="space-y-2.5">
      <div className="grid gap-2.5 xl:grid-cols-[1.5fr_1fr]"><Company s={s} put={put} go={go} /><Config s={s} put={put} /></div>
      <Quick go={go} />
      <div className="grid items-start gap-2.5 md:grid-cols-2 xl:grid-cols-[1.06fr_1.19fr_.95fr] 2xl:grid-cols-[1.06fr_1.12fr_1fr]"><Prefs s={s} put={put} /><Numbering /><Data last={s.last_backup_at} onDone={onDone} /></div>
    </div>
  );
}
