"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import { useLenis } from "lenis/react";
import { ArrowUp, ArrowUpRight } from "lucide-react";
import { useDecorativeMotion } from "@/hooks/useDecorativeMotion";
import { usePublicCopy } from "@/hooks/usePublicCopy";

import { Link } from "@/i18n/navigation";
import { useLanguage } from "@/contexts/LanguageContext";
import StickyFooterMarquee from "@/components/sections/StickyFooterMarquee";
import { CONTACT_EMAIL, getWhatsAppUrl } from "@/lib/contact";
import { FOOTER_COPY } from "./footer-copy";
import styles from "./Footer.module.css";

export type FooterVariant = "standard" | "curtain" | "compact";

const FooterFlare = dynamic(() => import("./footer-flare/FooterFlare"), { ssr: false });

function CompactFooter({ year }: { year: number }) {
  const { locale, t } = useLanguage();
  const copy = FOOTER_COPY[locale];
  const lenis = useLenis();
  const footer = useRef<HTMLElement>(null);
  const mask = useRef<HTMLDivElement>(null);
  const wordmark = useRef<HTMLParagraphElement>(null);
  const [lined, setLined] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [wordmarkSettled, setWordmarkSettled] = useState(false);
  const [markInView, setMarkInView] = useState(false);
  const { available, running } = useDecorativeMotion(markInView);

  useEffect(() => {
    const host = footer.current;
    const mark = mask.current;
    if (!host || !mark || !available) return;
    if (typeof IntersectionObserver === "undefined") {
      const frame = requestAnimationFrame(() => {
        setLined(true);
        setRevealed(true);
      });
      return () => cancelAnimationFrame(frame);
    }

    const hairline = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setLined(true);
      hairline.disconnect();
    }, { threshold: .12 });
    hairline.observe(host);

    let visible = false;
    let frame = 0;
    const track = () => {
      frame = 0;
      if (!visible || document.hidden) return;
      const { bottom, height } = mark.getBoundingClientRect();
      const depth = Math.max(0, Math.min(1, (bottom - innerHeight) / Math.max(1, height)));
      mark.style.setProperty("--parallax-y", `${depth * 16}%`);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(track); };
    const observer = new IntersectionObserver(([entry]) => {
      const wasVisible = visible;
      visible = entry.isIntersecting;
      if (visible !== wasVisible) setMarkInView(visible);
      if (entry.intersectionRatio >= .12) setRevealed(true);
      if (visible && !wasVisible) {
        window.addEventListener("scroll", schedule, { passive: true });
        document.addEventListener("visibilitychange", schedule);
        schedule();
      } else if (!visible) {
        if (entry.boundingClientRect.top >= innerHeight) {
          setRevealed(false);
          setWordmarkSettled(false);
        }
        window.removeEventListener("scroll", schedule);
        document.removeEventListener("visibilitychange", schedule);
      }
    }, { threshold: [0, .12] });
    observer.observe(mark);

    return () => {
      cancelAnimationFrame(frame);
      hairline.disconnect();
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      document.removeEventListener("visibilitychange", schedule);
      mark.style.removeProperty("--parallax-y");
    };
  }, [available]);

  useEffect(() => {
    if (!revealed || !available) return;
    const lastLetter = wordmark.current?.lastElementChild;
    if (!lastLetter) return;

    let active = true;
    const frame = requestAnimationFrame(() => {
      // The final letter has the longest stagger. Wait for its actual CSS arrival.
      const arrival = lastLetter.getAnimations?.().find((animation) =>
        "transitionProperty" in animation && animation.transitionProperty === "transform"
      );
      const settle = () => { if (active) setWordmarkSettled(true); };
      if (arrival) void arrival.finished.then(settle, () => {});
      else settle();
    });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
    };
  }, [revealed, available]);

  return (
    <footer ref={footer} id="footer-compact" className={styles.compact} data-art-directed="dark"
      data-nav-surface="dark" data-motion={available} data-divider-revealed={lined}>
      <div id="footer-finale" className={styles.finale}>
        <div className={styles.inner}>
          <div className={styles.top}>
            <div className={styles.brand}>
              <p className={styles.signature}>{copy.tagline}</p>
              <div className={styles.contacts}>
                <a className={styles.contact} href={`mailto:${CONTACT_EMAIL}`}>
                  {copy.email} <ArrowUpRight size={13} aria-hidden="true" />
                </a>
                <a className={styles.contact} href={getWhatsAppUrl()} target="_blank" rel="noopener noreferrer">
                  WhatsApp <ArrowUpRight size={13} aria-hidden="true" />
                </a>
              </div>
            </div>
            <nav aria-label={copy.navigation} className={styles.nav}>
              <div className={styles.navGroup}>
                <h2>{copy.columns[0]}</h2>
                <ul role="list">
                  <li><a href="#services">{copy.expertise}</a></li>
                  <li><a href="#selected-work">{copy.work}</a></li>
                  <li><a href="#process">{copy.process}</a></li>
                </ul>
              </div>
              <div className={styles.navGroup}>
                <h2>{copy.columns[1]}</h2>
                <ul role="list">
                  <li><a href="#about">{copy.about}</a></li>
                  <li><Link href="/careers">{copy.careers}</Link></li>
                  <li><a href="#closing-cta">{copy.contact}</a></li>
                </ul>
              </div>
              <div className={`${styles.navGroup} ${styles.legal}`}>
                <h2>{copy.columns[2]}</h2>
                <ul role="list">
                  <li><Link href="/privacy">{t.footer.privacy}</Link></li>
                  <li><Link href="/terms">{t.footer.terms}</Link></li>
                </ul>
              </div>
            </nav>
          </div>
          <div className={styles.utility}>
            <p className={styles.statement}>{copy.statement}</p>
            <div className={styles.credentials}>
              <p>{copy.location}</p>
              <div className={styles.utilityLinks}>
                <p>&copy; {year} LIONOVART. {t.footer.copyright}</p>
                <a href="#top" className={styles.backTop} onClick={(event) => {
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  event.preventDefault();
                  const target = document.getElementById("top");
                  target?.focus({ preventScroll: true });
                  if (location.hash) history.replaceState(history.state, "", location.pathname + location.search);
                  const immediate = matchMedia("(prefers-reduced-motion: reduce)").matches;
                  if (lenis) lenis.scrollTo(0, { immediate, userData: { navigation: true } });
                  else window.scrollTo({ top: 0, behavior: immediate ? "instant" : "smooth" });
                }}>
                  {copy.top} <ArrowUp size={13} aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>
        </div>
        <div ref={mask} className={styles.markMask} data-wordmark-revealed={revealed} data-wordmark-settled={wordmarkSettled}>
          <div className={styles.markArtwork}>
            <p ref={wordmark} className={styles.wordmark} aria-label="LIONOVART">
              {[..."LIONOVART"].map((char, index) => (
                <span key={index} className={styles.letter} aria-hidden="true" data-overhang={char === "V" || char === "A"} style={{ "--char-idx": index } as CSSProperties}>
                  <span>{char}{index === 0 && <span className={styles.baseline} data-wordmark-baseline />}</span>
                </span>
              ))}
            </p>
            {revealed && wordmarkSettled && running && <FooterFlare wordmark={wordmark} />}
          </div>
        </div>
      </div>
    </footer>
  );
}

