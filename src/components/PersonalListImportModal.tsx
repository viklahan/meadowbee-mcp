import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { CustomWordList } from '../types';
import { useFamily } from '../context/FamilyContext';
import {
  buildSampleCsvContent,
  MAX_CUSTOM_LIST_WORDS,
  MINI_ROUND_SIZE,
  parseSchoolWordInput,
  triggerTextDownload,
} from '../utils/memoryTricks';
import { asmrAudio } from '../utils/asmrAudio';
import { HelpTip } from './Tooltip';

interface WordFileDropzoneProps {
  onFileLoaded: (text: string, suggestedTitle: string, fileName: string) => void;
  compact?: boolean;
}

export const WordFileDropzone: React.FC<WordFileDropzoneProps> = ({
  onFileLoaded,
  compact = false,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const readSelectedFile = (file: File) => {
    setErrorMsg(null);
    const lowerName = file.name.toLowerCase();
    const isAllowed =
      lowerName.endsWith('.csv') ||
      lowerName.endsWith('.txt') ||
      lowerName.endsWith('.tsv') ||
      file.type.includes('text') ||
      file.type.includes('csv');

    if (!isAllowed) {
      setErrorMsg('Please upload a .csv or .txt file containing your spelling words.');
      return;
    }

    if (file.size > 512 * 1024) {
      setErrorMsg('That file is too large (max 512 KB). Try a smaller .csv or .txt list.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      if (!content.trim()) {
        setErrorMsg('This file looks empty. Add words or try the sample CSV template.');
        return;
      }
      const baseTitle = file.name
        .replace(/\.(csv|txt|tsv)$/i, '')
        .replace(/[_-]+/g, ' ')
        .trim()
        .slice(0, 80);
      asmrAudio.playHoneyPlop();
      setStatusMsg(`Loaded "${file.name}" offline`);
      onFileLoaded(content, baseTitle, file.name);
    };
    reader.onerror = () => {
      setErrorMsg('Could not read that file. You can also copy & paste the words below.');
    };
    reader.readAsText(file);
  };

  const handleDownloadSample = () => {
    asmrAudio.playPaperFlip();
    triggerTextDownload('meadowbee_sample_spelling_list.csv', buildSampleCsvContent());
  };

  return (
    <div className="space-y-2">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const file = e.dataTransfer.files?.[0];
          if (file) readSelectedFile(file);
        }}
        className={`rounded-2xl border-2 border-dashed transition-colors ${
          compact ? 'p-3.5' : 'p-5'
        } ${
          isDragging
            ? 'border-[#E09114] bg-[#FEF5DF]/60 dark:bg-[#2E2514]/75'
            : 'border-[#C9D8C0] bg-[#FBFDF7] dark:bg-[#131E16] hover:border-[#2A7D4F] dark:hover:border-[#4ADE80]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.txt,.tsv,text/csv,text/plain"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) readSelectedFile(file);
            e.target.value = '';
          }}
        />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C] text-[#2A7D4F] dark:text-[#4ADE80] flex items-center justify-center shrink-0">
              <Upload className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Drop a .CSV or .TXT file here, or browse
              </div>
              <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8] leading-snug">
                Supports <code className="font-mono">word,hint</code>, numbered lists, or one word per line (100% offline, up to {MAX_CUSTOM_LIST_WORDS} words)
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-xl bg-[#1C2B1E] text-white dark:bg-[#F5B82E] dark:text-[#1C2B1E] text-xs font-semibold hover:bg-[#2A7D4F] dark:hover:bg-[#FBBF24] transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Choose CSV / TXT</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSample}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[#1C2B1E] dark:text-[#F2F7F0] text-xs font-semibold hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#C27A0A] dark:text-[#F5B82E]" />
              <span>Sample CSV</span>
            </button>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#2A7D4F] dark:text-[#4ADE80]">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="text-[11px] font-semibold text-[#A63A24] dark:text-[#FCA5A5]">{errorMsg}</div>
      )}
    </div>
  );
};

interface PersonalListImportModalProps {
  editingList?: CustomWordList | null;
  onClose: () => void;
  onSaved?: (list: CustomWordList) => void;
}

export const PersonalListImportModal: React.FC<PersonalListImportModalProps> = ({
  editingList = null,
  onClose,
  onSaved,
}) => {
  const { activeChild, addCustomWordList, updateCustomWordList } = useFamily();
  const [title, setTitle] = useState(editingList?.title || '');
  const [testDate, setTestDate] = useState(editingList?.testDate || '');
  const [rawText, setRawText] = useState(
    editingList
      ? editingList.words
          .map((w) => (w.customHint ? `${w.word} - ${w.customHint}` : w.word))
          .join('\n')
      : ''
  );
  const [saving, setSaving] = useState(false);

  const parsed = useMemo(() => parseSchoolWordInput(rawText), [rawText]);
  const miniRoundCount = Math.ceil(parsed.items.length / MINI_ROUND_SIZE);

  const handleFileLoaded = (content: string, suggestedTitle: string) => {
    setRawText(content);
    if (!title.trim() && suggestedTitle) {
      setTitle(suggestedTitle);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || parsed.items.length === 0 || saving) return;
    setSaving(true);
    try {
      if (editingList) {
        await updateCustomWordList(editingList.id, {
          title: title.trim(),
          childId: editingList.childId,
          testDate,
          words: parsed.items,
        });
        onClose();
      } else {
        const created = await addCustomWordList({
          title: title.trim(),
          childId: activeChild.id,
          testDate,
          words: parsed.items,
          createdBy: 'kid',
        });
        if (created && onSaved) {
          onSaved(created);
        }
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C2B1E]/50 dark:bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-t-3xl sm:rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#DCE5D5] dark:bg-[#2D4234] mx-auto mb-4" />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#516354] dark:text-[#A9BBA8] mb-1">
              <span>MeadowBee · Part of Beuk Studio · {activeChild.name}’s Personal Lists</span>
              <HelpTip
                align="left"
                text="Upload any .CSV or .TXT file—or paste up to 100 spelling words! Lists with more than 10 words automatically split into bite-sized 10-word Mini Rounds."
              />
            </div>
            <h2 className="font-display text-2xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
              {editingList ? 'Edit Personal Word List' : 'Import a Personal Spelling List'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close import modal"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {/* Step 1: CSV/TXT Dropzone */}
          <WordFileDropzone onFileLoaded={handleFileLoaded} />

          {/* Title & Optional Test Date */}
          <div className="grid sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8">
              <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                List Title
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., My Bee Study Packet or Reading Book Words"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm text-[#1C2B1E] dark:text-[#F2F7F0] focus:outline-none focus:border-[#2A7D4F]"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                Goal / Test Date (Optional)
              </label>
              <input
                type="date"
                value={testDate}
                onChange={(e) => setTestDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-mono text-[#1C2B1E] dark:text-[#F2F7F0]"
              />
            </div>
          </div>

          {/* Paste / Edit Words Textarea */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                <FileText className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                <span>Paste or Edit Words (up to {MAX_CUSTOM_LIST_WORDS} words)</span>
              </label>
              <span className="font-mono text-xs font-semibold text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                {parsed.items.length} / {MAX_CUSTOM_LIST_WORDS}
              </span>
            </div>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                'Paste words separated by commas or new lines:\nphotosynthesis, chlorophyll, separate, necessary\n\nOr add a custom clue:\nrhythm - Rhythm Helps Your Two Hips Move'
              }
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-mono leading-relaxed text-[#1C2B1E] dark:text-[#F2F7F0] focus:outline-none focus:border-[#2A7D4F] resize-y"
            />
          </div>

          {/* Quick Starter Chips */}
          {!editingList && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-[#516354] dark:text-[#A9BBA8]">Quick starter:</span>
              {[
                {
                  label: '12 Tricky Classics',
                  title: 'My Tricky Bee Classics',
                  words:
                    'because, necessary, separate, friend, island, rhythm, wednesday, believe, receive, calendar, definitely, tomorrow',
                },
                {
                  label: '15 Nature & Science Words',
                  title: 'Nature & Science Explorers',
                  words:
                    'photosynthesis - how plants turn sunlight into food\nchlorophyll\nhabitat\nevaporation\nprecipitation\necosystem\npollinator\natmosphere\nmetamorphosis\nconstellation\ngalaxy\nbiodiversity\nvolcano\nmineral\ncompass',
                },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    asmrAudio.playWoodTap(2);
                    setTitle(preset.title);
                    setRawText(preset.words);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FEF5DF] dark:hover:bg-[#3A2E18] hover:border-[#EFE0B8] dark:hover:border-[#7A5D24] cursor-pointer transition-colors"
                >
                  + {preset.label}
                </button>
              ))}
            </div>
          )}

          {/* Live Offline Parsing Preview */}
          {parsed.items.length > 0 && (
            <div className="p-4 rounded-2xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="font-mono text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums">
                  <strong className="text-[#2A7D4F] dark:text-[#4ADE80]">{parsed.matchedDictionaryCount}</strong> matched built-in words ·{' '}
                  <strong className="text-[#C27A0A] dark:text-[#F5B82E]">{parsed.enrichedOfflineCount}</strong> auto-generated (unverified)
                  {parsed.skippedCount > 0 ? ` · ${parsed.skippedCount} skipped` : ''}
                </div>
                {parsed.items.length > MINI_ROUND_SIZE && (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#2A7D4F] dark:text-[#4ADE80]">
                    <Sparkles className="w-3.5 h-3.5" />
                    Auto-splits into {miniRoundCount} mini rounds of {MINI_ROUND_SIZE}
                  </span>
                )}
              </div>

              {parsed.truncatedCount > 0 && (
                <div className="text-[11px] font-semibold text-[#A63A24] dark:text-[#FCA5A5]">
                  First {MAX_CUSTOM_LIST_WORDS} unique words kept ({parsed.truncatedCount} extra words trimmed to stay within the 100-word limit).
                </div>
              )}

              <div className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                <span className="font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">Preview: </span>
                {parsed.items
                  .slice(0, 12)
                  .map((w) => w.word)
                  .join(' · ')}
                {parsed.items.length > 12 ? ` · +${parsed.items.length - 12} more` : ''}
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-3 border-t border-[#EDF3E7] dark:border-[#24362A] flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[44px] rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] text-xs font-semibold hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!title.trim() || parsed.items.length === 0 || saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#E09114] text-white font-display font-bold text-sm hover:bg-[#C27A0A] disabled:opacity-45 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>
                {editingList
                  ? `Save Changes (${parsed.items.length} words)`
                  : `Save to ${activeChild.name}’s Lists (${parsed.items.length})`}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
