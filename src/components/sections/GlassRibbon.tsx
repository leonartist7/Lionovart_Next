"use client";

import { useEffect, useId, useRef, useState } from "react";
import { motion, useMotionValue, useTransform, type MotionValue } from "framer-motion";
import styles from "./PawRevealStack.module.css";

// All three crops use the same coordinates, including when a card moves or opens.
const PANEL = 300;
const LENGTH = PANEL * 3;
const HEIGHT = 48;
const TAU = Math.PI * 2;

function edge(x: number, side: number) {
  const phase = TAU * x / LENGTH;
  const middle = 24 + 6 * Math.sin(2 * phase) + 2 * Math.sin(3 * phase);
  const radius = 4.2 + 1.8 * Math.cos(2 * phase + .6);
  return middle + side * radius;
}

function outline(start: number, side: number, reverse = false) {
  return Array.from({ length: 41 }, (_, i) => {
    const x = start + (reverse ? 40 - i : i) * PANEL / 40;
    return `${x.toFixed(2)},${edge(x, side).toFixed(2)}`;
  }).join(" L");
}

export default function GlassRibbon({ index, artwork, progress }: {
  index: number; artwork: string; progress?: MotionValue<number>;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const host = useRef<SVGSVGElement>(null);
  const [material, setMaterial] = useState<string>();
  const rest = useMotionValue(0);
  const lightX = useTransform(progress ?? rest, [.45, .98], [-150, LENGTH + 10]);
  const start = index * PANEL;
  const top = outline(start, -1);
  const shape = `M${top} L${outline(start, 1, true)} Z`;

  useEffect(() => {
    const node = host.current;
    if (!node || !navigator.gpu || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let mounted = true;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      void import("./glass-ribbon/material").then(module => mounted ? module.ribbonMaterial() : undefined)
        .then(image => { if (mounted && image) setMaterial(image); }).catch(() => {});
    });
    observer.observe(node);
    return () => { mounted = false; observer.disconnect(); };
  }, []);

  return <svg ref={host} className={styles.glassRibbon} viewBox={`${start} 0 ${PANEL} ${HEIGHT}`} preserveAspectRatio="none" focusable="false" aria-hidden="true" data-glass-finish={material ? "vgpu" : "static"}>
    <defs>
      <clipPath id={id + "-cut"}><path d={shape} /></clipPath>
      <linearGradient id={id + "-face"} x2="0" y2="1" gradientUnits="objectBoundingBox">
        <stop stopColor="#f3deb6" stopOpacity=".84" /><stop offset=".21" stopColor="#ab8d62" stopOpacity=".34" />
        <stop offset=".60" stopColor="#2b2327" stopOpacity=".33" /><stop offset="1" stopColor="#ceb58e" stopOpacity=".9" />
      </linearGradient>
      <linearGradient id={id + "-glint"}>
        <stop stopColor="#fff5df" stopOpacity="0" /><stop offset=".49" stopColor="#fff5df" stopOpacity=".12" />
        <stop offset=".67" stopColor="#fff5df" stopOpacity=".78" /><stop offset="1" stopColor="#fff5df" stopOpacity="0" />
      </linearGradient>
    </defs>
    <g clipPath={`url(#${id}-cut)`}>
      <image href={artwork} x={start - 4} y={-30} width={PANEL + 8} height={118} preserveAspectRatio="xMidYMid slice" />
      {material
        ? <image href={material} width={LENGTH} height={HEIGHT} preserveAspectRatio="none" />
        : <path d={shape} fill={`url(#${id}-face)`} />}
      {progress && <motion.rect x={lightX} y={0} width={125} height={HEIGHT} fill={`url(#${id}-glint)`} />}
    </g>
    <path d={`M${top}`} fill="none" stroke="#fff1d2" strokeWidth=".8" opacity=".8" />
  </svg>;
}
