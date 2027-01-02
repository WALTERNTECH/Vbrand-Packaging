"use client";
import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import toast from "react-hot-toast";
import { ArrowLeft, CheckCircle2, Clock, FileUp, MessageCircle, ShoppingBag } from "lucide-react";
import type { Order, Product } from "@/lib/types";
import { requireAuth, useApp, useMyDetails } from "@/lib/store";
import { notify, supabase } from "@/lib/supabase";
import PaymentPanel from "./PaymentPanel";
import { CUSTOM_SIZE, money, num, quote, waLink } from "@/lib/format";
import SizePicker from "./SizePicker";
import { Sheet, Stepper } from "./ui";

export function Chips<T extends string>({ options, value, onChange }: { options: T[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={`rounded-[10px] px-3.5 py-2 text-left text-[14px] font-medium transition-all ${o === value ? "bg-[#012056] text-white" : "bg-[#e8eefe] text-[#0b1d45] hover:bg-[#d9e3fd]"}`}
          aria-pressed={o === value}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export default function ProductSheet({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const settings = useApp((s) => s.settings);
  const [img, setImg] = useState(0);
  const [size, setSize] = useState("");
  const [material, setMaterial] = useState("");
  const [qty, setQty] = useState(0);
  const profile = useMyDetails();
  const [step, setStep] = useState<"pick" | "details" | "pay" | "done">("pick");
  const [order, setOrder] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const [c, setC] = useState({ name: "", phone: "", business: "", delivery: "delivery", location: "", notes: "" });
  const [file, setFile] = useState<File | null>(null);
  const strip = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!product) return;
    setImg(0);
    setSize(product.sizes.find((s) => s.label !== CUSTOM_SIZE)?.label || product.sizes[0]?.label || "");
    setMaterial(product.materials[0]?.label || "");
    setQty(0);
    setStep("pick"); setOrder(null); setFile(null);
  }, [product]);
  useEffect(() => { if (profile) setC((v) => ({ ...v, name: v.name || profile.full_name || "", phone: v.phone || profile.phone || "", business: v.business || profile.business_name || "" })); }, [profile]);
  useEffect(() => { if (step === "pay" && order && ["paid", "partial", "not_required"].includes(order.payment_status)) setStep("done"); }, [order, step]);

  async function place() {
    if (!p) return;
    if (c.name.trim().length < 2 || c.phone.replace(/\D/g, "").length < 9) return toast.error("Add your name and WhatsApp number");
    if (c.delivery === "delivery" && c.location.trim().length < 3) return toast.error("Add a delivery location");
    setBusy(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      let artwork: string | null = null;
      if (file && u.user) {
        const path = `${u.user.id}/artwork-${Date.now()}-${file.name.replace(/[^\w.]+/g, "")}`;
        const up = await supabase.storage.from("vb-designs").upload(path, file, { upsert: true, contentType: file.type });
        if (up.error) throw up.error;
        artwork = supabase.storage.from("vb-designs").getPublicUrl(path).data.publicUrl;
      }
      const { data, error } = await supabase.rpc("vb_create_order", { p: { kind: "print", product_id: p.id, size, material, quantity: qty, delivery_method: c.delivery, delivery_location: c.delivery === "delivery" ? c.location : null, notes: c.notes, customer_name: c.name, customer_phone: c.phone, business_name: c.business, preview_url: artwork, print_file_url: artwork } });
      if (error) throw error;
      const o = data as Order;
      notify("order_created", { order_id: o.id });
      setOrder(o);
      setStep(Number(o.amount_due_now) > 0 ? "pay" : "done");
    } catch (e: any) { toast.error(e.message || "Could not place the order"); }
    finally { setBusy(false); }
  }

  const p = product;
  const q = p ? quote(p, settings, { kind: "print", size, material, qty }) : null;
  const tbc = !!q && q.unit === 0; // no set price: VBrand confirms it before payment
  const next = () => { if (size === CUSTOM_SIZE) return toast.error("Enter the width and length you need"); if (qty < 1) return toast.error("Enter the quantity you need"); if (p && p.qty_step > 1 && qty % p.qty_step) { setQty(Math.ceil(qty / p.qty_step) * p.qty_step); return toast(`Sold in multiples of ${num(p.qty_step)}. We rounded your quantity up.`); } requireAuth(() => setStep("details"), "Sign in so we can track your order and send your invoice."); };
  const gallery = p ? (p.gallery.length ? p.gallery : p.image_url ? [p.image_url] : []) : [];
  const wa = p ? waLink(settings.whatsapp || settings.phone, `Hello VBrand, I'd like a quote: ${[p.name, size, material, qty > 0 && `${num(qty)} ${p.unit_label}`].filter(Boolean).join(", ")}.`) : null;

  return (
    <Sheet open={!!p} onClose={onClose} wide>
      {p && q && (
        <div className="grid lg:grid-cols-[1fr_1fr]">
          <div className="bg-mist p-4 lg:p-6">
            <div ref={strip} onScroll={(e) => { const el = e.currentTarget; const i = Math.round(el.scrollLeft / el.clientWidth); if (i !== img) setImg(i); }} className="no-scrollbar flex aspect-[4/3] snap-x snap-mandatory overflow-x-auto rounded-2xl bg-white">
              {gallery.map((g, i) => (
                <div key={g} className="relative h-full w-full shrink-0 snap-center overflow-hidden">
                  <img src={g} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-xl" />
                  <img src={g} alt={i ? `${p.name}, picture ${i + 1}` : p.name} className="relative h-full w-full object-contain" />
                </div>
              ))}
            </div>
            {gallery.length > 1 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {gallery.map((g, i) => (
                  <button key={g} onClick={() => { setImg(i); strip.current?.scrollTo({ left: i * strip.current.clientWidth, behavior: "smooth" }); }} className={`h-16 w-16 overflow-hidden rounded-xl ring-2 transition ${i === img ? "ring-blue" : "ring-transparent opacity-70 hover:opacity-100"}`} aria-label={`Photo ${i + 1}`}>
                    <img src={g} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col p-5 lg:p-7">
            <div className="text-sm font-semibold text-[#1d4fc4]">{p.category}</div>
            <h2 className="display-md mt-1 text-[28px]">{p.name}</h2>
            {p.description && <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{p.description}</p>}
            {p.lead_time && <p className="mt-3 flex items-center gap-2 text-sm text-ink-3"><Clock className="h-4 w-4" /> Ready in {p.lead_time}</p>}

            {step === "pick" && (<>
            {p.sizes.length > 0 && (
              <div className="mt-6">
                <div className="field-label">Size</div>
                <SizePicker key={p.id} sizes={p.sizes} value={size} onChange={setSize} />
              </div>
            )}
            {p.materials.length > 0 && (
              <div className="mt-5">
                <div className="field-label">Material</div>
                <Chips options={p.materials.map((s) => s.label)} value={material} onChange={setMaterial} />
              </div>
            )}
            <div className="mt-5">
              <div className="field-label">Quantity ({p.unit_label === "pc" ? "pieces" : p.unit_label})</div>
              <Stepper value={qty} onChange={setQty} step={p.qty_step} unit={p.unit_label} />
              {p.qty_step > 1 && <p className="mt-1.5 text-[14px] text-ink-3">Sold in multiples of {num(p.qty_step)}: {[1, 2, 3].map((n) => num(n * p.qty_step)).join(", ")}…</p>}
            </div>

            <div className="mt-6 rounded-2xl bg-mist p-4">
              {tbc ? <><div className="text-[18px] font-bold">Get a custom quote</div><p className="mt-1 text-sm text-ink-3">The price depends on size and quantity. Send your request and we reply with your price. You pay from your order page.</p></> : <div className="flex items-baseline justify-between">
                <span className="text-sm text-ink-3">{money(q.unit, settings.currency)} × {num(qty)}</span>
                <span className="text-2xl font-extrabold tabular wide">{money(q.subtotal, settings.currency)}</span>
              </div>}
              {settings.print_payment_mode === "deposit" && q.subtotal > 0 && (
                <div className="mt-1 text-right text-sm text-ink-3">{settings.deposit_percent}% deposit to start: <b className="text-ink">{money(Math.ceil((q.subtotal * settings.deposit_percent) / 100), settings.currency)}</b></div>
              )}
            </div>

            <button className="btn btn-primary btn-lg mt-6 w-full" onClick={next}><ShoppingBag className="h-5 w-5" /> {tbc ? "Get a Custom Quote" : "Order now"}</button>
            {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn btn-ink mt-2.5 w-full"><MessageCircle className="h-4 w-4" /> Ask about this on WhatsApp</a>}
            </>)}

            {step === "details" && (
              <div className="mt-6 space-y-3">
                <button onClick={() => setStep("pick")} className="flex items-center gap-1 text-sm font-semibold text-[#1d4fc4]"><ArrowLeft className="h-4 w-4" /> Change size or quantity</button>
                <div className="rounded-[12px] bg-[#e8eefe] p-3 text-[14px]"><b>{num(qty)} {p.unit_label}</b> · {[size, material].filter(Boolean).join(" · ")} · <b>{tbc ? "price to be confirmed" : money(q.subtotal, settings.currency)}</b></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block"><span className="field-label">Your name</span><input className="input" value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} autoComplete="name" /></label>
                  <label className="block"><span className="field-label">WhatsApp number</span><input className="input" inputMode="tel" value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} autoComplete="tel" placeholder="0712 345 678" /></label>
                </div>
                <label className="block"><span className="field-label">Business name</span><input className="input" value={c.business} onChange={(e) => setC({ ...c, business: e.target.value })} /></label>
                <div><span className="field-label">Delivery or pick up</span><Chips options={["Delivery", "Self pick up"]} value={c.delivery === "delivery" ? "Delivery" : "Self pick up"} onChange={(v) => setC({ ...c, delivery: v === "Delivery" ? "delivery" : "pickup" })} />{c.delivery === "delivery" && <p className="mt-2 text-[15px] font-semibold text-[#0b7a26]">Within Nairobi? Delivery is on us!</p>}</div>
                {c.delivery === "delivery" && <label className="block"><span className="field-label">Delivery location</span><input className="input" value={c.location} onChange={(e) => setC({ ...c, location: e.target.value })} placeholder="Town, street, building" /></label>}
                <div><label className="flex cursor-pointer items-center gap-3 rounded-[12px] border border-dashed border-[#b9c6e6] p-3 text-[14px] hover:bg-[#f3f6fe]"><FileUp className="h-5 w-5 text-[#1d4fc4]" /><span className="flex-1">{file ? file.name : "Attach your logo or artwork (optional)"}</span><input type="file" accept="image/*,.pdf,.ai,.eps,.svg" className="hidden" onChange={(e) => setFile(e.target.files?.[0] || null)} /></label><p className="mt-2 text-[15px] font-semibold text-[#0b7a26]">FREE artwork design with your confirmed order.</p></div>
                <label className="block"><span className="field-label">Notes for our team (optional)</span><textarea className="input min-h-[80px]" value={c.notes} onChange={(e) => setC({ ...c, notes: e.target.value })} placeholder="Colours, text, deadline…" /></label>
                <button className="btn btn-primary btn-lg w-full" disabled={busy} onClick={place}>{busy ? "Placing order…" : tbc ? "Send request" : "Place order & pay"}</button>
              </div>
            )}

            {step === "pay" && order && <div className="mt-6"><PaymentPanel order={order} onChange={setOrder} /></div>}

            {step === "done" && order && (
              <div className="mt-6 rounded-[16px] bg-[#e8eefe] p-5 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-[#10845a]" />
                <h3 className="mt-2 text-[22px] font-bold">Order {order.order_no} received</h3>
                <p className="mt-1 text-[15px] text-[#3b4766]">{order.payment_status === "paid" || order.payment_status === "partial" ? "Payment received. Your invoice is on its way to your email." : "We'll confirm the price, then you can pay from your order page."}</p>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <Link href={`/orders/${order.id}`} className="btn btn-ink" onClick={onClose}>Track this order</Link>
                  <button className="btn btn-primary" onClick={onClose}>Keep shopping</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Sheet>
  );
}
