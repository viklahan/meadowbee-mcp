import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, OperationType, reportFirestoreError } from '../firebase';
import type {
  BadgeDefinition,
  BeeTier,
  ChildProfile,
  CustomWordItem,
  CustomWordList,
  ParentReward,
  ParentRewardIcon,
  ParentSettings,
  PracticeMode,
  PracticeSession,
  RewardClaim,
  StageCompletionSummary,
  StageDefinition,
  WordEntry,
  WordProgress,
} from '../types';
import {
  calculateSpellingPoints,
  DAILY_LIST_COMPLETION_BONUS,
  evaluateNewlyUnlockedBadges,
  getTodayDateKey,
  type PointAwardBreakdown,
} from '../data/badgesAndRanks';
import {
  computeStageStars,
  DEFAULT_PARENT_REWARDS,
  getDigitalGiftById,
} from '../data/stagesAndGifts';
import { asmrAudio } from '../utils/asmrAudio';
import { isValidParentPin, type FamilyLoadStatus } from './familySetup';

const LOCAL_STORAGE_KEY = 'meadowbee_family_v1';

interface LocalSnapshot {
  /** Firebase uid of the account this cache belongs to; another account never sees it. */
  ownerUid?: string;
  settings: ParentSettings;
  children: ChildProfile[];
  progressByChild: Record<string, Record<string, WordProgress>>;
  sessionsByChild: Record<string, PracticeSession[]>;
  customRewards?: ParentReward[];
  rewardClaims?: RewardClaim[];
  customWordLists?: CustomWordList[];
}

function normalizeChild(raw: Partial<ChildProfile> & { id: string }): ChildProfile {
  const name = raw.id === 'child_maya' && raw.name === 'Maya' ? 'Myra' : String(raw.name || 'Speller');
  const points = Math.max(0, Number(raw.points || 0));
  const spentPoints = Math.min(points, Math.max(0, Number(raw.spentPoints || 0)));
  return {
    id: raw.id,
    name,
    age: Math.min(18, Math.max(3, Number(raw.age || 8))),
    avatarId: raw.avatarId === 'barnaby' ? 'zinnia' : String(raw.avatarId || 'zinnia'),
    activeTier: (raw.activeTier as BeeTier) || 'one_bee',
    dailyGoal: ([5, 10, 15].includes(Number(raw.dailyGoal)) ? Number(raw.dailyGoal) : 10) as 5 | 10 | 15,
    points,
    spentPoints,
    todayPoints: Math.max(0, Number(raw.todayPoints || 0)),
    bestCombo: Math.max(0, Number(raw.bestCombo || 0)),
    streakDays: Math.max(0, Number(raw.streakDays || 0)),
    lastPracticeDate: String(raw.lastPracticeDate || ''),
    unlockedBadgeIds: Array.isArray(raw.unlockedBadgeIds) ? raw.unlockedBadgeIds.map(String) : [],
    focusWordIds: Array.isArray(raw.focusWordIds) ? raw.focusWordIds.map(String) : [],
    dailyCompletedWordIds: Array.isArray(raw.dailyCompletedWordIds)
      ? raw.dailyCompletedWordIds.map(String)
      : [],
    dailyCompletedDate: String(raw.dailyCompletedDate || getTodayDateKey()),
    stageStars:
      raw.stageStars && typeof raw.stageStars === 'object'
        ? Object.fromEntries(
            Object.entries(raw.stageStars).map(([k, v]) => [k, Math.min(3, Math.max(0, Number(v) || 0))])
          )
        : {},
    ownedGiftIds: Array.isArray(raw.ownedGiftIds) ? raw.ownedGiftIds.map(String) : [],
    equippedCostumeId: String(raw.equippedCostumeId || ''),
    equippedGardenIds: Array.isArray(raw.equippedGardenIds)
      ? raw.equippedGardenIds.map(String).slice(0, 6)
      : [],
    kidPin: typeof raw.kidPin === 'string' && /^\d{4}$/.test(raw.kidPin) ? raw.kidPin : '',
  };
}

/**
 * Stand-in so `activeChild` is never undefined while there are no children yet. It is never
 * written to Firestore and never rendered: the app gate (familySetup.ts) shows first-run setup
 * until a real child exists.
 */
function placeholderChild(): ChildProfile {
  return normalizeChild({
    id: 'child_none',
    name: 'Speller',
    age: 8,
    avatarId: 'zinnia',
    activeTier: 'one_bee',
    dailyGoal: 10,
    dailyCompletedDate: getTodayDateKey(),
  });
}

function createDefaultLocalState(): LocalSnapshot {
  return {
    settings: {
      displayName: '',
      email: '',
      parentPin: '',
      soundEnabled: true,
      activeChildId: '',
    },
    children: [],
    progressByChild: {},
    sessionsByChild: {},
    customRewards: DEFAULT_PARENT_REWARDS,
    rewardClaims: [],
    customWordLists: [],
  };
}

function loadLocalSnapshot(): LocalSnapshot {
  if (typeof window === 'undefined') return createDefaultLocalState();
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return createDefaultLocalState();
    const parsed = JSON.parse(raw) as LocalSnapshot;
    if (!parsed?.children?.length) return createDefaultLocalState();
    return {
      ownerUid: typeof parsed.ownerUid === 'string' ? parsed.ownerUid : undefined,
      settings: parsed.settings,
      children: parsed.children.map((c) => normalizeChild(c)),
      progressByChild: parsed.progressByChild || {},
      sessionsByChild: parsed.sessionsByChild || {},
      customRewards: (() => {
        if (!Array.isArray(parsed.customRewards) || parsed.customRewards.length === 0) {
          return DEFAULT_PARENT_REWARDS;
        }
        // Gently merge new Slime & K-Pop starter rewards if only the original 3 defaults exist
        const existingIds = new Set(parsed.customRewards.map((r) => r.id));
        const hasOnlyOriginalStarter =
          parsed.customRewards.length === 3 &&
          existingIds.has('pr_storytime') &&
          existingIds.has('pr_movie_night') &&
          existingIds.has('pr_park_treat');
        if (hasOnlyOriginalStarter) {
          return DEFAULT_PARENT_REWARDS;
        }
        return parsed.customRewards;
      })(),
      rewardClaims: Array.isArray(parsed.rewardClaims) ? parsed.rewardClaims : [],
      customWordLists: Array.isArray(parsed.customWordLists) ? parsed.customWordLists : [],
    };
  } catch {
    return createDefaultLocalState();
  }
}

function clearLocalSnapshot(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LOCAL_STORAGE_KEY);
  } catch {
    // Ignore storage errors in private browsing
  }
}

function saveLocalSnapshot(snap: LocalSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snap));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

