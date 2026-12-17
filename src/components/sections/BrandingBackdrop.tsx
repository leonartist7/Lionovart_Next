"use client";

import { motion, type MotionStyle } from "framer-motion";
import { useBrandingView } from "@/lib/branding-view";
import styles from "./BrandingBackdrop.module.css";

export default function BrandingBackdrop({ artwork, x, opacity }: {
  artwork: string;
  x?: MotionStyle["x"];
  opacity?: MotionStyle["opacity"];
}) {
  const view = useBrandingView();
  const source = (width: number) => artwork.replace("/image/upload/", `/image/upload/f_auto,q_auto,c_limit,w_${width}/`);
  return <motion.div aria-hidden="true" className={styles.layer} data-branding-background={view}
    style={{ x, opacity }}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={source(800)} srcSet={`${source(480)} 480w, ${source(800)} 800w, ${source(1200)} 1200w`}
      sizes="(max-width: 767px) 70vw, 55vw" alt="" loading="lazy" decoding="async" />
  </motion.div>;
}
