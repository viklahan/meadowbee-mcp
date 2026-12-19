import React, { useEffect, useState } from 'react';
import { Headphones, Volume2, X } from 'lucide-react';
import {
  getAvailableEnglishVoices,
  getSpeechPreferences,
  setSpeechPreferences,
  speakWord,
  subscribeSpeechPreferences,
  type SpeechAccent,
  type SpeechPreferences,
  type SpeechSpeed,
} from '../utils/speechEngine';
import { asmrAudio } from '../utils/asmrAudio';

interface VoiceSettingsModalProps {
  onClose: () => void;
}

export const VoiceSettingsModal: React.FC<VoiceSettingsModalProps> = ({ onClose }) => {
  const [prefs, setPrefs] = useState<SpeechPreferences>(() => getSpeechPreferences());
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getAvailableEnglishVoices());
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    const unsub = subscribeSpeechPreferences(() => setPrefs(getSpeechPreferences()));
    const refreshVoices = () => setVoices(getAvailableEnglishVoices());
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
    }
    return () => {
      unsub();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices);
      }
    };
  }, []);

  const update = (patch: Partial<SpeechPreferences>) => {
    asmrAudio.playWoodTap(2);
    setPrefs(setSpeechPreferences(patch));
  };

  const handleTest = () => {
    asmrAudio.playHoneyPlop();
    setTesting(true);
    speakWord('clover', {
      onEnd: () => setTesting(false),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-settings-title"
      className="fixed inset-0 z-50 bg-[#1C2B1E]/45 dark:bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] text-[#C27A0A] dark:text-[#F5B82E] flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="voice-settings-title"
                className="font-display text-xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]"
              >
                Pronouncer Voice &amp; Speed
              </h2>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
                Applies to Voice Bee, Flash Cards, Scramble &amp; Word Bank
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close voice settings"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Real Human Pronunciation Toggle */}
        <label className="flex items-start justify-between gap-3 p-3.5 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] cursor-pointer">
          <div>
            <div className="text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
              Real Human Pronunciation
            </div>
            <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-0.5 leading-snug">
              Plays studio dictionary recordings when available, and seamlessly uses your device voice for Slow mode or offline words.
            </p>
          </div>
          <input
            type="checkbox"
            checked={prefs.preferHumanAudio}
            onChange={(e) => update({ preferHumanAudio: e.target.checked })}
            className="mt-1 w-5 h-5 accent-[#2A7D4F] cursor-pointer shrink-0"
          />
        </label>

        {/* Accent Selector */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
            Pronouncer Accent
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'us', label: 'US English' },
                { id: 'uk', label: 'UK English' },
                { id: 'auto', label: 'Auto' },
              ] as Array<{ id: SpeechAccent; label: string }>
            ).map((opt) => {
              const active = prefs.accent === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => update({ accent: opt.id, voiceName: '' })}
                  className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FEF5DF] dark:bg-[#2E2514] border-[#E09114] dark:border-[#F5B82E] text-[#9A5B06] dark:text-[#F5B82E]'
                      : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Speed Selector */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
            Speaking Speed
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'slow', label: 'Gentle (0.8x)' },
                { id: 'normal', label: 'Normal (1.0x)' },
                { id: 'brisk', label: 'Brisk (1.1x)' },
              ] as Array<{ id: SpeechSpeed; label: string }>
            ).map((opt) => {
              const active = prefs.speed === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => update({ speed: opt.id })}
                  className={`py-2.5 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#E8F5EC] dark:bg-[#152E21] border-[#2A7D4F] dark:border-[#4ADE80] text-[#2A7D4F] dark:text-[#4ADE80]'
                      : 'bg-white dark:bg-[#18251C] border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Specific Device Voice Picker */}
        {voices.length > 0 && (
          <div className="space-y-1.5">
            <label
              htmlFor="meadowbee-voice-select"
              className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]"
            >
              Device Voice (for sentences &amp; Slow mode)
            </label>
            <select
              id="meadowbee-voice-select"
              value={prefs.voiceName}
              onChange={(e) => update({ voiceName: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm text-[#1C2B1E] dark:text-[#F2F7F0]"
            >
              <option value="">Automatic ({prefs.accent === 'uk' ? 'UK' : 'US'} Warm Voice)</option>
              {voices.map((v) => (
                <option key={`${v.name}_${v.lang}`} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#DCE5D5] dark:border-[#2D4234]">
          <button
            type="button"
            onClick={handleTest}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] text-[#9A5B06] dark:text-[#F5B82E] text-xs font-bold hover:bg-[#FCEBBF] dark:hover:bg-[#3A2E18] cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
            <span>{testing ? 'Speaking “clover”…' : 'Test Voice (“clover”)'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#2A7D4F] text-white text-xs font-bold hover:bg-[#226640] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
