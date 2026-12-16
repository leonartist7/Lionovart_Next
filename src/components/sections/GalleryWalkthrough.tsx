'use client';

import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform, type MotionValue } from 'framer-motion';
import { createPortal } from 'react-dom';
import Image from 'next/image';
import { useLenis } from 'lenis/react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { useSaveData } from '@/hooks/useSaveData';
import { useDissolveStage } from '@/hooks/useDissolveStage';
import { useLanguage } from '@/contexts/LanguageContext';
import { usePublicCopy } from '@/hooks/usePublicCopy';
import { useGalleryHex } from '@/lib/gallery-hex';
import { polygonClip, polygonVertices } from '@/lib/shape-preview';
import { ScenePortal, usePinnedScene } from './service-world/PinnedScene';
import { prepareScreeningPosters, ScreeningMedia } from './ScreeningMedia';
import { GALLERY_SERVICE_LABELS, type GalleryWork } from './selected-work/gallery';
import { galleryLayout, galleryRingDiameter } from './gallery-layout';
import { doorwayTitleOpacity, serviceGalleryHandoff } from './service-gallery-handoff';
import { galleryCardPose, galleryGlassTurn, galleryDeparture, galleryProjectProgress, galleryProgress, galleryScrollSpan, galleryTravel, galleryRunwayScreens, galleryStepTarget, galleryNavigationDuration, galleryNavigationEase, GALLERY_DEPTH_STEP } from './gallery-journey';
import { syncGalleryLighting } from './gallery-palette';
import styles from './GalleryWalkthrough.module.css';

function WorkTags({ work }: { work: GalleryWork }) {
  const tr = usePublicCopy();
  return <span className={styles.projectTags} data-work-tags>
    {work.services.filter(id => id !== 'motion').map(id => <span key={id}>{tr(GALLERY_SERVICE_LABELS[id] ?? id)}</span>)}
  </span>;
}

const subscribeCapacity = () => () => {};
const constrainedCapacity = () => {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2 || !!memory && memory <= 2;
};
const serverCapacity = () => false;

function GalleryPanel({ work, index, count, progress, entry, active, current, selected, onSelect }: {
  work: GalleryWork; index: number; count: number; progress: MotionValue<number>; entry: MotionValue<number>;
  active: boolean; current: boolean; selected: boolean; onSelect: (slug: string) => void;
}) {
  const reduce = useReducedMotion();
  const saveData = useSaveData();
  const constrained = useSyncExternalStore(subscribeCapacity, constrainedCapacity, serverCapacity);
  const conservePlayback = reduce || saveData || constrained;
  const pose = useTransform(progress, p => galleryCardPose(p, index, count));
  const opacity = useTransform(pose, p => p.opacity * p.reveal);
  const visibility = useTransform(pose, p => p.visible ? 'visible' : 'hidden');
  const caption = useTransform(() => pose.get().caption * entry.get());
  const [readable, setReadable] = useState(() => pose.get().caption > .5);
  const wasReadable=useRef(readable);
  const [playing, setPlaying] = useState(() => pose.get().playing);
  const wasPlaying = useRef(playing);
  // Subscribe to the numeric input. An object-valued pose can emit during React render.
  useMotionValueEvent(progress, 'change', p => {
    const next = galleryCardPose(p, index, count);
    const nowReadable=next.caption>.5;
    if(nowReadable!==wasReadable.current){wasReadable.current=nowReadable;setReadable(nowReadable);}
    if (next.playing !== wasPlaying.current) { wasPlaying.current = next.playing; setPlaying(next.playing); }
  });
  const interactive = active && current && readable;
  return <motion.div className={styles.panel} data-gallery-panel data-gallery-index={index} data-gallery-project={work.slug} data-focused={selected}
    style={{ opacity, visibility, zIndex: index + 1 }} inert={!interactive} aria-hidden={!interactive}>
    <button type="button" className={styles.project} onClick={event => { event.stopPropagation(); event.currentTarget.focus({ preventScroll: true }); onSelect(work.slug); }}
      aria-label={`Focus work: ${work.name}`} aria-pressed={selected}>
      <div className={styles.screen} data-gallery-artwork>
        <ScreeningMedia asset={work} active={active && playing && (!conservePlayback || current)} retainFrame label={false} />
      </div>
      <motion.span className={styles.projectCaption} style={{ opacity: caption }}><WorkTags work={work} /></motion.span>
    </button>
  </motion.div>;
}

