"use client";

import { useEffect, useId, useRef, useState } from "react";
import { motion, useAnimation } from "framer-motion";
import { useBrandingView } from "@/lib/branding-view";
import Image from "next/image";
import { Check, Minus, Plus } from "lucide-react";
import { useLenis } from "lenis/react";
import { IMAGINE_BENEFITS } from "./imagine-benefits";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import { useHydratedReducedMotion } from "@/hooks/useHydratedReducedMotion";
import { useLionJourney } from "./lion-journey/LionJourney";
import styles from "./PawRevealStack.module.css";

const PAW_IMAGE = "https://res.cloudinary.com/dgio9uutc/image/upload/f_auto,q_auto,w_320/v1775085187/Untitled_design_4_muu53f.png";
const CARD_SEAM_IMAGE = "https://res.cloudinary.com/dgio9uutc/image/upload/f_webp,q_auto,w_1200/v1791532132/sepW_1_put7gh.avif";
const EASE = [0.16, 1, 0.3, 1] as const;
const PULL_EASE = [0.32, 0.72, 0, 1] as const;
const PAW_TIMING = { enter: .45, pull: 1.2, return: 1.05, exit: .35 } as const;
const BENEFITS = IMAGINE_BENEFITS;
function artworkSource(source: string, width: number) {
  return source.includes("res.cloudinary.com/") ? source.replace("/image/upload/", `/image/upload/f_auto,q_auto,c_limit,w_${width}/`) : source;
}
function BrandingDetail({ artwork }: { artwork: string }) {
  const view = useBrandingView();
  return <span className={styles.brandingDetail} data-view={view} aria-hidden="true">
    {/* The lateral panel and this enlarged detail share the same source and focal point. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={artworkSource(artwork, 480)} alt="" loading="lazy" decoding="async" />
  </span>;
}

export function BenefitCard({ item, index, artwork, code, serviceTitle, accent, floatingArtwork, enabled = true, flow = false, foregroundCode = false }: {
  item: typeof BENEFITS[number]; index: number; artwork?: string; code?: string;
  serviceTitle?: string; accent?: string; floatingArtwork?: string; enabled?: boolean; flow?: boolean; foregroundCode?: boolean;
}) {
  const integrated = !!artwork;
  const tr = usePublicCopy();
  const reduced = useHydratedReducedMotion();
  const [phase, setPhase] = useState<"closed" | "revealing" | "open" | "closing">("closed");
  const intent = useRef({ generation: 0, open: false });
  const focusFrame = useRef(0);
  const trigger = useRef<HTMLButtonElement>(null);
  const cover = useAnimation();
  const paw = useAnimation();
  const coverRef = useRef<HTMLDivElement>(null);
  const pawRef = useRef<HTMLDivElement>(null);
  const instanceId = useId();
  const panelId = `imagine-result-${index}-${instanceId}`;
  const open = phase === "open";
  const showBenefit = phase === "revealing" || open;
  const busy = phase === "revealing" || phase === "closing";

  useEffect(() => () => {
    intent.current.generation++;
    cancelAnimationFrame(focusFrame.current);
    cover.stop(); paw.stop();
  }, [cover, paw]);

  const toggle = async (keyboard: boolean) => {
    const ticket = ++intent.current.generation;
    const opening = !intent.current.open;
    intent.current.open = opening;
    const current = () => intent.current.generation === ticket;
    cancelAnimationFrame(focusFrame.current);
    cover.stop(); paw.stop();
    const pull = `translate(8%, ${Math.max(170, (coverRef.current?.offsetHeight ?? 200) / Math.max(1, pawRef.current?.offsetHeight ?? 120) * 105)}%) rotate(5deg)`;
    setPhase(opening ? "revealing" : "closing");
    try {
      if (reduced || keyboard) {
        cover.set({ transform: opening ? "translateY(105%)" : "translateY(0%)" });
        paw.set({ opacity: 0, transform: "translate(-115%, 8%) rotate(-6deg)" });
      } else if (opening) {
        await paw.start({ opacity: 1, transform: "translate(0, 0) rotate(0deg)", transition: { duration: PAW_TIMING.enter, ease: EASE } });
        if (!current()) return;
        await Promise.all([
          cover.start({ transform: "translateY(105%)", transition: { duration: PAW_TIMING.pull, ease: PULL_EASE } }),
          paw.start({ transform: pull, transition: { duration: PAW_TIMING.pull, ease: PULL_EASE } }),
        ]);
        if (!current()) return;
        paw.set({ opacity: 0 });
      } else {
        paw.set(phase === "open" ? { opacity: 1, transform: pull } : { opacity: 1 });
        await Promise.all([
          cover.start({ transform: "translateY(0%)", transition: { duration: PAW_TIMING.return, ease: PULL_EASE } }),
          paw.start({ transform: "translate(0, 0) rotate(0deg)", transition: { duration: PAW_TIMING.return, ease: PULL_EASE } }),
        ]);
        if (!current()) return;
        await paw.start({ opacity: 0, transform: "translate(-115%, 8%) rotate(-6deg)", transition: { duration: PAW_TIMING.exit, ease: EASE } });
      }
    } catch {
      if (!current()) return;
      cover.set({ transform: opening ? "translateY(105%)" : "translateY(0%)" });
      paw.set({ opacity: 0 });
    }
    if (!current()) return;
    setPhase(opening ? "open" : "closed");
    if (keyboard) focusFrame.current = requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };

  const details = <div id={panelId} role="region" aria-labelledby={panelId + "-title"} aria-hidden={!open}
    className={`${styles.details}${integrated ? ` ${styles.integratedDetails}` : ''}`}>
    {integrated && <h3 id={panelId + "-title"} className={styles.integratedDetailTitle} data-benefit-title>{tr(item.title)}</h3>}
    <div className={styles.detailContent} data-benefit-measure="detail">
      <ul>{item.points.map(point => <li key={point}><Check aria-hidden="true" />{tr(point)}</li>)}</ul>
      {item.stat && <div className={styles.metric} data-benefit-stat>
        <span className={styles.metricValue}>{item.stat.qualifier && <small>{tr(item.stat.qualifier)}</small>}{tr(item.stat.value)}<span>{item.stat.unit}</span></span>
        <span className={styles.metricLabel}>{tr(item.stat.label)}</span>
      </div>}
    </div>
  </div>;

  // eslint-disable-next-line @next/next/no-img-element
  const art = artwork && <img src={artworkSource(artwork, 800)} alt="" loading="lazy" decoding="async"
    srcSet={[240, 480, 800].map(width => `${artworkSource(artwork, width)} ${width}w`).join(", ")}
    sizes={floatingArtwork ? "(min-width: 768px) 12vw, 31vw" : flow ? "(min-width: 1056px) 32vw, (min-width: 704px) 48vw, 100vw" : "(min-width: 768px) 32vw, 68vw"} />;
  const seam = <div className={styles.cardSeam} data-card-seam>
    <Image src={CARD_SEAM_IMAGE} alt="" fill sizes="(max-width: 999px) 90vw, (max-width: 2000px) 30vw, 560px" />
  </div>;

  return <article className={styles.card} data-benefit-card data-benefit-index={index} data-scroll-title-skip data-integrated={integrated} data-flow={flow} data-editorial={Boolean(floatingArtwork)} data-revealed={open} data-phase={phase} data-show-benefit={showBenefit}>
    {integrated && <div className={styles.benefitPaper} data-benefit-paper aria-hidden="true" />}
    {integrated && <header className={styles.integratedHeading} data-benefit-heading>
      {flow && floatingArtwork && code === "LION" && artwork && <BrandingDetail artwork={artwork} />}
      {!floatingArtwork && <div className={styles.integratedIdentity} data-benefit-identity>
        <span className={styles.pillarCode} data-benefit-code data-foreground={foregroundCode}>{code}</span>
        {accent && <p className={styles.serviceTagline} data-benefit-tagline>{accent}</p>}
      </div>}
      {serviceTitle && <h3 className={styles.serviceTitle} data-benefit-service-title>{serviceTitle}</h3>}
      {floatingArtwork && <Image className={styles.editorialObject} data-floating-card-object={code}
        src={floatingArtwork} alt="" width={160} height={160} sizes="128px" />}
    </header>}
    {!integrated && <div className={styles.cardTop}>
      <div className={styles.cardCopy}>
        <p className={styles.cardBody} data-benefit-measure="copy" aria-hidden={showBenefit}>{tr(item.body)}</p>
        <h3 id={panelId + "-title"} className={styles.cardHeadline} data-benefit-measure="copy" aria-hidden={!showBenefit}>{tr(item.detail)}</h3>
      </div>
    </div>}
    <div className={styles.detailShell}>
      {!integrated && <div className={styles.sculpture} data-sculpture={index} data-leaving={phase !== "closed"} aria-hidden="true">
        <Image src={item.artwork} alt="" width={500} height={500} sizes="(max-width: 919px) 176px, (max-width: 1600px) 16vw, 256px" />
      </div>}
      <div className={styles.detailWell} data-benefit-well>
        {details}
        <motion.div ref={coverRef} className={styles.detailCover} data-benefit-cover animate={cover} aria-hidden={integrated ? showBenefit : true}>
          {artwork && <>
            {!floatingArtwork && <div className={styles.coverArtwork} aria-hidden="true" data-benefit-cover-art>
              {art}
            </div>}
            <div className={styles.integratedCopy}>
              <p data-benefit-title>{tr(item.title)}</p>
            </div>
          </>}
        </motion.div>
        <motion.div ref={pawRef} className={styles.paw} aria-hidden="true" initial={{ opacity: 0, transform: "translate(-115%, 8%) rotate(-6deg)" }} animate={paw}>
          <Image src={PAW_IMAGE} alt="" fill sizes="(max-width: 767px) 144px, (max-width: 2000px) 12vw, 240px" className={styles.pawImage} />
        </motion.div>
      </div>
      {floatingArtwork ? <>
        <div className={styles.editorialArt} data-curved-card-art aria-hidden="true">{art}</div>
        <div className={styles.seamCarrier} aria-hidden="true">{seam}</div>
      </> : <motion.div className={styles.seamCarrier} animate={cover} aria-hidden="true">
        {seam}
      </motion.div>}
    </div>
    {floatingArtwork && <div className={styles.editorialFooter}>
      <span className={styles.pillarCode} data-benefit-code>{code}</span>
    </div>}
    <button ref={trigger} type="button" className={styles.cardToggle} aria-expanded={showBenefit} aria-busy={busy} aria-controls={panelId}
      aria-label={`${tr(showBenefit ? "Hide benefit" : "Reveal benefit")}: ${tr(item.title)}`} disabled={!enabled}
      onPointerDown={event => { if (event.isPrimary && event.button === 0) event.currentTarget.setPointerCapture(event.pointerId); }}
      onClick={event => void toggle(event.detail === 0)}>
      {!integrated && <span className={styles.tapLabel}>{tr(showBenefit ? "Tap to close" : "Tap to reveal")}</span>}
      <span className={styles.toggleIcon}>{showBenefit ? <Minus aria-hidden="true" /> : <Plus aria-hidden="true" />}</span>
    </button>
  </article>;
}

export default function PawRevealStack() {
  const tr = usePublicCopy();
  const chapterRef = useRef<HTMLElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const journey = useLionJourney();
  const setRevealSection = journey?.setRevealSection;
  const setReveal = journey?.setReveal;
  const lenis = useLenis();

  // The entrance and the shrinking logo use the same 200vmax circle.
  useEffect(() => {
    const chapter = chapterRef.current;
    if (!chapter) return;
    const measure = () => {
      const radius = parseFloat(getComputedStyle(chapter, "::before").width) / 2;
      const halfWidth = chapter.clientWidth / 2;
      const rise = radius - Math.sqrt(Math.max(0, radius * radius - halfWidth * halfWidth));
      const value = rise.toFixed(3) + "px";
      if (chapter.style.getPropertyValue("--imagine-cap-rise") !== value) chapter.style.setProperty("--imagine-cap-rise", value);
      const height = `${chapter.offsetHeight}px`;
      if (chapter.style.getPropertyValue("--imagine-surface-height") !== height) chapter.style.setProperty("--imagine-surface-height", height);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(chapter);
    window.addEventListener("resize", measure);
    measure();
    return () => { observer.disconnect(); window.removeEventListener("resize", measure); };
  }, []);

  // Keep stacked cards equally proportioned as translations, fonts and widths change.
  // Observe the natural inner content, never the equalized outer rows.
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const content = Array.from(grid.querySelectorAll<HTMLElement>("[data-benefit-measure]"));
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        for (const part of ["copy", "detail"]) {
          const height = Math.ceil(Math.max(0, ...content.filter(el => el.dataset.benefitMeasure === part).map(el => el.getBoundingClientRect().height)));
          grid.style.setProperty(`--benefit-${part}-height`, `${height}px`);
        }
        for (const card of grid.querySelectorAll<HTMLElement>("[data-benefit-card]")) {
          const stat = card.querySelector<HTMLElement>("[data-benefit-stat]");
          if (!stat) continue;
          const cardBounds = card.getBoundingClientRect(), statBounds = (stat.firstElementChild ?? stat).getBoundingClientRect();
          card.style.setProperty("--benefit-toggle-bottom", (cardBounds.bottom - statBounds.top - statBounds.height / 2 - 22) + "px");
        }
      });
    };
    const observer = new ResizeObserver(measure);
    content.forEach(el => observer.observe(el));
    measure();
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, []);

  useEffect(() => {
    setRevealSection?.(chapterRef.current);
    setReveal?.(1);
    return () => setRevealSection?.(null);
  }, [setRevealSection, setReveal]);

  useEffect(() => {
    if (!["#problems", "#imagine"].includes(window.location.hash)) return;
    let frame = 0;
    let readyFrame = 0;
    const land = () => {
      readyFrame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          if (!chapterRef.current) return;
          if (lenis) lenis.scrollTo(chapterRef.current, { immediate: true, force: true });
          else chapterRef.current.scrollIntoView({ behavior: "instant", block: "start" });
        });
      });
    };
    if (document.documentElement.dataset.splashComplete === "true") land();
    else window.addEventListener("lionovart:splash-complete", land, { once: true });
    return () => { cancelAnimationFrame(frame); cancelAnimationFrame(readyFrame); window.removeEventListener("lionovart:splash-complete", land); };
  }, [lenis]);

  return <section ref={chapterRef} id="problems" aria-labelledby="imagine-heading" className={styles.chapter} data-imagine-chapter data-scroll-title-skip>
    <span id="imagine" className={styles.anchor} aria-hidden="true" />
    <div className={styles.redChapter}>
      <header className={styles.intro}>
        <h2 id="imagine-heading"><span>{tr("To lead in today’s digital era…")}</span></h2>
      </header>
      <div ref={gridRef} className={styles.grid} data-imagine-content>
        {BENEFITS.map((item, index) => <BenefitCard key={item.title} item={item} index={index} />)}
      </div>

    </div>
  </section>;
}
