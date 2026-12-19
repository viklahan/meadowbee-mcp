import React, { useState } from 'react';
import {
  BookOpen,
  Cloud,
  Compass,
  Gift,
  HelpCircle,
  Lock,
  Map,
  Mic,
  Plug,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { asmrAudio } from '../utils/asmrAudio';
import { AppStatusCard } from './AppStatusCard';
import { McpSetupPanel } from './McpSetupPanel';

interface HelpGuideModalProps {
  initialSection?: 'kids' | 'parents' | 'app' | 'mcp';
  onClose: () => void;
  onOpenAccounts?: () => void;
  onOpenTour?: () => void;
}

export const HelpGuideModal: React.FC<HelpGuideModalProps> = ({
  initialSection = 'kids',
  onClose,
  onOpenAccounts,
  onOpenTour,
}) => {
  const [tab, setTab] = useState<'kids' | 'parents' | 'app' | 'mcp'>(initialSection);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#1C2B1E]/50 dark:bg-black/70 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-t-3xl sm:rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl max-h-[88vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile sheet drag handle */}
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#DCE5D5] dark:bg-[#2D4234] mx-auto mb-4" />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] text-[#C27A0A] dark:text-[#F5B82E] flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
                MeadowBee Help &amp; Quick Guide
              </h2>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
                Part of Beuk Studio · Everything kids and parents need to spell, collect rewards, and sync accounts
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close help guide"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] rounded-xl mb-6">
          {(
            [
              { id: 'kids', label: 'For Kids', icon: <Sparkles className="w-3.5 h-3.5" /> },
              { id: 'parents', label: 'Parents & Accounts', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
              { id: 'app', label: 'Android & Offline', icon: <Smartphone className="w-3.5 h-3.5" /> },
              { id: 'mcp', label: 'AI & MCP', icon: <Plug className="w-3.5 h-3.5" /> },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                asmrAudio.playWoodTap(2);
                setTab(item.id);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === item.id ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs' : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: FOR KIDS */}
        {tab === 'kids' && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3.5">
              <div className="p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  <Mic className="w-4 h-4 text-[#E09114]" />
                  <span>Listen &amp; Spell (No Spoilers!)</span>
                </div>
                <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                  Flash Cards and Voice Spelling Bee pronounce each word aloud without giving away the spelling. Tap <strong>Pronunciation</strong>, <strong>Word History</strong>, or <strong>Sentence</strong> clues anytime you want a hint!
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  <Map className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
                  <span>12-Stage Meadow Map &amp; Bosses</span>
                </div>
                <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                  Score at least <strong>60% (1 Golden Star)</strong> to unlock the next stage. Every 4th stage is a <strong>Boss Bee Round</strong> with 3 Honey Shield hearts and a free Treasure Chest gift when you win!
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  <Gift className="w-4 h-4 text-[#C27A0A] dark:text-[#F5B82E]" />
                  <span>Slime, K-Pop &amp; Family Rewards</span>
                </div>
                <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                  Spend your <strong>Spendable Points</strong> on Slime Lab jars, K-Pop Studio lightsticks &amp; headwear, Zinnia costumes, or real-world family prizes. Your <strong>Lifetime Points</strong> and Meadow Rank never go down!
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  <Sparkles className="w-4 h-4 text-[#D95B43] dark:text-[#F27E66]" />
                  <span>Answer Revision List &amp; 3-Round Revision</span>
                </div>
                <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                  Every answer you spell is saved on your personal <strong>Revision List</strong>—wrong answers appear in <strong>Red</strong> with letter-by-letter comparison and a Memory Trick, and right ones in <strong>Green</strong>. Tap <strong>Start Revision</strong> to practice all Red words first, then Green words across Flash Cards, Scramble, and Voice Bee (+15 pt Comeback Bonus)!
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                <BookOpen className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
                <span>Import Your Own Personal Spelling Lists</span>
              </div>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                Tap <strong>Import List (CSV / TXT)</strong> on your Daily Meadow or Word Bank to upload a spreadsheet or paste up to <strong>100 words</strong>. Lists over 10 words automatically split into bite-sized <strong>10-word Mini Rounds</strong>—100% offline!
              </p>
            </div>
          </div>
        )}

        {/* TAB 2: FOR PARENTS & ACCOUNTS */}
        {tab === 'parents' && (
          <div className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-3.5">
              <div className="p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  <Cloud className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
                  <span>Parent Google Account &amp; Cloud Sync</span>
                </div>
                <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                  Sign in with Google from the <strong>Accounts</strong> menu or <strong>Parent Hub</strong> to securely save every child’s points, stage stars, collectibles, and family rewards across phones, tablets, and laptops.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  <Users className="w-4 h-4 text-[#E09114]" />
                  <span>Kid Accounts &amp; Optional Passcodes</span>
                </div>
                <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                  Create a separate account for each child in your family! Younger kids can tap right in, or parents can set an optional <strong>4-digit Kid Passcode</strong> so siblings keep their own lockers and points private.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  <Lock className="w-4 h-4 text-[#1F6899] dark:text-[#7DD3FC]" />
                  <span>Parent Gate PIN (Default: 1234)</span>
                </div>
                <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                  The Parent Hub is protected by your 4-digit Parent PIN (default <strong>1234</strong>, changeable anytime in Parent Hub) plus a quick multiplication fallback if you ever forget your PIN.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  <BookOpen className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
                  <span>CSV/TXT School &amp; Personal Lists (Up to 100 Words)</span>
                </div>
                <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                  Upload a <code>.CSV</code> or <code>.TXT</code> file (or paste text) in <strong>Parent Hub</strong>—and kids can import personal lists on their own profile too. Lists up to <strong>100 words</strong> auto-split into 10-word Mini Rounds, enrich offline with pronunciation &amp; Memory Tricks, and can be exported back to CSV anytime!
                </p>
              </div>
            </div>

            {onOpenAccounts && (
              <div className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C]">
                <div className="text-xs text-[#1C2B1E] dark:text-[#F2F7F0]">
                  <div className="font-display font-bold text-sm">Ready to switch or add an account?</div>
                  <div className="text-[#516354] dark:text-[#A9BBA8]">Manage Kid Accounts or sign in as a Parent with Google.</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAccounts();
                  }}
                  className="px-4 py-2 min-h-[40px] rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Open Accounts
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: ANDROID & OFFLINE */}
        {tab === 'app' && (
          <div className="space-y-3.5">
            <div className="p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] space-y-1.5">
              <div className="font-display text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Install MeadowBee as an Android or iOS App
              </div>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                Tap <strong>Install MeadowBee App</strong> in the footer or Parent Hub on Android Chrome to add MeadowBee straight to your home screen with full-screen navigation. On iPhone or iPad Safari, tap <strong>Share → Add to Home Screen</strong>.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] space-y-1.5">
              <div className="font-display text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Offline Spelling Practice
              </div>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                All practice words, stages, and collectibles work even without Wi-Fi (great for road trips!). Progress is stored safely on your device and syncs when you reconnect.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] space-y-1.5">
              <div className="font-display text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Voice &amp; Audio Tips
              </div>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
                In Voice Spelling Bee, tap the microphone and spell letters clearly out loud, or type anytime if you are in a quiet place. You can toggle gentle ASMR wooden clicks and harp chimes on or off in the bottom bar.
              </p>
            </div>

            <AppStatusCard />
          </div>
        )}

        {/* TAB 4: AI & MCP PLUGIN */}
        {tab === 'mcp' && <McpSetupPanel />}

        <div className="mt-6 pt-4 border-t border-[#EDF3E7] dark:border-[#24362A] flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
            Tip: Hover or tap any <strong className="text-[#1C2B1E] dark:text-[#F2F7F0]">?</strong> icon anywhere in MeadowBee for instant help!
          </span>
          <div className="flex items-center gap-2">
            {onOpenTour && (
              <button
                type="button"
                onClick={() => {
                  asmrAudio.playHoneyPlop();
                  onClose();
                  onOpenTour();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C] text-[#2A7D4F] dark:text-[#4ADE80] text-xs font-semibold hover:bg-[#D8EEDF] dark:hover:bg-[#1E3F2D] cursor-pointer whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Take Visual Tour</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 min-h-[40px] rounded-xl bg-[#1C2B1E] text-white dark:bg-[#F5B82E] dark:text-[#1C2B1E] text-xs font-semibold hover:bg-[#2C4230] dark:hover:bg-[#FBBF24] cursor-pointer whitespace-nowrap"
            >
              Got It
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
