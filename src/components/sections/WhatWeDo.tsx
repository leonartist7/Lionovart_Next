"use client";

import { useRef, useSyncExternalStore } from "react";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import { useInView, useScroll, useTransform } from "framer-motion";
import { useDecorativeMotion } from "@/hooks/useDecorativeMotion";
import studioStyles from "./what-we-do/DisciplineSplit3D.module.css";

import { usePinnedScene } from './service-world/PinnedScene';
import BrandingBackdrop from "./BrandingBackdrop";
import { BenefitCard } from './PawRevealStack';
import { FLOATING_ART, IMAGINE_BENEFITS } from './imagine-benefits';
import { LANDSCAPE_FILM_QUERY } from './lion-journey/opening-layout';
import styles from './OpeningReadingFlow.module.css';
import TrustPlacement from "./TrustPlacement";
import OpeningProof from "./OpeningProof";
import StudioFilmMedia from "./StudioFilmMedia";
import DisciplineSplit3D from "@/components/sections/what-we-do/DisciplineSplit3D";
import { useLionJourney } from "./lion-journey/LionJourney";

// Deliver the native Cloudinary masters. A larger resize cannot recover detail.
const SPLIT_VIDEO = "https://res.cloudinary.com/dgio9uutc/video/upload/v1790992779/Demo_hero.mp4";
const MOBILE_VIDEO = "https://res.cloudinary.com/dgio9uutc/video/upload/v1791007250/hero_demo_mobile.mp4";
const VIDEO_POSTER = "https://res.cloudinary.com/dgio9uutc/video/upload/so_0,f_jpg,q_90/v1790992779/Demo_hero.jpg";
const MOBILE_VIDEO_POSTER = "https://res.cloudinary.com/dgio9uutc/video/upload/so_0,f_jpg,q_90/v1791007250/hero_demo_mobile.jpg";

const CARDS = [
  {
    code: "LION",
    image: "https://res.cloudinary.com/dgio9uutc/image/upload/v1791409295/creation_3698238123_oymdbn.avif",
    title: "Brand strategy & identity",
    accent: "Lead with confidence.",
    body: "Positioning. Brand worlds. Growth.",
  },
  {
    code: "NOVA",
    image: "https://res.cloudinary.com/dgio9uutc/image/upload/v1791409295/creation_3698238146_ab9jkb.avif",
    title: "AI & smart systems",
    accent: "Move with innovation.",
    body: "AI platforms. Agents. Automation.",
  },
  {
    code: "ART",
    image: "https://res.cloudinary.com/dgio9uutc/image/upload/v1791409295/creation_3698238136_nyezzc.avif",
    title: "Content & digital experiences",
    accent: "Direct with emotion.",
    body: "Campaigns. Film. Websites & apps.",
  },
];

function subscribeFilmLayout(notify: () => void) {
  const query = window.matchMedia(LANDSCAPE_FILM_QUERY);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

function ReadingFilm() {
  const host = useRef<HTMLDivElement>(null);
  const visible = useInView(host);
  const landscape = useSyncExternalStore(subscribeFilmLayout,
    () => window.matchMedia(LANDSCAPE_FILM_QUERY).matches, () => false);
  return <div ref={host} className={styles.film} data-opening-film-static>
    <StudioFilmMedia source={landscape ? SPLIT_VIDEO : MOBILE_VIDEO}
      fallback={landscape ? undefined : SPLIT_VIDEO}
      poster={landscape ? VIDEO_POSTER : MOBILE_VIDEO_POSTER} active={visible} />
  </div>;
}

function useStudioCards() {
  const tr = usePublicCopy();
  return CARDS.map((card, index) => ({ ...card, title: tr(index === 0 ? "Branding" : card.title),
    accent: index === 0 ? undefined : tr(card.accent), body: tr(card.body) }));
}

export function MobileStudioCards() {
  const cards = useStudioCards();
  const section = useRef<HTMLDivElement>(null);
  const visible = useInView(section);
  const { running, available } = useDecorativeMotion(visible);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start end", "center center"] });
  const x = useTransform(scrollYProgress, [0, 1], ["64%", "0%"]);
  const opacity = useTransform(scrollYProgress, [0, .75], [0, 1]);
  return <div ref={section} className={styles.mobileDeck} data-mobile-card-flow data-opening-benefits data-nav-surface="dark" data-lenis-prevent>
    <BrandingBackdrop artwork={cards[0].image} x={available ? x : 0} opacity={available ? opacity : 1} />
    <div className={studioStyles.studioDots} data-studio-dots data-dots-running={running} aria-hidden="true" />
    <div className={styles.mobileCards}>
      {cards.map((card, index) => <BenefitCard key={card.code} item={IMAGINE_BENEFITS[index]} index={index}
        artwork={card.image} code={card.code} serviceTitle={card.title} accent={card.accent}
        studioFace floatingArtwork={FLOATING_ART[index]} />)}
    </div>
  </div>;
}

export default function WhatWeDo({ pinned = false }: { pinned?: boolean }) {
  const journey = useLionJourney();
  const scene = usePinnedScene();
  const readingFlow = scene?.staticLayout ?? false;
  const cards = useStudioCards();
  return (
    <section id="opening-work" data-nova-section="what-we-do" className={`${journey ? "opening-work" : "bg-bg-dark"}${pinned ? " opening-work-pinned" : ""} text-white`}>
      {readingFlow ? <div className={styles.flow} data-opening-static>
        <ReadingFilm />
        <TrustPlacement slot="video" />
        <div className={styles.cardsBackdrop}>
          <BrandingBackdrop artwork={cards[0].image} />
          <div className={styles.cards} data-opening-benefits>
          {cards.map((card, index) => <BenefitCard key={card.code} item={IMAGINE_BENEFITS[index]} index={index}
            artwork={card.image} code={card.code} serviceTitle={card.title} accent={card.accent}
            studioFace flow floatingArtwork={FLOATING_ART[index]} />)}
          </div>
        </div>
      </div> : <DisciplineSplit3D cards={cards} video={SPLIT_VIDEO} mobileVideo={MOBILE_VIDEO}
        mobileVideoFallback={SPLIT_VIDEO} poster={VIDEO_POSTER} mobilePoster={MOBILE_VIDEO_POSTER} pinned={pinned} filmOnly={scene?.naturalCards} />}
      {!pinned && <div className="opening-proof-stage"><OpeningProof /></div>}
    </section>
  );
}
