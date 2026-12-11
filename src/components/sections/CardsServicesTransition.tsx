'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { usePinnedScene } from './service-world/PinnedScene';
import { STORY_STATIC_QUERY } from './gallery-layout';
import { cardBridgeFrame, type BridgeFrame } from './card-bridge';
import { cardReadingStack, cardTransportRect, type CardRect } from './card-transport';
import { serviceGalleryHandoff } from './service-gallery-handoff';
import { cardHandoff } from './card-handoff';
import styles from './ScreeningRoom.module.css';
import { useDecorativeMotion } from '@/hooks/useDecorativeMotion';
import { trackCardEdge } from './glass-sculpture/card-edge';

export default function CardsServicesTransition({ children }: { children: ReactNode }) {
  const scene = usePinnedScene();
  const { running: edgeMotion } = useDecorativeMotion(true);
  const intro = useRef<HTMLDivElement>(null), exit = useRef<HTMLDivElement>(null);
  const readingPose = useRef<number | null>(null), restorePose = useRef<number | null>(null), pendingPose = useRef<number | null>(null);
  const restoringFlow = useRef(false);
  // A short landscape viewport switches to the existing reading-flow layout.
  // Keep the same narrative beat across that ownership change.
  useEffect(() => {
    const remember = () => {
      // Use the last reading state, rather than post-resize geometry: the
      // phone film reflows before the layout-change event is dispatched.
      restorePose.current ??= readingPose.current;
    };
    window.addEventListener('lionovart:story-layout-will-change', remember);
    return () => window.removeEventListener('lionovart:story-layout-will-change', remember);
  }, [scene?.staticLayout]);
  useEffect(() => {
    const remembered = restorePose.current;
    if (remembered === null) return;
    restorePose.current = null;
    if (!scene?.staticLayout) pendingPose.current = remembered;
    restoringFlow.current = !!scene?.staticLayout;
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => {
      const runway = exit.current;
      if (!runway) return;
      const bounds = runway.getBoundingClientRect();
      const top = scene?.staticLayout
        ? scrollY + bounds.top - 64
        : scrollY + bounds.top - innerHeight + remembered * (bounds.height + innerHeight);
      window.scrollTo({ top, behavior:'instant' });
      restoringFlow.current = false;
    }); });
    return () => { cancelAnimationFrame(frame); restoringFlow.current = false; };
  }, [scene?.staticLayout]);
  useEffect(() => {
    const node = (scene?.target?.querySelector('[data-scene-opening]') ?? intro.current) as HTMLElement | null, runway = exit.current;
    if (!node || !runway) return;
    const world = node.closest('[data-service-world]');
    const ambient = node.querySelector<HTMLElement>('[data-opening-ambient]');
    const edge = trackCardEdge(edgeMotion);
    let trailDimmed = false;
    const media = matchMedia(STORY_STATIC_QUERY);
    let frame = 0, dirty = true;
    let sources: { node: HTMLElement; base: BridgeFrame; reading: CardRect }[] = [];
    const mix = (a:number,b:number,p:number) => a+(b-a)*p;
    const rect = (node:Element):CardRect => { const r=node.getBoundingClientRect(); return {x:r.x+r.width/2,y:r.y+r.height/2,width:r.width,height:r.height}; };
    const clear = (pane:HTMLElement) => {
      for (const key of ['x','y','scale','depth','material','object','artwork']) pane.style.removeProperty(`--handoff-${key}`);
      pane.style.removeProperty('z-index');
      const slot = pane.querySelector<HTMLElement>('[data-persistent-service-slot]');
      if (slot) { slot.style.removeProperty('clip-path'); slot.style.removeProperty('z-index'); }
      const face=pane.querySelector<HTMLElement>('[data-handoff-surface] > div');
      if(face)face.inert=false;
    };
    const sync = () => {
      frame = 0;
      const isStatic = scene?.staticLayout ?? media.matches;
      let bounds = runway.getBoundingClientRect();
      if (!isStatic && pendingPose.current !== null) {
        const target = scrollY + bounds.top - innerHeight + pendingPose.current * (bounds.height + innerHeight);
        if (Math.abs(target-scrollY) > 1) {
          // Refit after the existing film/card measurements reflow. An ordinary
          // scroll frame relinquishes this bookmark immediately.
          if (dirty) { window.scrollTo({top:target,behavior:'instant'}); bounds=runway.getBoundingClientRect(); }
          else pendingPose.current = null;
        }
      }
      const pose = cardHandoff(bounds.top, bounds.height, innerHeight);
      if (!isStatic && restorePose.current === null && pendingPose.current === null) readingPose.current = pose.progress > .02 && pose.progress < .995 ? pose.progress : null;
      const gallery = world?.querySelector('[data-gallery-runway]')?.getBoundingClientRect();
      const remaining = gallery ? serviceGalleryHandoff(gallery.top,innerHeight).services : 1;
      node.style.opacity = isStatic ? '1' : String(remaining);
      const dimTrail = !isStatic && pose.progress > .55 && pose.progress < .955;
      if (dimTrail !== trailDimmed) {
        trailDimmed = dimTrail;
        if (dimTrail) document.body.style.setProperty('--card-trail-opacity', '0');
        else document.body.style.removeProperty('--card-trail-opacity');
      }
      // Once the doorway owns the scene, retire card measurement and writes.
      if (!isStatic && remaining <= .001) { edge.dispose(); node.inert = true; return; }
      node.dataset.cardHandoffActive = String(!isStatic && pose.white > 0);
      node.dataset.cardReadingInteractive = String(isStatic || pose.benefit > .1);
      node.style.removeProperty('--handoff-scale'); node.style.removeProperty('--handoff-y');
      const services = world?.querySelector<HTMLElement>('[data-services-stage]');
      services?.style.setProperty('--service-opening-copy', String(isStatic ? 1 : pose.serviceCopy));
      services?.style.setProperty('--service-opening-expertise', String(isStatic ? 1 : pose.expertise));
      services?.style.setProperty('--service-opening-sides','1');
      const panes = [...node.querySelectorAll<HTMLElement>('[data-persistent-card]')];
      const targets = [...(services?.querySelectorAll<HTMLElement>('[data-service-card-target]') ?? [])];
      const portrait = innerWidth < 768;
      if (isStatic || pose.progress < (portrait ? .001 : .50) || panes.length !== 3 || targets.length !== 3) {
        edge.dispose();
        panes.forEach(pane => {
          clear(pane);
          const slot=pane.querySelector<HTMLElement>('[data-persistent-service-slot]');
          if(slot){slot.style.opacity='0';slot.inert=true;}
        });
        dirty = true;
      } else {
        if (dirty || sources.some((source,index)=>source.node!==panes[index])) {
          panes.forEach(clear);
          const pointer=node.querySelector<HTMLElement>('[data-opening-pointer]');
          const savedPointer=pointer?.style.transform;
          if(pointer) pointer.style.transform='none';
          sources = panes.map(pane => {
            const r=rect(pane), style=getComputedStyle(pane), matrix=new DOMMatrixReadOnly(style.transform);
            const parentX=r.width/Math.max(1,parseFloat(style.width)||pane.offsetWidth);
            const parentY=r.height/Math.max(1,parseFloat(style.height)||pane.offsetHeight);
            return { node: pane, base: { ...r, parentX, parentY, motionX: matrix.m41, motionY: matrix.m42 }, reading: r };
          });
          if(pointer) pointer.style.transform=savedPointer ?? '';
          if (portrait) {
            const fitted=cardReadingStack(sources.map(source=>source.base),innerHeight,innerWidth);
            sources.forEach((source,index)=>{source.reading=fitted[index];});
          }
          if(sources.some(({base})=>base.width<=1||base.height<=1)) return;
          dirty = false;
        }
        // Read all live target geometry before writing any frame. These targets
        // never paint artwork; the original three opening panes are the cards.
        const destination = targets.map(target => ({
          rect:rect(target.querySelector('[data-service-frame-target]')!),
          opacity:Number(getComputedStyle(target).opacity), selected:target.dataset.position==='center',
        }));
        const selected = destination.findIndex(target => target.selected);
        const front = selected < 0 ? 1 : selected;
        const center = destination[front];
        const reading=sources.map(({base,reading})=>({
          x:mix(base.x,reading.x,pose.reading),y:mix(base.y,reading.y,pose.reading),
          width:mix(base.width,reading.width,pose.reading),height:mix(base.height,reading.height,pose.reading),
        }));
        const leader = reading[front];
        const strength = pose.gather * (1 - pose.serviceReveal) * .5;
        edge.update(!isStatic && remaining > 0 && strength > 0
          ? panes[front].querySelector<HTMLElement>('[data-glass-bevel]') : null, pose.settle, strength);
        const desiredFrames = reading.map((source, index) =>
          cardTransportRect(source, leader, destination[index].rect, center.rect, pose, portrait));
        sources.forEach(({node:pane,base},index)=>{
          const target=destination[index];
          const desired=desiredFrames[index];
          const fitted=cardBridgeFrame(base,desired,1,1,false);
          pane.style.setProperty('--handoff-x',`${fitted.x}px`);
          pane.style.setProperty('--handoff-y',`${fitted.y}px`);
          pane.style.setProperty('--handoff-scale',`${fitted.sx} ${fitted.sy}`);
          pane.style.setProperty('--handoff-depth',String(1+((target.selected?1:target.opacity)-1)*pose.spread));
          // Keep the source opaque beneath the incoming surface throughout the dissolve.
          pane.style.setProperty('--handoff-material', pose.serviceReveal < 1 ? '1' : '0');
          pane.style.setProperty('--handoff-artwork', String(pose.serviceReveal < 1 ? pose.gather : 0));
          pane.style.setProperty('--handoff-object', String(1 - pose.gather));
          pane.style.zIndex = String(index === front ? 10 : 2-index);
          const face=pane.querySelector<HTMLElement>('[data-handoff-surface] > div');
          if(face)face.inert=pose.benefit<.1;
          const slot=pane.querySelector<HTMLElement>('[data-persistent-service-slot]');
          if(slot){
            const totalX=base.parentX*fitted.sx,totalY=base.parentY*fitted.sy;
            slot.style.width=`${desired.width}px`;slot.style.height=`${desired.height}px`;
            slot.style.transform=`translate(-50%,-50%) scale(${1/totalX},${1/totalY})`;
            const photo = pane.querySelector<HTMLElement>('[data-handoff-artwork]');
            if (photo) {
              photo.style.width = slot.style.width;
              photo.style.height = slot.style.height;
              photo.style.transform = slot.style.transform;
            }
            slot.style.opacity = String(pose.serviceReveal);
            slot.style.zIndex = '4';
            const interactive=pose.serviceCopy>.8&&services?.dataset.chapterActive==='true';
            slot.inert=!interactive;slot.style.pointerEvents=interactive?'auto':'none';
          }
        });
      }
      node.style.setProperty('--handoff-ambient', String(isStatic ? 1 : 1-pose.white));
      if (ambient) ambient.style.visibility = !isStatic && pose.white >= .999 ? 'hidden' : '';
      node.style.setProperty('--handoff-proof', String(isStatic ? 1 : pose.proof));
      // Keep the reading face clickable through its transport and hold.
      // It retires only once no painted content remains.
      node.inert = !isStatic && remaining < .001;
      node.querySelectorAll<HTMLElement>('.opening-proof-stage').forEach(proof=>{proof.inert=!isStatic&&pose.proof<.01;});
      node.style.setProperty('--handoff-sculpture', String(isStatic ? 1 : pose.sculpture));
      node.style.setProperty('--handoff-lift', '0px');
      const pointerPlane = node.querySelector<HTMLElement>('[data-opening-pointer]');
      if (pointerPlane) pointerPlane.style.setProperty('--handoff-pointer', String(isStatic ? 0 : pose.pointer));
      runway.dataset.handoffProgress = pose.progress.toFixed(3);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(sync); };
    const scrolling = () => {
      if (scene?.staticLayout && media.matches && !restoringFlow.current) {
        const bounds = runway.getBoundingClientRect();
        if (bounds.top <= 0 || bounds.top >= innerHeight) readingPose.current = null;
      }
      schedule();
    };
    const resize = () => {
      if (!scene?.staticLayout && media.matches) restorePose.current ??= readingPose.current;
      dirty=true; schedule();
    };
    const observer = new ResizeObserver(resize); observer.observe(node);
    const replacements = new MutationObserver(() => { dirty=true; schedule(); });
    if (world) replacements.observe(world, { childList: true, subtree: true });
    const parentGeometry = new MutationObserver(resize);
    const group=node.querySelector('.opening-card-morph');
    if(group)parentGeometry.observe(group,{attributes:true,attributeFilter:['style']});
    const opening = node.querySelector('[data-opening-transition]');
    if (opening) parentGeometry.observe(opening, { attributes: true, attributeFilter: ['data-film-active'] });
    const geometry = new ResizeObserver(resize);
    node.querySelectorAll('[data-persistent-card]').forEach(pane=>geometry.observe(pane));
    world?.querySelectorAll('[data-service-frame-target]').forEach(target=>geometry.observe(target));
    window.addEventListener('scroll', scrolling, { passive: true }); window.addEventListener('resize', resize);
    window.addEventListener('lionovart:service-pose',schedule);
    media.addEventListener('change', resize); document.fonts.addEventListener('loadingdone',resize); void document.fonts.ready.then(resize); sync();
    return () => {
      world?.querySelector<HTMLElement>('[data-services-stage]')?.style.removeProperty('--service-opening-copy');
      world?.querySelector<HTMLElement>('[data-services-stage]')?.style.removeProperty('--service-opening-expertise');
      world?.querySelector<HTMLElement>('[data-services-stage]')?.style.removeProperty('--service-opening-sides');
      if (trailDimmed) document.body.style.removeProperty('--card-trail-opacity');
      edge.dispose();
      sources.forEach(({node:pane})=>clear(pane));
      node.style.opacity = ''; node.inert = false; delete node.dataset.cardHandoffActive; delete node.dataset.cardReadingInteractive;
      node.style.removeProperty('--handoff-ambient'); if(ambient)ambient.style.visibility='';
      cancelAnimationFrame(frame); observer.disconnect(); geometry.disconnect(); parentGeometry.disconnect(); replacements.disconnect();
      window.removeEventListener('scroll', scrolling); window.removeEventListener('resize', resize);
      window.removeEventListener('lionovart:service-pose',schedule);media.removeEventListener('change', resize); document.fonts.removeEventListener('loadingdone',resize);
    };
  }, [scene?.target, scene?.staticLayout, scene?.cardSlots, edgeMotion]);
  return <div className={styles.cardTransition} data-card-transition data-scroll-manual>
    <div ref={intro} className={styles.cardIntro}>{children}</div>
    <div ref={exit} className={styles.cardExit} data-card-exit aria-hidden="true" />
  </div>;
}
