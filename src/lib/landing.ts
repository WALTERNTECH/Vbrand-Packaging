// Home page content. Wording follows the client's mockup.
// AI videos: drop each MP4 into public/media/v/ and set `video` on its product or process step.
// A product card with a video plays it in place of the still image.

export type LandingItem = { name: string; img: string; video?: string; href: string };

export const LANDING_PRODUCTS: LandingItem[] = [
  { name: "Garbage Bags", img: "/media/products/garbage-bags.webp", href: "/shop?p=garbage-bags" },
  { name: "Bread Bags", img: "/media/products/bakery-bags.webp", href: "/shop?p=printed-bread-bags" },
  { name: "Labels & Stickers", img: "/media/products/labels.webp", href: "/shop?p=custom-labels" },
  { name: "Laminates", img: "/media/products/laminates.webp", href: "/shop?p=laminates" },
  { name: "Vacuum & Freezer Bags", img: "/media/products/freezer-bags.webp", href: "/shop?p=vacuum-bags" },
  { name: "Die-Cut Boxes", img: "/media/products/die-cut.webp", href: "/shop?p=die-cut-boxes" },
  { name: "Packaging Pouches", img: "/media/mock/packaging-pouches.webp", href: "/shop?p=foil-ziplock-pouches" },
  { name: "Polysacks", img: "/media/products/polysacks-main.webp", href: "/shop?p=polysacks" },
];

// "From design to delivery" video wall. Replace each `video` with the AI video for that step.
export const PROCESS: { title: string; video: string; poster: string }[] = [
  { title: "Plate making & printing", video: "/media/v/printing.mp4", poster: "/media/v/printing.jpg" },
  { title: "Roll film", video: "/media/v/rolls.mp4", poster: "/media/v/rolls.jpg" },
  { title: "Bag making", video: "/media/v/bagmaking.mp4", poster: "/media/v/bagmaking.jpg" },
  { title: "Counting & packing", video: "/media/v/packing.mp4", poster: "/media/v/packing.jpg" },
  { title: "Inside VBrand", video: "/media/v/brand-film.mp4", poster: "/media/v/brand-film.jpg" },
];

export const CONTACT = {
  phone: "0714 596 596",
  tel: "+254714596596",
  wa: "254714596596",
  email: "sales@vbrand.co.ke",
  city: "Nairobi, Kenya",
  tagline: "Crafting Packaging that Elevates your Brands.",
};

export const MENU: { label: string; href?: string; items?: { label: string; href: string; img?: string }[] }[] = [
  { label: "Home", href: "/" },
  { label: "About Us", items: [{ label: "Our Printing Capabilities", href: "/#capabilities" }, { label: "Industries We Serve", href: "/#industries" }, { label: "Reviews", href: "/#reviews" }, { label: "Contact Us", href: "/#contact" }] },
  { label: "Our Products", items: [{ label: "All Products", href: "/shop" }, ...LANDING_PRODUCTS.map((p) => ({ label: p.name, href: p.href, img: p.img }))] },
  { label: "Our Services", items: [{ label: "Order & pay online", href: "/shop" }, { label: "Request a Quotation", href: "/#contact" }, { label: "Track My Order", href: "/orders" }, { label: "Our Process", href: "/#process" }] },
  { label: "Industries", items: ["Bakeries", "Food & Beverages", "Retail", "Manufacturing", "Agriculture"].map((n) => ({ label: n, href: "/#industries" })) },
  { label: "Our Gallery", href: "/#process" },
  { label: "Contact Us", href: "/#contact" },
];
