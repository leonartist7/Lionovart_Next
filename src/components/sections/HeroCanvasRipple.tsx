"use client";

import { useEffect, useRef, useState } from "react";
import { useDecorativeMotion } from "@/hooks/useDecorativeMotion";
import type { RippleInstance } from "@/components/canvasui/Ripple";
import styles from "./HeroTop.module.css";

export default function HeroCanvasRipple() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [interactive, setInteractive] = useState(false);
  const [failed, setFailed] = useState(false);
  const [visible, setVisible] = useState(false);
  const { running } = useDecorativeMotion(visible && interactive);

  useEffect(() => {
    setEnabled(new URLSearchParams(location.search).get("canvasui") === "ripple");
  }, []);

  useEffect(() => {
    const output = canvas.current;
    if (!enabled || !output) return;
    const opening = output.closest("[data-opening-hero]");
    const visibility = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    visibility.observe(output);
    const sync = () => setInteractive(!opening?.hasAttribute("inert"));
    const observer = new MutationObserver(sync);
    if (opening) observer.observe(opening, { attributeFilter: ["inert"] });
    sync();
    return () => { observer.disconnect(); visibility.disconnect(); };
  }, [enabled]);

  useEffect(() => {
    const output = canvas.current;
    const hero = output?.parentElement;
    if (!enabled || !running || failed || !output || !hero) return;
    let disposed = false;
    let ripple: RippleInstance | null = null;

    const clear = () => {
      ripple?.destroy();
      ripple = null;
      delete hero.dataset.canvasuiRipple;
    };
    const onContextLost = () => { clear(); setFailed(true); };
    const splash = (event: MouseEvent) => {
      if (!ripple || !(event.target instanceof Element) ||
        event.target.closest("a, button, input, select, summary, details, h1, .lion-description")) return;
      const bounds = output.getBoundingClientRect();
      if (event.clientY < bounds.top || event.clientY > bounds.bottom) return;
      ripple.splash(event.clientX - bounds.left, event.clientY - bounds.top);
    };

    output.addEventListener("webglcontextlost", onContextLost);
    hero.addEventListener("click", splash);
    void import("@/components/canvasui/Ripple").then(({ createRipple }) => {
      if (disposed) return;
      // The DOM stays in its existing layout. Use CanvasUI's transparent overlay.
      ripple = createRipple({ source: document.createElement("canvas"), content: hero, output }, {
        trigger: "none", interval: 0, amplitude: 1.25, shine: 1.4,
        speed: 1.22, decay: 1.75, wavelength: 58, rings: 2,
      });
      if (ripple) hero.dataset.canvasuiRipple = "active";
      else setFailed(true);
    }).catch(() => { if (!disposed) setFailed(true); });

    return () => {
      disposed = true;
      hero.removeEventListener("click", splash);
      output.removeEventListener("webglcontextlost", onContextLost);
      clear();
    };
  }, [enabled, running, failed]);

  return enabled ? <canvas ref={canvas} aria-hidden="true" className={styles.canvasRipple} data-canvasui-output /> : null;
}
