import type { jsPDF } from 'jspdf';
import { formatLeagueScore, leagueScoreColumn } from './league';
import type { TournamentResult, ExtendedLeagueStanding, League } from './types';
import type { TranslationKey } from '../i18n/translations';
import { CURRENCY_SYMBOLS } from './types';
import { calendarDate, moneyDigits, formatResultPlayers, sanitizeFilename, formatDuration } from './format';

type TranslateFn = (key: TranslationKey, params?: Record<string, string | number>) => string;

// Reserve a footer on every sheet, including sheets added by autoTable.
function addFooters(doc: jsPDF, credit: string, margin: number) {
  const count = doc.getNumberOfPages();
  const width = doc.internal.pageSize.getWidth();
  const y = doc.internal.pageSize.getHeight() - 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(95);
  for (let page = 1; page <= count; page++) {
    doc.setPage(page);
    doc.text(credit, margin, y);
    doc.text(page + ' / ' + count, width - margin, y, { align: 'right' });
  }
}

/**
 * Generate and download a PDF with tournament results.
 * Uses dynamic import of jspdf + jspdf-autotable for code splitting.
 */
export async function exportTournamentResultAsPdf(
  result: TournamentResult,
  t: TranslateFn,
  locale = 'de-DE',
): Promise<void> {
  const currencySymbol = CURRENCY_SYMBOLS[result.currency ?? 'EUR'];
  const { jsPDF } = await import('jspdf');
  const autoTableModule = await import('jspdf-autotable');
  const autoTable = autoTableModule.default;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  let y = 20;

  // --- Header: Tournament Title ---
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  const title: string[] = doc.splitTextToSize(result.name || t('pdf.title'), pageWidth - 2 * margin);
  doc.text(title, pageWidth / 2, y, { align: 'center' });
  y += (title.length - 1) * 9;
  y += 10;

  // --- Subtitle: Date ---
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100);
  const dateStr = calendarDate(result.date).toLocaleDateString(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  doc.text(dateStr, pageWidth / 2, y, { align: 'center' });
  y += 12;

  // --- Tournament Info Block ---
  doc.setFontSize(10);
  doc.setTextColor(60);

  const infoLines: string[] = [];
  infoLines.push(`${t('finished.players')}: ${formatResultPlayers(result, t, false)}`);
  infoLines.push(`${t('finished.buyIn')}: ${result.buyIn.toLocaleString(locale, moneyDigits)} ${currencySymbol}`);
  infoLines.push(`${t('finished.prizePool')}: ${result.prizePool.toLocaleString(locale, moneyDigits)} ${currencySymbol}`);
  if (result.rebuyPot && result.rebuyPot > 0) {
    infoLines.push(`${t('rebuy.separatePotLabel')}: ${result.rebuyPot.toLocaleString(locale, moneyDigits)} ${currencySymbol}`);
  }
  if (result.totalRebuys > 0) {
    infoLines.push(`Rebuys: ${result.totalRebuys}`);
  }
  if (result.totalAddOns > 0) {
    infoLines.push(`Add-Ons: ${result.totalAddOns}`);
  }
  if (result.elapsedSeconds > 0) {
    infoLines.push(`${t('stats.elapsed')}: ${formatDuration(result.elapsedSeconds)}`);
  }

  // Render info as two columns
  const colWidth = (pageWidth - margin * 2) / 2;
  const leftCol = infoLines.filter((_, i) => i % 2 === 0);
  const rightCol = infoLines.filter((_, i) => i % 2 === 1);
  const maxRows = Math.max(leftCol.length, rightCol.length);

  for (let i = 0; i < maxRows; i++) {
    const left = leftCol[i];
    const right = rightCol[i];
    if (left) doc.text(left, margin, y);
    if (right) doc.text(right, margin + colWidth, y);
    y += 5;
  }
  y += 6;

  // --- Standings Table ---
  doc.setTextColor(0);

  const tableHead = [
    [
      t('pdf.place'),
      t('pdf.playerName'),
      t('pdf.payout'),
      'Rebuys',
      'Add-On',
      'KO',
      t('finished.balance'),
    ],
  ];

  const tableBody = result.players.map((p) => {
    const placeStr = `${p.place}.`;
    return [
      placeStr,
      p.name,
      p.payout > 0 ? `${p.payout.toLocaleString(locale, moneyDigits)} ${currencySymbol}` : '-',
      p.rebuys > 0 ? String(p.rebuys) : '-',
      p.addOn ? (locale.startsWith('de') ? 'J' : 'Y') : '-',
      p.knockouts > 0 ? String(p.knockouts) : '-',
      `${p.netBalance >= 0 ? '+' : ''}${p.netBalance.toLocaleString(locale, moneyDigits)} ${currencySymbol}`,
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 20 },
    rowPageBreak: 'avoid',
    head: tableHead,
    body: tableBody,
    styles: {
      fontSize: 9,
      cellPadding: 2.5,
    },
    headStyles: {
      fillColor: [34, 34, 34],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    alternateRowStyles: {
      fillColor: [245, 245, 245],
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 18 },
      2: { halign: 'right' },
      3: { halign: 'center', cellWidth: 20 },
      4: { halign: 'center', cellWidth: 20 },
      5: { halign: 'center', cellWidth: 12 },
      6: { halign: 'right' },
    },
  });

  addFooters(doc, t('pdf.generatedBy'), margin);

  // --- Download ---
  const filename = `${sanitizeFilename(result.name || 'tournament')}-results.pdf`;
  doc.save(filename);
}

