"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValueEvent, useTransform } from "framer-motion";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScenePortal, usePinnedScene } from '../service-world/PinnedScene';
import journeyStyles from './LionJourney.module.css';
import hexagon from "../HexagonTransition.module.css";
import { SPLIT_START, SPLIT_END } from "./motion";
import { HERO_FADE_START } from "./opening-layout";
import HeroTop from "../HeroTop";
import WhatWeDo from "../WhatWeDo";
import { useHydratedReducedMotion } from "@/hooks/useHydratedReducedMotion";
import { useLionJourney } from "./LionJourney";

export default function HeroOpening() {
  const { opening: openingRef, openingProgress } = useLionJourney()!;
  const scene = usePinnedScene();
  const reduced = useHydratedReducedMotion();
  const readingFlow = scene?.staticLayout ?? reduced;
  const handoffEnd = 0.25 / 1.6;
  const [filmOwnsInput, setFilmOwnsInput] = useState(() => openingProgress.get() > handoffEnd);
  const heroOpacity = useTransform(openingProgress, [0, HERO_FADE_START, 0.26 / 1.6], [1, 1, 0]);
  const revealScale = useTransform(openingProgress,
    [HERO_FADE_START, handoffEnd, SPLIT_START, SPLIT_END], [.19, 1.12, .23, 1.08]);
  const revealOpacity = useTransform(openingProgress,
    [HERO_FADE_START, .085, handoffEnd, SPLIT_START, .63, SPLIT_END], [0, .45, 0, 0, .52, 0]);
  useMotionValueEvent(openingProgress, "change", p => {
    // A small scroll can start the visual fade while the controls are still visible.
    setFilmOwnsInput(p > handoffEnd);
  });
  useMotionValueEvent(heroOpacity, "change", opacity => {
    // Notify after the authored fade reaches an endpoint as well as on scroll.
    // Otherwise the last scroll sample can precede Motion's final DOM write.
    if (opacity === 0 || opacity === 1) window.dispatchEvent(new Event("lionovart:hero-visibility"));
  });

  useEffect(() => {
    const opening = openingRef.current;
    const stage = (scene?.target ?? opening)?.querySelector<HTMLElement>(".hero-opening-stage");
    const hero = stage?.querySelector<HTMLElement>(".lion-hero");
    const roar = hero?.querySelector<HTMLElement>(".lion-roar-text");
    const nav = document.querySelector<HTMLElement>("[data-nav-state]");
    if (!stage || !hero || readingFlow) return;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const clearance = Math.max(64, (nav?.getBoundingClientRect().bottom ?? 100) - Math.max(0, stage.getBoundingClientRect().top));
        stage.style.setProperty("--hero-nav-clearance", `${clearance}px`);
        // Let an unusually tall hero scroll into view before the shared film
        // and card stage pins. This keeps the CTA reachable at 200% zoom.
        const overflow = Math.max(0, hero.scrollHeight - innerHeight);
        const previous = Number.parseFloat(opening!.style.getPropertyValue("--hero-overflow")) || 0;
        if (Math.abs(previous - overflow) > 1) {
          opening!.style.setProperty("--hero-overflow", `${overflow}px`);
          window.dispatchEvent(new Event("resize"));
          ScrollTrigger.refresh();
        }
      });
    };
    const observer = new ResizeObserver(measure);
    observer.observe(hero);
    if (roar) observer.observe(roar);
    if (nav) observer.observe(nav);
    window.addEventListener("resize", measure);
    void document.fonts.ready.then(measure);
    measure();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener("resize", measure); };
  }, [openingRef, scene?.target, readingFlow]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      window.dispatchEvent(new Event("resize"));
      ScrollTrigger.refresh();
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div ref={openingRef} className="hero-opening hero-opening-pinned" data-opening-mode={readingFlow ? "static" : "pinned"} data-opening-imagine="inline" data-nav-surface="dark">
      <span id="what-we-build" className="opening-work-anchor" aria-hidden="true" />
      <span id="imagine" className="opening-imagine-anchor" aria-hidden="true" />
      <span id="problems" className="opening-imagine-anchor" aria-hidden="true" />
      <ScenePortal><div className={journeyStyles.journey} data-scene-opening data-opening-imagine="inline">
      <div className="hero-opening-stage" data-opening-imagine="inline">
        <motion.div data-nova-section="hero" data-opening-hero className="opening-hero-layer"
          style={{ opacity: readingFlow ? 1 : heroOpacity }} inert={!readingFlow && filmOwnsInput}>
          <HeroTop />
        </motion.div>
        <motion.div className="opening-work-layer" data-opening-cards-layer style={{ opacity: 1 }} inert={!readingFlow && !filmOwnsInput}>
          <WhatWeDo pinned />
        </motion.div>
        {!readingFlow && <div className={hexagon.stage} aria-hidden="true" data-opening-hexagon>
          <motion.div className={hexagon.shape} style={{ opacity: revealOpacity, scale: revealScale }} />
        </div>}
      </div>
      </div></ScenePortal>
    </div>
  );
}
