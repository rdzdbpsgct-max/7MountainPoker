/** Print plain text only. Never copy other parts of the director's screen. */
export function printTicket(lines: string[]) {
  const page = window.open('', '_blank');
  if (!page) return false;
  page.opener = null;
  page.document.documentElement.lang = document.documentElement.lang;
  const ticket = page.document.createElement('pre');
  ticket.style.whiteSpace = 'pre-wrap';
  ticket.style.overflowWrap = 'anywhere';
  ticket.style.fontSize = '16pt';
  ticket.textContent = lines.filter(Boolean).join('\n');
  page.document.body.append(ticket);
  page.focus();
  page.print();
  return true;
}
