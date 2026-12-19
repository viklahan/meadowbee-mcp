import React, { useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  KeyRound,
  Lock,
  LogOut,
  Moon,
  ShieldCheck,
  Sun,
  Sunrise,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { BeeTier, ChildProfile } from '../types';
import { useFamily } from '../context/FamilyContext';
import { useTheme, type ThemePreference } from '../context/ThemeContext';
import { CHILD_AVATARS, getMeadowRank, TIER_META } from '../data/badgesAndRanks';
import { asmrAudio } from '../utils/asmrAudio';
import { AppStatusCard } from './AppStatusCard';
import { ChildAvatarIcon } from './MeadowArtwork';
import { HelpTip, Tooltip } from './Tooltip';

interface AccountSwitcherModalProps {
  isParentMode: boolean;
  onClose: () => void;
  onSelectKidAccount: (childId: string) => void;
  onOpenParentHub: () => void;
}

export const AccountSwitcherModal: React.FC<AccountSwitcherModalProps> = ({
  isParentMode,
  onClose,
  onSelectKidAccount,
  onOpenParentHub,
}) => {
  const {
    user,
    cloudSyncing,
    authError,
    settings,
    childrenList,
    activeChild,
    signInWithGoogle,
    signOutParent,
    addChildProfile,
  } = useFamily();
  const { preference, theme, setPreference } = useTheme();

  const [pinTargetChild, setPinTargetChild] = useState<ChildProfile | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [showNewKidForm, setShowNewKidForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAge, setNewAge] = useState(8);
  const [newAvatar, setNewAvatar] = useState<string>('clover');
  const [newTier, setNewTier] = useState<BeeTier>('one_bee');
  const [newKidPin, setNewKidPin] = useState('');

  const handleKidCardClick = (child: ChildProfile) => {
    // Already signed into this kid account in kid mode -> just close
    if (!isParentMode && child.id === activeChild.id) {
      asmrAudio.playWoodTap(2);
      onClose();
      return;
    }

    if (child.kidPin && /^\d{4}$/.test(child.kidPin)) {
      asmrAudio.playWoodTap(2);
      setPinTargetChild(child);
      setPinInput('');
      setPinError('');
      setShowNewKidForm(false);
      return;
    }

    asmrAudio.playHoneyPlop();
    onSelectKidAccount(child.id);
    onClose();
  };

  const handleVerifyKidPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinTargetChild) return;
    if (pinInput.trim() === pinTargetChild.kidPin) {
      asmrAudio.playSuccessChime(2);
      onSelectKidAccount(pinTargetChild.id);
      setPinTargetChild(null);
      setPinInput('');
      setPinError('');
      onClose();
    } else {
      asmrAudio.playGentleRetry();
      setPinError('Oops! That passcode does not match. Ask a parent if you need a reminder.');
    }
  };

  const handleCreateKid = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    if (newKidPin && !/^\d{4}$/.test(newKidPin)) return;
    asmrAudio.playSuccessChime(2);
    await addChildProfile({
      name: newName,
      age: newAge,
      avatarId: newAvatar,
      activeTier: newTier,
      dailyGoal: 10,
      kidPin: newKidPin || '',
    });
    setNewName('');
    setNewKidPin('');
    setShowNewKidForm(false);
    onClose();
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
        {/* Mobile sheet drag handle */}
        <div className="sm:hidden w-10 h-1.5 rounded-full bg-[#DCE5D5] dark:bg-[#2D4234] mx-auto mb-4" />

        {/* Modal Header */}
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C] text-[#2A7D4F] dark:text-[#4ADE80] flex items-center justify-center shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Family Accounts
              </h2>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
                Switch Kid Accounts, create a new speller, or sign in as a Parent
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close accounts modal"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* SECTION 1: KID ACCOUNTS */}
        <section className="space-y-4 mb-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Kid Accounts ({childrenList.length})
              </h3>
              <HelpTip
                align="left"
                text="Each child has their own Spelling Points, 12-stage Meadow Map progress, Slime & K-Pop locker, and optional 4-digit Kid Passcode."
              />
            </div>

            <Tooltip content="Add a separate spelling account for another child" align="right">
              <button
                type="button"
                onClick={() => {
                  asmrAudio.playWoodTap(2);
                  setShowNewKidForm((v) => !v);
                  setPinTargetChild(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A] hover:bg-[#FCEBBF] dark:hover:bg-[#46371B] cursor-pointer whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{showNewKidForm ? 'Cancel' : 'Add Kid Account'}</span>
              </button>
            </Tooltip>
          </div>

          {/* Kid Passcode Verification Sub-panel */}
          {pinTargetChild && (
            <form
              onSubmit={handleVerifyKidPin}
              className="p-4 rounded-2xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#E09114] space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <ChildAvatarIcon avatarId={pinTargetChild.avatarId} size="sm" />
                  <div>
                    <div className="font-display text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                      Enter {pinTargetChild.name}’s 4-Digit Kid Passcode
                    </div>
                    <div className="text-[11px] text-[#8A5A0A] dark:text-[#FDE68A]">
                      Keeps {pinTargetChild.name}’s Slime, K-Pop locker, and points private
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPinTargetChild(null)}
                  className="text-xs font-semibold text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer"
                >
                  Back
                </button>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  autoFocus
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                    setPinError('');
                  }}
                  placeholder="••••"
                  className="w-36 px-3 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#E09114] font-mono text-lg tracking-[0.35em] text-center text-[#1C2B1E] dark:text-[#F2F7F0] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={pinInput.length !== 4}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Unlock Account</span>
                </button>
              </div>

              {pinError && <p className="text-xs text-[#9A3412] font-medium">{pinError}</p>}
            </form>
          )}

          {/* Create New Kid Account Inline Form */}
          {showNewKidForm && (
            <form
              onSubmit={(e) => void handleCreateKid(e)}
              className="p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] grid sm:grid-cols-12 gap-3 items-end"
            >
              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">Kid’s Name</label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Leo"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">Age</label>
                <input
                  type="number"
                  min={3}
                  max={18}
                  value={newAge}
                  onChange={(e) => setNewAge(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">Avatar</label>
                <select
                  value={newAvatar}
                  onChange={(e) => setNewAvatar(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
                >
                  {CHILD_AVATARS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">Bee Tier</label>
                <select
                  value={newTier}
                  onChange={(e) => setNewTier(e.target.value as BeeTier)}
                  className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
                >
                  <option value="one_bee">One Bee</option>
                  <option value="two_bee">Two Bee</option>
                  <option value="three_bee">Three Bee</option>
                </select>
              </div>
              <div className="sm:col-span-7">
                <div className="flex items-center gap-1 mb-1">
                  <label className="text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                    Optional 4-Digit Kid Passcode
                  </label>
                  <HelpTip
                    align="left"
                    text="Leave blank for instant tap-and-play, or enter 4 digits so siblings need a code to open this child's account."
                  />
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={newKidPin}
                  onChange={(e) => setNewKidPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="Optional (leave blank for tap-to-play)"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-mono"
                />
              </div>
              <div className="sm:col-span-5">
                <button
                  type="submit"
                  disabled={!newName.trim() || (newKidPin.length > 0 && newKidPin.length !== 4)}
                  className="w-full py-2.5 min-h-[38px] rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] disabled:opacity-45 cursor-pointer"
                >
                  Create Kid Account
                </button>
              </div>
            </form>
          )}

          {/* Kid Account Cards */}
          <div className="grid sm:grid-cols-2 gap-3">
            {childrenList.map((child) => {
              const isActive = !isParentMode && child.id === activeChild.id;
              const rank = getMeadowRank(child.points);
              const hasPin = Boolean(child.kidPin && /^\d{4}$/.test(child.kidPin));

              return (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => handleKidCardClick(child)}
                  className={`text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                    isActive
                      ? 'bg-[#FEF5DF]/70 dark:bg-[#2E2514]/80 border-2 border-[#E09114]'
                      : 'bg-[#FBFDF7] dark:bg-[#131E16] border-[#DCE5D5] dark:border-[#2D4234] hover:border-[#2A7D4F] dark:hover:border-[#4ADE80] hover:bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <ChildAvatarIcon avatarId={child.avatarId} size="md" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display font-bold text-base text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                          {child.name}
                        </span>
                        {hasPin && (
                          <Tooltip content="Protected by a 4-digit Kid Passcode">
                            <span className="text-[#C27A0A] dark:text-[#F5B82E]">
                              <Lock className="w-3.5 h-3.5" />
                            </span>
                          </Tooltip>
                        )}
                      </div>
                      <div className="text-xs text-[#516354] dark:text-[#A9BBA8] font-mono tabular-nums truncate">
                        {child.points.toLocaleString()} pts · {TIER_META[child.activeTier].shortLabel}
                      </div>
                      <div className="text-[11px] text-[#2A7D4F] dark:text-[#4ADE80] font-medium truncate">
                        Age {child.age} · {rank.name}
                      </div>
                    </div>
                  </div>

                  {isActive ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2A7D4F] dark:text-[#4ADE80] shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Active</span>
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-[#C27A0A] dark:text-[#F5B82E] shrink-0">
                      {hasPin ? 'Unlock' : 'Switch'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
            To edit a child’s profile, reset spelling progress, or delete a Kid Account, open{' '}
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenParentHub();
              }}
              className="font-semibold text-[#2A7D4F] dark:text-[#4ADE80] underline cursor-pointer"
            >
              Parent Hub
            </button>
            .
          </p>
        </section>

        {/* SECTION 2: PARENT ACCOUNT & GOOGLE CLOUD SYNC */}
        <section className="pt-5 border-t border-[#EDF3E7] dark:border-[#24362A] space-y-4">
          <div className="flex items-center gap-1.5">
            <h3 className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
              Parent Account &amp; Cloud Sync
            </h3>
            <HelpTip
              align="left"
              text="Sign in with your Parent Google Account to back up every child's points, stages, Slime & K-Pop gifts, and family rewards across all devices."
            />
          </div>

          <div className="p-4 sm:p-5 rounded-2xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                  user
                    ? 'bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C] text-[#2A7D4F] dark:text-[#4ADE80]'
                    : 'bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[#C27A0A] dark:text-[#F5B82E]'
                }`}
              >
                {user ? <Cloud className="w-5 h-5" /> : <CloudOff className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <div className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                  {user ? settings.displayName || user.displayName || 'Parent Account' : 'Local Family Mode (Not Synced)'}
                </div>
                <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-0.5 leading-relaxed">
                  {user
                    ? `${user.email} · ${cloudSyncing ? 'Syncing family data...' : 'Cloud Sync Active across devices'}`
                    : 'Sign in with Google to save all Kid Accounts, stars, collectibles, and rewards to your family cloud.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {user ? (
                <>
                  <Tooltip content="Open Parent Progress Tracker, Kid Account settings & Rewards approval" align="right">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenParentHub();
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] cursor-pointer whitespace-nowrap"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>Open Parent Hub</span>
                    </button>
                  </Tooltip>
                  <Tooltip content="Sign out of your Parent Google Account on this device" align="right">
                    <button
                      type="button"
                      onClick={() => void signOutParent()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FBFDF7] dark:hover:bg-[#1E2E23] cursor-pointer whitespace-nowrap"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </Tooltip>
                </>
              ) : (
                <>
                  <Tooltip content="Sign in with Google to sync family profiles across phones & tablets" align="right">
                    <button
                      type="button"
                      onClick={() => void signInWithGoogle()}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-xl bg-[#1C2B1E] text-white dark:bg-[#F5B82E] dark:text-[#1C2B1E] text-xs font-semibold hover:bg-[#2E4632] dark:hover:bg-[#FBBF24] cursor-pointer whitespace-nowrap"
                    >
                      <Cloud className="w-4 h-4 text-[#F5B82E] dark:text-[#1C2B1E]" />
                      <span>Sign In with Google</span>
                    </button>
                  </Tooltip>
                  <Tooltip content="Open Parent Hub with your 4-digit Parent PIN" align="right">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenParentHub();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 min-h-[42px] rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FEF5DF] dark:hover:bg-[#3A2E18] cursor-pointer whitespace-nowrap"
                    >
                      <Lock className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
                      <span>Parent Hub</span>
                    </button>
                  </Tooltip>
                </>
              )}
            </div>
          </div>

          {authError && (
            <div className="p-3.5 rounded-xl bg-[#FCECE8] dark:bg-[#331B18] border border-[#F2C3B7] dark:border-[#66332B] text-xs text-[#7F2D1D] dark:text-[#FCA5A5]">
              {authError}
            </div>
          )}
        </section>

        {/* SECTION 3: MEADOW DAY / NIGHT THEME */}
        <section className="pt-5 border-t border-[#EDF3E7] dark:border-[#24362A] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">Meadow Theme</h3>
            <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
              {preference === 'auto'
                ? `Auto follows local time (6am–7pm Day · 7pm–6am Night · currently ${theme === 'night' ? 'Night Meadow' : 'Day Meadow'})`
                : theme === 'night'
                  ? 'Cozy starlit Night Meadow active on this device'
                  : 'Sunlit Day Meadow active on this device'}
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] self-start sm:self-auto">
            {(
              [
                { id: 'auto', label: 'Auto', icon: <Sunrise className="w-3.5 h-3.5" /> },
                { id: 'day', label: 'Day', icon: <Sun className="w-3.5 h-3.5" /> },
                { id: 'night', label: 'Night', icon: <Moon className="w-3.5 h-3.5" /> },
              ] as Array<{ id: ThemePreference; label: string; icon: React.ReactNode }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  asmrAudio.playWoodTap(2);
                  setPreference(opt.id);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  preference === opt.id
                    ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs'
                    : 'text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0]'
                }`}
              >
                {opt.icon}
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </section>

        {/* SECTION 4: APP VERSION & OFFLINE WORD BANK */}
        <section className="pt-5 mt-5 border-t border-[#EDF3E7] dark:border-[#24362A]">
          <AppStatusCard />
        </section>
      </div>
    </div>
  );
};
