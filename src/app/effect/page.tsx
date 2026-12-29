"use client";
import { EffectCard, useEffects } from "@/components/site/Effect";
import { Btn, WaIcon, waUrl } from "@/components/site/SiteChrome";

/** The VBrand Effect: products before and after, uploaded by staff. */
export default function EffectPage() {
  const { list, failed, load } = useEffects();
  return (
    <div className="bg-[#eef3ff] pb-14">
      <div className="bg-[#032360] text-white"><div className="mx-auto max-w-[1536px] px-4 py-9 sm:py-12 lg:px-10"><h1 className="text-[38px] font-bold leading-[1.05] sm:text-[52px]">The <span className="text-[#fec300]">VBrand Effect</span></h1><p className="mt-2.5 max-w-[46ch] text-[17px] leading-snug text-white/85 sm:text-[19px]">The same product, before and after its new packaging. Slide each picture to see the difference.</p></div></div>
      <div className="mx-auto max-w-[1536px] px-4 pt-7 lg:px-10">
        {failed ? <p className="py-16 text-center text-[17px]">Couldn&apos;t load the pictures. <button className="font-semibold text-[#1d4fc4] underline underline-offset-4" onClick={load}>Try again</button></p>
          : !list ? <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="skel aspect-[4/3] rounded-[16px]" />)}</div>
          : list.length ? <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{list.map((e) => <EffectCard key={e.id} e={e} />)}</div>
          : <section className="grid overflow-hidden rounded-[18px] bg-white ring-1 ring-[#dbe3f6] lg:grid-cols-2"><img src="/media/mock/hero-full-range-m.webp" alt="VBrand sacks, bags, sleeves, labels, boxes and tags" className="h-full max-h-[380px] w-full object-cover object-[50%_65%]" /><div className="flex flex-col justify-center p-6 sm:p-10"><h2 className="text-[26px] font-bold leading-tight sm:text-[32px]">Your product could be the first one here</h2><p className="mt-2 text-[17px] text-[#33415f]">Our before and after pictures are on the way.</p></div></section>}
        <section className="mt-8 flex flex-wrap items-center justify-between gap-5 rounded-[18px] bg-[#012056] p-6 text-white sm:p-8"><h2 className="text-[26px] font-bold leading-tight sm:text-[32px]">What would yours <span className="text-[#fec300]">look like?</span></h2><div className="flex flex-wrap gap-3 max-sm:w-full"><Btn href="/quote" size="lg">Get my packaging quote</Btn><a href={waUrl("Hello VBrand, I'd like to talk to a packaging expert.")} target="_blank" rel="noreferrer" className="inline-flex h-[52px] items-center gap-2.5 whitespace-nowrap rounded-[11px] px-6 text-[18px] font-semibold text-[#fec300] ring-2 ring-inset ring-[#fec300] transition hover:bg-[#fec300] hover:text-[#0b1d45]"><WaIcon className="h-6 w-6" /> Talk to a packaging expert</a></div></section>
      </div>
    </div>
  );
}
