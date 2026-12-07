"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { motion, useMotionValue, useMotionValueEvent, useSpring, useTransform, type MotionStyle } from "framer-motion";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import { galleryEnding, galleryProgress } from "./gallery-journey";
import { usePinnedScene } from "./service-world/PinnedScene";
import { STORY_STATIC_QUERY } from "./gallery-layout";
import { serviceGalleryHandoff } from "./service-gallery-handoff";
import styles from "./ServicesWorkNavigation.module.css";

const subscribeClient = () => () => {};
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const islandSpring = { stiffness: 400, damping: 30 };
type Mode = "services" | "handoff" | "work";

/** The same dock follows the service rail through the doorway to the gallery. */
export default function ServicesWorkNavigation({ services, activeIndex, onSelect }: {
  services: readonly { id: string; short: string }[];
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  const tr = usePublicCopy();
  const lensId = `dock-lens-${useId().replace(/:/g, "")}`;
  const scene = usePinnedScene();
  const staticLayout = scene?.staticLayout;
  const sceneTarget = scene?.target;
  const serviceControls = useRef<HTMLElement>(null);
  const client = useSyncExternalStore(subscribeClient, () => true, () => false);
  const visibility = useMotionValue(0);
  const handoff = useMotionValue(0);
  const [mode, setMode] = useState<Mode>("services");
  const [visible, setVisible] = useState(false);
  useMotionValueEvent(handoff, "change", progress => {
    setMode(progress < .12 ? "services" : progress < .985 ? "handoff" : "work");
  });
  useMotionValueEvent(visibility, "change", value => setVisible(value > .01));

  // Cult UI's spring-driven morph with LIONOVART's scroll progress as its clock.
  const serviceWidth = useSpring(useTransform(handoff, [0, .28], [1, 0]), islandSpring);
  const workWidth = useSpring(useTransform(handoff, [.81, 1], [0, 1]), islandSpring);
  const serviceOpacity = useTransform(handoff, [0, .03, .17], [1, 1, 0]);
  const workOpacity = useTransform(handoff, [.91, 1], [0, 1]);
  const markOpacity = useTransform(handoff, [.10, .29, .79, .93], [0, 1, 1, 0]);

  useEffect(() => {
    if (!client || staticLayout) return;
    const services = document.querySelector<HTMLElement>("[data-services-runway], [data-services-static]");
    const gallery = document.querySelector<HTMLElement>("#selected-work [data-gallery-runway]");
    if (!services) return;
    let frame = 0;
    const staticScene = matchMedia(STORY_STATIC_QUERY);
    const sync = () => {
      frame = 0;
      const height = innerHeight;
      const bounds = services.getBoundingClientRect();
      const serviceVisibility = clamp(1 - bounds.top / (height * .2)) * clamp(bounds.bottom / (height * .2));
      const work = gallery?.getBoundingClientRect();
      if (staticScene.matches || !work) {
        handoff.set(0);
        visibility.set(serviceVisibility);
        return;
      }
      const progress = serviceGalleryHandoff(work.top, height).progress;
      const count = Number(sceneTarget?.querySelector("[data-gallery-stage]")?.getAttribute("data-gallery-rows")) || 10;
      const departure = galleryEnding(galleryProgress(work.top, work.height, height), count).dock;
      handoff.set(progress);
      visibility.set(progress > 0 ? departure : serviceVisibility);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(sync); };
    const observer = new ResizeObserver(schedule);
    observer.observe(services);
    if (gallery) observer.observe(gallery);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("lionovart:splash-complete", schedule);
    staticScene.addEventListener("change", schedule);
    sync();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("lionovart:splash-complete", schedule);
      staticScene.removeEventListener("change", schedule);
    };
  }, [client, staticLayout, sceneTarget, visibility, handoff]);

  useEffect(() => {
    const rail = serviceControls.current;
    const selected = rail?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (rail && selected) rail.scrollTo({ left: selected.offsetLeft - (rail.clientWidth - selected.offsetWidth) / 2, behavior: "instant" });
  }, [activeIndex, client]);

  if (!client) return null;
  const controls = <motion.div
    className={styles.frame} data-services-work-navigation data-static={staticLayout} data-browse-mode={mode}
    aria-hidden={!staticLayout && !visible} inert={!staticLayout && !visible}
    style={{ opacity: staticLayout ? 1 : visibility, visibility: staticLayout || visible ? "visible" : "hidden" }}
  >
    {!staticLayout && <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: "absolute" }}>
      <defs>
        <filter id={lensId} colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency=".009 .042" numOctaves="1" seed="12" result="glass" />
          <feDisplacementMap in="SourceGraphic" in2="glass" scale="4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>}
    <motion.div className={styles.pill} data-dynamic-island
      style={{ "--service-width": serviceWidth, "--work-width": workWidth, "--dock-lens": staticLayout ? undefined : `url(#${lensId}) saturate(1.18)` } as MotionStyle}>
      <motion.nav ref={serviceControls} className={styles.serviceControls} aria-label={tr("Our services")}
        style={{ opacity: staticLayout ? 1 : serviceOpacity }}
        aria-hidden={!staticLayout && mode !== "services"} inert={!staticLayout && mode !== "services"}>
        {services.map((service, index) => <button key={service.id} type="button" className={styles.serviceButton}
          data-service-option data-service-id={service.id} aria-pressed={index === activeIndex} onClick={() => onSelect(index)}>
          {tr(service.short)}
        </button>)}
      </motion.nav>
      {!staticLayout && <>
        <motion.span className={styles.mark} aria-hidden="true" style={{ opacity: markOpacity }} />
        <motion.div ref={scene?.setGalleryDock} className={styles.workLayer}
          style={{ opacity: workOpacity }} aria-hidden={mode !== "work"} inert={mode !== "work"} />
      </>}
    </motion.div>
  </motion.div>;
  return staticLayout ? controls : createPortal(controls, document.body);
}
