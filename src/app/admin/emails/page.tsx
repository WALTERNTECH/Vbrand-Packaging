"use client";
import { Mail } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { dateTime } from "@/lib/format";
import { Badge } from "@/components/ui";
import { PageHead } from "@/components/admin/ui";

type Row = { id: number; kind: string; to_email: string; subject: string | null; status: "sent" | "failed" | "skipped"; error: string | null; created_at: string };

export default function Emails() {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    const load = () => supabase.from("vb_email_log").select("*").order("created_at", { ascending: false }).limit(300).then(({ data }) => setRows((data as Row[]) || []));
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, []);
  const skipped = rows?.some((r) => r.status === "skipped");

  return (
    <div className="space-y-5">
      <PageHead icon={Mail} title="Email Log" sub="Every welcome, order, payment and status email the system sends." />
      {skipped && <div className="rounded-2xl bg-warn-soft p-4 text-sm">Some emails were skipped because no sending key is set. <Link href="/admin/settings?tab=notifications" className="font-bold text-blue">Add it in Settings</Link>.</div>}
      <div className="overflow-hidden rounded-xl bg-white ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)]">
        {rows === null ? <div className="space-y-2 p-4">{[0, 1, 2].map((i) => <div key={i} className="skel h-12 rounded-xl" />)}</div> : rows.length === 0 ? <p className="p-10 text-center text-ink-3">No emails yet.</p> : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <Badge tone={r.status === "sent" ? "ok" : r.status === "failed" ? "bad" : "warn"}>{r.status === "sent" ? "Sent" : r.status === "failed" ? "Failed" : "Skipped"}</Badge>
                <div className="min-w-0 flex-1"><div className="truncate font-semibold">{r.subject}</div><div className="truncate text-xs text-ink-3">{r.to_email}{r.error ? ` · ${r.error}` : ""}</div></div>
                <div className="text-xs text-ink-3">{dateTime(r.created_at)}</div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
