import { money } from "./format";
import { dayOf, dueOf, invNo, isoDay, isProforma, itemsOf, owing, qtDate, qtNo, vatOf } from "./ops";
import { useApp } from "./store";
import type { Order, Settings } from "./types";

/* The printed invoice, from the client's picture (26 Dec 2026). It is laid out once as simple shapes, then drawn
   on the screen (SVG) and in the PDF from the same shapes, so what staff see is what the customer gets. */

type Cmd = ["M" | "L", number, number] | ["C", number, number, number, number, number, number] | ["Z"];
type Wt = 400 | 600 | 700;
export type Prim =
  | { t: "path"; d: Cmd[]; fill?: string; stroke?: string; sw?: number }
  | { t: "rect"; x: number; y: number; w: number; h: number; r?: number; fill?: string; stroke?: string; sw?: number }
  | { t: "text"; x: number; y: number; s: string; size: number; wt: Wt; color: string; align?: "left" | "center" | "right" }
  | { t: "img"; x: number; y: number; w: number; h: number; src: string };
export const PAGE = { w: 595, h: 842 };
const NAVY = "#001a72", INK = "#0b1433", ORANGE = "#ff9100", LINE = "#c3cff0", PALE = "#e6ebfc", GREY = "#5b6684";

/** Letters the printed font has. Anything else would come out as an empty box. */
const clean = (s?: string | null) => (s || "").replace(/[‐‑‒]/g, "-").replace(/\s+/g, " ").replace(/[^\x20-\x7e\xa1-\xff–—‘’“”•…′″€™]/g, "").trim();
export const kes = (cur: string) => (/^ksh?s?\.?$/i.test(cur.trim()) ? "KES" : cur);
const amt = (v: number) => { const n = Number(v || 0), whole = Math.abs(n - Math.round(n)) < 0.005; return n.toLocaleString("en-KE", whole ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
const unit = (v: number) => Number(v || 0).toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const date = (d: Date) => d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
export const phone = (p?: string | null) => { const d = (p || "").replace(/\D/g, "").replace(/^0/, "254"); return /^254\d{9}$/.test(d) ? `+254 ${d.slice(3, 6)} ${d.slice(6, 9)} ${d.slice(9)}` : p || ""; };
export const invDate = (o: Order) => (o.inv_date ? dayOf(o.inv_date) : new Date(o.created_at));
/** What this order's items come to, with the VAT on each. Older orders had one rate for everything and a separate design charge. */
export function linesOf(o: Order) {
  const rate = Number(o.vat) > 0 ? vatOf(o) : 0;
  const l = (o.items?.length || o.product_name ? itemsOf(o) : []).map((i) => ({ ...i, vat: i.vat ?? rate }));
  if (Number(o.design_fee) > 0) l.push({ product_id: null, name: "Design service", size: null, material: null, quantity: 1, unit_price: Number(o.design_fee), total: Number(o.design_fee), vat: rate });
  return l;
}
/** The same order seen as its quotation, so one drawing makes both papers. The link on it only works once it has been sent. */
export const asQuote = (o: Order): Order => ({ ...o, doc: "quote", inv_state: null, amount_paid: 0, inv_date: isoDay(qtDate(o)), inv_due: o.valid_until || null, inv_ref: o.qt_opts?.ref || o.order_no, inv_terms: o.qt_opts?.terms || null, inv_notes: o.qt_opts?.notes ?? QUOTE_NOTE, inv_opts: { bank: o.qt_opts?.bank, share: o.qt_opts?.share !== false && ["sent", "accepted", "converted"].includes(o.quote_status || "") } });
export const QUOTE_NOTE = "Thank you for the opportunity to quote.";
export const docNo = (o: Order) => (o.doc === "quote" ? qtNo(o) : invNo(o));
/** The private page a customer opens from WhatsApp. */
export const shareLink = (o: Pick<Order, "share_token">) => (o.share_token ? `${window.location.origin}/i/${o.share_token}` : "");
export const shared = (o: Order) => !!o.share_token && o.inv_state !== "draft" && o.inv_opts?.share !== false;
export const bankOf = (s: Settings) => ([["Bank", s.bank_name], ["Account Name", s.bank_account_name], ["Account No", s.bank_account_no], ["Branch", s.bank_branch], ["Swift Code", s.bank_swift]] as const).filter(([, v]) => v?.trim()) as [string, string][];
/** How to pay by M-Pesa, once the business number is set. */
export const mpesaOf = (o: Order, s: Settings) => { const till = s.mpesa_type === "till", no = till ? s.mpesa_till_number || s.mpesa_shortcode : s.mpesa_shortcode; return no ? { label: till ? "Till" : "Paybill", no, account: till ? "" : o.order_no } : null; };

/* ---------- small icons, as filled shapes on a 24 grid ---------- */
const K = 0.5523;
const circle = (x: number, y: number, r: number): Cmd[] => [["M", x + r, y], ["C", x + r, y + r * K, x + r * K, y + r, x, y + r], ["C", x - r * K, y + r, x - r, y + r * K, x - r, y], ["C", x - r, y - r * K, x - r * K, y - r, x, y - r], ["C", x + r * K, y - r, x + r, y - r * K, x + r, y], ["Z"]];
const poly = (...p: [number, number][]): Cmd[] => [...p.map(([x, y], i) => [i ? "L" : "M", x, y] as Cmd), ["Z"]];
type Bit = { d: Cmd[]; fill?: string; line?: number };
const ICON: Record<string, (c: string) => Bit[]> = {
  pin: (c) => [{ d: [["M", 12, 22.5], ["C", 9, 18, 4.5, 14, 4.5, 9], ["C", 4.5, 4.6, 7.8, 1.5, 12, 1.5], ["C", 16.2, 1.5, 19.5, 4.6, 19.5, 9], ["C", 19.5, 14, 15, 18, 12, 22.5], ["Z"]], fill: c }, { d: circle(12, 9, 3), fill: "#ffffff" }],
  phone: (c) => [{ d: [["M", 6.6, 10.8], ["C", 8.1, 13.6, 10.4, 15.9, 13.2, 17.4], ["L", 15.4, 15.2], ["C", 15.7, 14.9, 16.1, 14.8, 16.4, 15], ["C", 17.6, 15.4, 18.8, 15.6, 20, 15.6], ["C", 20.6, 15.6, 21, 16, 21, 16.6], ["L", 21, 20], ["C", 21, 20.6, 20.6, 21, 20, 21], ["C", 10.6, 21, 3, 13.4, 3, 4], ["C", 3, 3.4, 3.5, 3, 4, 3], ["L", 7.5, 3], ["C", 8.1, 3, 8.5, 3.4, 8.5, 4], ["C", 8.5, 5.2, 8.7, 6.4, 9.1, 7.6], ["C", 9.2, 7.9, 9.1, 8.3, 8.8, 8.6], ["Z"]], fill: c }],
  mail: (c) => [{ d: poly([1.5, 4.5], [22.5, 4.5], [22.5, 19.5], [1.5, 19.5]), fill: c }, { d: [["M", 2.5, 6.5], ["L", 12, 13.2], ["L", 21.5, 6.5]], line: 1.8 }],
  globe: (c) => [{ d: circle(12, 12, 10.5), fill: c }, { d: [["M", 1.5, 12], ["L", 22.5, 12]], line: 1.5 }, { d: [["M", 12, 1.5], ["L", 12, 22.5]], line: 1.5 }, { d: [["M", 12, 1.5], ["C", 5.4, 7.5, 5.4, 16.5, 12, 22.5]], line: 1.5 }, { d: [["M", 12, 1.5], ["C", 18.6, 7.5, 18.6, 16.5, 12, 22.5]], line: 1.5 }],
  person: (c) => [{ d: circle(12, 7.5, 4.5), fill: c }, { d: [["M", 3, 21.5], ["C", 3, 16, 7, 13.6, 12, 13.6], ["C", 17, 13.6, 21, 16, 21, 21.5], ["Z"]], fill: c }],
  calendar: (c) => [{ d: poly([2, 4], [22, 4], [22, 22], [2, 22]), fill: c }, { d: poly([4.2, 9], [19.8, 9], [19.8, 19.8], [4.2, 19.8]), fill: "#ffffff" }, { d: poly([6, 1.5], [8, 1.5], [8, 5], [6, 5]), fill: c }, { d: poly([16, 1.5], [18, 1.5], [18, 5], [16, 5]), fill: c }, ...[7.8, 12, 16.2].flatMap((x) => [12.2, 16.4].map((y) => ({ d: poly([x - 1.2, y - 1.1], [x + 1.2, y - 1.1], [x + 1.2, y + 1.1], [x - 1.2, y + 1.1]), fill: c })))],
  bank: (c) => [{ d: poly([12, 1.5], [22.5, 7], [22.5, 9.2], [1.5, 9.2], [1.5, 7]), fill: c }, ...[4.2, 10.6, 17].map((x) => ({ d: poly([x, 10.6], [x + 2.8, 10.6], [x + 2.8, 18], [x, 18]), fill: c })), { d: poly([1.5, 19.2], [22.5, 19.2], [22.5, 22.2], [1.5, 22.2]), fill: c }],
};
const place = (d: Cmd[], x: number, y: number, k: number) => d.map((c) => c.map((v, i) => (typeof v === "number" ? v * k + (i % 2 ? x : y) : v)) as Cmd);
const icon = (name: string, x: number, y: number, size: number, c = NAVY): Prim[] => ICON[name](c).map((b) => ({ t: "path", d: place(b.d, x, y, size / 24), fill: b.fill, stroke: b.line ? "#ffffff" : undefined, sw: b.line ? (b.line * size) / 24 : undefined }));

export type Measure = (s: string, size: number, wt: Wt) => number;
export type Extras = { logo: string; logoRatio: number; /** Dark squares of the QR code. */ qr: boolean[][] | null };

/** Lays the invoice out on as many A4 pages as it needs. */
export function layout(o: Order, s: Settings, x: Extras, width: Measure): Prim[][] {
  const pages: Prim[][] = [[]], M = 22, R = PAGE.w - M, pf = isProforma(o), qt = o.doc === "quote", cur = kes(s.currency);
  let p = pages[0], y = 0;
  const put = (...a: Prim[]) => { p.push(...a); };
  const text = (str: string, tx: number, ty: number, size: number, wt: Wt = 400, color = INK, align: "left" | "center" | "right" = "left") => { if (str) put({ t: "text", x: tx, y: ty, s: str, size, wt, color, align }); };
  const wrap = (str: string, max: number, size: number, wt: Wt, most: number) => {
    const out: string[] = []; let line = "";
    for (const w of clean(str).split(" ")) {
      let word = w;
      while (width(word, size, wt) > max) { let n = word.length - 1; while (n > 1 && width(word.slice(0, n), size, wt) > max) n--; if (line) { out.push(line); line = ""; } out.push(word.slice(0, n)); word = word.slice(n); }
      const next = line ? `${line} ${word}` : word;
      if (width(next, size, wt) > max) { out.push(line); line = word; } else line = next;
    }
    if (line) out.push(line);
    return out.slice(0, most);
  };
  const fit = (str: string, max: number, size: number, wt: Wt) => { let n = size; const c = clean(str); while (n > 7 && width(c, n, wt) > max) n -= 0.5; return n; };

  /* top: ribbon, logo, company */
  put({ t: "path", d: [["M", 290, 0], ["C", 400, 44, 500, 66, 595, 62], ["L", 595, 0], ["Z"]], fill: NAVY });
  put({ t: "path", d: [["M", 300, 6], ["C", 410, 50, 505, 71, 595, 67], ["L", 595, 108], ["C", 500, 96, 400, 44, 300, 6], ["Z"]], fill: ORANGE });
  const lh = Math.min(84, 254 / x.logoRatio), lw = lh * x.logoRatio;
  put({ t: "img", x: 34 + (254 - lw) / 2 - (254 - lw) / 4, y: 14 + (84 - lh) / 2, w: lw, h: lh, src: x.logo });
  const name = clean(s.business_name) || "VBrand Packaging";
  text(name, 32, 126, fit(name, 300, 19, 700), 700, NAVY);
  y = 144;
  const row = (ic: string, v: string, lx = 34, max = 290) => { if (!clean(v)) return; put(...icon(ic, lx, y - 10.3, 11)); text(clean(v), lx + 24, y, fit(v, max - 24, 12.5, 400)); y += 18; };
  row("pin", s.address || ""); row("phone", phone(s.phone)); row("mail", s.public_email || s.support_email || ""); row("globe", (s.website || "").replace(/^https?:\/\//, "").replace(/\/$/, ""));
  const pin = clean(s.kra_pin), vatNo = clean(s.vat_number);
  if (pin || vatNo) { let px = 32; y += 2; for (const [a, v] of [["PIN:", pin], ["VAT:", vatNo]]) if (v) { text(a, px, y, 12.5, 700, NAVY); px += width(a, 12.5, 700) + 6; text(v, px, y, 12.5); px += width(v, 12.5, 400) + 20; } y += 15; }
  const left = y;

  /* right: the word INVOICE or QUOTATION, and its box */
  const word = qt ? "QUOTATION" : pf ? "PROFORMA INVOICE" : "INVOICE";
  text(word, 573, 134, pf ? 22 : 29, 700, NAVY, "right");
  const due = o.inv_due ? dayOf(o.inv_due) : o.inv_date || qt ? null : dueOf(o, null).date;
  const facts: [string, string][] = [[qt ? "Quotation No:" : pf ? "Proforma No:" : "Invoice No:", clean(docNo(o))], [qt || pf ? "Date:" : "Invoice Date:", date(invDate(o))], ...(due ? [[qt ? "Valid Until:" : "Due Date:", date(due)] as [string, string]] : []), ["Reference:", clean(o.inv_ref || o.order_no)]];
  const boxH = facts.length * 19 + 12;
  put({ t: "rect", x: 353, y: 145, w: 220, h: boxH, r: 6, stroke: LINE, sw: 1, fill: "#fbfcff" });
  facts.forEach(([a, v], i) => { const yy = 163 + i * 19; text(a, 364, yy, 12.5, 700); text(v, 511, yy, fit(v, 118, 12.5, 400), 400, INK, "center"); });
  y = Math.max(left + 1, 145 + boxH + 14);

  /* bill to */
  const who = clean(o.business_name || o.customer_name), person = o.business_name && o.customer_name && clean(o.customer_name) !== who ? clean(o.customer_name) : "";
  const to = ([["person", person], ["phone", phone(o.customer_phone)], ["mail", o.customer_email || ""], ["pin", o.delivery_location || ""]] as [string, string][]).filter(([, v]) => clean(v));
  const billH = 46 + to.length * 18;
  put({ t: "rect", x: 24, y, w: R - 24, h: billH, r: 7, fill: PALE }, { t: "rect", x: M, y: y + 4, w: 10, h: billH - 8, r: 3, fill: "#f9b400" });
  text(qt ? "Quotation For:" : "Bill To:", 54, y + 18, 12, 700, NAVY); text(who, 54, y + 35, fit(who, 480, 14.5, 700), 700, NAVY);
  { const from = y; y += 53; to.forEach(([ic, v]) => row(ic, v, 56, 480)); y = from + billH + 14; }

  /* items */
  const lines = linesOf(o), C = [M, 66, 280, 366, 470, R], mixed = new Set(lines.map((l) => l.vat)).size > 1, floor = 772;
  const head = () => {
    put({ t: "rect", x: M, y, w: R - M, h: 32, r: 5, fill: NAVY });
    const h = (str: string, a: number, b: number) => text(str, (C[a] + C[b]) / 2, y + 20.5, 12.5, 600, "#ffffff", "center");
    h("#", 0, 1); text("Description", C[1] + 13, y + 20.5, 12.5, 600, "#ffffff"); h("Qty", 2, 3); text("Unit Price", (C[3] + C[4]) / 2, y + 14.5, 11, 600, "#ffffff", "center"); text(`(${cur})`, (C[3] + C[4]) / 2, y + 26, 11, 600, "#ffffff", "center"); h(`Total (${cur})`, 4, 5);
    C.slice(1, 5).forEach((cx) => put({ t: "path", d: [["M", cx, y], ["L", cx, y + 32]], stroke: "#3c55a5", sw: 0.8 }));
    y += 32;
  };
  const fresh = () => { p = []; pages.push(p); y = 40; };
  let top = y; head();
  const close = () => { put({ t: "rect", x: M, y: top, w: R - M, h: y - top, r: 5, stroke: LINE, sw: 0.9 }); C.slice(1, 5).forEach((cx) => put({ t: "path", d: [["M", cx, top + 32], ["L", cx, y]], stroke: LINE, sw: 0.8 })); };
  (lines.length ? lines : [null]).forEach((l, i) => {
    const nm = l ? wrap(l.name, C[2] - C[1] - 22, 12.5, 400, 6) : [""], more = l ? wrap([l.material, l.size, mixed ? `VAT ${l.vat}%` : ""].filter(Boolean).join(", "), C[2] - C[1] - 22, 10.3, 400, 2) : [], h = Math.max(29, 13 + nm.length * 14 + more.length * 11);
    if (y + h > floor) { close(); fresh(); top = y; head(); } else if (i) put({ t: "path", d: [["M", M, y], ["L", R, y]], stroke: LINE, sw: 0.8 });
    if (l) {
      const b = y + 18;
      text(String(i + 1), (C[0] + C[1]) / 2, b, 12.5, 400, INK, "center"); nm.forEach((t, k) => text(t, C[1] + 13, b + k * 14, 12.5)); more.forEach((t, k) => text(t, C[1] + 13, b + nm.length * 14 - 1 + k * 11, 10.3, 400, GREY));
      text(Number(l.quantity || 0).toLocaleString("en-KE"), C[3] - 13, b, 12.5, 400, INK, "right"); const open = qt && !Number(l.unit_price); text(open ? "To be quoted" : unit(l.unit_price), C[4] - 14, b, 12.5, 400, INK, "right"); text(open ? "-" : amt(l.total), C[5] - 15, b, 12.5, 400, INK, "right");
    }
    y += h;
  });
  close();

  /* totals */
  const vats = new Map<number, number>(); lines.forEach((l) => { if (l.vat) vats.set(l.vat, (vats.get(l.vat) || 0) + Math.round(l.total * l.vat) / 100); });
  const sub = lines.reduce((a, l) => a + l.total, 0), paid = pf ? 0 : Number(o.amount_paid || 0), split = [...vats.entries()].sort((a, b) => b[0] - a[0]);
  if (split.length === 1) split[0][1] = Number(o.vat);
  const need = 22 + (1 + split.length) * 17 + 34 + (paid ? 38 : 0);
  if (y + need > floor) fresh();
  y += 18;
  const add = (a: string, v: string, wt: Wt = 400) => { text(a, 443, y, 12, wt, INK, "right"); text(v, R - 15, y, 12, wt, INK, "right"); y += 18; };
  add("Subtotal", amt(sub)); split.forEach(([r, v]) => add(`VAT (${r}%)`, amt(v)));
  put({ t: "rect", x: 283, y: y - 9, w: R - 283, h: 28, r: 5, fill: NAVY }); text(`Total  (${cur})`, 427, y + 10, 15, 600, "#ffffff", "right"); text(amt(o.total), R - 18, y + 10, 15, 600, "#ffffff", "right");
  y += 36;
  if (paid) { add("Paid", amt(paid)); add(owing(o) > 0.5 ? "Balance Due" : "Balance", amt(owing(o)), 700); y += 2; }

  /* terms, bank and the code to scan */
  const mp = !qt && (pf || owing(o) > 0.5) ? mpesaOf(o, s) : null, own = clean(s.doc_notes?.[qt ? "quotation" : "invoice"]) ? s.doc_notes![qt ? "quotation" : "invoice"]! : "", bank = o.inv_opts?.bank === false ? [] : bankOf(s), how = own ? own.split("\n").flatMap((l) => wrap(l, 330, 11, 400, 4)).slice(0, qt ? 10 : 6) : [];
  const note = (o.inv_notes ?? "Thank you for your business.").trim(), short = note && !note.includes("\n") && width(clean(note), 12, 400) < 250;
  const notes = short || !note ? [] : note.split("\n").flatMap((l) => wrap(l, R - M - 20, 11, 400, 8)).slice(0, 10);
  const leftH = (o.inv_terms ? 26 : 0) + (bank.length ? 24 + bank.length * 15.5 : 0) + (how.length ? 24 + how.length * 13.5 : 0), rightH = x.qr || mp ? (x.qr ? 98 : 8) + (mp ? 54 : 18) : 0;
  const blockH = Math.max(leftH, rightH) + (notes.length ? 24 + notes.length * 13.5 : 0);
  if (y + blockH > floor - 12) fresh();
  if (leftH || rightH) {
    y += 4; put({ t: "path", d: [["M", M, y], ["L", R, y]], stroke: "#e2e8fa", sw: 0.8 }); const t0 = y; y += 6;
    const heads = (ic: string, h: string) => { put(...icon(ic, 38, y + 2, 17)); text(h, 74, y + 14, 12, 700, NAVY); };
    if (o.inv_terms) { heads("calendar", "Payment Terms:"); text(clean(o.inv_terms), 74 + width("Payment Terms:", 12, 700) + 9, y + 14, 12); y += 22; if (bank.length || how.length) put({ t: "path", d: [["M", M, y], ["L", 392, y]], stroke: "#d4ddf6", sw: 0.8 }); y += 3; }
    if (bank.length) { heads("bank", "Bank Details:"); y += 28; bank.forEach(([a, v]) => { text(`${a}:`, 74, y, 12.5, 600); const at = 74 + width(`${a}:`, 12.5, 600) + 7; text(clean(v), at, y, fit(v, 388 - at, 12.5, 400)); y += 15.5; }); y -= 5; }
    if (how.length) { heads(qt ? "calendar" : "phone", qt ? "Terms:" : "How to Pay:"); y += 28; how.forEach((t) => { text(t, 74, y, 11); y += 13.5; }); y -= 5; }
    if (rightH) {
      const bx = 443, bw = 118, mid = bx + bw / 2; put({ t: "rect", x: bx, y: t0 + 8, w: bw, h: rightH, r: 7, stroke: LINE, sw: 1, fill: "#ffffff" });
      if (leftH) put({ t: "path", d: [["M", 402, t0 + 8], ["L", 402, t0 + Math.max(leftH, rightH) + 4]], stroke: LINE, sw: 0.8 });
      let yy = t0 + 16;
      if (x.qr) { const n = x.qr.length, u = 84 / n, d: Cmd[] = []; x.qr.forEach((r, j) => { for (let i = 0; i < n; i++) if (r[i]) { let e = i; while (e < n && r[e]) e++; const a = mid - 42 + i * u, b = mid - 42 + e * u, c = yy + j * u; d.push(["M", a, c], ["L", b, c], ["L", b, c + u + 0.05], ["L", a, c + u + 0.05], ["Z"]); i = e; } }); put({ t: "path", d, fill: "#111318" }); yy += 97; }
      text(mp ? (x.qr ? "Scan to Pay" : "Pay with") : "Scan to View", mid, yy + 1, 12, 600, NAVY, "center");
      if (mp) {
        const a = width("M", 17, 700), b = width("PESA", 17, 700), all = a + 13 + b, sx = mid - all / 2; yy += 18;
        text("M", sx, yy, 17, 700, "#1a9c2e"); put({ t: "rect", x: sx + a + 2, y: yy - 14.5, w: 9, h: 17, r: 1.8, stroke: "#d9a400", sw: 1.4, fill: "#fff6d8" }, { t: "path", d: [["M", sx + a - 1, yy - 4], ["C", sx + a + 4, yy - 10, sx + a + 9, yy - 5, sx + a + 14, yy - 9], ["C", sx + a + 11, yy - 2, sx + a + 5, yy - 3, sx + a - 1, yy - 4], ["Z"]], fill: "#e01b22" }); text("PESA", sx + a + 13, yy, 17, 700, "#1a9c2e");
        text(`${mp.label} ${mp.no}`, mid, yy + 13, 10.5, 600, INK, "center"); if (mp.account) text(`Account ${mp.account}`, mid, yy + 25, 10, 400, INK, "center");
      }
    }
    y = t0 + Math.max(leftH, rightH) + 14;
  }
  if (notes.length) { text("Notes:", 38, y + 12, 12, 700, NAVY); y += 27; notes.forEach((t) => { text(t, 38, y, 11); y += 13.5; }); }

  /* foot of every page */
  pages.forEach((pg, i) => {
    pg.push({ t: "path", d: [["M", 0, 806], ["C", 150, 838, 330, 798, 532, 788], ["C", 390, 806, 280, 838, 120, 842], ["L", 0, 842], ["Z"]], fill: ORANGE }, { t: "path", d: [["M", 140, 842], ["C", 300, 838, 400, 796, 595, 787], ["L", 595, 842], ["Z"]], fill: NAVY });
    if (pages.length > 1) pg.push({ t: "text", x: R - 6, y: 832, s: `Page ${i + 1} of ${pages.length}`, size: 10, wt: 400, color: "#ffffff", align: "right" });
  });
  p.push({ t: "text", x: PAGE.w / 2, y: 783, s: `${short ? `${clean(note)}${/[.!?]$/.test(clean(note)) ? "" : "."} ` : "Thank you for your business. "}${qt ? "We look forward to working with you." : "We look forward to serving you again."}`, size: 12, wt: 400, color: INK, align: "center" });
  return pages;
}

/* ---------- what the page needs before it can be drawn ---------- */
const FAMILY = "VB Doc";
let ready: Promise<unknown> | null = null, pen: CanvasRenderingContext2D | null = null;
export const loadFonts = () => (ready ||= Promise.all([400, 600, 700].map((w) => document.fonts.load(`${w} 12px "${FAMILY}"`))));
export const measure: Measure = (s, size, wt) => { pen ||= document.createElement("canvas").getContext("2d")!; pen.fontKerning = "none"; pen.font = `${wt} 100px "${FAMILY}", "Arial Narrow", sans-serif`; return (pen.measureText(s).width * size) / 100; };

const logos = new Map<string, Promise<{ logo: string; logoRatio: number }>>();
const OWN = "/media/brand/logo-2.webp";
/** The logo as a PNG, which is what a PDF can hold. */
function loadLogo(url: string) {
  if (!logos.has(url)) logos.set(url, new Promise((done) => {
    const im = new Image(); im.crossOrigin = "anonymous";
    im.onload = () => { const k = Math.min(1, 900 / im.naturalWidth), c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext("2d")!.drawImage(im, 0, 0, c.width, c.height); done({ logo: c.toDataURL("image/png"), logoRatio: c.width / c.height }); };
    im.onerror = () => { logos.delete(url); if (url === OWN) done({ logo: "", logoRatio: 3 }); else loadLogo(OWN).then(done); };
    im.src = url;
  }));
  return logos.get(url)!;
}
async function qrOf(link: string) {
  const { create } = await import("qrcode");
  const m = create(link, { errorCorrectionLevel: "M" }).modules;
  return Array.from({ length: m.size }, (_, r) => Array.from({ length: m.size }, (_, c) => !!m.get(r, c)));
}
export async function extras(o: Order, s: Settings): Promise<Extras> {
  const [l, qr] = await Promise.all([loadLogo(s.logo_url || OWN), o.share_token && o.inv_opts?.share !== false ? qrOf(shareLink(o)) : null, loadFonts()]);
  return { ...l, qr };
}

/* ---------- the PDF ---------- */
const files: Record<number, Promise<string>> = {};
const fontFile = (w: Wt) => (files[w] ||= fetch(`/fonts/vb-doc-${w}.ttf`).then((r) => { if (!r.ok) throw new Error("font"); return r.arrayBuffer(); }).then((b) => { let t = ""; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 8192) t += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(t); }).catch((e) => { delete files[w]; throw e; }));
export async function invoicePdf(o: Order) {
  const s = useApp.getState().settings, W: Wt[] = [400, 600, 700];
  const [{ jsPDF }, x, ...f] = await Promise.all([import("jspdf"), extras(o, s), ...W.map(fontFile)]);
  const pdf = new jsPDF({ unit: "pt", format: [PAGE.w, PAGE.h], compress: true });
  W.forEach((w, i) => { pdf.addFileToVFS(`d${w}.ttf`, f[i] as string); pdf.addFont(`d${w}.ttf`, `d${w}`, "normal"); });
  pdf.setProperties({ title: `${o.doc === "quote" ? "Quotation" : isProforma(o) ? "Proforma" : "Invoice"} ${docNo(o)}`, author: s.business_name || "VBrand Packaging" });
  layout(o, s, x, measure).forEach((page, i) => {
    if (i) pdf.addPage([PAGE.w, PAGE.h]);
    for (const q of page) {
      if (q.t === "text") { pdf.setFont(`d${q.wt}`, "normal"); pdf.setFontSize(q.size); pdf.setTextColor(q.color); pdf.text(q.s, q.x, q.y, { align: q.align || "left" }); continue; }
      if (q.t === "img") { if (q.src) pdf.addImage(q.src, "PNG", q.x, q.y, q.w, q.h, "logo", "MEDIUM"); continue; }
      if (q.fill) pdf.setFillColor(q.fill); if (q.stroke) { pdf.setDrawColor(q.stroke); pdf.setLineWidth(q.sw || 1); }
      const how = q.fill && q.stroke ? "FD" : q.fill ? "F" : "S";
      if (q.t === "rect") { if (q.r) pdf.roundedRect(q.x, q.y, q.w, q.h, q.r, q.r, how); else pdf.rect(q.x, q.y, q.w, q.h, how); continue; }
      for (const c of q.d) { if (c[0] === "M") pdf.moveTo(c[1], c[2]); else if (c[0] === "L") pdf.lineTo(c[1], c[2]); else if (c[0] === "C") pdf.curveTo(c[1], c[2], c[3], c[4], c[5], c[6]); else pdf.close(); }
      if (how === "S") pdf.stroke(); else if (how === "F") pdf.fill(); else pdf.fillStroke();
    }
  });
  return pdf;
}

/** A file name for it. Numbers may have slashes, file names may not. */
export const invFile = (o: Order) => `${docNo(o).replace(/[\\/]+/g, "-")}.pdf`;

/** The WhatsApp message that goes with an invoice. */
export function invoiceMessage(o: Order, s: Settings, link = true) {
  const hello = `Hello ${o.customer_name?.trim().split(" ")[0] || ""},`.replace(" ,", ",");
  if (o.doc === "quote") return [hello, `Here is quotation ${docNo(o)} from ${s.business_name || "VBrand Packaging"} for ${money(o.total, s.currency)}.${o.inv_due ? ` It is valid until ${date(dayOf(o.inv_due))}.` : ""}`,
    link && shared(o) ? `See, print or download it here:\n${shareLink(o)}` : linesOf(o).map((l) => `• ${l.name}${l.size ? `, ${l.size}` : ""}: ${Number(l.quantity).toLocaleString("en-KE")} at ${s.currency} ${unit(l.unit_price)} each`).join("\n"), o.inv_notes?.trim() || QUOTE_NOTE].filter(Boolean).join("\n\n");
  const pf = isProforma(o), left = pf ? Number(o.total) : owing(o), due = o.inv_due ? date(dayOf(o.inv_due)) : "", mp = left > 0.5 ? mpesaOf(o, s) : null, biz = s.business_name || "VBrand Packaging";
  return [hello,
    `Here is ${pf ? "proforma invoice" : "invoice"} ${invNo(o)} from ${biz} for ${money(o.total, s.currency)}.${left <= 0.5 ? " It is fully paid." : Number(o.amount_paid) > 0 && !pf ? ` Balance due: ${money(left, s.currency)}.` : ""}${due && left > 0.5 ? ` Due on ${due}.` : ""}`,
    link && shared(o) ? `See, print or download it here:\n${shareLink(o)}` : "",
    mp ? `Pay by M-Pesa: ${mp.label} ${mp.no}${mp.account ? `, account ${mp.account}` : ""}.` : "",
    o.inv_notes?.trim() || "Thank you for your business."].filter(Boolean).join("\n\n");
}
