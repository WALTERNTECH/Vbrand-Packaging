"use client";
import Link from "next/link";
import { Sheet } from "@/components/ui";

const GUIDE = [
  ["Add a customer", "Customers → Add Customer. A whole list can come in with Import.", "/admin/customers"],
  ["Send a price", "Quotations → type the price for one, then Save. The customer sees it in their account.", "/admin/quotations"],
  ["Create an order", "Orders → New Order, for someone who called or walked in.", "/admin/orders"],
  ["Move production along", "Manufacturing → the blue arrow moves an order to its next step and emails the customer.", "/admin/board"],
  ["Record a payment", "Orders → the pencil on that order → Record payment.", "/admin/orders"],
  ["Change stock", "Products → the pencil sets finished stock. Inventory holds film, ink and other materials.", "/admin/inventory"],
  ["Add a staff login", "Settings → Team & logins.", "/admin/settings?tab=team"],
];
export default function HelpSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Help & Support">
      <ul className="divide-y divide-line px-5 pb-5">{GUIDE.map(([t, d, h]) => <li key={t}><Link href={h} onClick={onClose} className="block py-3.5 hover:text-[#1d4fc4]"><b className="block text-[16px]">{t}</b><span className="text-[14.5px] text-ink-2">{d}</span></Link></li>)}</ul>
    </Sheet>
  );
}
