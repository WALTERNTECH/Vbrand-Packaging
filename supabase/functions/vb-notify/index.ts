// vb-notify — all VBrand transactional email (welcome, new order, payment, status, test).
import { adminRecipients, cors, customerTable, db, getCaller, json, layout, loadConfig, money, orderTable, sendEmail, STATUS_LABEL } from "../_shared/vb.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const body = await req.json().catch(() => ({}));
    const type: string = body.type;
    const { settings, secure } = await loadConfig();
    const internal = !!secure?.internal_secret && req.headers.get("x-vb-internal") === secure.internal_secret;
    const caller = internal ? null : await getCaller(req);
    const brand = settings?.business_name || "VBrand Packaging";
    const cur = settings?.currency || "KES";

    // Remember the live site URL so links in emails always point to the deployed app.
    const site = String(body.site || settings?.site_url || "").replace(/\/$/, "");
    if (body.site && body.site !== settings?.site_url && /^https:\/\//.test(body.site) && !/localhost/.test(body.site)) {
      await db.from("vb_settings").update({ site_url: String(body.site).replace(/\/$/, "") }).eq("id", 1);
    }
    const link = (p: string) => (site ? `${site}${p}` : p);
    const replyTo = settings?.support_email || null;
    // Settings → Email/WhatsApp Notifications. Sign-in codes come from vb-auth and always go out.
    if (settings?.notifications_on === false && type !== "test") return json({ ok: true, skipped: "notifications are off" });

    const loadOrder = async (id: string) => {
      const { data } = await db.from("vb_orders").select("*").eq("id", id).maybeSingle();
      return data as Record<string, any> | null;
    };

    switch (type) {
      case "welcome": {
        if (!caller?.email) return json({ error: "Sign in required" }, 401);
        const { data: prof } = await db.from("vb_profiles").select("full_name").eq("id", caller.id).maybeSingle();
        const first = (prof?.full_name || "").split(" ")[0] || "there";
        const html = layout({
          brand,
          title: `Karibu ${first}!`,
          intro: `Thanks for joining ${esc2(brand)}. You can now order packaging online, pay with M-Pesa and track it through our factory.`,
          body: `<ol style="margin:0;padding-left:18px;color:#46506a;font-size:14px;line-height:1.9">
            <li>Pick a product: polysacks, garbage bags, bread bags, labels, laminates, vacuum and freezer bags, boxes or shrink sleeves</li>
            <li>Choose size and quantity, and attach your logo</li>
            <li>Get your custom quote and pay with M-Pesa</li>
            <li>We print, pack and deliver</li></ol>`,
          cta: { label: "Browse products", url: link("/shop") },
          footer: settings?.phone ? `Questions? Call or WhatsApp ${settings.phone}.` : undefined,
        });
        const r = await sendEmail({ kind: "welcome", to: [caller.email], subject: `Welcome to ${brand}`, html, once: true, secure, replyTo });
        const admins = adminRecipients(settings);
        if (admins.length && r.some((x) => x.status !== "duplicate")) {
          const { data: p } = await db.from("vb_profiles").select("*").eq("id", caller.id).maybeSingle();
          await sendEmail({
            kind: "admin_new_customer", to: admins, orderId: null, once: false, secure,
            subject: `New customer: ${p?.full_name || caller.email}`,
            html: layout({ brand, title: "New customer signed up", intro: `${esc2(p?.full_name || "A customer")} just created an account.`,
              body: customerTable({ customer_name: p?.full_name, business_name: p?.business_name, customer_phone: p?.phone, customer_email: caller.email }),
              cta: { label: "Open customers", url: link("/admin/customers") } }),
          });
        }
        return json({ ok: true, results: r });
      }

      case "order_created": {
        const o = await loadOrder(body.order_id);
        if (!o) return json({ error: "Order not found" }, 404);
        if (!internal && !(caller && (caller.isAdmin || caller.id === o.user_id))) return json({ error: "Not allowed" }, 403);
        const admins = adminRecipients(settings);
        const due = Number(o.amount_due_now) - Number(o.amount_paid);
        const adminRes = await sendEmail({
          kind: "admin_order", to: admins, orderId: o.id, once: true, secure, replyTo: o.customer_email,
          subject: `New ${o.kind === "print" ? "print order" : o.kind === "download" ? "design purchase" : "design request"} ${o.order_no} — ${o.kind === "print" && !Number(o.total) ? "needs a quote" : money(o.total, cur)}`,
          html: layout({
            brand, title: o.kind === "design_service" ? `New design request ${o.order_no}` : `New order ${o.order_no}`,
            intro: `${esc2(o.customer_name || "A customer")} ${o.business_name ? `(${esc2(o.business_name)}) ` : ""}just placed an order. Payment: <b>${esc2(String(o.payment_status).replace("_", " "))}</b>.`,
            body: orderTable(o, cur) + customerTable(o) + (o.print_file_url ? `<p style="margin:14px 0 0;font-size:13px"><a href="${esc2(o.print_file_url)}" style="color:#1d4fc4;font-weight:700">Download artwork</a></p>` : ""),
            cta: { label: "Open in admin", url: link(`/admin/orders?o=${o.id}`) },
          }),
        });
        const custRes = o.customer_email ? await sendEmail({
          kind: "customer_order", to: [o.customer_email], orderId: o.id, once: true, secure, replyTo,
          subject: o.kind === "design_service" ? `Design request received — ${o.order_no}` : `We've received your order ${o.order_no}`,
          html: layout({
            brand, title: o.kind === "design_service" ? "Your design request is in" : `Order ${o.order_no} received`,
            intro: o.kind === "design_service" ? (due > 0 ? `Thanks for your brief! Pay the design fee of <b>${money(due, cur)}</b> and our designers start right away. You'll get a first draft to approve, usually within 2 working days.` : "Thanks for your brief! Our designers are on it and will send you a first draft to approve, usually within 2 working days.") : due > 0 ? `Thank you! To start production please complete payment of <b>${money(due, cur)}</b> by M-Pesa. You can also pay to our paybill using <b>${esc2(o.order_no)}</b> as the account number.` :
              o.kind === "download" ? "Your design is ready to download from your account." : o.kind === "print" && !Number(o.total) ? "Thank you! We are preparing your custom quote. You can pay from your order page once the price is confirmed." : "Thank you! Our team is reviewing your artwork and will update you at every stage.",
            body: orderTable(o, cur) + (o.kind === "design_service" && o.brief ? `<p style="margin:16px 0 0;font-size:13px;color:#46506a"><b>Your brief</b><br>${esc2(o.brief).slice(0, 600)}</p>` : ""),
            cta: { label: due > 0 ? "Pay & track order" : "Track your order", url: link(`/orders/${o.id}`) },
          }),
        }) : [];
        return json({ ok: true, admin: adminRes, customer: custRes });
      }

      case "payment_received": {
        if (!internal && !caller?.isAdmin) return json({ error: "Not allowed" }, 403);
        const o = await loadOrder(body.order_id);
        if (!o) return json({ error: "Order not found" }, 404);
        const tag = `payment_${o.payment_status}_${Math.round(Number(o.amount_paid))}`;
        await sendEmail({
          kind: `admin_${tag}`, to: adminRecipients(settings), orderId: o.id, once: true, secure,
          subject: `Payment received ${o.order_no} — ${money(o.amount_paid, cur)}`,
          html: layout({ brand, title: `Payment received for ${o.order_no}`, intro: `M-Pesa ${o.mpesa_receipt ? `receipt <b>${esc2(o.mpesa_receipt)}</b>` : "payment"} confirmed. Order is ready for production.`, body: orderTable(o, cur) + customerTable(o), cta: { label: "Open order", url: link(`/admin/orders?o=${o.id}`) } }),
        });
        const { data: inv } = await db.from("vb_invoices").select("id, invoice_no, amount").eq("order_id", o.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
        if (o.customer_email) await sendEmail({
          kind: `customer_${tag}`, to: [o.customer_email], orderId: o.id, once: true, secure, replyTo,
          subject: inv ? `Invoice ${inv.invoice_no} — payment received for ${o.order_no}` : `Payment confirmed — ${o.order_no}`,
          html: layout({ brand, title: "Payment confirmed", intro: `We've received ${money(o.amount_paid, cur)}. Your order is now in production.${inv ? ` Your invoice <b>${esc2(inv.invoice_no)}</b> is ready.` : ""}`, body: orderTable(o, cur), cta: inv ? { label: "View & download invoice", url: link(`/invoice/${inv.id}`) } : { label: "Track production", url: link(`/orders/${o.id}`) } }),
        });
        return json({ ok: true });
      }

      case "status_update": {
        if (!caller?.isAdmin) return json({ error: "Not allowed" }, 403);
        const o = await loadOrder(body.order_id);
        if (!o?.customer_email) return json({ ok: true, skipped: "no customer email" });
        const label = STATUS_LABEL[o.status] || o.status;
        const r = await sendEmail({
          kind: `status_${o.status}`, to: [o.customer_email], orderId: o.id, once: !body.note, secure, replyTo,
          subject: `${o.order_no}: ${label}`,
          html: layout({ brand, title: label, intro: body.note ? esc2(body.note) : `Your order ${o.order_no} has moved to <b>${esc2(label)}</b>.`, body: orderTable(o, cur), cta: { label: "Track your order", url: link(`/orders/${o.id}`) } }),
        });
        return json({ ok: true, results: r });
      }

      case "test": {
        if (!caller?.isAdmin) return json({ error: "Not allowed" }, 403);
        const to = adminRecipients(settings);
        if (!to.length && caller.email) to.push(caller.email);
        const r = await sendEmail({ kind: "test", to, secure, subject: `${brand}: email is working`, html: layout({ brand, title: "Email alerts are live", intro: "This is a test from your VBrand admin dashboard. New orders, payments and sign-ups will arrive at this address." }) });
        return json({ ok: true, results: r });
      }

      default:
        return json({ error: "Unknown type" }, 400);
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});

function esc2(s: unknown) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
