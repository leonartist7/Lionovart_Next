'use client';
import { useEffect, useRef } from 'react';
import ThermalBackdrop from '@/components/ui/ThermalBackdrop';
import { polygonClip, previewShape, PREVIEW_SHAPES, SHAPE_PREVIEW_EVENT } from '@/lib/shape-preview';
import CompactIntroduction from './CompactIntroduction';
import styles from './ScreeningRoom.module.css';

/** The studio introduction returns to document flow after the gallery. */
export default function AboutScene() {
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = section.current;
    if (!node) return;
    const preference = matchMedia('(prefers-reduced-motion: reduce), (max-height:560px)');
    let frame = 0;
    const sync = () => {
      frame = 0;
      const animated = !preference.matches && document.querySelector<HTMLElement>('[data-service-world]')?.dataset.storyStatic === 'false';
      node.dataset.aboutReveal = String(animated);
      if (!animated) { node.dataset.aboutTransitioning='false'; node.style.removeProperty('clip-path'); node.style.removeProperty('--about-content-y'); node.inert=false; return; }
      const r = node.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (innerHeight - r.top) / innerHeight));
      const eased = p * p * (3 - 2 * p);
      // Opacity alone leaves the viewport-following pseudo-element in scrollable
      // overflow. Once unclipped, that invisible circle can grow the document
      // past the footer on every scroll. Generate it only during the aperture.
      node.dataset.aboutTransitioning = String(p > .01 && p < .999);
      const radius = Math.hypot(innerWidth, innerHeight) * .72 * eased;
      const centerY = innerHeight * .5 - r.top;
      const shape = previewShape(document.documentElement.dataset.shapePreview ?? null);
      const sides = shape ? PREVIEW_SHAPES[shape] : 0;
      node.style.clipPath = p >= .999 ? 'none' : sides
        ? polygonClip(sides, radius, r.width / 2, centerY, 'px')
        : `circle(${radius}px at 50% ${centerY}px)`;
      node.style.setProperty('--about-opening-diameter', `${radius * 2}px`);
      node.style.setProperty('--about-opening-y', `${centerY}px`);
      node.style.setProperty('--about-content-y', `${-Math.max(0,r.top)}px`);
      node.style.setProperty('--about-edge-opacity', p > .01 && p < .999 ? '1' : '0');
      node.dataset.aboutProgress = p.toFixed(3);
      node.inert = p < .03;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(sync); };
    window.addEventListener('scroll', schedule, { passive:true });
    window.addEventListener('resize', schedule);
    window.addEventListener(SHAPE_PREVIEW_EVENT, schedule);
    window.addEventListener('lionovart:story-layout', schedule);
    preference.addEventListener('change', schedule); sync();
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); window.removeEventListener(SHAPE_PREVIEW_EVENT, schedule); window.removeEventListener('lionovart:story-layout', schedule); preference.removeEventListener('change', schedule); node.inert=false; };
  }, []);
  return <section ref={section} id="about" tabIndex={-1} aria-labelledby="about-partnership-heading" className={styles.aboutRunway} data-about-runway
    data-nova-section="about" data-nav-surface="light" data-scroll-title-skip>
    <div id="partnership" className={styles.aboutStage} data-about-stage>
      <ThermalBackdrop scene="about" />
      <CompactIntroduction embedded />
    </div>
  </section>;
}