const HEXAGON = polygonVertices(6, 48).map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
const GALLERY_HEX = {
  vertical: polygonClip(6),
  flat: polygonClip(6, 50, 50, 50, '%', Math.PI / 6),
};

function GalleryRing({ layer, count, travel }: { layer: number; count: number; travel: MotionValue<number> }) {
  const tint = useId();
  const transform = useTransform(travel, value => {
    const { rotation, tilt } = galleryGlassTurn(value, count, layer);
    return `rotateY(calc(var(--glass-yaw) * ${tilt})) rotateZ(calc(var(--gallery-hex-angle, 0deg) + ${rotation}deg))`;
  });
  return (
    <motion.svg className={styles.glassRing} data-gallery-ring={layer} viewBox="0 0 100 100"
      aria-hidden="true" focusable="false" style={{ transform }}>
      <defs>
        <linearGradient id={tint} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0" stopColor="#9b8161" />
          <stop offset=".31" stopColor="#fff8e9" />
          <stop offset=".57" stopColor="#aa906d" />
          <stop offset=".78" stopColor="#e0cba9" />
          <stop offset="1" stopColor="#9a7d61" />
        </linearGradient>
      </defs>
      <polygon points={HEXAGON} stroke={`url(#${tint})`} strokeWidth="1.55" vectorEffect="non-scaling-stroke" />
      <polygon points={HEXAGON} className={styles.glassHighlight} strokeWidth=".65" vectorEffect="non-scaling-stroke" />
    </motion.svg>
  );
}

function ProjectPreview({ work, direction, fr, onOpen }: {
  work: GalleryWork; direction: 'previous' | 'next'; fr: boolean; onOpen: () => void;
}) {
  const label = direction === 'previous'
    ? (fr ? 'Projet précédent' : 'Previous project')
    : (fr ? 'Projet suivant' : 'Next project');
  return <button type="button" className={styles.projectPreview} data-gallery-preview={direction}
    aria-label={`${label}: ${work.name}`} title={work.name}
    onClick={event => { event.stopPropagation(); onOpen(); }}>
    <span className={styles.previewHex}>
      <span className={styles.previewCrop}>
        <Image src={work.poster} alt="" fill sizes="(max-width: 1024px) 96px, 128px" loading="lazy" />
      </span>
    </span>
    <span className={styles.previewName}>{work.name}</span>
  </button>;
}

