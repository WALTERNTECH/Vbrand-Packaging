"use client";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export type AdminMe = { role: string; must_change_password: boolean; email: string; full_name: string | null; /** The owner, and anyone the owner ticked. */ see_points: boolean; /** The owner and managers. */ can_products: boolean };
export const ROLE: Record<string, string> = { owner: "CEO / Owner", admin: "Manager", staff: "Staff" };

export function PasswordInput({ value, onChange, placeholder, auto = "current-password", id }: { value: string; onChange: (v: string) => void; placeholder?: string; auto?: string; id?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input id={id} className="input pr-12" type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoComplete={auto} required />
      <button type="button" className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-ink-3 hover:bg-mist" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
    </div>
  );
}

export function passwordProblem(p: string) {
  if (p.length < 10) return "Use at least 10 characters";
  if (!/[A-Za-z]/.test(p) || !/\d/.test(p)) return "Mix letters and numbers";
  return null;
}
