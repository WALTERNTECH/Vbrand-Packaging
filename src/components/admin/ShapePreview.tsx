"use client";
import { useMemo } from "react";
import Mockup3D from "@/components/Mockup3D";
import type { Mockup } from "@/lib/types";

/** The chosen 3D shape with sample artwork carrying the product's name. */
export default function ShapePreview({ look, name, aspect }: { look: Mockup; name: string; aspect: number }) {
  const url = useMemo(() => {
    const c = document.createElement("canvas"), W = (c.width = 720), H = (c.height = Math.round(720 / aspect)), g = c.getContext("2d")!;
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#0b3fb0"; g.fillRect(0, 0, W, H * 0.3); g.fillRect(0, H * 0.9, W, H * 0.1);
    g.fillStyle = "#fda100"; g.fillRect(0, H * 0.3, W, H * 0.025);
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#ffffff"; g.font = `800 ${Math.min(110, H * 0.16)}px sans-serif`; g.fillText("VBrand", W / 2, H * 0.16);
    const lines: string[] = []; let size = Math.min(84, H * 0.11);
    for (; size > 24; size -= 6) {
      g.font = `800 ${size}px sans-serif`; lines.length = 0;
      for (const w of (name.trim() || "Your product").split(/\s+/)) { const last = lines[lines.length - 1], next = last ? `${last} ${w}` : w; if (last && g.measureText(next).width <= W * 0.82) lines[lines.length - 1] = next; else lines.push(w); }
      if (lines.length * size * 1.15 <= H * 0.5 && lines.every((l) => g.measureText(l).width <= W * 0.86)) break;
    }
    g.fillStyle = "#0b1d45"; lines.forEach((l, i) => g.fillText(l, W / 2, H * 0.61 + (i - (lines.length - 1) / 2) * size * 1.15));
    return c.toDataURL("image/png");
  }, [name, aspect]);
  return <><Mockup3D key={look} url={url} mockup={look} aspect={aspect} hint={false} className="h-[260px] overflow-hidden rounded-xl ring-1 ring-line" /><p className="mt-1.5 text-center text-[14px] text-ink-2">Sample artwork. Drag to turn, pinch to zoom.</p></>;
}
