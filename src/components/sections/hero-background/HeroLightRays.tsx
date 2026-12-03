"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { useDecorativeMotion } from "@/hooks/useDecorativeMotion";
import { useIntroLifecycle } from "@/components/ui/IntroLifecycle";
import { motion, useTransform } from "framer-motion";
import { useLionJourney } from "../lion-journey/LionJourney";
import { usePinnedScene } from "../service-world/PinnedScene";
import { HERO_FADE_START } from "../lion-journey/opening-layout";
import { useHeroComposition } from "./HeroComposition";
import styles from "./HeroLightRays.module.css";

// Load the ray shader only on the client.
const LightRays = dynamic(() => import("@/components/ui/light-rays/LightRays"), { ssr: false });

export default function HeroLightRays({ editing }: { editing: boolean }) {
  const { hero, openingProgress } = useLionJourney()!;
  const staticLayout = usePinnedScene()?.staticLayout ?? true;
  // The full-bleed matrix completely covers this older backdrop until its fade.
  // Keep the first-frame fallback available, and wake WebGL for the handoff.
  const [active, setActive] = useState(false);
  const opacity = useTransform(openingProgress, [0, 0.03, 0.26], [1, 1, 0]);
  useEffect(() => {
    if (!staticLayout || editing) {
      const sync = (p: number) => setActive(p <= .25 && (editing || p > HERO_FADE_START));
      sync(openingProgress.get());
      return openingProgress.on("change", sync);
    }
    // Reading layouts do not advance the pinned timeline. Light the exposed
    // part of the viewport when the actual hero starts scrolling away.
    let frame = 0;
    const measure = () => {
      frame = 0;
      const rect = hero.current?.getBoundingClientRect();
      setActive(!!rect && rect.bottom > 0 && rect.top < innerHeight &&
        (rect.bottom < innerHeight - 1 || rect.top > 1));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [openingProgress, hero, staticLayout, editing]);
  const { composition: { scene } } = useHeroComposition();
  const { available, running } = useDecorativeMotion(active);
  const { released } = useIntroLifecycle();
  const [graphicsUnavailable, setGraphicsUnavailable] = useState(false);
  const [painted, setPainted] = useState(false);
  const showStill = useCallback(() => { setGraphicsUnavailable(true); setPainted(false); }, []);
  const showLive = useCallback(() => setPainted(true), []);
  const still = !available || graphicsUnavailable;
  const animated = running && !graphicsUnavailable;

  return <motion.div className={styles.host} style={{ opacity }} aria-hidden="true" data-hero-light-rays data-intro-rays={!active || still ? "still" : painted ? "live" : "pending"} data-rays-active={animated} data-rays-color={scene.raysColor} data-rays-secondary-color="#ef152b" data-rays-cycle-seconds="16" data-rays-origin={scene.raysOrigin}>
    {active && <div className={styles.still} style={{ background: `radial-gradient(ellipse at 50% ${scene.raysOrigin === "top-center" ? "0%" : "100%"}, ${scene.raysColor}33 0%, ${scene.raysColor}0d 35%, transparent 72%)` }} />}
    {!still && (animated || painted) && <LightRays
      active={animated}
      maxRenderPixels={editing ? Infinity : 256_000}
      onUnavailable={showStill}
      onFirstFrame={showLive}
      holdFirstFrame={!released}
      raysOrigin={scene.raysOrigin}
      raysColor={scene.raysColor}
      raysSecondaryColor="#ef152b"
      colorCycleDuration={16}
      raysSpeed={1.5}
      lightSpread={0.8}
      rayLength={2.4}
      intensity={1.35}
      followMouse={true}
      mouseInfluence={0.1}
      noiseAmount={0.1}
      distortion={0.05}
      className="custom-rays"
    />}
  </motion.div>;
}
