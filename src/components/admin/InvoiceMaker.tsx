"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, CircleCheck, Clock, Download, EllipsisVertical, Eye, FileText, Funnel, Link2, MessageCircle, Pencil, Plus, Printer, RotateCcw, Search, Share2, ShoppingCart, Trash2, Users, Wallet, Box as BoxIcon } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAdmin } from "@/lib/adminStore";
import { useApp } from "@/lib/store";
import { money, num, waLink } from "@/lib/format";
import { More, type MenuItem } from "@/components/admin/ui";
import { blankClient, loadClients, type Client } from "@/lib/clients";
import { asQuote, docNo, invFile, invoiceMessage, QUOTE_NOTE, invoicePdf, invDate, kes, linesOf, shareLink, shared } from "@/lib/invoiceDoc";
import { dayOf, invNo, invoiceState, isInvoiced, isQuote, qtDate, qtNo, quoteState, type QuoteKey, isoDay, isOrder, isProforma, owing, payBy, printOrder, shortDate, vatNow, vatOf } from "@/lib/ops";
import type { Order } from "@/lib/types";
import { Field, Sheet, Spinner } from "@/components/ui";
import { Doc, Gear, Person } from "@/components/admin/icons";
import { Info, Numbering } from "@/components/admin/SettingsHome";
import ClientEditor from "@/components/admin/ClientEditor";
import InvoiceSetup from "@/components/admin/InvoiceSetup";
import RequestInfo from "@/components/admin/RequestInfo";
import InvoicePaper from "@/components/InvoicePaper";

/* The invoice maker, from the client's picture (26 Dec 2026): list, form and live preview side by side.
   With `quote` the same page makes quotations (28 Dec 2026).
   An invoice belongs to an order. One started here makes its own order, so sales, payments and reports stay in one place. */
type Line = { product_id: string; name: string; size: string; material: string; quantity: string; unit_price: string; vat: number };
type Form = { id: string; token: string; state: "" | "draft" | "proforma" | "issued" | "sent"; proforma: boolean; client_id: string; customer_name: string; business_name: string; customer_phone: string; customer_email: string; delivery_location: string; inv_no: string; inv_date: string; inv_due: string; inv_ref: string; inv_terms: string; inv_notes: string; bank: boolean; share: boolean; rate: number; lines: Line[] };
const TERMS: [string, number | null][] = [["Due on receipt", 0], ["Net 7 Days", 7], ["Net 14 Days", 14], ["Net 30 Days", 30], ["Net 60 Days", 60], ["50% deposit, balance on delivery", null]];
const PER = 6, plus = (iso: string, n: number) => { const d = dayOf(iso); d.setDate(d.getDate() + n); return isoDay(d); };
const token = () => crypto.randomUUID?.() ?? "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16));
const blank = (): Form => { const d = isoDay(new Date()); return { id: "", token: token(), state: "", proforma: false, client_id: "", customer_name: "", business_name: "", customer_phone: "", customer_email: "", delivery_location: "", inv_no: "", inv_date: d, inv_due: plus(d, 14), inv_ref: "", inv_terms: "Net 14 Days", inv_notes: "Thank you for your business.", bank: true, share: true, rate: vatNow(), lines: [] }; };
const EMPTY = (vat: number): Line => ({ product_id: "", name: "", size: "", material: "", quantity: "", unit_price: "", vat });
const s0 = (v: unknown) => (v == null ? "" : String(v));
const s1 = (o: Order) => linesOf(o).map((l) => ({ product_id: s0(l.product_id), name: s0(l.name), size: s0(l.size), material: s0(l.material), quantity: s0(l.quantity || ""), unit_price: Number(l.unit_price) ? s0(l.unit_price) : "", vat: Number(l.vat) || 0 }));
const QTERMS = ["Full payment before production", "50% deposit, balance on delivery", "Payment on delivery", "Net 7 Days", "Net 14 Days", "Net 30 Days"], QDAYS = 7;
const usual = () => { const c = useApp.getState().settings; return c.print_payment_mode === "full" ? QTERMS[0] : c.print_payment_mode === "deposit" ? `${c.deposit_percent}% deposit, balance on delivery` : QTERMS[2]; };
const blankQ = (): Form => { const b = blank(); return { ...b, inv_due: plus(b.inv_date, QDAYS), inv_terms: usual(), inv_notes: QUOTE_NOTE }; };
/** An order as a quotation in the form. `copy`: a new quotation with the same customer and items. */
function readQ(o: Order, copy = false): Form {
  const made = !!o.qt_opts, waiting = !made && !o.quote_sent_at && !Number(o.unit_price), b = blankQ(), day = copy || waiting ? b.inv_date : isoDay(qtDate(o)), vat = Number(o.vat) > 0 ? vatOf(o) : vatNow();
  // a request from the website has no prices yet, so it starts with the usual VAT
  const lines = s1(o).map((l) => (waiting ? { ...l, vat: o.request?.vat === "exclusive" ? 0 : vatNow() } : l)), until = s0(o.valid_until);
  return { ...b, id: copy ? "" : o.id, token: copy ? b.token : o.share_token || "", state: copy ? "" : o.quote_status === "draft" || waiting ? "draft" : "sent", client_id: s0(o.client_id), customer_name: s0(o.customer_name), business_name: s0(o.business_name), customer_phone: s0(o.customer_phone), customer_email: s0(o.customer_email), delivery_location: s0(o.delivery_location),
    inv_no: copy ? "" : qtNo(o), inv_date: day, inv_due: copy ? b.inv_due : until && until >= day ? until : waiting ? b.inv_due : until, inv_ref: copy ? "" : s0(o.qt_opts?.ref), inv_terms: made ? s0(o.qt_opts!.terms) : b.inv_terms, inv_notes: made ? s0(o.qt_opts!.notes) : b.inv_notes, bank: o.qt_opts?.bank !== false, share: o.qt_opts?.share !== false, rate: lines.find((l) => l.vat)?.vat ?? vat, lines };
}
/** An order as the form shows it. `fresh`: it is being invoiced now, so it gets today's date. */
function read(o: Order, fresh = false): Form {
  const lines = linesOf(o), day = fresh && !o.inv_state ? isoDay(new Date()) : isoDay(invDate(o)), made = !!o.inv_state;
  return { id: o.id, token: o.share_token || "", state: o.inv_state || "issued", proforma: isProforma(o), client_id: s0(o.client_id), customer_name: s0(o.customer_name), business_name: s0(o.business_name), customer_phone: s0(o.customer_phone), customer_email: s0(o.customer_email), delivery_location: s0(o.delivery_location),
    inv_no: isProforma(o) ? "" : s0(o.inv_no), inv_date: day, inv_due: made ? s0(o.inv_due) : fresh ? plus(day, 14) : isoDay(payBy(o)), inv_ref: s0(o.inv_ref ?? o.order_no), inv_terms: made ? s0(o.inv_terms) : fresh ? "Net 14 Days" : "", inv_notes: made ? s0(o.inv_notes) : "Thank you for your business.", bank: o.inv_opts?.bank !== false, share: o.inv_opts?.share !== false,
    rate: lines.find((l) => l.vat)?.vat ?? (Number(o.vat) > 0 ? vatOf(o) : vatNow()), lines: s1(o) };
}
const totalOf = (l: Line) => Math.round((Number(l.quantity) || 0) * (Number(l.unit_price) || 0) * 100) / 100, taxOf = (l: Line) => Math.round(totalOf(l) * l.vat) / 100;
const whole = (n: number) => n.toLocaleString("en-KE", { maximumFractionDigits: 2, minimumFractionDigits: Math.abs(n - Math.round(n)) < 0.005 ? 0 : 2 });
const inMenu = (o: Order) => isInvoiced(o) || (o.status !== "cancelled" && (o.inv_state === "draft" || o.inv_state === "proforma"));

