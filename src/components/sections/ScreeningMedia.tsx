'use client';
import { createPortal } from 'react-dom';
import { usePinnedScene } from './service-world/PinnedScene';
import Image, { getImageProps } from 'next/image';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'framer-motion';
import { ServiceOrbitCard } from './ServiceDialMotion';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { GALLERY_WORK } from './selected-work/gallery';
import { useLanguage } from '@/contexts/LanguageContext';
import { exhibitLabel, exhibitPosition, serviceExhibits } from './service-triptych';
import styles from './ScreeningRoom.module.css';
import glass from './ServiceGlassStage.module.css';
import { useSaveData } from '@/hooks/useSaveData';

export type ScreeningAsset = { poster: string; video?: string; name: string };
export function previewVideo(source: string, width: number) {
  return source.replace(/\/upload\/(?:[^/]+\/)?(?=v\d+\/)/, `/upload/w_${width},c_limit,f_mp4,vc_h264,q_auto:good,ac_none/`);
}

const POSTER_SIZES = '(max-width: 767px) 90vw, 1100px';
const preparedPosters = new Map<string, Promise<void>>();

export function serviceScreenAssets(service: string): ScreeningAsset[] {
  return serviceExhibits(service).map(exhibit => GALLERY_WORK.find(work => work.slug === exhibit.slug) ?? {
    poster: '/images/transparent-led-concept.svg', name: 'Transparent LED · display concept',
  });
}

/** Prepare the exact responsive image used by Next/Image, not a second full-size download. */
export function prepareScreeningPosters(assets: readonly ScreeningAsset[]) {
  return Promise.all(assets.map(asset => {
    const key = `${asset.poster}:${innerWidth}:${devicePixelRatio}`;
    let ready = preparedPosters.get(key);
    if (!ready) {
      ready = new Promise<void>((resolve, reject) => {
        const image = new window.Image();
        const timer = setTimeout(() => reject(new Error('Poster preparation timed out')), 8000);
        const props = getImageProps({ src: asset.poster, alt: asset.name, fill: true, sizes: POSTER_SIZES }).props;
        image.sizes = props.sizes ?? POSTER_SIZES;
        image.srcset = props.srcSet ?? '';
        image.src = props.src;
        void image.decode().then(() => { clearTimeout(timer); resolve(); }, error => { clearTimeout(timer); reject(error); });
      });
      preparedPosters.set(key, ready);
      void ready.catch(() => preparedPosters.delete(key));
    }
    return ready;
  }));
}

export function prepareServicePosters(service: string) {
  return prepareScreeningPosters(serviceScreenAssets(service));
}

/** A departing layer pauses immediately; a real poster survives blocked/failed video. */
function MediaLayer({ asset, active, paused, prepare, retainFrame, onRatio }: {
  asset: ScreeningAsset; active: boolean; paused: boolean; prepare: boolean; retainFrame: boolean; onRatio?: (ratio: number) => void;
}) {
  const present = useIsPresent();
  const reduced = useReducedMotion();
  const saveData = useSaveData();
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [hasFrame, setHasFrame] = useState(false);
  useEffect(() => {
    const node = video.current;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    let disposed = false;
    const sync = () => {
      const allowed = present && active && !paused && !document.hidden && !media.matches && !saveData;
      // Only the upcoming first service prepares metadata before its entrance.
      // Its fitted frame must not change ratio when playback begins later.
      if ((allowed || (present && prepare && !document.hidden && !media.matches && !saveData)) && asset.video && node) {
        const source = previewVideo(asset.video, innerWidth < 768 ? 640 : 1280);
        node.preload = allowed ? 'auto' : 'metadata';
        if (node.getAttribute('src') !== source) { setHasFrame(false); node.src = source; node.load(); }
      }
      if (allowed && asset.video && node) {
        node.dataset.playback = 'loading';
        void node.play().catch((error: DOMException) => { if (!disposed) { node.dataset.playback = error.name; setPlaying(false); } });
      } else { if (node) { node.pause(); node.dataset.playback = 'paused'; } setPlaying(false); }
    };
    sync(); document.addEventListener('visibilitychange', sync); media.addEventListener('change', sync);
    return () => { disposed = true; node?.pause(); document.removeEventListener('visibilitychange', sync); media.removeEventListener('change', sync); };
  }, [active, paused, asset.video, prepare, present, saveData]);
  return <motion.div className={styles.mediaLayer} data-media-layer data-media-name={asset.name}
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
    transition={{ duration: reduced ? .12 : .8, ease: [.22, 1, .36, 1] }}>
    <Image crossOrigin="anonymous" src={asset.poster} alt={asset.name} fill sizes={POSTER_SIZES} loading="lazy"
      onLoad={event => { const image = event.currentTarget; if (image.naturalHeight && !video.current?.videoWidth) onRatio?.(image.naturalWidth / image.naturalHeight); }} />
    {asset.video && <video ref={video} crossOrigin="anonymous" poster={asset.poster} muted playsInline loop preload="none"
      onLoadedMetadata={event => { const node = event.currentTarget; if (node.videoHeight) onRatio?.(node.videoWidth / node.videoHeight); }}
      onPlaying={event => {
        event.currentTarget.dataset.playback = 'playing';
        setPlaying(true);
        if (retainFrame) setHasFrame(true);
      }}
      onPause={() => setPlaying(false)} onError={event => {
        event.currentTarget.dataset.playback = `media-error-${event.currentTarget.error?.code}`;
        setPlaying(false);
        setHasFrame(false);
      }}
      data-playing={playing || (retainFrame && hasFrame)} data-retain-frame={retainFrame || undefined} aria-hidden="true" />}
  </motion.div>;
}

