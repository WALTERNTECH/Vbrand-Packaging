"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import Link from "next/link";
import { CheckCircle2, Circle, Copy, Eye, EyeOff, Link2, RefreshCw, SlidersHorizontal, Trash2, UserPlus } from "lucide-react";
import { callFn, notify, supabase } from "@/lib/supabase";
import { loadCatalog, useApp } from "@/lib/store";
import type { SecureSettings, Settings } from "@/lib/types";
import { Field, Spinner } from "@/components/ui";
import { PageHead, TopSearch } from "@/components/admin/ui";
import { BellSolid, Coins, Crate, Doc, Gear, Lorry, Office, People, Plant, Shield } from "@/components/admin/icons";
import SettingsHome, { Config, Data, LogoPick, Prefs, SCARD, Toggle, type Put } from "@/components/admin/SettingsHome";
import { Delivery, Production, Stock, Templates } from "@/components/admin/SettingsParts";

const TABS = [
  { id: "general", label: "General Settings", icon: Gear }, { id: "company", label: "Company Profile", icon: Office }, { id: "users", label: "Users & Roles", icon: People }, { id: "taxes", label: "Business & Taxes", icon: Coins },
  { id: "templates", label: "Invoices & Templates", icon: Doc }, { id: "production", label: "Production Settings", icon: Plant }, { id: "inventory", label: "Inventory Settings", icon: Crate }, { id: "delivery", label: "Delivery Settings", icon: Lorry },
  { id: "integrations", label: "Integrations", icon: Link2 }, { id: "notifications", label: "Notifications", icon: BellSolid }, { id: "backup", label: "Backup & Security", icon: Shield }, { id: "preferences", label: "System Preferences", icon: SlidersHorizontal },
];
/** Older links keep working. */
const OLD: Record<string, string> = { business: "company", email: "notifications", payments: "integrations", checkout: "taxes", team: "users" };
/** What the search box looks through. */
const FIND: [string, string, string][] = [
  ["Company name, phone, email and address", "company", "business profile tagline contact website"], ["Logo", "company", "picture brand"], ["WhatsApp number", "company", "phone chat"], ["Google review link", "company", "rating"], ["TikTok", "company", "social"],
  ["Add a staff login", "users", "user role permission access team password"], ["Remove a staff login", "users", "user team"], ["Admin setup code", "users", "access"],
  ["VAT", "taxes", "tax rate 16%"], ["Turnover Tax (TOT)", "taxes", "tax"], ["Currency", "taxes", "kes shilling money"], ["Financial year", "taxes", "year accounting"], ["Default location", "taxes", "factory"], ["Deposit and payment rules", "taxes", "checkout upfront percent"], ["Show prices on the site", "taxes", "price quote"],
  ["Invoice, quotation and delivery note words", "templates", "template terms notes dn"], ["KRA PIN, VAT number and bank details", "templates", "invoice bank account tax swift branch pin"], ["Document numbering", "templates", "prefix order number qt ord po dn inv"],
  ["Machines and lines", "production", "capacity manufacturing"], ["Factory for new jobs", "production", "plant"], ["What each product uses", "inventory", "materials stock deduct"], ["Low stock alerts", "inventory", "reorder level units"],
  ["Drivers and vehicles", "delivery", "fleet van truck"], ["Delivery zones", "delivery", "region route"], ["Lead times", "delivery", "days"],
  ["M-Pesa paybill or till", "integrations", "mpesa payment daraja stk"], ["KRA eTIMS", "integrations", "tax invoice kra"], ["WhatsApp messages", "integrations", "business api"], ["Canva and design tools", "integrations", "adobe imgly polotno"],
  ["Email alerts", "notifications", "gmail resend notification sms"], ["Backup and restore", "backup", "data export security"], ["Change my password", "backup", "security login"], ["Dark mode", "preferences", "theme night"], ["Automatic order numbers", "preferences", "auto"],
];

function Secret({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input className="input pr-12 font-mono text-sm" type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete="off" spellCheck={false} />
      <button type="button" className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-ink-3 hover:bg-mist" onClick={() => setShow(!show)} aria-label={show ? "Hide" : "Show"}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
    </div>
  );
}

