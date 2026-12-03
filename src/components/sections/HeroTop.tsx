"use client";
import { useEffect, useRef } from "react";
import styles from "./HeroTop.module.css";
import HeroSitePeek from "@/components/ui/HeroSitePeek";
import TrustPlacement from "./TrustPlacement";
import { useLanguage } from "@/contexts/LanguageContext";
import { useLionJourney } from "./lion-journey/LionJourney";
import HeroRoar3D from "./hero-background/HeroRoar3D";

export default function HeroTop() {
  const journey = useLionJourney();
  const localHero = useRef<HTMLElement | null>(null);
  const mounted = journey?.hero ?? localHero;
  useEffect(() => {
    const node = mounted.current;
    node?.setAttribute("data-intro-hero-mounted", "");
    return () => node?.removeAttribute("data-intro-hero-mounted");
  }, [mounted]);
  const { t, locale } = useLanguage();
  return (
    <section ref={mounted} className={`lion-hero ${styles.hero}`} aria-labelledby="hero-heading">
      <div className={`lion-content ${styles.layout}`}>
        <div ref={journey?.copy} className={`lion-copy ${styles.copy}`}>
          <h1 id="hero-heading" className={`lion-headline ${styles.title}`} data-scroll-title-skip>
            {locale === "en" ? (
              <>
                <span className={styles.lead}>LET&apos;S MAKE{" "}</span>
                <span className={styles.subject}><span>YOUR</span>{" "}<span>BRAND</span>{" "}</span>
                <span className={`lion-roar lion-roar-editorial ${styles.roar}`}><HeroRoar3D /></span>
              </>
            ) : (
              <>
                {t.hero.staticText.map(line => <span className={styles.translated} key={line}>{line}{" "}</span>)}
                <span className={`lion-roar ${styles.translated}`}><span className="lion-roar-text">{t.hero.cyclingWords[0]}</span></span>
              </>
            )}
          </h1>
        </div>
        <div className={styles.art} aria-hidden="true">
          <div className={styles.seal}>
            <picture>
              <source media="(max-width: 47.99rem)" srcSet="/images/hero-crest/crest-320.webp" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/images/hero-crest/crest-960.webp" width={960} height={960} alt="" decoding="async" fetchPriority="high" />
            </picture>
          </div>
        </div>
        <p className={`lion-description ${styles.description}`}>{t.hero.subtitle}</p>
        <div className={`lion-cta ${styles.action}`}><HeroSitePeek /></div>
        <div className={styles.proof}><TrustPlacement slot="hero" /></div>
      </div>
    </section>
  );
}
