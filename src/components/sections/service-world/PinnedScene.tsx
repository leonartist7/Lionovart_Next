'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { galleryProgress, galleryTravel, GALLERY_DEPTH_STEP } from '../gallery-journey';
import { galleryLayout } from '../gallery-layout';
import { cardHandoff } from '../card-handoff';
import { chapterOpacity } from '../chapter-dissolve';
import { serviceGalleryHandoff } from '../service-gallery-handoff';
import styles from './PinnedScene.module.css';
import { createSceneReveal } from './scene-reveal';
import { useStoryLayout } from './useStoryLayout';
import { LANDSCAPE_FILM_QUERY } from '../lion-journey/opening-layout';

type Chapter = { anchor: HTMLElement; surface: HTMLElement; onActive: (active: boolean) => void };
type Scene = { galleryDock: HTMLDivElement | null; setGalleryDock: (node: HTMLDivElement | null) => void; cardSlots: readonly (HTMLElement | null)[]; registerCardSlot: (index: number, slot: HTMLElement | null) => void; target: HTMLDivElement | null; staticLayout: boolean; naturalCards: boolean; register: (chapter: Chapter) => () => void };
const Context = createContext<Scene | null>(null);
export const usePinnedScene = () => useContext(Context);

function subscribeToOrientation(notify: () => void) {
  const query = window.matchMedia(LANDSCAPE_FILM_QUERY);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}

