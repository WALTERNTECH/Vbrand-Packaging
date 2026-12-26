"use client";
import { num } from "@/lib/format";

const nice = (top: number, n = 4) => { const raw = Math.max(top, 1) / n, p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => x >= raw)!; };
export const short = (n: number) => { const a = Math.abs(n); return a >= 1e6 ? `${+(n / 1e6).toFixed(2)}M` : a >= 1e4 ? `${+(n / 1e3).toFixed(1)}K` : num(Math.round(n)); };
export type Part = { label: string; value: number; color: string };

export function Donut({ parts, top, bottom, size = 150 }: { parts: Part[]; top: string[]; bottom: string; size?: number }) {
  const R = 60, C = 2 * Math.PI * R, total = parts.reduce((a, p) => a + p.value, 0); let off = 0;
  return (
    <svg viewBox="0 0 150 150" style={{ width: size, height: size }} className="shrink-0" role="img" aria-label={`${top.join(" ")} ${bottom}. ${parts.map((p) => `${p.label}: ${num(p.value)}`).join(", ")}`}>
      <circle cx="75" cy="75" r={R} fill="none" stroke="#e3e9f6" strokeWidth="24" />
      {total > 0 && parts.filter((p) => p.value > 0).map((p) => { const len = (p.value / total) * C, el = <circle key={p.label} cx="75" cy="75" r={R} fill="none" stroke={p.color} strokeWidth="24" strokeDasharray={`${Math.max(0.5, len - (len < C ? 1.5 : 0))} ${C}`} strokeDashoffset={-off} transform="rotate(-90 75 75)"><title>{`${p.label}: ${num(p.value)}`}</title></circle>; off += len; return el; })}
      {top.map((t, i) => <text key={i} x="75" y={(top.length > 1 ? 63 : 74) + i * 18} textAnchor="middle" fontSize={top.length > 1 ? 16.5 : 24} fontWeight="700" fill="#0b1d45">{t}</text>)}
      <text x="75" y={top.length > 1 ? 97 : 91} textAnchor="middle" fontSize="10.5" fontWeight="500" fill="#0b1d45">{bottom}</text>
    </svg>
  );
}

/** Two bars a month: money in beside money out. */
export function PairBars({ data, a, b }: { data: { label: string; a: number; b: number }[]; a: string; b: string }) {
  const step = nice(Math.max(...data.map((d) => Math.max(d.a, d.b)), 4)), n = Math.max(1, Math.ceil(Math.max(...data.map((d) => Math.max(d.a, d.b))) / step)), max = n * step, W = 400, h = 128, x0 = 40, w = (W - x0) / data.length, bw = Math.min(20, w * 0.36);
  return (
    <svg viewBox={`0 0 ${W} 160`} className="mt-1 w-full" role="img" aria-label={data.map((d) => `${d.label}: ${a} ${num(d.a)}, ${b} ${num(d.b)}`).join("; ")}>
      {Array.from({ length: n + 1 }, (_, i) => { const y = 8 + h * (1 - i / n); return <g key={i}><line x1={x0} x2={W} y1={y} y2={y} stroke={i ? "#e3e9f6" : "#a9b6d3"} /><text x={x0 - 6} y={y + 4} textAnchor="end" fontSize="12" fill="#0b1d45">{short(i * step)}</text></g>; })}
      {data.map((d, i) => { const c = x0 + i * w + w / 2, y = (v: number) => Math.max(v > 0 ? 2 : 0, (h * v) / max); return <g key={i}><rect x={c - bw - 1.5} y={8 + h - y(d.a)} width={bw} height={y(d.a)} rx="2.5" fill="#1370f5"><title>{`${d.label} ${a}: ${num(d.a)}`}</title></rect><rect x={c + 1.5} y={8 + h - y(d.b)} width={bw} height={y(d.b)} rx="2.5" fill="#ff8a1a"><title>{`${d.label} ${b}: ${num(d.b)}`}</title></rect><text x={c} y="154" textAnchor="middle" fontSize={data.length > 6 ? 10 : 12.5} fill="#0b1d45">{d.label}</text></g>; })}
    </svg>
  );
}

export function AreaLine({ data }: { data: { label: string; value: number }[] }) {
  const hi = Math.max(0, ...data.map((d) => d.value)), lo = Math.min(0, ...data.map((d) => d.value)), step = nice(Math.max(hi - lo, 4)), top = Math.max(step, Math.ceil(hi / step) * step), bot = Math.floor(lo / step) * step, W = 380, h = 128, x0 = 44;
  const X = (i: number) => x0 + 14 + (data.length > 1 ? (i * (W - x0 - 30)) / (data.length - 1) : 0), Y = (v: number) => 8 + (h * (top - v)) / (top - bot), pts = data.map((d, i) => `${X(i)},${Y(d.value)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} 160`} className="mt-1 w-full" role="img" aria-label={data.map((d) => `${d.label}: ${num(d.value)}`).join("; ")}>
      <defs><linearGradient id="cf" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#5a9bff" stopOpacity=".85" /><stop offset="1" stopColor="#cfe0ff" stopOpacity=".5" /></linearGradient></defs>
      {Array.from({ length: Math.round((top - bot) / step) + 1 }, (_, i) => { const v = bot + i * step; return <g key={i}><line x1={x0} x2={W} y1={Y(v)} y2={Y(v)} stroke={v ? "#e3e9f6" : "#a9b6d3"} /><text x={x0 - 6} y={Y(v) + 4} textAnchor="end" fontSize="12" fill="#0b1d45">{short(v)}</text></g>; })}
      <polygon points={`${X(0)},${Y(0)} ${pts} ${X(data.length - 1)},${Y(0)}`} fill="url(#cf)" /><polyline points={pts} fill="none" stroke="#1560e0" strokeWidth="3" />
      {data.map((d, i) => <g key={i}><circle cx={X(i)} cy={Y(d.value)} r="5" fill="#fff" stroke="#1560e0" strokeWidth="3"><title>{`${d.label}: ${num(d.value)}`}</title></circle><text x={X(i)} y="154" textAnchor="middle" fontSize="12.5" fill="#0b1d45">{d.label}</text></g>)}
    </svg>
  );
}
