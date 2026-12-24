import type { Night } from './night';

function calendarText(s: string) {
  return s.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/[,;]/g, '\\$&');
}

// Fold at UTF-8 boundaries. An invitation is floating local time, including recurrences.
function fold(s: string) {
  let line = '', bytes = 0;
  const encoder = new TextEncoder();
  for (const char of s) {
    const width = encoder.encode(char).length;
    if (bytes + width > 75) { line += '\r\n '; bytes = 1; }
    line += char;
    bytes += width;
  }
  return line;
}

export function validNightDate(date: unknown): date is string {
  if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(date) || date.startsWith('0000')) return false;
  const local = new Date(date + ':00Z');
  return Number.isFinite(local.getTime()) && local.toISOString().slice(0,16) === date;
}

// Floating dates use UTC arithmetic to preserve wall time across DST boundaries.
export function nextInvitation(n: Night) {
  if (n.repeat === 'once' || !validNightDate(n.date)) return { date:'', monthDay:undefined };
  const time = new Date(n.date + ':00Z');
  const monthDay = n.repeat === 'monthly' ? n.monthDay ?? time.getUTCDate() : undefined;
  if (monthDay) {
    time.setUTCMonth(time.getUTCMonth() + 2, 0);
    time.setUTCDate(Math.min(time.getUTCDate(),monthDay));
  } else time.setUTCDate(time.getUTCDate() + 7);
  return { date: time.getUTCFullYear() > 9999 ? '' : time.toISOString().slice(0,16), monthDay };
}

export function nightCalendar(n: Night, title: string, now = new Date()) {
  if (!validNightDate(n.date)) return null;
  const day = n.monthDay ?? Number(n.date.slice(8,10));
  // Pick the earlier of the requested day and the last day of the month.
  const recurrence = n.repeat === 'monthly' && day > 28
    ? 'MONTHLY;BYMONTHDAY=' + day + ',-1;BYSETPOS=1' : n.repeat.toUpperCase();
  const at = now.toISOString().replace(/[-:]/g,'').slice(0,15) + 'Z';
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//7Mountain Poker//Game night//EN','BEGIN:VEVENT',
    'UID:' + calendarText(n.event) + '@7mountainpoker.vercel.app', 'DTSTAMP:' + at,
    'DTSTART:' + n.date.replace(/[-:]/g,'') + '00', 'DURATION:PT' + n.minutes + 'M',
    ...(n.repeat === 'once' ? [] : ['RRULE:FREQ=' + recurrence]),
    'SUMMARY:' + calendarText(title), 'LOCATION:' + calendarText(n.venue),
    'DESCRIPTION:' + calendarText(n.house),
    'BEGIN:VALARM','TRIGGER:-PT2H','ACTION:DISPLAY','DESCRIPTION:' + calendarText(title),
    'END:VALARM','END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
}