/** Scroll moves the exhibits through one stationary viewport, and hands off to the studio introduction. */
export default function GalleryWalkthrough({ projects, servicesCurves }: {
  projects: readonly GalleryWork[]; servicesCurves: boolean;
}) {
  const scene = usePinnedScene();
  const lenis = useLenis();
  const orientation = useGalleryHex();
  const { locale } = useLanguage(); const fr = locale === 'fr';
  const tr = usePublicCopy();
  const { runway, stage, active } = useDissolveStage();
  const progress = useMotionValue(0);
  const entry = useMotionValue(0), arrivalProgress = useMotionValue(0);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const currentProject = useRef(0);
  const readingAnchor = useRef<{ projectIndex: number; slug: string | null; focus: boolean } | null>(null);
  const navigation = useRef({ ticket: 0, target: null as number | null });
  const [requested, setRequested] = useState<number | null>(null);
  const [previewError, setPreviewError] = useState(false);
  const onSelect = (slug: string) => setSelectedSlug(current => current === slug ? null : slug);
  const [projectIndex, setProjectIndex] = useState(0), [walking, setWalking] = useState(true);
  const projectCount = Math.max(1, projects.length);
  const pinned = !!scene?.target;
  const travel = useTransform(progress, value => galleryTravel(value, projectCount) / GALLERY_DEPTH_STEP);
  useEffect(() => {
    if (!pinned || !active) return;
    const adjacent = [projects[projectIndex - 1], projects[projectIndex + 1]].filter(Boolean);
    void prepareScreeningPosters(adjacent).catch(() => undefined);
  }, [pinned, active, projectIndex, projects]);
  const sharedPortal = !!scene?.target?.closest('[data-world-mode="media"]');
  const titleOpacity = useTransform(() => doorwayTitleOpacity(arrivalProgress.get()));
  const roomOpacity = useTransform(arrivalProgress, [.48, 1], [0, 1]);
  const dockHost = scene?.galleryDock?.closest<HTMLElement>('[data-services-work-navigation]') ?? null;
  useEffect(() => {
    const surface = stage.current;
    if (!pinned || !surface) return;
    return syncGalleryLighting(surface, dockHost, travel, projectCount);
  }, [pinned, stage, dockHost, travel, projectCount]);
  const navOpacity = useTransform(() => galleryDeparture(progress.get(), projectCount) * entry.get());
  const canNavigate = useRef(true);
  useMotionValueEvent(progress, 'change', p => {
    const nextProject = Math.min(projectCount - 1, Math.max(0, Math.floor(galleryTravel(p, projectCount) / GALLERY_DEPTH_STEP)));
    if (currentProject.current !== nextProject) {
      currentProject.current = nextProject;
      setProjectIndex(nextProject);
      setSelectedSlug(null);
    }
    const next = galleryDeparture(p, projectCount) > .1;
    if (next !== canNavigate.current) {
      canNavigate.current = next;
      setWalking(next);
      if (!next) setSelectedSlug(null);
    }
  });
  useEffect(() => {
    const anchor=runway.current,surface=stage.current;
    if(!anchor||!surface)return;
    const world=anchor.closest('[data-service-world]');
    let frame=0,dirty=true,reads=0,docTop=0,runwayHeight=1;
    const measure=()=>{
      const box=anchor.getBoundingClientRect();
      const rem=parseFloat(getComputedStyle(document.documentElement).fontSize)||16;
      const layout=galleryLayout(innerWidth,innerHeight,document.documentElement.clientWidth,rem);
      const captions=[...surface.querySelectorAll<HTMLElement>('[data-work-tags]')];
      const captionHeight=Math.max(layout.captionAllowance,...captions.map(node=>node.offsetHeight));
      // Complete all reads before any style write. No animated media box is observed.
      docTop=scrollY+box.top;runwayHeight=box.height;
      surface.style.setProperty('--gallery-ring-size',`${galleryRingDiameter(layout,captionHeight)}px`);
      surface.style.setProperty('--gallery-caption-width',`${layout.captionWidth}px`);
      surface.style.setProperty('--gallery-panel-top',`${layout.panelTop}%`);
      surface.style.setProperty('--gallery-panel-width',`${layout.panelWidth}px`);
      surface.style.setProperty('--gallery-art-half-height', `${layout.panelHeight / 2}px`);
      surface.style.setProperty('--gallery-caption-height', `${captionHeight}px`);
      surface.style.setProperty('--gallery-preview-size', `${layout.previewSize}px`);
      surface.dataset.galleryAxis=layout.vertical?'vertical':'horizontal';
      surface.dataset.galleryCompact=String(layout.compact);
      surface.dataset.geometryReads=String(++reads);
      dirty=false;
    };
    const sync=()=>{
      frame=0;if(document.hidden)return;
      if(dirty)measure();
      const top=docTop-scrollY;
      const value=pinned?galleryProgress(top,runwayHeight,innerHeight):0;
      const arrival=serviceGalleryHandoff(top,innerHeight);
      entry.set(pinned ? arrival.spread : 1);
      arrivalProgress.set(pinned?arrival.progress:0);
      surface.dataset.galleryJourney = value.toFixed(3);
      progress.set(value);
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(sync);};
    const refresh=()=>{dirty=true;schedule();};
    const resize=new ResizeObserver(refresh);resize.observe(anchor);if(world)resize.observe(world);
    if(scene?.target)resize.observe(scene.target);
    let measured:Element[]=[];
    const captions=new ResizeObserver(refresh);
    const replacements=new MutationObserver(()=>{
      const next=[...surface.querySelectorAll('[data-work-tags]')];
      if(next.length!==measured.length||next.some((node,index)=>node!==measured[index])){
        captions.disconnect();measured=next;measured.forEach(node=>captions.observe(node));
      }
      refresh();
    });
    replacements.observe(surface,{childList:true,subtree:true});
    window.addEventListener('scroll',schedule,{passive:true});
    window.addEventListener('resize',refresh);window.addEventListener('lionovart:story-layout',refresh);
    world?.addEventListener('load',refresh,true);world?.addEventListener('loadedmetadata',refresh,true);
    void document.fonts.ready.then(refresh);sync();
    return()=>{cancelAnimationFrame(frame);resize.disconnect();captions.disconnect();replacements.disconnect();
      window.removeEventListener('scroll',schedule);window.removeEventListener('resize',refresh);
      window.removeEventListener('lionovart:story-layout',refresh);
      world?.removeEventListener('load',refresh,true);world?.removeEventListener('loadedmetadata',refresh,true);};
  },[pinned,locale,projectCount,progress,entry,arrivalProgress,runway,scene?.target,stage]);

  // Snapshot the reading identity before the shared scene changes DOM owners.
  useEffect(() => {
    const remember = () => {
      const surface = stage.current;
      if (!surface) return;
      const bounds = runway.current?.getBoundingClientRect();
      if (!bounds || bounds.top > innerHeight * .2 || bounds.bottom < 0) return;
      if (pinned && surface.dataset.chapterActive !== 'true') return;
      const cards = [...surface.querySelectorAll<HTMLElement>('[data-static-project]')];
      const visible = cards.find(card => { const box = card.getBoundingClientRect(); return box.bottom > innerHeight * .2 && box.top < innerHeight; });
      if (!pinned && !visible) return;
      const index = pinned ? currentProject.current : cards.indexOf(visible!);
      readingAnchor.current = { projectIndex: index, slug: selectedSlug ?? projects[index]?.slug ?? null,
        focus: surface.contains(document.activeElement) };
    };
    window.addEventListener('lionovart:story-layout-will-change', remember);
    return () => window.removeEventListener('lionovart:story-layout-will-change', remember);
  }, [pinned, selectedSlug, projects, runway, stage]);

  useEffect(() => {
    const remembered = readingAnchor.current;
    readingAnchor.current = null;
    // Only an explicit gallery bookmark or anchor owns restoration.
    if (!remembered && location.hash !== '#selected-work') return;
    let frame = 0;
    const land = () => { frame = requestAnimationFrame(() => {
      const anchor = runway.current; if (!anchor) return;
      const box = anchor.getBoundingClientRect();
      const offset = pinned && remembered ? galleryScrollSpan(box.height, innerHeight) * galleryProjectProgress(remembered.projectIndex, projectCount)
        : pinned ? -innerHeight * .52 : 0;
      const project = remembered?.slug ? [...(stage.current?.querySelectorAll<HTMLElement>('[data-static-project], [data-gallery-project]') ?? [])].find(node => (node.dataset.staticProject ?? node.dataset.galleryProject) === remembered.slug) : null;
      const headingSpace = 6 * (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
      const target = !pinned && project ? scrollY + project.getBoundingClientRect().top - headingSpace : scrollY + box.top + offset;
      if (lenis) lenis.scrollTo(target, { immediate: true, force: true, userData: { navigation: true } });
      else window.scrollTo({ top: target, behavior: 'instant' });
      if (remembered?.focus) {
        frame = requestAnimationFrame(() => {
          const equivalent = project?.matches('button') ? project : project?.querySelector<HTMLButtonElement>('button');
          if (equivalent && !equivalent.closest('[inert]')) equivalent.focus({ preventScroll: true });
        });
      }
    }); };
    if (document.documentElement.dataset.splashComplete === 'true') land();
    else window.addEventListener('lionovart:splash-complete', land, { once: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener('lionovart:splash-complete', land); };
  }, [pinned, runway, stage, lenis, projectCount]);

  // Native gestures interrupt both poster preparation and arrow travel. No scroll lock.
  useEffect(() => {
    const controller = navigation.current;
    const interrupt = (event: Event) => {
      if (event instanceof KeyboardEvent) {
        if (!['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
        if (event.target instanceof Element && event.target.closest('[data-gallery-navigation], [data-gallery-previews], [data-work-filter]')) return;
      }
      if (controller.target === null) return;
      controller.ticket++;
      controller.target = null; setRequested(null);
      if (lenis) lenis.scrollTo(lenis.animatedScroll, { immediate: true });
    };
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    reduced.addEventListener('change', interrupt);
    window.addEventListener('resize', interrupt);
    window.addEventListener('wheel', interrupt, { passive: true, capture: true });
    window.addEventListener('touchstart', interrupt, { passive: true, capture: true });
    window.addEventListener('keydown', interrupt, true);
    return () => {
      controller.ticket++;
      reduced.removeEventListener('change', interrupt);
      window.removeEventListener('resize', interrupt);
      window.removeEventListener('wheel', interrupt, true);
      window.removeEventListener('touchstart', interrupt, true);
      window.removeEventListener('keydown', interrupt, true);
      if (controller.target !== null && lenis) lenis.scrollTo(lenis.animatedScroll, { immediate: true });
    };
  }, [lenis]);

  const goTo = (target: number, focusProject = false) => {
    const ticket = ++navigation.current.ticket;
    navigation.current.target = target; setRequested(target); setPreviewError(false);
    setSelectedSlug(null);
    const complete = () => {
      if (ticket !== navigation.current.ticket) return;
      navigation.current.target = null; setRequested(null);
    };
    void prepareScreeningPosters(projects.slice(target, target + 1)).then(() => {
      if (ticket !== navigation.current.ticket) return;
      const anchor = runway.current;
      if (!anchor) { complete(); return; }
      const box = anchor.getBoundingClientRect();
      const about = target === projectCount ? document.getElementById('about') : null;
      const y = about
        ? scrollY + about.getBoundingClientRect().top - 64
        : scrollY + box.top + galleryProjectProgress(target, projectCount) * galleryScrollSpan(box.height, innerHeight);
      const finish = () => {
        if (ticket !== navigation.current.ticket) return;
        complete();
        about?.focus({ preventScroll: true });
        if (focusProject) requestAnimationFrame(() => {
          if (ticket !== navigation.current.ticket) return;
          const button = stage.current?.querySelector<HTMLButtonElement>(`[data-gallery-index="${target}"] button`);
          if (button && !button.closest('[inert]')) button.focus({ preventScroll: true });
        });
      };
      const distance = y - scrollY;
      const duration = galleryNavigationDuration(distance, innerHeight);
      // Lenis exposes velocity in px/frame; carry it into the new curve in px/sec.
      const easing = galleryNavigationEase((lenis?.velocity ?? 0) * 60, distance, duration);
      if (lenis) lenis.scrollTo(y, { duration, lerp: 0, easing, lock: false, userData: { navigation: true }, onComplete: finish });
      else { window.scrollTo({ top: y, behavior: 'smooth' }); finish(); }
    }, () => {
      if (ticket !== navigation.current.ticket) return;
      complete(); setPreviewError(true);
    });
  };

  const move = (direction: -1 | 1) => goTo(galleryStepTarget(currentProject.current, navigation.current.target, direction, projectCount));
  const previous = projects[projectIndex - 1];
  const next = projects[projectIndex + 1];
  const galleryDock = scene?.galleryDock;
  const galleryNavigation = <motion.nav className={styles.navigation} data-gallery-navigation data-island-contained={!!galleryDock} aria-busy={requested !== null} style={{ opacity: navOpacity }} aria-label={fr ? 'Parcourir les projets' : 'Browse the gallery'} inert={!walking} aria-hidden={!walking}>
          <button type="button" onClick={() => move(-1)} disabled={(requested ?? projectIndex) === 0} aria-label={tr('Previous works')}><ArrowLeft className={styles.horizontalArrow} aria-hidden="true" /><ArrowUp className={styles.verticalArrow} aria-hidden="true" /></button>
          <span aria-live="polite">{String(projectIndex + 1).padStart(2, '0')} <i>/ {String(projectCount).padStart(2, '0')}</i></span>
          <button type="button" onClick={() => move(1)} aria-label={(requested ?? projectIndex) >= projectCount - 1 ? (fr ? 'À propos du studio' : 'About the studio') : tr('Next works')}><ArrowRight className={styles.horizontalArrow} aria-hidden="true" /><ArrowDown className={styles.verticalArrow} aria-hidden="true" /></button>
        </motion.nav>;

  return <section id="selected-work" className={styles.section} data-gallery="compact" data-gallery-story data-nav-surface="light"
    data-scroll-title-skip data-curves={servicesCurves} aria-label={fr ? 'Nos réalisations' : 'Selected Work'}>
    <div ref={runway} className={styles.runway} data-gallery-runway style={{ '--gallery-runway': `${galleryRunwayScreens(projectCount) * 100}svh` } as CSSProperties}>
      <ScenePortal><div ref={stage} className={styles.stage} data-scroll-title-skip data-dissolve-stage data-gallery-stage data-gallery-rows={projectCount} data-scene-chapter="work" data-walkthrough-pinned={pinned} data-gallery-hex={orientation}
        style={{ '--gallery-hex-angle': orientation === 'flat' ? '30deg' : '0deg', '--gallery-window-hex': GALLERY_HEX[orientation] } as CSSProperties}
        onClick={() => { if (selectedSlug) setSelectedSlug(null); }}
        onKeyDown={event => { if (event.key === 'Escape' && selectedSlug) { setSelectedSlug(null); event.stopPropagation(); } }}>
        {!sharedPortal && <motion.header className={styles.header} data-gallery-title style={{ opacity: pinned ? titleOpacity : 1, transform: pinned ? 'translateY(-50%)' : 'none' }}>
          <p>{fr ? 'Entrez dans l’univers' : 'Step inside'}</p>
          <h2 id="selected-work-heading">{fr ? 'de nos réalisations' : 'our selected work'}</h2>
        </motion.header>}
        {pinned ? <>
          <motion.div className={styles.ambientRoom} data-gallery-lighting aria-hidden="true" style={{ opacity: roomOpacity }} />
          <div className={styles.corridor} data-gallery-corridor>
            <motion.div className={styles.glassTunnel} aria-hidden="true" style={{ opacity: navOpacity }}>
              {[2, 1, 0].map(layer => <GalleryRing key={layer} layer={layer} count={projectCount} travel={travel} />)}
            </motion.div>
            <div className={styles.exhibits}>
              {projects.map((work, index) =>
                <GalleryPanel key={work.slug} work={work} index={index} count={projectCount}
                  progress={progress} entry={entry} selected={selectedSlug === work.slug}
                  active={active} current={index === projectIndex} onSelect={onSelect} />)}
            </div>
          </div>
          {active && walking && projectCount > 1 &&
            <motion.div className={styles.projectPreviews} data-gallery-previews style={{ opacity: navOpacity }}
              role="group" aria-label={fr ? 'Projets voisins' : 'Adjacent projects'}>
              {previous && <ProjectPreview work={previous} direction="previous" fr={fr} onOpen={() => goTo(projectIndex - 1, true)} />}
              {next && <ProjectPreview work={next} direction="next" fr={fr} onOpen={() => goTo(projectIndex + 1, true)} />}
            </motion.div>}
        </> : <div className={styles.staticGrid}>
          {projects.map(work => <button type="button" key={work.slug} data-static-project={work.slug} className={styles.staticProject} data-focused={selectedSlug === work.slug} data-dimmed={!!selectedSlug && selectedSlug !== work.slug}
            onClick={event => { event.stopPropagation(); event.currentTarget.focus({ preventScroll: true }); onSelect(work.slug); }} aria-label={`Focus work: ${work.name}`} aria-pressed={selectedSlug === work.slug}>
            <div className={styles.screen}><ScreeningMedia asset={work} active={false} label={false} /></div>
            <span className={styles.projectCaption}><WorkTags work={work} /></span>
          </button>)}
        </div>}
        {previewError && <motion.p className={styles.previewError} style={{ opacity: pinned ? navOpacity : 1 }} aria-hidden={pinned && !walking} role="status">{fr ? 'Aperçu indisponible. Réessayez.' : 'Preview unavailable. Please try again.'}</motion.p>}
        {pinned && (galleryDock ? createPortal(galleryNavigation, galleryDock) : galleryNavigation)}
      </div></ScenePortal>
    </div>
  </section>;
}
