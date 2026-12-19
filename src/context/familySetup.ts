/**
 * Sign-in-required gate for MeadowBee (spec: docs/superpowers/specs/
 * 2026-12-17-official-list-allowlist-design.md, "sign-in required, no seeded child").
 *
 * Pure decision logic only, so it can be tested without React or Firebase.
 */

/** Where the cloud family load stands for the signed-in parent. */
export type FamilyLoadStatus = 'idle' | 'loading' | 'loaded' | 'failed';

export interface FamilyGateInput {
  /** Firebase has reported the initial auth state (signed in or not). */
  authReady: boolean;
  /** An account is signed in (Google or email/password). */
  signedIn: boolean;
  /**
   * The signed-in email is verified. Google accounts always are; email/password accounts
   * only after clicking the link Firebase emails them. Firestore rules refuse unverified
   * accounts, so they must verify before anything loads.
   */
  emailVerified: boolean;
  /** Result of loading this parent's family from Firestore. */
  loadStatus: FamilyLoadStatus;
  /** The parent profile exists (cloud doc, or this device's cache owned by the same account). */
  hasParentProfile: boolean;
  /** Children known for this parent (cloud, or same-account device cache). */
  childCount: number;
}

/**
 * What the whole app should show right now:
 * - 'loading'    splash while auth or the family load is unresolved
 * - 'signed-out'   only the sign-in screen (Google, or email + password)
 * - 'verify-email' email/password account that hasn't clicked its verification link yet
 * - 'setup'      first-run: parent sets their PIN and adds their first child
 * - 'ready'      the normal app (there is at least one child to practise as)
 * - 'offline'    signed in, cloud unreachable, and nothing cached for this account
 */
export type FamilyGatePhase = 'loading' | 'signed-out' | 'verify-email' | 'setup' | 'ready' | 'offline';

export function familyGatePhase(input: FamilyGateInput): FamilyGatePhase {
  const { authReady, signedIn, emailVerified, loadStatus, hasParentProfile, childCount } = input;
  if (!authReady) return 'loading';
  if (!signedIn) return 'signed-out';
  if (!emailVerified) return 'verify-email';
  // This account's family is known (cloud or same-account device cache): show it right away,
  // even while a fresh load is still in flight or the cloud is unreachable.
  if (childCount > 0) return 'ready';
  if (loadStatus === 'idle' || loadStatus === 'loading') return 'loading';
  // Offline with nothing known: never offer setup, or a second family appears on reconnect.
  if (loadStatus === 'failed') return 'offline';
  void hasParentProfile; // setup itself asks for a PIN only when the profile is missing
  return 'setup';
}

/** Firebase's own minimum is 6; ask for a bit more so a family account isn't trivially guessed. */
export const MIN_PASSWORD_LENGTH = 8;

/** Plain-language check before sending email/password sign-up to Firebase; '' means OK. */
export function emailSignUpProblem(email: string, password: string, passwordAgain: string): string {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Enter a valid email address.';
  if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters for the password.`;
  if (password !== passwordAgain) return 'The two passwords don\u2019t match.';
  return '';
}

/** Firestore rules require a 4-digit parent PIN; there is no default PIN any more. */
export function isValidParentPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}
