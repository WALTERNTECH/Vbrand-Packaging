"use client";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { CalendarHeart, Gift, Megaphone, Send, MessageCircle } from "lucide-react";
import { callFn, supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { timeAgo } from "@/lib/format";
import { Spinner } from "@/components/ui";
import { PageHead } from "@/components/admin/ui";
import Broadcast, { loadContacts, type Contact } from "@/components/admin/Broadcast";

const CARD = "rounded-xl bg-white p-4 ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)] lg:p-5";
type Holiday = { day: string; name: string; message: string; enabled: boolean };

export default function WhatsApp() {
  const [people, setPeople] = useState<Contact[] | null>(null), [lost, setLost] = useState(false);
  const getPeople = () => { setLost(false); loadContacts().then(setPeople).catch(() => setLost(true)); };
  const customers = useAdmin((s) => s.customers);
  const loadCustomers = useAdmin((s) => s.loadCustomers);
  const [cfg, setCfg] = useState<any>(null);
  const [token, setToken] = useState("");
  const [hol, setHol] = useState<Holiday[]>([]);
  const [camps, setCamps] = useState<any[]>([]);
  const [msg, setMsg] = useState({ title: "", message: "", when: "" });
  const [testTo, setTestTo] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const load = () => {
    supabase.from("vb_settings").select("wa_enabled, wa_phone_number_id, wa_template_name, wa_template_lang, wa_anniversary_message, wa_quote_message, wa_alert_phone").eq("id", 1).single().then(({ data }) => setCfg(data));
    supabase.from("vb_secure_settings").select("wa_access_token").eq("id", 1).single().then(({ data }) => setToken(data?.wa_access_token || ""));
    supabase.from("vb_wa_holidays").select("*").gte("day", new Date().toISOString().slice(0, 10)).order("day").then(({ data }) => setHol((data as Holiday[]) || []));
    supabase.from("vb_wa_campaigns").select("*").order("created_at", { ascending: false }).limit(30).then(({ data }) => setCamps(data || []));
  };
  useEffect(() => { load(); getPeople(); if (!customers) loadCustomers(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const reach = (people || []).filter((c) => !c.opt_out).length;
  const today = new Date().toISOString().slice(5, 10);
  const annToday = useMemo(() => (customers || []).filter((c: any) => c.anniversary && String(c.anniversary).slice(5, 10) === today), [customers, today]);
  const ready = cfg?.wa_enabled && cfg?.wa_phone_number_id && token;

  async function saveCfg() {
    setBusy("save");
    const a = await supabase.from("vb_settings").update(cfg).eq("id", 1);
    const b = await supabase.from("vb_secure_settings").update({ wa_access_token: token || null }).eq("id", 1);
    setBusy(null);
    if (a.error || b.error) return toast.error((a.error || b.error)!.message);
    toast.success("WhatsApp settings saved");
  }
  async function test() {
    setBusy("test");
    try { const r: any = await callFn("vb-whatsapp", { phone: testTo }, "test"); toast.success(r.message); } catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  }
  async function send() {
    if (msg.message.trim().length < 3) return toast.error("Write your message");
    if (!confirm(msg.when ? `Schedule this message to ${reach} contacts?` : `Send this message to ${reach} contacts now?`)) return;
    setBusy("send");
    try { const r: any = await callFn("vb-whatsapp", { title: msg.title, message: msg.message, send_at: msg.when ? new Date(msg.when).toISOString() : null }, "send"); toast.success(r.message); setMsg({ title: "", message: "", when: "" }); load(); }
    catch (e: any) { toast.error(e.message); } finally { setBusy(null); }
  }
  async function saveHoliday(h: Holiday) {
    const { error } = await supabase.from("vb_wa_holidays").update({ message: h.message, enabled: h.enabled }).eq("day", h.day);
    if (error) toast.error(error.message); else toast.success(`${h.name} saved`);
  }

  if (!cfg) return <div className="skel h-64 rounded-2xl" />;
  return (
    <div className="space-y-5">
      <PageHead icon={MessageCircle} title="WhatsApp Messages" sub={<>Send one message to everyone who ever asked for a quotation, bought from you or signed up. {people ? `${reach} contact${reach === 1 ? "" : "s"} can be reached.` : ""}</>} />

      {!ready && <div className="rounded-[14px] bg-[#fff6d6] p-4 text-[14px] text-[#5c4500]"><b>Not connected yet.</b> Fill in the WhatsApp Business details below and switch it on. Until then nothing is sent on its own. You can still press Message beside a contact below to send your text one by one.</div>}

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className={CARD}>
          <h2 className="flex items-center gap-2 font-bold"><Megaphone className="h-5 w-5 text-blue" /> Message to all contacts</h2>
          <div className="mt-3 space-y-3">
            <label className="block"><span className="field-label">Title (for your records)</span><input className="input" value={msg.title} onChange={(e) => setMsg({ ...msg, title: e.target.value })} placeholder="Holiday offer" /></label>
            <label className="block"><span className="field-label">Message</span><textarea className="input min-h-[120px]" maxLength={1000} value={msg.message} onChange={(e) => setMsg({ ...msg, message: e.target.value })} placeholder="Get 10% off printed bread bags ordered before 31 December. Reply to order." /></label>
            <p className="text-[13px] text-ink-3">Each contact receives: “Hello <i>first name</i>, <i>your message</i>”.</p>
            <div className="flex flex-wrap items-end gap-3">
              <label className="block"><span className="field-label">Send later (optional)</span><input type="datetime-local" className="input" value={msg.when} onChange={(e) => setMsg({ ...msg, when: e.target.value })} /></label>
              <button className="btn btn-primary" disabled={!!busy || !reach} onClick={send}>{busy === "send" ? <Spinner /> : <Send className="h-4 w-4" />} {msg.when ? "Schedule" : `Send to ${reach}`}</button>
            </div>
          </div>
        </div>

        <div className={CARD}>
          <h2 className="flex items-center gap-2 font-bold"><Gift className="h-5 w-5 text-blue" /> Business anniversaries</h2>
          <p className="mt-1 text-[14px] text-ink-3">Clients add their business anniversary in their account. On the day, at 9:00 am, this greeting goes out automatically.</p>
          <textarea className="input mt-3 min-h-[100px]" value={cfg.wa_anniversary_message || ""} onChange={(e) => setCfg({ ...cfg, wa_anniversary_message: e.target.value })} />
          <p className="mt-2 text-[13px] text-ink-3">{annToday.length ? `Today: ${annToday.map((c: any) => c.business_name || c.full_name).join(", ")}` : "No anniversaries today."}</p>
          <button className="btn btn-ink btn-sm mt-3" onClick={saveCfg} disabled={!!busy}>Save greeting</button>
        </div>
      </div>

      <Broadcast list={people} failed={lost} message={msg.message} onChange={setPeople} onRetry={getPeople} />

      <div className={CARD}>
        <h2 className="flex items-center gap-2 font-bold"><MessageCircle className="h-5 w-5 text-blue" /> When a quotation request comes in</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-[1.6fr_1fr]">
          <label className="block"><span className="field-label">The customer gets this on WhatsApp and email</span><textarea className="input min-h-[100px]" maxLength={600} value={cfg.wa_quote_message || ""} onChange={(e) => setCfg({ ...cfg, wa_quote_message: e.target.value })} /></label>
          <label className="block"><span className="field-label">Your team is told on this WhatsApp number</span><input className="input tabular" inputMode="tel" value={cfg.wa_alert_phone || ""} onChange={(e) => setCfg({ ...cfg, wa_alert_phone: e.target.value })} placeholder="0712 345 678" /><span className="mt-1.5 block text-[13px] text-ink-3">Use a different number from the one that sends the messages. WhatsApp can&apos;t message itself.</span></label>
        </div>
        <button className="btn btn-ink btn-sm mt-3" onClick={saveCfg} disabled={!!busy}>Save</button>
      </div>

      <div className={CARD}>
        <h2 className="flex items-center gap-2 font-bold"><CalendarHeart className="h-5 w-5 text-blue" /> Public holidays (sent 9:00 am on the day)</h2>
        <ul className="mt-3 divide-y divide-line">{hol.map((h, i) => (
          <li key={h.day} className="grid gap-2 py-3 sm:grid-cols-[150px_1fr_auto] sm:items-center">
            <div><b className="block text-[14px]">{h.name}</b><span className="text-[13px] text-ink-3">{new Date(h.day + "T00:00:00").toLocaleDateString("en-KE", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span></div>
            <input className="input" value={h.message} onChange={(e) => setHol(hol.map((x, j) => (j === i ? { ...x, message: e.target.value } : x)))} />
            <div className="flex items-center gap-2"><label className="flex items-center gap-2 text-[14px]"><input type="checkbox" className="h-5 w-5 accent-[#012056]" checked={h.enabled} onChange={(e) => setHol(hol.map((x, j) => (j === i ? { ...x, enabled: e.target.checked } : x)))} /> On</label><button className="btn btn-out btn-sm" onClick={() => saveHoliday(h)}>Save</button></div>
          </li>
        ))}</ul>
      </div>

      <div className={CARD}>
        <h2 className="font-bold">History</h2>
        {camps.length === 0 ? <p className="mt-2 text-sm text-ink-3">Nothing sent yet.</p> : <ul className="mt-2 divide-y divide-line">{camps.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center gap-3 py-2.5 text-[14px]"><span className="rounded-md bg-[#e8eefe] px-2 py-0.5 text-[12px] font-semibold capitalize text-[#012056]">{c.kind}</span><b>{c.title}</b><span className="min-w-0 flex-1 truncate text-ink-3">{c.message}</span><span className="text-ink-3">{c.status === "scheduled" ? `Scheduled ${new Date(c.send_at).toLocaleString("en-KE")}` : `${c.sent} sent${c.failed ? `, ${c.failed} failed` : ""} · ${timeAgo(c.created_at)}`}</span></li>
        ))}</ul>}
      </div>

      <div className={CARD}>
        <h2 className="font-bold">Connection (WhatsApp Business Cloud API)</h2>
        <p className="mt-1 text-[14px] text-ink-3">From Meta Business → WhatsApp → API setup. Messages to clients who haven&apos;t written in the last 24 hours must use an approved template. Create one in Meta with a body like “Hello {"{{1}}"}, {"{{2}}"} — VBrand Packaging” and enter its name here.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block"><span className="field-label">Phone number ID</span><input className="input tabular" value={cfg.wa_phone_number_id || ""} onChange={(e) => setCfg({ ...cfg, wa_phone_number_id: e.target.value.trim() })} /></label>
          <label className="block"><span className="field-label">Permanent access token</span><input className="input" type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value.trim())} /></label>
          <label className="block"><span className="field-label">Template name</span><input className="input" value={cfg.wa_template_name || ""} onChange={(e) => setCfg({ ...cfg, wa_template_name: e.target.value.trim() })} placeholder="vbrand_update" /></label>
          <label className="block"><span className="field-label">Template language</span><input className="input" value={cfg.wa_template_lang || "en"} onChange={(e) => setCfg({ ...cfg, wa_template_lang: e.target.value.trim() })} /></label>
        </div>
        <label className="mt-4 flex items-center gap-3 text-[15px]"><input type="checkbox" className="h-6 w-6 accent-[#012056]" checked={!!cfg.wa_enabled} onChange={(e) => setCfg({ ...cfg, wa_enabled: e.target.checked })} /> Send WhatsApp messages automatically</label>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <button className="btn btn-primary" onClick={saveCfg} disabled={!!busy}>{busy === "save" && <Spinner />} Save</button>
          <label className="block"><span className="field-label">Test number</span><input className="input" inputMode="tel" value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="0712 345 678" /></label>
          <button className="btn btn-out" onClick={test} disabled={!!busy}>{busy === "test" && <Spinner />} Send test</button>
        </div>
      </div>
    </div>
  );
}
