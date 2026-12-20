"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Brush, Clock, FileUp, MessageCircle } from "lucide-react";
import type { Product } from "@/lib/types";
import { useApp } from "@/lib/store";
import { money, num, quote, waLink } from "@/lib/format";
import { Sheet, Stepper } from "./ui";

export function Chips<T extends string>({ options, value, onChange }: { options: T[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={`rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition-all ${o === value ? "bg-ink text-white" : "bg-white text-ink-2 shadow-[inset_0_0_0_1.5px_var(--color-line)] hover:shadow-[inset_0_0_0_1.5px_var(--color-ink-3)]"}`}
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

  useEffect(() => {
    if (!product) return;
    setImg(0);
    setSize(product.sizes[0]?.label || "");
    setMaterial(product.materials[0]?.label || "");
    setQty(product.min_qty);
  }, [product]);

  const p = product;
  const q = p ? quote(p, settings, { kind: "print", size, material, qty }) : null;
  const gallery = p ? (p.gallery.length ? p.gallery : p.image_url ? [p.image_url] : []) : [];
  const params = p ? new URLSearchParams({ product: p.slug, size, material, qty: String(qty) }).toString() : "";
  const wa = p ? waLink(settings.whatsapp || settings.phone, `Hello V Brand, I'd like a quote: ${p.name}, ${size}, ${material}, ${num(qty)} ${p.unit_label}.`) : null;

  return (
    <Sheet open={!!p} onClose={onClose} wide>
      {p && q && (
        <div className="grid lg:grid-cols-[1fr_1fr]">
          <div className="bg-mist p-4 lg:p-6">
            <div className="aspect-square overflow-hidden rounded-2xl bg-white">
              {gallery[img] && <img src={gallery[img]} alt={p.name} className="h-full w-full object-cover" />}
            </div>
            {gallery.length > 1 && (
              <div className="mt-3 flex gap-2">
                {gallery.map((g, i) => (
                  <button key={g} onClick={() => setImg(i)} className={`h-16 w-16 overflow-hidden rounded-xl ring-2 transition ${i === img ? "ring-blue" : "ring-transparent opacity-70 hover:opacity-100"}`} aria-label={`Photo ${i + 1}`}>
                    <img src={g} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col p-5 lg:p-7">
            <div className="text-sm font-semibold text-blue">{p.category}</div>
            <h2 className="display-md mt-1 text-[28px]">{p.name}</h2>
            {p.description && <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{p.description}</p>}
            {p.lead_time && <p className="mt-3 flex items-center gap-2 text-sm text-ink-3"><Clock className="h-4 w-4" /> Ready in {p.lead_time}</p>}

            {p.sizes.length > 0 && (
              <div className="mt-6">
                <div className="field-label">Size</div>
                <Chips options={p.sizes.map((s) => s.label)} value={size} onChange={setSize} />
              </div>
            )}
            {p.materials.length > 0 && (
              <div className="mt-5">
                <div className="field-label">Material</div>
                <Chips options={p.materials.map((s) => s.label)} value={material} onChange={setMaterial} />
              </div>
            )}
            <div className="mt-5">
              <div className="field-label">Quantity ({p.unit_label === "pc" ? "pieces" : p.unit_label}) · minimum {num(p.min_qty)}</div>
              <Stepper value={qty} onChange={setQty} min={p.min_qty} step={p.qty_step} unit={p.unit_label} />
            </div>

            <div className="mt-6 rounded-2xl bg-mist p-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-ink-3">{money(q.unit, settings.currency)} × {num(qty)}</span>
                <span className="text-2xl font-extrabold tabular wide">{money(q.subtotal, settings.currency)}</span>
              </div>
              {settings.print_payment_mode === "deposit" && q.subtotal > 0 && (
                <div className="mt-1 text-right text-sm text-ink-3">{settings.deposit_percent}% deposit to start: <b className="text-ink">{money(Math.ceil((q.subtotal * settings.deposit_percent) / 100), settings.currency)}</b></div>
              )}
            </div>

            <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
              <Link href={`/studio?${params}`} className="btn btn-primary btn-lg btn-shine" onClick={onClose}><Brush className="h-5 w-5" /> Design this</Link>
              <Link href={`/studio?${params}&start=upload`} className="btn btn-line btn-lg" onClick={onClose}><FileUp className="h-5 w-5" /> Upload artwork</Link>
            </div>
            {wa && (
              <a href={wa} target="_blank" rel="noreferrer" className="btn btn-soft mt-2.5 w-full"><MessageCircle className="h-4 w-4" /> Ask about this on WhatsApp</a>
            )}
          </div>
        </div>
      )}
    </Sheet>
  );
}
