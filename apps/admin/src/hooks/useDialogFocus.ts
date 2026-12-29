import { useEffect, useRef, useState } from 'react';

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

const focusables = (root: Element) =>
  [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.matches(':disabled'));

/**
 * Keyboard behaviour of a modal dialog: focus moves in (`[data-autofocus]`, else the first control of
 * `[data-dialog-body]`), Tab stays inside, and focus returns to what had it before.
 * `guarded` focuses the panel itself, so a stray Enter cannot press the button that closes it.
 */
export function useDialogFocus(guarded: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  // Read during the first render: by the time effects run, focus may already be inside.
  const [opener] = useState(() => document.activeElement);

  useEffect(() => {
    const panel = ref.current;
    if (!panel) return;
    const body = panel.querySelector('[data-dialog-body]') ?? panel;
    const initial = guarded ? null : (panel.querySelector<HTMLElement>('[data-autofocus]') ?? focusables(body)[0]);
    (initial ?? panel).focus();

    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const items = focusables(panel);
      const first = items[0];
      const last = items[items.length - 1];
      const at = items.indexOf(document.activeElement as HTMLElement);
      const next = e.shiftKey ? (at <= 0 ? last : null) : at === -1 || at === items.length - 1 ? first : null;
      if (!next) return;
      e.preventDefault();
      next.focus();
    };
    document.addEventListener('keydown', trap);
    return () => {
      document.removeEventListener('keydown', trap);
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [guarded, opener]);

  return ref;
}
