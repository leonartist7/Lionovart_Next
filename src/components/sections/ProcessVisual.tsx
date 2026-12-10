"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useId, useRef, useState, type RefObject } from "react";
import { useDecorativeMotion } from "@/hooks/useDecorativeMotion";
import s from "./ProcessVisual.module.css";
import GlassSculpture from "./glass-sculpture/GlassSculpture";

const Wireframe = dynamic(() => import("../canvasui/WireframeObject/WireframeObject"), { ssr: false });
const GEOMETRY = "/images/process/monogram-geometry.svg";
const GALLERY = "/images/services-gallery/";
const ARTWORK = [
  null,
  { primary: "brand.webp" },
  { primary: "web.webp", secondary: "content.webp" },
  { primary: "growth.webp", secondary: "systems.webp" },
];

function BlueprintRenderer({ readDraw, readGlass, readGold }: {
  readDraw: () => number; readGlass: () => number; readGold: () => number;
}) {
  const [ready, setReady] = useState(false);
  return (
    <div className={s.renderer} data-ready={ready}>
      <Wireframe src={GEOMETRY} lineColor="#fff0db" nodeColor="#efb65d"
        lineWidth={1.6} hiddenLines={.26} topology={.19} nodes nodeSize={1.8}
        glow={.27} scan={.18} scanSpeed={.48}
        depth={.22} bevel={.10} scale={2.95} fov={48} cameraDistance={4.5}
        floatIntensity={.36} rotationIntensity={.55} floatSpeed={1.55}
        orbit={false} zoom={false} autoRotate={false} yOffset={-.28}
        drawProgress={readDraw} glassProgress={readGlass} goldProgress={readGold}
        onLoad={() => setReady(true)} onError={() => setReady(false)}
        style={{ width: "100%", height: "100%" }} />
    </div>
  );
}

export function ProcessEmblem({ finish }: { finish: RefObject<{ draw: number; glass: number; gold: number }> }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const readDraw = useCallback(() => finish.current.draw, [finish]);
  const readGlass = useCallback(() => finish.current.glass, [finish]);
  const readGold = useCallback(() => finish.current.gold, [finish]);
  const gradient = useId();

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") { setVisible(true); return; }
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "80px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const { running } = useDecorativeMotion(visible);
  return (
    <div ref={ref} className={s.blueprint} data-process-blueprint aria-hidden="true">
      <div className={s.outline}>
        <svg className={s.fallback} viewBox="0 0 512 512" aria-hidden="true" focusable="false">
          <defs>
            <linearGradient id={gradient} x1="0%" y1="100%" x2="95%" y2="0%">
              <stop className={s.finishShade} offset="0%" />
              <stop className={s.finishMidtone} offset="50%" />
              <stop className={s.finishHighlight} offset="89%" />
            </linearGradient>
          </defs>
          <g fill={`url(#${gradient})`} strokeWidth="5" strokeLinejoin="miter">
            <path pathLength="1" d="M84 92H192V357H270L321 432H84Z" />
            <path pathLength="1" d="M192 92L330 299V151H428V432H320L192 241Z" />
            <path pathLength="1" d="M328 79L360 98L378 79L397 98L428 79V138H328Z" />
          </g>
        </svg>
        {running && <BlueprintRenderer readDraw={readDraw} readGlass={readGlass} readGold={readGold} />}
      </div>
    </div>
  );
}

export default function ProcessVisual({ index }: { index: number }) {
  const art = ARTWORK[index];
  if (!art) return null;
  return (
    <div className={s.visual} data-process-visual={index} aria-hidden="true">
      <div className={s.imageStage} data-stage={index} data-paired={!!art.secondary}>
        <img className={s.primary} src={GALLERY + art.primary} width={1672} height={941}
          data-process-image="primary" alt="" loading="lazy" decoding="async" draggable={false} />
        {index === 1 && <GlassSculpture />}
        {art.secondary && (
          <img className={s.secondary} src={GALLERY + art.secondary} width={1672} height={941}
            data-process-image="secondary" alt="" loading="lazy" decoding="async" draggable={false} />
        )}
      </div>
    </div>
  );
}
