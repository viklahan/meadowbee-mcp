import React, { useMemo, useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import { useFamily } from '../context/FamilyContext';
import { asmrAudio } from '../utils/asmrAudio';

interface ParentGateModalProps {
  onSuccess: () => void;
  onCancel: () => void;
}

export const ParentGateModal: React.FC<ParentGateModalProps> = ({ onSuccess, onCancel }) => {
  const { settings } = useFamily();
  // Only advertise the factory PIN while it's still the factory PIN.
  const usingDefaultPin = settings.parentPin === '1234';
  const [mode, setMode] = useState<'pin' | 'math'>('pin');
  const [pinInput, setPinInput] = useState('');
  const [mathInput, setMathInput] = useState('');
  const [error, setError] = useState('');

  const mathChallenge = useMemo(() => {
    const a = 6 + Math.floor(Math.random() * 4);
    const b = 4 + Math.floor(Math.random() * 5);
    return { a, b, answer: a * b };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'pin') {
      if (pinInput.trim() === settings.parentPin) {
        asmrAudio.playHoneyPlop();
        onSuccess();
      } else {
        asmrAudio.playGentleRetry();
        setError(
          usingDefaultPin
            ? 'That PIN does not match. The starter PIN is 1234 — change it in the Parent Hub.'
            : 'That PIN does not match. Try again, or use the quick math check.'
        );
      }
    } else {
      if (Number(mathInput.trim()) === mathChallenge.answer) {
        asmrAudio.playHoneyPlop();
        onSuccess();
      } else {
        asmrAudio.playGentleRetry();
        setError('Check that multiplication again!');
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C2B1E]/50 dark:bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onCancel}
    >
      <div
        className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-3xl max-w-md w-full p-7 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] text-[#2A7D4F] dark:text-[#4ADE80] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">Grown-Up Gate</h2>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">Keeps young spellers safely in the meadow</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close parent gate"
            onClick={onCancel}
            className="w-9 h-9 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-1 p-1 bg-[#F2F6EC] dark:bg-[#203025] rounded-xl border border-[#DCE5D5] dark:border-[#2D4234] mb-5">
          <button
            type="button"
            onClick={() => {
              setMode('pin');
              setError('');
            }}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              mode === 'pin' ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs' : 'text-[#516354] dark:text-[#A9BBA8]'
            }`}
          >
            4-Digit Parent PIN
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('math');
              setError('');
            }}
            className={`flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              mode === 'math' ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs' : 'text-[#516354] dark:text-[#A9BBA8]'
            }`}
          >
            Quick Math Check
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'pin' ? (
            <div>
              <label htmlFor="parent-pin-input" className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1.5">
                Enter your 4-digit Parent PIN{usingDefaultPin ? ' (starter PIN: 1234)' : ''}
              </label>
              <input
                id="parent-pin-input"
                type="password"
                inputMode="numeric"
                maxLength={4}
                autoFocus
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setError('');
                }}
                placeholder="••••"
                className="w-full px-4 py-3 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] font-mono text-2xl tracking-[0.4em] text-center text-[#1C2B1E] dark:text-[#F2F7F0] focus:outline-none focus:border-[#2A7D4F]"
              />
            </div>
          ) : (
            <div>
              <label htmlFor="parent-math-input" className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1.5">
                What is {mathChallenge.a} × {mathChallenge.b}?
              </label>
              <input
                id="parent-math-input"
                type="text"
                inputMode="numeric"
                autoFocus
                value={mathInput}
                onChange={(e) => {
                  setMathInput(e.target.value.replace(/\D/g, '').slice(0, 3));
                  setError('');
                }}
                placeholder="Answer"
                className="w-full px-4 py-3 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] font-mono text-xl text-center text-[#1C2B1E] dark:text-[#F2F7F0] focus:outline-none focus:border-[#2A7D4F]"
              />
            </div>
          )}

          {error && (
            <p className="text-xs text-[#9A3412] bg-[#FCECE8] dark:bg-[#331B18] border border-[#F2C3B7] dark:border-[#66332B] rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] text-sm font-semibold hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2A7D4F] text-white text-sm font-semibold hover:bg-[#226640] cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>Unlock Parent Hub</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
