"use client";
import { AnimatePresence, motion } from "framer-motion";
import { useApp } from "@/lib/store";
import { Logo } from "./ui";

export default function Splash() {
  const booted = useApp((s) => s.booted);
  return (
    <AnimatePresence>
      {!booted && (
        <motion.div
          key="splash"
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.55, ease: [0.4, 0, 0.2, 1] } }}
        >
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <Logo />
          </motion.div>
          <div className="mt-7 h-[6px] w-44 overflow-hidden rounded-full bg-mist">
            <motion.div
              className="h-full rounded-full"
              style={{ background: "linear-gradient(90deg,#00a6e2,#e5007e,#ffe500,#1440c8,#f5b700)" }}
              initial={{ width: "8%" }}
              animate={{ width: "92%" }}
              transition={{ duration: 1.6, ease: [0.3, 0.7, 0.2, 1] }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
