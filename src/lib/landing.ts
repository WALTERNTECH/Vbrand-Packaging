// Home page content, word for word from the client's mockup.
// Videos: drop each AI video into public/media/v/ and set `video` on its category.
// The card then plays the video in place of the still image.

export type LandingItem = { name: string; img: string; video?: string; href: string };

export const LANDING_PRODUCTS: LandingItem[] = [
  { name: "Polythene Bags", img: "/media/mock/polythene-bags.webp", href: "/shop" },
  { name: "Bread Bags", img: "/media/mock/bread-bags.webp", href: "/shop" },
  { name: "Labels & Stickers", img: "/media/mock/labels-stickers.webp", href: "/shop" },
  { name: "Coffee Bags", img: "/media/mock/coffee-bags.webp", href: "/shop" },
  { name: "Die-Cut Boxes", img: "/media/mock/die-cut-boxes.webp", href: "/shop" },
  { name: "Packaging Pouches", img: "/media/mock/packaging-pouches.webp", href: "/shop" },
];

export const CONTACT = {
  phone: "0714 596 596",
  tel: "+254714596596",
  wa: "254714596596",
  email: "sales@vbrandpackaging.co.ke",
  city: "Nairobi, Kenya",
  tagline: "Crafting Packaging that Elevates your Brands.",
};
