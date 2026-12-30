"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Check, CloudUpload, Package, Pencil, Plus, Printer, Send, Trash2, Truck, UserRound, X } from "lucide-react";
import { callFn, supabase } from "@/lib/supabase";
import { useApp } from "@/lib/store";
import { blankItem, CATEGORIES, catOf, COLOURS, extOf, FILE_TYPES, nameOf, pack, problems, type Item } from "@/lib/quoteForm";
import { PackIcon, PANEL, Pill } from "@/components/site/QuoteBits";
import { WaIcon, waUrl } from "@/components/site/SiteChrome";
import { Spinner } from "@/components/ui";

const MAX = 10 * 1024 * 1024, today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
/** A short way glides. A long way jumps, so nobody waits for the page to roll. */
const goTo = (el: HTMLElement | null | undefined, block: ScrollLogicalPosition) => { if (el) el.scrollIntoView({ block, behavior: Math.abs(el.getBoundingClientRect().top) > window.innerHeight * 1.5 ? "instant" : "smooth" }); };
const STEPS = ["You fill in and send the form", "You get your Quote Request Number", "Our team prepares your quotation", "We reply on WhatsApp within 4 working hours", "Approve it and we start your order"];

function F({ id, label, need, err, children, className = "" }: { id: string; label: string; need?: boolean; err?: string; children: ReactNode; className?: string }) {
  return <div className={className}><label htmlFor={id} className="mb-1 block text-[15px] font-semibold text-[#0b1d45]">{label}{need && <span className="text-[#e4101c]"> *</span>}</label>{children}{err && <p id={`${id}-e`} role="alert" className="mt-1 text-[14px] font-medium text-[#c30d18]">{err}</p>}</div>;
}
const Radio = ({ name, on, onPick, gift, children }: { name: string; on: boolean; onPick: () => void; /** The green line under a choice. */ gift?: string; children: ReactNode }) => <label className={`flex min-h-[40px] cursor-pointer gap-2 text-[16px] ${gift ? "items-start py-2" : "items-center"}`}><input type="radio" name={name} className={`h-5 w-5 shrink-0 accent-[#1450f0] ${gift ? "mt-0.5" : ""}`} checked={on} onChange={onPick} /><span className={gift && on ? "font-semibold" : ""}>{children}{gift && <span className="block text-[15px] font-semibold leading-snug text-[#0b7a26]">{gift}</span>}</span></label>;

