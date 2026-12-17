import { useLayoutEffect } from 'react';

/** Follow the part of the window above the keyboard without taking over pinch zoom. */
export function useVisibleViewport() {
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    const root = document.documentElement;
    let frame = 0;

    function update() {
      if (viewport && viewport.scale !== 1) return;
      const height = viewport?.height ?? window.innerHeight;
      const top = viewport?.offsetTop ?? 0;
      root.style.setProperty('--visible-height', height + 'px');
      root.style.setProperty('--visible-top', top + 'px');
      root.toggleAttribute('data-short-window', height < 520);

      const field = document.activeElement;
      // A restored opener can be outside the viewport or behind the sticky game clock.
      if (!(field instanceof HTMLElement) || !field.matches('input, textarea, select, [contenteditable], button')) return;
      const rect = field.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      if (rect.top < top || rect.bottom > top + height || !field.contains(hit)) {
        field.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        // The layout viewport can still extend behind the keyboard.
        if (height < window.innerHeight && !field.closest('[aria-modal]')) {
          const after = field.getBoundingClientRect();
          if (after.bottom > top + height || after.top < top) {
            window.scrollBy({ top: after.top - top - (height - after.height) / 2, behavior: 'instant' });
          }
        }
      }
    }

    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    }
    update();
    window.addEventListener('resize', schedule);
    viewport?.addEventListener('resize', schedule);
    viewport?.addEventListener('scroll', schedule);
    document.addEventListener('focusin', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      viewport?.removeEventListener('resize', schedule);
      viewport?.removeEventListener('scroll', schedule);
      document.removeEventListener('focusin', schedule);
      root.style.removeProperty('--visible-height');
      root.style.removeProperty('--visible-top');
      root.removeAttribute('data-short-window');
    };
  }, []);
}
