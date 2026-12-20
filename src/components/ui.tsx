"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, X } from "lucide-react";
import { useEffect, type ReactNode } from "react";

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

  return (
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
    </AnimatePresence>
  );
}

export function Logo({ compact = false, light = false }: { compact?: boolean; light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5" aria-label="V Brand Packaging">
      <span className="relative grid h-9 w-9 place-items-center rounded-[10px] bg-blue text-white shadow-[0_6px_14px_-6px_rgba(20,64,200,.7)]">
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden><path d="M3.5 4h4.2l4.3 11.2L16.3 4h4.2l-6.6 16h-3.8z" fill="currentColor" /></svg>
        <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-white bg-gold" />
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className={`text-[19px] font-extrabold tracking-tight wide ${light ? "text-white" : "text-ink"}`}>VBrand</span>
          <span className={`mt-0.5 text-[10.5px] font-semibold ${light ? "text-white/70" : "text-ink-3"}`}>Packaging & Printing</span>
        </span>
      )}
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

export function Stepper({ value, onChange, min = 1, step = 1, unit }: { value: number; onChange: (n: number) => void; min?: number; step?: number; unit?: string }) {
  return (
    <div className="flex items-stretch overflow-hidden rounded-xl border-[1.5px] border-line">
      <button type="button" className="w-12 text-xl font-bold text-ink-2 hover:bg-mist active:bg-line" onClick={() => onChange(Math.max(min, value - step))} aria-label="Decrease">−</button>
      <input
        className="min-w-0 flex-1 border-x-[1.5px] border-line bg-white py-3 text-center text-base font-bold tabular outline-none"
        inputMode="numeric"
        value={value ? value.toLocaleString("en-KE") : ""}
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "")) || 0)}
        onBlur={() => value < min && onChange(min)}
        aria-label={unit ? `Quantity in ${unit}` : "Quantity"}
      />
      <button type="button" className="w-12 text-xl font-bold text-ink-2 hover:bg-mist active:bg-line" onClick={() => onChange(value + step)} aria-label="Increase">+</button>
    </div>
  );
}
