import React, { useMemo, useState } from 'react';
import { BookOpen, Download, FileText, Printer, X } from 'lucide-react';
import type { WordEntry } from '../types';
import {
  buildPrintableHtmlDocument,
  buildPrintableRows,
  type PrintSheetMode,
} from '../utils/printStudySheet';
import { triggerTextDownload } from '../utils/memoryTricks';
import { asmrAudio } from '../utils/asmrAudio';

interface PrintSheetModalProps {
  title: string;
  subtitle: string;
  childName: string;
  words: WordEntry[];
  onClose: () => void;
}

export const PrintSheetModal: React.FC<PrintSheetModalProps> = ({
  title,
  subtitle,
  childName,
  words,
  onClose,
}) => {
  const [mode, setMode] = useState<PrintSheetMode>('study');
  const [includeHistory, setIncludeHistory] = useState(true);

  const rows = useMemo(() => buildPrintableRows(words), [words]);

  const handlePrint = () => {
    asmrAudio.playPaperFlip();
    window.print();
  };

  const handleDownloadHtml = () => {
    asmrAudio.playPaperFlip();
    const html = buildPrintableHtmlDocument({
      title,
      subtitle,
      childName,
      mode,
      includeHistory,
      rows,
    });
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    triggerTextDownload(`${slug || 'meadowbee_sheet'}_${mode}.html`, html);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-sheet-title"
      className="fixed inset-0 z-50 bg-[#1C2B1E]/50 dark:bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4 print:static print:inset-auto print:bg-white print:p-0"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden print:max-w-none print:max-h-none print:border-0 print:rounded-none print:shadow-none print:bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Controls Header (hidden when printing) */}
        <div className="p-5 sm:p-6 border-b border-[#DCE5D5] dark:border-[#2D4234] flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] text-[#2A7D4F] dark:text-[#4ADE80] flex items-center justify-center shrink-0">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="print-sheet-title"
                className="font-display text-lg sm:text-xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]"
              >
                Printable Study &amp; Quiz Sheet
              </h2>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
                {title} · {rows.length} {rows.length === 1 ? 'word' : 'words'}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close print sheet"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode & Options Toolbar (hidden when printing) */}
        <div className="px-5 sm:px-6 py-3.5 bg-[#FBFDF7] dark:bg-[#131E16] border-b border-[#DCE5D5] dark:border-[#2D4234] flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                asmrAudio.playWoodTap(2);
                setMode('study');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                mode === 'study'
                  ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#2A7D4F] dark:border-[#4ADE80] text-[#2A7D4F] dark:text-[#4ADE80]'
                  : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Study Sheet</span>
            </button>
            <button
              type="button"
              onClick={() => {
                asmrAudio.playWoodTap(3);
                setMode('quiz');
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                mode === 'quiz'
                  ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114] dark:border-[#F5B82E] text-[#9A5B06] dark:text-[#F5B82E]'
                  : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Quiz Sheet + Answer Key</span>
            </button>
            {mode === 'study' && (
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#516354] dark:text-[#A9BBA8] ml-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeHistory}
                  onChange={(e) => setIncludeHistory(e.target.checked)}
                  className="accent-[#2A7D4F] cursor-pointer"
                />
                <span>Include Word History</span>
              </label>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#F2F6EC] dark:hover:bg-[#203025] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Sheet</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2A7D4F] text-white text-xs font-bold hover:bg-[#226640] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>

        {/* Live Printable Sheet Preview (becomes full page in @media print) */}
        <div
          id="meadowbee-print-sheet"
          className="flex-1 overflow-y-auto p-6 sm:p-8 bg-white text-[#1C2B1E] print:overflow-visible print:p-0"
        >
          <div className="flex items-end justify-between border-b-2 border-[#2A7D4F] pb-3 mb-5">
            <div>
              <h3 className="font-display text-xl font-extrabold text-[#1C2B1E]">{title}</h3>
              <p className="text-xs text-[#516354] mt-0.5">
                {subtitle} · Speller: <strong className="text-[#1C2B1E]">{childName}</strong>
              </p>
            </div>
            <div className="text-right text-xs text-[#516354]">
              <div className="font-display font-bold text-[#C27A0A]">MeadowBee</div>
              <div>From Beuk Studio</div>
            </div>
          </div>

          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="bg-[#F2F6EC] text-[11px] uppercase tracking-wide text-[#516354]">
                <th className="py-2 px-2 w-8">#</th>
                <th className="py-2 px-2 w-44">
                  {mode === 'study' ? 'Word' : 'Write Spelling'}
                </th>
                <th className="py-2 px-2">
                  {mode === 'study' ? 'Meaning & Example Sentence' : 'Pronouncer Clues'}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={`${r.number}_${r.word}`} className="border-b border-[#DCE5D5] align-top">
                  <td className="py-2.5 px-2 font-mono text-xs font-bold text-[#516354]">
                    {r.number}
                  </td>
                  <td className="py-2.5 px-2">
                    {mode === 'study' ? (
                      <>
                        <div className="font-display text-base font-bold text-[#1C2B1E]">
                          {r.word}
                        </div>
                        {r.partOfSpeech && (
                          <div className="text-[11px] text-[#516354]">{r.partOfSpeech}</div>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="border-b-2 border-[#1C2B1E] h-7 mb-1" />
                        <div className="text-[11px] font-mono text-[#516354]">
                          {r.letterCount} letters{r.partOfSpeech ? ` · ${r.partOfSpeech}` : ''}
                        </div>
                      </>
                    )}
                  </td>
                  <td className="py-2.5 px-2 space-y-1">
                    {r.definition && (
                      <div className="text-xs text-[#1C2B1E] leading-snug">{r.definition}</div>
                    )}
                    <div className="text-xs text-[#3D5241] italic leading-snug">
                      “{mode === 'study' ? r.sentence : r.maskedSentence}”
                    </div>
                    {mode === 'study' && includeHistory && r.history && (
                      <div className="text-[11px] text-[#7C520A] leading-snug">
                        <strong>History:</strong> {r.history}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {mode === 'quiz' && (
            <div className="mt-7 pt-4 border-t-2 border-dashed border-[#B6C7AC]">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#516354] mb-2">
                Pronouncer Answer Key (Fold or Cut Here)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 text-xs">
                {rows.map((r) => (
                  <div key={`key_${r.number}`}>
                    <span className="font-mono text-[#516354] mr-1.5">{r.number}.</span>
                    <strong className="text-[#1C2B1E]">{r.word}</strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
