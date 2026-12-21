export const DEFAULT_DAILY_BONUS_CAP = 500;
const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_IDEMPOTENCY_ENTRIES = 2000;
const MAX_DAILY_LEDGER_ENTRIES = 2000;

export interface BonusAwardResultPayload {
  childId: string;
  bonusPoints: number;
  reason: string;
  newLifetimePoints: number;
  newTodayPoints: number;
  idempotencyKey?: string;
  dailyBonusAwardedToday: number;
  dailyBonusCap: number;
  dailyBonusRemaining: number;
}

interface CachedAwardEntry {
  result: BonusAwardResultPayload;
  expiresAt: number;
}

interface DailyLedgerEntry {
  awardedToday: number;
  dateKey: string;
}

export function resolveDailyBonusCapFromEnv(): number {
  const raw = process.env.MEADOWBEE_DAILY_BONUS_CAP?.trim();
  if (!raw) return DEFAULT_DAILY_BONUS_CAP;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed >= 5 && parsed <= 10_000 ? parsed : DEFAULT_DAILY_BONUS_CAP;
}

function utcDateKey(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/**
 * In-memory guardrail for `meadowbee_award_bonus_points` that prevents a chatty or
 * looping LLM from accidentally awarding bonus points repeatedly in a single session:
 * - Enforces a per-child UTC daily cap (default 500 pts/day).
 * - Supports optional caller-supplied `idempotencyKey` values (24-hour TTL) so retries
 *   never double-credit points, including concurrent in-flight calls.
 */
export class BonusPointsGuard {
  private readonly completed = new Map<string, CachedAwardEntry>();
  private readonly inFlight = new Map<string, Promise<BonusAwardResultPayload>>();
  private readonly dailyTotals = new Map<string, DailyLedgerEntry>();
  private readonly capOverride?: number;

  constructor(dailyCap?: number) {
    this.capOverride = dailyCap;
  }

  getDailyCap(): number {
    return this.capOverride ?? resolveDailyBonusCapFromEnv();
  }

  private prune(nowMs: number, todayKey: string): void {
    if (this.completed.size >= MAX_IDEMPOTENCY_ENTRIES) {
      for (const [key, entry] of this.completed) {
        if (entry.expiresAt <= nowMs) this.completed.delete(key);
      }
      while (this.completed.size >= MAX_IDEMPOTENCY_ENTRIES) {
        const oldest = this.completed.keys().next().value;
        if (!oldest) break;
        this.completed.delete(oldest);
      }
    }

    if (this.dailyTotals.size >= MAX_DAILY_LEDGER_ENTRIES) {
      for (const [key, entry] of this.dailyTotals) {
        if (entry.dateKey !== todayKey) this.dailyTotals.delete(key);
      }
      while (this.dailyTotals.size >= MAX_DAILY_LEDGER_ENTRIES) {
        const oldest = this.dailyTotals.keys().next().value;
        if (!oldest) break;
        this.dailyTotals.delete(oldest);
      }
    }
  }

  private getAwardedToday(ledgerKey: string, todayKey: string): number {
    const entry = this.dailyTotals.get(ledgerKey);
    if (!entry || entry.dateKey !== todayKey) return 0;
    return entry.awardedToday;
  }

  async runWithGuard(
    params: {
      parentUid: string;
      childId: string;
      bonusPoints: number;
      reason: string;
      idempotencyKey?: string;
      now?: Date;
    },
    execute: () => Promise<{ newLifetimePoints: number; newTodayPoints: number }>
  ): Promise<{ deduplicated: boolean; payload: BonusAwardResultPayload }> {
    const now = params.now ?? new Date();
    const nowMs = now.getTime();
    const todayKey = utcDateKey(now);
    const cap = this.getDailyCap();
    const trimmedKey = params.idempotencyKey?.trim() || undefined;
    const idemScope = trimmedKey ? `${params.parentUid}:${params.childId}:${trimmedKey}` : undefined;
    const ledgerKey = `${params.parentUid}:${params.childId}`;

    this.prune(nowMs, todayKey);

    if (idemScope) {
      const cached = this.completed.get(idemScope);
      if (cached && cached.expiresAt > nowMs) {
        return { deduplicated: true, payload: cached.result };
      }
      if (cached) this.completed.delete(idemScope);

      const pending = this.inFlight.get(idemScope);
      if (pending) {
        const result = await pending;
        return { deduplicated: true, payload: result };
      }
    }

    const awardedToday = this.getAwardedToday(ledgerKey, todayKey);
    if (awardedToday + params.bonusPoints > cap) {
      const remaining = Math.max(0, cap - awardedToday);
      throw new Error(
        `Daily MCP bonus cap of ${cap} points reached for child "${params.childId}" (${awardedToday}/${cap} pts already awarded today; ${remaining} pts remaining).`
      );
    }

    // Reserve points optimistically so parallel tool calls cannot race past the daily cap.
    const nextAwardedToday = awardedToday + params.bonusPoints;
    this.dailyTotals.set(ledgerKey, { awardedToday: nextAwardedToday, dateKey: todayKey });

    const work = (async (): Promise<BonusAwardResultPayload> => {
      try {
        const updated = await execute();
        const payload: BonusAwardResultPayload = {
          childId: params.childId,
          bonusPoints: params.bonusPoints,
          reason: params.reason,
          newLifetimePoints: updated.newLifetimePoints,
          newTodayPoints: updated.newTodayPoints,
          ...(trimmedKey ? { idempotencyKey: trimmedKey } : {}),
          dailyBonusAwardedToday: nextAwardedToday,
          dailyBonusCap: cap,
          dailyBonusRemaining: Math.max(0, cap - nextAwardedToday),
        };
        if (idemScope) {
          this.completed.set(idemScope, { result: payload, expiresAt: nowMs + IDEMPOTENCY_TTL_MS });
        }
        return payload;
      } catch (err) {
        // Roll back reserved points when the Firestore write fails.
        const current = this.dailyTotals.get(ledgerKey);
        if (current && current.dateKey === todayKey) {
          const rolledBack = Math.max(0, current.awardedToday - params.bonusPoints);
          if (rolledBack === 0) this.dailyTotals.delete(ledgerKey);
          else this.dailyTotals.set(ledgerKey, { awardedToday: rolledBack, dateKey: todayKey });
        }
        throw err;
      } finally {
        if (idemScope) this.inFlight.delete(idemScope);
      }
    })();

    if (idemScope) {
      this.inFlight.set(idemScope, work);
    }

    const payload = await work;
    return { deduplicated: false, payload };
  }

  reset(): void {
    this.completed.clear();
    this.inFlight.clear();
    this.dailyTotals.clear();
  }
}

export const sharedBonusPointsGuard = new BonusPointsGuard();

export function resetSharedBonusPointsGuard(): void {
  sharedBonusPointsGuard.reset();
}