function SettingsPage() {
  const params = useSearchParams();
  const router = useRouter();
  const session = useApp((s) => s.session);
  const asked = params.get("tab") || "general", tab = TABS.some((t) => t.id === (OLD[asked] || asked)) ? OLD[asked] || asked : "general";
  const go = (t: string) => { setQ(""); router.replace(t === "general" ? "/admin/settings" : `/admin/settings?tab=${t}`, { scroll: false }); window.scrollTo(0, 0); };
  const [q, setQ] = useState("");
  const [s, setS] = useState<Settings | null>(null);
  const [sec, setSec] = useState<SecureSettings | null>(null);
  const [admins, setAdmins] = useState<{ user_id: string; email: string; role: string; full_name?: string | null; must_change_password?: boolean }[]>([]);
  const [newAdmin, setNewAdmin] = useState("");
  const [staff, setStaff] = useState({ name: "", email: "", password: "", role: "staff" });
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [emails, setEmails] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    const [{ data: a }, { data: b }, { data: c }] = await Promise.all([
      supabase.from("vb_settings").select("*").eq("id", 1).single(),
      supabase.from("vb_secure_settings").select("*").eq("id", 1).single(),
      supabase.from("vb_admins").select("user_id,email,role,full_name,must_change_password").order("created_at"),
    ]);
    setS(a as Settings); setSec(b as SecureSettings); setAdmins((c as any) || []);
    setEmails(((a as Settings)?.notify_emails || []).join(", "));
    // Keep email links pointing at wherever this dashboard is hosted.
    const origin = window.location.origin;
    if (a && /^https:\/\//.test(origin) && !/localhost|127\.0\.0\.1/.test(origin) && (a as Settings).site_url !== origin) {
      await supabase.from("vb_settings").update({ site_url: origin }).eq("id", 1);
    }
  };
  useEffect(() => { load(); }, []);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  if (!s || !sec) return <div className="space-y-3"><div className="skel h-10 w-56 rounded-xl" /><div className="skel h-72 rounded-3xl" /></div>;
  const put: Put = async (p, done = "Saved") => {
    const was = s;
    setS({ ...s, ...p });
    const { error } = await supabase.from("vb_settings").update(p).eq("id", 1);
    if (error) { setS(was); toast.error(error.message); return false; }
    toast.success(done); loadCatalog(); return true;
  };
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean), found = words.length ? FIND.filter(([t, , k]) => words.every((w) => `${t} ${k}`.toLowerCase().includes(w.length > 3 ? w.replace(/s$/, "") : w))).slice(0, 7) : null;
  const set = (k: keyof Settings, v: any) => setS({ ...s, [k]: v });
  const setSecure = (k: keyof SecureSettings, v: any) => setSec({ ...sec, [k]: v });

  async function save(which: "public" | "secure" | "both") {
    setBusy("save");
    try {
      if (which !== "secure") {
        const list = emails.split(/[,\s;]+/).map((e) => e.trim().toLowerCase()).filter((e) => /.+@.+\..+/.test(e));
        const { id: _id, updated_at: _u, last_backup_at: _l, ...row } = s as any;
        const { error } = await supabase.from("vb_settings").update({ ...row, notify_emails: list, deposit_percent: Number(s!.deposit_percent) || 50, design_download_price: Number(s!.design_download_price) || 0, design_service_fee: Number(s!.design_service_fee) || 0 }).eq("id", 1);
        if (error) throw error;
      }
      if (which !== "public") {
        const { id: _id, updated_at: _u, internal_secret: _i, ...row } = sec as any;
        const trimmed = Object.fromEntries(Object.entries(row).map(([k, v]) => [k, typeof v === "string" ? v.trim() || null : v]));
        if (!trimmed.email_provider) trimmed.email_provider = "gmail";
        if (typeof trimmed.smtp_pass === "string") trimmed.smtp_pass = trimmed.smtp_pass.replace(/\s+/g, "");
        if (!trimmed.email_from || (trimmed.email_provider === "gmail" && /resend\.dev/.test(String(trimmed.email_from)))) trimmed.email_from = `${s!.business_name || "VBrand Packaging"} <${trimmed.smtp_user || "onboarding@resend.dev"}>`;
        const { error } = await supabase.from("vb_secure_settings").update(trimmed).eq("id", 1);
        if (error) throw error;
      }
      await Promise.all([load(), loadCatalog()]);
      toast.success("Saved. Changes are live.");
    } catch (e: any) { toast.error(e.message || "Couldn't save"); }
    finally { setBusy(null); }
  }

  async function testEmail() {
    setBusy("email");
    await save("both");
    const r: any = await notify("test");
    setBusy(null);
    const res = r?.results || [];
    if (!res.length) return toast.error("Add an alert email first");
    const failed = res.find((x: any) => x.status === "failed");
    if (failed) return toast.error(`Email failed: ${failed.error}`);
    if (res.some((x: any) => x.status === "skipped")) return toast.error("Add your Gmail address and app password (or a Resend key) first");
    toast.success(`Test email sent to ${res.map((x: any) => x.to).join(", ")}`);
  }
  async function connectC2B() {
    setBusy("c2b");
    try { const r: any = await callFn("vb-c2b", {}, "register"); toast.success(r.message); set("c2b_registered_at" as any, new Date().toISOString()); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  }

  async function testMpesa() {
    setBusy("mpesa");
    await save("both");
    try { const r: any = await callFn("vb-mpesa", {}, "test"); toast.success(r.message); }
    catch (e: any) { toast.error(e.message); }
    finally { setBusy(null); }
  }
  async function addAdmin() {
    const { error } = await supabase.rpc("vb_add_admin", { p_email: newAdmin });
    if (error) return toast.error(error.message);
    setNewAdmin(""); toast.success("Team member added"); load();
  }
  const tempPassword = () => { const a = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"; const r = crypto.getRandomValues(new Uint8Array(12)); let x = ""; r.forEach((b) => (x += a[b % a.length])); return `Vb-${x.slice(0, 4)}-${x.slice(4, 8)}-${x.slice(8)}`; };
  async function createStaff() {
    if (!staff.name.trim()) return toast.error("Enter their name");
    const password = staff.password || tempPassword();
    setBusy("staff");
    const { error } = await supabase.rpc("vb_admin_create_staff", { p_email: staff.email, p_password: password, p_name: staff.name, p_role: staff.role });
    setBusy(null);
    if (error) return toast.error(error.message);
    setCreated({ email: staff.email.trim().toLowerCase(), password });
    setStaff({ name: "", email: "", password: "", role: "staff" });
    toast.success("Login created"); load();
  }
  async function removeAdmin(id: string) {
    const { error } = await supabase.rpc("vb_admin_remove", { p_user: id });
    if (error) return toast.error(error.message);
    toast.success("Removed"); load();
  }
  async function newCode() {
    const code = Array.from(crypto.getRandomValues(new Uint8Array(5))).map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    const { error } = await supabase.from("vb_secure_settings").update({ admin_setup_code: code }).eq("id", 1);
    if (error) return toast.error(error.message);
    setSecure("admin_setup_code", code); toast.success("New setup code created");
  }

  const SaveBar = ({ which, extra }: { which: "public" | "secure" | "both"; extra?: React.ReactNode }) => (
    <div className="flex flex-wrap gap-2 pt-2">
      <button className="btn btn-primary" onClick={() => save(which)} disabled={!!busy}>{busy === "save" && <Spinner />} Save</button>
      {extra}
    </div>
  );

  return (
    <div className="fit-z">
      <PageHead icon={Gear} boxed title="Settings" sub="Manage your company, users, business preferences and system configuration." search={
        <div className="relative"><TopSearch value={q} onChange={setQ} placeholder="Search settings (e.g. VAT, users, templates)..." />
          {found && <div className="absolute inset-x-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl bg-white shadow-[0_18px_40px_-12px_rgba(1,32,86,.55)] ring-1 ring-line">{found.map(([t, id]) => <button key={t} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-[15px] font-medium hover:bg-mist" onClick={() => go(id)}>{t}<span className="shrink-0 text-[13px] text-ink-3">{TABS.find((x) => x.id === id)!.label}</span></button>)}{!found.length && <p className="px-4 py-3 text-[15px] text-ink-3">Nothing found</p>}</div>}</div>} />
      <div className="grid items-start gap-2.5 lg:grid-cols-[190px_minmax(0,1fr)] 2xl:grid-cols-[212px_minmax(0,1fr)]">
        <nav aria-label="Settings" className="no-scrollbar flex gap-1.5 overflow-x-auto lg:sticky lg:top-[78px] lg:block lg:overflow-hidden lg:rounded-xl lg:bg-white lg:shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)] lg:ring-1 lg:ring-line">
          {TABS.map((t) => <button key={t.id} aria-current={tab === t.id ? "page" : undefined} onClick={() => go(t.id)} className={`flex shrink-0 items-center gap-2 whitespace-nowrap px-3 py-2 text-left text-[14.5px] font-semibold text-[#0b1d45] transition max-lg:rounded-lg max-lg:ring-1 max-lg:ring-line lg:w-full lg:gap-3 lg:border-b lg:border-line lg:py-[9px] lg:last:border-0 2xl:py-[11px] 2xl:text-[16px] ${tab === t.id ? "bg-[#fec300]" : "bg-white hover:bg-mist"}`}><t.icon className={`h-5 w-5 shrink-0 text-[#012056] 2xl:h-6 2xl:w-6 ${t.icon === Link2 ? "-rotate-45" : ""}`} strokeWidth={2.4} />{t.label}</button>)}
        </nav>
        <div className="min-w-0">
        {tab === "general" && <SettingsHome s={s} put={put} go={go} onDone={load} />}
        {tab === "templates" && <Templates s={s} put={put} />}
        {tab === "production" && <Production s={s} put={put} />}
        {tab === "inventory" && <Stock s={s} put={put} />}
        {tab === "delivery" && <Delivery />}
        {tab === "preferences" && <div className="max-w-xl"><Prefs s={s} put={put} /></div>}
        {tab === "backup" && <div className="grid items-start gap-2.5 xl:grid-cols-2"><Data last={s.last_backup_at} onDone={load} /><section className={SCARD}><h2 className="text-[18px] font-bold 2xl:text-[20px]">Security</h2><ul className="mt-3 divide-y divide-line rounded-lg text-[15px] ring-1 ring-line"><li className="flex items-center justify-between gap-3 px-3.5 py-2.5"><span className="font-medium">Your email and password</span><Link href="/admin/profile" className="btn btn-out btn-sm">Change</Link></li><li className="flex items-center justify-between gap-3 px-3.5 py-2.5"><span className="font-medium">People who can sign in: {admins.length}</span><button className="btn btn-out btn-sm" onClick={() => go("users")}>See them</button></li></ul><p className="mt-3 text-[14px] text-ink-2">A backup file holds customer names, phones and orders, so keep it somewhere private. Passwords, keys and the locked production costs are not in it.</p></section></div>}
        {tab === "taxes" && <div className="mb-2.5 max-w-3xl"><Config s={s} put={put} /></div>}
        {["company", "users", "taxes", "integrations", "notifications"].includes(tab) && <div className={`${SCARD} max-w-3xl lg:!p-6`}>
        {tab === "company" && (
          <div className="space-y-4">
            <div className="flex justify-center rounded-xl bg-mist/60 p-4"><LogoPick s={s} put={put} /></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Company name"><input className="input" value={s.business_name} onChange={(e) => set("business_name", e.target.value)} /></Field>
              <Field label="Business type"><input className="input" value={s.business_type || ""} onChange={(e) => set("business_type", e.target.value)} /></Field>
              <Field label="Tagline"><input className="input" value={s.tagline || ""} onChange={(e) => set("tagline", e.target.value)} /></Field>
              <Field label="Phone" hint="Shown to customers and in emails"><input className="input" inputMode="tel" value={s.phone || ""} onChange={(e) => set("phone", e.target.value)} placeholder="07xx xxx xxx" /></Field>
              <Field label="WhatsApp number" hint="Turns on WhatsApp buttons across the app"><input className="input" inputMode="tel" value={s.whatsapp || ""} onChange={(e) => set("whatsapp", e.target.value)} placeholder="07xx xxx xxx" /></Field>
              <Field label="Email" hint="Shown on the website and on documents"><input className="input" type="email" value={s.public_email || ""} onChange={(e) => set("public_email", e.target.value.trim() || null)} /></Field>
              <Field label="Website"><input className="input" value={s.website || ""} onChange={(e) => set("website", e.target.value.trim() || null)} placeholder="www.vbrand.co.ke" /></Field>
              <Field label="Reply-to email" hint="Customers' replies to automatic emails come here"><input className="input" type="email" value={s.support_email || ""} onChange={(e) => set("support_email", e.target.value)} /></Field>
              <Field label="Google review link" hint="From your Google Business Profile: Ask for reviews, then copy the link. Adds a Rate us on Google button."><input className="input" type="url" value={s.google_review_url || ""} onChange={(e) => set("google_review_url", e.target.value.trim() || null)} placeholder="https://g.page/r/..." /></Field>
              <Field label="TikTok handle"><input className="input" value={s.tiktok || ""} onChange={(e) => set("tiktok", e.target.value.replace(/^@/, ""))} /></Field>
              <Field label="Address" className="sm:col-span-2"><input className="input" value={s.address || ""} onChange={(e) => set("address", e.target.value)} /></Field>
            </div>
            <SaveBar which="public" />
          </div>
        )}

        {tab === "notifications" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 rounded-xl bg-mist p-4 text-[15px]"><span><b>Email/WhatsApp Notifications</b><span className="block text-ink-3">Off: only sign-in codes are sent.</span></span><Toggle on={s.notifications_on !== false} label="Email/WhatsApp Notifications" onChange={(v) => put({ notifications_on: v, wa_enabled: v && !!s.wa_phone_number_id })} /></div>
            <div className="flex items-center justify-between gap-4 rounded-xl p-4 text-[15px] ring-1 ring-line"><span><b>SMS</b><span className="block text-ink-3">Not connected. It needs an SMS account.</span></span></div>
            <Field label="Send new-order alerts to" hint="Separate several addresses with commas. New orders, payments and sign-ups go here."><input className="input" value={emails} onChange={(e) => setEmails(e.target.value)} placeholder="orders@vbrand.co.ke, owner@gmail.com" /></Field>
            <div className="rounded-xl bg-white p-4 ring-1 ring-line">
              <div className="text-sm font-medium">What gets sent automatically</div>
              <ul className="mt-2 grid gap-1.5 text-sm text-ink-2 sm:grid-cols-2">
                {["6-digit code to confirm a new account", "Sign-in code and password-reset code", "Welcome email after sign-up", "Design request received, with the brief", "Order received and payment confirmed", "Every production stage update"].map((t) => <li key={t} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-ok" />{t}</li>)}
              </ul>
            </div>
            <div className="flex gap-2">
              {[["gmail", "Gmail account"], ["resend", "Resend"]].map(([id, label]) => (
                <button key={id} type="button" onClick={() => setSecure("email_provider", id)} className={`rounded-full border border-ink px-4 py-2 text-sm ${(sec.email_provider || "gmail") === id ? "bg-ink text-white" : "bg-white hover:bg-mist"}`}>{label}</button>
              ))}
            </div>
            {(sec.email_provider || "gmail") === "gmail" ? (
              <>
                <div className="rounded-2xl bg-mist p-4 text-sm text-ink-2">
                  Sends from your Gmail inbox to any customer. Free, up to about 500 emails a day.
                  <ol className="mt-2 list-decimal space-y-1 pl-5">
                    <li>Sign in to the Gmail account at <b>myaccount.google.com</b> and turn on <b>2-Step Verification</b>.</li>
                    <li>Open <b>myaccount.google.com/apppasswords</b>, type a name such as "VBrand site" and press Create.</li>
                    <li>Copy the 16-letter app password and paste it below. Your normal Gmail password won&apos;t work here.</li>
                  </ol>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Gmail address"><input className="input" type="email" value={sec.smtp_user || ""} onChange={(e) => setSecure("smtp_user", e.target.value)} placeholder="vbrand.africa@gmail.com" /></Field>
                  <Field label="App password" hint="16 letters, spaces are fine"><Secret value={sec.smtp_pass || ""} onChange={(v) => setSecure("smtp_pass", v)} placeholder="abcd efgh ijkl mnop" /></Field>
                </div>
                <Field label="Sender name" hint='What customers see, e.g. VBrand Packaging <vbrand.africa@gmail.com>'><input className="input" value={sec.email_from || ""} onChange={(e) => setSecure("email_from", e.target.value)} /></Field>
              </>
            ) : (
              <>
                <div className="rounded-2xl bg-mist p-4 text-sm text-ink-2">
                  <b>Resend</b> is free for 3,000 emails a month. Create an account at resend.com and copy an API key. Verify your own domain in Resend (e.g. orders@vbrand.co.ke); until then emails only reach the address you signed up to Resend with.
                </div>
                <Field label="Resend API key"><Secret value={sec.resend_api_key || ""} onChange={(v) => setSecure("resend_api_key", v)} placeholder="re_..." /></Field>
                <Field label="Send emails from" hint='Format: Name <address@yourdomain.com>'><input className="input" value={sec.email_from || ""} onChange={(e) => setSecure("email_from", e.target.value)} /></Field>
              </>
            )}
            <SaveBar which="both" extra={<button className="btn btn-out" onClick={testEmail} disabled={!!busy}>{busy === "email" && <Spinner />} Send test email</button>} />
          </div>
        )}

        {tab === "integrations" && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="M-Pesa type"><select className="input" value={s.mpesa_type} onChange={(e) => set("mpesa_type", e.target.value)}><option value="paybill">Paybill</option><option value="till">Buy Goods (Till)</option></select></Field>
              <Field label={s.mpesa_type === "till" ? "Store number (head office)" : "Paybill number"} hint={s.mpesa_type === "till" ? "Used as BusinessShortCode for the prompt" : "Shortcode customers pay to"}><input className="input tabular" inputMode="numeric" value={s.mpesa_shortcode || ""} onChange={(e) => set("mpesa_shortcode", e.target.value)} /></Field>
              {s.mpesa_type === "till" && <Field label="Till number" hint="The till customers see"><input className="input tabular" inputMode="numeric" value={s.mpesa_till_number || ""} onChange={(e) => set("mpesa_till_number", e.target.value)} /></Field>}
            </div>

            <section className="rounded-2xl border border-line p-4">
              <label className="flex items-center justify-between gap-4"><span><b>Pay with code</b><span className="block text-sm text-ink-3">Customers pay to your number, then enter the M-Pesa code. You confirm it in Orders.</span></span><input type="checkbox" checked={s.manual_payment_enabled} onChange={(e) => set("manual_payment_enabled", e.target.checked)} className="h-6 w-6 accent-blue" /></label>
              {s.manual_payment_enabled && <Field label="Instructions shown to customers" className="mt-3"><textarea className="input" value={s.manual_payment_instructions || ""} onChange={(e) => set("manual_payment_instructions", e.target.value)} /></Field>}
            </section>

            <section className="rounded-2xl border border-line p-4">
              <label className="flex items-center justify-between gap-4"><span><b>M-Pesa prompt (STK push)</b><span className="block text-sm text-ink-3">Customers get a PIN prompt on their phone and payment confirms automatically. Needs Daraja API keys.</span></span><input type="checkbox" checked={s.mpesa_stk_enabled} onChange={(e) => set("mpesa_stk_enabled", e.target.checked)} className="h-6 w-6 accent-blue" /></label>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label="Environment"><select className="input" value={sec.mpesa_env} onChange={(e) => setSecure("mpesa_env", e.target.value)}><option value="sandbox">Sandbox (testing)</option><option value="production">Production (live money)</option></select></Field>
                <div />
                <Field label="Consumer key"><Secret value={sec.mpesa_consumer_key || ""} onChange={(v) => setSecure("mpesa_consumer_key", v)} /></Field>
                <Field label="Consumer secret"><Secret value={sec.mpesa_consumer_secret || ""} onChange={(v) => setSecure("mpesa_consumer_secret", v)} /></Field>
                <Field label="Passkey" className="sm:col-span-2"><Secret value={sec.mpesa_passkey || ""} onChange={(v) => setSecure("mpesa_passkey", v)} /></Field>
              </div>
              <p className="mt-3 text-xs text-ink-3">Testing? Use Safaricom's sandbox shortcode 174379 with the sandbox passkey and keys from developer.safaricom.co.ke. Payment confirmations arrive automatically, no URL setup needed.</p>
            </section>
            <section className="rounded-2xl border border-line p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span><b>Paybill / till payments (C2B)</b><span className="block text-sm text-ink-3">Customers who pay straight to your number using the order number as the account are matched, marked paid and invoiced automatically.</span></span>
                <button className="btn btn-ink" onClick={connectC2B} disabled={!!busy}>{busy === "c2b" && <Spinner />} {(s as any).c2b_registered_at ? "Reconnect" : "Connect paybill"}</button>
              </div>
              <p className="mt-2 text-xs text-ink-3">{(s as any).c2b_registered_at ? `Connected ${new Date((s as any).c2b_registered_at).toLocaleString("en-KE")}.` : "Save your shortcode and keys first, then press Connect."} Payments with an unknown account number appear in Accounting → Unmatched payments.</p>
            </section>
            <SaveBar which="both" extra={<button className="btn btn-out" onClick={testMpesa} disabled={!!busy}>{busy === "mpesa" && <Spinner />} Test connection</button>} />
          </div>
        )}

        {tab === "taxes" && (
          <div className="space-y-4">
            <label className="mb-5 flex items-start gap-3 rounded-xl bg-mist p-4 text-sm"><input type="checkbox" className="mt-0.5 h-5 w-5 accent-blue" checked={s.show_prices !== false} onChange={(e) => set("show_prices", e.target.checked)} /><span><b>Show prices on the site</b><span className="block text-ink-3">Off: clients see “Get a Custom Quote”, and you set the price on each order.</span></span></label>
            <Field label="When customers pay for print orders">
              <select className="input" value={s.print_payment_mode} onChange={(e) => set("print_payment_mode", e.target.value)}>
                <option value="deposit">Deposit upfront, balance later</option>
                <option value="full">Full amount upfront</option>
                <option value="quote">No payment until we confirm the price</option>
              </select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-3">
              {s.print_payment_mode === "deposit" && <Field label="Deposit %"><input className="input" inputMode="numeric" value={s.deposit_percent} onChange={(e) => set("deposit_percent", e.target.value)} /></Field>}
              <Field label="Design download price" hint="0 makes downloads free"><input className="input" inputMode="decimal" value={s.design_download_price} onChange={(e) => set("design_download_price", e.target.value)} /></Field>
              <Field label="Design service fee" hint="When VBrand designs or polishes"><input className="input" inputMode="decimal" value={s.design_service_fee} onChange={(e) => set("design_service_fee", e.target.value)} /></Field>
            </div>
            <SaveBar which="public" />
          </div>
        )}

        {tab === "integrations" && (
          <div className="mt-6 space-y-5 border-t border-line pt-6">
            {[["KRA eTIMS", "Not connected. It needs VBrand's eTIMS details from KRA."], ["ERP", "Not connected."]].map(([n, d]) => <div key={n} className="flex items-center justify-between gap-3 rounded-xl p-4 ring-1 ring-line"><span><b className="font-medium">{n}</b><span className="block text-sm text-ink-3">{d}</span></span></div>)}
            <div className="flex items-center justify-between gap-3 rounded-xl p-4 ring-1 ring-line"><span><b className="font-medium">WhatsApp messages</b><span className="block text-sm text-ink-3">{s.wa_phone_number_id ? "Set up" : "Not connected yet"}</span></span><Link href="/admin/whatsapp" className="btn btn-out btn-sm">Open</Link></div>
            <div className="rounded-2xl bg-lilac p-4 text-sm text-ink-2">
              Paste a key and press Save. The editor appears in the Design Studio under <b>Pro editors</b> straight away; remove the key to turn it off. Whatever customers make there comes back onto the VBrand canvas, so the 3D preview, orders and print files work as usual.
            </div>
            {([
              { name: "Adobe Express Embed SDK", where: "developer.adobe.com → Adobe Express Embed SDK → create a project, then copy the Client ID. Add this site's address to the project's allowed domains.", field: "adobe_express_client_id", label: "Client ID", live: true },
              { name: "IMG.LY CreativeEditor SDK", where: "img.ly → sign up → Dashboard → copy your licence key (a free trial key works for testing).", field: "imgly_license_key", label: "Licence key", live: true },
              { name: "Canva Connect API", where: "canva.dev → Your integrations → Create an integration (public). Copy the Client ID and generate a secret, then set the scopes and the two addresses shown below.", field: "canva_client_id", label: "Client ID", live: true },
              { name: "Polotno SDK", where: "polotno.com → Cabinet → copy your API key.", field: "polotno_api_key", label: "API key", live: false },
            ] as const).map((x) => {
              const v = (s as any)[x.field] as string | null;
              const ready = !!v && (x.field !== "canva_client_id" || !!sec.canva_client_secret);
              return (
                <section key={x.field} className="rounded-xl bg-white p-4 ring-1 ring-line">
                  <div className="flex items-start justify-between gap-3">
                    <div><div className="font-medium">{x.name}</div><p className="mt-0.5 text-xs text-ink-3">{x.where}</p></div>
                    <span className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${ready && x.live ? "bg-ok/15 text-ok" : v ? "bg-gold/20 text-ink-2" : "bg-mist text-ink-3"}`}>
                      {ready && x.live ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
                      {ready && x.live ? "Connected" : v && x.live ? "Needs the secret" : v ? "Key saved · connector coming" : "Not connected"}
                    </span>
                  </div>
                  <Field label={x.label} className="mt-3"><Secret value={v || ""} onChange={(val) => set(x.field as keyof Settings, val.trim() || null)} /></Field>
                  {x.field === "canva_client_id" && (
                    <>
                      <Field label="Client secret" className="mt-3"><Secret value={sec.canva_client_secret || ""} onChange={(val) => setSecure("canva_client_secret", val)} /></Field>
                      <div className="mt-4 space-y-2 rounded-xl bg-mist p-3 text-xs text-ink-2">
                        <div className="font-medium text-ink">Paste these into your Canva integration</div>
                        {[
                          ["Authentication → Redirect URL", `${origin}/canva/callback`],
                          ["Return navigation → Return URL", `${origin}/canva/return`],
                          ["Scopes (read + write)", "asset, design:content, design:meta"],
                        ].map(([k, v]) => (
                          <div key={k} className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-2">
                            <span className="min-w-0"><span className="block text-ink-3">{k}</span><code className="block truncate font-mono text-[12px] text-ink">{v}</code></span>
                            <button type="button" className="grid h-8 w-8 shrink-0 place-items-center rounded-md hover:bg-mist" onClick={() => { navigator.clipboard?.writeText(v); toast.success("Copied"); }} aria-label={`Copy ${k}`}><Copy className="h-3.5 w-3.5" /></button>
                          </div>
                        ))}
                        <p>Turn on <b>Return navigation</b> in the integration. Until Canva approves it, only you and your team can use it; after approval every customer can.</p>
                      </div>
                    </>
                  )}
                </section>
              );
            })}
            <SaveBar which="both" />
          </div>
        )}

        {tab === "users" && (
          <div className="space-y-6">
            <ul className="divide-y divide-line rounded-2xl border border-ink">
              {admins.map((a) => (
                <li key={a.user_id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-lilac text-xs font-semibold uppercase">{(a.full_name || a.email || "Staff").slice(0, 2)}</span>
                    <span className="min-w-0"><b className="block truncate font-medium">{a.full_name || a.email}</b><span className="block truncate text-xs text-ink-3">{a.email} · {a.role}{a.must_change_password ? " · hasn't signed in yet" : ""}</span></span>
                  </span>
                  {a.user_id !== session?.user.id && a.role !== "owner" && <button className="grid h-9 w-9 place-items-center rounded-lg text-ink-3 hover:bg-bad/10 hover:text-bad" onClick={() => removeAdmin(a.user_id)} aria-label={`Remove ${a.email}`}><Trash2 className="h-4 w-4" /></button>}
                </li>
              ))}
            </ul>

            <section className="rounded-2xl border border-line p-4">
              <div className="flex items-center gap-2 font-medium"><UserPlus className="h-4 w-4 text-blue" /> Create a staff login</div>
              <p className="mt-1 text-sm text-ink-3">They sign in at /admin with this email and temporary password, then choose their own password.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field label="Name"><input className="input" value={staff.name} onChange={(e) => setStaff({ ...staff, name: e.target.value })} /></Field>
                <Field label="Email"><input className="input" type="email" value={staff.email} onChange={(e) => setStaff({ ...staff, email: e.target.value })} /></Field>
                <Field label="Temporary password" hint="Leave empty to generate one"><input className="input font-mono" value={staff.password} onChange={(e) => setStaff({ ...staff, password: e.target.value })} autoComplete="new-password" /></Field>
                <Field label="Access"><select className="input" value={staff.role} onChange={(e) => setStaff({ ...staff, role: e.target.value })}><option value="staff">Staff: orders and production</option><option value="admin">Admin: everything, incl. team</option></select></Field>
              </div>
              <button className="btn btn-primary mt-4" onClick={createStaff} disabled={!!busy || !staff.email}>{busy === "staff" && <Spinner />} Create login</button>
              {created && (
                <div className="mt-4 rounded-xl border border-ink bg-lilac p-3 text-sm">
                  <div className="font-medium">Share these once. They must change the password when they sign in.</div>
                  <div className="mt-2 font-mono">{created.email}<br />{created.password}</div>
                  <button className="btn btn-out btn-sm mt-2" onClick={() => { navigator.clipboard?.writeText(`${location.origin}/admin\n${created.email}\n${created.password}`); toast.success("Copied"); }}><Copy className="h-4 w-4" /> Copy</button>
                </div>
              )}
            </section>

            <details className="rounded-2xl bg-mist p-4">
              <summary className="cursor-pointer text-sm font-medium">Other ways to add people</summary>
              <div className="mt-3">
                <div className="field-label">Give an existing customer account admin access</div>
                <div className="flex gap-2"><input className="input" type="email" value={newAdmin} onChange={(e) => setNewAdmin(e.target.value)} placeholder="Their account email" /><button className="btn btn-ink" onClick={addAdmin}>Add</button></div>
              </div>
              <div className="mt-4 text-sm font-medium">Admin setup code</div>
              <p className="mt-1 text-sm text-ink-3">Anyone signed in with this code can activate admin access at /admin. Change it after sharing.</p>
              <div className="mt-3 flex items-center gap-3"><code className="rounded-lg bg-white px-3 py-2 text-lg font-bold tracking-widest">{sec.admin_setup_code}</code><button className="btn btn-out btn-sm" onClick={newCode}><RefreshCw className="h-4 w-4" /> New code</button></div>
            </details>
          </div>
        )}
        </div>}
        </div>
      </div>
    </div>
  );
}

export default function AdminSettings() { return <Suspense><SettingsPage /></Suspense>; }
