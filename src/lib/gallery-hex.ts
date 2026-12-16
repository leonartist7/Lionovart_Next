'use client';

import { useSyncExternalStore } from 'react';

export type GalleryHex = 'vertical' | 'flat';

const parameter = 'galleryHex';
const storageKey = 'lionovart.gallery-hex';
const change = 'lionovart:gallery-hex';

const isGalleryHex = (value: string | null): value is GalleryHex => value === 'vertical' || value === 'flat';
const defaultOrientation = () => 'vertical' as const;

export function readGalleryHex(): GalleryHex {
  const parameterValue = new URLSearchParams(window.location.search).get(parameter);
  if (isGalleryHex(parameterValue)) return parameterValue;
  try {
    const saved = localStorage.getItem(storageKey);
    if (isGalleryHex(saved)) return saved;
  } catch { /* The preview URL can still carry the selection. */ }
  return defaultOrientation();
}

function subscribe(notify: () => void) {
  window.addEventListener(change, notify);
  window.addEventListener('popstate', notify);
  window.addEventListener('storage', notify);
  return () => {
    window.removeEventListener(change, notify);
    window.removeEventListener('popstate', notify);
    window.removeEventListener('storage', notify);
  };
}

export function useGalleryHex() {
  return useSyncExternalStore(subscribe, readGalleryHex, defaultOrientation);
}

export function selectGalleryHex(orientation: GalleryHex) {
  const url = new URL(window.location.href);
  url.searchParams.set(parameter, orientation);
  window.history.replaceState(window.history.state, '', url);
  try {
    localStorage.setItem(storageKey, orientation);
  } catch { /* Keep the choice in the preview URL. */ }
  window.dispatchEvent(new Event(change));
}
