'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** Keep the existing WebGL canvas mounted when entering or leaving fullscreen. */
export function useProductFullscreen() {
  const viewer = useRef<HTMLElement>(null);
  const [mode, setMode] = useState<'native' | 'window' | null>(null);
  const expanded = mode !== null;
  const restoreFocus = useRef<HTMLElement | null>(null);
  const exit = useCallback(async () => {
    if (document.fullscreenElement === viewer.current) {
      try { await document.exitFullscreen(); } catch { return; }
    }
    setMode(null);
  }, []);

  useEffect(() => {
    const changed = () => {
      if (document.fullscreenElement === viewer.current) setMode('native');
      else setMode(current => current === 'native' ? null : current);
    };
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);

  useEffect(() => {
    const element = viewer.current;
    if (!expanded || !element) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Also isolate the CSS fallback from the surrounding configurator.
    const siblings: { element: HTMLElement; inert: boolean }[] = [];
    for (let branch: HTMLElement | null = element; branch?.parentElement; branch = branch.parentElement) {
      for (const sibling of branch.parentElement.children) {
        if (sibling !== branch && sibling instanceof HTMLElement) {
          siblings.push({ element: sibling, inert: sibling.inert }); sibling.setAttribute('inert', '');
        }
      }
      if (branch.parentElement === document.body) break;
    }
    element.querySelector<HTMLButtonElement>('[data-fullscreen-toggle]')?.focus({ preventScroll: true });
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopImmediatePropagation(); void exit(); }
      if (event.key !== 'Tab') return;
      const controls = Array.from(element.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),[tabindex="0"]')).filter(control => control.getClientRects().length > 0);
      const first = controls[0], last = controls.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && (document.activeElement === first || !element.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !element.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', key, true);
    return () => {
      document.body.style.overflow = overflow;
      siblings.forEach(({ element: sibling, inert }) => { sibling.toggleAttribute('inert', inert); });
      document.removeEventListener('keydown', key, true);
      restoreFocus.current?.focus({ preventScroll: true });
    };
  }, [expanded, exit]);

  const enter = async () => {
    const element = viewer.current;
    if (!element) return;
    restoreFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setMode('window');
    if (element.requestFullscreen && document.fullscreenEnabled) {
      try { await element.requestFullscreen(); } catch { /* Keep the window-sized view when permission is unavailable. */ }
    }
  };
  return { expanded, mode, enter, exit, viewerRef: viewer };
}
