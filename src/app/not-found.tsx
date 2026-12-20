import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function NotFound() {
  return (
    <section className="bg-hero relative overflow-hidden">
      <div className="grid-floor" aria-hidden />
      <div className="relative mx-auto flex min-h-[70dvh] max-w-[720px] flex-col items-center justify-center px-4 py-16 text-center">
        <div className="text-[96px] font-semibold leading-none tracking-[-.04em] lg:text-[140px]">
          4<span className="text-blue">0</span>4
        </div>
        <h1 className="mt-4 text-[24px] font-medium lg:text-[32px]">This page fell off the press</h1>
        <p className="mt-2 max-w-[44ch] text-ink-3">The link may be old or mistyped. Start a design or browse our packaging instead.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/studio" className="btn btn-primary">Start a design <ArrowRight className="h-4 w-4" /></Link>
          <Link href="/shop" className="btn btn-line">Browse products</Link>
        </div>
      </div>
    </section>
  );
}
