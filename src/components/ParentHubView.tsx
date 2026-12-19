import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  Cloud,
  CloudOff,
  Download,
  ExternalLink,
  Gift,
  KeyRound,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import type { BeeTier, ChildProfile, CustomWordList, ParentRewardIcon } from '../types';
import { useFamily } from '../context/FamilyContext';
import { CHILD_AVATARS, getMeadowRank, TIER_META } from '../data/badgesAndRanks';
import { getTierCounts, HIDDEN_GENERATED_WORD_COUNT, OFFICIAL_LIST_INFO, TOTAL_WORD_COUNT } from '../data/wordBank';
import { asmrAudio } from '../utils/asmrAudio';
import {
  exportCustomListToCsv,
  MAX_CUSTOM_LIST_WORDS,
  MINI_ROUND_SIZE,
  parseSchoolWordInput,
  triggerTextDownload,
} from '../utils/memoryTricks';
import { ChildAvatarIcon } from './MeadowArtwork';
import { WordFileDropzone } from './PersonalListImportModal';
import { PWAInstallButton } from './PWAControls';
import { HelpTip, Tooltip } from './Tooltip';

function getLast7DateKeys(): { key: string; label: string }[] {
  const days: { key: string; label: string }[] = [];
  const weekdayFmt = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date();
    d.setDate(d.getDate() - offset);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    days.push({ key, label: weekdayFmt.format(d) });
  }
  return days;
}

