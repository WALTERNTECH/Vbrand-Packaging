/** The client's VBrand mark (nested V with a drop triangle) and wordmark, in brand blue. */
export function BrandMark({ className = "h-10 w-10", light = false }: { className?: string; light?: boolean }) {
  const id = light ? "vbm-l" : "vbm";
  return (
    <svg viewBox="0 0 120 128" className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={light ? "#ffffff" : "#2f6bff"} />
          <stop offset="1" stopColor={light ? "#cfe0ff" : "#0a2a8a"} />
        </linearGradient>
      </defs>
      <g fill="none" stroke={`url(#${id})`} strokeWidth="8" strokeLinejoin="miter" strokeLinecap="square">
        <path d="M6 8h30l24 50 24-50h30L60 102z" />
        <path d="M34 26l26 54 26-54" />
        <path d="M46 112h28l-14 12z" />
      </g>
    </svg>
  );
}

export default function BrandLogo({ light = false, size = "md" }: { light?: boolean; size?: "sm" | "md" | "lg" }) {
  const s = { sm: ["h-8 w-8", "text-[19px]", "text-[8px]"], md: ["h-[52px] w-[52px]", "text-[30px]", "text-[11.5px]"], lg: ["h-16 w-16", "text-[40px]", "text-[14px]"] }[size];
  return (
    <span className="inline-flex items-center gap-2" aria-label="VBrand Packaging">
      <BrandMark className={s[0]} light={light} />
      <span className="leading-none">
        <span className={`block font-[800] tracking-[-0.02em] ${s[1]} ${light ? "text-white" : "text-[#0a2a8a]"}`}>VBRAND</span>
        <span className={`mt-0.5 block font-semibold tracking-[0.32em] ${s[2]} ${light ? "text-[#ffc21a]" : "text-[#1e4fd8]"}`}>PACKAGING</span>
      </span>
    </span>
  );
}
