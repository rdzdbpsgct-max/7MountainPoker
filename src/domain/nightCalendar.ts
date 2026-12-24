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

export function nightCalendar(n: Night, title: string, now = new Date()) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(n.date) || !Number.isFinite(Date.parse(n.date))) return null;
  const at = now.toISOString().replace(/[-:]/g,'').slice(0,15) + 'Z';
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//7Mountain Poker//Game night//EN','BEGIN:VEVENT',
    'UID:' + calendarText(n.event) + '@7mountainpoker.vercel.app', 'DTSTAMP:' + at,
    'DTSTART:' + n.date.replace(/[-:]/g,'') + '00', 'DURATION:PT' + n.minutes + 'M',
    ...(n.repeat === 'once' ? [] : ['RRULE:FREQ=' + n.repeat.toUpperCase()]),
    'SUMMARY:' + calendarText(title), 'LOCATION:' + calendarText(n.venue),
    'DESCRIPTION:' + calendarText(n.house),
    'BEGIN:VALARM','TRIGGER:-PT2H','ACTION:DISPLAY','DESCRIPTION:' + calendarText(title),
    'END:VALARM','END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
}
