"use client";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useApp } from "@/lib/store";

export function Spinner({ className = "h-4 w-4" }: { className?: string }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden />;
}

type Tone = "ok" | "warn" | "bad" | "blue" | "ink" | "gold";
const toneCls: Record<Tone, string> = {
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
  blue: "bg-blue-soft text-blue-deep",
  ink: "bg-mist text-ink-2",
  gold: "bg-[#fff4cc] text-[#7a5700]",
};
export function Badge({ tone = "ink", children, dot }: { tone?: Tone; children: ReactNode; dot?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold leading-none ${toneCls[tone]}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function Field({ label, hint, children, className = "" }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-ink-3">{hint}</span>}
    </label>
  );
}

/** Bottom sheet on phones, centred dialog / side drawer on desktop. */
export function Sheet({
  open, onClose, children, title, side = "center", wide = false,
}: { open: boolean; onClose: () => void; children: ReactNode; title?: ReactNode; side?: "center" | "right"; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);

  const desktop =
    side === "right"
      ? `lg:inset-y-0 lg:right-0 lg:left-auto lg:top-0 lg:h-full lg:max-h-none ${wide ? "lg:w-[780px]" : "lg:w-[520px]"} lg:rounded-none lg:rounded-l-3xl`
      : `lg:inset-auto lg:left-1/2 lg:top-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-3xl lg:max-h-[88vh] ${wide ? "lg:w-[860px]" : "lg:w-[520px]"}`;

  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (!ready) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true">
          <motion.div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            className={`absolute inset-x-0 bottom-0 flex max-h-[92vh] flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl ${desktop}`}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 30, opacity: 0 }}
            transition={{ type: "spring", damping: 30, stiffness: 340 }}
          >
            <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-line lg:hidden" />
            {title !== undefined && (
              <div className="flex shrink-0 items-center justify-between gap-4 border-b border-line px-5 py-4 lg:px-6">
                <div className="min-w-0 text-lg font-bold">{title}</div>
                <button className="btn btn-line btn-icon shrink-0" onClick={onClose} aria-label="Close"><X className="h-4 w-4" /></button>
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.querySelector(".admin-narrow") || document.body,
  );
}

export function Logo({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  const own = useApp((s) => s.settings.logo_url);
  return (
    <span className={`inline-flex items-center ${light ? "rounded-lg bg-white px-2 py-1" : ""}`} aria-label="VBrand Packaging">
      <img src={own || "/media/brand/logo-2.webp"} alt="VBrand Packaging" width={727} height={240} className={compact ? "h-8 w-auto object-contain" : "h-10 w-auto object-contain lg:h-11"} />
    </span>
  );
}

/** Media framed like a press proof: crop marks + registration target. */
export function Proof({ children, className = "", label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <div className={`proof ${className}`}>
      <span className="mark tl" /><span className="mark tr" /><span className="mark bl" /><span className="mark br" />
      {children}
      {label && (
        <div className="pointer-events-none absolute -bottom-9 left-0 right-0 flex items-center justify-between text-[11px] text-ink-3">
          <span className="reg" />
          <span className="tabular">{label}</span>
          <span className="reg" />
        </div>
      )}
    </div>
  );
}

export function ColorBar({ className = "" }: { className?: string }) {
  return <div className={`colorbar ${className}`} aria-hidden><div className="colorbar-track" /></div>;
}

export function Empty({ icon, title, body, action }: { icon: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-line px-6 py-14 text-center">
      <div className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-blue-soft text-blue">{icon}</div>
      <div className="text-lg font-bold">{title}</div>
      {body && <p className="mt-1.5 max-w-sm text-sm text-ink-3">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** A quantity box. With a step above 1, only multiples of it are accepted: a typed number goes up to the next one. */
export function Stepper({ value, onChange, step = 1, unit }: { value: number; onChange: (n: number) => void; step?: number; unit?: string }) {
  const by = Math.max(1, Math.round(step) || 1), side = "w-12 text-xl font-bold text-ink-2 hover:bg-mist active:bg-line";
  return (
    <div className="flex items-stretch overflow-hidden rounded-xl border-[1.5px] border-line">
      <button type="button" className={side} onClick={() => { if (value > by) onChange((Math.ceil(value / by) - 1) * by); }} aria-label="Decrease">−</button>
      <input
        className="min-w-0 flex-1 border-x-[1.5px] border-line bg-white py-3 text-center text-base font-bold tabular outline-none"
        inputMode="numeric"
        value={value ? value.toLocaleString("en-KE") : ""}
        placeholder="Enter quantity"
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 8)) || 0)}
        onBlur={() => value > 0 && value % by !== 0 && onChange(Math.ceil(value / by) * by)}
        aria-label={unit ? `Quantity in ${unit}` : "Quantity"}
      />
      <button type="button" className={side} onClick={() => onChange((Math.floor(value / by) + 1) * by)} aria-label="Increase">+</button>
    </div>
  );
}
