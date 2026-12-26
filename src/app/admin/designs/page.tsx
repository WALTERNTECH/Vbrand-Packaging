"use client";
import { Palette } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { timeAgo } from "@/lib/format";
import type { Design } from "@/lib/types";
import { PageHead } from "@/components/admin/ui";

export default function DesignsAdmin() {
  const customers = useAdmin((s) => s.customers);
  const products = useAdmin((s) => s.products);
  const [designs, setDesigns] = useState<Design[] | null>(null);
  useEffect(() => {
    supabase.from("vb_designs").select("id,user_id,product_id,name,preview_url,updated_at,created_at").order("updated_at", { ascending: false }).limit(300).then(({ data }) => setDesigns((data as Design[]) || []));
  }, []);
  const who = useMemo(() => Object.fromEntries((customers || []).map((c) => [c.id, c.business_name || c.full_name || c.email])), [customers]);
  const what = useMemo(() => Object.fromEntries((products || []).map((p) => [p.id, p.name])), [products]);

  return (
    <div className="space-y-5">
      <PageHead icon={Palette} title="Designs" sub="Everything customers have saved, including designs not ordered yet." />
      {designs === null ? <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-6">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skel aspect-[3/4] rounded-2xl" />)}</div> :
        designs.length === 0 ? <p className="rounded-[18px] bg-white p-10 text-center text-ink-3 border border-ink shadow-[3px_3px_0_#191919]">No saved designs yet.</p> : (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-6">
            {designs.map((d) => (
              <a key={d.id} href={d.preview_url || "#"} target="_blank" rel="noreferrer" className="group">
                <div className="checker grid aspect-[3/4] place-items-center overflow-hidden rounded-2xl p-3 ring-1 ring-line group-hover:ring-2 group-hover:ring-blue">{d.preview_url && <img src={d.preview_url} alt="" className="max-h-full max-w-full rounded shadow-sm" />}</div>
                <div className="mt-2 truncate text-sm font-bold">{d.name}</div>
                <div className="truncate text-xs text-ink-3">{who[d.user_id] || "Customer"} · {what[d.product_id || ""] || "Design"} · {timeAgo(d.updated_at)}</div>
              </a>
            ))}
          </div>
        )}
    </div>
  );
}
