"use client";

import { useEffect, useRef, type RefObject } from "react";
import styles from "../Footer.module.css";
import { createRenderer } from "./renderer";

export default function FooterFlare({ wordmark }: { wordmark: RefObject<HTMLParagraphElement | null> }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const text = wordmark.current;
    if (!canvas || !text || !navigator.gpu) return;

    canvas.dataset.flareState = "loading";
    const renderer = createRenderer({
      canvas,
      wordmark: text,
      onFirstFrame: () => { canvas.dataset.flareState = "ready"; },
      onFailure: () => { canvas.dataset.flareState = "unavailable"; },
    });
    void renderer.ready;
    return () => renderer.dispose();
  }, [wordmark]);

  return <canvas ref={ref} className={styles.flare} aria-hidden="true" data-flare-state="unavailable" />;
}
