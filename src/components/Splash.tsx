"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useApp } from "@/lib/store";
import { Logo } from "./ui";

const STEPS = ["Making the plates", "Inking the rollers", "Printing your film", "Sealing & cutting bags"];
const INKS = ["#00a6e2", "#e5007e", "#ffe500", "#191919"];

/** A tiny print line: film unwinds from a roll, runs through CMYK rollers, gets printed, cut and pops out as a pouch. */
export function PressLoader({ size = 300 }: { size?: number }) {
  return (
    <svg viewBox="0 0 340 170" width={size} height={(size * 170) / 340} aria-hidden className="overflow-visible">
      <defs>
        <clipPath id="vb-film"><rect x="58" y="86" width="222" height="20" /></clipPath>
        <clipPath id="vb-printed"><rect x="150" y="86" width="130" height="20" /></clipPath>
        <pattern id="vb-tile" width="34" height="20" patternUnits="userSpaceOnUse">
          <rect width="34" height="20" fill="#e8eefe" />
          <rect x="3" y="3" width="28" height="14" rx="3" fill="#191919" />
          <path d="M10 6h3l4 7 4-7h3l-6 10h-2z" fill="#fff" />
          <circle cx="27" cy="6.5" r="2" fill="#f5b700" />
        </pattern>
      </defs>

      {/* floor line */}
      <line x1="10" y1="152" x2="330" y2="152" stroke="#191919" strokeWidth="1.5" strokeDasharray="2 5" opacity=".35" />

      {/* frame of the press */}
      <rect x="128" y="40" width="44" height="112" rx="6" fill="#fff" stroke="#191919" strokeWidth="1.5" />
      <rect x="134" y="46" width="32" height="8" rx="2" fill="#e8eefe" stroke="#191919" strokeWidth="1" />
      {INKS.map((c, i) => (
        <motion.circle key={c} cx={140 + i * 7} cy={50} r={2.2} fill={c}
          animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.3 }} />
      ))}

      {/* film strip: clear before the press, printed after */}
      <rect x="58" y="86" width="222" height="20" fill="#eef2f7" stroke="#191919" strokeWidth="1.2" />
      <g clipPath="url(#vb-printed)">
        <motion.g animate={{ x: [0, 34] }} transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}>
          <rect x="82" y="86" width="240" height="20" fill="url(#vb-tile)" />
        </motion.g>
      </g>
      <g clipPath="url(#vb-film)">
        {[0, 1, 2, 3, 4].map((i) => (
          <motion.line key={i} y1="86" y2="106" stroke="#c9c6d1" strokeWidth="1"
            animate={{ x1: [60 + i * 20, 80 + i * 20], x2: [60 + i * 20, 80 + i * 20] }} transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }} />
        ))}
      </g>

      {/* the roll */}
      <circle cx="46" cy="96" r="30" fill="#e8eefe" stroke="#191919" strokeWidth="1.5" />
      <motion.g animate={{ rotate: 360 }} transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }}>
        <circle cx="46" cy="96" r="21" fill="none" stroke="#1d4fc4" strokeWidth="1" strokeDasharray="3 4" />
        <circle cx="46" cy="96" r="13" fill="none" stroke="#191919" strokeWidth="1" strokeDasharray="2 3" opacity=".5" />
        <line x1="46" y1="86" x2="46" y2="106" stroke="#191919" strokeWidth="1.5" />
        <line x1="36" y1="96" x2="56" y2="96" stroke="#191919" strokeWidth="1.5" />
      </motion.g>
      <circle cx="46" cy="96" r="5" fill="#191919" />

      {/* print rollers above and below the film */}
      {[{ cy: 72, dir: 1 }, { cy: 120, dir: -1 }].map((r) => (
        <g key={r.cy}>
          <circle cx="150" cy={r.cy} r="13" fill="#fff" stroke="#191919" strokeWidth="1.5" />
          <motion.g animate={{ rotate: 360 * r.dir }} transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}>
            {INKS.map((c, i) => {
              const a = (i * Math.PI) / 2;
              return <circle key={c} cx={150 + Math.cos(a) * 7.5} cy={r.cy + Math.sin(a) * 7.5} r="3" fill={c} stroke="#191919" strokeWidth=".6" />;
            })}
          </motion.g>
        </g>
      ))}

      {/* cutting blade */}
      <rect x="252" y="50" width="22" height="10" rx="2" fill="#191919" />
      <motion.path d="M256 60 h14 l-7 22 z" fill="#fff" stroke="#191919" strokeWidth="1.5"
        animate={{ y: [0, 0, 8, 0] }} transition={{ duration: 1.8, repeat: Infinity, times: [0, 0.55, 0.65, 0.8] }} />

      {/* finished pouch pops out */}
      <motion.g
        animate={{ x: [-24, 0, 0, 10], y: [0, -8, 0, 0], opacity: [0, 1, 1, 0], scale: [0.5, 1.05, 1, 0.95] }}
        transition={{ duration: 1.8, repeat: Infinity, times: [0.62, 0.75, 0.9, 1] }}>
        <path d="M290 98 h32 v6 c-1 18 -1 32 4 42 h-40 c5 -10 5 -24 4 -42 z" fill="#fff" stroke="#191919" strokeWidth="1.5" />
        <rect x="290" y="98" width="32" height="6" fill="#191919" />
        <rect x="296" y="112" width="20" height="14" rx="3" fill="#1d4fc4" />
        <path d="M301 116h2.5l3 5.5 3-5.5h2.5l-4.6 8h-1.8z" fill="#fff" />
        <circle cx="314" cy="116" r="1.6" fill="#f5b700" />
        <rect x="298" y="131" width="16" height="2" rx="1" fill="#191919" opacity=".25" />
      </motion.g>
    </svg>
  );
}

export default function Splash() {
  const booted = useApp((s) => s.booted);
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (booted) return;
    const t = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 700);
    return () => clearInterval(t);
  }, [booted]);

  return (
    <AnimatePresence>
      {!booted && (
        <motion.div
          key="splash"
          className="splash bg-hero fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.5, ease: [0.4, 0, 0.2, 1] } }}
          role="status"
          aria-label="Loading VBrand"
        >
          <div className="grid-floor" aria-hidden />
          <motion.div className="relative" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <Logo />
          </motion.div>
          <div className="relative mt-8"><PressLoader /></div>
          <div className="relative mt-6 h-6 overflow-hidden text-center text-[14px] text-ink-2">
            <AnimatePresence mode="wait">
              <motion.div key={step} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={{ duration: 0.25 }}>
                {STEPS[step]}…
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="relative mt-4 flex h-[6px] w-48 overflow-hidden rounded-full border border-ink bg-white">
            <motion.div className="flex h-full" initial={{ width: "6%" }} animate={{ width: "96%" }} transition={{ duration: 1.4, ease: [0.3, 0.7, 0.2, 1] }}>
              {INKS.map((c) => <span key={c} className="h-full flex-1" style={{ background: c }} />)}
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
