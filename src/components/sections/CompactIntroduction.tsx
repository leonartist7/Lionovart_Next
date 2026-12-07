"use client";

import ThermalBackdrop from "@/components/ui/ThermalBackdrop";
import Image from "next/image";
import { ArrowDown } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { LiquidMetalButton } from "@/components/ui/liquid-metal-button";
import GoldThreads from "@/components/ui/GoldThreads";
import { useLanguage } from "@/contexts/LanguageContext";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import styles from "./CompactIntroduction.module.css";

const STAT_VALUES = ["15+", "10+", "100%"];

export default function CompactIntroduction({ embedded = false }: { embedded?: boolean }) {
  const { t, locale } = useLanguage();
  const fr = locale === "fr";
  const headingId = embedded ? "about-partnership-heading" : "innovation-heading";
  const tr = usePublicCopy();
  const copy = t.compactComparison;
  return (
    <section id={embedded ? undefined : "about"} data-about-content={embedded} aria-labelledby={headingId} className={styles.section} data-scroll-title-skip data-nav-surface="light">
      {!embedded && <><ThermalBackdrop /><GoldThreads /></>}
      <div className={styles.grid}>
        <div className={styles.copy}>
          <h2 id={headingId} className={styles.heading}>
            {embedded
              ? <>{locale === "en" ? "One Partnership" : tr("One partnership")}<span className={styles.legacy}>{tr("Designing your legacy")}</span></>
              : <>{copy.heading}<br /><span>{copy.headingAccent}</span></>}
          </h2>
          <p className={styles.description}>{tr("I’m Leonardo, founder and creative director of LIONOVART. I work with you directly, from the first conversation to the final details.")}</p>
          <p className={styles.description}>{tr("Before we talk about design, I take the time to understand what you’ve built, what matters to you and where you want to go. You deserve a brand that feels like you.")}</p>
          {embedded ? <div className={styles.actions}>
            <LiquidMetalButton href="/call" label={fr ? "Réserver" : "Book now"} width={144} height={46} shaderEnabled={false} />
            <a href="#client-experience" className={styles.results} data-sound-hover>
              {fr ? "Voir nos résultats" : "See our results"}<ArrowDown size={16} strokeWidth={1.5} aria-hidden="true" />
            </a>
          </div> : <Link href="/about#founder" className={styles.link} data-sound-hover>
            {tr("Get to know me")}<span aria-hidden="true">↗</span>
          </Link>}
          <dl className={styles.stats}>
            {copy.stats.map((label, index) => <div key={label}><dt>{label}</dt><dd>{STAT_VALUES[index]}</dd></div>)}
          </dl>
        </div>
        <figure className={styles.portrait}>
          <Image src="/images/Leon-Studioshot.avif" alt={tr("Leonardo, founder and creative director of LIONOVART")} width={1024} height={1024} sizes={embedded ? "(max-width: 919px) 104px, 256px" : "(max-width: 919px) 90vw, 42vw"} className={styles.portraitImage} />
          <figcaption>{tr("Leonardo / Founder & creative director")}</figcaption>
        </figure>
      </div>
    </section>
  );
}