type StateKey = "paid" | "part" | "open" | "overdue" | "draft" | "proforma" | QuoteKey;
const QUOTES: StateKey[] = ["pending", "draft", "sent", "accepted", "converted", "declined", "expired"];
const PILL: Record<StateKey, [string, string, typeof Check | null]> = { sent: ["Sent", "bg-[#0b5cf0] text-white", null], pending: ["Pending", "bg-[#ffb938] text-[#4a2c00]", Clock], accepted: ["Accepted", "bg-[#0c8a1c] text-white", Check], converted: ["Converted", "bg-[#0c8a1c] text-white", null], declined: ["Declined", "bg-[#e4101c] text-white", null], expired: ["Expired", "bg-[#6b7690] text-white", null], paid: ["Paid", "bg-[#15992b] text-white", Check], part: ["Partial", "bg-[#ffe184] text-[#3d2a00]", Clock], open: ["Outstanding", "bg-[#ffb4b4] text-[#8d0d16]", null], overdue: ["Overdue", "bg-[#e4101c] text-white", null], draft: ["Draft", "bg-[#e3e7f0] text-[#33415f]", null], proforma: ["Proforma", "bg-[#d3e1ff] text-[#0b2f86]", null] };
const CARD = "min-w-0 rounded-xl bg-white ring-1 ring-line shadow-[0_8px_24px_-18px_rgba(1,32,86,.45)]", BOX = "input !min-h-[38px] !rounded-lg !py-1 !text-[15px] ring-1 ring-[#b9c8ea]", LAB = "mb-1 block text-[14px] font-semibold text-[#0b2a86]";
const Need = () => <span className="text-[#e4101c]"> *</span>;

