// Match the stroke and proportions of the site's navigation and feature icons.
const paths = {
  clock: 'M9 2h6M12 2v3M19 5l1 1-2 2M12 9v5l3 1M20.5 13.5A8.5 8.5 0 1 1 3.5 13.5a8.5 8.5 0 0 1 17 0Z',
  tv: 'M4 3h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V5q0-2 2-2ZM12 17v4M7 21h10',
  phone: 'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2ZM11 18.5h2M10 5h4',
  trophy: 'M7 3h10v6a5 5 0 1 1-10 0ZM7 5H3v2a5 5 0 0 0 5 5m9-7h4v2a5 5 0 0 1-5 5m-4 2v4m-5 3h10l-2-3H9Z',
  users: 'M15 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M12 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM16 4a3.5 3.5 0 0 1 0 7m2 3a5 5 0 0 1 4 5v1',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  levels: 'M3 20h18M5 16v-3m6 3V9m6 7V4',
  blinds: 'M2 6h4m4 0h12M6 4h4v4H6zM2 17h12m4 0h4m-8-2h4v4h-4z',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  play: 'M6 4Q6 2 8 3L21 11Q23 12 21 13L8 21Q6 22 6 20Z',
  moon: 'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
  sun: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  settings: 'M10 2h4l.6 2.5 2 .9 2.3-1.3 2 3.5-2 1.8.1 2.6 2.4 1.4-1.4 3.8-2.7-.3-1.9 1.7L15 22H9l-.4-3.4-1.9-1.7-2.7.3-1.4-3.8L5 12l.1-2.6-2-1.8 2-3.5 2.3 1.3 2-.9ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z',
  backup: 'M12 3v12m-5-5 5 5 5-5M4 16v3q0 2 2 2h12q2 0 2-2v-3',
  templates: 'M5 4h14v16H5zM5 10h14m-9 0v10',
  log: 'M9 5H5v16h14V5h-4M9 3h6v4H9zM9 12h6m-6 4h4',
  share: 'M8 11 16 6m-8 7 8 5M8 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM22 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm0 14a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  series: 'M7 3h10v5l-5 3-5-3ZM12 3v7m5 6a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  history: 'M3 5v5h5m-5 0a9 9 0 1 1 2 8M12 7v5l3 2',
  wizard: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM16 8l-2 6-6 2 2-6Z',
  tour: 'M9 18c0-4-4-4-4-9a7 7 0 1 1 14 0c0 5-4 5-4 9ZM10 21h4',
  bolt: 'M14 2 4 14h7l-1 8 10-12h-7Z',
  stack: 'M21 6c0 5-18 5-18 0s18-5 18 0Zm0 0v12c0 5-18 5-18 0V6m18 6c0 5-18 5-18 0',
  check: 'm5 12 5 5L19 7',
  alert: 'M11 4Q12 2 13 4l9 15q1 2-1 2H3q-2 0-1-2ZM12 10v4m0 3v.2',
} as const;

interface Props {
  name: keyof typeof paths;
  size?: number | undefined;
}

export function AppIcon({ name, size = 20 }: Props) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className="shrink-0"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"
      fill={name === 'play' ? 'currentColor' : 'none'}>
      <path d={paths[name]} />
    </svg>
  );
}
