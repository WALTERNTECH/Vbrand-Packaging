import { Dancing_Script, Fira_Sans, Fira_Sans_Condensed } from "next/font/google";

// Fonts matched to the client's home page mockup.
export const fira = Fira_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], display: "swap", variable: "--font-fira" });
export const firaCond = Fira_Sans_Condensed({ subsets: ["latin"], weight: ["600", "700"], display: "swap", variable: "--font-fira-cond" });
export const script = Dancing_Script({ subsets: ["latin"], weight: ["700"], display: "swap", variable: "--font-script" });
