'use client';

import { useEffect, useRef } from 'react';
import { cardHandoff } from './card-handoff';
import styles from './HexagonTransition.module.css';

const chapters = [
  ['seasonal', '[data-campaign-marquee]', 'light'],
  ['client-results', '#client-results', 'light'],
  ['process', '#process', 'dark'],
  ['closing-studio', '#closing-studio', 'light'],
  ['footer-compact', '#footer-compact', 'dark'],
] as const;

export default function ChapterHexagonTransitions() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const cardExit = document.querySelector<HTMLElement>('[data-card-exit]');
    const world = cardExit?.closest<HTMLElement>('[data-service-world]');
    const sections = chapters.flatMap(([id, selector, tone]) => {
      const element = document.querySelector(selector);
      return element ? [{ id, element, tone }] : [];
    });
    let frame = 0;
    let active = '';
    function sync() {
      frame = 0;
      if (!node) return;
      let id = '', tone = 'light', progress = 0;
      if (!reduced.matches && !document.hidden && document.documentElement.dataset.splashComplete === 'true') {
        const height = innerHeight;
        if (cardExit && world?.dataset.storyStatic === 'false') {
          const box = cardExit.getBoundingClientRect();
          if (box.top < height && box.bottom > 0) {
            const pose = cardHandoff(box.top, box.height, height).progress;
            if (pose > .815 && pose < .94) {
              id = 'cards-to-services';
              progress = (pose - .815) / .125;
            }
          }
        }
        if (!id) {
          let closest = Infinity;
          for (const section of sections) {
            const top = section.element.getBoundingClientRect().top / height;
            const distance = Math.abs(.52 - top);
            if (top < .18 || top > .86 || distance >= closest) continue;
            closest = distance;
            id = section.id;
            tone = section.tone;
            progress = (.86 - top) / .68;
          }
        }
      }
      if (id !== active) {
        active = id;
        node.dataset.hexagonChapter = id;
        node.style.visibility = id ? 'visible' : 'hidden';
        node.dataset.tone = tone;
      }
      if (id) {
        node.style.setProperty('--hex-scale', String(.23 + .86 * progress));
        node.style.setProperty('--hex-opacity', String(.46 * Math.sin(Math.PI * progress)));
      }
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(sync); };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('lionovart:splash-complete', schedule);
    window.addEventListener('lionovart:story-layout', schedule);
    document.addEventListener('visibilitychange', schedule);
    reduced.addEventListener('change', schedule);
    sync();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('lionovart:splash-complete', schedule);
      window.removeEventListener('lionovart:story-layout', schedule);
      document.removeEventListener('visibilitychange', schedule);
      reduced.removeEventListener('change', schedule);
    };
  }, []);

  return <div ref={ref} className={`${styles.stage} ${styles.viewport}`} aria-hidden="true">
    <div className={styles.shape} />
  </div>;
}
