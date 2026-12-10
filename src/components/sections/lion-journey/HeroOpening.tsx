"use client";

import { useEffect, useState } from "react";
import { motion, useMotionValueEvent, useTransform } from "framer-motion";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ScenePortal, usePinnedScene } from '../service-world/PinnedScene';
import journeyStyles from './LionJourney.module.css';
import { useLanguage } from "@/contexts/LanguageContext";
import HeroTop from "../HeroTop";
import WhatWeDo from "../WhatWeDo";
import GlassSculpture from "../glass-sculpture/GlassSculpture";
import { useHydratedReducedMotion } from "@/hooks/useHydratedReducedMotion";
import { useLionJourney } from "./LionJourney";

export default function HeroOpening() {
  const { opening: openingRef, statementProgress } = useLionJourney()!;
  const { locale } = useLanguage();
  const fr = locale === "fr";
  const scene = usePinnedScene();
  const reduced = useHydratedReducedMotion();
  const readingFlow = scene?.staticLayout ?? reduced;
  const chapter = (p: number) => p < .30 ? "hero" : p < .94 ? "statement" : "film";
  const [chapterOwner, setChapterOwner] = useState(() => chapter(statementProgress.get()));
  const heroOpacity = useTransform(statementProgress, [0, .04, .31], [1, 1, 0]);
  const heroY = useTransform(statementProgress, [0, .31], ["0svh", "-12svh"]);
  const statementOpacity = useTransform(statementProgress, [.12, .43, .76, .98], [0, 1, 1, 0]);
  const statementY = useTransform(statementProgress, [.12, .43, .76, 1], ["20svh", "0svh", "0svh", "-13svh"]);
  const filmOpacity = useTransform(statementProgress, [.94, 1], [0, 1]);
  useMotionValueEvent(statementProgress, "change", p => setChapterOwner(chapter(p)));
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
      <span className={journeyStyles.statementRunway} data-opening-statement-runway aria-hidden="true" />
      <span id="what-we-build" className="opening-work-anchor" aria-hidden="true" />
      <span id="imagine" className="opening-imagine-anchor" aria-hidden="true" />
      <span id="problems" className="opening-imagine-anchor" aria-hidden="true" />
      <ScenePortal><div className={journeyStyles.journey} data-scene-opening data-opening-imagine="inline">
      <div className="hero-opening-stage" data-opening-imagine="inline">
        <motion.div data-nova-section="hero" data-opening-hero className="opening-hero-layer"
          style={{ opacity: readingFlow ? 1 : heroOpacity, y: readingFlow ? 0 : heroY }} inert={!readingFlow && chapterOwner !== "hero"}>
          <HeroTop />
        </motion.div>
        <motion.section className={journeyStyles.openingStatement} data-opening-statement data-scroll-title-skip
          aria-labelledby="opening-statement-title"
          style={{ opacity: readingFlow ? 1 : statementOpacity, y: readingFlow ? 0 : statementY }}>
          <div>
            <GlassSculpture active={readingFlow || chapterOwner === "statement"} />
            <p>{fr ? "Pour mener le changement," : "To lead today,"}</p>
            <h2 id="opening-statement-title">{fr ? "L’innovation n’est pas une option." : "Innovation isn’t optional."}{" "}
              <span>{fr ? "C’est une nécessité." : "It’s a necessity."}</span>
            </h2>
          </div>
        </motion.section>
        <motion.div className="opening-work-layer" data-opening-cards-layer
          style={{ opacity: readingFlow ? 1 : filmOpacity }} inert={!readingFlow && chapterOwner !== "film"}>
          <WhatWeDo pinned />
        </motion.div>
      </div>
      </div></ScenePortal>
    </div>
  );
}
