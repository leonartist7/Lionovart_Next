"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import { useDecorativeMotion } from "@/hooks/useDecorativeMotion";
import { useInView } from "framer-motion";

import { usePinnedScene } from './service-world/PinnedScene';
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

const WIDE_TEASER = "/images/hero_img/studio-teaser-wide.gif";
const PHONE_TEASER = "/images/hero_img/studio-teaser-portrait.gif";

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

function ReadingCards({ editorial }: { editorial: boolean }) {
  const tr = usePublicCopy();
  const section = useRef<HTMLDivElement>(null);
  const visible = useInView(section);
  const { running } = useDecorativeMotion(visible);

  useEffect(() => {
    if (!editorial || !section.current) return;
    const treatment = new URLSearchParams(location.search).get("cardsLight");
    if (treatment === "right" || treatment === "off") section.current.dataset.cardsLight = treatment;
  }, [editorial]);

  return <div ref={section} className={editorial ? styles.cardSection : undefined}
    data-opening-benefits data-studio-cards={editorial ? "" : undefined} data-cards-motion={running}>
    {editorial && <>
      <span className={styles.anchor} id="imagine" aria-hidden="true" />
      <span className={styles.anchor} id="problems" aria-hidden="true" />
      <div className={styles.atmosphere} aria-hidden="true" />
    </>}
    <div className={styles.cards}>
      {CARDS.map((card, index) => <BenefitCard key={card.code} item={IMAGINE_BENEFITS[index]} index={index}
        artwork={card.image} code={card.code} serviceTitle={tr(editorial && index === 0 ? "Branding" : card.title)}
        accent={editorial ? undefined : tr(card.accent)} floatingArtwork={editorial ? FLOATING_ART[index] : undefined} flow />)}
    </div>
  </div>;
}

export default function WhatWeDo({ pinned = false, inFlow = false }: { pinned?: boolean; inFlow?: boolean }) {
  const tr = usePublicCopy();
  const journey = useLionJourney();
  const scene = usePinnedScene();
  const readingFlow = inFlow || scene?.staticLayout;
  return (
    <section id="opening-work" data-nova-section="what-we-do" className={`${journey ? "opening-work" : "bg-bg-dark"}${pinned ? " opening-work-pinned" : ""} text-white`}>
      {readingFlow ? <>
        <div id={inFlow ? "what-we-build" : undefined} className={styles.flow} data-opening-static>
          <ReadingFilm />
          <TrustPlacement slot="video" />
          {!inFlow && <ReadingCards editorial={false} />}
        </div>
        {inFlow && <ReadingCards editorial />}
      </> : <DisciplineSplit3D cards={CARDS.map(card => ({ ...card, title: tr(card.title), accent: tr(card.accent), body: tr(card.body) }))} video={SPLIT_VIDEO} mobileVideo={MOBILE_VIDEO}
        mobileVideoFallback={SPLIT_VIDEO}
        poster={VIDEO_POSTER} mobilePoster={MOBILE_VIDEO_POSTER} teaser={WIDE_TEASER} mobileTeaser={PHONE_TEASER} pinned={pinned} />}
      {!pinned && !inFlow && <div className="opening-proof-stage"><OpeningProof /></div>}
    </section>
  );
}