/** The fitted frame remains mounted while prepared artwork dissolves inside it. */
export function ScreeningMedia({ asset, active, paused = false, label = true, prepare = false, retainFrame = false, frameRatio }: {
  asset: ScreeningAsset; active: boolean; paused?: boolean; label?: boolean; prepare?: boolean; retainFrame?: boolean; frameRatio?: number;
}) {
  const [ratio, setRatio] = useState<number | null>(null);
  const displayRatio = frameRatio ?? ratio;
  return <div className={styles.media} data-screening-media data-aspect-ready={displayRatio !== null} data-frame-ratio={frameRatio}
    style={{ '--screen-ratio': displayRatio ?? 1.6 } as CSSProperties}>
    <AnimatePresence initial={false}>
      <MediaLayer key={`${asset.poster}:${asset.video ?? ''}`} asset={asset} active={active} paused={paused} prepare={prepare} retainFrame={retainFrame}
        onRatio={frameRatio ? undefined : setRatio} />
    </AnimatePresence>
    {label && <span className={styles.mediaLabel}>{asset.name}</span>}
  </div>;
}

function PersistentServiceContent({ slot, position, children }: { slot: HTMLElement | null; position: string; children: React.ReactNode }) {
  useEffect(() => {
    const card = slot?.closest<HTMLElement>('[data-persistent-card]');
    if (!card) return;
    card.dataset.position = position;
    window.dispatchEvent(new Event('lionovart:service-pose'));
  }, [slot, position]);
  return slot ? createPortal(children, slot) : null;
}

export function ServiceScreen({ service, variant, active, paused, onVariant }: { service: string; variant: number; active: boolean; paused: boolean; onVariant: (index: number) => void }) {
  const { locale } = useLanguage();
  const scene = usePinnedScene();
  const persistent = !!scene?.target && !scene.naturalCards && scene.cardSlots.every(Boolean);
  const exhibits = serviceExhibits(service);
  const assets = serviceScreenAssets(service);
  return <div className={glass.stage} data-service-triptych data-persistent-frames={persistent} data-paused={paused || !active}
    onPointerDown={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
    {exhibits.map((exhibit, index) => {
      const asset = assets[index];
      const position = exhibitPosition(index, variant);
      const label = exhibitLabel(exhibit, locale);
      const content = <>
        <div className={glass.screen}><ScreeningMedia asset={asset} active={active && position === 'center'} paused={paused} label={false} prepare={service === 'branding' && position === 'center'} frameRatio={16 / 9} /></div>
        <button type="button" className={glass.selectCard} aria-label={label} aria-pressed={position === 'center'}
          tabIndex={position === 'center' ? -1 : 0} onClick={() => onVariant(index)} />
      </>;
      return <ServiceOrbitCard key={index} index={index} className={glass.card} position={position} unpainted={persistent}>
        {persistent ? <>
          <div className={glass.screen} aria-hidden="true"><div className={styles.media} data-service-frame-target style={{ '--screen-ratio':16/9, animation:'none' } as CSSProperties} /></div>
          <PersistentServiceContent slot={scene.cardSlots[index]} position={position}>{content}</PersistentServiceContent>
        </> : content}
      </ServiceOrbitCard>;
    })}
  </div>;
}