/** One physical viewport owns every visual chapter. Document anchors only measure travel. */
export default function PinnedScene({ children, environment }: { children: ReactNode; environment: ReactNode }) {
  const [galleryDock, setGalleryDock] = useState<HTMLDivElement | null>(null);
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  const [cardSlots, setCardSlots] = useState<readonly (HTMLElement | null)[]>([null, null, null]);
  const registerCardSlot = useCallback((index: number, slot: HTMLElement | null) => {
    setCardSlots(previous => {
      if (previous[index] === slot) return previous;
      const next = [...previous]; next[index] = slot; return next;
    });
  }, []);
  const targetRef = useRef<HTMLDivElement | null>(null);
  const mount = useCallback((node: HTMLDivElement | null) => { targetRef.current = node; setTarget(node); }, []);
  const { enabled, reason } = useStoryLayout(targetRef);
  const portrait = useSyncExternalStore(subscribeToOrientation, () => !matchMedia(LANDSCAPE_FILM_QUERY).matches, () => false);
  const naturalCards = enabled && portrait;
  const chapters = useRef(new Set<Chapter>());
  const scheduleRef = useRef(() => {});
  const register = useCallback((chapter: Chapter) => {
    chapters.current.add(chapter); scheduleRef.current();
    return () => { chapters.current.delete(chapter); scheduleRef.current(); };
  }, []);
  useEffect(() => {
    const root = targetRef.current?.closest<HTMLElement>('[data-service-world]');
    if (!root) return;
    root.dataset.storyStatic = String(!enabled);
    root.dataset.storyLayoutReason = reason;
    root.dataset.phoneCardsFlow = String(naturalCards);
    window.dispatchEvent(new Event('lionovart:story-layout'));
    return () => { delete root.dataset.storyStatic; delete root.dataset.storyLayoutReason; delete root.dataset.phoneCardsFlow; };
  }, [enabled, reason, naturalCards]);
  useEffect(() => {
    if (!enabled || !target) return;
    let frame = 0;
    const root = target.closest('[data-service-world]');
    const reveal = createSceneReveal(target);
    let dirty = true, reads = 0;
    let exitBounds: { top: number; height: number } | null = null;
    let naturalTop: number | undefined;
    let openingSurface: HTMLElement | null = null;
    let galleryBounds: { top: number; height: number } | null = null;
    let galleryCount = 0;
    let media: HTMLElement | null = null;
    let persistent = false;
    let gatherOffset = 0;
    const bounds = new Map<Chapter, { top: number; bottom: number }>();
    const activeStates = new WeakMap<HTMLElement, boolean>();
    // Runways stay in document flow. Read them together only when layout changes,
    // before any scene writes; native scroll then needs only cached coordinates.
    const measure = () => {
      dirty = false;
      const y = scrollY;
      const exit = root?.querySelector<HTMLElement>('[data-card-exit]')?.getBoundingClientRect();
      exitBounds = exit && !naturalCards ? { top: y + exit.top, height: exit.height } : null;
      const deck = naturalCards ? root?.querySelector('[data-mobile-card-flow]')?.getBoundingClientRect() : undefined;
      naturalTop = deck ? y + deck.top : undefined;
      openingSurface = target.querySelector('[data-scene-opening]');
      const gallery = root?.querySelector<HTMLElement>('[data-gallery-runway]')?.getBoundingClientRect();
      galleryBounds = gallery ? { top: y + gallery.top, height: gallery.height } : null;
      galleryCount = Number(target.querySelector<HTMLElement>('[data-gallery-stage]')?.dataset.galleryRows) || 0;
      bounds.clear();
      for (const chapter of chapters.current) {
        const box = chapter.anchor.getBoundingClientRect();
        bounds.set(chapter, { top: y + box.top, bottom: y + box.bottom });
      }
      const rootRem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const layout = galleryLayout(innerWidth, innerHeight, document.documentElement.clientWidth, rootRem);
      media = target.querySelector<HTMLElement>('[data-services-stage] [data-service-media]');
      persistent = !!media?.querySelector('[data-persistent-frames=true]');
      if (media && !persistent) {
        const frame = (media.querySelector('[data-position=center] [data-service-frame-target], [data-position=center] [data-screening-media]') ?? media).getBoundingClientRect();
        const previousY = Number.parseFloat(media.style.translate.split(' ')[1]) || 0;
        gatherOffset = layout.gatherY - (frame.y + frame.height / 2 - previousY);
      }
      target.dataset.geometryReads = String(++reads);
    };
    const sync = () => {
      frame = 0;
      if (dirty) measure();
      let current = 'opening';
      const y = scrollY;
      if (naturalTop !== undefined) {
        const exit = Math.max(0, Math.min(innerHeight, y + innerHeight - naturalTop));
        target.style.setProperty('--opening-flow-exit', `${-exit}px`);
        if (openingSurface) openingSurface.inert = exit >= innerHeight;
      }
      const opening = exitBounds ? cardHandoff(exitBounds.top - y, exitBounds.height, innerHeight) : null;
      const handoff = galleryBounds ? serviceGalleryHandoff(galleryBounds.top - y, innerHeight) : null;
      for (const registered of chapters.current) {
        const { surface, onActive } = registered;
        const cached = bounds.get(registered);
        if (!cached) continue;
        const top = cached.top - y, bottom = cached.bottom - y;
        const chapter = surface.dataset.sceneChapter;
        let opacity = chapterOpacity(top, bottom, innerHeight);
        if (chapter === 'interlude' && opening) opacity = opening.interlude;
        if (handoff && chapter === 'services') {
          // Media reveal owns the entrance; its field must not be multiplied
          // by the generic chapter fade. Copy/atmosphere have a separate gate.
          const entering = opening && opening.progress < 1;
          opacity = (entering ? Number(Math.max(opening.serviceReveal, opening.expertise) > 0) : chapterOpacity(top, Math.max(bottom, innerHeight), innerHeight)) * handoff.services;
          surface.style.setProperty('--service-gallery-copy', String(handoff.serviceCopy));
          surface.dataset.galleryGathering = String(handoff.progress > 0);
          surface.dataset.galleryOrbit = String(!persistent && handoff.progress > 0);
          surface.style.setProperty('--service-gallery-gather', String(handoff.gather));
          surface.style.setProperty('--service-gallery-rear', String(handoff.serviceRear));
          surface.style.setProperty('--service-gallery-release', String(handoff.spread));
          if (media && !persistent) {
            media.style.translate = `0 ${gatherOffset * handoff.gather}px`;
            media.style.removeProperty('scale');
          }
        }
        if (handoff && chapter === 'work') {
          opacity = Number(handoff.progress > 0) * chapterOpacity(Math.min(top, 0), bottom, innerHeight);
          surface.style.setProperty('--gallery-arrival-media', String(handoff.gallery));
          surface.dataset.galleryEntry = handoff.progress.toFixed(3);
        }
        const interactive = chapter === 'services' ? (!opening || opening.serviceCopy > .8) && (!handoff || handoff.progress < .04) : chapter === 'work' ? !handoff || handoff.spread > .99 : true;
        const active = opacity > .5 && interactive && !document.hidden;
        surface.style.opacity = String(opacity);
        surface.style.visibility = opacity > .001 ? 'visible' : 'hidden';
        surface.style.pointerEvents = active ? 'auto' : 'none';
        surface.inert = !active;
        surface.dataset.chapterActive = String(active);
        if (opacity > .5) current = surface.dataset.sceneChapter ?? current;
        // The carried service film keeps its original element and clock while
        // controls yield to the incoming chapter.
        const carrying = chapter === 'services' && !document.hidden && handoff && opening &&
          ((opening.serviceReveal > 0 && opening.progress < 1) ||
           (opening.progress >= 1 && handoff.progress > 0 && handoff.progress < .90));
        const playing = active || Boolean(carrying);
        if (activeStates.get(surface) !== playing) {
          activeStates.set(surface, playing); onActive(playing);
        }
      }
      const travel = galleryBounds && galleryCount > 1
        ? galleryTravel(galleryProgress(galleryBounds.top - y, galleryBounds.height, innerHeight), galleryCount) / GALLERY_DEPTH_STEP
        : 0;
      reveal.update(opening && opening.interlude < .995 ? opening.motionProgress : 0, handoff?.artwork ?? 0, travel, galleryCount);
      if (targetRef.current) targetRef.current.dataset.activeChapter = current;
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(sync); };
    const refreshGeometry = () => { dirty = true; schedule(); };
    scheduleRef.current = refreshGeometry;
    const resize = new ResizeObserver(refreshGeometry);
    const fitted = new ResizeObserver(refreshGeometry);
    let measured: Element | null = null;
    const refresh = () => {
      const next = target.querySelector('[data-services-stage] [data-position=center] [data-service-frame-target], [data-services-stage] [data-position=center] [data-screening-media]');
      refreshGeometry();
      if (next === measured) return;
      fitted.disconnect(); measured = next;
      if (measured) fitted.observe(measured);
      schedule();
    };
    const replacements = new MutationObserver(refresh);
    replacements.observe(target, { childList: true, subtree: true });
    refresh();
    // The viewport can resize with mobile browser chrome without changing the
    // svh runways or the world's flow height. Refresh cached scene geometry too.
    resize.observe(target);
    if (root) resize.observe(root);
    for (const { anchor } of chapters.current) resize.observe(anchor);
    const locale = new MutationObserver(refreshGeometry);
    locale.observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'style', 'class'] });
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', refreshGeometry);
    window.addEventListener('pageshow', refreshGeometry);
    window.addEventListener('lionovart:story-layout', refreshGeometry);
    document.addEventListener('load', refreshGeometry, true);
    document.addEventListener('visibilitychange', schedule);
    void document.fonts.ready.then(refreshGeometry); sync();
    return () => {
      reveal.dispose();
      target.style.removeProperty('--opening-flow-exit');
      if (openingSurface) openingSurface.inert = false;
      cancelAnimationFrame(frame); resize.disconnect(); fitted.disconnect(); replacements.disconnect(); locale.disconnect(); scheduleRef.current = () => {};
      window.removeEventListener('scroll', schedule); window.removeEventListener('resize', refreshGeometry);
      window.removeEventListener('pageshow', refreshGeometry); document.removeEventListener('visibilitychange', schedule);
      window.removeEventListener('lionovart:story-layout', refreshGeometry);
      document.removeEventListener('load', refreshGeometry, true);
    };
  }, [enabled, target, naturalCards]);
  const context = useMemo(() => ({ target: enabled ? target : null, staticLayout: !enabled, naturalCards, register, cardSlots, registerCardSlot, galleryDock, setGalleryDock }), [enabled, target, naturalCards, register, cardSlots, registerCardSlot, galleryDock]);
  return <Context.Provider value={context}>
    <div className={styles.viewport} data-pinned-scene data-pinned={enabled}>
      {environment}
      <div ref={mount} className={styles.layers} data-scene-layers data-natural-cards={naturalCards} />
    </div>
    <div className={styles.runways} data-scene-runways data-pinned={enabled}>{children}</div>
  </Context.Provider>;
}

/** React context follows the portal; visual surfaces share one containing block. */
export function ScenePortal({ children }: { children: ReactNode }) {
  const scene = usePinnedScene();
  return scene?.target ? createPortal(children, scene.target) : children;
}

