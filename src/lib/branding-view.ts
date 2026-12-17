'use client';

import { useSyncExternalStore } from 'react';

type BrandingView = 'detail' | 'field';
const parameter = 'brandingView';
const change = 'lionovart:branding-view';
const defaultView = () => 'detail' as const;

function read(): BrandingView {
  return new URLSearchParams(location.search).get(parameter) === 'field' ? 'field' : 'detail';
}

function subscribe(notify: () => void) {
  window.addEventListener(change, notify);
  window.addEventListener('popstate', notify);
  return () => {
    window.removeEventListener(change, notify);
    window.removeEventListener('popstate', notify);
  };
}

export function useBrandingView() {
  return useSyncExternalStore(subscribe, read, defaultView);
}

export function selectBrandingView(view: BrandingView) {
  const url = new URL(location.href);
  url.searchParams.set(parameter, view);
  history.replaceState(history.state, '', url);
  window.dispatchEvent(new Event(change));
}