export default function Footer({ variant = "standard" }: { variant?: FooterVariant }) {
  const tr = usePublicCopy();
  const { t } = useLanguage();
  const year = new Date().getFullYear();
  const isCurtain = variant === "curtain";

  if (variant === "compact") {
    return <CompactFooter year={year} />;
  }

  return (
    <footer
      id={isCurtain ? "footer-curtain" : undefined}
      className={`relative z-0 overflow-hidden bg-brand-red ${isCurtain ? "sticky bottom-0" : ""}`}
    >
      <StickyFooterMarquee goldHorizon={isCurtain} />
      <div
        className={`relative z-10 mx-auto flex w-full max-w-[1200px] flex-col gap-2 px-6 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 md:px-8 md:py-3 ${
          isCurtain ? "" : "border-t border-black/20"
        }`}
      >
        <p className="whitespace-nowrap text-[10px] uppercase tracking-[0.08em] text-white/80 sm:text-[11px]">
          &copy; {year} LIONOVART. {t.footer.copyright}
        </p>
        <nav
          aria-label={tr("Footer")}
          className="flex gap-5 text-[10px] uppercase tracking-[0.12em] sm:text-[11px]"
        >
          <Link
            href="/careers"
            className="text-white/80 transition-colors duration-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-red"
          >{tr("Careers")}</Link>
          <Link
            href="/privacy"
            className="text-white/80 transition-colors duration-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-red"
          >
            {t.footer.privacy}
          </Link>
          <Link
            href="/terms"
            className="text-white/80 transition-colors duration-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-red"
          >
            {t.footer.terms}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
