import type {
  BeeTier,
  ChildSummary,
  FamilyAuthContext,
  FamilyWish,
  RewardClaim,
  WordProgressSummary,
} from '../types.js';
import { getMeadowRankName, MAX_CUSTOM_WORD_LIST_WORDS, normalizeCustomWordList } from './spelling.js';

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function assertSafeId(value: string, label: string): string {
  const trimmed = value.trim();
  if (!SAFE_ID_RE.test(trimmed)) {
    throw new Error(`Invalid ${label}: must be 1-128 alphanumeric, underscore, or hyphen characters.`);
  }
  return trimmed;
}

/**
 * Decodes the `user_id` / `sub` claim from a Firebase ID JWT payload (unverified locally;
 * Firestore REST API cryptographically verifies the JWT signature and enforces firestore.rules).
 */
export function extractUidFromJwt(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      user_id?: string;
      sub?: string;
    };
    const uid = payload.user_id || payload.sub;
    return uid && SAFE_ID_RE.test(uid) ? uid : null;
  } catch {
    return null;
  }
}

export function resolveFamilyAuthFromEnv(override?: Partial<FamilyAuthContext>): FamilyAuthContext {
  const idToken = override?.idToken ?? process.env.MEADOWBEE_FIREBASE_ID_TOKEN?.trim() ?? undefined;
  const derivedUid = idToken ? extractUidFromJwt(idToken) ?? undefined : undefined;
  return {
    idToken,
    parentUid: override?.parentUid ?? process.env.MEADOWBEE_PARENT_UID?.trim() ?? derivedUid,
    refreshToken: override?.refreshToken ?? process.env.MEADOWBEE_FIREBASE_REFRESH_TOKEN?.trim() ?? undefined,
    projectId: override?.projectId ?? process.env.FIREBASE_PROJECT_ID?.trim() ?? undefined,
    databaseId: override?.databaseId ?? (process.env.FIREBASE_DATABASE_ID?.trim() || '(default)'),
    apiKey: override?.apiKey ?? process.env.FIREBASE_API_KEY?.trim() ?? undefined,
  };
}

export function isFamilySyncConfigured(auth: FamilyAuthContext): boolean {
  return Boolean(auth.projectId && auth.parentUid && (auth.idToken || (auth.refreshToken && auth.apiKey)));
}

export function unlinkedFamilyMessage(): string {
  return [
    'MeadowBee Family Cloud Sync is not linked for this session yet.',
    'All 6 public spelling tools (Word of the Day, Spelling Bee Quiz, Check Spelling, Word Clues, Study Sheets, and Free 12-Sticker Pack) work immediately with zero setup!',
    '',
    'To unlock personal kid progress, Red revision words, custom school lists, and Family Wishes:',
    '- Remote connector (Claude / ChatGPT): Sign in through the MeadowBee OAuth connector so your Firebase ID token is passed as an Authorization: Bearer header.',
    '- Local desktop client (Claude Desktop / Cursor / Gemini CLI): Set FIREBASE_PROJECT_ID, FIREBASE_DATABASE_ID, MEADOWBEE_PARENT_UID, and MEADOWBEE_FIREBASE_ID_TOKEN (or MEADOWBEE_FIREBASE_REFRESH_TOKEN + FIREBASE_API_KEY) in your MCP server env configuration.',
  ].join('\n');
}

// ── Minimal Firestore REST Value Encoders / Decoders ──

type FsValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { timestampValue: string }
  | { arrayValue: { values?: FsValue[] } }
  | { mapValue: { fields?: Record<string, FsValue> } };

interface FsDocument {
  name?: string;
  fields?: Record<string, FsValue>;
  /** Set by Firestore on every write to the document (RFC 3339). */
  updateTime?: string;
}

function decodeValue(val: FsValue | undefined): unknown {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return val.doubleValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) return (val.arrayValue.values ?? []).map(decodeValue);
  if ('mapValue' in val) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val.mapValue.fields ?? {})) {
      out[k] = decodeValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeDoc(doc: FsDocument): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (doc.name) {
    const segments = doc.name.split('/');
    out.id = segments[segments.length - 1];
  }
  for (const [k, v] of Object.entries(doc.fields ?? {})) {
    out[k] = decodeValue(v);
  }
  return out;
}

