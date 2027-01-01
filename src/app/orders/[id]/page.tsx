"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Check, Download, MessageCircle, Package } from "lucide-react";
import toast from "react-hot-toast";
import { useApp } from "@/lib/store";
import { useOrder, canDownload } from "@/lib/useOrder";
import { dateTime, flowFor, KIND_LABEL, money, num, PAYMENT_LABEL, payTone, STAGES, STATUS_LABEL, statusTone, waLink } from "@/lib/format";
import { downloadPDF, downloadPNG } from "@/lib/download";
import { Badge, Empty, Proof } from "@/components/ui";
import PaymentPanel from "@/components/PaymentPanel";
import LazyVideo from "@/components/LazyVideo";
import { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import { supabase } from "@/lib/supabase";

function Invoices({ orderId, paid }: { orderId: string; paid: number }) {
  const [list, setList] = useState<any[]>([]);
  useEffect(() => { supabase.from("vb_invoices").select("id, invoice_no, amount, created_at").eq("order_id", orderId).order("created_at").then(({ data }) => setList(data || [])); }, [orderId, paid]);
  if (!list.length) return null;
  return (
    <div className="rounded-[14px] bg-[#e8eefe] p-3">
      <div className="mb-2 text-[13px] font-bold uppercase tracking-[0.1em] text-[#012056]">Invoices</div>
      {list.map((v) => <Link key={v.id} href={`/invoice/${v.id}`} className="flex items-center gap-2 rounded-[10px] bg-white px-3 py-2.5 text-[14px] font-semibold hover:shadow"><FileText className="h-4 w-4 text-[#1d4fc4]" />{v.invoice_no}<span className="ml-auto tabular">{money(v.amount)}</span></Link>)}
    </div>
  );
}

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const session = useApp((s) => s.session);
  const booted = useApp((s) => s.booted);
  const settings = useApp((s) => s.settings);
  const openAuth = useApp((s) => s.openAuth);
  const { order: o, events, loading, setOrder } = useOrder(session ? id : null);

  if (!booted) return null;
  if (!session) return <div className="mx-auto max-w-[720px] px-4 py-12"><Empty icon={<Package className="h-6 w-6" />} title="Sign in to view this order" action={<button className="btn btn-primary" onClick={() => openAuth("signin")}>Sign in</button>} /></div>;
  if (loading) return <div className="mx-auto max-w-[1100px] space-y-4 px-4 py-10"><div className="skel h-10 w-60 rounded-xl" /><div className="skel h-80 rounded-3xl" /></div>;
  if (!o) return <div className="mx-auto max-w-[720px] px-4 py-12"><Empty icon={<Package className="h-6 w-6" />} title="Order not found" body="It may belong to another account." action={<Link href="/orders" className="btn btn-primary">Your orders</Link>} /></div>;

  const flow = flowFor(o.kind);
  const cur = Math.max(0, flow.indexOf(o.status));
  const stageInfo = STAGES.find((s) => s.key === o.status) || (o.status === "approved" ? STAGES[1] : o.status === "ready" || o.status === "dispatched" ? STAGES[4] : o.status === "received" ? STAGES[0] : null);
  const wa = waLink(settings.whatsapp || settings.phone, `Hello VBrand, about my order ${o.order_no}.`);
  const name = `${o.order_no}-${o.product_name || "design"}`;

  return (
    <div className="mx-auto max-w-[1180px] px-4 py-8 lg:px-8 lg:py-12">
      <Link href="/orders" className="text-sm font-semibold text-ink-3 hover:text-ink">Your orders</Link>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="display text-[32px] tabular lg:text-[46px]">{o.order_no}</h1>
        <Badge tone={statusTone(o.status)} dot>{STATUS_LABEL[o.status]}</Badge>
        <Badge tone={payTone(o.payment_status)}>{PAYMENT_LABEL[o.payment_status]}</Badge>
      </div>
      <p className="mt-1 text-ink-3">{KIND_LABEL[o.kind]}{o.product_name ? ` · ${o.product_name}` : ""} · placed {dateTime(o.created_at)}</p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
        <div className="space-y-8">
          {o.status !== "cancelled" && (
            <section className="rounded-3xl border-[1.5px] border-line p-5 lg:p-6">
              <h2 className="text-lg font-bold">Production progress</h2>
              <ol className="mt-5 grid gap-0">
                {flow.map((s, i) => (
                  <li key={s} className="relative flex gap-4 pb-5 last:pb-0">
                    {i < flow.length - 1 && <span className={`absolute left-[13px] top-7 h-[calc(100%-20px)] w-0.5 ${i < cur ? "bg-ink" : "bg-line"}`} />}
                    <span className={`relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${i < cur ? "bg-ink text-white" : i === cur ? "bg-blue text-white ring-4 ring-blue-soft" : "bg-mist text-ink-3"}`}>{i < cur ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
                    <span className={`pt-0.5 text-[15px] ${i === cur ? "font-bold" : i < cur ? "text-ink-2" : "text-ink-3"}`}>{STATUS_LABEL[s]}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {stageInfo && o.kind === "print" && (
            <section className="grid items-center gap-6 sm:grid-cols-[220px_1fr]">
              <Proof className="mx-3 sm:mx-0">
                <div className="aspect-[4/5] overflow-hidden rounded-2xl bg-mist">
                  {stageInfo.media.type === "video" ? <LazyVideo src={stageInfo.media.src} poster={stageInfo.media.poster} className="h-full w-full object-cover" /> : <img src={stageInfo.media.src} alt="" className="h-full w-full object-cover" />}
                </div>
              </Proof>
              <div>
                <div className="text-sm font-semibold text-blue">What's happening now</div>
                <h3 className="mt-1 text-xl font-bold">{stageInfo.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink-2">{stageInfo.body}</p>
              </div>
            </section>
          )}

          <section>
            <h2 className="text-lg font-bold">Updates</h2>
            <ul className="mt-4 space-y-3">
              {[...events].reverse().map((e) => (
                <li key={e.id} className="flex gap-3 text-sm">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-blue" />
                  <span className="min-w-0"><span className="font-semibold">{e.title.replace(/^Status: /, "").replace(/^\w/, (c) => c.toUpperCase())}</span>{e.note && <span className="block text-ink-2">{e.note}</span>}<span className="block text-xs text-ink-3">{dateTime(e.created_at)}</span></span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="space-y-5 lg:sticky lg:top-28 lg:self-start">
          {o.preview_url && (
            <div className="checker grid place-items-center overflow-hidden rounded-3xl p-5"><img src={o.preview_url} alt="Your design" className="max-h-[300px] rounded shadow-sm" /></div>
          )}
          <dl className="space-y-2 rounded-3xl bg-mist p-5 text-sm">
            {o.size && <div className="flex justify-between gap-4"><dt className="text-ink-3">Size</dt><dd className="text-right font-semibold">{o.size}</dd></div>}
            {o.material && <div className="flex justify-between gap-4"><dt className="text-ink-3">Material</dt><dd className="text-right font-semibold">{o.material}</dd></div>}
            {o.quantity > 0 && <div className="flex justify-between gap-4"><dt className="text-ink-3">Quantity</dt><dd className="font-semibold tabular">{num(o.quantity)}</dd></div>}
            {o.delivery_method && <div className="flex justify-between gap-4"><dt className="text-ink-3">Delivery</dt><dd className="text-right font-semibold">{o.delivery_method === "pickup" ? "Self pick up" : o.delivery_location || "Delivery"}</dd></div>}
            <div className="flex justify-between gap-4 border-t border-line pt-3 text-base"><dt className="font-bold">Total</dt><dd className="font-extrabold tabular">{o.kind === "print" && !Number(o.total) ? "To be confirmed" : money(o.total, settings.currency)}</dd></div>
            {o.amount_paid > 0 && <div className="flex justify-between gap-4"><dt className="text-ink-3">Paid</dt><dd className="font-semibold tabular text-ok">{money(o.amount_paid, settings.currency)}</dd></div>}
          </dl>
          <PaymentPanel order={o} onChange={setOrder} />
          <Invoices orderId={o.id} paid={Number(o.amount_paid)} />
          {canDownload(o) && (
            <div className="grid grid-cols-2 gap-2.5">
              <button className="btn btn-primary" onClick={() => downloadPDF(o.print_file_url!, name).catch(() => toast.error("Download failed"))}><Download className="h-4 w-4" /> PDF</button>
              <button className="btn btn-line" onClick={() => downloadPNG(o.print_file_url!, name).catch(() => toast.error("Download failed"))}><Download className="h-4 w-4" /> PNG</button>
            </div>
          )}
          {o.design_id && <Link href={`/studio?design=${o.design_id}`} className="btn btn-line w-full">Reorder or edit this design</Link>}
          {wa && <a href={wa} target="_blank" rel="noreferrer" className="btn btn-soft w-full"><MessageCircle className="h-4 w-4" /> Message VBrand about this order</a>}
        </aside>
      </div>
    </div>
  );
}
