"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ascolta, type Avviso } from "@/lib/cliente";

interface AvvisoVisibile extends Avviso {
  id: number;
}

/** Bigliettini che compaiono in basso (messaggi, easter egg, rifiuti delle caselle). */
export default function Avvisi() {
  const [lista, setLista] = useState<AvvisoVisibile[]>([]);
  const prossimo = useRef(1);

  useEffect(() => {
    const timer = new Set<ReturnType<typeof setTimeout>>();

    const via = ascolta("avviso", (e) => {
      const dettaglio = (e as CustomEvent<Avviso>).detail;
      const id = prossimo.current++;
      setLista((l) => [...l.slice(-2), { ...dettaglio, id }]);
      const t = setTimeout(() => {
        timer.delete(t);
        setLista((l) => l.filter((a) => a.id !== id));
      }, 4400);
      timer.add(t);
    });

    return () => {
      via();
      timer.forEach(clearTimeout);
    };
  }, []);

  return (
    <div className="avvisi" role="status" aria-live="polite">
      <AnimatePresence initial={false}>
        {lista.map((a) => (
          <motion.div
            key={a.id}
            layout
            className="avviso"
            initial={{ opacity: 0, y: 34, scale: 0.88, rotate: -3 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, y: 14, scale: 0.94, transition: { duration: 0.2 } }}
            transition={{ type: "spring", stiffness: 380, damping: 24 }}
          >
            <span aria-hidden="true">{a.icona}</span>
            <span>{a.testo}</span>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
