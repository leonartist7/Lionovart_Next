"use client";
import ThermalBackdrop from "@/components/ui/ThermalBackdrop";
import { usePreviewShape } from "@/components/ui/ShapePreview";
import { selectPreviewShape } from "@/lib/shape-preview";
import { useEffect, useRef, useState } from "react";
import HeroCanvasRipple from "./HeroCanvasRipple";
import HeroMatrix, { type MatrixTheme } from "./HeroMatrix";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import styles from "./HeroTop.module.css";
import HeroSitePeek from "@/components/ui/HeroSitePeek";
import TrustPlacement from "./TrustPlacement";
import { useLanguage } from "@/contexts/LanguageContext";
import { useLionJourney } from "./lion-journey/LionJourney";
import HeroRoar3D from "./hero-background/HeroRoar3D";

export default function HeroTop() {
  const [theme, setTheme] = useState<MatrixTheme>("red");
  const logoShape = usePreviewShape();
  const shape = logoShape === "original" ? "dots" : logoShape;
  const [finish, setFinish] = useState("cobalt");
  const tr = usePublicCopy();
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
    <section ref={mounted} className={`lion-hero ${styles.hero}`} aria-labelledby="hero-heading" data-theme={theme} data-finish={finish}>
      <ThermalBackdrop scene="hero" />
      <HeroMatrix className={styles.matrix} theme={theme} shape={shape} />
      <HeroCanvasRipple />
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
        <p className={`lion-description ${styles.description}`}>{t.hero.subtitle}</p>
        <div className={`lion-cta ${styles.action}`}><HeroSitePeek /></div>
        <div className={styles.proof}><TrustPlacement slot="hero" /></div>
        <details className={styles.controls}>
          <summary>{tr("Scene settings")}</summary>
          <div className={styles.options}>
            <label>{tr("Pattern")}
              <select value={shape === "dots" ? "dots" : "hexagon"}
                onChange={e => selectPreviewShape(e.target.value === "dots" ? "original" : "hexagon")}>
                <option value="dots">{tr("Dots")}</option><option value="hexagon">{tr("Hexagons")}</option>
              </select>
            </label>
            <label>{tr("Lighting")}
              <select value={theme} onChange={e => setTheme(e.target.value as MatrixTheme)}>
                <option value="red">{tr("Concave red")}</option><option value="hybrid">{tr("Beam + concave")}</option><option value="blue">{tr("Concave blue")}</option>
              </select>
            </label>
            <label>{tr("Button finish")}
              <select value={finish} onChange={e => setFinish(e.target.value)}>
                <option value="cobalt">{tr("Royal cobalt")}</option><option value="cyan">{tr("Ice cyan")}</option>
                <option value="emerald">{tr("Emerald")}</option><option value="gold">{tr("Gold")}</option><option value="crimson">{tr("Crimson")}</option>
              </select>
            </label>
          </div>
        </details>
      </div>
    </section>
  );
}