/** Get My Packaging Quote: the client's form, 29 Dec 2026. No sign-in. */
export default function QuotePage() {
  const router = useRouter(), profile = useApp((s) => s.profile);
  const [who, setWho] = useState({ name: "", business: "", phone: "", other_phone: "", email: "", location: "", website: "" });
  const [items, setItems] = useState<Item[]>(() => [blankItem()]), [at, setAt] = useState(0);
  const [end, setEnd] = useState({ needed: "", fulfilment: "delivery", vat: "inclusive", notes: "" });
  const [err, setErr] = useState<Record<string, string>>({}), [busy, setBusy] = useState(""), [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null), formTop = useRef<HTMLDivElement>(null);
  useEffect(() => { if (profile) setWho((w) => ({ ...w, name: w.name || profile.full_name || "", business: w.business || profile.business_name || "", phone: w.phone || profile.phone || "", email: w.email || profile.email || "", location: w.location || profile.location || "" })); }, [profile]);

  const it = items[at], cat = catOf(it), set = (p: Partial<Item>) => { setItems((l) => l.map((x, i) => (i === at ? { ...x, ...p } : x))); setErr((e) => { const n = { ...e }; Object.keys(p).forEach((k) => delete n[k]); if (p.cat) { delete n.type; delete n.other; } return n; }); };
  const me = (p: Partial<typeof who>) => { setWho({ ...who, ...p }); setErr((e) => { const n = { ...e }; Object.keys(p).forEach((k) => delete n[k]); return n; }); };
  const pick = (key: string) => { const c = CATEGORIES.find((x) => x.key === key); set({ cat: key, type: "", other: "", material: "", dims: ["", "", ""], thick: "", extra: {}, per: c?.units[0] || "Pieces" }); };
  const show = (e: Record<string, string>) => { setErr(e); setTimeout(() => { const el = document.querySelector<HTMLElement>("[aria-invalid=true]"); goTo(el, "center"); el?.focus({ preventScroll: true }); }, 60); };
  const bad = (k: string) => ({ id: `q-${k}`, "aria-invalid": err[k] ? (true as const) : undefined, "aria-describedby": err[k] ? `q-${k}-e` : undefined });
  const box = (k: string) => `input !text-[16px] ${err[k] ? "!border-[#e4101c]" : ""}`;

  function addFiles(l: FileList | null) {
    const ok: File[] = [];
    for (const f of Array.from(l || [])) {
      if (!FILE_TYPES[extOf(f.name)]) { toast.error(`${f.name}: use PDF, AI, CDR, PNG or JPG`); continue; }
      if (f.size > MAX) { toast.error(`${f.name} is over 10 MB`); continue; }
      if (it.files.length + ok.length >= 3) { toast.error("Up to 3 files for each product"); break; }
      ok.push(f);
    }
    if (ok.length) set({ files: [...it.files, ...ok] });
    if (file.current) file.current.value = "";
  }
  const toItem = (i: number) => { setErr({}); setAt(i); setTimeout(() => goTo(formTop.current, "start"), 60); };
  function another() {
    const e = problems(it); if (Object.keys(e).length) return show(e);
    if (items.length >= 8) return toast.error("Up to 8 products in one request");
    setItems([...items, blankItem()]); toItem(items.length);
  }
  const drop = (i: number) => { const l = items.filter((_, k) => k !== i); setItems(l.length ? l : [blankItem()]); setErr({}); setAt(Math.max(0, Math.min(at > i ? at - 1 : at, l.length - 1))); };

  async function send(ev: React.FormEvent) {
    ev.preventDefault(); if (busy) return;
    const e: Record<string, string> = {};
    if (who.name.trim().length < 2) e.name = "Enter your full name";
    if (who.phone.replace(/\D/g, "").length < 9) e.phone = "Enter your WhatsApp number";
    if (who.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(who.email.trim())) e.email = "Check the email address";
    if (who.location.trim().length < 2) e.location = "Enter your town or county";
    // an empty extra product at the end is left out
    const list = items.filter((x, i) => i === 0 || x.cat || x.qty), wrong = list.findIndex((x) => Object.keys(problems(x)).length);
    if (wrong >= 0) { const k = items.indexOf(list[wrong]); if (k !== at) setAt(k); return show({ ...e, ...problems(list[wrong]) }); }
    if (Object.keys(e).length) return show(e);
    setBusy("Sending…");
    const { data, error } = await supabase.rpc("vb_request_quote", { p: { ...who, ...end, items: list.map(pack) } });
    if (error || !data?.token) { setBusy(""); return void toast.error(error && !/fetch|network/i.test(error.message) ? error.message : "Couldn't send. Check your internet and try again.", { duration: 6000 }); }
    let lost = 0; const all = list.flatMap((x, i) => x.files.map((f, k) => ({ f, path: `${data.token}/${i + 1}-${k + 1}-${f.name.replace(/\.[^.]+$/, "").replace(/[^\w-]+/g, "-").slice(0, 60) || "file"}.${extOf(f.name)}` })));
    for (const [k, x] of all.entries()) {
      setBusy(`Uploading file ${k + 1} of ${all.length}…`);
      const up = await supabase.storage.from("vb-quotes").upload(x.path, x.f, { contentType: FILE_TYPES[extOf(x.f.name)] }).catch((er) => ({ error: er }));
      if (up.error) lost++;
    }
    callFn("vb-quote-notify", { token: data.token }).catch(() => null);
    router.push(`/quote/${data.token}?sent=1${lost ? `&lost=${lost}` : ""}`);
  }

  return (
    <div className="bg-[#eef3ff] pb-12">
      <div className="relative overflow-hidden bg-[#032360] text-white">
        <svg aria-hidden viewBox="0 0 520 120" preserveAspectRatio="none" className="absolute right-0 top-0 h-full w-[20%] max-w-[620px] sm:w-[45%]"><path d="M150 0c60 70 200 110 370 120V0z" fill="#0b3a9e" /><path d="M200 0c60 60 180 94 320 100V0z" fill="#fec300" /></svg>
        <div className="relative mx-auto max-w-[1320px] px-4 py-7 sm:py-9 lg:px-8"><h1 className="max-w-[10ch] text-[34px] font-bold leading-[1.05] sm:max-w-none sm:text-[44px]">Get My <span className="text-[#fec300]">Packaging Quote</span></h1><p className="mt-2 max-w-[27ch] text-[16px] leading-snug text-white/85 sm:max-w-none sm:text-[18px]">Tell us what you need and we will send you a quotation.</p></div>
      </div>
      <div className="mx-auto grid max-w-[1320px] items-start gap-5 px-3 pt-5 sm:px-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:px-8 xl:grid-cols-[minmax(0,1fr)_420px]">
        <form noValidate onSubmit={send} className={`${PANEL} min-w-0 p-4 sm:p-6`}>
          <input tabIndex={-1} autoComplete="off" aria-hidden name="website" value={who.website} onChange={(e) => me({ website: e.target.value })} className="absolute -left-[9999px] h-0 w-0 opacity-0" />
          <div ref={formTop} className="scroll-mt-28"><Pill icon={<Package className="h-5 w-5" />}>1. Packaging Requirements</Pill></div>
          {items.length > 1 && <ul className="mt-4 grid gap-2" aria-label="Products in this request">{items.map((x, i) => <li key={x.id} className={`flex items-center gap-2 rounded-[11px] px-3 py-2 ring-1 ${i === at ? "bg-[#fff4cf] ring-[#fec300]" : "bg-[#f3f6fe] ring-[#dbe3f6]"}`}><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#012056] text-[14px] font-bold text-white">{i + 1}</span><span className="min-w-0 flex-1 truncate text-[16px] font-semibold">{nameOf(x) || "New product"}{x.qty && <span className="font-normal text-[#46506a]"> · {Number(x.qty).toLocaleString("en-KE")} {x.per.toLowerCase()}</span>}</span>{i !== at && <button type="button" className="grid h-10 w-10 place-items-center rounded-lg hover:bg-white" aria-label={`Edit product ${i + 1}`} onClick={() => toItem(i)}><Pencil className="h-4 w-4" /></button>}<button type="button" className="grid h-10 w-10 place-items-center rounded-lg text-[#c30d18] hover:bg-white" aria-label={`Remove product ${i + 1}`} onClick={() => drop(i)}><Trash2 className="h-4 w-4" /></button></li>)}</ul>}
          <div className="mt-4 grid gap-x-4 gap-y-3.5 sm:grid-cols-2">
            <F id="q-cat" label="Packaging Category" need err={err.cat}><select {...bad("cat")} className={box("cat")} value={it.cat} onChange={(e) => pick(e.target.value)}><option value="">Select category</option>{CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select></F>
            {cat && !cat.types.length ? null : <F id="q-type" label="Product Type" need err={err.type}><select {...bad("type")} disabled={!cat} className={box("type")} value={it.type} onChange={(e) => set({ type: e.target.value })}><option value="">{cat ? "Select product type" : "Choose a category first"}</option>{cat?.types.map((t) => <option key={t}>{t}</option>)}{cat && <option>Other</option>}</select></F>}
            {cat && (!cat.types.length || it.type === "Other") && <F id="q-other" label="What is the product?" need err={err.other} className={cat.types.length ? "sm:col-span-2" : ""}><input {...bad("other")} className={box("other")} maxLength={100} placeholder="e.g. Courier bags" value={it.other} onChange={(e) => set({ other: e.target.value })} /></F>}
          </div>
          {!cat ? <p className="mt-4 rounded-[11px] bg-[#f3f6fe] px-4 py-3.5 text-[16px] text-[#46506a]">Choose a category and the right questions for it show here.</p> : (
            <div key={cat.key} className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-3.5">
              {(cat.extra || []).map((x) => <F key={x.key} id={`q-x-${x.key}`} label={x.label} className="max-sm:col-span-2">{x.options ? <select id={`q-x-${x.key}`} className="input" value={it.extra[x.key] || ""} onChange={(e) => set({ extra: { ...it.extra, [x.key]: e.target.value } })}><option value="">Choose</option>{x.options.map((o) => <option key={o}>{o}</option>)}</select> : <input id={`q-x-${x.key}`} className="input" maxLength={100} placeholder={x.hint} value={it.extra[x.key] || ""} onChange={(e) => set({ extra: { ...it.extra, [x.key]: e.target.value } })} />}</F>)}
              <F id="q-material" label={cat.materialLabel || "Material Preference"} className={cat.extra?.length === 1 ? "max-sm:col-span-2" : "col-span-2"}><input id="q-material" className="input" list="q-materials" maxLength={80} placeholder={cat.materialHint} value={it.material} onChange={(e) => set({ material: e.target.value })} /><datalist id="q-materials">{cat.materials.map((m) => <option key={m} value={m} />)}</datalist></F>
              <fieldset className="col-span-2">
                <div className="mb-1.5 flex items-center justify-between gap-3"><legend className="float-left text-[15px] font-semibold">{cat.dimsLabel || "Dimensions"}</legend><span role="radiogroup" aria-label="Measured in" className="flex overflow-hidden rounded-[9px] ring-1 ring-[#c3cfe8]">{(["mm", "cm", "inches"] as const).map((u) => <button key={u} type="button" role="radio" aria-checked={it.unit === u} onClick={() => set({ unit: u })} className={`min-h-[38px] px-3.5 text-[15px] font-semibold ${it.unit === u ? "bg-[#012056] text-white" : "bg-white hover:bg-[#eef3ff]"}`}>{u === "inches" ? "Inches" : u}</button>)}</span></div>
                <div className={`grid gap-3 ${cat.dims.length > 2 ? "sm:grid-cols-3" : "sm:grid-cols-2"} grid-cols-2`}>{cat.dims.map((d, k) => <F key={d} id={`q-d${k}`} label={d} className={cat.dims.length > 2 && k === 2 ? "max-sm:col-span-2" : ""}><input id={`q-d${k}`} className="input" inputMode="decimal" maxLength={8} placeholder={`e.g. ${cat.eg[k]}`} value={it.dims[k]} onChange={(e) => set({ dims: it.dims.map((v, j) => (j === k ? e.target.value.replace(/[^\d.]/g, "") : v)) })} /></F>)}</div>
              </fieldset>
              {cat.thick && <F id="q-thick" label={cat.thick.label} className="col-span-2"><input id="q-thick" className="input" maxLength={60} placeholder={cat.thick.hint} value={it.thick} onChange={(e) => set({ thick: e.target.value })} /></F>}
              <F id="q-qty" label="Order Quantity" need err={err.qty}><input {...bad("qty")} className={box("qty")} inputMode="numeric" placeholder="e.g. 10,000" value={it.qty ? Number(it.qty).toLocaleString("en-KE") : ""} onChange={(e) => set({ qty: e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 8) })} /></F>
              <F id="q-per" label="Counted in"><select id="q-per" className="input" value={it.per} onChange={(e) => set({ per: e.target.value })}>{cat.units.map((u) => <option key={u}>{u}</option>)}</select></F>
            </div>)}

          <div className="mt-7 border-t border-[#e1e8f8] pt-6"><Pill icon={<Printer className="h-5 w-5" />}>2. Branding &amp; Printing</Pill></div>
          <div role="radiogroup" aria-label="Plain or printed" className="mt-3 flex flex-wrap gap-x-8">{(["Plain", "Printed", "Both"] as const).map((x) => <Radio key={x} name="q-print" on={it.print === x} onPick={() => set({ print: x })}>{x}</Radio>)}</div>
          {it.print !== "Plain" && <div className="mt-2 grid gap-x-4 gap-y-3 sm:grid-cols-2">
            <F id="q-col" label="Number of Printing Colours"><select id="q-col" className="input" value={it.colours} onChange={(e) => set({ colours: e.target.value })}><option value="">e.g. 1 colour, 2 colours, full colour</option>{COLOURS.map((c) => <option key={c}>{c}</option>)}</select></F>
            <div role="radiogroup" aria-label="Artwork status"><span className="block text-[15px] font-semibold">Artwork Status</span><Radio name="q-art" on={it.art === "ready"} onPick={() => set({ art: "ready" })}>I have ready artwork</Radio><Radio name="q-art" on={it.art === "design"} onPick={() => set({ art: "design" })} gift="FREE artwork design with your confirmed order.">I need professional design</Radio></div>
          </div>}
          <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); addFiles(e.dataTransfer.files); }} className={`mt-4 flex cursor-pointer items-center justify-center gap-4 rounded-[14px] border-2 border-dashed px-4 py-5 transition focus-within:ring-2 focus-within:ring-[#1d4fc4] ${over ? "border-[#fec300] bg-[#fffbe8]" : "border-[#a9bce6] bg-[#f5f8ff] hover:bg-[#eaf0ff]"}`}>
            <CloudUpload className="h-10 w-10 shrink-0 text-[#0b3a9e]" /><span className="leading-snug"><b className="block text-[17px]">Upload Artwork or Product Sample</b><span className="text-[15px] text-[#46506a]">PDF, AI, CDR, PNG or JPG (Max 10 MB)</span></span>
            <input ref={file} type="file" multiple accept=".pdf,.ai,.cdr,.png,.jpg,.jpeg" className="sr-only" onChange={(e) => addFiles(e.target.files)} />
          </label>
          {it.files.length > 0 && <ul className="mt-2 grid gap-1.5">{it.files.map((f, k) => <li key={k} className="flex items-center gap-2 rounded-[10px] bg-[#eafaee] px-3 py-1.5 text-[15px]"><Check className="h-4 w-4 shrink-0 text-[#0b7a26]" strokeWidth={3} /><span className="min-w-0 flex-1 truncate">{f.name}</span><button type="button" aria-label={`Remove ${f.name}`} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-white" onClick={() => set({ files: it.files.filter((_, j) => j !== k) })}><X className="h-4 w-4" /></button></li>)}</ul>}
          <button type="button" onClick={another} className="mt-4 flex w-full min-h-[54px] items-center justify-center gap-2 rounded-[12px] bg-white text-[17px] font-bold text-[#012056] ring-2 ring-[#012056] transition hover:bg-[#eef3ff]"><Plus className="h-5 w-5" strokeWidth={3} /> Add Another Product</button>

          <div className="mt-7 border-t border-[#e1e8f8] pt-6"><Pill icon={<Truck className="h-5 w-5" />}>3. Delivery &amp; Additional Details</Pill></div>
          <div className="mt-4 grid gap-x-4 gap-y-3.5 sm:grid-cols-[1.2fr_1fr_1fr]">
            <F id="q-need" label="When do you need your packaging?"><input id="q-need" type="date" min={today()} className="input" value={end.needed} onChange={(e) => setEnd({ ...end, needed: e.target.value })} /></F>
            <div role="radiogroup" aria-label="Fulfilment"><span className="block text-[15px] font-semibold">Fulfilment</span><Radio name="q-ful" on={end.fulfilment === "delivery"} onPick={() => setEnd({ ...end, fulfilment: "delivery" })} gift="Within Nairobi? Delivery is on us!">Delivery</Radio><Radio name="q-ful" on={end.fulfilment === "pickup"} onPick={() => setEnd({ ...end, fulfilment: "pickup" })}>Self Collection</Radio></div>
            <div role="radiogroup" aria-label="Quotation price"><span className="block text-[15px] font-semibold">Quotation Price</span><Radio name="q-vat" on={end.vat === "inclusive"} onPick={() => setEnd({ ...end, vat: "inclusive" })}>VAT Inclusive</Radio><Radio name="q-vat" on={end.vat === "exclusive"} onPick={() => setEnd({ ...end, vat: "exclusive" })}>VAT Exclusive</Radio></div>
            <F id="q-notes" label="Additional Requirements" className="sm:col-span-3"><textarea id="q-notes" className="input" maxLength={1500} placeholder="Tell us more about your packaging needs…" value={end.notes} onChange={(e) => setEnd({ ...end, notes: e.target.value })} /></F>
          </div>
          <div className="mt-7 border-t border-[#e1e8f8] pt-6"><Pill icon={<UserRound className="h-5 w-5" />}>4. Your Contact Details</Pill></div>
          <div className="mt-4 grid gap-x-4 gap-y-3.5 sm:grid-cols-2">
            <F id="q-name" label="Full Name" need err={err.name}><input {...bad("name")} className={box("name")} autoComplete="name" maxLength={80} placeholder="Enter your name" value={who.name} onChange={(e) => me({ name: e.target.value })} /></F>
            <F id="q-business" label="Company / Business Name"><input id="q-business" className={box("business")} autoComplete="organization" maxLength={120} placeholder="Your business name" value={who.business} onChange={(e) => me({ business: e.target.value })} /></F>
            <F id="q-phone" label="WhatsApp Number" need err={err.phone}><input {...bad("phone")} className={box("phone")} type="tel" autoComplete="tel" maxLength={20} placeholder="+254…" value={who.phone} onChange={(e) => me({ phone: e.target.value.replace(/[^\d+ ()-]/g, "") })} /></F>
            <F id="q-other-phone" label="Phone Number, if different"><input id="q-other-phone" className="input !text-[16px]" type="tel" maxLength={20} placeholder="+254…" value={who.other_phone} onChange={(e) => me({ other_phone: e.target.value.replace(/[^\d+ ()-]/g, "") })} /></F>
            <F id="q-email" label="Email Address" err={err.email}><input {...bad("email")} className={box("email")} type="email" autoComplete="email" maxLength={120} placeholder="email@example.com" value={who.email} onChange={(e) => me({ email: e.target.value })} /></F>
            <F id="q-location" label="Business Location" need err={err.location}><input {...bad("location")} className={box("location")} maxLength={160} placeholder="Town / County (e.g. Nairobi)" value={who.location} onChange={(e) => me({ location: e.target.value })} /></F>
          </div>
          <div className="mt-6 grid">
            <button disabled={!!busy} aria-live="polite" className="flex min-h-[54px] items-center justify-center gap-2.5 rounded-[12px] bg-[#012056] text-[17px] font-bold text-[#fec300] transition hover:bg-[#032c75] disabled:opacity-80">{busy ? <><Spinner className="h-5 w-5" /> {busy}</> : <><Send className="h-5 w-5 fill-current" /> Submit Quote Request</>}</button>
          </div>
          <p className="mt-3 text-[14.5px] leading-snug text-[#46506a]">By sending this you agree that VBrand can message you on WhatsApp about your quotation and our offers. Tell us any time to stop.</p>
        </form>

        <div className="grid min-w-0 gap-5">
          <section className={`${PANEL} p-4 max-lg:order-2 sm:p-5`}>
            <Pill>Packaging Category</Pill>
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">{CATEGORIES.map((c) => <button key={c.key} type="button" aria-pressed={it.cat === c.key} onClick={() => { if (it.cat !== c.key) pick(c.key); goTo(formTop.current, "start"); }} className={`flex flex-col items-center gap-2 rounded-[12px] px-1 py-3 text-center text-[14px] font-semibold leading-tight transition hover:-translate-y-0.5 ${it.cat === c.key ? "bg-[#fec300] text-[#0b1d45]" : "bg-[#f3f6fe] text-[#0b1d45] hover:bg-[#e4ebfd]"}`}><PackIcon name={c.icon} className="h-9 w-9 text-[#012056]" />{c.label}</button>)}</div>
          </section>
          <section className={`${PANEL} overflow-hidden max-lg:order-3`}><div className="p-4 pb-3 sm:p-5 sm:pb-3"><Pill>Product Examples</Pill></div><img src="/media/mock/hero-full-range-m.webp" alt="VBrand sacks, bags, sleeves, labels, boxes and tags" loading="lazy" className="block aspect-[16/9] w-full object-cover object-[50%_70%]" /></section>
          <section className={`${PANEL} p-4 max-lg:order-1 sm:p-5`}><Pill>What Happens Next</Pill><ol className="mt-4 grid gap-2.5">{STEPS.map((s, i) => <li key={s} className="flex items-center gap-3 text-[16px] font-medium leading-snug"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#fec300] text-[16px] font-bold text-[#0b1d45]">{i + 1}</span>{s}</li>)}</ol>
            <a href={waUrl("Hello VBrand, I'd like to talk to a packaging expert.")} target="_blank" rel="noreferrer" className="mt-5 flex min-h-[50px] items-center justify-center gap-2.5 rounded-[12px] bg-[#0b7a36] text-[16.5px] font-semibold text-white transition hover:bg-[#096a2e]"><WaIcon className="h-6 w-6" /> Talk to a packaging expert</a></section>
        </div>
      </div>
    </div>
  );
}