export const ParentHubView: React.FC<{ onReturnToKidMode: () => void }> = ({
  onReturnToKidMode,
}) => {
  const {
    user,
    cloudSyncing,
    authError,
    syncError,
    clearSyncError,
    settings,
    childrenList,
    activeChild,
    selectChild,
    allProgressByChild,
    allSessionsByChild,
    customRewards,
    rewardClaims,
    customWordLists,
    signInWithGoogle,
    signOutParent,
    addChildProfile,
    updateChildProfile,
    deleteChildProfile,
    resetChildProgress,
    toggleFocusWord,
    updateParentPin,
    updateParentDisplayName,
    addParentReward,
    deleteParentReward,
    resolveRewardClaim,
    addCustomWordList,
    updateCustomWordList,
    deleteCustomWordList,
  } = useFamily();
  // Two-tap confirm: deleting a profile or resetting progress wipes that child's history for good.
  const [confirmDeleteChildId, setConfirmDeleteChildId] = useState<string | null>(null);
  const [confirmResetChildId, setConfirmResetChildId] = useState<string | null>(null);
  const [childActionBanner, setChildActionBanner] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAge, setNewAge] = useState(8);
  const [newAvatar, setNewAvatar] = useState<string>('clover');
  const [newTier, setNewTier] = useState<BeeTier>('one_bee');
  const [newGoal, setNewGoal] = useState<5 | 10 | 15>(10);
  const [newKidPin, setNewKidPin] = useState('');

  const [editingChildId, setEditingChildId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editAge, setEditAge] = useState(8);
  const [editAvatar, setEditAvatar] = useState<string>('zinnia');
  const [editTier, setEditTier] = useState<BeeTier>('one_bee');
  const [editGoal, setEditGoal] = useState<5 | 10 | 15>(10);
  const [editKidPin, setEditKidPin] = useState('');

  const [rewardTitle, setRewardTitle] = useState('');
  const [rewardDesc, setRewardDesc] = useState('');
  const [rewardCost, setRewardCost] = useState(150);
  const [rewardIcon, setRewardIcon] = useState<ParentRewardIcon>('star');

  const [parentNameDraft, setParentNameDraft] = useState(settings.displayName);
  const [parentNameSaved, setParentNameSaved] = useState(false);
  const [pinDraft, setPinDraft] = useState(settings.parentPin);
  const [pinSavedMsg, setPinSavedMsg] = useState(false);

  // Custom School Spelling Lists builder state
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [listTitle, setListTitle] = useState('');
  const [listChildId, setListChildId] = useState<string>('all');
  const [listTestDate, setListTestDate] = useState('');
  const [listWordsRaw, setListWordsRaw] = useState('');
  const [listSavedBanner, setListSavedBanner] = useState<string | null>(null);

  const parsedSchoolPreview = useMemo(() => parseSchoolWordInput(listWordsRaw), [listWordsRaw]);

  const pendingClaims = useMemo(
    () => rewardClaims.filter((c) => c.status === 'pending'),
    [rewardClaims]
  );

  const selectedProgressMap = allProgressByChild[activeChild.id] || {};
  const selectedSessions = allSessionsByChild[activeChild.id] || [];
  const tierCounts = useMemo(() => getTierCounts(), []);

  // Compute Parent Dashboard Analytics
  const analytics = useMemo(() => {
    const progressValues = Object.values(selectedProgressMap);
    const masteredTotal = progressValues.filter((p) => p.status === 'mastered').length;
    const totalAttempts = progressValues.reduce((sum, p) => sum + p.attempts, 0);
    const totalCorrect = progressValues.reduce((sum, p) => sum + p.correctCount, 0);
    const accuracyPct = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

    const tierMastered: Record<BeeTier, number> = {
      one_bee: progressValues.filter((p) => p.tier === 'one_bee' && p.status === 'mastered').length,
      two_bee: progressValues.filter((p) => p.tier === 'two_bee' && p.status === 'mastered').length,
      three_bee: progressValues.filter((p) => p.tier === 'three_bee' && p.status === 'mastered').length,
    };

    const days = getLast7DateKeys();
    const dayPointsMap: Record<string, number> = {};
    const dayWordsMap: Record<string, number> = {};
    let weeklySeconds = 0;

    const validKeySet = new Set(days.map((d) => d.key));
    for (const s of selectedSessions) {
      if (validKeySet.has(s.dateKey)) {
        dayPointsMap[s.dateKey] = (dayPointsMap[s.dateKey] || 0) + s.pointsEarned;
        dayWordsMap[s.dateKey] = (dayWordsMap[s.dateKey] || 0) + s.wordsPracticed;
        weeklySeconds += s.durationSec;
      }
    }

    const weeklySeries = days.map((d) => ({
      ...d,
      points: dayPointsMap[d.key] || 0,
      words: dayWordsMap[d.key] || 0,
    }));

    const trickyWords = progressValues
      .filter((p) => p.attempts > p.correctCount || p.status === 'practicing')
      .sort((a, b) => {
        const aAcc = a.correctCount / Math.max(1, a.attempts);
        const bAcc = b.correctCount / Math.max(1, b.attempts);
        return aAcc - bAcc;
      })
      .slice(0, 12);

    return {
      masteredTotal,
      accuracyPct,
      totalAttempts,
      tierMastered,
      weeklySeries,
      weeklyMinutes: Math.max(0, Math.round(weeklySeconds / 60)),
      trickyWords,
    };
  }, [selectedProgressMap, selectedSessions]);

  const maxDayPoints = Math.max(50, ...analytics.weeklySeries.map((d) => d.points));
  const rank = getMeadowRank(activeChild.points);

  const handleCreateChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    if (newKidPin && !/^\d{4}$/.test(newKidPin)) return;
    asmrAudio.playHoneyPlop();
    await addChildProfile({
      name: newName,
      age: newAge,
      avatarId: newAvatar,
      activeTier: newTier,
      dailyGoal: newGoal,
      kidPin: newKidPin,
    });
    setNewName('');
    setNewKidPin('');
    setShowAddForm(false);
  };

  const openEditChild = (child: ChildProfile) => {
    setEditingChildId(child.id);
    setEditName(child.name);
    setEditAge(child.age);
    setEditAvatar(child.avatarId);
    setEditTier(child.activeTier);
    setEditGoal(child.dailyGoal);
    setEditKidPin(child.kidPin || '');
    setShowAddForm(false);
  };

  const handleSaveEditChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingChildId || !editName.trim()) return;
    if (editKidPin && !/^\d{4}$/.test(editKidPin)) return;
    asmrAudio.playHoneyPlop();
    await updateChildProfile(editingChildId, {
      name: editName,
      age: editAge,
      avatarId: editAvatar,
      activeTier: editTier,
      dailyGoal: editGoal,
      kidPin: editKidPin,
    });
    setEditingChildId(null);
  };

  const handleSaveParentName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!parentNameDraft.trim()) return;
    await updateParentDisplayName(parentNameDraft);
    asmrAudio.playHoneyPlop();
    setParentNameSaved(true);
    window.setTimeout(() => setParentNameSaved(false), 2200);
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinDraft)) return;
    await updateParentPin(pinDraft);
    asmrAudio.playHoneyPlop();
    setPinSavedMsg(true);
    window.setTimeout(() => setPinSavedMsg(false), 2200);
  };

  const handleAddReward = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rewardTitle.trim()) return;
    await addParentReward({
      title: rewardTitle,
      description: rewardDesc,
      costPoints: rewardCost,
      iconKind: rewardIcon,
    });
    setRewardTitle('');
    setRewardDesc('');
    setRewardCost(150);
  };

  const resetSchoolListForm = () => {
    setEditingListId(null);
    setListTitle('');
    setListChildId('all');
    setListTestDate('');
    setListWordsRaw('');
  };

  const startEditSchoolList = (list: CustomWordList) => {
    setEditingListId(list.id);
    setListTitle(list.title);
    setListChildId(list.childId);
    setListTestDate(list.testDate);
    setListWordsRaw(
      list.words
        .map((w) => (w.customHint ? `${w.word} - ${w.customHint}` : w.word))
        .join('\n')
    );
  };

  const handleSaveSchoolList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listTitle.trim() || parsedSchoolPreview.items.length === 0) return;

    if (editingListId) {
      await updateCustomWordList(editingListId, {
        title: listTitle,
        childId: listChildId,
        testDate: listTestDate,
        words: parsedSchoolPreview.items,
      });
      setListSavedBanner(`Updated “${listTitle.trim()}” (${parsedSchoolPreview.items.length} words).`);
    } else {
      await addCustomWordList({
        title: listTitle,
        childId: listChildId,
        testDate: listTestDate,
        words: parsedSchoolPreview.items,
        createdBy: 'parent',
      });
      setListSavedBanner(
        `Saved “${listTitle.trim()}” (${parsedSchoolPreview.items.length} words) for kids to practice right away.`
      );
    }

    resetSchoolListForm();
    window.setTimeout(() => setListSavedBanner(null), 2800);
  };

  return (
    <div className="space-y-8">
      {/* Top Parent Hub Header & Cloud Sync Banner */}
      <section className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8] mb-1">
            MeadowBee · Part of Beuk Studio · Parent Hub &amp; Cloud Sync
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#1C2B1E] dark:text-[#F2F7F0]">
            Progress Overview for {activeChild.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user ? (
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C]">
              <Cloud className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
              <div className="text-xs">
                <div className="font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  {cloudSyncing ? 'Syncing family data...' : 'Cloud Sync Active'}
                </div>
                <div className="text-[#516354] dark:text-[#A9BBA8]">{user.email}</div>
              </div>
              <button
                type="button"
                onClick={() => void signOutParent()}
                className="ml-2 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#18251C] border border-[#C6E5D0] dark:border-[#28543C] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FBFDF7] dark:hover:bg-[#1E2E23] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <Tooltip content="Sync family profiles, points & mastery across devices">
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1C2B1E] text-white dark:bg-[#F5B82E] dark:text-[#1C2B1E] text-xs font-semibold hover:bg-[#2C4230] dark:hover:bg-[#FBBF24] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <CloudOff className="w-4 h-4 text-[#F5B82E] dark:text-[#1C2B1E]" />
                <span>Sign In with Google for Cloud Sync</span>
              </button>
            </Tooltip>
          )}

          <button
            type="button"
            onClick={onReturnToKidMode}
            className="px-4 py-2.5 rounded-xl bg-[#E09114] text-white text-xs font-semibold hover:bg-[#C27A0A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Return to Kid Meadow
          </button>
        </div>
      </section>

      {authError && (
        <div className="p-4 rounded-xl bg-[#FCECE8] dark:bg-[#331B18] border border-[#F2C3B7] dark:border-[#66332B] text-xs text-[#7F2D1D] dark:text-[#FCA5A5]">
          {authError}
        </div>
      )}

      {syncError && (
        <div
          role="status"
          className="p-4 rounded-xl bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] text-xs text-[#5C3D05] flex items-center justify-between gap-3"
        >
          <span>{syncError}</span>
          <button
            type="button"
            onClick={clearSyncError}
            className="shrink-0 font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Kid Accounts Selector & Management */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <h2 className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">Kid Accounts</h2>
            <HelpTip
              align="left"
              text="Create and manage individual accounts for each child. Set an optional 4-digit Kid Passcode so siblings keep their own spelling points and collectibles private."
            />
          </div>
          <Tooltip content="Create a new Kid Account with its own spelling stats and collectibles" align="right">
            <button
              type="button"
              onClick={() => {
                setShowAddForm((v) => !v);
                setEditingChildId(null);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F] cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-[#2A7D4F] dark:text-[#4ADE80]" />
              <span>Add Kid Account</span>
            </button>
          </Tooltip>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {childrenList.map((child) => {
            const isSelected = child.id === activeChild.id;
            const cRank = getMeadowRank(child.points);
            const hasPin = Boolean(child.kidPin && /^\d{4}$/.test(child.kidPin));
            return (
              <div
                key={child.id}
                onClick={() => selectChild(child.id)}
                className={`p-4 rounded-2xl border bg-white dark:bg-[#18251C] cursor-pointer transition-colors flex items-center justify-between gap-3 ${
                  isSelected ? 'border-2 border-[#2A7D4F]' : 'border-[#DCE5D5] dark:border-[#2D4234] hover:border-[#B6C7AC] dark:hover:border-[#496953]'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <ChildAvatarIcon avatarId={child.avatarId} size="md" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display font-bold text-base text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                        {child.name} · Age {child.age}
                      </span>
                      {hasPin && (
                        <Tooltip content="Protected with a 4-digit Kid Passcode">
                          <span className="text-[#C27A0A] dark:text-[#F5B82E]">
                            <Lock className="w-3.5 h-3.5" />
                          </span>
                        </Tooltip>
                      )}
                    </div>
                    <div className="text-xs text-[#516354] dark:text-[#A9BBA8] font-mono tabular-nums truncate">
                      {child.points.toLocaleString()} pts · {TIER_META[child.activeTier].shortLabel} · {cRank.name}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Tooltip content={`Edit ${child.name}’s name, avatar, tier, or 4-digit Kid Passcode`} align="right">
                    <button
                      type="button"
                      aria-label={`Edit ${child.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditChild(child);
                      }}
                      className="w-8 h-8 rounded-lg text-[#516354] dark:text-[#A9BBA8] hover:text-[#2A7D4F] dark:hover:text-[#4ADE80] hover:bg-[#E8F5EC] dark:hover:bg-[#1C3D2C] flex items-center justify-center cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </Tooltip>
                  <Tooltip
                    align="right"
                    content={
                      confirmResetChildId === child.id
                        ? `Tap again to clear ${child.name}’s points, streaks, badges, and word history`
                        : `Reset ${child.name}’s spelling progress`
                    }
                  >
                    <button
                      type="button"
                      aria-label={
                        confirmResetChildId === child.id
                          ? `Confirm: reset progress for ${child.name}`
                          : `Reset progress for ${child.name}`
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteChildId(null);
                        if (confirmResetChildId !== child.id) {
                          setConfirmResetChildId(child.id);
                          return;
                        }
                        setConfirmResetChildId(null);
                        void resetChildProgress(child.id);
                        setChildActionBanner(`Reset all spelling progress for ${child.name}.`);
                      }}
                      onBlur={() => setConfirmResetChildId((id) => (id === child.id ? null : id))}
                      className={`h-8 rounded-lg flex items-center justify-center gap-1 cursor-pointer ${
                        confirmResetChildId === child.id
                          ? 'px-2 bg-[#C27A0A] text-white text-[11px] font-semibold'
                          : 'w-8 text-[#7B8B7D] dark:text-[#8CA38D] hover:text-[#C27A0A] dark:hover:text-[#F5B82E] hover:bg-[#FEF5DF] dark:hover:bg-[#3A2E18]'
                      }`}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {confirmResetChildId === child.id && <span>Reset?</span>}
                    </button>
                  </Tooltip>
                  <Tooltip
                    align="right"
                    content={
                      confirmDeleteChildId === child.id
                        ? `Tap again to permanently delete ${child.name}’s account and progress`
                        : `Delete ${child.name}’s Kid Account`
                    }
                  >
                    <button
                      type="button"
                      aria-label={
                        confirmDeleteChildId === child.id
                          ? `Confirm: permanently delete ${child.name}`
                          : `Delete ${child.name}`
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmResetChildId(null);
                        if (confirmDeleteChildId !== child.id) {
                          setConfirmDeleteChildId(child.id);
                          return;
                        }
                        setConfirmDeleteChildId(null);
                        if (editingChildId === child.id) setEditingChildId(null);
                        void deleteChildProfile(child.id);
                        setChildActionBanner(`Deleted ${child.name}’s Kid Account.`);
                      }}
                      onBlur={() => setConfirmDeleteChildId((id) => (id === child.id ? null : id))}
                      className={`h-8 rounded-lg flex items-center justify-center gap-1 cursor-pointer ${
                        confirmDeleteChildId === child.id
                          ? 'px-2 bg-[#D95B43] text-white text-[11px] font-semibold'
                          : 'w-8 text-[#7B8B7D] dark:text-[#8CA38D] hover:text-[#D95B43] dark:hover:text-[#F27E66] hover:bg-[#FCECE8] dark:hover:bg-[#44231E]'
                      }`}
                    >
                      <Trash2 className="w-4 h-4" />
                      {confirmDeleteChildId === child.id && <span>Delete?</span>}
                    </button>
                  </Tooltip>
                </div>
              </div>
            );
          })}
        </div>

        {childActionBanner && (
          <div className="p-3 rounded-xl bg-[#E8F5EC] dark:bg-[#152E21] border border-[#C6E5D0] dark:border-[#28543C] text-xs text-[#1C2B1E] dark:text-[#F2F7F0] flex items-center justify-between gap-3">
            <span>{childActionBanner}</span>
            <button
              type="button"
              onClick={() => setChildActionBanner(null)}
              className="font-semibold underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Edit Existing Kid Account Inline Panel */}
        {editingChildId && (
          <form
            onSubmit={(e) => void handleSaveEditChild(e)}
            className="bg-[#FBFDF7] dark:bg-[#131E16] border-2 border-[#2A7D4F]/35 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="font-display text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Edit Kid Account: {editName}
              </div>
              <button
                type="button"
                aria-label="Cancel editing kid account"
                onClick={() => setEditingChildId(null)}
                className="w-7 h-7 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8] flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">Kid’s Name</label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">Age</label>
                <input
                  type="number"
                  min={3}
                  max={18}
                  value={editAge}
                  onChange={(e) => setEditAge(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">Avatar</label>
                <select
                  value={editAvatar}
                  onChange={(e) => setEditAvatar(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-sm"
                >
                  {CHILD_AVATARS.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">Bee Tier</label>
                <select
                  value={editTier}
                  onChange={(e) => setEditTier(e.target.value as BeeTier)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-sm"
                >
                  <option value="one_bee">One Bee</option>
                  <option value="two_bee">Two Bee</option>
                  <option value="three_bee">Three Bee</option>
                </select>
              </div>
              <div>
                <div className="flex items-center gap-1 mb-1">
                  <label className="text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">Kid Passcode</label>
                  <HelpTip text="Optional 4-digit code for this child. Leave blank for instant tap-in." />
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={editKidPin}
                  onChange={(e) => setEditKidPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="None"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-sm font-mono text-center"
                />
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label="Daily word goal"
                  value={editGoal}
                  onChange={(e) => setEditGoal(Number(e.target.value) as 5 | 10 | 15)}
                  className="px-2.5 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-sm font-mono"
                >
                  <option value={5}>5/day</option>
                  <option value={10}>10/day</option>
                  <option value={15}>15/day</option>
                </select>
                <button
                  type="submit"
                  disabled={!editName.trim() || (editKidPin.length > 0 && editKidPin.length !== 4)}
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] disabled:opacity-45 cursor-pointer whitespace-nowrap"
                >
                  Save
                </button>
              </div>
            </div>
            <div className="pt-3 border-t border-[#DCE5D5] dark:border-[#2D4234] flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                Reset clears points, streaks, stages, and word history while keeping {editName || 'this'}’s profile. Delete removes the profile permanently.
              </p>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (!editingChildId) return;
                    setConfirmDeleteChildId(null);
                    if (confirmResetChildId !== editingChildId) {
                      setConfirmResetChildId(editingChildId);
                      return;
                    }
                    setConfirmResetChildId(null);
                    void resetChildProgress(editingChildId);
                    setChildActionBanner(`Reset all spelling progress for ${editName || 'this child'}.`);
                  }}
                  onBlur={() => setConfirmResetChildId((id) => (id === editingChildId ? null : id))}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    confirmResetChildId === editingChildId
                      ? 'bg-[#C27A0A] text-white'
                      : 'bg-[#FEF5DF] dark:bg-[#2E2514] border border-[#EFE0B8] dark:border-[#5A461C] text-[#8A5A0A] dark:text-[#FDE68A] hover:bg-[#FCEBBF] dark:hover:bg-[#46371B]'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{confirmResetChildId === editingChildId ? 'Tap Again to Reset' : 'Reset Progress'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!editingChildId) return;
                    setConfirmResetChildId(null);
                    if (confirmDeleteChildId !== editingChildId) {
                      setConfirmDeleteChildId(editingChildId);
                      return;
                    }
                    const targetId = editingChildId;
                    const targetName = editName || 'this child';
                    setConfirmDeleteChildId(null);
                    setEditingChildId(null);
                    void deleteChildProfile(targetId);
                    setChildActionBanner(`Deleted ${targetName}’s Kid Account.`);
                  }}
                  onBlur={() => setConfirmDeleteChildId((id) => (id === editingChildId ? null : id))}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    confirmDeleteChildId === editingChildId
                      ? 'bg-[#D95B43] text-white'
                      : 'bg-[#FCECE8] dark:bg-[#331B18] border border-[#F2C3B7] dark:border-[#66332B] text-[#9A3412] dark:text-[#FCA5A5] hover:bg-[#F9DCD5] dark:hover:bg-[#44231E]'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{confirmDeleteChildId === editingChildId ? 'Tap Again to Delete' : 'Delete Account'}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {showAddForm && (
          <form
            onSubmit={(e) => void handleCreateChild(e)}
            className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-5 grid sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end"
          >
            <div>
              <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">Child’s Name</label>
              <input
                type="text"
                required
                maxLength={40}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Leo"
                className="w-full px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">Age</label>
              <input
                type="number"
                min={3}
                max={18}
                value={newAge}
                onChange={(e) => setNewAge(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">Avatar</label>
              <select
                value={newAvatar}
                onChange={(e) => setNewAvatar(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm"
              >
                {CHILD_AVATARS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">Starting Tier</label>
              <select
                value={newTier}
                onChange={(e) => setNewTier(e.target.value as BeeTier)}
                className="w-full px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm"
              >
                <option value="one_bee">One Bee (Beginner)</option>
                <option value="two_bee">Two Bee (Intermediate)</option>
                <option value="three_bee">Three Bee (Champion)</option>
              </select>
            </div>

            <div>
              <div className="flex items-center gap-1 mb-1">
                <label className="text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">Kid Passcode</label>
                <HelpTip text="Optional 4-digit passcode so this child logs into their own locker." />
              </div>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={newKidPin}
                onChange={(e) => setNewKidPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Optional"
                className="w-full px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm font-mono text-center"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Daily word goal"
                value={newGoal}
                onChange={(e) => setNewGoal(Number(e.target.value) as 5 | 10 | 15)}
                className="px-2.5 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-sm font-mono"
              >
                <option value={5}>5/day</option>
                <option value={10}>10/day</option>
                <option value={15}>15/day</option>
              </select>
              <button
                type="submit"
                disabled={!newName.trim() || (newKidPin.length > 0 && newKidPin.length !== 4)}
                className="inline-flex items-center justify-center gap-1.5 flex-1 px-4 py-2 rounded-xl bg-[#2A7D4F] text-white text-sm font-semibold hover:bg-[#226640] disabled:opacity-45 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 5 Glanceable KPI Metrics (Tabular Numerals) */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4">
          <div className="text-xs text-[#516354] dark:text-[#A9BBA8] font-medium">Spelling Points</div>
          <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-1">
            {activeChild.points.toLocaleString()}
          </div>
          <div className="text-xs text-[#C27A0A] dark:text-[#F5B82E] mt-1">{rank.name}</div>
        </div>

        <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4">
          <div className="text-xs text-[#516354] dark:text-[#A9BBA8] font-medium">Words Mastered</div>
          <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-1">
            {analytics.masteredTotal}
          </div>
          <div className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1 tabular-nums">
            of {TOTAL_WORD_COUNT.toLocaleString()} words
          </div>
        </div>

        <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4">
          <div className="text-xs text-[#516354] dark:text-[#A9BBA8] font-medium">Overall Accuracy</div>
          <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-1">
            {analytics.accuracyPct}%
          </div>
          <div className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1 tabular-nums">
            {analytics.totalAttempts} total attempts
          </div>
        </div>

        <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4">
          <div className="text-xs text-[#516354] dark:text-[#A9BBA8] font-medium">Daily Streak</div>
          <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-1">
            {activeChild.streakDays}d
          </div>
          <div className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1 tabular-nums">
            {activeChild.unlockedBadgeIds.length} badges unlocked
          </div>
        </div>

        <div className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-4 col-span-2 md:col-span-1">
          <div className="text-xs text-[#516354] dark:text-[#A9BBA8] font-medium">Weekly Practice</div>
          <div className="font-mono text-2xl font-bold text-[#1C2B1E] dark:text-[#F2F7F0] tabular-nums mt-1">
            {analytics.weeklyMinutes} min
          </div>
          <div className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-1 tabular-nums">
            {selectedSessions.length} logged rounds
          </div>
        </div>
      </section>

      {/* Two-Column Analytics: 7-Day Points Chart + Tier Mastery */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 7-Day Points & Words Chart */}
        <div className="lg:col-span-7 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                7-Day Spelling Points Activity
              </h3>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
                Points earned per day by {activeChild.name} across all mini-games
              </p>
            </div>
            <span className="font-mono text-xs text-[#516354] dark:text-[#A9BBA8] tabular-nums">
              Goal: {activeChild.dailyGoal} words/day
            </span>
          </div>

          <div className="grid grid-cols-7 gap-3 items-end h-44 pt-4">
            {analytics.weeklySeries.map((day) => {
              const heightPct = day.points > 0 ? Math.max(12, Math.round((day.points / maxDayPoints) * 100)) : 6;
              return (
                <div key={day.key} className="flex flex-col items-center justify-end h-full gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                    {day.points > 0 ? `+${day.points}` : '0'}
                  </span>
                  <div className="w-full max-w-[38px] flex-1 flex items-end">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-300 ${
                        day.points > 0 ? 'bg-[#E09114]' : 'bg-[#EDF3E7] dark:bg-[#24362A]'
                      }`}
                      style={{ height: `${heightPct}%` }}
                      title={`${day.label}: ${day.points} pts, ${day.words} words`}
                    />
                  </div>
                  <span className="text-xs font-medium text-[#516354] dark:text-[#A9BBA8]">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Tier Mastery & Daily Goal Settings */}
        <div className="lg:col-span-5 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 flex flex-col justify-between gap-6">
          <div>
            <h3 className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
              Tier Progress
            </h3>
            <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mb-4">
              Mastery across One, Two & Three Bee tiers
            </p>

            <div className="space-y-4">
              {(['one_bee', 'two_bee', 'three_bee'] as BeeTier[]).map((tier) => {
                const count = analytics.tierMastered[tier];
                const total = tierCounts[tier];
                const pct = Math.min(100, Math.round((count / total) * 100));
                const meta = TIER_META[tier];
                return (
                  <div key={tier}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">{meta.label}</span>
                      <span className="font-mono text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                        {count} / {total.toLocaleString()} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-[#EDF3E7] dark:bg-[#24362A] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${Math.max(count > 0 ? 2 : 0, pct)}%`, backgroundColor: meta.accentColor }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Child Daily Goal & Active Tier Quick Controls */}
          <div className="pt-4 border-t border-[#EDF3E7] dark:border-[#24362A] flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">Daily Word Goal</div>
              <div className="text-[11px] text-[#516354] dark:text-[#A9BBA8]">Adjust how many words appear each day</div>
            </div>
            <div className="inline-flex gap-1 p-1 bg-[#F2F6EC] dark:bg-[#203025] rounded-xl border border-[#DCE5D5] dark:border-[#2D4234]">
              {([5, 10, 15] as const).map((goal) => (
                <Tooltip
                  key={goal}
                  content={`Set ${goal} words per day in ${activeChild.name}’s Daily List`}
                >
                  <button
                    type="button"
                    onClick={() => void updateChildProfile(activeChild.id, { dailyGoal: goal })}
                    className={`px-3 py-1 rounded-lg font-mono text-xs font-semibold cursor-pointer ${
                      activeChild.dailyGoal === goal
                        ? 'bg-white dark:bg-[#18251C] text-[#1C2B1E] dark:text-[#F2F7F0] shadow-xs'
                        : 'text-[#516354] dark:text-[#A9BBA8]'
                    }`}
                  >
                    {goal}
                  </button>
                </Tooltip>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Tricky Words Table + Parent PIN & Merriam-Webster Reference */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                Words to Practice Together
              </h3>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
                Tricky or in-progress words — pin any word into {activeChild.name}’s Daily List
              </p>
            </div>
          </div>

          {analytics.trickyWords.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#516354] dark:text-[#A9BBA8] bg-[#FBFDF7] dark:bg-[#131E16] rounded-xl border border-[#EDF3E7] dark:border-[#24362A]">
              No tricky words logged yet. As {activeChild.name} practices in Voice Bee or Letter Scramble, words needing review will appear here automatically.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#516354] dark:text-[#A9BBA8]">
                    <th className="py-2.5 pr-4">Word</th>
                    <th className="py-2.5 px-3">Tier</th>
                    <th className="py-2.5 px-3 text-right">Accuracy</th>
                    <th className="py-2.5 px-3 text-right">Attempts</th>
                    <th className="py-2.5 pl-3 text-right">Daily Focus</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF3E7] dark:divide-[#24362A] text-sm">
                  {analytics.trickyWords.map((wp) => {
                    const acc = Math.round((wp.correctCount / Math.max(1, wp.attempts)) * 100);
                    const isPinned = activeChild.focusWordIds.includes(wp.wordId);
                    return (
                      <tr key={wp.wordId} className="hover:bg-[#FBFDF7] dark:hover:bg-[#1E2E23]">
                        <td className="py-3 pr-4 font-display font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">{wp.word}</td>
                        <td className="py-3 px-3 text-xs text-[#516354] dark:text-[#A9BBA8]">
                          {TIER_META[wp.tier].shortLabel}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-[#1C2B1E] dark:text-[#F2F7F0]">
                          {acc}%
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-[#516354] dark:text-[#A9BBA8]">
                          {wp.attempts}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <Tooltip
                            content={
                              isPinned
                                ? 'Remove from Daily Focus List'
                                : 'Prioritize this word at the top of the Daily List'
                            }
                          >
                            <button
                              type="button"
                              onClick={() => void toggleFocusWord(activeChild.id, wp.wordId)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                isPinned
                                  ? 'bg-[#FEF5DF] dark:bg-[#2E2514] text-[#8A5A0A] dark:text-[#FDE68A] border border-[#EFE0B8] dark:border-[#5A461C]'
                                  : 'bg-[#F2F6EC] dark:bg-[#203025] text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#E7EFE0] dark:hover:bg-[#293D2F]'
                              }`}
                            >
                              <Star className="w-3 h-3" fill={isPinned ? 'currentColor' : 'none'} />
                              <span>{isPinned ? 'Pinned' : 'Add to Daily'}</span>
                            </button>
                          </Tooltip>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Parent Account Name, Gate PIN & Curriculum Citation */}
        <div className="lg:col-span-4 space-y-4">
          <form
            onSubmit={(e) => void handleSaveParentName(e)}
            className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 text-[#1C2B1E] dark:text-[#F2F7F0]">
              <h3 className="font-display text-base font-bold">Parent Account Name</h3>
              <HelpTip
                align="right"
                text="Shown in the Family Accounts switcher and synced to your Google family account."
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={80}
                value={parentNameDraft}
                onChange={(e) => setParentNameDraft(e.target.value)}
                placeholder="e.g., Mom & Dad"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
              />
              <button
                type="submit"
                disabled={!parentNameDraft.trim()}
                className="px-3.5 py-2 rounded-xl bg-[#1C2B1E] text-white dark:bg-[#F5B82E] dark:text-[#1C2B1E] text-xs font-semibold hover:bg-[#2C4230] dark:hover:bg-[#FBBF24] disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                Save
              </button>
            </div>
            {parentNameSaved && (
              <div className="text-xs font-medium text-[#2A7D4F] dark:text-[#4ADE80]">Parent name saved.</div>
            )}
          </form>

          <form
            onSubmit={(e) => void handleSavePin(e)}
            className="bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 text-[#1C2B1E] dark:text-[#F2F7F0]">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
                <h3 className="font-display text-base font-bold">Parent Gate PIN</h3>
              </div>
              <HelpTip
                align="right"
                text="Protects Parent Hub settings, Kid Account deletion, and Real-World Reward approvals from accidental taps."
              />
            </div>
            <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">
              Change the 4-digit code used to unlock the Parent Hub from kid mode.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={pinDraft}
                onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className="w-28 px-3 py-2 rounded-xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] font-mono text-base tracking-widest text-center"
              />
              <button
                type="submit"
                disabled={pinDraft.length !== 4}
                className="px-4 py-2 rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] disabled:opacity-45 cursor-pointer"
              >
                Save PIN
              </button>
            </div>
            {pinSavedMsg && (
              <div className="text-xs font-medium text-[#2A7D4F] dark:text-[#4ADE80]">PIN updated and synced.</div>
            )}
          </form>

          <div className="bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-5 space-y-2">
            <h3 className="font-display text-sm font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
              About the Word List
            </h3>
            <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
              {OFFICIAL_LIST_INFO ? (
                <>
                  MeadowBee includes the official {OFFICIAL_LIST_INFO.year} <em>Words of the Champions</em> list:{' '}
                  {OFFICIAL_LIST_INFO.count.toLocaleString()} words across One, Two and Three Bee, spellings and accepted alternate
                  spellings exactly as printed. The list prints spellings only, so definitions, origins and sentences for these
                  words show as <strong>not loaded yet</strong> until they are filled from Merriam-Webster.{' '}
                  {TOTAL_WORD_COUNT > OFFICIAL_LIST_INFO.count &&
                    `${(TOTAL_WORD_COUNT - OFFICIAL_LIST_INFO.count).toLocaleString()} hand-written practice words are included too.`}
                </>
              ) : (
                <>
                  MeadowBee currently includes {TOTAL_WORD_COUNT} hand-written practice words ({HIDDEN_GENERATED_WORD_COUNT.toLocaleString()} auto-generated entries with placeholder definitions are hidden).
                  These are <strong>not</strong> the official contest list, and the definitions have not yet been checked against Merriam-Webster.
                </>
              )}
            </p>
            <p className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed">
              Official study words (the School Spelling Bee Study List and <em>Words of the Champions</em>) come from Scripps, with Merriam-Webster Unabridged as the official dictionary. Check with your child’s school which list their bee uses.
            </p>
            <a
              href="https://spellingbee.com/resources"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F6899] dark:text-[#7DD3FC] hover:underline pt-1 mr-4"
            >
              <span>Scripps study resources</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href="https://unabridged.merriam-webster.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F6899] dark:text-[#7DD3FC] hover:underline pt-1"
            >
              <span>Visit Merriam-Webster Unabridged</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* Custom School Spelling Lists Builder & Manager */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[#1C2B1E] dark:text-[#F2F7F0]">
                <BookOpen className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
                <h3 className="font-display text-lg font-bold">
                  Custom School Spelling Lists
                </h3>
                <HelpTip
                  align="left"
                  text="Upload a .CSV or .TXT file or paste weekly teacher spelling lists here (up to 100 words). Lists over 10 words auto-split into bite-sized 10-word Mini Rounds—100% offline with zero AI latency."
                />
              </div>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-0.5">
                Import CSV/TXT files or paste up to 100 words for one child or all kids — ready instantly in Voice Bee, Flash Cards, and Scramble.
              </p>
            </div>
            {editingListId && (
              <button
                type="button"
                onClick={resetSchoolListForm}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F2F6EC] dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-semibold text-[#516354] dark:text-[#A9BBA8] hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel Edit</span>
              </button>
            )}
          </div>

          <form
            onSubmit={(e) => void handleSaveSchoolList(e)}
            className="space-y-4 p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234]"
          >
            <div className="grid sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                  List Title
                </label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={listTitle}
                  onChange={(e) => setListTitle(e.target.value)}
                  placeholder="e.g., Grade 3 · Week 14 Test"
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                  Assign To
                </label>
                <select
                  value={listChildId}
                  onChange={(e) => setListChildId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
                >
                  <option value="all">All Kids</option>
                  {childrenList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} only
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">
                  Test Date (Optional)
                </label>
                <input
                  type="date"
                  value={listTestDate}
                  onChange={(e) => setListTestDate(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-mono"
                />
              </div>
            </div>

            <WordFileDropzone
              compact
              onFileLoaded={(content, suggestedTitle) => {
                setListWordsRaw(content);
                if (!listTitle.trim() && suggestedTitle) {
                  setListTitle(suggestedTitle);
                }
              }}
            />

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">
                  Spelling Words (CSV, TXT, comma, or new line · up to {MAX_CUSTOM_LIST_WORDS} words)
                </label>
                <span className="font-mono text-[11px] text-[#516354] dark:text-[#A9BBA8] tabular-nums">
                  {parsedSchoolPreview.items.length}/{MAX_CUSTOM_LIST_WORDS} words
                </span>
              </div>
              <textarea
                rows={4}
                value={listWordsRaw}
                onChange={(e) => setListWordsRaw(e.target.value)}
                placeholder={'photosynthesis, chlorophyll, habitat\nOR CSV columns: word, hint\nnecessary, 1 collar and 2 sleeves'}
                className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-mono leading-relaxed resize-y"
              />
              {parsedSchoolPreview.items.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#516354] dark:text-[#A9BBA8]">
                  <span className="font-mono tabular-nums">
                    <strong className="text-[#2A7D4F] dark:text-[#4ADE80]">
                      {parsedSchoolPreview.matchedDictionaryCount}
                    </strong>{' '}
                    matched built-in words ·{' '}
                    <strong className="text-[#C27A0A] dark:text-[#F5B82E]">
                      {parsedSchoolPreview.enrichedOfflineCount}
                    </strong>{' '}
                    auto-generated (unverified)
                    {parsedSchoolPreview.items.length > MINI_ROUND_SIZE && (
                      <>
                        {' '}·{' '}
                        <strong className="text-[#1C2B1E] dark:text-[#F2F7F0]">
                          {Math.ceil(parsedSchoolPreview.items.length / MINI_ROUND_SIZE)} mini rounds of {MINI_ROUND_SIZE}
                        </strong>
                      </>
                    )}
                  </span>
                  {parsedSchoolPreview.truncatedCount > 0 ? (
                    <span className="text-[#C27A0A] dark:text-[#F5B82E] font-medium">
                      Kept first {MAX_CUSTOM_LIST_WORDS} ({parsedSchoolPreview.truncatedCount} extra trimmed)
                    </span>
                  ) : (
                    <span>Ready instantly offline with syllables &amp; memory tricks</span>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-[#516354] dark:text-[#A9BBA8]">Sample lists:</span>
                {[
                  {
                    label: 'Science Week (8 words)',
                    title: 'Science Week · Plants & Weather',
                    words:
                      'photosynthesis - how green plants turn sunlight into food\nchlorophyll\nhabitat\nevaporation\nprecipitation\necosystem\npollinator\natmosphere',
                  },
                  {
                    label: 'Classic Tricky Words (8 words)',
                    title: 'Friday Quiz · Classic Tricky Words',
                    words:
                      'because, necessary, separate, friend, wednesday, rhythm, calendar, tomorrow',
                  },
                ].map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    onClick={() => {
                      setEditingListId(null);
                      setListTitle(tpl.title);
                      setListWordsRaw(tpl.words);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FEF5DF] dark:hover:bg-[#3A2E18] hover:border-[#EFE0B8] dark:hover:border-[#7A5D24] transition-colors cursor-pointer"
                  >
                    + {tpl.label}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                disabled={!listTitle.trim() || parsedSchoolPreview.items.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] disabled:opacity-45 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{editingListId ? 'Update School List' : 'Save School List'}</span>
              </button>
            </div>

            {listSavedBanner && (
              <div className="text-xs font-semibold text-[#2A7D4F] dark:text-[#4ADE80]">{listSavedBanner}</div>
            )}
          </form>
        </div>

        {/* Saved Custom School & Personal Spelling Lists */}
        <div className="lg:col-span-5 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 space-y-4">
          <div>
            <h3 className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
              Active School &amp; Personal Lists ({customWordLists.length})
            </h3>
            <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-0.5">
              Includes parent-assigned school lists and personal CSV/TXT lists kids imported on their own profile.
            </p>
          </div>

          {customWordLists.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-[#516354] dark:text-[#A9BBA8] bg-[#FBFDF7] dark:bg-[#131E16] rounded-xl border border-[#EDF3E7] dark:border-[#24362A] space-y-1.5">
              <div className="font-semibold text-[#1C2B1E] dark:text-[#F2F7F0]">No school or personal lists yet</div>
              <p>
                Upload a CSV/TXT file or paste this week’s words on the left—or try a 1-click sample list to preview how kids study offline.
              </p>
            </div>
          ) : (
            <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
              {customWordLists.map((list) => {
                const assignedLabel =
                  list.childId === 'all'
                    ? 'All Kids'
                    : childrenList.find((c) => c.id === list.childId)?.name || 'Assigned Child';
                const originLabel = list.createdBy === 'kid' ? 'Kid Personal' : 'Parent';
                const roundCount = Math.ceil(list.words.length / MINI_ROUND_SIZE);
                return (
                  <div
                    key={list.id}
                    className={`p-4 rounded-xl border transition-colors space-y-2 ${
                      editingListId === list.id
                        ? 'bg-[#FEF5DF]/60 dark:bg-[#2E2514]/75 border-[#E09114]'
                        : 'bg-[#FBFDF7] dark:bg-[#131E16] border-[#DCE5D5] dark:border-[#2D4234]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-display font-bold text-sm text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                          {list.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#516354] dark:text-[#A9BBA8] font-mono tabular-nums mt-0.5">
                          <span>{list.words.length} words</span>
                          {roundCount > 1 && (
                            <>
                              <span>·</span>
                              <span className="text-[#2A7D4F] dark:text-[#4ADE80] font-semibold">
                                {roundCount} rounds
                              </span>
                            </>
                          )}
                          <span>·</span>
                          <span>{assignedLabel}</span>
                          <span>·</span>
                          <span className={list.createdBy === 'kid' ? 'text-[#1F6899] dark:text-[#7DD3FC] font-semibold' : ''}>
                            {originLabel}
                          </span>
                          {list.testDate && (
                            <>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 text-[#C27A0A] dark:text-[#F5B82E]">
                                <Calendar className="w-3 h-3" />
                                {list.testDate}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Tooltip content="Export this list as a CSV file" align="right">
                          <button
                            type="button"
                            aria-label={`Export ${list.title} as CSV`}
                            onClick={() => {
                              asmrAudio.playWoodTap(1);
                              const slug =
                                list.title
                                  .toLowerCase()
                                  .replace(/[^a-z0-9]+/g, '-')
                                  .replace(/^-|-$/g, '') || 'spelling-list';
                              triggerTextDownload(
                                `${slug}.csv`,
                                exportCustomListToCsv(list),
                                'text/csv;charset=utf-8'
                              );
                            }}
                            className="w-8 h-8 rounded-lg text-[#516354] dark:text-[#A9BBA8] hover:text-[#1F6899] dark:hover:text-[#7DD3FC] hover:bg-[#EAF4FB] dark:hover:bg-[#1C3649] flex items-center justify-center cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        </Tooltip>
                        <Tooltip content="Edit this spelling list" align="right">
                          <button
                            type="button"
                            aria-label={`Edit ${list.title}`}
                            onClick={() => startEditSchoolList(list)}
                            className="w-8 h-8 rounded-lg text-[#516354] dark:text-[#A9BBA8] hover:text-[#2A7D4F] dark:hover:text-[#4ADE80] hover:bg-[#E8F5EC] dark:hover:bg-[#1C3D2C] flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </Tooltip>
                        <Tooltip content="Delete this spelling list" align="right">
                          <button
                            type="button"
                            aria-label={`Delete ${list.title}`}
                            onClick={() => {
                              if (editingListId === list.id) resetSchoolListForm();
                              void deleteCustomWordList(list.id);
                            }}
                            className="w-8 h-8 rounded-lg text-[#7B8B7D] dark:text-[#8CA38D] hover:text-[#D95B43] dark:hover:text-[#F27E66] hover:bg-[#FCECE8] dark:hover:bg-[#44231E] flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </Tooltip>
                      </div>
                    </div>
                    <div className="text-xs text-[#516354] dark:text-[#A9BBA8] leading-relaxed line-clamp-2">
                      {list.words.map((w) => w.word).join(' · ')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Family Real-World Rewards Manager & Child Redemption Queue */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[#1C2B1E] dark:text-[#F2F7F0]">
                <Gift className="w-4 h-4 text-[#E09114]" />
                <h3 className="font-display text-lg font-bold">
                  Family Real-World Rewards Store
                </h3>
              </div>
              <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-0.5">
                Create custom real-world prizes kids can redeem with their earned Spelling Points.
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => void handleAddReward(e)}
            className="grid grid-cols-1 sm:grid-cols-12 gap-3 p-4 rounded-2xl bg-[#FBFDF7] dark:bg-[#131E16] border border-[#DCE5D5] dark:border-[#2D4234] items-end"
          >
            <div className="sm:col-span-5">
              <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">Reward Title</label>
              <input
                type="text"
                required
                maxLength={80}
                value={rewardTitle}
                onChange={(e) => setRewardTitle(e.target.value)}
                placeholder="e.g., Pick Sunday Pancake Toppings"
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">Points Cost</label>
              <input
                type="number"
                min={10}
                max={100000}
                step={10}
                value={rewardCost}
                onChange={(e) => setRewardCost(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1">Icon</label>
              <select
                value={rewardIcon}
                onChange={(e) => setRewardIcon(e.target.value as ParentRewardIcon)}
                className="w-full px-2.5 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
              >
                <option value="star">Star</option>
                <option value="slime">Slime</option>
                <option value="kpop">K-Pop</option>
                <option value="book">Story</option>
                <option value="movie">Movie</option>
                <option value="treat">Treat</option>
                <option value="park">Outing</option>
                <option value="craft">Craft</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 min-h-[36px] rounded-xl bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>
            <div className="sm:col-span-12 space-y-2.5">
              <input
                type="text"
                maxLength={200}
                value={rewardDesc}
                onChange={(e) => setRewardDesc(e.target.value)}
                placeholder="Optional cozy description (shown in your child's Rewards Vault)"
                className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-xs"
              />
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <span className="text-[11px] font-medium text-[#516354] dark:text-[#A9BBA8]">Quick-fill ideas:</span>
                {[
                  {
                    label: 'DIY Slime Kit (250 pts)',
                    title: 'Pick a New Slime Jar or DIY Slime Kit',
                    desc: 'Choose a fluffy, butter, or glitter slime jar—or make a custom batch at home!',
                    cost: 250,
                    icon: 'slime' as ParentRewardIcon,
                  },
                  {
                    label: 'K-Pop Photocard Pack (300 pts)',
                    title: 'K-Pop Photocard Pack or Mini Poster',
                    desc: 'Earn a real-world pack of K-Pop photocards, deco stickers, or a mini poster.',
                    cost: 300,
                    icon: 'kpop' as ParentRewardIcon,
                  },
                  {
                    label: 'K-Pop Album / Lightstick Goal (600 pts)',
                    title: 'Special K-Pop Mini-Album or Merch Prize',
                    desc: 'Big spelling milestone reward for conquering Boss Stages and building daily streaks!',
                    cost: 600,
                    icon: 'kpop' as ParentRewardIcon,
                  },
                ].map((idea) => (
                  <button
                    key={idea.label}
                    type="button"
                    onClick={() => {
                      setRewardTitle(idea.title);
                      setRewardDesc(idea.desc);
                      setRewardCost(idea.cost);
                      setRewardIcon(idea.icon);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[11px] font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FEF5DF] dark:hover:bg-[#3A2E18] hover:border-[#EFE0B8] dark:hover:border-[#7A5D24] transition-colors cursor-pointer"
                  >
                    + {idea.label}
                  </button>
                ))}
              </div>
            </div>
          </form>

          <div className="divide-y divide-[#EDF3E7] dark:divide-[#24362A]">
            {customRewards.map((r) => (
              <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-display font-bold text-sm text-[#1C2B1E] dark:text-[#F2F7F0] truncate">
                    {r.title}
                  </div>
                  <div className="text-xs text-[#516354] dark:text-[#A9BBA8] truncate">
                    <span className="font-mono font-semibold text-[#C27A0A] dark:text-[#F5B82E] tabular-nums">
                      {r.costPoints} pts
                    </span>
                    {r.description ? ` · ${r.description}` : ''}
                  </div>
                </div>
                <Tooltip content="Remove this reward from the store">
                  <button
                    type="button"
                    aria-label={`Remove ${r.title}`}
                    onClick={() => void deleteParentReward(r.id)}
                    className="w-8 h-8 rounded-lg text-[#7B8B7D] dark:text-[#8CA38D] hover:text-[#D95B43] dark:hover:text-[#F27E66] hover:bg-[#FCECE8] dark:hover:bg-[#44231E] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </Tooltip>
              </div>
            ))}
          </div>
        </div>

        {/* Pending Child Redemption Requests Queue */}
        <div className="lg:col-span-5 bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] rounded-2xl p-6 space-y-4">
          <div>
            <h3 className="font-display text-lg font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
              Pending Reward Requests ({pendingClaims.length})
            </h3>
            <p className="text-xs text-[#516354] dark:text-[#A9BBA8] mt-0.5">
              Approve when delivered, or refund to return points back to your child’s balance.
            </p>
          </div>

          {pendingClaims.length === 0 ? (
            <div className="py-8 px-4 text-center text-xs text-[#516354] dark:text-[#A9BBA8] bg-[#FBFDF7] dark:bg-[#131E16] rounded-xl border border-[#EDF3E7] dark:border-[#24362A]">
              No pending requests right now. When {activeChild.name} redeems a family reward in the Rewards Vault, it will show up here for approval.
            </div>
          ) : (
            <div className="space-y-3">
              {pendingClaims.map((claim) => (
                <div
                  key={claim.id}
                  className="p-4 rounded-xl bg-[#FEF5DF]/60 dark:bg-[#2E2514]/75 border border-[#EFE0B8] dark:border-[#5A461C] space-y-3"
                >
                  <div>
                    <div className="text-xs font-semibold text-[#8A5A0A] dark:text-[#FDE68A]">
                      {claim.childName} requested · {claim.costPoints} pts
                    </div>
                    <div className="font-display text-base font-bold text-[#1C2B1E] dark:text-[#F2F7F0]">
                      {claim.rewardTitle}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Tooltip content="Mark this reward as approved and delivered">
                      <button
                        type="button"
                        onClick={() => void resolveRewardClaim(claim.id, 'approved')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#2A7D4F] text-white text-xs font-semibold hover:bg-[#226640] cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Approve &amp; Deliver</span>
                      </button>
                    </Tooltip>
                    <Tooltip content="Decline request and refund points back to your child">
                      <button
                        type="button"
                        onClick={() => void resolveRewardClaim(claim.id, 'refunded')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] text-[#516354] dark:text-[#A9BBA8] text-xs font-semibold hover:bg-[#F2F6EC] dark:hover:bg-[#273B2D] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Refund Points</span>
                      </button>
                    </Tooltip>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Install MeadowBee Android PWA Card */}
      <PWAInstallButton variant="card" />
    </div>
  );
};
