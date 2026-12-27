"use client";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";
import { supabase } from "@/lib/supabase";
import { loadCatalog, useApp } from "@/lib/store";
import type { Settings } from "@/lib/types";
import { Field, Spinner } from "@/components/ui";

const F = [["kra_pin", "KRA PIN", 20], ["vat_number", "VAT number", 20], ["bank_name", "Bank", 60], ["bank_account_name", "Account name", 80], ["bank_account_no", "Account number", 40], ["bank_branch", "Branch", 60], ["bank_swift", "Swift code", 20]] as const;
/** The tax and bank details printed on every invoice. Anything left empty is not printed. */
export default function InvoiceSetup({ onSaved }: { onSaved?: () => void }) {
  const s = useApp((x) => x.settings), [f, setF] = useState<Partial<Settings>>({}), [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true);
    // only what was changed here, so nothing another person just saved is put back
    const row = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, String(v ?? "").trim() || null]));
    if (!Object.keys(row).length) { setBusy(false); return onSaved?.(); }
    const { error } = await supabase.from("vb_settings").update(row).eq("id", 1);
    if (!error) await loadCatalog();
    setBusy(false);
    if (error) return toast.error(error.message);
    setF({}); toast.success("Invoice details saved"); onSaved?.();
  }
  return (
    <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
      {F.map(([k, l, m]) => <Field key={k} label={l}><input className="input" maxLength={m} value={(f[k] ?? s[k] ?? "") as string} onChange={(e) => setF({ ...f, [k]: k === "kra_pin" || k === "bank_swift" ? e.target.value.toUpperCase() : e.target.value })} /></Field>)}
      <p className="text-[14px] text-ink-3 sm:col-span-2">Only what you fill in is printed. The logo, company name, phone, email and address come from <Link className="font-semibold text-[#1d4fc4]" href="/admin/settings?tab=company">Company Profile</Link>.</p>
      <button className="btn btn-primary sm:col-span-2" disabled={busy}>{busy && <Spinner />} Save</button>
    </form>
  );
}