/**
 * Generate and download a PDF with league standings.
 * Uses dynamic import of jspdf + jspdf-autotable for code splitting.
 */
export async function exportLeagueStandingsAsPdf(
  league: League,
  standings: ExtendedLeagueStanding[],
  currencySymbol: string,
  t: TranslateFn,
  locale = 'de-DE',
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const autoTableModule = await import('jspdf-autotable');
  const autoTable = autoTableModule.default;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 15;
  let y = 20;

  // --- Header ---
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  const title: string[] = doc.splitTextToSize(league.name, pageWidth - 2 * margin);
  doc.text(title, pageWidth / 2, y, { align: 'center' });
  y += (title.length - 1) * 9;
  y += 8;

  // --- Subtitle ---
  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100);
  const dateStr = new Date().toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
  doc.text(`${t('league.tabs.standings')} — ${dateStr}`, pageWidth / 2, y, { align: 'center' });
  y += 12;

  // --- Standings Table ---
  doc.setTextColor(0);

  const tableHead = [[
    '#',
    t('league.standings.name'),
    t(leagueScoreColumn(league.rankingAlgorithm).label),
    t('league.standings.gameDays'),
    t('league.standings.wins'),
    t('league.standings.itm'),
    t('league.standings.avgPlace'),
    t('league.standings.cost'),
    t('league.standings.payout'),
    t('league.standings.balance'),
    t('league.standings.participation'),
  ]];

  const tableBody = standings.map((s) => [
    `${s.rank}.`,
    s.name,
    formatLeagueScore(s, league.rankingAlgorithm, locale),
    String(s.tournaments),
    String(s.wins),
    String(s.cashes),
    s.avgPlace.toLocaleString(locale),
    `${s.totalCost.toLocaleString(locale, moneyDigits)} ${currencySymbol}`,
    `${s.totalPayout.toLocaleString(locale, moneyDigits)} ${currencySymbol}`,
    `${s.netBalance >= 0 ? '+' : ''}${s.netBalance.toLocaleString(locale, moneyDigits)} ${currencySymbol}`,
    `${(s.participationRate * 100).toFixed(0)}%`,
  ]);

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 20 },
    rowPageBreak: 'avoid',
    head: tableHead,
    body: tableBody,
    styles: {
      fontSize: 9,
      cellPadding: 2.5,
    },
    headStyles: {
      fillColor: [34, 34, 34],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    alternateRowStyles: {
      fillColor: [245, 245, 245],
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      2: { halign: 'center', cellWidth: 23 },
      3: { halign: 'center', cellWidth: 24 },
      4: { halign: 'center', cellWidth: 16 },
      5: { halign: 'center', cellWidth: 14 },
      6: { halign: 'center', cellWidth: 22 },
      7: { halign: 'right' },
      8: { halign: 'right' },
      9: { halign: 'right' },
      10: { halign: 'center', cellWidth: 28 },
    },
  });

  addFooters(doc, t('pdf.generatedBy'), margin);

  // --- Download ---
  const filename = `${sanitizeFilename(league.name)}-standings.pdf`;
  doc.save(filename);
}
