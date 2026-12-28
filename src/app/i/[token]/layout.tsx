import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Your document | VBrand Packaging", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function Layout({ children }: { children: ReactNode }) { return children; }
