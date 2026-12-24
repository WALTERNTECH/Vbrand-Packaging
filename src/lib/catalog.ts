import type { Product, Settings } from "./types";

// Used only until the live catalogue loads from the database (or if the network is down).
export const DEFAULT_SETTINGS: Settings = {
  business_name: "V Brand Packaging",
  tagline: "Growing together. Printing the future.",
  phone: null,
  whatsapp: null,
  support_email: "vbrand.africa@gmail.com",
  tiktok: "vbrandpackaging1",
  address: "Nairobi, Kenya",
  notify_emails: [],
  currency: "KES",
  print_payment_mode: "deposit",
  deposit_percent: 50,
  design_download_price: 500,
  design_service_fee: 2500,
  mpesa_stk_enabled: false,
  mpesa_type: "paybill",
  mpesa_shortcode: null,
  mpesa_till_number: null,
  mpesa_account_ref: "VBRAND",
  manual_payment_enabled: true,
  manual_payment_instructions: "Pay via M-Pesa, then enter the M-Pesa confirmation code below. We verify within minutes.",
  site_url: null,
};

const p = (x: Partial<Product> & Pick<Product, "slug" | "name" | "category" | "mockup" | "unit_price" | "min_qty">): Product => ({
  id: `local-${x.slug}`,
  tagline: null,
  description: null,
  image_url: null,
  gallery: [],
  unit_label: "pc",
  qty_step: 1000,
  sizes: [],
  materials: [],
  lead_time: "7–10 working days",
  canvas_w: 900,
  canvas_h: 1300,
  active: true,
  featured: false,
  sort_order: 0,
  ...x,
});

export const FALLBACK_PRODUCTS: Product[] = [
  p({ slug: "printed-bread-bags", name: "Printed Bread Bags", category: "Bread & Bakery", mockup: "bag", unit_price: 3.5, min_qty: 10000, canvas_h: 1700, featured: true, sort_order: 1, tagline: "Flexo-printed bags that sell your loaf from the shelf", image_url: "/media/img/breadbag-flat.webp", gallery: ["/media/img/breadbag-flat.webp", "/media/img/breadbag-loaf.webp", "/media/img/breadbag-umoja.webp", "/media/img/retail-shelf.webp"], sizes: [{ label: '200g · 8" × 12"' }, { label: '400g · 8" × 15"', unit_price: 3.5 }, { label: '400g · 8.5" × 15"', unit_price: 3.5 }, { label: '400g · 8" × 17"', unit_price: 3.5 }, { label: '400g · 8.5" × 17"', unit_price: 3.5 }, { label: '600g · 8.5" × 17"', unit_price: 4.2 }, { label: '600g · 9" × 19"', unit_price: 4.2 }, { label: '800g · 10" × 17"', unit_price: 5 }, { label: '800g · 10" × 20"', unit_price: 5 }, { label: "Custom size" }], materials: [{ label: "LDPE clear · 30 micron", add: 0 }, { label: "LDPE clear · 40 micron", add: 0.6 }, { label: "PP crystal clear", add: 0.9 }], lead_time: "10–14 working days" }),
  p({ slug: "kraft-stand-up-pouches", name: "Kraft Stand-Up Pouches", category: "Pouches & Ziplock", mockup: "pouch", unit_price: 18, min_qty: 500, qty_step: 100, featured: true, sort_order: 2, tagline: "Resealable kraft pouches with optional window", image_url: "/media/img/pouch-kraft.webp", gallery: ["/media/img/pouch-kraft.webp", "/media/img/pouch-white-window.webp", "/media/img/ziplock-range.webp"], sizes: [{ label: "100g · 12 × 20 cm", unit_price: 14 }, { label: "250g · 16 × 24 cm", unit_price: 18 }, { label: "500g · 20 × 30 cm", unit_price: 24 }, { label: "1kg · 23 × 35 cm", unit_price: 32 }], materials: [{ label: "Brown kraft", add: 0 }, { label: "White kraft", add: 2 }, { label: "Kraft + clear window", add: 3 }] }),
  p({ slug: "foil-ziplock-pouches", name: "Foil Ziplock Pouches", category: "Pouches & Ziplock", mockup: "pouch", unit_price: 22, min_qty: 500, qty_step: 100, featured: true, sort_order: 3, tagline: "Premium barrier pouches in gold, silver and matte black", image_url: "/media/img/pouch-black-matte.webp", gallery: ["/media/img/pouch-black-matte.webp", "/media/img/pouch-gold.webp", "/media/img/pouch-silver.webp"], sizes: [{ label: "100g · 12 × 20 cm", unit_price: 18 }, { label: "250g · 16 × 24 cm", unit_price: 22 }], materials: [{ label: "Silver foil", add: 0 }, { label: "Gold foil", add: 3 }, { label: "Matte black", add: 4 }] }),
  p({ slug: "printed-food-bags", name: "Printed Food Bags", category: "Food & Snacks", mockup: "bag", unit_price: 4, min_qty: 5000, sort_order: 4, tagline: "Branded clear bags for crisps, potatoes, sugar and snacks", image_url: "/media/img/clearbag-printed.webp", sizes: [{ label: '8" × 12"', unit_price: 3.5 }], materials: [{ label: "LDPE clear", add: 0 }] }),
  p({ slug: "custom-labels", name: "Custom Labels & Stickers", category: "Labels", mockup: "label", unit_price: 3, min_qty: 1000, qty_step: 500, canvas_h: 1200, sort_order: 5, tagline: "Die-cut labels for jars, tubs, bottles and bags", image_url: "/media/img/label-bakery.webp", sizes: [{ label: "7 × 10 cm", unit_price: 3 }], materials: [{ label: "Gloss paper", add: 0 }] }),
  p({ slug: "printed-roll-film", name: "Printed Roll Film", category: "Industrial", mockup: "roll", unit_price: 650, unit_label: "kg", min_qty: 50, qty_step: 10, canvas_w: 1400, canvas_h: 700, sort_order: 6, tagline: "Roll stock for automatic form-fill-seal machines", image_url: "/media/img/printed-rolls.webp", sizes: [{ label: "Width 30 cm", unit_price: 650 }], materials: [{ label: "LDPE", add: 0 }] }),
];
