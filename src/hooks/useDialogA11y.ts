import { useLayoutEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR = 'button, input:not([type="hidden"]), select, textarea, [tabindex], a[href], summary';

function tabStops(dialog: HTMLElement) {
  return Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(element => {
    if (element.tabIndex < 0 || element.matches(':disabled') || element.closest('[inert], [hidden]')) return false;
    if (element.checkVisibility) return element.checkVisibility({ visibilityProperty: true });
    if (getComputedStyle(element).visibility === 'hidden') return false;
    for (let node: HTMLElement | null = element; node && node !== dialog; node = node.parentElement) {
      if (getComputedStyle(node).display === 'none') return false;
    }
    return true;
  });
}

// Disable each background branch, leaving the dialog and its ancestors interactive.
function isolateDialog(dialog: HTMLElement) {
  const hidden: Element[] = [];
  let branch = dialog;
  while (branch.parentElement && branch.parentElement !== document.body) {
    for (const sibling of branch.parentElement.children) {
      if (sibling === branch || sibling.hasAttribute('inert')) continue;
      sibling.setAttribute('inert', '');
      hidden.push(sibling);
    }
    branch = branch.parentElement;
  }
  return () => hidden.forEach((element) => element.removeAttribute('inert'));
}

interface DialogOptions {
  isolate?: boolean | undefined;
  open?: boolean | undefined;
  step?: string | undefined;
}

/** Trap Tab, handle Escape and restore focus. Mark a heading with data-dialog-focus
 * to announce it on entry and after a wizard step change.
 */
export function useDialogA11y(onClose: () => void, { isolate, open = true, step }: DialogOptions = {}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => { onCloseRef.current = onClose; }, [onClose]);

  useLayoutEffect(() => {
    const el = dialogRef.current;
    if (!el || !open) return;
    const previous = document.activeElement;
    const fromHeader = previous?.closest('header');
    if (!el.hasAttribute('tabindex')) el.tabIndex = -1;
    const restoreBackground = isolate ? isolateDialog(el) : undefined;

    const handleKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || el.closest('[inert]')) return;
      const activeDialog = document.activeElement?.closest('[aria-modal="true"]');
      if (activeDialog && activeDialog !== el && !activeDialog.contains(el)) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      } else if (event.key === 'Tab') {
        const elements = tabStops(el);
        // WebKit can skip buttons on Tab. Follow the same order in every browser.
        event.preventDefault();
        if (!elements.length) {
          el.focus();
          return;
        }
        const active = elements.findIndex(node => node === document.activeElement);
        const next = event.shiftKey
          ? (active <= 0 ? elements.length - 1 : active - 1)
          : (active + 1) % elements.length;
        elements[next]?.focus();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
      restoreBackground?.();
      if (previous instanceof HTMLElement && previous.isConnected && previous !== document.body) {
        previous.focus({ preventScroll: previous.tagName === 'BUTTON' });
      } else if (fromHeader) {
        // A narrower header can replace the original button with the menu.
        const menu = document.querySelector<HTMLElement>('[data-header-menu]');
        (menu ?? document.getElementById('main-content'))?.focus();
      } else if (isolate) {
        document.getElementById('main-content')?.focus({ preventScroll: true });
      }
    };
  }, [open, isolate]);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !open) return;
    const heading = dialog.querySelector<HTMLElement>('[data-dialog-focus]');
    if (step) dialog.scrollTop = 0;
    // WebKit can otherwise scroll to the heading after a panel has
    // restored its saved scroll position in a parent layout effect.
    const preventScroll = !!step || heading?.dataset.dialogFocus === 'preserve-scroll';
    (heading ?? tabStops(dialog)[0] ?? dialog).focus({ preventScroll });
  }, [open, step]);

  return dialogRef;
}
