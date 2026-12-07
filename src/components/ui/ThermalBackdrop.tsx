"use client";

import { useEffect, useRef } from "react";

/** Motion lives on painted background layers. Copy and controls have their own plane. */
export default function ThermalBackdrop({ scene = "section" }: { scene?: "hero" | "world" | "section" | "about" | "closing" }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let visible = false;
    const sync = () => { node.dataset.running = String(visible && !document.hidden); };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(node);
    document.addEventListener("visibilitychange", sync);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", sync); };
  }, []);
  return <div ref={ref} data-thermal-backdrop={scene} aria-hidden="true" />;
}