function encodeValue(val: unknown): FsValue {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(encodeValue) } };
  }
  if (typeof val === 'object') {
    const fields: Record<string, FsValue> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) fields[k] = encodeValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function encodeFields(obj: Record<string, unknown>): Record<string, FsValue> {
  const fields: Record<string, FsValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) fields[k] = encodeValue(v);
  }
  return fields;
}

export class MeadowBeeFirestoreClient {
  private readonly projectId: string;
  private readonly databaseId: string;
  private readonly parentUid: string;
  private idToken: string | undefined;
  private readonly refreshToken: string | undefined;
  private readonly apiKey: string | undefined;

  constructor(auth: FamilyAuthContext) {
    if (!auth.projectId) throw new Error('FIREBASE_PROJECT_ID is required for family sync.');
    if (!auth.parentUid) throw new Error('Authenticated parent UID is required for family sync.');
    this.projectId = assertSafeId(auth.projectId, 'projectId');
    this.databaseId = auth.databaseId && auth.databaseId !== '(default)' ? assertSafeId(auth.databaseId, 'databaseId') : '(default)';
    this.parentUid = assertSafeId(auth.parentUid, 'parentUid');
    this.idToken = auth.idToken;
    this.refreshToken = auth.refreshToken;
    this.apiKey = auth.apiKey;
  }

  private get docRoot(): string {
    return `projects/${this.projectId}/databases/${this.databaseId}/documents`;
  }

  private get restBase(): string {
    return `https://firestore.googleapis.com/v1/${this.docRoot}`;
  }

  private refreshInFlight: Promise<string> | undefined;

  private canRefresh(): boolean {
    return Boolean(this.refreshToken && this.apiKey);
  }

  private async ensureToken(): Promise<string> {
    if (this.idToken) return this.idToken;
    return this.refreshIdToken();
  }

  /** Exchanges the refresh token for a new ID token. Concurrent callers share one request. */
  private refreshIdToken(): Promise<string> {
    if (!this.canRefresh()) {
      return Promise.reject(new Error('No Firebase ID token or refresh token available for this family session.'));
    }
    this.refreshInFlight ??= this.fetchFreshIdToken().finally(() => {
      this.refreshInFlight = undefined;
    });
    return this.refreshInFlight;
  }