export type Seed = { n: number; from?: Order; copy?: boolean };
export default function InvoiceMaker({ stats, q, setQ, onSee, onPay, onStatement, paidAt = 0, quote: Q = false, seed, actions, onConvert }: { /** Make quotations instead of invoices. */ quote?: boolean; /** What to open in the form. A new `n` opens it. */ seed?: Seed | null; /** More choices for one quotation in the list. */ actions?: (o: Order) => (MenuItem | false | null | undefined | "")[]; onConvert?: (o: Order) => unknown; stats: React.ReactNode; q: string; setQ: (v: string) => void; onSee: (id: string) => void; onPay?: (id: string) => void; onStatement?: (o: Order) => void; /** Goes up after a payment is recorded. */ paidAt?: number }) {
  const orders = useAdmin((s) => s.orders), products = useAdmin((s) => s.products), conf = useApp((s) => s.settings), cur = conf.currency, code = kes(cur), auto = conf.auto_numbers !== false;
  const word = Q ? "quotation" : "invoice", Word = Q ? "Quotation" : "Invoice", fresh = Q ? blankQ : blank, look = Q ? readQ : read, as = (o: Order) => (Q ? asQuote(o) : o), numOf = Q ? qtNo : invNo;
  const [f, setF] = useState<Form>(fresh), [was, setWas] = useState("");
  const [clients, setClients] = useState<Client[] | null>(null), [next, setNext] = useState({ inv: "", pi: "" });
  const [show, setShow] = useState<StateKey | "">(""), [menu, setMenu] = useState(false), [page, setPage] = useState(1);
  const [busy, setBusy] = useState(""), [adding, setAdding] = useState(false), [item, setItem] = useState<{ at: number; l: Line } | null>(null), [pick, setPick] = useState(false), [pq, setPq] = useState(""), [sheet, setSheet] = useState<"numbers" | "setup" | null>(null);
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const numbers = useCallback(() => supabase.from("vb_numbers").select("doc, prefix, next").in("doc", [word, "order"]).then(({ data }) => { const g = (d: string) => data?.find((n) => n.doc === d), pad = (n?: { next: number }) => (n ? String(n.next).padStart(4, "0") : ""); setNext({ inv: g(word) ? `${g(word)!.prefix}${pad(g(word) as never)}` : "", pi: g("order") ? `PI-${pad(g("order") as never)}` : "" }); }), [word]);
  const people = () => loadClients().then((l) => { setClients(l); return l; }).catch(() => { setClients((c) => c || []); return null; });
  useEffect(() => { numbers(); people(); }, [numbers]);
  useEffect(() => { setPage(1); }, [q, show]);

  const mine = orders?.find((o) => o.id === f.id), locked = !!mine && (Number(mine.amount_paid) > 0 || mine.kind !== "print" || (Q && (mine.status !== "received" || mine.quote_status === "converted" || !!mine.inv_state)));
  const dirty = JSON.stringify(f) !== was && (!!was || f.lines.length > 0 || !!f.customer_name);
  const open = (n: Form) => { setF(n); setWas(n.id ? JSON.stringify(n) : ""); };
  const leave = () => !dirty || confirm("You have changes that aren't saved. Leave them?");
  // a payment changes the totals on the paper, and may settle a proforma
  useEffect(() => { const o = useAdmin.getState().orders?.find((x) => x.id === f.id); if (paidAt && o && !dirty) open(look(o)); }, [paidAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const t = q.trim().toLowerCase(), stateOf = (o: Order): StateKey => (Q ? quoteState(o) : o.inv_state === "draft" || o.inv_state === "proforma" ? o.inv_state : invoiceState(o, products));
  const all = (orders || []).filter(Q ? (o) => isQuote(o) && o.status !== "cancelled" : inMenu), rows = all.filter((o) => (!show || stateOf(o) === show) && (!t || [numOf(o), o.order_no, o.customer_name, o.business_name, o.customer_phone, ...(Q ? [o.product_name, o.qt_opts?.ref] : [o.mpesa_receipt, o.inv_ref])].some((x) => x?.toLowerCase().includes(t))));
  const pages = Math.max(1, Math.ceil(rows.length / PER)), at = Math.min(page, pages), nums = [...new Set([1, 2, 3, at, pages])].filter((n) => n >= 1 && n <= pages && (n === 1 || n === pages || Math.abs(n - at) <= 1 || (at <= 2 && n <= 3))).sort((a, b) => a - b);

  const vatOn = f.lines.length ? f.lines.some((l) => l.vat > 0) : f.rate > 0, rates = [...new Set([vatNow(), 16, 8, 0, f.rate, ...f.lines.map((l) => l.vat)])].sort((a, b) => b - a);
  const [noVat, setNoVat] = useState(false), charge = f.lines.length ? vatOn : !noVat && vatOn;
  const sub = f.lines.reduce((a, l) => a + totalOf(l), 0), tax = f.lines.reduce((a, l) => a + taxOf(l), 0), split = [...new Set(f.lines.filter((l) => l.vat).map((l) => l.vat))];
  const line = (i: number, p: Partial<Line>) => set({ lines: f.lines.map((l, k) => (k === i ? { ...l, ...p } : l)) });
  const allVat = (r: number) => set({ rate: r || f.rate, lines: f.lines.map((l) => ({ ...l, vat: r })) });
  const title = `${!f.id ? "Create" : Q && locked ? "See" : "Edit"} ${f.proforma ? "Proforma" : Word}`;

  /** The form as an order, for the preview. */
  const paper = useMemo(() => ({ ...(mine || { order_no: "", kind: "print", amount_paid: 0, status: "received", created_at: new Date().toISOString() }), ...(Q ? { doc: "quote", amount_paid: 0, qt_no: f.inv_no || (auto ? next.inv : ""), inv_no: null, inv_state: null } : { inv_no: f.inv_no || (auto || f.id ? next.inv : ""), inv_state: f.proforma ? "proforma" : "issued" }), inv_date: f.inv_date || null, inv_due: f.inv_due || null, inv_ref: f.inv_ref || (mine?.order_no ?? ""), inv_terms: f.inv_terms, inv_notes: f.inv_notes, inv_opts: { bank: f.bank, share: f.share }, share_token: f.token || null,
    customer_name: f.customer_name || "Customer", business_name: f.business_name, customer_phone: f.customer_phone, customer_email: f.customer_email, delivery_location: f.delivery_location,
    ...(f.proforma && !mine ? { order_no: next.pi.replace("PI-", "ORD-") } : {}), items: f.lines.map((l) => ({ product_id: l.product_id || null, name: l.name, size: l.size, material: l.material, quantity: Number(l.quantity) || 0, unit_price: Number(l.unit_price) || 0, total: totalOf(l), vat: l.vat })), product_name: f.lines.length ? "x" : null, design_fee: 0, subtotal: sub, vat: tax, total: sub + tax } as unknown as Order), [f, mine, next, sub, tax, auto, Q]);
  const [seen, setSeen] = useState(paper);
  useEffect(() => { const w = setTimeout(() => setSeen(paper), 160); return () => clearTimeout(w); }, [paper]);

  function choose(id: string) {
    const c = clients?.find((x) => x.id === id);
    if (c) set({ client_id: id, customer_name: c.name, business_name: c.company || "", customer_phone: c.phone || c.company_phone || "", customer_email: c.email || c.company_email || "", delivery_location: c.location || "" });
  }
  async function save(state: "draft" | "proforma" | "issued" | "sent"): Promise<Order | null> {
    const stop = (m: string) => { toast.error(m); return null; };
    if (!f.customer_name.trim()) return stop("Choose the customer");
    if (!f.inv_date) return stop(`Enter the ${word} date`);
    if (f.inv_due && f.inv_due < f.inv_date) return stop(Q ? "The valid until date is before the quotation date" : "The due date is before the invoice date");
    if (!locked) {
      if (state !== "draft" && !f.lines.length) return stop("Add an item first");
      for (const l of f.lines) { if (!(Number(l.quantity) >= 1)) return stop(`Enter the quantity for ${l.name}`); if (state !== "draft" && !(Number(l.unit_price) > 0)) return stop(`Enter the price for ${l.name}`); }
    }
    if (!auto && !f.id && !f.inv_no.trim() && state !== "proforma") return stop(`Enter the ${word} number`);
    const typed = f.inv_no.trim().toUpperCase();
    const who = { client_id: f.client_id || null, customer_name: f.customer_name, business_name: f.business_name, customer_phone: f.customer_phone, customer_email: f.customer_email, delivery_location: f.delivery_location, items: f.lines, bank: f.bank, share: f.share };
    const { data, error } = Q ? await supabase.rpc("vb_admin_save_quote", { p: { id: f.id || null, token: f.id ? null : f.token, state, qt_no: typed && typed !== mine?.qt_no && (f.id || typed !== next.inv) ? typed : null, date: f.inv_date, valid_until: f.inv_due || null, ref: f.inv_ref, terms: f.inv_terms, notes: f.inv_notes, ...who } }) : await supabase.rpc("vb_admin_save_invoice", { p: { id: f.id || null, token: f.id ? null : f.token, state, inv_no: typed && typed !== mine?.inv_no && (f.id || typed !== next.inv) ? typed : null, inv_date: f.inv_date, inv_due: f.inv_due || null, inv_ref: f.inv_ref, inv_terms: f.inv_terms, inv_notes: f.inv_notes, ...who } });
    if (error) return stop(error.message);
    const o = (Array.isArray(data) ? data[0] : data) as Order;
    useAdmin.getState().upsertOrder(o); open(look(o)); numbers();
    return o;
  }
  /** Saves first when needed, so a printed or sent invoice is always one that is on record. */
  const issue = async () => {
    if (Q && mine && (locked || (!dirty && ["sent", "accepted", "declined"].includes(mine.quote_status || "")))) return mine;
    const want = Q ? "sent" : f.proforma ? "proforma" : "issued"; if (!Q && mine && !dirty && (mine.inv_state || "issued") === want) return mine; const o = await save(want); if (o) toast.success(`${numOf(o)} saved`); return o; };
  const run = async (k: string, fn: () => Promise<unknown>) => { if (busy) return; setBusy(k); try { await fn(); } catch { toast.error("That didn't work. Check the connection and try again."); } setBusy(""); };
  const pdf = async (o: Order) => (await invoicePdf(as(o))).save(invFile(as(o)));
  const chat = (o: Order) => waLink(o.customer_phone, invoiceMessage(as(o), conf)) || `https://wa.me/?text=${encodeURIComponent(invoiceMessage(as(o), conf))}`;
  const send = () => run("send", async () => {
    if (!f.share) { toast.error("Tick Send via WhatsApp first"); return; }
    // the tab has to open on the press itself, or the browser blocks it
    const tab = window.open("about:blank", "_blank"), o = await issue();
    if (!o) { tab?.close(); return; }
    if (!o.customer_phone) toast("This customer has no phone number saved. Choose the chat in WhatsApp.");
    if (tab) tab.location.href = chat(o); else window.location.href = chat(o);
  });
  /** Phones hand the PDF itself to WhatsApp. A computer can't, so it downloads and the chat opens beside it. */
  const sendFile = (it: Order) => run("file", async () => {
    const o = as(it);
    const doc = await invoicePdf(o), file = new File([doc.output("blob")], invFile(o), { type: "application/pdf" });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: docNo(o) }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } }
    doc.save(invFile(o)); toast.success("PDF downloaded. Attach it in the chat.", { duration: 6000 });
    window.open(waLink(o.customer_phone, invoiceMessage(o, conf, false)) || "https://wa.me/", "_blank");
  });
  async function drop(o: Order) {
    if (!confirm(`Delete ${Q || o.inv_state === "draft" ? "the draft" : "the proforma"} ${numOf(o)}? This can't be undone.`)) return;
    const { error } = await supabase.from("vb_orders").delete().eq("id", o.id);
    if (error) return toast.error(error.message);
    useAdmin.getState().removeOrder(o.id); if (f.id === o.id) open(fresh()); toast.success("Deleted");
  }
  function putItem(e: React.FormEvent) {
    e.preventDefault(); if (!item) return;
    const l = { ...item.l, name: item.l.name.trim() };
    if (!l.name) return toast.error("Choose a product or type what it is");
    if (!(Number(l.quantity) >= 1)) return toast.error("Enter the quantity");
    set({ lines: item.at < 0 ? [...f.lines, l] : f.lines.map((x, i) => (i === item.at ? l : x)) }); setItem(null);
  }
  // after the new form is drawn, or the page changing height stops the scroll half way
  const goForm = () => { if (window.innerWidth < 1024) setTimeout(() => document.getElementById("inv-form")?.scrollIntoView({ behavior: "smooth", block: "start" }), 120); };
  const start = (n: Form) => { if (!leave()) return; setNoVat(false); open(n); goForm(); };
  useEffect(() => { if (seed) start(seed.from ? readQ(seed.from, seed.copy) : blankQ()); }, [seed?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  const kinds = (Q ? QUOTES : (Object.keys(PILL) as StateKey[]).slice(6)).map((k) => [k, all.filter((o) => stateOf(o) === k).length] as const).filter(([k, n]) => n || k === show);
  const loadable = pick ? (orders || []).filter((o) => o.kind === "print" && o.status !== "cancelled" && (Q || isOrder(o) || o.quote_status === "sent" || o.quote_status === "accepted") && (Q || !o.inv_opts?.own) && (!pq.trim() || [o.order_no, o.customer_name, o.business_name, o.product_name].some((x) => x?.toLowerCase().includes(pq.trim().toLowerCase())))).slice(0, 40) : [];
  const cell = "w-full rounded-md bg-transparent px-1.5 py-1 text-right tabular outline-none ring-[#b9c8ea] hover:ring-1 focus:bg-white focus:ring-2 focus:ring-[#1d4fc4] disabled:hover:ring-0", num1 = (v: string) => v.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
  const vatPick = (l: Line, i: number, cls = "") => <select aria-label={`VAT on ${l.name}`} disabled={locked} value={l.vat} onChange={(e) => line(i, { vat: Number(e.target.value) })} className={`input !min-h-[31px] !rounded-md !bg-[right_8px_center] !py-0 !pl-2 !pr-6 !text-[14px] ring-1 ring-[#b9c8ea] ${cls}`}>{rates.map((r) => <option key={r} value={r}>{r}%</option>)}</select>;
  const tools = (l: Line, i: number) => <span className="flex justify-center gap-1.5"><button type="button" disabled={locked} aria-label={`Edit ${l.name}`} title="Edit" onClick={() => setItem({ at: i, l })} className="grid h-8 w-8 place-items-center rounded-md bg-white text-[#0b2a86] ring-1 ring-[#b9c8ea] hover:bg-mist disabled:opacity-40"><Pencil className="h-4 w-4 fill-current" strokeWidth={1.5} /></button><button type="button" disabled={locked} aria-label={`Remove ${l.name}`} title="Remove" onClick={() => set({ lines: f.lines.filter((_, k) => k !== i) })} className="grid h-8 w-7 place-items-center rounded-md text-[#e4101c] hover:bg-[#ffecec] disabled:opacity-40"><Trash2 className="h-[19px] w-[19px]" /></button></span>;
  const act = "btn !min-h-[38px] !gap-1.5 !rounded-lg !px-2.5 !text-[14px] whitespace-nowrap max-sm:flex-1", dark = `${act} !bg-[#012056] !text-white hover:!bg-[#0b2f7a]`, Go = ({ k, children }: { k: string; children: React.ReactNode }) => (busy === k ? <Spinner /> : <>{children}</>);

  return (
    <div className="grid items-start gap-2.5 xl:grid-cols-[minmax(0,1fr)_minmax(0,316px)] 2xl:grid-cols-[minmax(0,1fr)_minmax(0,390px)]">
      <div className="min-w-0 space-y-2.5">
      {stats}
      <div className="grid items-stretch gap-2.5 lg:grid-cols-[238px_minmax(0,1fr)] 2xl:grid-cols-[minmax(230px,292px)_minmax(0,1fr)]">
        {/* list */}
        <section className={`${CARD} flex flex-col p-2.5`} aria-label={`${Word}s`}>
          <h2 className="flex items-center gap-2.5 text-[18px] font-bold text-[#0b1d45]"><Doc className="h-7 w-7 text-[#012056]" /> {Word}s</h2>
          <div className="relative mt-2 flex gap-2">
            <label className="relative min-w-0 flex-1"><Search className="absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2" /><input type="search" className={`${BOX} !pl-9 !pr-1 !text-[13px]`} value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${word} (No., customer)...`} aria-label={`Search ${word}`} /></label>
            <button type="button" aria-label={`Filter ${word}s`} aria-expanded={menu} title="Filter" onClick={() => setMenu(!menu)} className={`grid h-[38px] w-10 shrink-0 place-items-center rounded-lg ring-1 ring-[#b9c8ea] ${show ? "bg-[#fec300]" : "bg-white hover:bg-mist"}`}><Funnel className="h-5 w-5 fill-current" /></button>
            {menu && <div className="absolute right-0 top-12 z-20 w-52 overflow-hidden rounded-xl bg-white py-1 shadow-[0_18px_40px_-12px_rgba(1,32,86,.55)] ring-1 ring-line">{([["", all.length], ...kinds] as [StateKey | "", number][]).map(([k, n]) => <button key={k} type="button" onClick={() => { setShow(k); setMenu(false); }} className={`flex w-full items-center justify-between px-4 py-2.5 text-left text-[14.5px] hover:bg-mist ${show === k ? "font-bold" : ""}`}>{k ? PILL[k][0] : `All ${word}s`}<span className="tabular text-ink-3">{num(n)}</span></button>)}</div>}
          </div>
          <button type="button" className="btn btn-primary mt-2.5 w-full !min-h-[44px] !rounded-lg !bg-[#fec300] !bg-none !text-[17px] !font-bold" onClick={() => start(fresh())}><Plus className="h-5 w-5" strokeWidth={2.6} /> New {Word}</button>
          <ul className="mt-2.5 flex-1">
            {!orders ? [0, 1, 2, 3].map((i) => <li key={i} className="skel mb-2 h-[60px] rounded-lg" />) : !rows.length ? <li className="px-3 py-10 text-center text-[14.5px] text-ink-3">{t || show ? "Nothing found." : `No ${word}s yet. Fill in the form to make the first one.`}</li> : rows.slice((at - 1) * PER, at * PER).map((o) => { const k = stateOf(o), [label, chip, I] = Q && k === "draft" && o.request && !o.qt_opts ? ["New request", "bg-[#fec300] text-[#0b1d45]", null] as (typeof PILL)[StateKey] : PILL[k], on = o.id === f.id; return (
              <li key={o.id} className={`flex items-center border-b border-line ${on ? "rounded-lg bg-[#fff0c4]" : "hover:bg-mist/60"}`}>
                <button type="button" aria-current={on || undefined} onClick={() => (on ? goForm() : start(look(o)))} className="flex min-w-0 flex-1 items-center gap-2 py-2 pl-1.5 text-left"><FileText className="h-[26px] w-[26px] shrink-0 text-[#012056]" strokeWidth={2.2} />
                  <span className="min-w-0 flex-1 leading-tight"><b className="block text-[15.5px]">{numOf(o)}</b><span className="line-clamp-2 text-[13.5px]" title={o.business_name || o.customer_name || ""}>{o.business_name || o.customer_name || "Customer"}</span></span>
                  <span className="shrink-0 text-right leading-tight"><b className="block whitespace-nowrap text-[14px] tabular">{Q && !Number(o.unit_price) ? "To price" : money(o.total, cur)}</b><span className={`mt-1 inline-flex items-center gap-1 whitespace-nowrap rounded-[7px] px-2 py-0.5 text-[13px] font-semibold ${chip}`}>{I && <I className="h-3.5 w-3.5" strokeWidth={3} />}{label}</span></span></button>
                <span className="[&>button]:!h-9 [&>button]:!w-6 [&>button]:!bg-transparent [&>button]:!ring-0"><More icon={EllipsisVertical} label={`More for ${numOf(o)}`} items={Q ? [...(actions?.(o) || []), { icon: Printer, label: "Print", onClick: () => { run("print", () => printOrder(o, products, cur, "quotation")); } }, !!Number(o.unit_price) && { icon: Share2, label: "Send the PDF file", onClick: () => { sendFile(o); } }, shared(asQuote(o)) && { icon: Link2, label: "Copy customer link", onClick: () => { navigator.clipboard.writeText(shareLink(o)).then(() => toast.success("Link copied"), () => toast.error("Couldn't copy the link")); } }, { icon: Eye, label: "See the full request", onClick: () => onSee(o.id) }, o.quote_status === "draft" && !o.user_id && !Number(o.amount_paid) && { icon: Trash2, label: "Delete", bad: true, onClick: () => { drop(o); } }] : [!isProforma(o) && o.inv_state !== "draft" && owing(o) > 0 && { icon: Wallet, label: "Record payment", onClick: () => onPay?.(o.id) }, { icon: Printer, label: "Print", onClick: () => { run("print", () => printOrder(o, products, cur, "invoice")); } }, { icon: Download, label: "Download PDF", onClick: () => { run("pdf", () => pdf(o)); } }, shared(o) && { icon: MessageCircle, label: "Send via WhatsApp", href: chat(o) }, o.inv_state !== "draft" && { icon: Share2, label: "Send the PDF file", onClick: () => { sendFile(o); } }, shared(o) && { icon: Link2, label: "Copy customer link", onClick: () => { navigator.clipboard.writeText(shareLink(o)).then(() => toast.success("Link copied"), () => toast.error("Couldn't copy the link")); } }, { icon: Eye, label: "See the order", onClick: () => onSee(o.id) }, isInvoiced(o) && { icon: Users, label: "Customer statement", onClick: () => onStatement?.(o) }, !!o.inv_opts?.own && !isInvoiced(o) && { icon: Trash2, label: "Delete", bad: true, onClick: () => { drop(o); } }]} /></span>
              </li>); })}
          </ul>
          {rows.length > 0 && <nav aria-label={`${Word} pages`} className="flex items-center justify-center gap-1.5 pb-1 pt-3">
            {(["prev", ...nums, "next"] as (number | string)[]).map((n, i) => { const b = "grid h-9 min-w-8 place-items-center rounded-lg px-1.5 text-[14.5px] font-semibold ring-1 disabled:opacity-40"; return typeof n === "string" ? <button key={n} type="button" className={`${b} bg-white ring-[#b9c8ea]`} disabled={n === "prev" ? at <= 1 : at >= pages} aria-label={n === "prev" ? "Previous page" : "Next page"} onClick={() => setPage(at + (n === "prev" ? -1 : 1))}>{n === "prev" ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</button> : <span key={n} className="flex items-center gap-1.5">{i > 1 && n - (nums[i - 2] || 0) > 1 && <span>…</span>}<button type="button" aria-current={n === at ? "page" : undefined} onClick={() => setPage(n)} className={`${b} ${n === at ? "bg-[#012056] text-white ring-[#012056]" : "bg-white ring-[#b9c8ea] hover:ring-[#1d4fc4]"}`}>{n}</button></span>; })}
          </nav>}
        </section>

        {/* form */}
        <section id="inv-form" className={`${CARD} flex scroll-mt-16 flex-col p-3`} aria-label={title}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2.5 text-[18px] font-bold text-[#0b1d45]"><FileText className="h-7 w-7 text-[#012056]" strokeWidth={2.3} /> {title}{f.state === "draft" && <span className="rounded-md bg-[#e3e7f0] px-2 py-0.5 text-[13px]">Draft</span>}</h2>
            {Q ? !!mine && mine.quote_status !== "declined" && (locked ? <button type="button" className={`${act} btn-out !min-h-[34px]`} onClick={() => onSee(mine.id)}><ShoppingCart className="h-[18px] w-[18px]" /> Open Order</button> : <button type="button" className={`${act} btn-out !min-h-[34px]`} disabled={!!busy} onClick={() => run("convert", async () => { const o = await issue(); if (o) await onConvert?.(o); })}><Go k="convert"><ShoppingCart className="h-[18px] w-[18px]" /></Go> Convert to Order</button>) : <div role="radiogroup" aria-label="Kind" className="grid w-full grid-cols-2 overflow-hidden rounded-lg ring-1 ring-[#b9c8ea] sm:w-[230px]">{[["Invoice", false], ["Proforma", true]].map(([l, v]) => <button key={String(l)} type="button" role="radio" aria-checked={f.proforma === v} disabled={locked && v === true} onClick={() => set({ proforma: v as boolean })} className={`min-h-[33px] text-[14.5px] font-semibold transition disabled:opacity-40 ${f.proforma === v ? "vb-keep bg-[#012056] text-white" : "bg-white text-[#0b1d45] hover:bg-mist"}`}>{l}</button>)}</div>}
          </div>
          {Q && locked && <p className="mt-2 rounded-lg bg-[#fff8e3] px-3 py-2 text-[14.5px] ring-1 ring-[#f5cf7d]">This quotation is now order <b>{mine!.order_no}</b>, so it stays as it was agreed.</p>}
          <fieldset disabled={Q && locked} className="contents">
          <div className="mt-2 grid gap-x-3 gap-y-2.5 sm:grid-cols-6">
            <div className="sm:col-span-3"><label className={LAB} htmlFor="iv-cust">Customer<Need /></label><span className="flex gap-2"><span className="relative min-w-0 flex-1"><Person className="pointer-events-none absolute left-2.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#012056]" /><select id="iv-cust" className={`${BOX} !pl-9`} value={f.client_id} onChange={(e) => choose(e.target.value)}><option value="">{f.customer_name ? f.business_name || f.customer_name : clients ? "Choose a customer" : "Loading customers…"}</option>{[...(clients || [])].sort((a, b) => (a.company || a.name).localeCompare(b.company || b.name)).map((c) => <option key={c.id} value={c.id}>{c.company || c.name}</option>)}</select></span><button type="button" aria-label="Add a new customer" title="New customer" onClick={() => setAdding(true)} className="grid h-[38px] w-10 shrink-0 place-items-center rounded-lg bg-white ring-1 ring-[#b9c8ea] hover:bg-mist"><Plus className="h-5 w-5" strokeWidth={2.6} /></button></span></div>
            <div className="sm:col-span-3"><label className={LAB} htmlFor="iv-no">{f.proforma ? "Proforma No." : `${Word} No.`}<Need /></label><span className="flex gap-2"><input id="iv-no" className={`${BOX} min-w-0 flex-1`} maxLength={20} readOnly={f.proforma} value={f.proforma ? (mine ? invNo({ ...mine, inv_state: "proforma" }) : next.pi) : f.inv_no || (auto || f.id ? next.inv : "")} onChange={(e) => set({ inv_no: e.target.value.toUpperCase().replace(/[^A-Z0-9/-]/g, "") })} /><button type="button" aria-label="Number settings" title="Number settings" onClick={() => setSheet("numbers")} className="grid h-[38px] w-10 shrink-0 place-items-center rounded-lg bg-white ring-1 ring-[#b9c8ea] hover:bg-mist"><Gear className="h-5 w-5" /></button></span></div>
            <div className="sm:col-span-2"><label className={LAB} htmlFor="iv-date">{f.proforma ? "Date" : `${Word} Date`}<Need /></label><DateBox id="iv-date" value={f.inv_date} onChange={(v) => { if (Q) return set({ inv_date: v, ...(v && f.inv_date && f.inv_due ? { inv_due: plus(v, Math.max(0, Math.round((dayOf(f.inv_due).getTime() - dayOf(f.inv_date).getTime()) / 864e5))) } : {}) }); const n = TERMS.find((x) => x[0] === f.inv_terms)?.[1]; set({ inv_date: v, ...(v && n != null ? { inv_due: plus(v, n) } : {}) }); }} /></div>
            <div className="sm:col-span-2"><label className={LAB} htmlFor="iv-due">{Q ? "Valid Until" : "Due Date"}</label><DateBox id="iv-due" min={f.inv_date} value={f.inv_due} onChange={(v) => { if (Q) return set({ inv_due: v }); const n = TERMS.find((x) => x[1] != null && v && f.inv_date && plus(f.inv_date, x[1]) === v); set({ inv_due: v, ...(n ? { inv_terms: n[0] } : TERMS.some((x) => x[1] != null && x[0] === f.inv_terms) ? { inv_terms: "" } : {}) }); }} /></div>
            <div className="sm:col-span-2"><label className={LAB} htmlFor="iv-ref">Reference</label><input id="iv-ref" className={BOX} maxLength={60} value={f.inv_ref} placeholder={mine?.order_no || (Q ? "Enquiry or RFQ no." : "Order or LPO no.")} onChange={(e) => set({ inv_ref: e.target.value })} /></div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
            <h3 className="flex items-center gap-2 text-[18px] font-bold"><BoxIcon className="h-7 w-7 text-[#012056]" strokeWidth={2.2} /> Add Items</h3>
            <span className="flex gap-2 max-sm:w-full"><button type="button" className={`${act} btn-out !min-h-[36px]`} onClick={() => { setPq(""); setPick(true); }}><ShoppingCart className="h-[18px] w-[18px]" /> Load from Order</button><button type="button" disabled={locked} className={`${act} btn-out !min-h-[36px]`} onClick={() => setItem({ at: -1, l: EMPTY(charge ? f.rate : 0) })}><Plus className="h-[18px] w-[18px]" /> Add Item</button></span>
          </div>
          <div className="mt-2 hidden overflow-x-auto rounded-lg ring-1 ring-[#c3cff0] sm:block"><table className="w-full min-w-[520px] border-collapse text-[14px]">
            <thead className="bg-[#012056] text-white"><tr>{["#", "Product / Description", "Qty", `Unit Price (${code})`, "VAT", `Total (${code})`, ""].map((h, i) => <th key={i} scope="col" aria-label={h || "Actions"} className={`whitespace-nowrap px-1 py-1.5 text-[13px] font-semibold ${i ? "border-l border-white/20" : ""} ${i === 1 ? "pl-2.5 text-left" : "text-center"}`}>{h}</th>)}</tr></thead>
            <tbody>{!f.lines.length ? <tr><td colSpan={7} className="px-4 py-7 text-center text-ink-3">No items yet. Press <b className="text-ink">Add Item</b>, or <b className="text-ink">Load from Order</b>.</td></tr> : f.lines.map((l, i) => (
              <tr key={i} className="[&>td]:border-t [&>td]:border-[#d4ddf6] [&>td+td]:border-l"><td className="w-8 text-center">{i + 1}</td><td className="min-w-[130px] px-2 py-1.5 leading-tight"><span className="block font-medium">{l.name}</span>{(l.size || l.material) && <span className="block text-[13px] text-ink-2">{[l.material, l.size].filter(Boolean).join(", ")}</span>}</td>
                <td className="w-[66px] px-0.5"><input aria-label={`Quantity of ${l.name}`} disabled={locked} className={cell} inputMode="numeric" value={l.quantity ? num(Number(l.quantity)) : ""} onChange={(e) => line(i, { quantity: e.target.value.replace(/\D/g, "").slice(0, 9) })} /></td>
                <td className="w-[88px] px-0.5"><PriceBox label={`Price of ${l.name}`} disabled={locked} className={cell} value={l.unit_price} onChange={(v) => line(i, { unit_price: num1(v) })} /></td>
                <td className="w-[70px] px-1">{vatPick(l, i)}</td><td className="w-[86px] px-1.5 text-right tabular">{whole(totalOf(l))}</td><td className="w-[74px] px-0.5">{tools(l, i)}</td></tr>))}</tbody>
          </table></div>
          <ul className="mt-2 space-y-2 sm:hidden">{!f.lines.length ? <li className="rounded-lg px-4 py-6 text-center text-[14.5px] text-ink-3 ring-1 ring-[#c3cff0]">No items yet. Press <b className="text-ink">Add Item</b>, or <b className="text-ink">Load from Order</b>.</li> : f.lines.map((l, i) => <li key={i} className="rounded-lg p-2.5 text-[14.5px] ring-1 ring-[#c3cff0]"><div className="flex items-start justify-between gap-2"><span className="min-w-0 leading-tight"><b className="font-semibold">{i + 1}. {l.name}</b>{(l.size || l.material) && <span className="block text-[13px] text-ink-2">{[l.material, l.size].filter(Boolean).join(", ")}</span>}</span>{tools(l, i)}</div><div className="mt-2 flex items-center justify-between gap-2"><span className="tabular">{num(Number(l.quantity) || 0)} × {Number(l.unit_price) ? whole(Number(l.unit_price)) : "no price"}</span>{vatPick(l, i, "!w-[78px]")}<b className="tabular">{whole(totalOf(l))}</b></div></li>)}</ul>
          {Q && !!mine?.request && <RequestInfo order={mine} />}
          {Q && !mine?.request && !!mine?.notes?.trim() && <p className="mt-2 rounded-lg bg-mist px-3 py-2 text-[14px]"><b>The customer wrote:</b> <span className="whitespace-pre-line">{mine.notes}</span></p>}
          {locked && !Q && <p className="mt-2 rounded-lg bg-[#fff8e3] px-3 py-2 text-[14px] ring-1 ring-[#f5cf7d]">{Number(mine!.amount_paid) > 0 ? <>{money(mine!.amount_paid, cur)} is already paid on this invoice, so the items and prices stay as they are.</> : "This one was made on the website, so the items and prices stay as they are."}</p>}

          <div className="mt-2.5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)]">
            <div className="flex flex-col gap-2.5 max-sm:order-2"><label className="flex flex-1 flex-col"><span className={LAB}>Notes (Optional)</span><textarea className="input flex-1 !min-h-[64px] !rounded-lg !text-[14.5px] ring-1 ring-[#b9c8ea]" maxLength={1000} value={f.inv_notes} onChange={(e) => set({ inv_notes: e.target.value })} /></label></div>
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex min-h-[36px] items-center gap-1 rounded-lg px-2.5 text-[15px] font-medium ring-2 ring-[#ffb21a]"><label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[#1450f0]" disabled={locked} checked={charge} onChange={(e) => { setNoVat(!e.target.checked); if (e.target.checked && !f.rate) set({ rate: vatNow() || 16, lines: f.lines.map((l) => ({ ...l, vat: vatNow() || 16 })) }); else allVat(e.target.checked ? f.rate : 0); }} /> Include VAT</label><Info>VAT is added on top of the prices you type. Untick it for customers who are not charged VAT.</Info></span>
                <label className="flex min-h-[36px] items-center gap-1.5 rounded-lg pl-2.5 text-[14px] font-medium ring-1 ring-[#b9c8ea]">VAT Rate:<select aria-label="VAT rate for every item" disabled={locked || !charge} className="input !min-h-[34px] !w-[74px] !rounded-lg !border-0 !bg-[right_10px_center] !py-0 !pl-1 !pr-6 !text-[14.5px] !ring-0 disabled:opacity-50" value={charge ? (split.length > 1 ? "" : split[0] ?? f.rate) : 0} onChange={(e) => { if (e.target.value === "") return; if (!Number(e.target.value)) setNoVat(true); allVat(Number(e.target.value)); }}>{split.length > 1 && <option value="">Mixed</option>}{rates.map((r) => <option key={r} value={r}>{r}%</option>)}</select></label>
              </div>
              <dl className="mt-1.5 text-[15px]"><div className="grid grid-cols-[1fr_120px] py-0.5 pr-2 text-right"><dt>Subtotal</dt><dd className="tabular">{whole(sub)}</dd></div>{(split.length ? split : charge ? [f.rate] : []).map((r) => <div key={r} className="grid grid-cols-[1fr_120px] py-0.5 pr-2 text-right"><dt>VAT ({r}%)</dt><dd className="tabular">{whole(f.lines.filter((l) => l.vat === r).reduce((a, l) => a + taxOf(l), 0))}</dd></div>)}
                <div className="vb-keep mt-1 flex items-center justify-between rounded-lg bg-[#012a8c] bg-gradient-to-r from-[#01237a] to-[#012a8c] px-4 py-1.5 text-[19px] font-semibold text-white sm:pl-[19%]"><dt>Total ({code})</dt><dd className="tabular">{whole(sub + tax)}</dd></div></dl>
            </div>
          </div>
          <div className="mt-2 grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)]">
            <div><label className={LAB} htmlFor="iv-terms">Payment Terms</label><select id="iv-terms" className={BOX} value={f.inv_terms} onChange={(e) => { const n = Q ? null : TERMS.find((x) => x[0] === e.target.value)?.[1]; set({ inv_terms: e.target.value, ...(n != null && f.inv_date ? { inv_due: plus(f.inv_date, n) } : {}) }); }}><option value="">Not shown</option>{[...new Set([...(f.inv_terms ? [f.inv_terms] : []), ...(Q ? [usual(), ...QTERMS] : [])])].filter((x) => Q || !TERMS.some((y) => y[0] === x)).map((x) => <option key={x}>{x}</option>)}{!Q && TERMS.map(([x]) => <option key={x}>{x}</option>)}</select></div>
            <div className="flex min-h-[40px] flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[15px]">{([["bank", "Show Bank Details"], ["share", "Send via WhatsApp"]] as const).map(([k, l]) => <label key={k} className="flex items-center gap-2 whitespace-nowrap font-medium"><input type="checkbox" className="h-5 w-5 accent-[#1450f0]" checked={f[k]} onChange={(e) => { set({ [k]: e.target.checked }); if (k === "bank" && e.target.checked && !conf.bank_account_no) toast("Add your bank details with Customize, and they will show here."); }} />{l}</label>)}</div>
          </div>
          </fieldset>

          <div className="mt-auto flex flex-wrap justify-between gap-1.5 border-t border-line pt-2.5 max-lg:mt-3">
            <button type="button" className={`${act} btn-out`} disabled={!!busy || locked || (Q && mine?.quote_status === "accepted")} title={locked ? (Q ? "This is already an order" : "A payment is recorded, so this is no longer a draft") : undefined} onClick={() => run("draft", async () => { const o = await save("draft"); if (o) toast.success("Draft saved"); })}><Go k="draft"><FileText className="h-[18px] w-[18px]" /></Go> Save Draft</button>
            <button type="button" className={`${act} btn-out`} disabled={!!busy} onClick={() => start(fresh())}><RotateCcw className="h-[18px] w-[18px]" /> Clear</button>
            <button type="button" className={dark} disabled={!!busy} onClick={() => run("print", async () => { const o = await issue(); if (o) await printOrder(o, products, cur, word); })}><Go k="print"><Printer className="h-[18px] w-[18px]" /></Go> Print</button>
            <button type="button" className={dark} disabled={!!busy} onClick={() => run("pdf", async () => { const o = await issue(); if (o) await pdf(o); })}><Go k="pdf"><Download className="h-[18px] w-[18px]" /></Go> Download PDF</button>
            <button type="button" className={`${act} !bg-[#0b9a2f] !text-white hover:!bg-[#098327] max-sm:!basis-full`} disabled={!!busy} onClick={send}><Go k="send"><WhatsApp /></Go> Send via WhatsApp</button>
          </div>
        </section>
      </div>
      </div>

      {adding && <ClientEditor value={blankClient({ products: [] })} points={[]} password={null} onClose={() => setAdding(false)} onSaved={() => { people().then((l) => { const c = l?.reduce((a, b) => ((b.created_at || "") > (a.created_at || "") ? b : a), l[0]); if (c) set({ client_id: c.id!, customer_name: c.name, business_name: c.company || "", customer_phone: c.phone || c.company_phone || "", customer_email: c.email || c.company_email || "", delivery_location: c.location || "" }); }); }} />}
      <Sheet open={sheet === "numbers"} onClose={() => { setSheet(null); numbers(); }} title="Document numbers"><div className="p-4"><Numbering /><p className="mt-3 text-[14.5px] text-ink-2">New {word}s take the next number on their own. You can also type a different one on a single {word}.</p></div></Sheet>
      <Sheet open={sheet === "setup"} onClose={() => setSheet(null)} title={`Customize the ${word}`}><div className="p-5">{Q && <p className="mb-4 text-[14.5px] text-ink-2">Quotations and invoices share these company, bank and look settings.</p>}<InvoiceSetup onSaved={() => setSheet(null)} /></div></Sheet>
      <Sheet open={pick} onClose={() => setPick(false)} title="Load from Order">
        <div className="p-4"><label className="relative block"><Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2" /><input type="search" className="input !pl-10" value={pq} onChange={(e) => setPq(e.target.value)} placeholder="Order no., customer or product" aria-label="Search orders" /></label>
          <ul className="mt-3 divide-y divide-line">{loadable.map((o) => <li key={o.id}><button type="button" className="flex w-full items-center gap-3 px-1 py-3 text-left hover:bg-mist" onClick={() => { setPick(false); start(Q ? readQ(o, true) : read(o, true)); }}><span className="min-w-0 flex-1 leading-snug"><b>{o.order_no}</b> · {o.business_name || o.customer_name || "Customer"}<span className="block truncate text-[13.5px] text-ink-3">{o.product_name} · {shortDate(o.created_at)}</span></span><b className="whitespace-nowrap tabular">{Number(o.total) ? money(o.total, cur) : "No price"}</b><ArrowRight className="h-4 w-4 shrink-0" /></button></li>)}</ul>
          {!loadable.length && <p className="py-8 text-center text-ink-3">{pq ? "Nothing found." : "No orders yet."}</p>}</div>
      </Sheet>
      <Sheet open={!!item} onClose={() => setItem(null)} title={item && item.at >= 0 ? "Edit item" : "Add item"}>
        {item && (() => { const l = item.l, up = (p: Partial<Line>) => setItem({ ...item, l: { ...l, ...p } }), p = products?.find((x) => x.id === l.product_id), mineP = clients?.find((c) => c.id === f.client_id)?.products || []; return (
          <form className="grid gap-3.5 p-5 sm:grid-cols-2" onSubmit={putItem}>
            <Field label="Product" className="sm:col-span-2"><select className="input" value={l.product_id} onChange={(e) => { const x = products?.find((y) => y.id === e.target.value); up({ product_id: e.target.value, ...(x ? { name: x.name } : {}) }); }}><option value="">Something else (type it below)</option>{(products || []).map((x) => <option key={x.id} value={x.id}>{x.name}{x.active ? "" : " (hidden)"}</option>)}</select></Field>
            <Field label="Description" className="sm:col-span-2"><input className="input" list="iv-names" maxLength={160} value={l.name} onChange={(e) => { const hit = mineP.find((x) => x.name === e.target.value); up({ name: e.target.value, ...(hit && !l.unit_price && hit.price ? { unit_price: String(hit.price) } : {}) }); }} /><datalist id="iv-names">{mineP.map((x) => <option key={x.id} value={x.name} />)}</datalist></Field>
            <Field label="Size"><input className="input" list="iv-sizes" maxLength={160} value={l.size} onChange={(e) => up({ size: e.target.value })} /><datalist id="iv-sizes">{p?.sizes.map((x) => <option key={x.label} value={x.label} />)}</datalist></Field>
            <Field label="Material"><input className="input" list="iv-mats" maxLength={160} value={l.material} onChange={(e) => up({ material: e.target.value })} /><datalist id="iv-mats">{p?.materials.map((x) => <option key={x.label} value={x.label} />)}</datalist></Field>
            <Field label="Quantity"><input className="input" inputMode="numeric" value={l.quantity} onChange={(e) => up({ quantity: e.target.value.replace(/\D/g, "").slice(0, 9) })} /></Field>
            <Field label={`Unit price (${code})`}><input className="input" inputMode="decimal" value={l.unit_price} onChange={(e) => up({ unit_price: num1(e.target.value) })} /></Field>
            <div className="flex items-center justify-between rounded-lg bg-mist px-4 py-3 text-[17px] font-bold sm:col-span-2"><span>Total ({code})</span><span className="tabular">{whole(totalOf(l))}</span></div>
            <button className="btn btn-primary btn-lg sm:col-span-2">{item.at >= 0 ? "Save" : "Add item"}</button>
          </form>); })()}
      </Sheet>
      <Preview order={seen} word={Word} onSetup={() => setSheet("setup")} />
    </div>
  );
}

const WhatsApp = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden><path d="M12 2a9.900 9.900 0 0 0-8.500 15L2 22l5.200-1.400A9.900 9.900 0 1 0 12 2zm0 18a8 8 0 0 1-4.100-1.100l-.3-.2-3 .8.8-2.900-.2-.3A8 8 0 1 1 12 20zm4.500-6c-.2-.1-1.500-.7-1.700-.8s-.4-.1-.6.100-.6.8-.8 1-.3.2-.5.1a6.600 6.600 0 0 1-3.300-2.900c-.2-.4.200-.4.700-1.300a.5.5 0 0 0 0-.4L9.500 8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.300 3 3 0 0 0-.9 2.200 5.200 5.200 0 0 0 1.100 2.700 11.800 11.800 0 0 0 4.500 4c1.700.7 2.300.8 3.200.6a2.700 2.700 0 0 0 1.800-1.200 2.200 2.200 0 0 0 .1-1.300c-.1-.1-.3-.200-.500-.300z" /></svg>;
/** Shows the date in words, as in his picture, with the phone's or computer's own calendar behind it. */
function DateBox({ id, value, min, onChange }: { id: string; value: string; min?: string; onChange: (v: string) => void }) {
  return <span className="relative block"><CalendarDays className="pointer-events-none absolute left-2.5 top-1/2 z-10 h-5 w-5 -translate-y-1/2 text-[#0b2a86]" /><span aria-hidden className={`${BOX} pointer-events-none absolute inset-0 flex items-center !pl-10`}>{value ? dayOf(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "Not set"}</span><input id={id} type="date" min={min} value={value} onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* typing still works */ } }} onChange={(e) => onChange(e.target.value)} className={`${BOX} cursor-pointer !text-transparent [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-datetime-edit]:opacity-0`} /></span>;
}
/** A price shows as 8.50, and as typed while it is being changed. */
function PriceBox({ label, value, disabled, className, onChange }: { label: string; value: string; disabled: boolean; className: string; onChange: (v: string) => void }) {
  const [on, setOn] = useState(false);
  return <input aria-label={label} disabled={disabled} className={className} inputMode="decimal" value={on || !value ? value : Number(value).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 4 })} onFocus={() => setOn(true)} onBlur={() => setOn(false)} onChange={(e) => onChange(e.target.value)} />;
}

/** The paper beside the form. It sits in the page's right column on wide screens and under the form on others. */
function Preview({ order, word, onSetup }: { order: Order; word: string; onSetup: () => void }) {
  return (
    <section aria-label={`${word} preview`} className={`${CARD} p-2`}>
      <div className="flex items-center justify-between gap-2 px-1.5 pb-2 pt-0.5"><h2 className="flex items-center gap-2 text-[16.5px] font-bold"><Eye className="h-6 w-6" /> {word} Preview</h2><button type="button" className="btn btn-out !min-h-[34px] !rounded-lg !px-3 !text-[14px]" onClick={onSetup}><Pencil className="h-4 w-4 fill-current" strokeWidth={1.5} /> Customize</button></div>
      <div className="vb-keep mx-auto max-w-[620px] overflow-hidden rounded-lg ring-1 ring-[#d4ddf6]"><InvoicePaper order={order} /></div>
    </section>
  );
}
