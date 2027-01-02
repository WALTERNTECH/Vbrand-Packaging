"use client";
import Link from "next/link";
import { Sheet } from "@/components/ui";

const GUIDE = [
  ["Add a customer", "Customers → Add Customer. A whole list can come in with Import.", "/admin/customers"],
  ["Send a price", "Quotations → pick the customer, add the items and press Send via WhatsApp. Website requests wait in the list for a price.", "/admin/quotations"],
  ["Create an order", "Orders → New Order, for someone who called or walked in.", "/admin/orders"],
  ["Move production along", "Manufacturing → Production Orders. The blue arrow moves an order to its next step and emails the customer.", "/admin/board"],
  ["Record a payment", "Accounting → Record Payment. The invoice balance updates on its own.", "/admin/accounting"],
  ["Add an expense", "Accounting → Add Expense.", "/admin/accounting"],
  ["Add a product and its sizes", "Products → Add Product. Under Sizes, type the weight or group (600g), the size (8.5 × 17 in) and its price, then Add size for the next one.", "/admin/products?add=1"],
  ["Show or hide a price", "Products → the pencil → Price. The switch decides if customers see the price or “Get a Custom Quote”.", "/admin/products"],
  ["Set quantity multiples", "Products → the pencil → Sold in multiples of. With 500, customers can only order 500, 1,000, 1,500…", "/admin/products"],
  ["Change the categories", "Products → Categories. Add, rename, move or delete them, and change their pictures.", "/admin/products?cats=1"],
  ["Change stock", "Products → the pencil sets finished stock. Inventory holds film, ink and other materials.", "/admin/inventory"],
  ["Add a staff login", "Settings → Users & Roles.", "/admin/settings?tab=users"],
];
export default function HelpSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Help & Support">
      <ul className="divide-y divide-line px-5 pb-5">{GUIDE.map(([t, d, h]) => <li key={t}><Link href={h} onClick={onClose} className="block py-3.5 hover:text-[#1d4fc4]"><b className="block text-[16px]">{t}</b><span className="text-[14.5px] text-ink-2">{d}</span></Link></li>)}</ul>
    </Sheet>
  );
}