  private async fetchFreshIdToken(): Promise<string> {
    const res = await fetch(
      `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(this.apiKey ?? '')}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: this.refreshToken ?? '',
        }),
      }
    );
    if (!res.ok) {
      throw new Error(`Could not refresh MeadowBee Firebase token (HTTP ${res.status}).`);
    }
    const json = (await res.json()) as { id_token?: string };
    if (!json.id_token) throw new Error('Firebase token refresh returned no id_token.');
    this.idToken = json.id_token;
    return this.idToken;
  }

  private async requestJson<T>(url: string, init: RequestInit = {}): Promise<T> {
    const send = (token: string) =>
      fetch(url, {
        ...init,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          ...(init.headers ?? {}),
        },
      });

    const token = await this.ensureToken();
    let res = await send(token);
    // ID tokens expire after an hour. When we hold a refresh token, refresh and retry once.
    if (res.status === 401 && this.canRefresh()) {
      if (this.idToken === token) this.idToken = undefined;
      res = await send(await this.ensureToken());
    }
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Firestore request failed (HTTP ${res.status}): ${text.slice(0, 240)}`);
    }
    return (await res.json()) as T;
  }

  async listChildren(): Promise<ChildSummary[]> {
    const data = await this.requestJson<{ documents?: FsDocument[] }>(
      `${this.restBase}/users/${this.parentUid}/children?pageSize=25`
    );
    return (data.documents ?? []).map((doc) => {
      const d = decodeDoc(doc);
      const lifetimePoints = Number(d.points ?? 0);
      const spentPoints = Number(d.spentPoints ?? 0);
      return {
        id: String(d.id ?? ''),
        name: String(d.name ?? 'Speller'),
        age: Number(d.age ?? 8),
        avatarId: String(d.avatarId ?? 'zinnia'),
        activeTier: (d.activeTier as BeeTier) || 'one_bee',
        dailyGoal: Number(d.dailyGoal ?? 10),
        lifetimePoints,
        spentPoints,
        spendablePoints: Math.max(0, lifetimePoints - spentPoints),
        todayPoints: Number(d.todayPoints ?? 0),
        streakDays: Number(d.streakDays ?? 0),
        bestCombo: Number(d.bestCombo ?? 0),
        meadowRank: getMeadowRankName(lifetimePoints),
        lastPracticeDate: String(d.lastPracticeDate ?? ''),
      };
    });
  }

  async getKidWordProgress(childIdRaw: string): Promise<WordProgressSummary[]> {
    const childId = assertSafeId(childIdRaw, 'childId');
    const data = await this.requestJson<{ documents?: FsDocument[] }>(
      `${this.restBase}/users/${this.parentUid}/children/${childId}/wordProgress?pageSize=200`
    );
    return (data.documents ?? []).map((doc) => {
      const d = decodeDoc(doc);
      return {
        wordId: String(d.wordId ?? d.id ?? ''),
        word: String(d.word ?? ''),
        tier: (d.tier as BeeTier) || 'one_bee',
        attempts: Number(d.attempts ?? 0),
        correctCount: Number(d.correctCount ?? 0),
        streak: Number(d.streak ?? 0),
        status: (d.status as 'new' | 'practicing' | 'mastered') || 'practicing',
        needsRevision: Boolean(d.needsRevision),
        lastWrongAnswer: d.lastWrongAnswer ? String(d.lastWrongAnswer) : undefined,
        lastOutcome: d.lastOutcome === 'correct' || d.lastOutcome === 'wrong' ? d.lastOutcome : undefined,
        lastUpdated: doc.updateTime || undefined,
      };
    });
  }

  async createCustomWordList(input: {
    title: string;
    childId: string;
    words: string[];
    testDate?: string;
  }): Promise<{
    listId: string;
    wordCount: number;
    words: string[];
    removedCount: number;
    duplicateCount: number;
    truncatedCount: number;
  }> {
    const childId = input.childId === 'all' ? 'all' : assertSafeId(input.childId, 'childId');
    const listId = `mcp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    const normalized = normalizeCustomWordList(input.words, MAX_CUSTOM_WORD_LIST_WORDS);

    if (normalized.words.length === 0) {
      throw new Error('Provide at least one valid spelling word (1-48 characters).');
    }

    const docName = `${this.docRoot}/users/${this.parentUid}/customWordLists/${listId}`;
    const body = {
      writes: [
        {
          update: {
            name: docName,
            fields: encodeFields({
              ownerId: this.parentUid,
              title: input.title.trim().slice(0, 80),
              childId,
              createdBy: 'parent',
              testDate: input.testDate && /^\d{4}-\d{2}-\d{2}$/.test(input.testDate) ? input.testDate : '',
              words: normalized.words.map((w) => ({ word: w })),
            }),
          },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
      ],
    };

    await this.requestJson(`https://firestore.googleapis.com/v1/${this.docRoot}:commit`, {
      method: 'POST',
      body: JSON.stringify(body),
    });

    return {
      listId,
      wordCount: normalized.words.length,
      words: normalized.words,
      removedCount: normalized.removedCount,
      duplicateCount: normalized.duplicateCount,
      truncatedCount: normalized.truncatedCount,
    };
  }

  async listFamilyWishesAndClaims(): Promise<{ wishes: FamilyWish[]; claims: RewardClaim[] }> {
    const [wishesData, claimsData] = await Promise.all([
      this.requestJson<{ documents?: FsDocument[] }>(
        `${this.restBase}/users/${this.parentUid}/customRewards?pageSize=50`
      ),
      this.requestJson<{ documents?: FsDocument[] }>(
        `${this.restBase}/users/${this.parentUid}/rewardClaims?pageSize=50`
      ),
    ]);

    const wishes: FamilyWish[] = (wishesData.documents ?? []).map((doc) => {
      const d = decodeDoc(doc);
      return {
        id: String(d.id ?? ''),
        title: String(d.title ?? ''),
        description: String(d.description ?? ''),
        costPoints: Number(d.costPoints ?? 100),
        iconKind: String(d.iconKind ?? 'star'),
        active: Boolean(d.active ?? true),
      };
    });

    const claims: RewardClaim[] = (claimsData.documents ?? []).map((doc) => {
      const d = decodeDoc(doc);
      return {
        id: String(d.id ?? ''),
        childId: String(d.childId ?? ''),
        childName: String(d.childName ?? ''),
        rewardId: String(d.rewardId ?? ''),
        rewardTitle: String(d.rewardTitle ?? ''),
        costPoints: Number(d.costPoints ?? 0),
        status: (d.status as 'pending' | 'approved' | 'refunded') || 'pending',
      };
    });

    return { wishes, claims };
  }

  async createFamilyWish(input: {
    title: string;
    description?: string;
    costPoints: number;
    iconKind?: 'movie' | 'book' | 'park' | 'treat' | 'craft' | 'star' | 'slime' | 'kpop';
  }): Promise<{ wishId: string }> {
    const wishId = `wish_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const docName = `${this.docRoot}/users/${this.parentUid}/customRewards/${wishId}`;
    const body = {
      writes: [
        {
          update: {
            name: docName,
            fields: encodeFields({
              ownerId: this.parentUid,
              title: input.title.trim().slice(0, 80),
              description: (input.description ?? '').trim().slice(0, 200),
              costPoints: Math.max(10, Math.min(100_000, Math.round(input.costPoints))),
              iconKind: input.iconKind ?? 'star',
              active: true,
            }),
          },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
        },
      ],
    };

    await this.requestJson(`https://firestore.googleapis.com/v1/${this.docRoot}:commit`, {
      method: 'POST',
      body: JSON.stringify(body),
    });

    return { wishId };
  }

  async updateRewardClaimStatus(claimIdRaw: string, status: 'approved' | 'refunded'): Promise<void> {
    const claimId = assertSafeId(claimIdRaw, 'claimId');
    const docName = `${this.docRoot}/users/${this.parentUid}/rewardClaims/${claimId}`;
    const body = {
      writes: [
        {
          update: {
            name: docName,
            fields: encodeFields({ status }),
          },
          updateMask: { fieldPaths: ['status'] },
          // Without this precondition an unknown claimId would create a stray claim document.
          currentDocument: { exists: true },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        },
      ],
    };

    await this.requestJson(`https://firestore.googleapis.com/v1/${this.docRoot}:commit`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async awardBonusPoints(childIdRaw: string, bonusPoints: number): Promise<{ newLifetimePoints: number; newTodayPoints: number }> {
    const childId = assertSafeId(childIdRaw, 'childId');
    const safeBonus = Math.max(5, Math.min(500, Math.round(bonusPoints)));
    const childDoc = await this.requestJson<FsDocument>(
      `${this.restBase}/users/${this.parentUid}/children/${childId}`
    );
    const decoded = decodeDoc(childDoc);
    const newLifetimePoints = Number(decoded.points ?? 0) + safeBonus;
    const newTodayPoints = Number(decoded.todayPoints ?? 0) + safeBonus;

    const docName = `${this.docRoot}/users/${this.parentUid}/children/${childId}`;
    const body = {
      writes: [
        {
          update: {
            name: docName,
            fields: encodeFields({
              points: newLifetimePoints,
              todayPoints: newTodayPoints,
            }),
          },
          updateMask: { fieldPaths: ['points', 'todayPoints'] },
          updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        },
      ],
    };

    await this.requestJson(`https://firestore.googleapis.com/v1/${this.docRoot}:commit`, {
      method: 'POST',
      body: JSON.stringify(body),
    });

    return { newLifetimePoints, newTodayPoints };
  }
}
