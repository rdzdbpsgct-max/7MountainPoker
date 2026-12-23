interface Props {
  className?: string | undefined;
  onDark?: boolean | undefined;
}

/** Keep the mark and wordmark in sync with the public website's Brand component. */
export function BrandLogo({ className = '', onDark = false }: Props) {
  return (
    <span className={`inline-flex items-center gap-[6px] min-[621px]:gap-[10px] whitespace-nowrap font-display font-extrabold leading-none tracking-[-0.045em] ${onDark ? 'text-white' : 'text-gray-950 dark:text-white'} ${className}`}>
      <img src={`${import.meta.env.BASE_URL}brand-mark.svg`} alt="" width={48} height={44} className="h-auto w-[1.55em] shrink-0" />
      <span>7Mountain <b className={`font-extrabold ${onDark ? 'text-brand' : 'text-emerald-800 dark:text-brand'}`}>Poker</b></span>
    </span>
  );
}
