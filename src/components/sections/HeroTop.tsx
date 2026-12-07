"use client";
import ThermalBackdrop from "@/components/ui/ThermalBackdrop";
import { usePreviewShape } from "@/components/ui/ShapePreview";
import { useEffect, useRef } from "react";
import HeroCanvasRipple from "./HeroCanvasRipple";
import HeroMatrix from "./HeroMatrix";
import styles from "./HeroTop.module.css";
import HeroSitePeek from "@/components/ui/HeroSitePeek";
import TrustPlacement from "./TrustPlacement";
import { useLanguage } from "@/contexts/LanguageContext";
import { useLionJourney } from "./lion-journey/LionJourney";
import HeroRoar3D from "./hero-background/HeroRoar3D";

export default function HeroTop() {
  const logoShape = usePreviewShape();
  const shape = logoShape === "original" ? "dots" : logoShape;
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
    <section ref={mounted} className={`lion-hero ${styles.hero}`} aria-labelledby="hero-heading" data-theme="red" data-finish="crimson">
      <ThermalBackdrop scene="hero" />
      <HeroMatrix className={styles.matrix} theme="red" shape={shape} />
      <HeroCanvasRipple />
      <div className={`lion-content ${styles.layout}`}>
        <div ref={journey?.copy} className={`lion-copy ${styles.copy}`}>
          <h1 id="hero-heading" className={`lion-headline ${styles.title}`} data-scroll-title-skip>
            {locale === "en" ? (
              <>
                <span className={styles.lead}>LET&apos;S MAKE{" "}</span>
                <span className={styles.subject}><span>YOUR</span>{" "}<span>BRAND</span>{" "}</span>
                <span className={`lion-roar lion-roar-editorial ${styles.roar}`}><HeroRoar3D liquidGold backTilt={12} /></span>
              </>
            ) : (
              <>
                {t.hero.staticText.map(line => <span className={styles.translated} key={line}>{line}{" "}</span>)}
                <span className={`lion-roar ${styles.translated}`}><span className="lion-roar-text">{t.hero.cyclingWords[0]}</span></span>
              </>
            )}
          </h1>
        </div>
        <p className={`lion-description ${styles.description}`}>{t.hero.subtitle}</p>
        <div className={`lion-cta ${styles.action}`}><HeroSitePeek /></div>
        <div className={styles.proof}><TrustPlacement slot="hero" /></div>
      </div>
    </section>
  );
}
