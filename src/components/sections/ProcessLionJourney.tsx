"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useDecorativeMotion } from "@/hooks/useDecorativeMotion";
import { emitExperienceCue } from "../experience/experience-cues";
import { PROCESS_FILM_COPY } from "./process-video-copy";
import { PROCESS_TIMELINE_COPY } from "./process-timeline-copy";
import styles from "./ProcessLionJourney.module.css";
import ProcessVisual, { ProcessEmblem } from "./ProcessVisual";

const CHAPTER_LINKS = new Set(["#about", "#partnership", "#process", "#closing-studio", "#closing-cta", "#footer-compact", "#footer-finale"]);

function easeBetween(value: number, start: number, end: number) {
  const progress = Math.min(1, Math.max(0, (value - start) / Math.max(1, end - start)));
  return progress * progress * (3 - 2 * progress);
}

const STRANDS = Array.from({ length: 12 }, (_, index) => {
  const offset = index * 6;
  return `M ${250 + offset} -50 C ${280 + offset} 160 ${65 + offset} 140 ${80 + offset} 320
    C ${95 + offset} 475 ${320 + offset} 460 ${255 + offset} 665
    C ${205 + offset} 825 ${50 + offset} 755 ${47 + offset} 1060`;
});

function ProcessSilk({ inView, entered }: { inView: boolean; entered: boolean }) {
  const tint = useId();
  const svg = useRef<SVGSVGElement>(null);
  const { available, running } = useDecorativeMotion(inView);

  useEffect(() => {
    if (!available) return;
    svg.current?.querySelectorAll("path").forEach((path) => {
      path.style.setProperty("--exact-len", `${path.getTotalLength()}`);
    });
  }, [available]);

  return (
    <div className={styles.silk} data-motion={available} data-drawn={entered} data-breathing={running} aria-hidden="true">
      <svg ref={svg} viewBox="0 0 380 1000" preserveAspectRatio="none" focusable="false">
        <defs>
          <linearGradient id={tint} x1="0" y1="0" x2="0" y2="1000" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#fb7185" stopOpacity="0" />
            <stop offset=".23" stopColor="#fb7185" stopOpacity=".72" />
            <stop offset=".45" stopColor="#f5c451" stopOpacity=".82" />
            <stop offset=".73" stopColor="#fb7185" stopOpacity=".55" />
            <stop offset="1" stopColor="#fb7185" stopOpacity="0" />
          </linearGradient>
        </defs>
        {STRANDS.map((path, index) => (
          <path key={path} d={path} style={{ "--strand-index": index } as CSSProperties}
            fill="none" stroke={`url(#${tint})`} strokeWidth="1.15"
            strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
    </div>
  );
}

export default function ProcessLionJourney() {
  const { locale } = useLanguage();
  const { label, heading, steps } = PROCESS_TIMELINE_COPY[locale];
  const stages = PROCESS_FILM_COPY[locale].stages;
  const panel = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLOListElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const emblem = useRef<HTMLDivElement>(null);
  const finish = useRef({ glass: 0, gold: 0 });
  const manual = useRef<number | null>(null);
  const current = useRef(0);
  const redraw = useRef<() => void>(() => {});
  const [active, setActive] = useState(0);
  const [inView, setInView] = useState(false);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const host = panel.current;
    const timeline = list.current;
    const line = fill.current;
    if (!host || !timeline || !line) return;

    const nodes = [...timeline.querySelectorAll<HTMLElement>("[data-process-node]")];
    const wide = window.matchMedia("(min-width: 768px)");
    let frame = 0;
    let visible = false;
    let positions: number[] = [];
    let initialized = false;

    const paint = () => {
      frame = 0;
      if (!visible || document.hidden || positions.length === 0) return;

      const first = positions[0];
      const last = positions[positions.length - 1];
      const top = timeline.getBoundingClientRect().top;
      const marker = (wide.matches ? innerHeight * .64 : Math.min(innerHeight * .42, 320)) - top;
      const elevate = positions[1];
      const create = positions[2];
      const glass = easeBetween(marker, first + (elevate - first) * .28, elevate);
      const gold = easeBetween(marker, elevate + (create - elevate) * .18, create);
      if (finish.current.glass !== glass || finish.current.gold !== gold) {
        finish.current.glass = glass;
        finish.current.gold = gold;
        emblem.current?.style.setProperty("--emblem-glass", String(glass));
        emblem.current?.style.setProperty("--emblem-gold", String(gold));
      }
      const selected = manual.current;
      const scrollProgress = (marker - first) / Math.max(1, last - first);
      const progress = selected === null
        ? scrollProgress
        : (positions[selected] - first) / Math.max(1, last - first);
      line.style.setProperty("--process-progress", String(Math.max(.12, Math.min(1, progress))));
      line.dataset.manual = String(selected !== null);
      const next = selected ?? (marker >= last
        ? positions.length - 1
        : Math.max(0, positions.findIndex((position) => marker < position) - 1));

      if (current.current !== next) {
        current.current = next;
        setActive(next);
        if (initialized) emitExperienceCue("process", String(next), next);
      }
      initialized = true;
    };
    const schedule = () => {
      if (visible && !frame) frame = requestAnimationFrame(paint);
    };
    const onScroll = () => { manual.current = null; schedule(); };
    const measure = () => {
      const top = timeline.getBoundingClientRect().top;
      positions = nodes.map((node) => {
        const rect = node.getBoundingClientRect();
        return rect.top + rect.height / 2 - top;
      });
      line.style.setProperty("--spine-top", `${positions[0]}px`);
      line.style.setProperty("--spine-bottom", `${timeline.offsetHeight - positions[positions.length - 1]}px`);
      schedule();
    };
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      setInView(visible);
      if (visible) {
        measure();
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", measure);
        document.addEventListener("visibilitychange", schedule);
      } else {
        manual.current = null;
        initialized = false;
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", measure);
        document.removeEventListener("visibilitychange", schedule);
      }
    });
    const arrival = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio < .12) return;
      setEntered(true);
      arrival.disconnect();
    }, { threshold: .12 });
    const resize = new ResizeObserver(measure);
    visibility.observe(host);
    arrival.observe(host);
    resize.observe(timeline);
    nodes.forEach((node) => {
      if (node.parentElement) resize.observe(node.parentElement);
    });
    redraw.current = schedule;

    return () => {
      cancelAnimationFrame(frame);
      visibility.disconnect();
      arrival.disconnect();
      resize.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
      document.removeEventListener("visibilitychange", schedule);
      redraw.current = () => {};
    };
  }, []);

  useEffect(() => {
    let frame = 0;
    let timer = 0;
    let settle = 0;
    let target: HTMLElement | null = null;
    let landingHash = "";
    const stop = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      clearInterval(settle);
      frame = 0;
      target = null;
      layout.disconnect();
    };
    const align = () => {
      if (!target || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!target || landingHash !== location.hash) return;
        const top = Math.max(0, Math.min(document.documentElement.scrollHeight - innerHeight,
          scrollY + target.getBoundingClientRect().top - 64));
        if (Math.abs(scrollY - top) < 2) return;
        window.scrollTo({ top, behavior: "instant" });
      });
    };
    const layout = new ResizeObserver(align);
    const land = () => {
      stop();
      if (!CHAPTER_LINKS.has(location.hash) || document.documentElement.dataset.splashComplete !== "true") return;
      landingHash = location.hash;
      target = document.getElementById(landingHash === "#partnership" ? "about" : landingHash.slice(1));
      if (!target) return;

      // The pinned scenes above this chapter can resize after the intro releases.
      const story = document.getElementById("top");
      if (story) layout.observe(story);
      align();
      // A pinned-scene refresh can restore its earlier scroll position without resizing again.
      settle = window.setInterval(align, 220);
      timer = window.setTimeout(stop, 3000);
    };

    window.addEventListener("hashchange", land);
    window.addEventListener("lionovart:splash-complete", land);
    window.addEventListener("lionovart:story-layout", align);
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("pointerdown", stop);
    window.addEventListener("keydown", stop);
    land();
    return () => {
      stop();
      window.removeEventListener("hashchange", land);
      window.removeEventListener("lionovart:splash-complete", land);
      window.removeEventListener("lionovart:story-layout", align);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("pointerdown", stop);
      window.removeEventListener("keydown", stop);
    };
  }, []);

  return (
    <div className={styles.journey} data-process-journey data-nav-surface="light">
      <section id="process" data-nova-section="process" className={styles.process}
        aria-labelledby="process-heading" data-scroll-title-skip data-art-directed="light">
        <div ref={panel} className={styles.panel}>
          <ProcessSilk inView={inView} entered={entered} />
          <header className={styles.intro}>
            <p className={styles.eyebrow}>{label}</p>
            <h2 id="process-heading" className={styles.heading}>{heading}</h2>
          </header>
          <div className={styles.track}>
            <div ref={fill} className={styles.progress} aria-hidden="true" />
            <div ref={emblem} className={styles.emblemRail} data-process-emblem-rail aria-hidden="true">
              <div className={styles.emblemSticky} data-process-emblem-sticky>
                <ProcessEmblem finish={finish} />
              </div>
            </div>
            <ol ref={list} className={styles.steps} role="list">
              {stages.map((stage, index) => {
                const state = active === index ? "current" : active > index ? "passed" : "future";
                const [duration, description] = steps[index];
                const titleId = `process-step-${index + 1}`;
                return (
                  <li key={stage} className={styles.step} data-process-step data-state={state}>
                    <span className={styles.node} data-process-node aria-hidden="true" />
                    <span className={styles.meta} aria-hidden="true">
                      <span className={styles.desktopDuration}>{duration}</span>
                      <span className={styles.number}>{String(index + 1).padStart(2, "0")}</span>
                    </span>
                    {index > 0 && (
                      <div className={styles.visualSlot}>
                        <ProcessVisual index={index} />
                      </div>
                    )}
                    <div className={styles.card}>
                      <div className={styles.cardHeader}>
                        <h3 id={titleId}>{stage}</h3>
                        <span className={styles.duration}>{duration}</span>
                      </div>
                      <p>{description}</p>
                      <button type="button" className={styles.select} aria-labelledby={titleId}
                        aria-current={state === "current" ? "step" : undefined}
                        onClick={() => { manual.current = index; redraw.current(); }} />
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}
