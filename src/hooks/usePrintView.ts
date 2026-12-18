import { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';

/** Commit the sheet before the browser takes its first print snapshot. */
export function usePrintView() {
  const [printing, setPrinting] = useState(() => window.matchMedia('print').matches);

  useLayoutEffect(() => {
    const media = window.matchMedia('print');
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    const change = (event: MediaQueryListEvent) => setPrinting(event.matches);
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    media.addEventListener('change', change);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
      media.removeEventListener('change', change);
    };
  }, []);

  return printing;
}
