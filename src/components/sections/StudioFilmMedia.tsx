"use client";

import { useEffect, useRef, useState, type MouseEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import { motion, type MotionValue } from "framer-motion";
import { Play } from "lucide-react";
import { usePublicCopy } from "@/hooks/usePublicCopy";
import styles from "./StudioFilmMedia.module.css";

type Props = {
  source: string;
  fallback?: string;
  poster: string;
  teaser?: string;
  active: boolean;
  videoRef?: RefObject<HTMLVideoElement | null>;
  playTop?: MotionValue<string>;
  onStart?: () => void;
};

/** The actual film has no source until the visitor starts playback. */
export default function StudioFilmMedia({ source, fallback, poster, teaser, active, videoRef, playTop, onStart }: Props) {
  const tr = usePublicCopy();
  const localVideo = useRef<HTMLVideoElement>(null);
  const player = videoRef ?? localVideo;
  const [request, setRequest] = useState<{ source: string; url: string }>();
  const [readyUrl, setReadyUrl] = useState<string>();
  const [failedUrl, setFailedUrl] = useState<string>();
  const [needsPlay, setNeedsPlay] = useState(false);
  const retry = useRef(false);
  const src = request?.source === source ? request.url : undefined;
  const failed = !!src && failedUrl === src;
  const ready = !!src && readyUrl === src && !failed;
  const loading = !!src && !ready && !failed;

  const play = (video: HTMLVideoElement) => {
    void video.play().catch((error: DOMException) => {
      if (error.name !== "AbortError") setNeedsPlay(true);
    });
  };

  const start = (event: MouseEvent<HTMLButtonElement>) => {
    const video = player.current;
    if (!active || !source || !video) return;
    if (!src) {
      retry.current = false;
      flushSync(() => {
        setReadyUrl(undefined);
        setFailedUrl(undefined);
        setNeedsPlay(false);
        setRequest({ source, url: source });
      });
    }
    if (event.detail === 0) video.focus({ preventScroll: true });
    play(video);
    onStart?.();
  };

  useEffect(() => {
    const pauseIfAway = () => {
      if (!active || document.hidden) player.current?.pause();
    };
    pauseIfAway();
    document.addEventListener("visibilitychange", pauseIfAway);
    return () => document.removeEventListener("visibilitychange", pauseIfAway);
  }, [active, player]);

  return <div className={styles.media} data-studio-film-media data-film-media={failed ? "error" : ready ? "video" : teaser ? "gif" : "poster"}>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {(teaser || poster) && !ready && <img className={styles.backdrop} src={teaser || poster} alt="" data-studio-film-preview />}
    <video ref={player} className={styles.video} data-studio-film-video data-ready={ready}
      src={src} poster={poster || undefined} playsInline preload="none" controls={active && !!src && !failed}
      aria-label={tr("LIONOVART studio film")} aria-hidden={!active || !src || failed} tabIndex={active && src && !failed ? 0 : -1}
      onLoadedData={event => {
        setReadyUrl(src);
        if (!retry.current) return;
        retry.current = false;
        if (active && !document.hidden) play(event.currentTarget);
      }}
      onPlaying={event => {
        if (!active || document.hidden) event.currentTarget.pause();
        else setNeedsPlay(false);
      }}
      onError={() => {
        if (!src) return;
        if (fallback && fallback !== src) {
          retry.current = true;
          setReadyUrl(undefined);
          setRequest({ source, url: fallback });
        } else setFailedUrl(src);
      }} />
    {active && (!src || loading || needsPlay) && !failed &&
      <motion.button type="button" className={styles.play} style={{ top: playTop }} onClick={start} disabled={loading || !source}
        aria-label={tr("Play video")} aria-busy={loading} data-studio-film-play>
        <Play aria-hidden="true" fill="currentColor" />
      </motion.button>}
    {active && failed &&
      <a className={styles.fallback} href={fallback || source} target="_blank" rel="noopener noreferrer">{tr("Watch video")}</a>}
  </div>;
}
