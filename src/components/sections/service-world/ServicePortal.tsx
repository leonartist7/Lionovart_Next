'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useGalleryHex } from '@/lib/gallery-hex';
import { polygonClip, polygonIris, polygonRim, previewShape, PREVIEW_SHAPES, SHAPE_PREVIEW_EVENT } from '@/lib/shape-preview';
import { ScenePortal, usePinnedScene } from './PinnedScene';
import { galleryLayout, galleryRingDiameter } from '../gallery-layout';
import { serviceGalleryHandoff } from '../service-gallery-handoff';
import styles from './ServicePortal.module.css';

const mix = (a: number, b: number, p: number) => a + (b - a) * p;

/** The gallery entrance appears as Services gives way to Selected Work. */
export default function ServicePortal() {
  const scene = usePinnedScene();
  const { locale } = useLanguage();
  const rotation = useGalleryHex() === 'flat' ? Math.PI / 6 : 0;
  const [origin, setOrigin] = useState<'center' | 'above' | 'below'>('below');
  const switchOrigin = () => setOrigin(value => value === 'center' ? 'above' : value === 'above' ? 'below' : 'center');
  const ring = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLButtonElement>(null), fill = useRef<HTMLSpanElement>(null);
  const invitation = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const target = scene?.target, node = ring.current;
    if (!target || !node) return;
    const world = target.closest('[data-service-world]');
    const gallery = world?.querySelector<HTMLElement>('[data-gallery-runway]');
    if (!gallery) return;
    let frame = 0, disposed = false, dirty = true, reads = 0;
    let geometry = { h: innerHeight, w: innerWidth, diameter: 1, top: 0 };
    const sync = () => {
      frame = 0;
      if (document.hidden) return;
      if (dirty) {
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
        const h = innerHeight, w = document.documentElement.clientWidth;
        const g = gallery.getBoundingClientRect();
        const layout = galleryLayout(innerWidth, h, w, rem);
        const diameter = galleryRingDiameter(layout);
        geometry = { h, w, diameter, top: scrollY + g.top };
        node.style.width = `${diameter}px`;
        node.dataset.geometryReads = String(++reads);
        dirty = false;
      }
      const { h, w, top } = geometry;
      const handoff = serviceGalleryHandoff(top-scrollY,h);
      const centered = origin === 'center', fromBelow = origin === 'below';
      const visible = handoff.progress > .23 && handoff.progress < .999;
      node.dataset.portalProgress = handoff.progress.toFixed(3);
      node.style.visibility = visible ? 'visible' : 'hidden';
      if (face.current) {
        const interactive = visible && handoff.progress >= .34 && handoff.progress < .60;
        face.current.disabled = !interactive;
        face.current.style.pointerEvents = interactive ? 'auto' : 'none';
      }
      if (!visible) {
        if (invitation.current) {
          invitation.current.style.visibility = 'hidden';
          invitation.current.setAttribute('aria-hidden', 'true');
        }
        return;
      }
      const lift = handoff.podiumLift;
      const shape = previewShape(document.documentElement.dataset.portalShape ?? null);
      const sides = shape ? PREVIEW_SHAPES[shape] : 0;
      const startY = centered ? h * .48 : h * (fromBelow ? .70 : .26);
      const y = mix(startY, h * .48, lift);
      node.style.transform = `translate3d(${w / 2}px,${y}px,0) translate(-50%,-50%)`;
      const entry = Math.min(1, (handoff.progress - .23) / .12);
      node.style.opacity = String(entry * entry * (3 - 2 * entry) * handoff.services);
      if (face.current) face.current.style.transform = `rotateX(${centered ? 0 : (fromBelow ? 1 : -1)*78*(1-handoff.podiumFace)}deg)`;
      if (fill.current) {
        const hole = handoff.portalOpen*72;
        fill.current.style.maskImage = sides || hole <= 0 ? 'none' : `radial-gradient(circle at 50% 50%,transparent ${hole}%,#000 ${hole+.45}%)`;
        fill.current.style.clipPath = sides && hole > 0 ? polygonIris(sides, hole, rotation) : '';
        fill.current.dataset.iris = handoff.portalOpen.toFixed(3);
      }
      if (invitation.current) {
        invitation.current.style.setProperty('--invitation-lead',String(handoff.step));
        invitation.current.style.setProperty('--invitation-work',String(handoff.title));
        const shown=Math.max(handoff.step,handoff.title)>.001;
        invitation.current.style.visibility=shown?'visible':'hidden';
        invitation.current.setAttribute('aria-hidden',String(!shown));
      }
    };
    const schedule = () => { if (!disposed && !frame) frame=requestAnimationFrame(sync); };
    const refresh = () => { dirty=true; schedule(); };
    const resize = new ResizeObserver(refresh);
    resize.observe(target); resize.observe(gallery); if(world)resize.observe(world);
    const mutations = new MutationObserver(refresh);
    if (world) mutations.observe(world,{childList:true,subtree:true});
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',refresh);
    window.addEventListener('lionovart:story-layout',refresh);
    window.addEventListener(SHAPE_PREVIEW_EVENT, schedule);
    world?.addEventListener('load',refresh,true);
    document.addEventListener('visibilitychange',schedule);
    void document.fonts.ready.then(refresh); sync();
    return () => {
      disposed=true;cancelAnimationFrame(frame);resize.disconnect();mutations.disconnect();
      window.removeEventListener('scroll',schedule);window.removeEventListener('resize',refresh);
      window.removeEventListener('lionovart:story-layout',refresh);world?.removeEventListener('load',refresh,true);
      document.removeEventListener('visibilitychange',schedule);
      window.removeEventListener(SHAPE_PREVIEW_EVENT, schedule);
    };
  },[scene?.target,origin,locale,rotation]);
  if (!scene?.target) return null;
  return <ScenePortal><div className={styles.space} data-service-portal data-scroll-title-skip style={{
    '--preview-portal-polygon': polygonClip(6, 50, 50, 50, '%', rotation),
    '--preview-portal-edge': polygonRim(6, 48.5, rotation),
  } as CSSProperties}>
    <div ref={ring} className={styles.carrier} data-service-podium data-disc-origin={origin}>
      <button ref={face} type="button" className={styles.ring} data-shape-portal-face onClick={switchOrigin}
        aria-label={locale==='fr'?'Changer l’entrée du portail':'Change the portal entrance'}>
        <span ref={fill} className={styles.fill} data-shape-portal-fill />
      </button>
    </div>
    <span ref={invitation} className={styles.invitation} data-gallery-title aria-hidden="true">
      <span className={styles.invitationLead} data-invitation-lead>{locale==='fr'?'Entrez dans l’univers':'Step inside'}</span>
      <span role="heading" aria-level={2} id="selected-work-heading" className={styles.invitationWork} data-invitation-work>{locale==='fr'?'de nos réalisations':'our selected work'}</span>
    </span>
  </div></ScenePortal>;
}
