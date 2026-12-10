"use client";

import { useEffect, useRef, useState } from "react";
import { useDecorativeMotion } from "@/hooks/useDecorativeMotion";
import styles from "./GlassSculpture.module.css";

export default function GlassSculpture({ active }: { active: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);
  const { running } = useDecorativeMotion(active && visible);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !navigator.gpu) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !running) return;
    let cancelled = false;
    let renderer: ReturnType<typeof import("./renderer").createRenderer> | undefined;
    const hide = () => { canvas.dataset.ready = "false"; };
    async function start(node: HTMLCanvasElement) {
      const { createRenderer } = await import("./renderer");
      if (cancelled) return;
      renderer = createRenderer(node, {
        shape: "knot", glass: "clear", light: "golden", dispersion: true,
        spin: true, renderScale: matchMedia("(pointer: coarse)").matches ? 0.5 : 0.75,
      }, () => { if (!cancelled) node.dataset.ready = "true"; }, hide);
      await renderer.ready;
    }
    void start(canvas).catch(() => { if (!cancelled) hide(); });
    return () => {
      cancelled = true;
      hide();
      renderer?.dispose();
    };
  }, [running]);

  return (
    <div className={styles.object} aria-hidden="true">
      <canvas ref={ref} className={styles.canvas} />
    </div>
  );
}