function isYesterday(dateKey: string, todayKey: string): boolean {
  if (!dateKey || dateKey.length !== 10) return false;
  const d1 = new Date(`${dateKey}T12:00:00`);
  const d2 = new Date(`${todayKey}T12:00:00`);
  const diffDays = Math.round((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays === 1;
}

/**
 * useState + a ref that is updated SYNCHRONOUSLY on every set. Async handlers read the
 * ref, so back-to-back calls (double-taps, session→stage completion) always see the
 * latest value instead of the value from the last render.
 */
function useSyncedState<T>(
  initial: T
): [T, (next: React.SetStateAction<T>) => void, React.MutableRefObject<T>] {
  const [state, setState] = useState<T>(initial);
  const ref = useRef<T>(state);
  const set = useCallback((next: React.SetStateAction<T>) => {
    const value =
      typeof next === 'function' ? (next as (prev: T) => T)(ref.current) : next;
    ref.current = value;
    setState(value);
  }, []);
  return [state, set, ref];
}

export interface RecordWordResult {
  award: PointAwardBreakdown;
  dailyBonusAwarded: number;
  newlyUnlockedBadges: BadgeDefinition[];
}

interface FamilyContextValue {
  user: User | null;
  authReady: boolean;
  /** Cloud family load for the signed-in parent (drives the sign-in/setup gate). */
  familyLoadStatus: FamilyLoadStatus;
  /** Parent profile exists for this account (cloud, or this account's device cache). */
  hasParentProfile: boolean;
  /** First-run: create the parent profile with their own PIN, then their first child. */
  completeFirstSetup: (input: {
    /** Required only when the parent profile doesn't exist yet. */
    parentPin?: string;
    child: { name: string; age: number; avatarId: string; activeTier: BeeTier; dailyGoal: 5 | 10 | 15 };
  }) => Promise<void>;
  cloudSyncing: boolean;
  authError: string | null;
  /** Last background cloud-sync failure (null when healthy). Shown in the Parent Hub. */
  syncError: string | null;
  clearSyncError: () => void;
  settings: ParentSettings;
  childrenList: ChildProfile[];
  activeChild: ChildProfile;
  availablePoints: number;
  progressMap: Record<string, WordProgress>;
  sessions: PracticeSession[];
  allProgressByChild: Record<string, Record<string, WordProgress>>;
  allSessionsByChild: Record<string, PracticeSession[]>;
  customRewards: ParentReward[];
  rewardClaims: RewardClaim[];
  customWordLists: CustomWordList[];
  recentBadgeUnlock: BadgeDefinition | null;
  dismissBadgeUnlock: () => void;
  signInWithGoogle: () => Promise<void>;
  /** Verified email (Google accounts always; email/password after clicking the link). */
  emailVerified: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  /** Creates the account and emails a verification link. */
  createAccountWithEmail: (email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  /** After the user clicks the link: refresh the account (and its token) and continue. */
  recheckEmailVerified: () => Promise<boolean>;
  signOutParent: () => Promise<void>;
  selectChild: (childId: string) => void;
  toggleSound: () => void;
  updateParentPin: (newPin: string) => Promise<void>;
  updateParentDisplayName: (newName: string) => Promise<void>;
  addChildProfile: (input: {
    name: string;
    age: number;
    avatarId: string;
    activeTier: BeeTier;
    dailyGoal: 5 | 10 | 15;
    kidPin?: string;
  }) => Promise<void>;
  updateChildProfile: (
    childId: string,
    patch: Partial<
      Pick<ChildProfile, 'name' | 'age' | 'avatarId' | 'activeTier' | 'dailyGoal' | 'focusWordIds' | 'kidPin'>
    >
  ) => Promise<void>;
  deleteChildProfile: (childId: string) => Promise<void>;
  resetChildProgress: (childId: string) => Promise<void>;
  toggleFocusWord: (childId: string, wordId: string) => Promise<void>;
  recordWordAttempt: (params: {
    entry: WordEntry;
    correct: boolean;
    mode: PracticeMode;
    firstTry: boolean;
    comboCount: number;
    submittedAnswer?: string;
    extraBonusPoints?: number;
  }) => Promise<RecordWordResult>;
  recordPracticeSession: (params: {
    mode: PracticeMode;
    wordsPracticed: number;
    correctCount: number;
    pointsEarned: number;
    durationSec: number;
  }) => Promise<void>;
  recordStageCompletion: (params: {
    stage: StageDefinition;
    correctCount: number;
    totalCount: number;
  }) => Promise<StageCompletionSummary>;
  buyDigitalGift: (giftId: string) => Promise<boolean>;
  toggleEquipGift: (giftId: string) => Promise<void>;
  addParentReward: (input: {
    title: string;
    description: string;
    costPoints: number;
    iconKind: ParentRewardIcon;
  }) => Promise<void>;
  deleteParentReward: (rewardId: string) => Promise<void>;
  requestParentReward: (rewardId: string) => Promise<boolean>;
  resolveRewardClaim: (claimId: string, decision: 'approved' | 'refunded') => Promise<void>;
  addCustomWordList: (input: {
    title: string;
    childId: string;
    testDate: string;
    words: CustomWordItem[];
    createdBy?: 'parent' | 'kid';
  }) => Promise<CustomWordList | null>;
  updateCustomWordList: (
    listId: string,
    patch: {
      title: string;
      childId: string;
      testDate: string;
      words: CustomWordItem[];
    }
  ) => Promise<void>;
  deleteCustomWordList: (listId: string) => Promise<void>;
}

/** Firebase auth error codes → words a parent can act on. */
function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  if (code === 'auth/unauthorized-domain' || rawMessage.includes('auth/unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : '';
    const projectId = auth.app.options.projectId || 'meadowbee-533ca';
    return host
      ? `Domain "${host}" isn’t authorized in Firebase project "${projectId}". Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`
      : `This web address isn’t authorized in Firebase project "${projectId}". Add it under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'That email and password don\u2019t match an account.';
    case 'auth/email-already-in-use':
      return 'That email already has an account. Sign in instead, or reset the password.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/weak-password':
      return 'Choose a longer password.';
    case 'auth/too-many-requests':
      return 'Too many tries. Wait a few minutes and try again.';
    case 'auth/operation-not-allowed':
      return 'Email sign-in isn\u2019t switched on for MeadowBee yet. Ask the family admin.';
    case 'auth/network-request-failed':
      return 'No connection. Check your internet and try again.';
    default:
      return err instanceof Error ? err.message : 'Sign-in failed. Try again.';
  }
}

const FamilyContext = createContext<FamilyContextValue | null>(null);

export const FamilyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const initialLocal = useMemo(() => loadLocalSnapshot(), []);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [familyLoadStatus, setFamilyLoadStatus] = useState<FamilyLoadStatus>('idle');
  /**
   * Bumped on every sign-in change. A family load that finishes after a newer one started
   * (account A signs out / B signs in mid-load) must drop its results, or A's family would
   * land in B's session and be cached on the device under B's uid.
   */
  const loadGenRef = useRef(0);
  const [hasParentProfile, setHasParentProfile] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [syncError, setSyncError] = useState<string | null>(null);

  // State + synchronously-updated refs (see useSyncedState) for async handlers.
  const [settings, setSettings, settingsRef] = useSyncedState<ParentSettings>(initialLocal.settings);
  const [childrenList, setChildrenList, childrenRef] = useSyncedState<ChildProfile[]>(
    initialLocal.children
  );
  const [progressByChild, setProgressByChild, progressRef] = useSyncedState<
    Record<string, Record<string, WordProgress>>
  >(initialLocal.progressByChild);
  const [sessionsByChild, setSessionsByChild, sessionsRef] = useSyncedState<
    Record<string, PracticeSession[]>
  >(initialLocal.sessionsByChild);
  const [customRewards, setCustomRewards, rewardsRef] = useSyncedState<ParentReward[]>(
    initialLocal.customRewards || DEFAULT_PARENT_REWARDS
  );
  const [rewardClaims, setRewardClaims, claimsRef] = useSyncedState<RewardClaim[]>(
    initialLocal.rewardClaims || []
  );
  const [customWordLists, setCustomWordLists, customWordListsRef] = useSyncedState<CustomWordList[]>(
    initialLocal.customWordLists || []
  );
  const [recentBadgeUnlock, setRecentBadgeUnlock] = useState<BadgeDefinition | null>(null);

  useEffect(() => {
    asmrAudio.setEnabled(settings.soundEnabled);
  }, [settings.soundEnabled]);

  const reportSyncFailure = useCallback(
    (err: unknown, op: OperationType, path: string | null) => {
      setSyncError(reportFirestoreError(err, op, path));
    },
    []
  );

  /**
   * Fire-and-forget cloud write. Local state is already updated optimistically, so the
   * caller must never wait on the network: Firestore write promises only resolve on
   * server ack, which would freeze a game round while offline.
   */
  const syncToCloud = useCallback(
    (op: OperationType, path: string | null, task: () => Promise<unknown>) => {
      void task()
        .then(() => setSyncError(null))
        .catch((err) => reportSyncFailure(err, op, path));
    },
    [reportSyncFailure]
  );

  // Persist local snapshot as fast offline cache + guest store
  useEffect(() => {
    if (!user) return; // signed out: nothing is cached on this device
    saveLocalSnapshot({
      ownerUid: user.uid,
      settings,
      children: childrenList,
      progressByChild,
      sessionsByChild,
      customRewards,
      rewardClaims,
      customWordLists,
    });
  }, [
    settings,
    childrenList,
    progressByChild,
    sessionsByChild,
    customRewards,
    rewardClaims,
    customWordLists,
    user,
  ]);

  /** Forget every family in memory (sign-out, or a different account signed in). */
  const resetFamilyState = useCallback(() => {
    const empty = createDefaultLocalState();
    setSettings(empty.settings);
    setChildrenList([]);
    setProgressByChild({});
    setSessionsByChild({});
    setCustomRewards(DEFAULT_PARENT_REWARDS);
    setRewardClaims([]);
    setCustomWordLists([]);
    setHasParentProfile(false);
  }, []);

  // Load cloud data for an authenticated parent
  const loadCloudFamily = useCallback(async (firebaseUser: User) => {
    const uid = firebaseUser.uid;
    const gen = loadGenRef.current;
    const isCurrent = () => loadGenRef.current === gen && auth.currentUser?.uid === uid;
    setCloudSyncing(true);
    try {
      const parentRef = doc(db, 'users', uid);
      const parentSnap = await getDoc(parentRef);

      let loadedSettings: ParentSettings;
      if (parentSnap.exists()) {
        const d = parentSnap.data();
        loadedSettings = {
          displayName: String(d.displayName || firebaseUser.displayName || 'Parent'),
          email: String(d.email || firebaseUser.email || ''),
          parentPin: typeof d.parentPin === 'string' && /^\d{4}$/.test(d.parentPin) ? d.parentPin : '',
          soundEnabled: typeof d.soundEnabled === 'boolean' ? d.soundEnabled : true,
          activeChildId: String(d.activeChildId || ''),
        };
      } else {
        // Brand-new account: create nothing here. The parent picks their own PIN and adds
        // their first child in first-run setup (completeFirstSetup) - no pre-made child.
        loadedSettings = {
          displayName: (firebaseUser.displayName || 'Parent').slice(0, 80),
          email: (firebaseUser.email || '').slice(0, 160),
          parentPin: '',
          soundEnabled: settingsRef.current.soundEnabled,
          activeChildId: '',
        };
      }

      // Fetch children list
      const childrenSnap = await getDocs(
        query(collection(db, `users/${uid}/children`), where('ownerId', '==', uid), limit(20))
      );
      const loadedChildren: ChildProfile[] = [];
      const todayKey = getTodayDateKey();

      childrenSnap.forEach((docSnap) => {
        const d = docSnap.data();
        const isSameDay = d.dailyCompletedDate === todayKey;
        loadedChildren.push(
          normalizeChild({
            id: docSnap.id,
            name: String(d.name || 'Speller'),
            age: Number(d.age || 8),
            avatarId: String(d.avatarId || 'zinnia'),
            activeTier: (d.activeTier as BeeTier) || 'one_bee',
            dailyGoal: Number(d.dailyGoal || 10) as 5 | 10 | 15,
            points: Number(d.points || 0),
            spentPoints: Number(d.spentPoints || 0),
            todayPoints: isSameDay ? Number(d.todayPoints || 0) : 0,
            bestCombo: Number(d.bestCombo || 0),
            streakDays: Number(d.streakDays || 0),
            lastPracticeDate: String(d.lastPracticeDate || ''),
            unlockedBadgeIds: Array.isArray(d.unlockedBadgeIds) ? d.unlockedBadgeIds.map(String) : [],
            focusWordIds: Array.isArray(d.focusWordIds) ? d.focusWordIds.map(String) : [],
            dailyCompletedWordIds:
              isSameDay && Array.isArray(d.dailyCompletedWordIds)
                ? d.dailyCompletedWordIds.map(String)
                : [],
            dailyCompletedDate: todayKey,
            stageStars: (d.stageStars as Record<string, number>) || {},
            ownedGiftIds: Array.isArray(d.ownedGiftIds) ? d.ownedGiftIds.map(String) : [],
            equippedCostumeId: String(d.equippedCostumeId || ''),
            equippedGardenIds: Array.isArray(d.equippedGardenIds)
              ? d.equippedGardenIds.map(String)
              : [],
            kidPin: typeof d.kidPin === 'string' ? d.kidPin : '',
          })
        );
      });

      const validActiveId = loadedChildren.some((c) => c.id === loadedSettings.activeChildId)
        ? loadedSettings.activeChildId
        : loadedChildren[0]?.id ?? '';
      loadedSettings.activeChildId = validActiveId;

      // Load wordProgress and sessions per child + customRewards + rewardClaims
      const nextProgressMap: Record<string, Record<string, WordProgress>> = {};
      const nextSessionsMap: Record<string, PracticeSession[]> = {};

      await Promise.all([
        ...loadedChildren.map(async (child) => {
          const wpSnap = await getDocs(
            query(
              collection(db, `users/${uid}/children/${child.id}/wordProgress`),
              where('ownerId', '==', uid),
              limit(5000)
            )
          );
          const mapForChild: Record<string, WordProgress> = {};
          wpSnap.forEach((wpDoc) => {
            const d = wpDoc.data();
            mapForChild[wpDoc.id] = {
              wordId: String(d.wordId || wpDoc.id),
              word: String(d.word || ''),
              tier: (d.tier as BeeTier) || 'one_bee',
              attempts: Number(d.attempts || 0),
              correctCount: Number(d.correctCount || 0),
              streak: Number(d.streak || 0),
              status: (d.status as WordProgress['status']) || 'new',
              updatedAtMs: d.updatedAt?.toMillis?.() ?? Date.now(),
              ...(typeof d.lastAnswer === 'string' ? { lastAnswer: d.lastAnswer.slice(0, 64) } : {}),
              ...(typeof d.lastWrongAnswer === 'string'
                ? { lastWrongAnswer: d.lastWrongAnswer.slice(0, 64) }
                : {}),
              ...(d.lastOutcome === 'correct' || d.lastOutcome === 'wrong'
                ? { lastOutcome: d.lastOutcome }
                : {}),
              ...(typeof d.needsRevision === 'boolean' ? { needsRevision: d.needsRevision } : {}),
              ...(d.lastMode === 'flashcards' || d.lastMode === 'scramble' || d.lastMode === 'voice_bee'
                ? { lastMode: d.lastMode }
                : {}),
            };
          });
          nextProgressMap[child.id] = mapForChild;

          const sessSnap = await getDocs(
            query(
              collection(db, `users/${uid}/children/${child.id}/sessions`),
              where('ownerId', '==', uid),
              limit(1000)
            )
          );
          const listForChild: PracticeSession[] = [];
          sessSnap.forEach((sDoc) => {
            const d = sDoc.data();
            listForChild.push({
              id: sDoc.id,
              dateKey: String(d.dateKey || todayKey),
              mode: (d.mode as PracticeMode) || 'voice_bee',
              wordsPracticed: Number(d.wordsPracticed || 1),
              correctCount: Number(d.correctCount || 0),
              pointsEarned: Number(d.pointsEarned || 0),
              durationSec: Number(d.durationSec || 0),
              createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
            });
          });
          listForChild.sort((a, b) => b.createdAtMs - a.createdAtMs);
          nextSessionsMap[child.id] = listForChild;
        }),
        (async () => {
          const rSnap = await getDocs(
            query(collection(db, `users/${uid}/customRewards`), where('ownerId', '==', uid), limit(40))
          );
          const loadedRewards: ParentReward[] = [];
          rSnap.forEach((rDoc) => {
            const d = rDoc.data();
            loadedRewards.push({
              id: rDoc.id,
              title: String(d.title || 'Family Reward'),
              description: String(d.description || ''),
              costPoints: Number(d.costPoints || 100),
              iconKind: (d.iconKind as ParentRewardIcon) || 'star',
              active: d.active !== false,
              createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
            });
          });
          loadedRewards.sort((a, b) => a.costPoints - b.costPoints);
          if (!isCurrent()) return;
          setCustomRewards(loadedRewards.length > 0 ? loadedRewards : DEFAULT_PARENT_REWARDS);
        })(),
        (async () => {
          const cSnap = await getDocs(
            query(collection(db, `users/${uid}/rewardClaims`), where('ownerId', '==', uid), limit(100))
          );
          const loadedClaims: RewardClaim[] = [];
          cSnap.forEach((cDoc) => {
            const d = cDoc.data();
            loadedClaims.push({
              id: cDoc.id,
              childId: String(d.childId || ''),
              childName: String(d.childName || 'Speller'),
              rewardId: String(d.rewardId || ''),
              rewardTitle: String(d.rewardTitle || 'Reward'),
              costPoints: Number(d.costPoints || 0),
              status: (d.status as RewardClaim['status']) || 'pending',
              createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
              resolvedAtMs: d.updatedAt?.toMillis?.(),
            });
          });
          loadedClaims.sort((a, b) => b.createdAtMs - a.createdAtMs);
          if (!isCurrent()) return;
          setRewardClaims(loadedClaims);
        })(),
        (async () => {
          const wlSnap = await getDocs(
            query(collection(db, `users/${uid}/customWordLists`), where('ownerId', '==', uid), limit(25))
          );
          const loadedLists: CustomWordList[] = [];
          wlSnap.forEach((wlDoc) => {
            const d = wlDoc.data();
            const rawWords = Array.isArray(d.words) ? d.words : [];
            const sanitizedWords: CustomWordItem[] = rawWords
              .filter((w): w is { word: string; customHint?: string } => Boolean(w && typeof w.word === 'string'))
              .map((w) => ({
                word: String(w.word).trim().slice(0, 48),
                ...(typeof w.customHint === 'string' && w.customHint.trim()
                  ? { customHint: w.customHint.trim().slice(0, 140) }
                  : {}),
              }))
              .filter((w) => w.word.length > 0)
              .slice(0, 100);
            if (sanitizedWords.length > 0) {
              loadedLists.push({
                id: wlDoc.id,
                title: String(d.title || 'School Spelling List').slice(0, 80),
                childId: String(d.childId || 'all').slice(0, 64),
                testDate: typeof d.testDate === 'string' ? d.testDate.slice(0, 10) : '',
                words: sanitizedWords,
                createdBy: d.createdBy === 'kid' ? 'kid' : 'parent',
                createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
                updatedAtMs: d.updatedAt?.toMillis?.() ?? Date.now(),
              });
            }
          });
          loadedLists.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
          if (!isCurrent()) return;
          setCustomWordLists(loadedLists);
        })(),
      ]);

      if (!isCurrent()) return;
      setSettings(loadedSettings);
      setChildrenList(loadedChildren);
      setProgressByChild(nextProgressMap);
      setSessionsByChild(nextSessionsMap);
      setHasParentProfile(parentSnap.exists() && isValidParentPin(loadedSettings.parentPin));
      setFamilyLoadStatus('loaded');
    } catch (error) {
      if (!isCurrent()) return;
      reportSyncFailure(error, OperationType.GET, `users/${uid}`);
      // Keep whatever this account's device cache holds; the gate decides what to show.
      setFamilyLoadStatus('failed');
    } finally {
      setCloudSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (
      import.meta.env.DEV &&
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('demo_screenshot') === '1'
    ) {
      setHasParentProfile(true);
      setFamilyLoadStatus('loaded');
      setAuthReady(true);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      loadGenRef.current += 1; // any in-flight load belongs to the previous session
      if (!firebaseUser) {
        clearLocalSnapshot();
        resetFamilyState();
        setFamilyLoadStatus('idle');
      } else {
        const cached = loadLocalSnapshot();
        if (cached.ownerUid === firebaseUser.uid && cached.children.length > 0) {
          // This device's cache is this account's: usable offline until the cloud answers.
          setHasParentProfile(isValidParentPin(settingsRef.current.parentPin));
          setFamilyLoadStatus('loading');
        } else {
          // Cache from another account (or cleared after sign-out): never show stale data.
          clearLocalSnapshot();
          resetFamilyState();
          setFamilyLoadStatus('loading');
        }
      }
      setUser(firebaseUser);
      setEmailVerified(Boolean(firebaseUser?.emailVerified));
      setAuthReady(true);
      if (firebaseUser?.emailVerified) {
        void loadCloudFamily(firebaseUser);
      }
    });
    return unsubscribe;
  }, [loadCloudFamily, resetFamilyState]);

  const activeChild = useMemo(() => {
    const found = childrenList.find((c) => c.id === settings.activeChildId);
    return found || childrenList[0] || placeholderChild();
  }, [childrenList, settings.activeChildId]);

  const availablePoints = Math.max(0, activeChild.points - activeChild.spentPoints);

  const progressMap = useMemo(
    () => progressByChild[activeChild.id] || {},
    [progressByChild, activeChild.id]
  );

  const sessions = useMemo(
    () => sessionsByChild[activeChild.id] || [],
    [sessionsByChild, activeChild.id]
  );

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        setAuthError(friendlyAuthError(err));
      }
    }
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setAuthError(friendlyAuthError(err));
    }
  }, []);

  const createAccountWithEmail = useCallback(async (email: string, password: string) => {
    setAuthError(null);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await sendEmailVerification(cred.user);
    } catch (err) {
      setAuthError(friendlyAuthError(err));
    }
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      setAuthError(friendlyAuthError(err));
      throw err;
    }
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      setAuthError(friendlyAuthError(err));
      throw err;
    }
  }, []);

  const recheckEmailVerified = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return false;
    await reload(current);
    if (!current.emailVerified) return false;
    // Firestore rules read email_verified from the ID token: force a fresh one.
    await current.getIdToken(true);
    setEmailVerified(true);
    setFamilyLoadStatus('loading');
    loadGenRef.current += 1;
    void loadCloudFamily(current);
    return true;
  }, [loadCloudFamily]);

  const signOutParent = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const selectChild = useCallback(
    (childId: string) => {
      setSettings((prev) => ({ ...prev, activeChildId: childId }));
      if (user) {
        const path = `users/${user.uid}`;
        void updateDoc(doc(db, 'users', user.uid), {
          activeChildId: childId.slice(0, 64),
          updatedAt: serverTimestamp(),
        }).catch((err) => reportSyncFailure(err, OperationType.UPDATE, path));
      }
    },
    [user]
  );

  const toggleSound = useCallback(() => {
    const nextEnabled = !settingsRef.current.soundEnabled;
    asmrAudio.setEnabled(nextEnabled);
    if (nextEnabled) asmrAudio.playHoneyPlop();
    setSettings((prev) => ({ ...prev, soundEnabled: nextEnabled }));
    if (user) {
      const path = `users/${user.uid}`;
      void updateDoc(doc(db, 'users', user.uid), {
        soundEnabled: nextEnabled,
        updatedAt: serverTimestamp(),
      }).catch((err) => reportSyncFailure(err, OperationType.UPDATE, path));
    }
  }, [user]);

  const updateParentPin = useCallback(
    async (newPin: string) => {
      if (!/^\d{4}$/.test(newPin)) return;
      setSettings((prev) => ({ ...prev, parentPin: newPin }));
      if (user) {
        const path = `users/${user.uid}`;
        syncToCloud(OperationType.UPDATE, path, async () => {
          await updateDoc(doc(db, 'users', user.uid), {
            parentPin: newPin,
            updatedAt: serverTimestamp(),
          });
        });
      }
    },
    [user]
  );

  const updateParentDisplayName = useCallback(
    async (newName: string) => {
      const cleanName = newName.trim().slice(0, 80);
      if (!cleanName) return;
      setSettings((prev) => ({ ...prev, displayName: cleanName }));
      if (user) {
        const path = `users/${user.uid}`;
        syncToCloud(OperationType.UPDATE, path, async () => {
          await updateDoc(doc(db, 'users', user.uid), {
            displayName: cleanName,
            updatedAt: serverTimestamp(),
          });
        });
      }
    },
    [user]
  );

  const addChildProfile = useCallback(
    async (input: {
      name: string;
      age: number;
      avatarId: string;
      activeTier: BeeTier;
      dailyGoal: 5 | 10 | 15;
      kidPin?: string;
    }) => {
      const cleanName = input.name.trim().slice(0, 40) || 'Speller';
      const cleanAge = Math.min(18, Math.max(3, Math.round(input.age || 8)));
      const cleanKidPin =
        input.kidPin && /^\d{4}$/.test(input.kidPin.trim()) ? input.kidPin.trim() : '';
      const childId = `child_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const todayKey = getTodayDateKey();

      const newChild = normalizeChild({
        id: childId,
        name: cleanName,
        age: cleanAge,
        avatarId: input.avatarId || 'zinnia',
        activeTier: input.activeTier,
        dailyGoal: input.dailyGoal,
        dailyCompletedDate: todayKey,
        kidPin: cleanKidPin,
      });

      setChildrenList((prev) => [...prev, newChild]);
      setProgressByChild((prev) => ({ ...prev, [childId]: {} }));
      setSessionsByChild((prev) => ({ ...prev, [childId]: [] }));
      setSettings((prev) => ({ ...prev, activeChildId: childId }));

      if (user) {
        const path = `users/${user.uid}/children/${childId}`;
        syncToCloud(OperationType.CREATE, path, async () => {
          await setDoc(doc(db, 'users', user.uid, 'children', childId), {
            ownerId: user.uid,
            name: newChild.name,
            age: newChild.age,
            avatarId: newChild.avatarId,
            activeTier: newChild.activeTier,
            dailyGoal: newChild.dailyGoal,
            points: 0,
            spentPoints: 0,
            todayPoints: 0,
            bestCombo: 0,
            streakDays: 0,
            lastPracticeDate: '',
            unlockedBadgeIds: [],
            focusWordIds: [],
            dailyCompletedWordIds: [],
            dailyCompletedDate: todayKey,
            stageStars: {},
            ownedGiftIds: [],
            equippedCostumeId: '',
            equippedGardenIds: [],
            kidPin: newChild.kidPin,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await updateDoc(doc(db, 'users', user.uid), {
            activeChildId: childId,
            updatedAt: serverTimestamp(),
          });
        });
      }
    },
    [user]
  );

  const completeFirstSetup = useCallback(
    async (input: {
      parentPin?: string;
      child: { name: string; age: number; avatarId: string; activeTier: BeeTier; dailyGoal: 5 | 10 | 15 };
    }) => {
      if (!user) throw new Error('Sign in before setting up the family.');
      const uid = user.uid;
      const parentRef = doc(db, 'users', uid);
      // Parent profile first: child and reward writes are only allowed once it exists.
      // Awaited (not background sync) so a failure is shown on the setup screen.
      if (!hasParentProfile) {
        const pin = input.parentPin ?? '';
        if (!isValidParentPin(pin)) throw new Error('The parent PIN must be 4 digits.');
        const existing = await getDoc(parentRef);
        if (existing.exists()) {
          await updateDoc(parentRef, { parentPin: pin, updatedAt: serverTimestamp() });
        } else {
          await setDoc(parentRef, {
            ownerId: uid,
            displayName: (user.displayName || 'Parent').slice(0, 80),
            email: (user.email || '').slice(0, 160),
            parentPin: pin,
            soundEnabled: settingsRef.current.soundEnabled,
            activeChildId: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          await Promise.all(
            DEFAULT_PARENT_REWARDS.map((r) =>
              setDoc(doc(db, 'users', uid, 'customRewards', r.id), {
                ownerId: uid,
                title: r.title,
                description: r.description,
                costPoints: r.costPoints,
                iconKind: r.iconKind,
                active: r.active,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              })
            )
          );
        }
        setSettings((prev) => ({
          ...prev,
          displayName: prev.displayName || (user.displayName || 'Parent').slice(0, 80),
          email: prev.email || (user.email || '').slice(0, 160),
          parentPin: pin,
        }));
        setHasParentProfile(true);
      }
      await addChildProfile(input.child);
    },
    [user, hasParentProfile, addChildProfile]
  );

  const updateChildProfile = useCallback(
    async (
      childId: string,
      patch: Partial<
        Pick<ChildProfile, 'name' | 'age' | 'avatarId' | 'activeTier' | 'dailyGoal' | 'focusWordIds' | 'kidPin'>
      >
    ) => {
      const sanitizedPatch: Record<string, unknown> = {};
      if (patch.name !== undefined) sanitizedPatch.name = patch.name.trim().slice(0, 40) || 'Speller';
      if (patch.age !== undefined) sanitizedPatch.age = Math.min(18, Math.max(3, Math.round(patch.age)));
      if (patch.avatarId !== undefined) sanitizedPatch.avatarId = patch.avatarId;
      if (patch.activeTier !== undefined) sanitizedPatch.activeTier = patch.activeTier;
      if (patch.dailyGoal !== undefined) sanitizedPatch.dailyGoal = patch.dailyGoal;
      if (patch.focusWordIds !== undefined) sanitizedPatch.focusWordIds = patch.focusWordIds.slice(0, 50);
      if (patch.kidPin !== undefined) {
        const trimmed = patch.kidPin.trim();
        sanitizedPatch.kidPin = /^\d{4}$/.test(trimmed) ? trimmed : '';
      }

      setChildrenList((prev) =>
        prev.map((c) => (c.id === childId ? { ...c, ...sanitizedPatch } : c))
      );

      if (user) {
        const path = `users/${user.uid}/children/${childId}`;
        syncToCloud(OperationType.UPDATE, path, async () => {
          await updateDoc(doc(db, 'users', user.uid, 'children', childId), {
            ...sanitizedPatch,
            updatedAt: serverTimestamp(),
          });
        });
      }
    },
    [user]
  );

  const deleteChildSubcollections = useCallback(async (uid: string, childId: string) => {
    for (const sub of ['wordProgress', 'sessions'] as const) {
      const snap = await getDocs(
        query(
          collection(db, `users/${uid}/children/${childId}/${sub}`),
          where('ownerId', '==', uid),
          limit(5000)
        )
      );
      const docs = snap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }
  }, []);

  const resetChildProgress = useCallback(
    async (childId: string) => {
      setChildrenList((prev) =>
        prev.map((c) =>
          c.id === childId
            ? {
                ...c,
                points: 0,
                spentPoints: 0,
                todayPoints: 0,
                bestCombo: 0,
                streakDays: 0,
                lastPracticeDate: '',
                unlockedBadgeIds: [],
                dailyCompletedWordIds: [],
                dailyCompletedDate: '',
                stageStars: {},
                ownedGiftIds: [],
                equippedCostumeId: '',
                equippedGardenIds: [],
              }
            : c
        )
      );
      setProgressByChild((prev) => ({ ...prev, [childId]: {} }));
      setSessionsByChild((prev) => ({ ...prev, [childId]: [] }));

      if (user) {
        const uid = user.uid;
        const path = `users/${uid}/children/${childId}`;
        syncToCloud(OperationType.UPDATE, path, async () => {
          const childRef = doc(db, 'users', uid, 'children', childId);
          // Action 3 first so spentPoints becomes 0 before points resets to 0 (rules require spentPoints <= points)
          await updateDoc(childRef, {
            spentPoints: 0,
            ownedGiftIds: [],
            equippedCostumeId: '',
            equippedGardenIds: [],
            updatedAt: serverTimestamp(),
          });
          // Action 1 next: reset points, streak, daily completion, badges, and stage stars
          await updateDoc(childRef, {
            points: 0,
            todayPoints: 0,
            bestCombo: 0,
            streakDays: 0,
            lastPracticeDate: '',
            unlockedBadgeIds: [],
            dailyCompletedWordIds: [],
            dailyCompletedDate: '',
            stageStars: {},
            ownedGiftIds: [],
            updatedAt: serverTimestamp(),
          });
          await deleteChildSubcollections(uid, childId);
        });
      }
    },
    [user, deleteChildSubcollections, syncToCloud]
  );

  const deleteChildProfile = useCallback(
    async (childId: string) => {
      const remaining = childrenRef.current.filter((c) => c.id !== childId);
      const nextActiveId =
        settingsRef.current.activeChildId === childId
          ? (remaining[0]?.id ?? '')
          : settingsRef.current.activeChildId;

      setChildrenList(remaining);
      setSettings((prev) => ({ ...prev, activeChildId: nextActiveId }));
      setProgressByChild((prev) => {
        const next = { ...prev };
        delete next[childId];
        return next;
      });
      setSessionsByChild((prev) => {
        const next = { ...prev };
        delete next[childId];
        return next;
      });

      if (user) {
        const uid = user.uid;
        const path = `users/${uid}/children/${childId}`;
        syncToCloud(OperationType.DELETE, path, async () => {
          await deleteChildSubcollections(uid, childId);
          await deleteDoc(doc(db, 'users', uid, 'children', childId));
          await updateDoc(doc(db, 'users', uid), {
            activeChildId: nextActiveId,
            updatedAt: serverTimestamp(),
          });
        });
      }
    },
    [user, deleteChildSubcollections, syncToCloud]
  );

  const toggleFocusWord = useCallback(
    async (childId: string, wordId: string) => {
      const target = childrenRef.current.find((c) => c.id === childId);
      if (!target) return;
      const exists = target.focusWordIds.includes(wordId);
      const nextFocus = exists
        ? target.focusWordIds.filter((id) => id !== wordId)
        : [wordId, ...target.focusWordIds].slice(0, 50);
      await updateChildProfile(childId, { focusWordIds: nextFocus });
    },
    [updateChildProfile]
  );

  const recordWordAttempt = useCallback(
    async (params: {
      entry: WordEntry;
      correct: boolean;
      mode: PracticeMode;
      firstTry: boolean;
      comboCount: number;
      submittedAnswer?: string;
      extraBonusPoints?: number;
    }): Promise<RecordWordResult> => {
      const child =
        childrenRef.current.find((c) => c.id === settingsRef.current.activeChildId) ||
        childrenRef.current[0];
      const todayKey = getTodayDateKey();
      const childProgress = progressRef.current[child.id] || {};
      const existingWp = childProgress[params.entry.id];

      const nextAttempts = (existingWp?.attempts ?? 0) + 1;
      const nextCorrect = (existingWp?.correctCount ?? 0) + (params.correct ? 1 : 0);
      const nextWordStreak = params.correct ? (existingWp?.streak ?? 0) + 1 : 0;
      const nextStatus: WordProgress['status'] = !params.correct
        ? 'practicing'
        : nextCorrect >= 2 || (params.mode !== 'flashcards' && params.firstTry)
          ? 'mastered'
          : 'practicing';

      const cleanSubmitted = (params.submittedAnswer || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z]/g, '')
        .slice(0, 64);

      const wasRedBefore = Boolean(
        existingWp?.needsRevision === true ||
          existingWp?.lastOutcome === 'wrong' ||
          (existingWp && existingWp.attempts > existingWp.correctCount && existingWp.status !== 'mastered')
      );

      let nextLastAnswer: string;
      let nextLastWrongAnswer: string;
      let nextLastOutcome: 'correct' | 'wrong';
      let nextNeedsRevision: boolean;

      if (!params.correct) {
        nextLastAnswer = cleanSubmitted || existingWp?.lastAnswer || '';
        nextLastWrongAnswer = cleanSubmitted || existingWp?.lastWrongAnswer || '';
        nextLastOutcome = 'wrong';
        nextNeedsRevision = true;
      } else if (params.firstTry) {
        // Clean first-try answer flips Red -> Green cleanly
        nextLastAnswer = cleanSubmitted || params.entry.word.toLowerCase();
        nextLastWrongAnswer = '';
        nextLastOutcome = 'correct';
        nextNeedsRevision = false;
      } else {
        // Solved on retry (2nd+ attempt): preserve red revision flag & kid's wrong answer so it gets revised cleanly later
        nextLastAnswer = cleanSubmitted || params.entry.word.toLowerCase();
        nextLastWrongAnswer = existingWp?.lastWrongAnswer || '';
        nextLastOutcome = 'wrong';
        nextNeedsRevision = true;
      }

      const isComebackMastery = Boolean(
        params.correct &&
          ((wasRedBefore && params.firstTry) ||
            (existingWp &&
              existingWp.attempts > existingWp.correctCount &&
              existingWp.status !== 'mastered' &&
              nextStatus === 'mastered'))
      );

      const updatedWp: WordProgress = {
        wordId: params.entry.id,
        word: params.entry.word,
        tier: params.entry.tier,
        attempts: nextAttempts,
        correctCount: nextCorrect,
        streak: nextWordStreak,
        status: nextStatus,
        updatedAtMs: Date.now(),
        lastAnswer: nextLastAnswer,
        lastWrongAnswer: nextLastWrongAnswer,
        lastOutcome: nextLastOutcome,
        needsRevision: nextNeedsRevision,
        lastMode: params.mode,
      };

      const award: PointAwardBreakdown = params.correct
        ? calculateSpellingPoints({
            tier: params.entry.tier,
            mode: params.mode,
            firstTry: params.firstTry,
            comboCount: params.comboCount,
            isComebackMastery,
          })
        : { basePoints: 0, firstTryBonus: 0, voiceBonus: 0, comebackBonus: 0, multiplier: 1, totalPoints: 0 };

      const sameDay = child.dailyCompletedDate === todayKey;
      const baseDailyIds = sameDay ? child.dailyCompletedWordIds : [];
      const alreadyCompletedToday = baseDailyIds.includes(params.entry.id);
      const nextDailyIds =
        params.correct && !alreadyCompletedToday
          ? [...baseDailyIds, params.entry.id].slice(0, 50)
          : baseDailyIds;

      const justFinishedDailyGoal =
        params.correct &&
        baseDailyIds.length < child.dailyGoal &&
        nextDailyIds.length >= child.dailyGoal;
      const dailyBonusAwarded = justFinishedDailyGoal ? DAILY_LIST_COMPLETION_BONUS : 0;

      const extraBonus =
        params.correct && params.extraBonusPoints && params.extraBonusPoints > 0
          ? Math.min(100, Math.round(params.extraBonusPoints))
          : 0;
      if (extraBonus > 0) {
        award.totalPoints += extraBonus;
      }
      const totalPointsAdded = award.totalPoints + dailyBonusAwarded;

      let nextStreakDays = child.streakDays;
      if (params.correct) {
        if (child.lastPracticeDate === todayKey) {
          nextStreakDays = Math.max(1, child.streakDays);
        } else if (isYesterday(child.lastPracticeDate, todayKey)) {
          nextStreakDays = child.streakDays + 1;
        } else {
          nextStreakDays = 1;
        }
      }

      const nextChildProgressMap = {
        ...childProgress,
        [params.entry.id]: updatedWp,
      };

      const candidateChild: ChildProfile = {
        ...child,
        points: child.points + totalPointsAdded,
        todayPoints: (sameDay ? child.todayPoints : 0) + totalPointsAdded,
        bestCombo: Math.max(child.bestCombo, params.correct ? params.comboCount : 0),
        streakDays: nextStreakDays,
        lastPracticeDate: params.correct ? todayKey : child.lastPracticeDate,
        dailyCompletedWordIds: nextDailyIds,
        dailyCompletedDate: todayKey,
      };

      const newlyUnlockedBadges = evaluateNewlyUnlockedBadges({
        child: candidateChild,
        progressMap: nextChildProgressMap,
        sessions: sessionsRef.current[child.id] || [],
      });

      if (newlyUnlockedBadges.length > 0) {
        candidateChild.unlockedBadgeIds = [
          ...child.unlockedBadgeIds,
          ...newlyUnlockedBadges.map((b) => b.id),
        ].slice(0, 30);
        setRecentBadgeUnlock(newlyUnlockedBadges[0]);
        asmrAudio.playBadgeFanfare();
      }

      setProgressByChild((prev) => ({
        ...prev,
        [child.id]: nextChildProgressMap,
      }));
      setChildrenList((prev) => prev.map((c) => (c.id === child.id ? candidateChild : c)));

      if (user) {
        const wpPath = `users/${user.uid}/children/${child.id}/wordProgress/${params.entry.id}`;
        const childPath = `users/${user.uid}/children/${child.id}`;
        syncToCloud(OperationType.WRITE, existingWp ? childPath : wpPath, async () => {
          const wpDocRef = doc(db, 'users', user.uid, 'children', child.id, 'wordProgress', params.entry.id);
          if (existingWp) {
            await updateDoc(wpDocRef, {
              attempts: updatedWp.attempts,
              correctCount: updatedWp.correctCount,
              streak: updatedWp.streak,
              status: updatedWp.status,
              lastAnswer: updatedWp.lastAnswer || '',
              lastWrongAnswer: updatedWp.lastWrongAnswer || '',
              lastOutcome: updatedWp.lastOutcome || 'correct',
              needsRevision: Boolean(updatedWp.needsRevision),
              lastMode: updatedWp.lastMode || params.mode,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(wpDocRef, {
              ownerId: user.uid,
              childId: child.id,
              wordId: updatedWp.wordId,
              word: updatedWp.word,
              tier: updatedWp.tier,
              attempts: updatedWp.attempts,
              correctCount: updatedWp.correctCount,
              streak: updatedWp.streak,
              status: updatedWp.status,
              lastAnswer: updatedWp.lastAnswer || '',
              lastWrongAnswer: updatedWp.lastWrongAnswer || '',
              lastOutcome: updatedWp.lastOutcome || 'correct',
              needsRevision: Boolean(updatedWp.needsRevision),
              lastMode: updatedWp.lastMode || params.mode,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          await updateDoc(doc(db, 'users', user.uid, 'children', child.id), {
            points: candidateChild.points,
            todayPoints: candidateChild.todayPoints,
            bestCombo: candidateChild.bestCombo,
            streakDays: candidateChild.streakDays,
            lastPracticeDate: candidateChild.lastPracticeDate,
            unlockedBadgeIds: candidateChild.unlockedBadgeIds,
            dailyCompletedWordIds: candidateChild.dailyCompletedWordIds,
            dailyCompletedDate: candidateChild.dailyCompletedDate,
            updatedAt: serverTimestamp(),
          });
        });
      }

      return { award, dailyBonusAwarded, newlyUnlockedBadges };
    },
    [user]
  );

  const recordPracticeSession = useCallback(
    async (params: {
      mode: PracticeMode;
      wordsPracticed: number;
      correctCount: number;
      pointsEarned: number;
      durationSec: number;
    }) => {
      if (params.wordsPracticed <= 0) return;
      const child =
        childrenRef.current.find((c) => c.id === settingsRef.current.activeChildId) ||
        childrenRef.current[0];
      const sessionId = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const dateKey = getTodayDateKey();

      const newSession: PracticeSession = {
        id: sessionId,
        dateKey,
        mode: params.mode,
        wordsPracticed: Math.min(100, Math.max(1, params.wordsPracticed)),
        correctCount: Math.min(100, Math.max(0, params.correctCount)),
        pointsEarned: Math.min(50000, Math.max(0, params.pointsEarned)),
        durationSec: Math.min(7200, Math.max(0, Math.round(params.durationSec))),
        createdAtMs: Date.now(),
      };

      const nextSessions = [newSession, ...(sessionsRef.current[child.id] || [])];
      setSessionsByChild((prev) => ({
        ...prev,
        [child.id]: nextSessions,
      }));

      const newlyUnlocked = evaluateNewlyUnlockedBadges({
        child,
        progressMap: progressRef.current[child.id] || {},
        sessions: nextSessions,
      });

      let updatedBadgeIds = child.unlockedBadgeIds;
      if (newlyUnlocked.length > 0) {
        updatedBadgeIds = [...child.unlockedBadgeIds, ...newlyUnlocked.map((b) => b.id)].slice(0, 30);
        setChildrenList((prev) =>
          prev.map((c) => (c.id === child.id ? { ...c, unlockedBadgeIds: updatedBadgeIds } : c))
        );
        setRecentBadgeUnlock(newlyUnlocked[0]);
        asmrAudio.playBadgeFanfare();
      }

      if (user) {
        const sessPath = `users/${user.uid}/children/${child.id}/sessions/${sessionId}`;
        syncToCloud(OperationType.CREATE, sessPath, async () => {
          await setDoc(doc(db, 'users', user.uid, 'children', child.id, 'sessions', sessionId), {
            ownerId: user.uid,
            childId: child.id,
            dateKey: newSession.dateKey,
            mode: newSession.mode,
            wordsPracticed: newSession.wordsPracticed,
            correctCount: newSession.correctCount,
            pointsEarned: newSession.pointsEarned,
            durationSec: newSession.durationSec,
            createdAt: serverTimestamp(),
          });

          if (newlyUnlocked.length > 0) {
            await updateDoc(doc(db, 'users', user.uid, 'children', child.id), {
              unlockedBadgeIds: updatedBadgeIds,
              updatedAt: serverTimestamp(),
            });
          }
        });
      }
    },
    [user]
  );

  // Record 12-stage Meadow Map completion, star rating, boss gift & bonus points
  const recordStageCompletion = useCallback(
    async (params: {
      stage: StageDefinition;
      correctCount: number;
      totalCount: number;
    }): Promise<StageCompletionSummary> => {
      const child =
        childrenRef.current.find((c) => c.id === settingsRef.current.activeChildId) ||
        childrenRef.current[0];

      const starsEarned = computeStageStars(params.correctCount, params.totalCount);
      const previousStars = child.stageStars[params.stage.id] || 0;
      const passed = starsEarned >= 1;
      const isFirstClear = passed && previousStars === 0;
      const bonusPoints = isFirstClear ? params.stage.firstClearBonus : 0;

      const nextStageStars = {
        ...child.stageStars,
        [params.stage.id]: Math.max(previousStars, starsEarned),
      };

      let unlockedBossGiftId: string | undefined;
      let nextOwnedGifts = child.ownedGiftIds;
      if (passed && params.stage.bossGiftId && !child.ownedGiftIds.includes(params.stage.bossGiftId)) {
        unlockedBossGiftId = params.stage.bossGiftId;
        nextOwnedGifts = [...child.ownedGiftIds, params.stage.bossGiftId].slice(0, 50);
      }

      const todayKey = getTodayDateKey();
      const sameDay = child.dailyCompletedDate === todayKey;

      const candidateChild: ChildProfile = {
        ...child,
        points: child.points + bonusPoints,
        todayPoints: (sameDay ? child.todayPoints : 0) + bonusPoints,
        stageStars: nextStageStars,
        ownedGiftIds: nextOwnedGifts,
      };

      const newlyUnlockedBadges = evaluateNewlyUnlockedBadges({
        child: candidateChild,
        progressMap: progressRef.current[child.id] || {},
        sessions: sessionsRef.current[child.id] || [],
      });

      if (newlyUnlockedBadges.length > 0) {
        candidateChild.unlockedBadgeIds = [
          ...child.unlockedBadgeIds,
          ...newlyUnlockedBadges.map((b) => b.id),
        ].slice(0, 30);
        setRecentBadgeUnlock(newlyUnlockedBadges[0]);
      }

      if (passed) {
        asmrAudio.playBadgeFanfare();
      }

      setChildrenList((prev) => prev.map((c) => (c.id === child.id ? candidateChild : c)));

      if (user && passed) {
        const childPath = `users/${user.uid}/children/${child.id}`;
        syncToCloud(OperationType.UPDATE, childPath, async () => {
          await updateDoc(doc(db, 'users', user.uid, 'children', child.id), {
            points: candidateChild.points,
            todayPoints: candidateChild.todayPoints,
            stageStars: candidateChild.stageStars,
            ownedGiftIds: candidateChild.ownedGiftIds,
            unlockedBadgeIds: candidateChild.unlockedBadgeIds,
            updatedAt: serverTimestamp(),
          });
        });
      }

      return {
        stage: params.stage,
        starsEarned,
        previousStars,
        bonusPoints,
        unlockedBossGiftId,
        passed,
      };
    },
    [user]
  );

  // Buy a digital gift from Zinnia's Treasure Chest using spendable points
  const buyDigitalGift = useCallback(
    async (giftId: string): Promise<boolean> => {
      const gift = getDigitalGiftById(giftId);
      if (!gift) return false;

      const child =
        childrenRef.current.find((c) => c.id === settingsRef.current.activeChildId) ||
        childrenRef.current[0];

      if (child.ownedGiftIds.includes(giftId)) return false;
      const spendable = Math.max(0, child.points - child.spentPoints);
      if (spendable < gift.costPoints) return false;

      const nextSpent = child.spentPoints + gift.costPoints;
      const nextOwned = [...child.ownedGiftIds, giftId].slice(0, 50);
      const isWearable = gift.category === 'costume' || Boolean(gift.wearable);
      const isShelfItem =
        !isWearable &&
        (gift.category === 'garden' || gift.category === 'slime' || gift.category === 'kpop');
      const nextCostume = isWearable ? giftId : child.equippedCostumeId;
      const nextGarden =
        isShelfItem && !child.equippedGardenIds.includes(giftId)
          ? [...child.equippedGardenIds, giftId].slice(-6)
          : child.equippedGardenIds;

      const updatedChild: ChildProfile = {
        ...child,
        spentPoints: nextSpent,
        ownedGiftIds: nextOwned,
        equippedCostumeId: nextCostume,
        equippedGardenIds: nextGarden,
      };

      asmrAudio.playBadgeFanfare();
      setChildrenList((prev) => prev.map((c) => (c.id === child.id ? updatedChild : c)));

      if (user) {
        const childPath = `users/${user.uid}/children/${child.id}`;
        syncToCloud(OperationType.UPDATE, childPath, async () => {
          await updateDoc(doc(db, 'users', user.uid, 'children', child.id), {
            spentPoints: updatedChild.spentPoints,
            ownedGiftIds: updatedChild.ownedGiftIds,
            equippedCostumeId: updatedChild.equippedCostumeId,
            equippedGardenIds: updatedChild.equippedGardenIds,
            updatedAt: serverTimestamp(),
          });
        });
      }

      return true;
    },
    [user]
  );

  // Equip/unequip owned Zinnia costume or toggle Meadow Garden item
  const toggleEquipGift = useCallback(
    async (giftId: string) => {
      const gift = getDigitalGiftById(giftId);
      if (!gift) return;

      const child =
        childrenRef.current.find((c) => c.id === settingsRef.current.activeChildId) ||
        childrenRef.current[0];
      if (!child.ownedGiftIds.includes(giftId)) return;

      let nextCostume = child.equippedCostumeId;
      let nextGarden = child.equippedGardenIds;

      const isWearable = gift.category === 'costume' || Boolean(gift.wearable);
      const isShelfItem =
        !isWearable &&
        (gift.category === 'garden' || gift.category === 'slime' || gift.category === 'kpop');

      if (isWearable) {
        nextCostume = child.equippedCostumeId === giftId ? '' : giftId;
      } else if (isShelfItem) {
        const active = child.equippedGardenIds.includes(giftId);
        nextGarden = active
          ? child.equippedGardenIds.filter((id) => id !== giftId)
          : [...child.equippedGardenIds, giftId].slice(-6);
      } else {
        asmrAudio.playHoneyPlop();
        return;
      }

      asmrAudio.playWoodTap(4);
      setChildrenList((prev) =>
        prev.map((c) =>
          c.id === child.id
            ? { ...c, equippedCostumeId: nextCostume, equippedGardenIds: nextGarden }
            : c
        )
      );

      if (user) {
        const childPath = `users/${user.uid}/children/${child.id}`;
        syncToCloud(OperationType.UPDATE, childPath, async () => {
          await updateDoc(doc(db, 'users', user.uid, 'children', child.id), {
            equippedCostumeId: nextCostume,
            equippedGardenIds: nextGarden,
            updatedAt: serverTimestamp(),
          });
        });
      }
    },
    [user]
  );

  // Parent creates a custom real-world family reward
  const addParentReward = useCallback(
    async (input: {
      title: string;
      description: string;
      costPoints: number;
      iconKind: ParentRewardIcon;
    }) => {
      const cleanTitle = input.title.trim().slice(0, 80);
      if (!cleanTitle) return;
      const cleanDesc = input.description.trim().slice(0, 200);
      const cleanCost = Math.min(100000, Math.max(10, Math.round(input.costPoints || 100)));
      const rewardId = `pr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

      const newReward: ParentReward = {
        id: rewardId,
        title: cleanTitle,
        description: cleanDesc,
        costPoints: cleanCost,
        iconKind: input.iconKind || 'star',
        active: true,
        createdAtMs: Date.now(),
      };

      asmrAudio.playHoneyPlop();
      setCustomRewards((prev) => [...prev, newReward].sort((a, b) => a.costPoints - b.costPoints));

      if (user) {
        const path = `users/${user.uid}/customRewards/${rewardId}`;
        syncToCloud(OperationType.CREATE, path, async () => {
          await setDoc(doc(db, 'users', user.uid, 'customRewards', rewardId), {
            ownerId: user.uid,
            title: newReward.title,
            description: newReward.description,
            costPoints: newReward.costPoints,
            iconKind: newReward.iconKind,
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
      }
    },
    [user]
  );

  const deleteParentReward = useCallback(
    async (rewardId: string) => {
      setCustomRewards((prev) => prev.filter((r) => r.id !== rewardId));
      if (user) {
        const path = `users/${user.uid}/customRewards/${rewardId}`;
        syncToCloud(OperationType.DELETE, path, async () => {
          await deleteDoc(doc(db, 'users', user.uid, 'customRewards', rewardId));
        });
      }
    },
    [user]
  );

  // Child requests a real-world parent reward (reserves points in spentPoints)
  const requestParentReward = useCallback(
    async (rewardId: string): Promise<boolean> => {
      const reward = rewardsRef.current.find((r) => r.id === rewardId && r.active);
      if (!reward) return false;

      const child =
        childrenRef.current.find((c) => c.id === settingsRef.current.activeChildId) ||
        childrenRef.current[0];

      const spendable = Math.max(0, child.points - child.spentPoints);
      if (spendable < reward.costPoints) return false;

      const claimId = `clm_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const newClaim: RewardClaim = {
        id: claimId,
        childId: child.id,
        childName: child.name,
        rewardId: reward.id,
        rewardTitle: reward.title,
        costPoints: reward.costPoints,
        status: 'pending',
        createdAtMs: Date.now(),
      };

      const nextSpent = child.spentPoints + reward.costPoints;
      asmrAudio.playSuccessChime(3);

      setChildrenList((prev) =>
        prev.map((c) => (c.id === child.id ? { ...c, spentPoints: nextSpent } : c))
      );
      setRewardClaims((prev) => [newClaim, ...prev]);

      if (user) {
        const claimPath = `users/${user.uid}/rewardClaims/${claimId}`;
        syncToCloud(OperationType.CREATE, claimPath, async () => {
          await updateDoc(doc(db, 'users', user.uid, 'children', child.id), {
            spentPoints: nextSpent,
            updatedAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'users', user.uid, 'rewardClaims', claimId), {
            ownerId: user.uid,
            childId: newClaim.childId,
            childName: newClaim.childName,
            rewardId: newClaim.rewardId,
            rewardTitle: newClaim.rewardTitle,
            costPoints: newClaim.costPoints,
            status: 'pending',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
      }

      return true;
    },
    [user]
  );

  // Parent approves or declines+refunds a child's real-world reward request
  const resolveRewardClaim = useCallback(
    async (claimId: string, decision: 'approved' | 'refunded') => {
      const claim = claimsRef.current.find((c) => c.id === claimId);
      if (!claim || claim.status !== 'pending') return;

      const now = Date.now();
      setRewardClaims((prev) =>
        prev.map((c) =>
          c.id === claimId ? { ...c, status: decision, resolvedAtMs: now } : c
        )
      );

      let refundedSpent: number | null = null;
      if (decision === 'refunded') {
        const targetChild = childrenRef.current.find((c) => c.id === claim.childId);
        if (targetChild) {
          refundedSpent = Math.max(0, targetChild.spentPoints - claim.costPoints);
          setChildrenList((prev) =>
            prev.map((c) =>
              c.id === claim.childId ? { ...c, spentPoints: refundedSpent! } : c
            )
          );
        }
      }

      if (decision === 'approved') {
        asmrAudio.playBadgeFanfare();
      } else {
        asmrAudio.playPaperFlip();
      }

      if (user) {
        const claimPath = `users/${user.uid}/rewardClaims/${claimId}`;
        syncToCloud(OperationType.UPDATE, claimPath, async () => {
          await updateDoc(doc(db, 'users', user.uid, 'rewardClaims', claimId), {
            status: decision,
            updatedAt: serverTimestamp(),
          });
          if (decision === 'refunded' && refundedSpent !== null) {
            await updateDoc(doc(db, 'users', user.uid, 'children', claim.childId), {
              spentPoints: refundedSpent,
              updatedAt: serverTimestamp(),
            });
          }
        });
      }
    },
    [user]
  );

  const addCustomWordList = useCallback(
    async (input: {
      title: string;
      childId: string;
      testDate: string;
      words: CustomWordItem[];
      createdBy?: 'parent' | 'kid';
    }): Promise<CustomWordList | null> => {
      const cleanTitle = input.title.trim().slice(0, 80);
      const cleanChildId = (input.childId || 'all').trim().slice(0, 64) || 'all';
      const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(input.testDate.trim()) ? input.testDate.trim() : '';
      const cleanCreatedBy: 'parent' | 'kid' = input.createdBy === 'kid' ? 'kid' : 'parent';
      const cleanWords = input.words
        .map((w) => ({
          word: w.word.trim().slice(0, 48),
          ...(w.customHint && w.customHint.trim()
            ? { customHint: w.customHint.trim().slice(0, 140) }
            : {}),
        }))
        .filter((w) => w.word.length > 0)
        .slice(0, 100);

      if (!cleanTitle || cleanWords.length === 0) return null;

      const listId = `cwl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const now = Date.now();
      const newList: CustomWordList = {
        id: listId,
        title: cleanTitle,
        childId: cleanChildId,
        testDate: cleanDate,
        words: cleanWords,
        createdBy: cleanCreatedBy,
        createdAtMs: now,
        updatedAtMs: now,
      };

      asmrAudio.playHoneyPlop();
      setCustomWordLists((prev) => [newList, ...prev].slice(0, 25));

      if (user) {
        const path = `users/${user.uid}/customWordLists/${listId}`;
        syncToCloud(OperationType.CREATE, path, async () => {
          await setDoc(doc(db, 'users', user.uid, 'customWordLists', listId), {
            ownerId: user.uid,
            title: newList.title,
            childId: newList.childId,
            testDate: newList.testDate,
            words: newList.words,
            createdBy: newList.createdBy,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
      }

      return newList;
    },
    [user]
  );

  const updateCustomWordList = useCallback(
    async (
      listId: string,
      patch: {
        title: string;
        childId: string;
        testDate: string;
        words: CustomWordItem[];
      }
    ) => {
      const exists = customWordListsRef.current.find((l) => l.id === listId);
      if (!exists) return;

      const cleanTitle = patch.title.trim().slice(0, 80);
      const cleanChildId = (patch.childId || 'all').trim().slice(0, 64) || 'all';
      const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(patch.testDate.trim()) ? patch.testDate.trim() : '';
      const cleanWords = patch.words
        .map((w) => ({
          word: w.word.trim().slice(0, 48),
          ...(w.customHint && w.customHint.trim()
            ? { customHint: w.customHint.trim().slice(0, 140) }
            : {}),
        }))
        .filter((w) => w.word.length > 0)
        .slice(0, 100);

      if (!cleanTitle || cleanWords.length === 0) return;

      const now = Date.now();
      asmrAudio.playWoodTap(4);
      setCustomWordLists((prev) =>
        prev.map((l) =>
          l.id === listId
            ? {
                ...l,
                title: cleanTitle,
                childId: cleanChildId,
                testDate: cleanDate,
                words: cleanWords,
                updatedAtMs: now,
              }
            : l
        )
      );

      if (user) {
        const path = `users/${user.uid}/customWordLists/${listId}`;
        syncToCloud(OperationType.UPDATE, path, async () => {
          await updateDoc(doc(db, 'users', user.uid, 'customWordLists', listId), {
            title: cleanTitle,
            childId: cleanChildId,
            testDate: cleanDate,
            words: cleanWords,
            updatedAt: serverTimestamp(),
          });
        });
      }
    },
    [user]
  );

  const deleteCustomWordList = useCallback(
    async (listId: string) => {
      asmrAudio.playPaperFlip();
      setCustomWordLists((prev) => prev.filter((l) => l.id !== listId));
      if (user) {
        const path = `users/${user.uid}/customWordLists/${listId}`;
        syncToCloud(OperationType.DELETE, path, async () => {
          await deleteDoc(doc(db, 'users', user.uid, 'customWordLists', listId));
        });
      }
    },
    [user]
  );

  const dismissBadgeUnlock = useCallback(() => {
    setRecentBadgeUnlock(null);
  }, []);

  const value: FamilyContextValue = {
    user,
    authReady,
    cloudSyncing,
    authError,
    syncError,
    clearSyncError: () => setSyncError(null),
    settings,
    childrenList,
    activeChild,
    availablePoints,
    progressMap,
    sessions,
    allProgressByChild: progressByChild,
    allSessionsByChild: sessionsByChild,
    customRewards,
    rewardClaims,
    customWordLists,
    recentBadgeUnlock,
    dismissBadgeUnlock,
    signInWithGoogle,
    emailVerified,
    signInWithEmail,
    createAccountWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    recheckEmailVerified,
    familyLoadStatus,
    hasParentProfile,
    completeFirstSetup,
    signOutParent,
    selectChild,
    toggleSound,
    updateParentPin,
    updateParentDisplayName,
    addChildProfile,
    updateChildProfile,
    deleteChildProfile,
    resetChildProgress,
    toggleFocusWord,
    recordWordAttempt,
    recordPracticeSession,
    recordStageCompletion,
    buyDigitalGift,
    toggleEquipGift,
    addParentReward,
    deleteParentReward,
    requestParentReward,
    resolveRewardClaim,
    addCustomWordList,
    updateCustomWordList,
    deleteCustomWordList,
  };

  return <FamilyContext.Provider value={value}>{children}</FamilyContext.Provider>;
};

export function useFamily(): FamilyContextValue {
  const ctx = useContext(FamilyContext);
  if (!ctx) throw new Error('useFamily must be used within FamilyProvider');
  return ctx;
}
