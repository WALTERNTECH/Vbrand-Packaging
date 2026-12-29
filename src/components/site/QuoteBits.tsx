"use client";
import type { ReactNode } from "react";

const paths: Record<string, ReactNode> = {
  sack: <path d="M9 2.500h6l1.500 2-1.800 2.300c3.200 1.800 5.300 5.300 5.300 9.200 0 3.600-2 5.500-8 5.500s-8-1.900-8-5.500c0-3.900 2.100-7.400 5.300-9.200L7.500 4.500z" />,
  polysack: <><path d="M6 2h12v2.600l1.500 2.400v13.500q0 1.500-1.500 1.500H6q-1.500 0-1.500-1.500V7L6 4.600z" /><path d="M7 8.300h10M8.500 12h7M8.500 15h7" stroke="#fff" strokeWidth={1.500} fill="none" /></>,
  garbage: <><path d="M10 3.200 8 1.500l4 1 4-1-2 1.700v2.600c4.200 1.600 7 6 7 11 0 3.300-1.600 5.200-9 5.200s-9-1.900-9-5.200c0-5 2.800-9.400 7-11z" /><path d="M8 12c-.8 1.300-1.300 2.900-1.300 4.700" stroke="#fff" strokeWidth={1.300} fill="none" strokeLinecap="round" /></>,
  pouch: <><path d="M4.500 1.800h15v3h-15z" /><path d="M4.500 6h15l1 14.200q.1 2-1.900 2H5.400q-2 0-1.900-2z" /><ellipse cx="12" cy="13.200" rx="4.300" ry="3.400" fill="#fff" /></>,
  roll: <><circle cx="9.500" cy="9.500" r="7.800" /><circle cx="9.500" cy="9.500" r="2.700" fill="#fff" /><path d="M9.500 15.300H22v7H11.500q-5.500 0-8.500-6z" /><path d="M13.300 17h2.800v3.500h-2.800zM17.700 17h2.800v3.500h-2.800z" fill="#fff" /></>,
  bottle: <><path d="M9.500 1.500h5V5l2.500 3v12.500q0 2-2 2H9q-2 0-2-2V8l2.500-3z" /><path d="M7 11h10v5.500H7z" fill="#fff" /><path d="M8.500 13.700h7" stroke="currentColor" strokeWidth={1.400} /></>,
  film: <><path d="M5.500 5h13v14h-13z" /><ellipse cx="5.500" cy="12" rx="3.500" ry="7" /><ellipse cx="18.500" cy="12" rx="3.500" ry="7" /><ellipse cx="5.500" cy="12" rx="1.400" ry="3" fill="#fff" /></>,
  box: <><path d="M12 2.500 21.500 7 12 11.500 2.500 7z" /><path d="M2.500 8.500 11.300 12.700v9L2.500 17.300zM21.500 8.500l-8.800 4.200v9l8.800-4.400z" /></>,
  tag: <path fillRule="evenodd" d="M12.500 2H21q1 0 1 1v8.500L11.800 21.700q-1 1-2 0L2.300 14.200q-1-1 0-2zM17.500 4.800a1.800 1.800 0 1 0 0 3.600 1.800 1.800 0 0 0 0-3.600z" />,
  cube: <><path d="M12 1.800 21 6.700v10.600L12 22.200 3 17.300V6.700z" /><path d="M3.500 7 12 11.700 20.500 7M12 11.700V22" stroke="#fff" strokeWidth={1.400} fill="none" /></>,
  dots: <><circle cx="5" cy="12" r="2.200" /><circle cx="12" cy="12" r="2.200" /><circle cx="19" cy="12" r="2.200" /></>,
  snow: <path d="M12 2v20M3.300 7l17.400 10M20.700 7 3.300 17M9.500 3.500 12 6l2.500-2.500M9.500 20.500 12 18l2.500 2.500M3.800 10.300l3.400-.9-.9-3.400M20.200 13.700l-3.400.9.900 3.400M20.200 10.300l-3.400-.9.900-3.400M3.800 13.700l3.400.9-.9 3.400" stroke="currentColor" strokeWidth={1.700} strokeLinecap="round" fill="none" />,
};
/** The packaging pictures from the client's form design. */
export const PackIcon = ({ name, className }: { name: string; className?: string }) => <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>{paths[name]}</svg>;

/** The navy heading tab of each part of the form. */
export const Pill = ({ icon, children, orange }: { icon?: ReactNode; children: ReactNode; orange?: boolean }) => <h2 className={`inline-flex items-center gap-2.5 rounded-[10px] px-4 py-2 text-[17px] font-bold text-white sm:text-[18px] ${orange ? "bg-gradient-to-r from-[#ff7a00] to-[#ff9500]" : "bg-gradient-to-r from-[#012056] to-[#0b3a9e]"}`}>{icon}{children}</h2>;
export const PANEL = "rounded-[16px] bg-white ring-1 ring-[#dbe3f6] shadow-[0_14px_34px_-24px_rgba(1,32,86,.5)]";
