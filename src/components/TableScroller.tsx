import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from '../i18n';

interface Props {
  children: ReactNode;
  className?: string | undefined;
  'data-testid'?: string | undefined;
}

/** Give wide tables their own scroll area and a Tab stop only when needed. */
export function TableScroller({ children, className = '', ...props }: Props) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const box = ref.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const sync = () => { box.tabIndex = box.scrollWidth > box.clientWidth ? 0 : -1; };
    sync();
    const observer = new ResizeObserver(sync);
    observer.observe(box);
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    return () => observer.disconnect();
  }, []);

  return <div {...props} ref={ref} className={`overflow-x-auto ${className}`}
    role="group" aria-label={t('mobile.table')} tabIndex={0}
    onKeyDown={event => {
      if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      event.currentTarget.scrollLeft += event.key === 'ArrowRight' ? 100 : -100;
    }}>
    {children}
  </div>;
}
