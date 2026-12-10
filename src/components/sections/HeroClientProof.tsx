"use client";
/* eslint-disable @next/next/no-img-element */
import styles from "./HeroClientProof.module.css";
import { useLanguage } from "@/contexts/LanguageContext";

const FACES = [
  "Jess-Beautysalon-W",
  "Marc-Cardealer-M",
  "Team2025",
  "Pablo-hotel-M",
  "Maya-Flowerstore-W",
];
const ASSETS = "https://res.cloudinary.com/dgio9uutc/image/upload/";

export default function HeroClientProof({ linked = true, compact = false }: { linked?: boolean; compact?: boolean }) {
  const { t } = useLanguage();
  const title = t.hero.badges.experience;
  const Tag = linked ? "a" : "div";
  return (
    <Tag data-client-experience-rating className={styles.proof} data-compact={compact || undefined} href={linked ? "#client-experience" : undefined} aria-label={title.join(" ")}>
      <img className={styles.laurel} src={`${ASSETS}v1787020265/Laurel-L_vxtg55.webp`} alt="" width={52} height={130} />
      <span className={styles.rating}>
        <span className={styles.stars} aria-hidden="true">
          {[0, 1, 2, 3, 4].map(i => <img key={i} src={`${ASSETS}v1787020126/Golden_Beveled_Star_Icon_wwcwek.webp`} alt="" width={27} height={27} />)}
        </span>
        <span className={styles.faces} aria-hidden="true">
          {FACES.map(face => <img key={face} src={`/images/Testimonials/hero-avatars/${face}.webp`} alt="" width={32} height={32} />)}
        </span>
        <span className={styles.title}>{title.map(line => <span key={line}>{line}</span>)}</span>
      </span>
      <img className={styles.laurel} src={`${ASSETS}v1787020265/Laurel-R_kj7isz.webp`} alt="" width={52} height={130} />
    </Tag>
  );
}
