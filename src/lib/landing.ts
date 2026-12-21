// Home page content. To use the AI-generated videos later, drop each MP4 into public/media/v/
// and change the `video` path of that category. `img` is the still shown before the video plays.

export type LandingItem = { name: string; img?: string; video?: string; href: string };

export const LANDING_PRODUCTS: LandingItem[] = [
  { name: "Polythene Bags", img: "/media/img/ziplock-range.webp", video: "/media/v/packing.mp4", href: "/shop" },
  { name: "Bread Bags", img: "/media/img/breadbag-loaf.webp", video: "/media/v/bagmaking.mp4", href: "/shop" },
  { name: "Labels & Stickers", img: "/media/img/labels-collage.webp", video: "/media/v/rolls.mp4", href: "/shop" },
  { name: "Coffee Bags", img: "/media/img/pouch-kraft.webp", video: "/media/v/printing.mp4", href: "/shop" },
  { name: "Die-Cut Boxes", video: "/media/v/brand-film.mp4", href: "/studio?start=service" },
  { name: "Packaging Pouches", img: "/media/img/pouch-silver.webp", video: "/media/v/brand-film.mp4", href: "/shop" },
];

export const LANDING_PROCESS = [
  { name: "Plates & printing", video: "/media/v/printing.mp4", poster: "/media/v/printing.jpg" },
  { name: "Roll film", video: "/media/v/rolls.mp4", poster: "/media/v/rolls.jpg" },
  { name: "Bag making", video: "/media/v/bagmaking.mp4", poster: "/media/v/bagmaking.jpg" },
  { name: "Counting & packing", video: "/media/v/packing.mp4", poster: "/media/v/packing.jpg" },
];

export const CONTACT = { phone: "0714 596 596", tel: "+254714596596", wa: "254714596596", city: "Nairobi, Kenya" };
