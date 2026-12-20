"use client";
import type { ReactNode } from "react";
import { PressLoader } from "./Splash";
import { Logo } from "./ui";

/** Small full-screen page used while Canva hands control back to VBrand. */
export default function CanvaFrame({ busy, title, children }: { busy: boolean; title: string; children?: ReactNode }) {
  return (
    <div className="bg-hero relative grid min-h-dvh place-items-center overflow-hidden px-4">
      <div className="grid-floor" aria-hidden />
      <div className="relative w-full max-w-[440px] rounded-[20px] border border-ink bg-white p-6 text-center shadow-[6px_6px_0_#191919]">
        <div className="flex justify-center"><Logo /></div>
        {busy && <div className="mt-6 flex justify-center"><PressLoader size={260} /></div>}
        <h1 className="mt-5 text-[22px] font-medium leading-tight">{title}</h1>
        {children}
      </div>
    </div>
  );
}
