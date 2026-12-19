import type { WordEntry } from '../types';
import { getCachedLiveLookup, mergeLiveLookup } from './liveDictionary';
import { formatWordHistory, getExampleSentence } from './clueSafety';
import { spellingKey } from './spelling';

export type PrintSheetMode = 'study' | 'quiz';

export interface PrintableWordRow {
  number: number;
  word: string;
  partOfSpeech: string;
  definition: string;
  sentence: string;
  maskedSentence: string;
  history: string;
  letterCount: number;
}

export function buildPrintableRows(words: WordEntry[]): PrintableWordRow[] {
  return words.map((raw, idx) => {
    const merged = mergeLiveLookup(raw, getCachedLiveLookup(raw.word));
    const sent = getExampleSentence(merged);
    const hist = formatWordHistory(merged, { quizMode: false });
    return {
      number: idx + 1,
      word: merged.word,
      partOfSpeech: merged.partOfSpeech,
      definition: merged.definition,
      sentence: sent.raw,
      maskedSentence: sent.masked,
      history: hist.hasHistory ? hist.text : '',
      letterCount: spellingKey(merged.word).length,
    };
  });
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Generates a clean, self-contained printable HTML document for downloading
 * (handy if a browser or embedded preview blocks direct window.print).
 */
export function buildPrintableHtmlDocument(params: {
  title: string;
  subtitle: string;
  childName: string;
  mode: PrintSheetMode;
  includeHistory: boolean;
  rows: PrintableWordRow[];
}): string {
  const { title, subtitle, childName, mode, includeHistory, rows } = params;
  const dateStr = new Date().toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const bodyRows =
    mode === 'study'
      ? rows
          .map(
            (r) => `
          <tr>
            <td class="num">${r.number}</td>
            <td class="word"><strong>${escapeHtml(r.word)}</strong>${
              r.partOfSpeech ? `<div class="pos">${escapeHtml(r.partOfSpeech)}</div>` : ''
            }</td>
            <td class="clues">
              ${r.definition ? `<div class="def">${escapeHtml(r.definition)}</div>` : ''}
              <div class="sent">“${escapeHtml(r.sentence)}”</div>
              ${includeHistory && r.history ? `<div class="hist"><em>History:</em> ${escapeHtml(r.history)}</div>` : ''}
            </td>
          </tr>`
          )
          .join('')
      : rows
          .map(
            (r) => `
          <tr>
            <td class="num">${r.number}</td>
            <td class="blank-line">
              <div class="line"></div>
              <div class="hint">${r.letterCount} letters${r.partOfSpeech ? ` · ${escapeHtml(r.partOfSpeech)}` : ''}</div>
            </td>
            <td class="clues">
              ${r.definition ? `<div class="def">${escapeHtml(r.definition)}</div>` : ''}
              <div class="sent">“${escapeHtml(r.maskedSentence)}”</div>
            </td>
          </tr>`
          )
          .join('');

  const answerKey =
    mode === 'quiz'
      ? `<section class="key">
          <h2>Pronouncer Answer Key (Fold or Cut Here)</h2>
          <ol>${rows.map((r) => `<li><strong>${escapeHtml(r.word)}</strong></li>`).join('')}</ol>
        </section>`
      : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)} — MeadowBee</title>
  <style>
    body { font-family: system-ui, -apple-system, Segoe UI, sans-serif; color: #1C2B1E; max-width: 820px; margin: 24px auto; padding: 0 20px; }
    header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #2A7D4F; padding-bottom: 12px; margin-bottom: 18px; }
    h1 { font-size: 22px; margin: 0; }
    .meta { font-size: 12px; color: #516354; margin-top: 4px; }
    .brand { text-align: right; font-size: 12px; color: #516354; }
    .brand strong { color: #C27A0A; font-size: 14px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { border-bottom: 1px solid #DCE5D5; padding: 10px 8px; vertical-align: top; text-align: left; }
    th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: #516354; background: #F2F6EC; }
    .num { width: 32px; font-weight: 700; color: #516354; }
    .word { width: 165px; font-size: 16px; }
    .pos { font-size: 11px; color: #516354; margin-top: 2px; }
    .blank-line { width: 210px; }
    .line { border-bottom: 1.5px solid #1C2B1E; height: 26px; margin-bottom: 4px; }
    .hint { font-size: 11px; color: #516354; }
    .def { font-size: 13px; margin-bottom: 4px; }
    .sent { font-size: 12px; color: #3D5241; font-style: italic; }
    .hist { font-size: 11px; color: #7C520A; margin-top: 4px; }
    .key { margin-top: 28px; padding-top: 16px; border-top: 2px dashed #B6C7AC; page-break-before: auto; }
    .key h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.05em; color: #516354; margin: 0 0 10px; }
    .key ol { columns: 3; font-size: 13px; padding-left: 20px; margin: 0; }
    .key li { margin-bottom: 4px; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>${escapeHtml(title)}</h1>
      <div class="meta">${escapeHtml(subtitle)} · Speller: <strong>${escapeHtml(childName)}</strong> · ${escapeHtml(dateStr)}</div>
    </div>
    <div class="brand"><strong>MeadowBee</strong><br/>From Beuk Studio</div>
  </header>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>${mode === 'study' ? 'Word' : 'Write Spelling'}</th>
        <th>${mode === 'study' ? 'Meaning &amp; Example' : 'Pronouncer Clues'}</th>
      </tr>
    </thead>
    <tbody>${bodyRows}</tbody>
  </table>
  ${answerKey}
</body>
</html>`;
}
